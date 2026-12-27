import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { updateMe } from '@/services/endpoints';
import { Button } from '@/components/ui/Button';
import { ImageUploader } from '@/components/uploads/ImageUploader';
import { Input } from '@/components/ui/Input';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(80),
  phone: z.string().trim().regex(/^(\+?[0-9\s-]{7,15})?$/, 'Enter a valid phone number'),
});
type Values = z.infer<typeof schema>;

/** Personal details shared by every role. */
export function AccountForm() {
  const { user, refreshUser } = useAuth();
  const { notify } = useToast();
  const [avatar, setAvatar] = useState<string[]>(user?.avatarUrl ? [user.avatarUrl] : []);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' },
  });

  const onSubmit = async (v: Values) => {
    try {
      await updateMe({ name: v.name, phone: v.phone, avatarUrl: avatar[0] ?? '' });
      await refreshUser();
      notify('success', 'Profile saved.');
    } catch (e) {
      notify('error', getErrorMessage(e));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-xl space-y-4 rounded-xl border border-line bg-white p-6" noValidate>
      <h2 className="text-lg font-bold">Your details</h2>
      <ImageUploader label="Profile photo" folder="avatars" value={avatar} onChange={setAvatar} />
      <Input label="Full name" error={errors.name?.message} {...register('name')} />
      <Input label="Email" value={user?.email ?? ''} disabled hint="Email can’t be changed yet." readOnly />
      <Input label="Phone" type="tel" error={errors.phone?.message} {...register('phone')} />
      <Button type="submit" loading={isSubmitting}>Save changes</Button>
    </form>
  );
}
