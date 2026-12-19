import type { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';

type Db = Prisma.TransactionClient;

export const notificationService = {
  /** Always pass the caller's transaction so the notification commits or rolls back with the change. */
  create: (db: Db, userId: string, type: NotificationType, title: string, message: string, data?: Prisma.InputJsonValue) =>
    db.notification.create({ data: { userId, type, title, message, data } }),

  async list(userId: string, limit = 30) {
    const [items, unread] = await prisma.$transaction([
      prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: limit }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);
    return { items, unread };
  },

  async markRead(userId: string, id: string) {
    const { count } = await prisma.notification.updateMany({ where: { id, userId }, data: { isRead: true } });
    if (!count) throw ApiError.notFound('Notification not found');
  },

  markAllRead: (userId: string) => prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } }),
};
