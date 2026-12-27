import type { z } from 'zod';
import { prisma } from '../config/prisma';
import type { updateProfileSchema } from '../validators/marketplace.validators';
import { authService } from './auth.service';

export const userService = {
  /** Updates the signed-in user and returns them without secrets. */
  async updateProfile(userId: string, data: z.infer<typeof updateProfileSchema>) {
    await prisma.user.update({ where: { id: userId }, data });
    return authService.me(userId);
  },
};
