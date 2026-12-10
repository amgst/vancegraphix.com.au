import { upload } from '@vercel/blob/client';

export interface UploadedArtwork {
  url: string;
  name: string;
  size: number;
}

export const ARTWORK_ACCEPT = '.pdf,.ai,.eps,.jpg,.jpeg,.png,.tif,.tiff,.svg,.zip';
export const ARTWORK_MAX_MB = 100;

export const uploadArtwork = async (
  file: File,
  onProgress?: (percentage: number) => void
): Promise<UploadedArtwork> => {
  if (file.size > ARTWORK_MAX_MB * 1024 * 1024) {
    throw new Error(`${file.name} is larger than ${ARTWORK_MAX_MB} MB. Please email large files to us instead.`);
  }
  const clean = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
  const blob = await upload(`print-artwork/${Date.now()}-${clean}`, file, {
    access: 'public',
    handleUploadUrl: '/api/artwork-upload',
    multipart: file.size > 20 * 1024 * 1024,
    contentType: file.type || 'application/octet-stream',
    onUploadProgress: (e) => onProgress?.(e.percentage),
  });
  return { url: blob.url, name: file.name, size: file.size };
};
