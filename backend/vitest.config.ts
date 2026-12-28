import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      JWT_ACCESS_SECRET: 'test_access_secret_test_access_secret_123',
      JWT_REFRESH_SECRET: 'test_refresh_secret_test_refresh_secret_123',
      CLIENT_URL: 'http://localhost:5173',
      CLOUDINARY_CLOUD_NAME: '',
      CLOUDINARY_API_KEY: '',
      CLOUDINARY_API_SECRET: '',
      CLOUDINARY_UPLOAD_PRESET: '',
    },
  },
});
