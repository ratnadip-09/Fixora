import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import { api, refreshSession } from '@/services/api';

vi.mock('@/services/api', () => ({
  api: { post: vi.fn(), get: vi.fn() },
  refreshSession: vi.fn(),
  setAccessToken: vi.fn(),
  setSessionUser: vi.fn(),
}));

const userA = { id: 'a', name: 'User A', role: 'CUSTOMER' };
const userB = { id: 'b', name: 'User B', role: 'CUSTOMER' };
const KEY = ['notifications'];

async function signedInAsA() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  const { result } = renderHook(() => useAuth(), { wrapper });
  await waitFor(() => expect(result.current.user?.id).toBe('a'));
  client.setQueryData(KEY, 'private data of A');
  return { client, result };
}

describe('cached data when the signed-in user changes', () => {
  beforeEach(() => {
    vi.mocked(refreshSession).mockResolvedValue({ user: userA, accessToken: 't' } as never);
    vi.mocked(api.post).mockResolvedValue({ data: {} });
  });

  it('is removed on sign-out', async () => {
    const { client, result } = await signedInAsA();
    await act(() => result.current.logout());
    expect(client.getQueryData(KEY)).toBeUndefined();
  });

  it('is removed on sign-out even when the server call fails', async () => {
    const { client, result } = await signedInAsA();
    vi.mocked(api.post).mockRejectedValue(new Error('offline'));
    await act(() => result.current.logout().catch(() => undefined));
    expect(client.getQueryData(KEY)).toBeUndefined();
  });

  it('is removed when the session expires', async () => {
    const { client } = await signedInAsA();
    act(() => void window.dispatchEvent(new Event('fixora:session-expired')));
    expect(client.getQueryData(KEY)).toBeUndefined();
  });

  it('is removed when a different account signs in', async () => {
    const { client, result } = await signedInAsA();
    vi.mocked(api.post).mockResolvedValue({ data: { user: userB, accessToken: 't2' } });
    await act(async () => void (await result.current.login('b@x.com', 'Password123')));
    expect(client.getQueryData(KEY)).toBeUndefined();
  });

  it('is removed when another tab has signed in as someone else', async () => {
    const { client, result } = await signedInAsA();
    act(() => void window.dispatchEvent(new CustomEvent('fixora:session-user', { detail: userB })));
    expect(result.current.user?.id).toBe('b');
    expect(client.getQueryData(KEY)).toBeUndefined();
  });

  it('is kept when the same user is refreshed', async () => {
    const { client, result } = await signedInAsA();
    vi.mocked(api.get).mockResolvedValue({ data: { user: { ...userA, name: 'Renamed' } } });
    await act(() => result.current.refreshUser());
    expect(client.getQueryData(KEY)).toBe('private data of A');
  });
});
