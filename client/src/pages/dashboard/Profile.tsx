import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { Laptop, ShieldCheck, Smartphone } from 'lucide-react';
import { Field } from '@/components/common/Field';
import { PageHeader } from '@/components/common/PageHeader';
import { PasswordInput, PasswordStrength } from '@/components/common/PasswordInput';
import { RoleBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/context/AuthContext';
import { api, applyFieldErrors, getErrorMessage } from '@/lib/api';
import type { SessionInfo, User } from '@/lib/types';
import { formatDate, formatDateTime } from '@/lib/utils';
import { passwordRule } from '@/pages/auth/Register';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  phone: z.string().trim().max(20),
  gender: z.string(),
  dateOfBirth: z.string(),
  address: z.string().trim().max(250),
  emergencyName: z.string().trim().max(80),
  emergencyPhone: z.string().trim().max(20),
  healthNotes: z.string().trim().max(1000),
});
type ProfileValues = z.infer<typeof profileSchema>;

function ProfileForm({ user }: { user: User }) {
  const { setUser } = useAuth();
  const isMember = user.role === 'member';
  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema) });

  const load = (u: User): ProfileValues => ({
    name: u.name,
    phone: u.phone ?? '',
    gender: u.gender ?? 'none',
    dateOfBirth: u.dateOfBirth ? u.dateOfBirth.slice(0, 10) : '',
    address: u.address ?? '',
    emergencyName: u.emergencyContact?.name ?? '',
    emergencyPhone: u.emergencyContact?.phone ?? '',
    healthNotes: u.healthNotes ?? '',
  });
  useEffect(() => reset(load(user)), [user, reset]);

  const save = useMutation({
    mutationFn: async (v: ProfileValues) =>
      (
        await api.patch<{ data: User }>('/auth/me', {
          name: v.name,
          phone: v.phone || null,
          gender: v.gender === 'none' ? null : v.gender,
          dateOfBirth: v.dateOfBirth || null,
          address: v.address || null,
          emergencyContact: { name: v.emergencyName || undefined, phone: v.emergencyPhone || undefined },
          ...(isMember ? { healthNotes: v.healthNotes || null } : {}),
        })
      ).data.data,
    onSuccess: (u) => {
      setUser({ ...user, ...u });
      toast.success('Profile updated');
    },
    onError: (e) => {
      if (!applyFieldErrors(e, setError)) toast.error(getErrorMessage(e));
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal details</CardTitle>
        <CardDescription>Your email ({user.email}) can only be changed by the gym.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="pf-name" required error={errors.name?.message}>
              <Input id="pf-name" aria-invalid={!!errors.name} {...register('name')} />
            </Field>
            <Field label="Phone" htmlFor="pf-phone" error={errors.phone?.message}>
              <Input id="pf-phone" type="tel" {...register('phone')} />
            </Field>
            <Field label="Date of birth" htmlFor="pf-dob">
              <Input id="pf-dob" type="date" max={new Date().toISOString().slice(0, 10)} {...register('dateOfBirth')} />
            </Field>
            <Field label="Gender">
              <Controller
                control={control}
                name="gender"
                render={({ field }) => (
                  <Select value={field.value ?? 'none'} onValueChange={field.onChange}>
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
          </div>
          <Field label="Address" htmlFor="pf-address" error={errors.address?.message}>
            <Input id="pf-address" {...register('address')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Emergency contact name" htmlFor="pf-en">
              <Input id="pf-en" {...register('emergencyName')} />
            </Field>
            <Field label="Emergency contact phone" htmlFor="pf-ep">
              <Input id="pf-ep" type="tel" {...register('emergencyPhone')} />
            </Field>
          </div>
          {isMember && (
            <Field label="Health notes" htmlFor="pf-health" hint="Visible to your trainer and gym staff." error={errors.healthNotes?.message}>
              <Textarea id="pf-health" rows={3} {...register('healthNotes')} />
            </Field>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending} disabled={!isDirty}>
              Save changes
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

const passwordSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: passwordRule, confirm: z.string().min(1, 'Confirm the new password') })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ['newPassword'], message: 'Choose a different password' });
type PasswordValues = z.infer<typeof passwordSchema>;

function ChangePassword() {
  const qc = useQueryClient();
  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });

  const save = useMutation({
    mutationFn: (v: PasswordValues) => api.post('/auth/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: (res) => {
      toast.success((res.data as { message: string }).message);
      reset();
      void qc.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (e) => {
      if (!applyFieldErrors(e, setError)) toast.error(getErrorMessage(e));
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Change password</CardTitle>
        <CardDescription>You will stay signed in here; every other device is signed out.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid max-w-md gap-4" noValidate>
          <Field label="Current password" htmlFor="cp-cur" error={errors.currentPassword?.message}>
            <PasswordInput id="cp-cur" autoComplete="current-password" aria-invalid={!!errors.currentPassword} {...register('currentPassword')} />
          </Field>
          <Field label="New password" htmlFor="cp-new" error={errors.newPassword?.message}>
            <PasswordInput id="cp-new" autoComplete="new-password" aria-invalid={!!errors.newPassword} {...register('newPassword')} />
            <PasswordStrength value={watch('newPassword')} />
          </Field>
          <Field label="Confirm new password" htmlFor="cp-conf" error={errors.confirm?.message}>
            <PasswordInput id="cp-conf" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm')} />
          </Field>
          <div>
            <Button type="submit" loading={save.isPending}>
              Update password
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function deviceLabel(ua?: string) {
  if (!ua) return { name: 'Unknown device', mobile: false };
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return { name: `${browser}${os ? ` on ${os}` : ''}`, mobile };
}

function Sessions() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: async () => (await api.get<{ data: SessionInfo[] }>('/auth/sessions')).data.data,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => api.delete(`/auth/sessions/${id}`),
    onSuccess: () => {
      toast.success('Device signed out');
      void qc.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Active sessions</CardTitle>
        <CardDescription>Devices currently signed in to your account. Sign out any you do not recognise.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : (
          <ul className="divide-y">
            {data?.map((s) => {
              const d = deviceLabel(s.userAgent);
              const Icon = d.mobile ? Smartphone : Laptop;
              return (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      {d.name}
                      {s.current && <Badge variant="success">This device</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.ip ?? 'Unknown IP'} - signed in {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  {!s.current && (
                    <Button variant="outline" size="sm" loading={revoke.isPending && revoke.variables === s.id} onClick={() => revoke.mutate(s.id)}>
                      Sign out
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default function Profile() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="grid gap-6">
      <PageHeader title="Profile & security" description="Manage your details, password and signed-in devices." />

      <Card className="flex-row items-center gap-4 p-5">
        <UserAvatar name={user.name} className="size-16 text-xl" />
        <div className="min-w-0">
          <p className="truncate text-xl font-extrabold">{user.name}</p>
          <p className="truncate text-sm text-muted-foreground">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RoleBadge role={user.role} />
            {user.emailVerified && (
              <Badge variant="success">
                <ShieldCheck /> Email verified
              </Badge>
            )}
            {user.memberCode && <span className="font-mono text-xs text-muted-foreground">{user.memberCode}</span>}
            <span className="text-xs text-muted-foreground">Joined {formatDate(user.createdAt)}</span>
          </div>
        </div>
      </Card>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <ProfileForm user={user} />
        </TabsContent>
        <TabsContent value="security" className="grid gap-6">
          <ChangePassword />
          <Sessions />
        </TabsContent>
      </Tabs>
    </div>
  );
}
