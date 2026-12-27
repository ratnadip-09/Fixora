// Signed direct uploads to Cloudinary.
import { api } from '../api';
import { data } from './unwrap';

export async function uploadImage(file: File, folder: 'avatars' | 'portfolio' | 'categories'): Promise<string> {
  const sig = await data(api.post<{ cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string; allowedFormats: string; uploadPreset?: string }>('/uploads/signature', { folder }));
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  form.append('allowed_formats', sig.allowedFormats); // part of the signed payload: must be sent exactly as signed
  if (sig.uploadPreset) form.append('upload_preset', sig.uploadPreset);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Upload failed');
  return (await res.json()).secure_url as string;
}
