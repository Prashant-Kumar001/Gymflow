import { Badge } from '@/components/ui/badge';
import { ROLE_LABEL, type Role } from '@/lib/types';

const map: Record<string, { label: string; variant: 'success' | 'info' | 'destructive' | 'muted' | 'warning' }> = {
  active: { label: 'Active', variant: 'success' },
  upcoming: { label: 'Upcoming', variant: 'info' },
  expired: { label: 'Expired', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'muted' },
  suspended: { label: 'Suspended', variant: 'destructive' },
  none: { label: 'No plan', variant: 'muted' },
  expiring: { label: 'Expiring', variant: 'warning' },
  inside: { label: 'In gym', variant: 'success' },
};

export function StatusBadge({ status }: { status: string }) {
  const s = map[status] ?? { label: status, variant: 'muted' as const };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

const roleVariant: Record<Role, 'default' | 'info' | 'warning' | 'muted'> = {
  admin: 'default',
  manager: 'info',
  trainer: 'warning',
  member: 'muted',
};

export function RoleBadge({ role }: { role: Role }) {
  return <Badge variant={roleVariant[role]}>{ROLE_LABEL[role]}</Badge>;
}
