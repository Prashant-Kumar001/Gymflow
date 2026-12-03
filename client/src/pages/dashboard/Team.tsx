import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { MoreVertical, Pencil, Search, Trash2, UserCog, UserPlus } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataPagination } from '@/components/common/DataPagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { RoleBadge, StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { UserFormDialog } from '@/components/forms/UserFormDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { api, getErrorMessage } from '@/lib/api';
import type { Paginated, Role, User } from '@/lib/types';
import { formatDate, timeAgo } from '@/lib/utils';

export default function Team() {
  const { user: me, hasRole } = useAuth();
  const isAdmin = hasRole('admin');
  const qc = useQueryClient();

  const [role, setRole] = useState<Exclude<Role, 'member'>>('trainer');
  const [search, setSearch] = useState('');
  const dsearch = useDebounce(search);
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['users', 'team', role, dsearch, page],
    queryFn: async () => (await api.get<Paginated<User>>('/users', { params: { role, page, limit: 10, search: dsearch || undefined } })).data,
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      toast.success('User deleted');
      void qc.invalidateQueries({ queryKey: ['users'] });
      setDeleting(null);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const toggleStatus = useMutation({
    mutationFn: (u: User) => api.patch(`/users/${u.id}`, { status: u.status === 'active' ? 'suspended' : 'active' }),
    onSuccess: (_r, u) => {
      toast.success(u.status === 'active' ? `${u.name} was suspended and signed out` : `${u.name} was reactivated`);
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const label = role === 'trainer' ? 'trainer' : role === 'manager' ? 'manager' : 'admin';

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Team"
        description="Trainers and staff who run your gym. New people get an email invitation to set their own password."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <UserPlus /> Add {label}
          </Button>
        }
      />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={role}
            onValueChange={(v) => {
              setRole(v as typeof role);
              setPage(1);
            }}
          >
            <TabsList className="h-9">
              <TabsTrigger value="trainer">Trainers</TabsTrigger>
              <TabsTrigger value="manager">Managers</TabsTrigger>
              {isAdmin && <TabsTrigger value="admin">Admins</TabsTrigger>}
            </TabsList>
          </Tabs>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or email"
              className="h-9 pl-9"
            />
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : !data?.data.length ? (
          <EmptyState icon={UserCog} title={`No ${label}s found`} description={dsearch ? 'Try a different search.' : `Add a ${label} to get started.`} />
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Last sign-in</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((u) => {
                  const self = u.id === me?.id;
                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <UserAvatar name={u.name} />
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-semibold">
                              {u.name}
                              {self && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
                            </p>
                            <div className="mt-0.5">
                              <RoleBadge role={u.role} />
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <p className="text-sm">{u.email}</p>
                        <p className="text-xs text-muted-foreground">{u.phone ?? '-'}</p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={u.status} />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : `Never (joined ${formatDate(u.createdAt)})`}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${u.name}`}>
                              <MoreVertical />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setEditing(u);
                                setFormOpen(true);
                              }}
                            >
                              <Pencil /> Edit
                            </DropdownMenuItem>
                            {!self && (
                              <DropdownMenuItem onClick={() => toggleStatus.mutate(u)}>{u.status === 'active' ? 'Suspend access' : 'Reactivate'}</DropdownMenuItem>
                            )}
                            {isAdmin && !self && (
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
                  );
                })}
              </TableBody>
            </Table>
            <DataPagination meta={data.meta} onPage={setPage} />
          </div>
        )}
      </Card>

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        user={editing}
        defaultRole={role}
        roleOptions={isAdmin ? ['trainer', 'manager', 'admin'] : undefined}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="They will lose access immediately and members assigned to them will become unassigned. This cannot be undone."
        confirmLabel="Delete user"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
