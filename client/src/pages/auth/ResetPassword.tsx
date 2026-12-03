import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { AlertCircle } from 'lucide-react';
import { Field } from '@/components/common/Field';
import { PasswordInput, PasswordStrength } from '@/components/common/PasswordInput';
import { Button } from '@/components/ui/button';
import { api, getErrorMessage } from '@/lib/api';
import { tokenStore } from '@/lib/api';
import { AuthLayout } from './AuthLayout';
import { passwordRule } from './Register';

const schema = z
  .object({ password: passwordRule, confirm: z.string().min(1, 'Confirm your password') })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
type Values = z.infer<typeof schema>;

/** Used for both "forgot password" links and the invitation link new staff/members receive. */
export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const invite = params.get('invite') === '1';
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } });

  const onSubmit = async (v: Values) => {
    setFormError(null);
    try {
      await api.post('/auth/reset-password', { token, password: v.password });
      tokenStore.set(null);
      toast.success(invite ? 'Password set. You can sign in now.' : 'Password updated. Please sign in.');
      navigate('/login', { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  if (!token) {
    return (
      <AuthLayout title="Link not valid" subtitle="This password link is missing its token.">
        <Button asChild size="lg" className="w-full">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={invite ? 'Set your password' : 'Choose a new password'}
      subtitle={invite ? 'Welcome to GymFlow! Create a password to activate your account.' : 'Pick something strong. You will be signed out on all devices.'}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5" noValidate>
        {formError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>
              {formError}{' '}
              <Link to="/forgot-password" className="font-semibold underline">
                Request a new link
              </Link>
            </span>
          </div>
        )}
        <Field label="New password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
          <PasswordStrength value={watch('password')} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message}>
          <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm')} />
        </Field>
        <Button type="submit" size="lg" loading={isSubmitting}>
          {invite ? 'Set password' : 'Update password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
