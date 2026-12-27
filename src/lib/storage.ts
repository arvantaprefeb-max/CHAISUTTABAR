import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  type UploadTask,
} from 'firebase/storage';
import { auth, OWNER_ADMIN_EMAIL, storage } from './firebase';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const SERVER_FALLBACK_MAX_BYTES = 4 * 1024 * 1024; // Safe under Vercel's 4.5 MB serverless limit

const ALLOWED_IMAGE_MIME = new Map<string, string>([
  ['image/jpeg', 'image/jpeg'],
  ['image/jpg', 'image/jpeg'],
  ['image/png', 'image/png'],
  ['image/webp', 'image/webp'],
]);

const ALLOWED_IMAGE_EXT = new Map<string, string>([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);

const ALLOWED_AUDIO_MIME = new Map<string, string>([
  ['audio/mpeg', 'audio/mpeg'],
  ['audio/mp3', 'audio/mpeg'],
  ['audio/wav', 'audio/wav'],
  ['audio/x-wav', 'audio/wav'],
  ['audio/wave', 'audio/wav'],
  ['audio/ogg', 'audio/ogg'],
  ['audio/x-ogg', 'audio/ogg'],
]);

const ALLOWED_AUDIO_EXT = new Map<string, string>([
  ['.mp3', 'audio/mpeg'],
  ['.wav', 'audio/wav'],
  ['.ogg', 'audio/ogg'],
]);

export interface UploadOptions {
  adminToken?: string | null;
  onProgress?: (percent: number) => void;
  onTask?: (task: UploadTask | null) => void;
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'file';
}

function resolveImageMime(file: File): string | null {
  const type = (file.type || '').split(';')[0].trim().toLowerCase();
  if (ALLOWED_IMAGE_MIME.has(type)) return ALLOWED_IMAGE_MIME.get(type)!;
  return ALLOWED_IMAGE_EXT.get(getFileExtension(file.name)) || null;
}

function resolveAudioMime(file: File): string | null {
  const type = (file.type || '').split(';')[0].trim().toLowerCase();
  if (ALLOWED_AUDIO_MIME.has(type)) return ALLOWED_AUDIO_MIME.get(type)!;
  return ALLOWED_AUDIO_EXT.get(getFileExtension(file.name)) || null;
}

function formatStorageError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (import.meta.env.DEV) {
    console.error('[Firebase Storage Upload Error]', code || err, err);
  }

  switch (code) {
    case 'storage/unauthorized':
      return `Upload permission denied. Sign in with the authorized admin Google account (${OWNER_ADMIN_EMAIL}) and ensure Firebase Storage rules are published.`;
    case 'storage/unauthenticated':
      return `Please sign in with the authorized admin Google account (${OWNER_ADMIN_EMAIL}) to upload files.`;
    case 'storage/bucket-not-found':
      return 'Firebase Storage bucket is not enabled yet. Enable Cloud Storage in Firebase Console (Blaze plan required) and publish storage.rules.';
    case 'storage/project-not-found':
      return 'Firebase project was not found. Check your Firebase environment variables.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota has been exceeded. Check billing and usage in Firebase Console.';
    case 'storage/canceled':
      return 'Upload was canceled.';
    case 'storage/retry-limit-exceeded':
      return 'Upload timed out due to a slow connection. Please try again.';
    case 'storage/invalid-checksum':
      return 'The uploaded file did not transfer cleanly. Please try again.';
    case 'storage/object-not-found':
      return 'The requested file could not be found in Storage.';
    case 'storage/unknown':
      return 'Firebase Storage could not complete the upload. Confirm Storage is enabled in Firebase Console and try again.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Could not upload file. Please try again.';
  }
}

function isVerifiedFirebaseAdmin(): boolean {
  const u = auth.currentUser;
  return Boolean(u && u.emailVerified && u.email === OWNER_ADMIN_EMAIL);
}

