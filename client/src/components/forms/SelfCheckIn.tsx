import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { LogIn, LogOut, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api, getErrorMessage } from '@/lib/api';
import { cn, formatTime } from '@/lib/utils';

interface Status {
  checkedIn: boolean;
  since: string | null;
  hasActiveMembership: boolean;
}

/** One-tap gym check-in / check-out for the signed-in member. */
export function SelfCheckIn({ className }: { className?: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['attendance-status'],
    queryFn: async () => (await api.get<{ data: Status }>('/attendance/status')).data.data,
  });

  const toggle = useMutation({
    mutationFn: () => api.post(data?.checkedIn ? '/attendance/check-out' : '/attendance/check-in', {}),
    onSuccess: (res) => {
      toast.success((res.data as { message: string }).message);
      for (const key of ['attendance-status', 'attendance', 'dashboard']) void qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const inside = !!data?.checkedIn;
  return (
    <Card className={cn('flex-row items-center justify-between gap-4 p-5', inside && 'border-primary/40 bg-primary/5', className)}>
      <div className="flex items-center gap-4">
        <span className={cn('flex size-12 items-center justify-center rounded-full', inside ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
          <Timer className="size-6" />
        </span>
        <div>
          <p className="font-bold">{inside ? "You're in the gym" : 'Ready to train?'}</p>
          <p className="text-sm text-muted-foreground">
            {inside && data?.since
              ? `Checked in at ${formatTime(data.since)}`
              : data && !data.hasActiveMembership
                ? 'You need an active membership to check in.'
                : 'Tap to check in when you arrive.'}
          </p>
        </div>
      </div>
      <Button
        size="lg"
        variant={inside ? 'outline' : 'default'}
        loading={toggle.isPending}
        disabled={isLoading || (!inside && !data?.hasActiveMembership)}
        onClick={() => toggle.mutate()}
      >
        {inside ? (
          <>
            <LogOut /> Check out
          </>
        ) : (
          <>
            <LogIn /> Check in
          </>
        )}
      </Button>
    </Card>
  );
}
