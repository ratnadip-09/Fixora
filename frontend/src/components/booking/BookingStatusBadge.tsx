import type { BookingStatus } from '@/types';
import { Badge } from '@/components/ui/Badge';

const map: Record<BookingStatus, { label: string; tone: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' }> = {
  PENDING: { label: 'Pending', tone: 'warning' },
  ACCEPTED: { label: 'Accepted', tone: 'primary' },
  REJECTED: { label: 'Declined', tone: 'danger' },
  IN_PROGRESS: { label: 'In progress', tone: 'primary' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export const BookingStatusBadge = ({ status }: { status: BookingStatus }) => <Badge tone={map[status].tone}>{map[status].label}</Badge>;
