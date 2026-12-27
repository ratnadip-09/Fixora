import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getErrorMessage } from '@/services/api';
import { fetchAdminBookings } from '@/services/endpoints';
import { formatDateTime, formatPrice } from '@/utils/format';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { DataTable, Pager } from '@/components/ui/DataTable';
import { ErrorState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Field';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

export default function AdminBookings() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const params = { status: status || undefined, page };
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.bookings(params), queryFn: () => fetchAdminBookings(params), placeholderData: (p) => p });
  return (
    <>
      <PageHeading title="Bookings" subtitle="Monitor every booking on the platform. Street addresses are not shown here." />
      <div className="mb-4 max-w-xs">
        <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {['PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED'].map((s) => <option key={s} value={s}>{s.replace('_', ' ').toLowerCase()}</option>)}
        </Select>
      </div>
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} /> : isLoading || !data ? <Skeleton className="h-64" /> : (
        <>
          <DataTable caption="Bookings" rows={data.items} columns={[
            { header: 'Service', cell: (b) => <><p className="font-semibold">{b.service.title}</p><p className="text-xs text-ink-muted">{b.serviceCity}</p></> },
            { header: 'Customer', cell: (b) => b.customer.name },
            { header: 'Provider', cell: (b) => b.provider.businessName },
            { header: 'When', cell: (b) => formatDateTime(b.startsAt, b.provider.timeZone) },
            { header: 'Price', cell: (b) => formatPrice(b.finalPrice ?? b.estimatedPrice) },
            { header: 'Status', cell: (b) => <BookingStatusBadge status={b.status} /> },
          ]} />
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </>
      )}
    </>
  );
}
