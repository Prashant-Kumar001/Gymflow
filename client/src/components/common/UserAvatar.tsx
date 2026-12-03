import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn, initials } from '@/lib/utils';

export function UserAvatar({ name, className }: { name?: string; className?: string }) {
  return (
    <Avatar className={className}>
      <AvatarFallback className={cn('bg-primary/12 text-primary')}>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
