import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Ban, IdCard, MoreVertical, Plus } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataPagination } from '@/components/common/DataPagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { MembershipFormDialog } from '@/components/forms/MembershipFormDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import type { Membership, Paginated } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function Memberships() {
  const { hasRole } = useAuth();
  const isMember = hasRole('member');
  const canManage = hasRole('admin', 'manager');
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [sellOpen, setSellOpen] = useState(false);
  const [cancelling, setCancelling] = useState<Membership | null>(null);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['memberships', page, status],
    queryFn: async () => (await api.get<Paginated<Membership>>('/memberships', { params: { page, limit: 10, status: status === 'all' ? undefined : status } })).data,
    placeholderData: keepPreviousData,
  });

  const cancel = useMutation({
    mutationFn: (id: string) => api.patch(`/memberships/${id}/cancel`),
    onSuccess: () => {
      toast.success('Membership cancelled');
      for (const key of ['memberships', 'users', 'dashboard']) void qc.invalidateQueries({ queryKey: [key] });
      setCancelling(null);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <div className="grid gap-6">
      <PageHeader
        title={isMember ? 'My membership' : 'Memberships'}
        description={isMember ? 'Your plan history and payments.' : 'Every plan sold, renewals and payments.'}
        actions={
          canManage && (
            <Button onClick={() => setSellOpen(true)}>
              <Plus /> New membership
            </Button>
          )
        }
      />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex items-center justify-between gap-3 border-b p-4">
          <p className="text-sm text-muted-foreground">{data ? `${data.meta.total} record${data.meta.total === 1 ? '' : 's'}` : ' '}</p>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="upcoming">Upcoming</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : !data?.data.length ? (
          <EmptyState icon={IdCard} title="No memberships found" description={isMember ? 'Once you buy a plan at the front desk it will appear here.' : 'Try a different filter or sell a new membership.'} />
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <TableHeader>
                <TableRow>
                  {!isMember && <TableHead>Member</TableHead>}
                  <TableHead>Plan</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage && <TableHead className="w-10" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((m) => (
                  <TableRow key={m.id}>
                    {!isMember && (
                      <TableCell>
                        <p className="font-semibold">{m.member?.name}</p>
                        <p className="text-xs text-muted-foreground">{m.member?.memberCode}</p>
                      </TableCell>
                    )}
                    <TableCell className="font-medium">{m.planName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(m.startDate)} - {formatDate(m.endDate)}
                    </TableCell>
                    <TableCell>
                      <p className="font-semibold tabular-nums">{formatCurrency(m.amountPaid)}</p>
                      <p className="text-xs text-muted-foreground uppercase">{m.paymentMethod}</p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={m.displayStatus} />
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        {m.status === 'active' && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="size-8" aria-label="Actions">
                                <MoreVertical />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem variant="destructive" onClick={() => setCancelling(m)}>
                                <Ban /> Cancel membership
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <DataPagination meta={data.meta} onPage={setPage} />
          </div>
        )}
      </Card>

      <MembershipFormDialog open={sellOpen} onOpenChange={setSellOpen} />
      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title="Cancel this membership?"
        description={`${cancelling?.member?.name}'s ${cancelling?.planName} membership will stop immediately and no longer count towards revenue. This cannot be undone.`}
        confirmLabel="Cancel membership"
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancelling && cancel.mutate(cancelling.id)}
      />
    </div>
  );
}
