import { assertCanUpload, createUploadSignature } from '../services/upload.service';
import { userService } from '../services/user.service';
import { asyncHandler } from '../utils/asyncHandler';

export const userController = {
  updateMe: asyncHandler(async (req, res) => {
    res.json({ user: await userService.updateProfile(req.auth!.userId, req.body) });
  }),
  uploadSignature: asyncHandler(async (req, res) => {
    assertCanUpload(req.body.folder, req.auth!.role);
    res.json(createUploadSignature(req.body.folder));
  }),
};
