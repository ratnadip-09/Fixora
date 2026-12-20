import { prisma } from '../config/prisma';
import { authService } from '../services/auth.service';
import { createUploadSignature } from '../services/upload.service';
import { asyncHandler } from '../utils/asyncHandler';

export const userController = {
  updateMe: asyncHandler(async (req, res) => {
    await prisma.user.update({ where: { id: req.auth!.userId }, data: req.body });
    res.json({ user: await authService.me(req.auth!.userId) });
  }),
  uploadSignature: asyncHandler(async (req, res) => {
    res.json(createUploadSignature(req.body.folder));
  }),
};
