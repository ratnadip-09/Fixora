import type { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { pageArgs, type PageParams } from '../utils/pagination';

type Db = Prisma.TransactionClient;

export const notificationService = {
  /** Always pass the caller's transaction so the notification commits or rolls back with the change. */
  create: (db: Db, userId: string, type: NotificationType, title: string, message: string, data?: Prisma.InputJsonValue) =>
    db.notification.create({ data: { userId, type, title, message, data } }),

  async list(userId: string, p: PageParams) {
    const [items, unread, total] = await prisma.$transaction([
      prisma.notification.findMany({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], ...pageArgs(p) }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.notification.count({ where: { userId } }),
    ]);
    return { items, unread, total };
  },

  async markRead(userId: string, id: string) {
    const { count } = await prisma.notification.updateMany({ where: { id, userId }, data: { isRead: true } });
    if (!count) throw ApiError.notFound('Notification not found');
  },

  markAllRead: (userId: string) => prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } }),
};
