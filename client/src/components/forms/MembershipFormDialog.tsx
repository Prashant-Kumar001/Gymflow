import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { Field } from '@/components/common/Field';
import { MemberPicker, type PickedMember } from '@/components/forms/MemberPicker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { api, applyFieldErrors, getErrorMessage } from '@/lib/api';
import type { Plan } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

const schema = z.object({
  plan: z.string().min(1, 'Choose a plan'),
  startDate: z.string(),
  paymentMethod: z.enum(['cash', 'card', 'upi', 'online']),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid amount'),
  notes: z.string().max(500),
});
type Values = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-select a member (hides the picker). */
  member?: PickedMember | null;
}

export function MembershipFormDialog({ open, onOpenChange, member: preset }: Props) {
  const qc = useQueryClient();
  const [member, setMember] = useState<PickedMember | null>(preset ?? null);
  const [memberError, setMemberError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { plan: '', startDate: '', paymentMethod: 'cash', amount: '', notes: '' } });

  useEffect(() => {
    if (open) {
      reset({ plan: '', startDate: '', paymentMethod: 'cash', amount: '', notes: '' });
      setMember(preset ?? null);
      setMemberError(null);
    }
  }, [open, preset, reset]);

  const { data: plans } = useQuery({
    queryKey: ['plans', 'active'],
    queryFn: async () => (await api.get<{ data: Plan[] }>('/plans')).data.data,
    enabled: open,
  });

  const save = useMutation({
    mutationFn: async (v: Values) => {
      const body: Record<string, unknown> = { member: member!.id, plan: v.plan, paymentMethod: v.paymentMethod, amountPaid: Number(v.amount) };
      if (v.startDate) body.startDate = v.startDate;
      if (v.notes) body.notes = v.notes;
      return api.post('/memberships', body);
    },
    onSuccess: () => {
      toast.success('Membership created');
      for (const key of ['memberships', 'users', 'member', 'dashboard']) void qc.invalidateQueries({ queryKey: [key] });
      onOpenChange(false);
    },
    onError: (err) => {
      if (!applyFieldErrors(err, setError)) toast.error(getErrorMessage(err));
    },
  });

  const submit = (v: Values) => {
    if (!member) {
      setMemberError('Choose a member');
      return;
    }
    save.mutate(v);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New membership</DialogTitle>
          <DialogDescription>Record a plan purchase or renewal. Renewals automatically start when the current plan ends.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(submit)} className="grid gap-4" noValidate>
          <Field label="Member" required error={memberError ?? undefined}>
            {preset ? (
              <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm font-semibold">{preset.name}</p>
            ) : (
              <MemberPicker value={member} onChange={(m) => { setMember(m); setMemberError(null); }} />
            )}
          </Field>

          <Field label="Plan" required error={errors.plan?.message}>
            <Controller
              control={control}
              name="plan"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(id) => {
                    field.onChange(id);
                    const p = plans?.find((x) => x.id === id);
                    if (p) setValue('amount', String(p.price), { shouldValidate: true });
                  }}
                >
                  <SelectTrigger aria-invalid={!!errors.plan}>
                    <SelectValue placeholder="Select a plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans?.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} - {formatCurrency(p.price)} / {p.durationDays} days
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount paid (INR)" htmlFor="m-amount" required error={errors.amount?.message}>
              <Input id="m-amount" inputMode="decimal" aria-invalid={!!errors.amount} {...register('amount')} />
            </Field>
            <Field label="Payment method">
              <Controller
                control={control}
                name="paymentMethod"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="upi">UPI</SelectItem>
                      <SelectItem value="card">Card</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>

          <Field label="Start date" htmlFor="m-start" hint="Leave empty to start now (or when the current plan ends).">
            <Input id="m-start" type="date" {...register('startDate')} />
          </Field>
          <Field label="Notes" htmlFor="m-notes">
            <Textarea id="m-notes" rows={2} placeholder="Optional: receipt number, discount reason..." {...register('notes')} />
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              Create membership
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
