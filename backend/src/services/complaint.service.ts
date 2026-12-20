import type { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { publishNotifications } from '../sockets';
import { ApiError } from '../utils/ApiError';
import { pageArgs, type PageParams } from '../utils/pagination';
import { notificationService } from './notification.service';

export const complaintService = {
  /** Either party of a booking (or anyone, for a general issue) can file a complaint. */
  async create(userId: string, role: Role, input: { bookingId?: string; subject: string; description: string }) {
    const { complaint, notes } = await prisma.$transaction(async (tx) => {
      let againstUserId: string | undefined;
      if (input.bookingId) {
        const b = await tx.booking.findUnique({ where: { id: input.bookingId }, select: { customerId: true, provider: { select: { userId: true } } } });
        const isCustomer = b?.customerId === userId;
        const isProvider = b?.provider.userId === userId;
        if (!b || (!isCustomer && !isProvider)) throw ApiError.notFound('Booking not found');
        againstUserId = isCustomer ? b.provider.userId : b.customerId;
      }
      const complaint = await tx.complaint.create({ data: { authorId: userId, againstUserId, bookingId: input.bookingId, subject: input.subject, description: input.description } });
      const admins = await tx.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
      const notes = await Promise.all(admins.map((a) => notificationService.create(tx, a.id, 'GENERAL', 'New complaint', `${role.toLowerCase()} reported: ${input.subject}`, { complaintId: complaint.id })));
      return { complaint, notes };
    });
    publishNotifications(notes);
    return { id: complaint.id, status: complaint.status };
  },

  async listMine(userId: string, p: PageParams) {
    const [total, items] = await prisma.$transaction([
      prisma.complaint.count({ where: { authorId: userId } }),
      prisma.complaint.findMany({ where: { authorId: userId }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], ...pageArgs(p), select: { id: true, subject: true, status: true, adminResponse: true, createdAt: true } }),
    ]);
    return { items, total };
  },
};
