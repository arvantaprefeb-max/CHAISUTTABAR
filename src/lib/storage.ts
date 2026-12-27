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
const DEFAULT_SERVER_MAX_BYTES = 4 * 1024 * 1024; // Safe default if status probe fails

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
  ['audio/mp4', 'audio/mp4'],
  ['audio/x-m4a', 'audio/x-m4a'],
  ['audio/m4a', 'audio/mp4'],
  ['audio/aac', 'audio/aac'],
]);

const ALLOWED_AUDIO_EXT = new Map<string, string>([
  ['.mp3', 'audio/mpeg'],
  ['.wav', 'audio/wav'],
  ['.ogg', 'audio/ogg'],
  ['.m4a', 'audio/mp4'],
  ['.aac', 'audio/aac'],
]);

export interface UploadOptions {
  adminToken?: string | null;
  onProgress?: (percent: number) => void;
  onTask?: (task: UploadTask | null) => void;
  onCancelHandler?: (cancel: (() => void) | null) => void;
}

interface ServerUploadCaps {
  isServerless: boolean;
  maxServerUploadBytes: number;
  fetchedAt: number;
}

let cachedCaps: ServerUploadCaps | null = null;

async function getServerUploadCaps(): Promise<ServerUploadCaps> {
  if (cachedCaps && Date.now() - cachedCaps.fetchedAt < 5 * 60 * 1000) {
    return cachedCaps;
  }
  try {
    const res = await fetch('/api/admin/status', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        isServerless?: boolean;
        maxServerUploadBytes?: number;
      };
      const maxBytes =
        typeof data.maxServerUploadBytes === 'number' && data.maxServerUploadBytes > 0
          ? data.maxServerUploadBytes
          : DEFAULT_SERVER_MAX_BYTES;
      cachedCaps = {
        isServerless: Boolean(data.isServerless),
        maxServerUploadBytes: maxBytes,
        fetchedAt: Date.now(),
      };
      return cachedCaps;
    }
  } catch {
    // Fall back safely to conservative limit
  }
  return {
    isServerless: true,
    maxServerUploadBytes: DEFAULT_SERVER_MAX_BYTES,
    fetchedAt: Date.now(),
  };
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

function extractStorageErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code || '')
    : '';
}

function formatStorageError(err: unknown): string {
  const code = extractStorageErrorCode(err);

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
    options?.onCancelHandler?.(() => task.cancel());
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
        options?.onCancelHandler?.(null);
        reject(error);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          options?.onProgress?.(100);
          options?.onTask?.(null);
          options?.onCancelHandler?.(null);
          resolve(url);
        } catch (err) {
          options?.onTask?.(null);
          options?.onCancelHandler?.(null);
          reject(err);
        }
      }
    );
  });
}

async function uploadToServerFallback(
  file: File,
  contentType: string,
  adminToken: string,
  options?: Omit<UploadOptions, 'adminToken'>
): Promise<string> {
  const caps = await getServerUploadCaps();
  const limitMb = Math.floor(caps.maxServerUploadBytes / (1024 * 1024));

  if (file.size > caps.maxServerUploadBytes) {
    const fileMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      caps.isServerless
        ? `This file is ${fileMb} MB. Without Firebase Storage enabled, live serverless uploads are limited to ${limitMb} MB. Enable Firebase Storage in Firebase Console, compress the song under ${limitMb} MB, or paste a direct audio URL.`
        : `This file is ${fileMb} MB, which exceeds the ${limitMb} MB upload limit. Please choose a smaller audio file.`
    );
  }

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/upload', true);
    xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('Accept', 'application/json');

    options?.onCancelHandler?.(() => xhr.abort());
    options?.onProgress?.(0);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        options?.onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onabort = () => {
      options?.onCancelHandler?.(null);
      reject(new Error('Upload was canceled.'));
    };

    xhr.onerror = () => {
      options?.onCancelHandler?.(null);
      reject(new Error('Network error while uploading. Check your connection and try again.'));
    };

    xhr.onload = () => {
      options?.onCancelHandler?.(null);
      let data: { url?: string; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText || '{}') as { url?: string; error?: string };
      } catch {
        if (xhr.status === 413) {
          reject(
            new Error(
              `File is too large for serverless upload (max ${limitMb} MB). Enable Firebase Storage or paste a direct audio URL.`
            )
          );
          return;
        }
      }

      if (xhr.status < 200 || xhr.status >= 300 || !data.url) {
        reject(
          new Error(
            data.error ||
              `Upload failed (HTTP ${xhr.status}). Try a smaller file or paste a direct audio URL.`
          )
        );
        return;
      }

      options?.onProgress?.(100);
      resolve(data.url);
    };

    xhr.send(file);
  });
}

async function uploadWithSmartFallback(
  file: File,
  folder: 'music' | 'menu' | 'branding',
  mime: string,
  adminToken?: string | null,
  options?: Omit<UploadOptions, 'adminToken'>
): Promise<string> {
  if (isVerifiedFirebaseAdmin()) {
    try {
      return await uploadToFirebaseStorage(file, folder, mime, { adminToken, ...options });
    } catch (err) {
      const code = extractStorageErrorCode(err);
      // If the Firebase Storage bucket isn't provisioned yet (404), fall back cleanly to the app server.
      if (code === 'storage/bucket-not-found' && adminToken) {
        if (import.meta.env.DEV) {
          console.warn(
            '[Storage] Firebase Storage bucket not found (404). Falling back to /api/admin/upload.'
          );
        }
        return uploadToServerFallback(file, mime, adminToken, options);
      }
      throw new Error(formatStorageError(err));
    }
  }

  if (adminToken) {
    return uploadToServerFallback(file, mime, adminToken, options);
  }

  throw new Error(
    `Please sign in with the authorized admin Google account (${OWNER_ADMIN_EMAIL}) to upload files to Firebase Storage.`
  );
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
  return uploadWithSmartFallback(file, folder, mime, adminToken, options);
}

export async function uploadCafeAudio(
  file: File,
  adminToken?: string | null,
  options?: Omit<UploadOptions, 'adminToken'>
): Promise<string> {
  const mime = resolveAudioMime(file);
  if (!mime) {
    throw new Error('Please choose a valid MP3, WAV, OGG, or M4A audio file.');
  }
  if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
    throw new Error('Audio file must be between 1 byte and 15 MB.');
  }
  return uploadWithSmartFallback(file, 'music', mime, adminToken, options);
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
