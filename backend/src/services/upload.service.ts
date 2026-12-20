import { createHash } from 'node:crypto';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

/**
 * Signed direct-to-Cloudinary uploads: the browser uploads the file itself and the
 * API secret never leaves the server.
 */
export function createUploadSignature(folder: 'avatars' | 'portfolio' | 'categories') {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret } = env;
  if (!cloudName || !apiKey || !secret) {
    throw new ApiError(503, 'Image uploads are not configured on this server', 'UPLOADS_DISABLED');
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const params = `folder=fixora/${folder}&timestamp=${timestamp}`; // params must be alphabetical
  const signature = createHash('sha1').update(params + secret).digest('hex');
  return { cloudName, apiKey, timestamp, signature, folder: `fixora/${folder}` };
}
