import { Dumbbell } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/30">
        <Dumbbell className="size-5" />
      </span>
      <span className={cn('text-xl font-extrabold tracking-tight', light && 'text-white')}>GymFlow</span>
    </div>
  );
}
