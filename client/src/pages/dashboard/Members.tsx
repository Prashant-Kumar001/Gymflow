import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarDays, Download, IdCard, Mail, MoreVertical, Pencil, Phone, Plus, Search, Trash2, UserPlus, Users } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataPagination } from '@/components/common/DataPagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { MembershipFormDialog } from '@/components/forms/MembershipFormDialog';
import { UserFormDialog } from '@/components/forms/UserFormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { api, getErrorMessage } from '@/lib/api';
import type { Attendance, Membership, Paginated, User } from '@/lib/types';
import { formatCurrency, formatDate, formatDateTime, formatDuration } from '@/lib/utils';

type MemberDetail = User & { memberships: Membership[]; attendance: Attendance[]; totalVisits: number };

function Detail({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value?: string | null }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium break-words">{value || '-'}</p>
      </div>
    </div>
  );
}

function MemberDrawer({ id, onClose, onEdit, onSell }: { id: string | null; onClose: () => void; onEdit: (u: User) => void; onSell: (u: User) => void }) {
  const { hasRole } = useAuth();
  const canManage = hasRole('admin', 'manager');
  const { data, isLoading } = useQuery({
    queryKey: ['member', id],
    queryFn: async () => (await api.get<{ data: MemberDetail }>(`/users/${id}`)).data.data,
    enabled: !!id,
  });

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="p-0">
        <SheetHeader className="border-b p-6 pb-5">
          <SheetTitle className="sr-only">Member details</SheetTitle>
          <SheetDescription className="sr-only">Profile, membership and attendance</SheetDescription>
          {isLoading || !data ? (
            <Skeleton className="h-14 w-60" />
          ) : (
            <div className="flex items-center gap-4 pr-8">
              <UserAvatar name={data.name} className="size-14 text-lg" />
              <div className="min-w-0">
                <h2 className="truncate text-xl font-extrabold">{data.name}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{data.memberCode}</span>
                  {data.status === 'suspended' && <StatusBadge status="suspended" />}
                </div>
              </div>
            </div>
          )}
        </SheetHeader>

        {data && (
          <div className="grid gap-6 p-6 pt-0">
            {canManage && (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => onSell(data)}>
                  <Plus /> Membership
                </Button>
                <Button size="sm" variant="outline" onClick={() => onEdit(data)}>
                  <Pencil /> Edit
                </Button>
              </div>
            )}

            <Card className="gap-1 bg-primary/5 p-4">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Current plan</p>
              {data.activeMembership ? (
                <>
                  <p className="text-lg font-bold">{data.activeMembership.planName}</p>
                  <p className="text-sm text-muted-foreground">
                    Ends {formatDate(data.activeMembership.endDate)} - <span className="font-semibold text-foreground">{data.activeMembership.daysLeft} days left</span>
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No active membership</p>
              )}
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              <Detail icon={Mail} label="Email" value={data.email} />
              <Detail icon={Phone} label="Phone" value={data.phone} />
              <Detail icon={CalendarDays} label="Joined" value={formatDate(data.createdAt)} />
              <Detail icon={Users} label="Trainer" value={data.assignedTrainer?.name ?? 'Not assigned'} />
              <Detail icon={Phone} label="Emergency contact" value={data.emergencyContact?.name ? `${data.emergencyContact.name} ${data.emergencyContact.phone ?? ''}` : null} />
              <Detail icon={IdCard} label="Total visits" value={String(data.totalVisits)} />
            </div>
            {data.healthNotes && (
              <div className="rounded-lg border border-warning/40 bg-warning/10 p-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase">Health notes</p>
                <p className="mt-1 text-sm">{data.healthNotes}</p>
              </div>
            )}

            <section>
              <h3 className="mb-2 text-sm font-bold">Recent memberships</h3>
              {data.memberships.length === 0 ? (
                <p className="text-sm text-muted-foreground">None yet.</p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {data.memberships.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{m.planName}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(m.startDate)} - {formatDate(m.endDate)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular-nums">{formatCurrency(m.amountPaid)}</p>
                        <StatusBadge status={m.displayStatus} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="mb-2 text-sm font-bold">Recent visits</h3>
              {data.attendance.length === 0 ? (
                <p className="text-sm text-muted-foreground">No visits recorded.</p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {data.attendance.map((a) => (
                    <li key={a.id} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span>{formatDateTime(a.checkIn)}</span>
                      <span className="text-muted-foreground">{a.checkOut ? formatDuration(a.durationMinutes) : 'In gym'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default function Members() {
  const { hasRole } = useAuth();
  const canManage = hasRole('admin', 'manager');
  const canDelete = hasRole('admin');
  const isTrainer = hasRole('trainer');
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const dsearch = useDebounce(search);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [viewId, setViewId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [sellFor, setSellFor] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [exporting, setExporting] = useState(false);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['users', 'members', dsearch, status, page],
    queryFn: async () =>
      (await api.get<Paginated<User>>('/users', { params: { role: 'member', page, limit: 10, search: dsearch || undefined, status: status === 'all' ? undefined : status } })).data,
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      toast.success('Member deleted');
      for (const key of ['users', 'dashboard', 'memberships']) void qc.invalidateQueries({ queryKey: [key] });
      setDeleting(null);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get<Blob>('/users/export/csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `members-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(getErrorMessage(e, 'Export failed'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid gap-6">
      <PageHeader
        title={isTrainer ? 'My members' : 'Members'}
        description={isTrainer ? 'Members assigned to you.' : 'Everyone who trains at your gym.'}
        actions={
          canManage && (
            <>
              <Button variant="outline" loading={exporting} onClick={() => void exportCsv()}>
                <Download /> Export CSV
              </Button>
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <UserPlus /> Add member
              </Button>
            </>
          )
        }
      />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, email, phone or member code"
              className="h-9 pl-9"
            />
          </div>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 sm:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All accounts</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : !data?.data.length ? (
          <EmptyState
            icon={Users}
            title={dsearch ? 'No members match your search' : 'No members yet'}
            description={dsearch ? 'Try a different name, email or member code.' : canManage ? 'Add your first member to get started.' : 'Members assigned to you will appear here.'}
          />
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead className="hidden md:table-cell">Contact</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead className="hidden lg:table-cell">Trainer</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((u) => (
                  <TableRow key={u.id} className="cursor-pointer" onClick={() => setViewId(u.id)}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <UserAvatar name={u.name} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-semibold">
                            {u.name}
                            {u.status === 'suspended' && <Badge variant="destructive">Suspended</Badge>}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">{u.memberCode}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <p className="text-sm">{u.email}</p>
                      <p className="text-xs text-muted-foreground">{u.phone ?? '-'}</p>
                    </TableCell>
                    <TableCell>
                      {u.activeMembership ? (
                        <div>
                          <p className="text-sm font-medium">{u.activeMembership.planName}</p>
                          <p className="text-xs text-muted-foreground">{u.activeMembership.daysLeft} days left</p>
                        </div>
                      ) : (
                        <StatusBadge status="none" />
                      )}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">{u.assignedTrainer?.name ?? '-'}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${u.name}`}>
                            <MoreVertical />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setViewId(u.id)}>View profile</DropdownMenuItem>
                          {canManage && (
                            <>
                              <DropdownMenuItem onClick={() => setSellFor(u)}>
                                <Plus /> New membership
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditing(u);
                                  setFormOpen(true);
                                }}
                              >
                                <Pencil /> Edit
                              </DropdownMenuItem>
                            </>
                          )}
                          {canDelete && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onClick={() => setDeleting(u)}>
                                <Trash2 /> Delete
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <DataPagination meta={data.meta} onPage={setPage} />
          </div>
        )}
      </Card>

      <MemberDrawer
        id={viewId}
        onClose={() => setViewId(null)}
        onEdit={(u) => {
          setEditing(u);
          setFormOpen(true);
        }}
        onSell={(u) => setSellFor(u)}
      />
      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} user={editing} defaultRole="member" />
      <MembershipFormDialog
        open={!!sellFor}
        onOpenChange={(o) => !o && setSellFor(null)}
        member={sellFor ? { id: sellFor.id, name: sellFor.name, memberCode: sellFor.memberCode } : null}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="This permanently removes the member together with their memberships and attendance history. Consider suspending the account instead."
        confirmLabel="Delete member"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
