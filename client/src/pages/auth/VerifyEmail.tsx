import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { AuthLayout } from './AuthLayout';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const { user, reloadUser } = useAuth();
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState(token ? '' : 'This verification link is missing its token.');
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return; // guards React StrictMode's double effect (tokens are single-use)
    started.current = true;
    api
      .post('/auth/verify-email', { token })
      .then(() => {
        setState('ok');
        if (user) void reloadUser();
      })
      .catch((err) => {
        setState('error');
        setMessage(getErrorMessage(err));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <AuthLayout title="Email verification" subtitle="Confirming your email address.">
      <div className="flex flex-col items-center gap-4 rounded-xl border bg-card p-8 text-center">
        {state === 'loading' && (
          <>
            <Loader2 className="size-10 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Verifying, one moment...</p>
          </>
        )}
        {state === 'ok' && (
          <>
            <CheckCircle2 className="size-12 text-primary" />
            <p className="font-semibold">Your email is verified</p>
            <Button asChild>
              <Link to={user ? '/dashboard' : '/login'}>{user ? 'Go to dashboard' : 'Continue to sign in'}</Link>
            </Button>
          </>
        )}
        {state === 'error' && (
          <>
            <XCircle className="size-12 text-destructive" />
            <p className="font-semibold">Could not verify your email</p>
            <p className="text-sm text-muted-foreground">{message} Sign in and use "Resend email" from the dashboard banner to get a fresh link.</p>
            <Button asChild variant="outline">
              <Link to="/login">Go to sign in</Link>
            </Button>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
