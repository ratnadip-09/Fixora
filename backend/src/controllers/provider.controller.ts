import { providerService } from '../services/provider.service';
import { asyncHandler } from '../utils/asyncHandler';
import { pageMeta } from '../utils/pagination';

const uid = (req: { auth?: { userId: string } }) => req.auth!.userId;

export const providerController = {
  getProfile: asyncHandler(async (req, res) => res.json({ profile: await providerService.getMyProfile(uid(req)) })),
  updateProfile: asyncHandler(async (req, res) => res.json({ profile: await providerService.updateMyProfile(uid(req), req.body) })),
  listServices: asyncHandler(async (req, res) => {
    const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
    const { items, total } = await providerService.listMyServices(uid(req), { page, pageSize });
    res.json({ services: items, ...pageMeta(total, page, pageSize) });
  }),
  getService: asyncHandler(async (req, res) => res.json({ service: await providerService.getMyService(uid(req), req.params.id) })),
  createService: asyncHandler(async (req, res) => res.status(201).json({ service: await providerService.createService(uid(req), req.body) })),
  updateService: asyncHandler(async (req, res) => res.json({ service: await providerService.updateService(uid(req), req.params.id, req.body) })),
  deleteService: asyncHandler(async (req, res) => {
    await providerService.deleteService(uid(req), req.params.id);
    res.status(204).end();
  }),
};
