import { categoryService } from '../services/category.service';
import { asyncHandler } from '../utils/asyncHandler';

export const categoryController = {
  list: asyncHandler(async (_req, res) => res.json({ categories: await categoryService.listActive() })),
};
