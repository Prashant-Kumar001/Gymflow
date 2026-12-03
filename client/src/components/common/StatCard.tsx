import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value?: string | number;
  icon: LucideIcon;
  hint?: string;
  trend?: number | null;
  loading?: boolean;
  tone?: 'primary' | 'blue' | 'amber' | 'violet' | 'rose';
}

const tones = {
  primary: 'bg-primary/12 text-primary',
  blue: 'bg-chart-2/15 text-chart-2',
  amber: 'bg-chart-3/20 text-amber-600 dark:text-chart-3',
  violet: 'bg-chart-4/15 text-chart-4',
  rose: 'bg-chart-5/15 text-chart-5',
};

export function StatCard({ title, value, icon: Icon, hint, trend, loading, tone = 'primary' }: StatCardProps) {
  return (
    <Card className="gap-3 p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <span className={cn('flex size-9 items-center justify-center rounded-lg', tones[tone])}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <p className="text-3xl leading-none font-extrabold tracking-tight">{value}</p>
      )}
      <div className="flex min-h-5 items-center gap-2 text-xs text-muted-foreground">
        {trend != null && (
          <span className={cn('inline-flex items-center gap-0.5 font-semibold', trend >= 0 ? 'text-primary' : 'text-destructive')}>
            {trend >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(trend)}%
          </span>
        )}
        {hint && <span>{hint}</span>}
      </div>
    </Card>
  );
}
