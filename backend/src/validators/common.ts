import { z } from 'zod';

export const idParam = z.object({ id: z.string().uuid('Invalid id') });

/** Treat empty strings from forms as "not provided". */
export const emptyToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);
