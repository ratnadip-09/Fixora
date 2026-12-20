import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());
vi.mock('./api', () => ({ api: { post } }));

import { uploadImage } from './endpoints';

const file = new File(['x'], 'a.png', { type: 'image/png' });
const sig = { cloudName: 'demo', apiKey: 'k', timestamp: 1700000000, signature: 'sig', folder: 'fixora/avatars', allowedFormats: 'jpg,jpeg,png,webp' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/fixora/avatars/a.png' }) }));
});

describe('uploadImage', () => {
  it('sends exactly the signed parameters to Cloudinary', async () => {
    post.mockResolvedValue({ data: sig });
    const url = await uploadImage(file, 'avatars');
    expect(url).toContain('/fixora/avatars/');
    const [endpoint, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(endpoint).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    const form = init.body as FormData;
    expect(Object.fromEntries([...form.entries()].filter(([k]) => k !== 'file'))).toEqual({
      api_key: 'k', timestamp: '1700000000', signature: 'sig', folder: 'fixora/avatars', allowed_formats: 'jpg,jpeg,png,webp',
    });
  });

  it('includes the upload preset when the server signed one', async () => {
    post.mockResolvedValue({ data: { ...sig, uploadPreset: 'fixora_signed' } });
    await uploadImage(file, 'avatars');
    const form = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body as FormData;
    expect(form.get('upload_preset')).toBe('fixora_signed');
  });

  it('fails clearly when Cloudinary rejects the upload', async () => {
    post.mockResolvedValue({ data: sig });
    (fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false });
    await expect(uploadImage(file, 'avatars')).rejects.toThrow('Upload failed');
  });
});
