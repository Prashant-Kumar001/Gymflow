import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/useDebounce';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';

export interface PickedMember {
  id: string;
  name: string;
  memberCode?: string;
}

/** Type-ahead search for active members (by name, email, phone or member code). */
export function MemberPicker({ value, onChange }: { value: PickedMember | null; onChange: (m: PickedMember | null) => void }) {
  const [q, setQ] = useState('');
  const dq = useDebounce(q, 250);

  const { data, isFetching } = useQuery({
    queryKey: ['member-picker', dq],
    queryFn: async () =>
      (await api.get<{ data: User[] }>('/users', { params: { role: 'member', status: 'active', search: dq || undefined, limit: 6, sort: 'name', order: 'asc' } })).data.data,
    enabled: !value,
  });

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-2.5">
        <UserAvatar name={value.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{value.name}</p>
          <p className="text-xs text-muted-foreground">{value.memberCode}</p>
        </div>
        <button type="button" onClick={() => onChange(null)} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Clear selection">
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone or member code" className="pl-9" autoComplete="off" />
      </div>
      <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border">
        {data?.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => onChange({ id: m.id, name: m.name, memberCode: m.memberCode })}
              className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-accent"
            >
              <UserAvatar name={m.name} className="size-8" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{m.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{m.email}</span>
              </span>
              <span className="text-xs font-semibold text-muted-foreground">{m.memberCode}</span>
            </button>
          </li>
        ))}
        {!isFetching && data?.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted-foreground">No active members found</li>}
        {isFetching && !data && <li className="px-3 py-4 text-center text-sm text-muted-foreground">Searching...</li>}
      </ul>
    </div>
  );
}
