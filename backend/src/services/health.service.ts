import { prisma } from '../config/prisma';

export const healthService = {
  /** True when the database answers a trivial query. */
  async isDatabaseUp(): Promise<boolean> {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  },
};
