import { PageHeading } from '@/components/ui/PageHeading';
import { AccountForm } from './AccountForm';

export default function CustomerProfile() {
  return (
    <>
      <PageHeading title="Profile" subtitle="Keep your contact details up to date so providers can reach you." />
      <AccountForm />
    </>
  );
}
