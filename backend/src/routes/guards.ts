import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { paginationQuery } from '../utils/pagination';

/** Route guards: signed in, with one of the listed roles. */
export const provider = [authenticate, authorize('PROVIDER')] as const;
export const admin = [authenticate, authorize('ADMIN')] as const;
export const customer = [authenticate, authorize('CUSTOMER')] as const;
export const party = [authenticate, authorize('CUSTOMER', 'PROVIDER')] as const;

// Lists that used to return everything keep generous defaults (100); lists that were capped keep their old caps.
export const paged100 = validate({ query: paginationQuery(100) });
export const paged30 = validate({ query: paginationQuery(30) });
