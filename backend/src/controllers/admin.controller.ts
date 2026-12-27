import { adminService } from '../services/admin.service';
import { asyncHandler } from '../utils/asyncHandler';

export const adminController = {
  stats: asyncHandler(async (_req, res) => res.json(await adminService.stats())),
  listCategories: asyncHandler(async (_req, res) => res.json({ categories: await adminService.listCategories() })),
  createCategory: asyncHandler(async (req, res) => res.status(201).json({ category: await adminService.createCategory(req.body) })),
  updateCategory: asyncHandler(async (req, res) => res.json({ category: await adminService.updateCategory(req.params.id, req.body) })),
  listProviders: asyncHandler(async (req, res) =>
    res.json({ providers: await adminService.listProviders(req.query.status as 'PENDING' | 'VERIFIED' | 'REJECTED' | undefined) }),
  ),
  setVerification: asyncHandler(async (req, res) =>
    res.json({ provider: await adminService.setVerification(req.params.id, req.body.status, req.body.note) }),
  ),
};
