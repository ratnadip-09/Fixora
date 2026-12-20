import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { publishNotifications } from '../sockets';
import { ApiError } from '../utils/ApiError';
import { pageArgs, type PageParams } from '../utils/pagination';
import { notificationService } from './notification.service';

type Tx = Prisma.TransactionClient;

/** Keeps the denormalised rating on ProviderProfile in step with visible reviews. */
export async function recomputeRating(tx: Tx, providerId: string) {
  const agg = await tx.review.aggregate({ where: { providerId, isHidden: false }, _avg: { rating: true }, _count: { rating: true } });
  await tx.providerProfile.update({
    where: { id: providerId },
    data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 100) / 100, ratingCount: agg._count.rating },
  });
}

export const reviewService = {
  /** Only the customer of a COMPLETED booking, once per booking. */
  async create(customerId: string, input: { bookingId: string; rating: number; comment?: string }) {
    try {
      const { review, note } = await prisma.$transaction(async (tx) => {
        const b = await tx.booking.findUnique({
          where: { id: input.bookingId },
          select: { customerId: true, providerId: true, status: true, review: { select: { id: true } }, provider: { select: { userId: true } }, service: { select: { title: true } }, customer: { select: { name: true } } },
        });
        if (!b || b.customerId !== customerId) throw ApiError.notFound('Booking not found');
        if (b.status !== 'COMPLETED') throw ApiError.conflict('You can review a service once it has been completed');
        if (b.review) throw ApiError.conflict('You have already reviewed this booking');

        const review = await tx.review.create({ data: { bookingId: input.bookingId, customerId, providerId: b.providerId, rating: input.rating, comment: input.comment } });
        await recomputeRating(tx, b.providerId);
        const note = await notificationService.create(tx, b.provider.userId, 'REVIEW_RECEIVED', 'New review',
          `${b.customer.name} rated “${b.service.title}” ${input.rating}/5`, { reviewId: review.id });
        return { review, note };
      });
      publishNotifications([note]);
      return review;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw ApiError.conflict('You have already reviewed this booking');
      throw e;
    }
  },

  async listMine(customerId: string, p: PageParams) {
    const [total, items] = await prisma.$transaction([
      prisma.review.count({ where: { customerId } }),
      prisma.review.findMany({
      where: { customerId }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], ...pageArgs(p),
      select: { id: true, rating: true, comment: true, providerReply: true, createdAt: true, isHidden: true, provider: { select: { id: true, businessName: true } }, booking: { select: { id: true, service: { select: { title: true } } } } },
      }),
    ]);
    return { items, total };
  },

  async listForProvider(userId: string, p: PageParams) {
    const where = { provider: { userId }, isHidden: false };
    const [total, items] = await prisma.$transaction([
      prisma.review.count({ where }),
      prisma.review.findMany({
        where, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], ...pageArgs(p),
        select: { id: true, rating: true, comment: true, providerReply: true, repliedAt: true, createdAt: true, customer: { select: { name: true } }, booking: { select: { service: { select: { title: true } } } } },
      }),
    ]);
    return { items, total };
  },

  async reply(userId: string, reviewId: string, reply: string) {
    const { count } = await prisma.review.updateMany({ where: { id: reviewId, provider: { userId } }, data: { providerReply: reply, repliedAt: new Date() } });
    if (!count) throw ApiError.notFound('Review not found');
  },

  async setHidden(reviewId: string, isHidden: boolean) {
    return prisma.$transaction(async (tx) => {
      const r = await tx.review.update({ where: { id: reviewId }, data: { isHidden }, select: { id: true, isHidden: true, providerId: true } }).catch((e) => {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') throw ApiError.notFound('Review not found');
        throw e;
      });
      await recomputeRating(tx, r.providerId);
      return { id: r.id, isHidden: r.isHidden };
    });
  },
};
