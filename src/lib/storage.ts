import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from './firebase';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

function sanitizeFileName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9.\-_]+/g, '-').slice(0, 80);
}

async function uploadToServer(file: File, adminToken: string): Promise<string> {
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': file.type,
    },
    body: file,
  });

  let data: { url?: string; error?: string } = {};
  try {
    data = (await res.json()) as { url?: string; error?: string };
  } catch {
    // Non-JSON error response
  }

  if (!res.ok || !data.url) {
    throw new Error(data.error || 'Could not upload file. Please try again.');
  }
  return data.url;
}

export async function uploadCafeImage(
  file: File,
  folder: 'menu' | 'branding' = 'menu',
  adminToken?: string | null
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image must be smaller than 5 MB.');
  }
  if (adminToken) {
    return uploadToServer(file, adminToken);
  }
  const path = `${folder}/${Date.now()}-${sanitizeFileName(file.name)}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function uploadCafeAudio(
  file: File,
  adminToken?: string | null
): Promise<string> {
  if (!file.type.startsWith('audio/')) {
    throw new Error('Please choose a valid audio file (MP3, WAV, M4A, or OGG).');
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error('Audio file must be smaller than 15 MB.');
  }
  if (adminToken) {
    return uploadToServer(file, adminToken);
  }
  const path = `music/${Date.now()}-${sanitizeFileName(file.name)}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function removeStorageFileByUrl(url: string): Promise<void> {
  if (!url || url.startsWith('/uploads/') || !url.includes('firebasestorage.googleapis.com')) {
    return;
  }
  try {
    const fileRef = ref(storage, url);
    await deleteObject(fileRef);
  } catch {
    // Non-fatal cleanup if file was already removed or externally linked
  }
}
