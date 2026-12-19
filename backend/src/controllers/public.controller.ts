import { searchService } from '../services/search.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const publicController = {
  search: asyncHandler(async (req, res) => {
    res.json(await searchService.search(req.query as never));
  }),
  service: asyncHandler(async (req, res) => {
    const s = await searchService.getService(req.params.id);
    if (!s) throw ApiError.notFound('Service not found');
    res.json({ service: s });
  }),
  provider: asyncHandler(async (req, res) => {
    const p = await searchService.getProvider(req.params.id);
    if (!p) throw ApiError.notFound('Provider not found');
    res.json({ provider: p });
  }),
};
