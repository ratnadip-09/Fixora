import type http from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { getAccountStatus } from '../services/account-status.service';
import { verifyAccessToken } from '../utils/jwt';

let io: Server | null = null;

/** Real-time channel. Each signed-in user joins a private room named after their id. */
export function initSockets(server: http.Server) {
  io = new Server(server, { cors: { origin: env.CLIENT_URL, credentials: true } });

  io.use(async (socket, next) => {
    try {
      // Verified at connect time; clients pass a fresh token on every (re)connect.
      const userId = verifyAccessToken(String(socket.handshake.auth?.token ?? '')).sub;
      if ((await getAccountStatus(userId)) !== 'ACTIVE') throw new Error('inactive');
      socket.data.userId = userId;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });
  return io;
}

/** Drops every live connection of a user (used when an account is suspended). */
export const disconnectUser = (userId: string) => io?.in(`user:${userId}`).disconnectSockets(true);

export const closeSockets = () => io?.close();

/**
 * Call AFTER the database transaction that created the notifications has committed,
 * so a rolled-back change can never produce a phantom alert. No-op when sockets aren't running.
 */
export function publishNotifications(items: { userId: string }[]) {
  for (const n of items) io?.to(`user:${n.userId}`).emit('notification', n);
}
