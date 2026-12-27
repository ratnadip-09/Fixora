import { useQuery, type QueryKey } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

interface Options<D> {
  queryKey: (page: number) => QueryKey;
  queryFn: (page: number) => Promise<D>;
  refetchInterval?: number;
}

/** A query for one page of a list, plus the current page number. */
export function usePagedQuery<D extends { pages: number }>({ queryKey, queryFn, refetchInterval }: Options<D>) {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: queryKey(page), queryFn: () => queryFn(page), refetchInterval });

  // Removing the last item on the last page would otherwise leave an empty page behind.
  const pages = query.data?.pages;
  useEffect(() => {
    if (pages && page > pages) setPage(pages);
  }, [page, pages]);

  return { ...query, page, setPage };
}
