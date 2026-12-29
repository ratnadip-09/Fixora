import type { Role } from '@prisma/client';
import { createHash } from 'node:crypto';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

export const ALLOWED_IMAGE_FORMATS = 'jpg,jpeg,png,webp'; // no SVG/GIF: they can carry scripts or be abused

/**
 * Signed direct-to-Cloudinary uploads: the browser uploads the file itself and the
 * API secret never leaves the server. Every signed parameter is enforced by Cloudinary, so a
 * client can't change the folder or the allowed formats without invalidating the signature.
 */
type UploadFolder = 'avatars' | 'portfolio' | 'categories';

/** Anyone may upload a profile photo; the other folders belong to one role. */
const FOLDER_ROLES: Record<UploadFolder, readonly Role[]> = {
  avatars: ['CUSTOMER', 'PROVIDER', 'ADMIN'],
  portfolio: ['PROVIDER'],
  categories: ['ADMIN'],
};

export function assertCanUpload(folder: UploadFolder, role: Role) {
  if (!FOLDER_ROLES[folder].includes(role)) throw ApiError.forbidden();
}

export function createUploadSignature(folder: UploadFolder) {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret, CLOUDINARY_UPLOAD_PRESET: uploadPreset } = env;
  if (!cloudName || !apiKey || !secret) {
    throw new ApiError(503, 'Image uploads are not configured on this server', 'UPLOADS_DISABLED');
  }
  const timestamp = Math.floor(Date.now() / 1000);
  // Cloudinary signs the parameters sorted alphabetically.
  const params = [`allowed_formats=${ALLOWED_IMAGE_FORMATS}`, `folder=fixora/${folder}`, `timestamp=${timestamp}`, ...(uploadPreset ? [`upload_preset=${uploadPreset}`] : [])].join('&');
  const signature = createHash('sha1').update(params + secret).digest('hex');
  return { cloudName, apiKey, timestamp, signature, folder: `fixora/${folder}`, allowedFormats: ALLOWED_IMAGE_FORMATS, uploadPreset };
}
