import type { Request } from 'express';
import { adminService } from '../services/admin.service';
import { analyticsService } from '../services/analytics.service';
import { complaintService } from '../services/complaint.service';
import { favoriteService } from '../services/favorite.service';
import { reviewService } from '../services/review.service';
import { asyncHandler } from '../utils/asyncHandler';
import { pageMeta } from '../utils/pagination';

const uid = (req: Request) => req.auth!.userId;
const pg = (req: Request) => req.query as unknown as { page: number; pageSize: number };

export const engagementController = {
  // reviews
  createReview: asyncHandler(async (req, res) => res.status(201).json({ review: await reviewService.create(uid(req), req.body) })),
  myReviews: asyncHandler(async (req, res) => {
    const { items, total } = await reviewService.listMine(uid(req), pg(req));
    res.json({ reviews: items, ...pageMeta(total, pg(req).page, pg(req).pageSize) });
  }),
  providerReviews: asyncHandler(async (req, res) => {
    const { items, total } = await reviewService.listForProvider(uid(req), pg(req));
    res.json({ reviews: items, ...pageMeta(total, pg(req).page, pg(req).pageSize) });
  }),
  replyReview: asyncHandler(async (req, res) => {
    await reviewService.reply(uid(req), req.params.id, req.body.reply);
    res.status(204).end();
  }),
  // favorites
  listFavorites: asyncHandler(async (req, res) => {
    const { items, total } = await favoriteService.list(uid(req), pg(req));
    res.json({ providers: items, ...pageMeta(total, pg(req).page, pg(req).pageSize) });
  }),
  addFavorite: asyncHandler(async (req, res) => {
    await favoriteService.add(uid(req), req.params.providerId);
    res.status(204).end();
  }),
  removeFavorite: asyncHandler(async (req, res) => {
    await favoriteService.remove(uid(req), req.params.providerId);
    res.status(204).end();
  }),
  // complaints
  createComplaint: asyncHandler(async (req, res) => res.status(201).json({ complaint: await complaintService.create(uid(req), req.auth!.role, req.body) })),
  myComplaints: asyncHandler(async (req, res) => {
    const { items, total } = await complaintService.listMine(uid(req), pg(req));
    res.json({ complaints: items, ...pageMeta(total, pg(req).page, pg(req).pageSize) });
  }),
  // analytics
  providerAnalytics: asyncHandler(async (req, res) => res.json(await analyticsService.provider(uid(req)))),
  adminAnalytics: asyncHandler(async (_req, res) => res.json(await analyticsService.admin())),
  // admin management
  adminUsers: asyncHandler(async (req, res) => res.json(await adminService.listUsers(req.query as never))),
  adminSetUserStatus: asyncHandler(async (req, res) => res.json({ user: await adminService.setUserStatus(uid(req), req.params.id, req.body.status) })),
  adminServices: asyncHandler(async (req, res) => res.json(await adminService.listServices(req.query as never))),
  adminSetServiceActive: asyncHandler(async (req, res) => res.json({ service: await adminService.setServiceActive(req.params.id, req.body.isActive) })),
  adminBookings: asyncHandler(async (req, res) => res.json(await adminService.listBookings(req.query as never))),
  adminReviews: asyncHandler(async (req, res) => res.json(await adminService.listReviews(req.query as never))),
  adminSetReviewHidden: asyncHandler(async (req, res) => res.json({ review: await reviewService.setHidden(req.params.id, req.body.isHidden) })),
  adminComplaints: asyncHandler(async (req, res) => res.json(await adminService.listComplaints(req.query as never))),
  adminUpdateComplaint: asyncHandler(async (req, res) => res.json({ complaint: await adminService.updateComplaint(req.params.id, req.body.status, req.body.adminResponse) })),
  adminSettings: asyncHandler(async (_req, res) => res.json(adminService.settings())),
};
