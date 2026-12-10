import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';

// Issues short-lived tokens so customers can upload print artwork straight
// to Vercel Blob from the browser (bypasses the ~4.5 MB function body limit).

const ALLOWED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/tiff',
  'image/svg+xml',
  'application/postscript', // .ai / .eps
  'application/illustrator',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
];
const MAX_BYTES = 100 * 1024 * 1024; // 100 MB

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith('print-artwork/')) {
          throw new Error('Invalid upload path');
        }
        return {
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return res.status(200).json(result);
  } catch (error: any) {
    return res.status(400).json({ error: error?.message || 'Upload failed' });
  }
}
