import http from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { closeSockets, initSockets } from './sockets';

const server = http.createServer(createApp());
initSockets(server);

server.listen(env.PORT, () => {
  console.log(`Fixora API listening on http://localhost:${env.PORT}/api`);
});

const shutdown = async () => {
  closeSockets();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
