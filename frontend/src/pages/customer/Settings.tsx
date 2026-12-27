import { ChangePasswordForm } from '@/components/account/ChangePasswordForm';
import { PageHeading } from '@/components/ui/PageHeading';

export default function CustomerSettings() {
  return (
    <>
      <PageHeading title="Settings" subtitle="Account security." />
      <ChangePasswordForm />
    </>
  );
}
