import type http from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { verifyAccessToken } from '../utils/jwt';

let io: Server | null = null;

/** Real-time channel. Each signed-in user joins a private room named after their id. */
export function initSockets(server: http.Server) {
  io = new Server(server, { cors: { origin: env.CLIENT_URL, credentials: true } });

  io.use((socket, next) => {
    try {
      // Verified at connect time; clients pass a fresh token on every (re)connect.
      socket.data.userId = verifyAccessToken(String(socket.handshake.auth?.token ?? '')).sub;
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

export const closeSockets = () => io?.close();

/**
 * Call AFTER the database transaction that created the notifications has committed,
 * so a rolled-back change can never produce a phantom alert. No-op when sockets aren't running.
 */
export function publishNotifications(items: { userId: string }[]) {
  for (const n of items) io?.to(`user:${n.userId}`).emit('notification', n);
}
