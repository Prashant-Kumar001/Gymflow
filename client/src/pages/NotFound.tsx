import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/common/Logo';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background p-6 text-center">
      <Logo />
      <div>
        <p className="text-7xl font-extrabold text-primary">404</p>
        <h1 className="mt-2 text-2xl font-extrabold">This rep went missing</h1>
        <p className="mt-1 text-muted-foreground">The page you are looking for does not exist or was moved.</p>
      </div>
      <Button asChild size="lg">
        <Link to="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}
