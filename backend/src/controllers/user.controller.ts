import { createUploadSignature } from '../services/upload.service';
import { userService } from '../services/user.service';
import { asyncHandler } from '../utils/asyncHandler';

export const userController = {
  updateMe: asyncHandler(async (req, res) => {
    res.json({ user: await userService.updateProfile(req.auth!.userId, req.body) });
  }),
  uploadSignature: asyncHandler(async (req, res) => {
    res.json(createUploadSignature(req.body.folder));
  }),
};
