import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, ArrowLeft, MailCheck } from 'lucide-react';
import { Field } from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, getErrorMessage } from '@/lib/api';
import { AuthLayout } from './AuthLayout';

const schema = z.object({ email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email address')) });
type Values = z.infer<typeof schema>;

export default function ForgotPassword() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (v: Values) => {
    setFormError(null);
    try {
      await api.post('/auth/forgot-password', v);
      setSentTo(v.email);
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const back = (
    <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
      <ArrowLeft className="size-4" /> Back to sign in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" subtitle="Password reset instructions are on their way." footer={back}>
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/12 text-primary">
            <MailCheck className="size-7" />
          </span>
          <p className="text-sm text-muted-foreground">
            If an account exists for <span className="font-semibold text-foreground">{sentTo}</span>, you will receive a reset link shortly. It expires in 30 minutes.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we will send you a link to reset it." footer={back}>
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5" noValidate>
        {formError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {formError}
          </div>
        )}
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} {...register('email')} />
        </Field>
        <Button type="submit" size="lg" loading={isSubmitting}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
