import * as React from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, 'type'>) {
  const [show, setShow] = React.useState(false);
  return (
    <div className="relative">
      <Input type={show ? 'text' : 'password'} className={cn('pr-10', className)} {...props} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
        aria-label={show ? 'Hide password' : 'Show password'}
        tabIndex={-1}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const rules = [
  { label: '8+ characters', test: (v: string) => v.length >= 8 },
  { label: 'Lowercase letter', test: (v: string) => /[a-z]/.test(v) },
  { label: 'Uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
  { label: 'A number', test: (v: string) => /\d/.test(v) },
];

export function PasswordStrength({ value }: { value: string }) {
  if (!value) return null;
  const passed = rules.filter((r) => r.test(value)).length;
  const bonus = /[^A-Za-z0-9]/.test(value) || value.length >= 12 ? 1 : 0;
  const score = Math.min(4, passed === 4 ? 3 + bonus : passed - 1 < 0 ? 0 : Math.max(0, passed - 1));
  const labels = ['Weak', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['bg-destructive', 'bg-destructive', 'bg-warning', 'bg-primary/70', 'bg-primary'];

  return (
    <div className="grid gap-2 pt-1" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={cn('h-1.5 flex-1 rounded-full bg-muted transition-colors', i < Math.max(1, score) && colors[score])} />
          ))}
        </div>
        <span className="w-12 text-right text-xs font-semibold text-muted-foreground">{labels[score]}</span>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
        {rules.map((r) => {
          const ok = r.test(value);
          return (
            <li key={r.label} className={cn('flex items-center gap-1.5 text-xs', ok ? 'text-primary' : 'text-muted-foreground')}>
              <Check className={cn('size-3', !ok && 'opacity-30')} />
              {r.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
