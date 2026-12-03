import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { Field } from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/context/AuthContext';
import { api, applyFieldErrors, getErrorMessage } from '@/lib/api';
import { ROLE_LABEL, isStaffRole, type Role, type User } from '@/lib/types';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter a name').max(80),
  email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email address')),
  role: z.enum(['admin', 'manager', 'trainer', 'member']),
  status: z.enum(['active', 'suspended']),
  phone: z.string().trim().max(20),
  gender: z.string(),
  dateOfBirth: z.string(),
  address: z.string().trim().max(250),
  emergencyName: z.string().trim().max(80),
  emergencyPhone: z.string().trim().max(20),
  healthNotes: z.string().trim().max(1000),
  assignedTrainer: z.string(),
});
type Values = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pass a user to edit, omit to create (invite). */
  user?: User | null;
  defaultRole?: Role;
  roleOptions?: Role[];
}

const blank = (role: Role): Values => ({
  name: '', email: '', role, status: 'active', phone: '', gender: 'none', dateOfBirth: '', address: '',
  emergencyName: '', emergencyPhone: '', healthNotes: '', assignedTrainer: 'none',
});

export function UserFormDialog({ open, onOpenChange, user, defaultRole = 'member', roleOptions }: Props) {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const editing = !!user;
  const canPickTrainer = isStaffRole(me?.role);
  const roles = roleOptions ?? [defaultRole];

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    watch,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: blank(defaultRole) });

  useEffect(() => {
    if (!open) return;
    reset(
      user
        ? {
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status,
            phone: user.phone ?? '',
            gender: user.gender ?? 'none',
            dateOfBirth: user.dateOfBirth ? user.dateOfBirth.slice(0, 10) : '',
            address: user.address ?? '',
            emergencyName: user.emergencyContact?.name ?? '',
            emergencyPhone: user.emergencyContact?.phone ?? '',
            healthNotes: user.healthNotes ?? '',
            assignedTrainer: user.assignedTrainer?.id ?? 'none',
          }
        : blank(defaultRole),
    );
  }, [open, user, defaultRole, reset]);

  const role = watch('role');

  const { data: trainers } = useQuery({
    queryKey: ['trainers'],
    queryFn: async () => (await api.get<{ data: User[] }>('/users', { params: { role: 'trainer', status: 'active', limit: 100 } })).data.data,
    enabled: open && canPickTrainer && role === 'member',
  });

  const save = useMutation({
    mutationFn: async (v: Values) => {
      const emergencyContact = { name: v.emergencyName || undefined, phone: v.emergencyPhone || undefined };
      if (editing && user) {
        const body: Record<string, unknown> = {
          name: v.name,
          phone: v.phone || null,
          gender: v.gender === 'none' ? null : v.gender,
          dateOfBirth: v.dateOfBirth || null,
          address: v.address || null,
          emergencyContact,
          healthNotes: v.healthNotes || null,
          status: v.status,
        };
        if (v.role !== user.role) body.role = v.role;
        if (canPickTrainer && v.role === 'member') body.assignedTrainer = v.assignedTrainer === 'none' ? null : v.assignedTrainer;
        return api.patch(`/users/${user.id}`, body);
      }
      const body: Record<string, unknown> = { name: v.name, email: v.email, role: v.role, emergencyContact };
      if (v.phone) body.phone = v.phone;
      if (v.gender !== 'none') body.gender = v.gender;
      if (v.dateOfBirth) body.dateOfBirth = v.dateOfBirth;
      if (v.address) body.address = v.address;
      if (v.healthNotes) body.healthNotes = v.healthNotes;
      if (canPickTrainer && v.role === 'member' && v.assignedTrainer !== 'none') body.assignedTrainer = v.assignedTrainer;
      return api.post('/users', body);
    },
    onSuccess: (res) => {
      toast.success((res.data as { message?: string }).message ?? 'Saved');
      void qc.invalidateQueries({ queryKey: ['users'] });
      void qc.invalidateQueries({ queryKey: ['member'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      onOpenChange(false);
    },
    onError: (err) => {
      if (!applyFieldErrors(err, setError)) toast.error(getErrorMessage(err));
    },
  });

  const noun = role === 'member' ? 'member' : ROLE_LABEL[role].toLowerCase();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${noun}` : `Add ${noun}`}</DialogTitle>
          <DialogDescription>
            {editing ? 'Update profile details and access.' : 'They will get an email invitation to set their own password.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="u-name" required error={errors.name?.message}>
              <Input id="u-name" aria-invalid={!!errors.name} {...register('name')} />
            </Field>
            <Field label="Email" htmlFor="u-email" required error={errors.email?.message} hint={editing ? 'Email cannot be changed' : undefined}>
              <Input id="u-email" type="email" disabled={editing} aria-invalid={!!errors.email} {...register('email')} />
            </Field>
            <Field label="Phone" htmlFor="u-phone" error={errors.phone?.message}>
              <Input id="u-phone" type="tel" {...register('phone')} />
            </Field>
            <Field label="Date of birth" htmlFor="u-dob">
              <Input id="u-dob" type="date" max={new Date().toISOString().slice(0, 10)} {...register('dateOfBirth')} />
            </Field>
            <Field label="Gender">
              <Controller
                control={control}
                name="gender"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Prefer not to say</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            {roles.length > 1 && (
              <Field label="Role">
                <Controller
                  control={control}
                  name="role"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roles.map((r) => (
                          <SelectItem key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            )}
            {role === 'member' && canPickTrainer && (
              <Field label="Assigned trainer">
                <Controller
                  control={control}
                  name="assignedTrainer"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No trainer</SelectItem>
                        {trainers?.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            )}
            {editing && (
              <Field label="Account status">
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="suspended">Suspended</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            )}
          </div>

          <Field label="Address" htmlFor="u-address" error={errors.address?.message}>
            <Input id="u-address" {...register('address')} />
          </Field>

          {role === 'member' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Emergency contact name" htmlFor="u-en">
                  <Input id="u-en" {...register('emergencyName')} />
                </Field>
                <Field label="Emergency contact phone" htmlFor="u-ep">
                  <Input id="u-ep" type="tel" {...register('emergencyPhone')} />
                </Field>
              </div>
              <Field label="Health notes" htmlFor="u-health" hint="Injuries, medical conditions or goals trainers should know about." error={errors.healthNotes?.message}>
                <Textarea id="u-health" rows={3} {...register('healthNotes')} />
              </Field>
            </>
          )}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              {editing ? 'Save changes' : 'Send invitation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
