import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';
import { slugify } from '../utils/slug';
import { disconnectUser, publishNotifications } from '../sockets';
import { invalidateAccountStatus } from './account-status.service';
import { notificationService } from './notification.service';

type CategoryInput = { name: string; description: string; imageUrl?: string; isActive?: boolean };

export const adminService = {
  /** Real counts from PostgreSQL – no hardcoded numbers. */
  async stats() {
    const [customers, providers, verifiedProviders, pendingProviders, bookings, completedBookings, pendingBookings] =
      await Promise.all([
        prisma.user.count({ where: { role: 'CUSTOMER' } }),
        prisma.user.count({ where: { role: 'PROVIDER' } }),
        prisma.providerProfile.count({ where: { verificationStatus: 'VERIFIED' } }),
        prisma.providerProfile.count({ where: { verificationStatus: 'PENDING' } }),
        prisma.booking.count(),
        prisma.booking.count({ where: { status: 'COMPLETED' } }),
        prisma.booking.count({ where: { status: 'PENDING' } }),
      ]);
    return {
      customers,
      providers,
      verifiedProviders,
      unverifiedProviders: providers - verifiedProviders,
      pendingProviders,
      bookings,
      completedBookings,
      pendingBookings,
    };
  },

  listCategories: () =>
    prisma.serviceCategory.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { services: true } } } }),

  async createCategory(data: CategoryInput) {
    return prisma.serviceCategory.create({ data: { ...data, slug: slugify(data.name) } });
  },

  async updateCategory(id: string, data: Partial<CategoryInput>) {
    try {
      return await prisma.serviceCategory.update({
        where: { id },
        data: { ...data, ...(data.name ? { slug: slugify(data.name) } : {}) },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') throw ApiError.notFound('Category not found');
      throw e;
    }
  },

  async listProviders(status?: 'PENDING' | 'VERIFIED' | 'REJECTED') {
    return prisma.providerProfile.findMany({
      where: status ? { verificationStatus: status } : {},
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, businessName: true, bio: true, city: true, experienceYears: true, verificationStatus: true,
        verificationNote: true, createdAt: true,
        user: { select: { name: true, email: true, phone: true, status: true } },
        _count: { select: { services: true } },
      },
    });
  },

  /** Status change and the provider's notification commit together. */
  async setVerification(id: string, status: 'PENDING' | 'VERIFIED' | 'REJECTED', note?: string) {
    try {
      const { out, alert } = await prisma.$transaction(async (tx) => {
        const updated = await tx.providerProfile.update({
          where: { id },
          data: { verificationStatus: status, verificationNote: note ?? null, verifiedAt: status === 'VERIFIED' ? new Date() : null },
          select: { id: true, userId: true, verificationStatus: true, verificationNote: true },
        });
        const text = {
          VERIFIED: 'Your profile is verified. Customers can now find and book you.',
          REJECTED: `Your verification was not approved.${note ? ` Note: ${note}` : ''}`,
          PENDING: 'Your profile is back in the verification queue.',
        }[status];
        const alert = await notificationService.create(tx, updated.userId, 'PROVIDER_VERIFICATION', 'Verification update', text);
        const { userId: _u, ...out } = updated;
        return { out, alert };
      });
      publishNotifications([alert]);
      return out;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') throw ApiError.notFound('Provider not found');
      throw e;
    }
  },

  // ── Users
  async listUsers(q: { q?: string; role?: 'CUSTOMER' | 'PROVIDER' | 'ADMIN'; status?: 'ACTIVE' | 'SUSPENDED'; page: number; pageSize: number }) {
    const where: Prisma.UserWhereInput = {
      ...(q.role ? { role: q.role } : {}),
      ...(q.status ? { status: q.status } : {}),
      ...(q.q ? { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { email: { contains: q.q, mode: 'insensitive' } }] } : {}),
    };
    const [total, items] = await prisma.$transaction([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true, providerProfile: { select: { businessName: true, verificationStatus: true } } },
      }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  },

  /** Suspending also revokes refresh tokens. Admin accounts can't be changed from this screen. */
  async setUserStatus(adminId: string, id: string, status: 'ACTIVE' | 'SUSPENDED') {
    const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!target) throw ApiError.notFound('User not found');
    if (target.role === 'ADMIN' || target.id === adminId) throw ApiError.forbidden('Administrator accounts can’t be suspended here');
    const updated = await prisma.user.update({
      where: { id },
      data: { status, ...(status === 'SUSPENDED' ? { tokenVersion: { increment: 1 } } : {}) },
      select: { id: true, status: true },
    });
    invalidateAccountStatus(id); // takes effect on the very next request
    if (status === 'SUSPENDED') disconnectUser(id);
    return updated;
  },

  // ── Services
  async listServices(q: { q?: string; active?: 'true' | 'false'; page: number; pageSize: number }) {
    const where: Prisma.ServiceWhereInput = {
      ...(q.active ? { isActive: q.active === 'true' } : {}),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { provider: { businessName: { contains: q.q, mode: 'insensitive' } } }] } : {}),
    };
    const [total, rows] = await prisma.$transaction([
      prisma.service.count({ where }),
      prisma.service.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: { id: true, title: true, basePrice: true, priceUnit: true, isActive: true, category: { select: { name: true } }, provider: { select: { businessName: true } } },
      }),
    ]);
    return { items: rows.map((r) => ({ ...r, basePrice: Number(r.basePrice) })), total, page: q.page, pageSize: q.pageSize };
  },

  async setServiceActive(id: string, isActive: boolean) {
    const { count } = await prisma.service.updateMany({ where: { id }, data: { isActive } });
    if (!count) throw ApiError.notFound('Service not found');
    return { id, isActive };
  },

  // ── Bookings
  async listBookings(q: { status?: string; page: number; pageSize: number }) {
    const where: Prisma.BookingWhereInput = q.status ? { status: q.status as never } : {};
    const [total, rows] = await prisma.$transaction([
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: { id: true, status: true, startsAt: true, createdAt: true, estimatedPrice: true, finalPrice: true, serviceCity: true, service: { select: { title: true } }, customer: { select: { name: true } }, provider: { select: { businessName: true, timeZone: true } } },
      }),
    ]);
    return { items: rows.map((r) => ({ ...r, estimatedPrice: Number(r.estimatedPrice), finalPrice: r.finalPrice === null ? null : Number(r.finalPrice) })), total, page: q.page, pageSize: q.pageSize };
  },

  // ── Reviews
  async listReviews(q: { hidden?: 'true' | 'false'; page: number; pageSize: number }) {
    const where: Prisma.ReviewWhereInput = q.hidden ? { isHidden: q.hidden === 'true' } : {};
    const [total, items] = await prisma.$transaction([
      prisma.review.count({ where }),
      prisma.review.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: { id: true, rating: true, comment: true, providerReply: true, isHidden: true, createdAt: true, customer: { select: { name: true } }, provider: { select: { businessName: true } } },
      }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  },

  // ── Complaints
  async listComplaints(q: { status?: string; page: number; pageSize: number }) {
    const where: Prisma.ComplaintWhereInput = q.status ? { status: q.status as never } : {};
    const [total, items] = await prisma.$transaction([
      prisma.complaint.count({ where }),
      prisma.complaint.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: { id: true, subject: true, description: true, status: true, adminResponse: true, createdAt: true, resolvedAt: true, author: { select: { name: true, email: true, role: true } }, against: { select: { name: true, role: true } }, booking: { select: { id: true, service: { select: { title: true } } } } },
      }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  },

  async updateComplaint(id: string, status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED', adminResponse?: string) {
    const { out, alert } = await prisma.$transaction(async (tx) => {
      const c = await tx.complaint.findUnique({ where: { id }, select: { authorId: true, subject: true } });
      if (!c) throw ApiError.notFound('Complaint not found');
      const closed = status === 'RESOLVED' || status === 'DISMISSED';
      const out = await tx.complaint.update({
        where: { id }, data: { status, adminResponse: adminResponse ?? null, resolvedAt: closed ? new Date() : null }, select: { id: true, status: true, adminResponse: true },
      });
      const alert = await notificationService.create(tx, c.authorId, 'GENERAL', `Update on your report: ${c.subject}`,
        adminResponse ? `Status: ${status.toLowerCase().replace('_', ' ')}. ${adminResponse}` : `Status: ${status.toLowerCase().replace('_', ' ')}`, { complaintId: id });
      return { out, alert };
    });
    publishNotifications([alert]);
    return out;
  },

  /** Read-only view of the rules the platform currently enforces (set by environment variables). */
  settings: () => ({
    bookingMinNoticeHours: env.BOOKING_MIN_NOTICE_HOURS,
    bookingMaxAdvanceDays: env.BOOKING_MAX_ADVANCE_DAYS,
    cancelCutoffHours: env.CANCEL_CUTOFF_HOURS,
    slotStepMinutes: env.SLOT_STEP_MINUTES,
    uploadsEnabled: !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
  }),
};
