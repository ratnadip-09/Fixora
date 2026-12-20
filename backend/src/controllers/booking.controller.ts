import type { Request } from 'express';
import { availabilityService } from '../services/availability.service';
import { bookingService } from '../services/booking.service';
import { notificationService } from '../services/notification.service';
import { asyncHandler } from '../utils/asyncHandler';
import { pageMeta } from '../utils/pagination';

const uid = (req: Request) => req.auth!.userId;
const viewerOf = (req: Request) => (req.auth!.role === 'PROVIDER' ? 'PROVIDER' : 'CUSTOMER') as 'PROVIDER' | 'CUSTOMER';

export const bookingController = {
  create: asyncHandler(async (req, res) => res.status(201).json({ booking: await bookingService.create(uid(req), req.body) })),
  list: asyncHandler(async (req, res) => {
    const { items, total, page, pageSize } = await bookingService.list(uid(req), viewerOf(req), req.query as never);
    res.json({ bookings: items, ...pageMeta(total, page, pageSize) });
  }),
  get: asyncHandler(async (req, res) => res.json({ booking: await bookingService.get(uid(req), viewerOf(req), req.params.id) })),
  transition: asyncHandler(async (req, res) =>
    res.json({ booking: await bookingService.transition(uid(req), req.auth!.role, req.params.id, req.body) }),
  ),
  summary: asyncHandler(async (req, res) => res.json(await bookingService.summary(uid(req), viewerOf(req)))),

  slots: asyncHandler(async (req, res) => res.json(await availabilityService.slotsForService(req.params.id, req.query.date as string))),
  getAvailability: asyncHandler(async (req, res) => res.json(await availabilityService.getMine(uid(req)))),
  setAvailability: asyncHandler(async (req, res) => res.json(await availabilityService.replaceMine(uid(req), req.body.windows))),

  notifications: asyncHandler(async (req, res) => {
    const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
    const { items, unread, total } = await notificationService.list(uid(req), { page, pageSize });
    res.json({ items, unread, ...pageMeta(total, page, pageSize) });
  }),
  markRead: asyncHandler(async (req, res) => {
    await notificationService.markRead(uid(req), req.params.id);
    res.status(204).end();
  }),
  markAllRead: asyncHandler(async (req, res) => {
    await notificationService.markAllRead(uid(req));
    res.status(204).end();
  }),
};
