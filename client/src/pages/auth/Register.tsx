import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { AlertCircle, MailCheck } from 'lucide-react';
import { Field } from '@/components/common/Field';
import { PasswordInput, PasswordStrength } from '@/components/common/PasswordInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { applyFieldErrors, getErrorMessage } from '@/lib/api';
import { AuthLayout } from './AuthLayout';

export const passwordRule = z
  .string()
  .min(8, 'At least 8 characters')
  .max(72, 'At most 72 characters')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/\d/, 'Include a number');

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name').max(80),
    email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email address')),
    phone: z.string().trim().max(20).optional(),
    password: passwordRule,
    confirm: z.string().min(1, 'Confirm your password'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
type Values = z.infer<typeof schema>;

export default function Register() {
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', phone: '', password: '', confirm: '' } });

  const onSubmit = async (v: Values) => {
    setFormError(null);
    try {
      const { signedIn, user } = await signUp({ name: v.name, email: v.email, password: v.password, phone: v.phone || undefined });
      if (signedIn) {
        toast.success('Account created. Welcome to GymFlow!');
        navigate('/dashboard', { replace: true });
      } else {
        setVerifyEmail(user.email);
      }
    } catch (err) {
      if (!applyFieldErrors(err, setError)) setFormError(getErrorMessage(err));
    }
  };

  if (verifyEmail) {
    return (
      <AuthLayout title="Check your inbox" subtitle="One more step before you can sign in.">
        <div className="flex flex-col items-center gap-4 rounded-xl border bg-card p-8 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/12 text-primary">
            <MailCheck className="size-7" />
          </span>
          <p className="text-sm text-muted-foreground">
            We sent a verification link to <span className="font-semibold text-foreground">{verifyEmail}</span>. Open it to activate your account.
          </p>
          <Button asChild variant="outline">
            <Link to="/login">Back to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join your gym online: track visits, view plans and renew with ease."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
        {formError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {formError}
          </div>
        )}
        <Field label="Full name" htmlFor="name" required error={errors.name?.message}>
          <Input id="name" autoComplete="name" placeholder="Aarav Sharma" aria-invalid={!!errors.name} {...register('name')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" htmlFor="email" required error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} {...register('email')} />
          </Field>
          <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
            <Input id="phone" type="tel" autoComplete="tel" placeholder="98765 43210" {...register('phone')} />
          </Field>
        </div>
        <Field label="Password" htmlFor="password" required error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
          <PasswordStrength value={watch('password')} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" required error={errors.confirm?.message}>
          <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm')} />
        </Field>
        <Button type="submit" size="lg" loading={isSubmitting} className="mt-2">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
