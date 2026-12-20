/**
 * Only images uploaded through OUR Cloudinary account may be stored as avatars, portfolio or category images.
 * Without this, any https URL (tracking pixels, hotlinked or malicious content) could be saved and shown to other users.
 */
export function isOwnCloudinaryImage(url: string, cloudName?: string): boolean {
  if (!cloudName) return false; // uploads not configured → there is no legitimate image URL
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  return (
    u.protocol === 'https:' &&
    u.hostname === 'res.cloudinary.com' &&
    !u.username &&
    !u.password &&
    u.pathname.startsWith(`/${cloudName}/image/upload/`) &&
    u.pathname.includes('/fixora/')
  );
}
