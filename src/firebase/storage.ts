import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import { storage } from './config';
import { compressImageDataUrlToLimit } from '../utils/imageHelpers';

/**
 * Uploads a photo data URL to Firebase Storage and returns its download URL.
 * If the photo is an inline SVG sample scene or Storage upload is unavailable/unauthorized,
 * returns a size-safe data URL so cloud sync always succeeds across devices.
 */
export async function uploadPhotoToCloud(
  photo: string,
  storagePath: string
): Promise<string> {
  if (!photo) return photo;
  if (photo.startsWith('http://') || photo.startsWith('https://')) {
    return photo;
  }
  if (photo.startsWith('data:image/svg+xml') && photo.length <= 24000) {
    return photo;
  }

  try {
    const fileRef = ref(storage, storagePath);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Storage upload timeout')), 8000)
    );
    await Promise.race([
      uploadString(fileRef, photo, 'data_url'),
      timeoutPromise,
    ]);
    return await getDownloadURL(fileRef);
  } catch {
    return compressImageDataUrlToLimit(photo, 140000);
  }
}