function uploadToFirebaseStorage(
  file: File,
  folder: 'music' | 'menu' | 'branding',
  contentType: string,
  options?: UploadOptions
): Promise<string> {
  const path = `${folder}/${Date.now()}-${sanitizeFileName(file.name)}`;
  const storageRef = ref(storage, path);

  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType,
      cacheControl: 'public, max-age=31536000',
    });

    options?.onTask?.(task);
    options?.onProgress?.(0);

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          options?.onProgress?.(pct);
        }
      },
      (error) => {
        options?.onTask?.(null);
        reject(new Error(formatStorageError(error)));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          options?.onProgress?.(100);
          options?.onTask?.(null);
          resolve(url);
        } catch (err) {
          options?.onTask?.(null);
          reject(new Error(formatStorageError(err)));
        }
      }
    );
  });
}

async function uploadToServerFallback(
  file: File,
  contentType: string,
  adminToken: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (file.size > SERVER_FALLBACK_MAX_BYTES) {
    throw new Error(
      `Files over 4 MB require Firebase Storage. Connect your authorized Google admin account (${OWNER_ADMIN_EMAIL}) above or use a smaller file / direct URL.`
    );
  }

  onProgress?.(15);
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': contentType,
    },
    body: file,
  });

  let data: { url?: string; error?: string } = {};
  try {
    data = (await res.json()) as { url?: string; error?: string };
  } catch {
    if (res.status === 413) {
      throw new Error(
        'File is too large for serverless upload (max 4 MB). Enable Firebase Storage or paste a direct audio URL.'
      );
    }
  }

  if (!res.ok || !data.url) {
    throw new Error(
      data.error ||
        `Upload failed (HTTP ${res.status}). Connect Google admin for Firebase Storage or paste a direct URL.`
    );
  }
  onProgress?.(100);
  return data.url;
}

export async function uploadCafeImage(
  file: File,
  folder: 'menu' | 'branding' = 'menu',
  adminToken?: string | null,
  options?: Omit<UploadOptions, 'adminToken'>
): Promise<string> {
  const mime = resolveImageMime(file);
  if (!mime) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image must be between 1 byte and 5 MB.');
  }

  if (isVerifiedFirebaseAdmin()) {
    return uploadToFirebaseStorage(file, folder, mime, { adminToken, ...options });
  }
  if (adminToken) {
    return uploadToServerFallback(file, mime, adminToken, options?.onProgress);
  }
  throw new Error(
    `Please sign in with the authorized admin Google account (${OWNER_ADMIN_EMAIL}) to upload images to Firebase Storage.`
  );
}

export async function uploadCafeAudio(
  file: File,
  adminToken?: string | null,
  options?: Omit<UploadOptions, 'adminToken'>
): Promise<string> {
  const mime = resolveAudioMime(file);
  if (!mime) {
    throw new Error('Please choose a valid MP3, WAV, or OGG audio file.');
  }
  if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
    throw new Error('Audio file must be between 1 byte and 15 MB.');
  }

  if (isVerifiedFirebaseAdmin()) {
    return uploadToFirebaseStorage(file, 'music', mime, { adminToken, ...options });
  }
  if (adminToken) {
    return uploadToServerFallback(file, mime, adminToken, options?.onProgress);
  }
  throw new Error(
    `Please sign in with the authorized admin Google account (${OWNER_ADMIN_EMAIL}) to upload music to Firebase Storage.`
  );
}

export async function removeStorageFileByUrl(url: string): Promise<void> {
  if (!url || url.startsWith('/uploads/') || !url.includes('firebasestorage.googleapis.com')) {
    return;
  }
  if (!isVerifiedFirebaseAdmin()) {
    return;
  }
  try {
    const fileRef = ref(storage, url);
    await deleteObject(fileRef);
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn('[Firebase Storage Delete Warning]', err);
    }
  }
}

export { isVerifiedFirebaseAdmin };
