import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { Field } from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { api, applyFieldErrors, getErrorMessage } from '@/lib/api';
import type { Plan } from '@/lib/types';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter a plan name').max(60),
  description: z.string().trim().max(300),
  price: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid price'),
  durationDays: z.string().regex(/^[1-9]\d{0,3}$/, 'Enter a number of days (1-3650)'),
  features: z.string(),
  isActive: z.boolean(),
});
type Values = z.infer<typeof schema>;

const blank: Values = { name: '', description: '', price: '', durationDays: '30', features: '', isActive: true };

export function PlanFormDialog({ open, onOpenChange, plan }: { open: boolean; onOpenChange: (o: boolean) => void; plan?: Plan | null }) {
  const qc = useQueryClient();
  const editing = !!plan;
  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: blank });

  useEffect(() => {
    if (!open) return;
    reset(
      plan
        ? {
            name: plan.name,
            description: plan.description ?? '',
            price: String(plan.price),
            durationDays: String(plan.durationDays),
            features: plan.features.join('\n'),
            isActive: plan.isActive,
          }
        : blank,
    );
  }, [open, plan, reset]);

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body = {
        name: v.name,
        description: v.description || undefined,
        price: Number(v.price),
        durationDays: Number(v.durationDays),
        features: v.features.split('\n').map((s) => s.trim()).filter(Boolean),
        isActive: v.isActive,
      };
      return editing && plan ? api.patch(`/plans/${plan.id}`, body) : api.post('/plans', body);
    },
    onSuccess: () => {
      toast.success(editing ? 'Plan updated' : 'Plan created');
      void qc.invalidateQueries({ queryKey: ['plans'] });
      onOpenChange(false);
    },
    onError: (err) => {
      if (!applyFieldErrors(err, setError)) toast.error(getErrorMessage(err));
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit plan' : 'New plan'}</DialogTitle>
          <DialogDescription>Changing a plan never alters memberships that were already sold.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-4" noValidate>
          <Field label="Plan name" htmlFor="p-name" required error={errors.name?.message}>
            <Input id="p-name" placeholder="e.g. Quarterly" aria-invalid={!!errors.name} {...register('name')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Price (INR)" htmlFor="p-price" required error={errors.price?.message}>
              <Input id="p-price" inputMode="decimal" aria-invalid={!!errors.price} {...register('price')} />
            </Field>
            <Field label="Duration (days)" htmlFor="p-days" required error={errors.durationDays?.message}>
              <Input id="p-days" inputMode="numeric" aria-invalid={!!errors.durationDays} {...register('durationDays')} />
            </Field>
          </div>
          <Field label="Description" htmlFor="p-desc" error={errors.description?.message}>
            <Input id="p-desc" {...register('description')} />
          </Field>
          <Field label="Features" htmlFor="p-features" hint="One per line (max 12).">
            <Textarea id="p-features" rows={4} placeholder={'Gym floor access\nLocker\nGroup classes'} {...register('features')} />
          </Field>
          <label className="flex items-center justify-between rounded-lg border p-3">
            <span>
              <span className="block text-sm font-semibold">Available for sale</span>
              <span className="block text-xs text-muted-foreground">Archived plans cannot be assigned to new memberships.</span>
            </span>
            <Controller control={control} name="isActive" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              {editing ? 'Save plan' : 'Create plan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
