import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage, getFieldErrors } from '@/services/api';
import { createService, fetchCategories, fetchMyService, updateService } from '@/services/endpoints';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { Select, Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PageHeading } from '@/components/ui/PageHeading';
import { queryKeys } from '@/services/queryKeys';

const num = (msg: string) => ({ error: msg }); // zod 4: one `error` option replaces invalid_type_error/required_error
const schema = z.object({
  categoryId: z.string().uuid('Choose a category'),
  title: z.string().trim().min(3, 'Enter at least 3 characters').max(100),
  description: z.string().trim().min(10, 'Describe the service in at least 10 characters').max(1500),
  basePrice: z.number(num('Enter a price')).positive('Enter a price above 0'),
  priceUnit: z.enum(['FIXED', 'HOURLY']),
  durationMinutes: z.number(num('Enter a duration')).int().min(15, 'At least 15 minutes').max(720, 'At most 12 hours'),
});
type Values = z.infer<typeof schema>;

export default function ServiceForm() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { notify } = useToast();
  const categories = useQuery({ queryKey: queryKeys.categories, queryFn: fetchCategories });
  const existing = useQuery({ queryKey: queryKeys.myServices.one(id), queryFn: () => fetchMyService(id!), enabled: editing });

  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { priceUnit: 'FIXED', durationMinutes: 60 },
  });
  useEffect(() => { if (existing.data) reset(existing.data); }, [existing.data, reset]);

  const onSubmit = async (v: Values) => {
    try {
      if (editing) await updateService(id!, v);
      else await createService(v);
      await qc.invalidateQueries({ queryKey: queryKeys.myServices.all });
      notify('success', editing ? 'Service updated.' : 'Service added.');
      navigate('/provider/services');
    } catch (e) {
      const fields = getFieldErrors(e);
      const keys = Object.keys(fields);
      if (keys.length) keys.forEach((k) => setError(k as keyof Values, { message: fields[k] }));
      else notify('error', getErrorMessage(e));
    }
  };

  if (existing.error) return <ErrorState message={getErrorMessage(existing.error, 'We couldn’t load this service.')} />;

  return (
    <>
      <PageHeading title={editing ? 'Edit service' : 'Add a service'} subtitle="Customers see the price and duration before they book." />
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl space-y-4 rounded-xl border border-line bg-white p-6" noValidate>
        <Select label="Category" error={errors.categoryId?.message} {...register('categoryId')}>
          <option value="">Choose a category</option>
          {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Input label="Service title" placeholder="Tap and pipe leak repair" error={errors.title?.message} {...register('title')} />
        <Textarea label="Description" hint="What’s included, what to expect, anything customers should prepare." error={errors.description?.message} {...register('description')} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Price" type="number" step="0.01" min={0} error={errors.basePrice?.message} {...register('basePrice', { valueAsNumber: true })} />
          <Select label="Charged" error={errors.priceUnit?.message} {...register('priceUnit')}>
            <option value="FIXED">Per job</option>
            <option value="HOURLY">Per hour</option>
          </Select>
          <Input label="Duration (minutes)" type="number" step={15} min={15} error={errors.durationMinutes?.message} {...register('durationMinutes', { valueAsNumber: true })} />
        </div>
        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={isSubmitting}>{editing ? 'Save changes' : 'Add service'}</Button>
          <Button type="button" variant="ghost" onClick={() => navigate('/provider/services')}>Cancel</Button>
        </div>
      </form>
    </>
  );
}
