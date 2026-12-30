import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, setSessionUser } from './api';

const respond = (config: InternalAxiosRequestConfig, status: number, data: unknown = {}) => {
  const response = { config, status, data, headers: {}, statusText: '' };
  if (status < 400) return Promise.resolve(response);
  return Promise.reject(new AxiosError('failed', undefined, config, undefined, response));
};

/** The first call to /bookings finds the access token expired; the refresh cookie belongs to `cookieOwner`. */
function server(cookieOwner: string) {
  const calls: string[] = [];
  api.defaults.adapter = (config) => {
    calls.push(config.url!);
    if (config.url === '/auth/refresh') return respond(config, 200, { accessToken: 't2', user: { id: cookieOwner } });
    return respond(config, calls.filter((u) => u === config.url).length === 1 ? 401 : 200);
  };
  return calls;
}

describe('silent refresh', () => {
  beforeEach(() => setSessionUser('a'));

  it('repeats the request for the same user', async () => {
    const calls = server('a');
    await expect(api.post('/bookings')).resolves.toMatchObject({ status: 200 });
    expect(calls).toEqual(['/bookings', '/auth/refresh', '/bookings']);
  });

  it('does not repeat it as another user, and announces the switch', async () => {
    const calls = server('b');
    const switched = vi.fn();
    window.addEventListener('fixora:session-user', switched);
    await expect(api.post('/bookings')).rejects.toThrow();
    expect(calls).toEqual(['/bookings', '/auth/refresh']);
    expect(switched).toHaveBeenCalledOnce();
    window.removeEventListener('fixora:session-user', switched);
  });
});
