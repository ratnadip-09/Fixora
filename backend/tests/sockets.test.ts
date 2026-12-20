import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const status = vi.hoisted(() => ({ value: 'ACTIVE' as string | null }));
vi.mock('../src/services/account-status.service', () => ({ getAccountStatus: async () => status.value, invalidateAccountStatus: () => undefined }));

import { closeSockets, disconnectUser, initSockets, publishNotifications } from '../src/sockets';
import { signAccessToken } from '../src/utils/jwt';

let server: http.Server;
let url: string;
const sockets: Socket[] = [];

const open = (token?: string) => {
  const s = connect(url, { auth: { token }, transports: ['websocket'], reconnection: false });
  sockets.push(s);
  return s;
};
const once = <T,>(s: Socket, ev: string) => new Promise<T>((res) => s.once(ev, res));

beforeAll(async () => {
  server = http.createServer();
  initSockets(server);
  await new Promise<void>((r) => server.listen(0, r));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  sockets.forEach((s) => s.close());
  closeSockets();
  server.close();
});

describe('real-time notifications', () => {
  it('rejects connections without a valid token', async () => {
    const err = await once<Error>(open('garbage'), 'connect_error');
    expect(err.message).toBe('unauthorized');
    expect((await once<Error>(open(undefined), 'connect_error')).message).toBe('unauthorized');
  });

  it('delivers a notification only to its recipient', async () => {
    const alice = open(signAccessToken({ sub: 'alice', role: 'CUSTOMER' }));
    const bob = open(signAccessToken({ sub: 'bob', role: 'PROVIDER' }));
    await Promise.all([once(alice, 'connect'), once(bob, 'connect')]);

    let bobGot = false;
    bob.on('notification', () => (bobGot = true));
    const received = once<{ title: string }>(alice, 'notification');
    publishNotifications([{ userId: 'alice', title: 'Booking accepted' } as { userId: string }]);

    expect((await received).title).toBe('Booking accepted');
    await new Promise((r) => setTimeout(r, 100));
    expect(bobGot).toBe(false);
  });

  it('refuses suspended accounts and drops live connections on suspension', async () => {
    status.value = 'SUSPENDED';
    expect((await once<Error>(open(signAccessToken({ sub: 'carol', role: 'CUSTOMER' })), 'connect_error')).message).toBe('unauthorized');

    status.value = 'ACTIVE';
    const dave = open(signAccessToken({ sub: 'dave', role: 'CUSTOMER' }));
    await once(dave, 'connect');
    const closed = once<string>(dave, 'disconnect');
    disconnectUser('dave');
    expect(await closed).toBe('io server disconnect');
  });
});
