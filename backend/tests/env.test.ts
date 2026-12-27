import { parse } from 'dotenv';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { envSchema } from '../src/config/env';

const example = readFileSync(resolve(__dirname, '../.env.example'), 'utf8');
const secrets = { JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'b'.repeat(32) };

describe('environment configuration', () => {
  it('documents every variable the API reads in .env.example', () => {
    const documented = new Set([...example.matchAll(/^(?:# )?([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));
    expect(Object.keys(envSchema.shape).filter((key) => !documented.has(key))).toEqual([]);
  });

  it('accepts the example file once the secrets are filled in', () => {
    expect(envSchema.safeParse({ ...parse(example), ...secrets }).success).toBe(true);
  });

  it('refuses to start while the example secrets are empty', () => {
    expect(envSchema.safeParse(parse(example)).success).toBe(false);
  });

  it('reduces CLIENT_URL to the origin the browser sends', () => {
    const env = envSchema.parse({ ...parse(example), ...secrets, CLIENT_URL: 'https://fixora.vercel.app/' });
    expect(env.CLIENT_URL).toBe('https://fixora.vercel.app');
  });
});
