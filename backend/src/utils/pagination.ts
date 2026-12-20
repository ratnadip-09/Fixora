import { z } from 'zod';

/** Zod fields for `?page=&pageSize=` (reuse in any list endpoint). */
export const paginationFields = (defaultSize = 20, maxSize = 100) => ({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(maxSize).default(defaultSize),
});
export const paginationQuery = (defaultSize = 20, maxSize = 100) => z.object(paginationFields(defaultSize, maxSize));

export interface PageParams { page: number; pageSize: number }

/** Prisma `skip`/`take` for a page. */
export const pageArgs = ({ page, pageSize }: PageParams) => ({ skip: (page - 1) * pageSize, take: pageSize });

/** Metadata added next to each list's existing key, so older clients keep working. */
export const pageMeta = (total: number, page: number, pageSize: number) => ({ total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) });
