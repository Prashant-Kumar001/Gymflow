import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Clock, MoreVertical, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PlanFormDialog } from '@/components/forms/PlanFormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import type { Plan } from '@/lib/types';
import { cn, formatCurrency } from '@/lib/utils';

export default function Plans() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('admin', 'manager');
  const canDelete = hasRole('admin');
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Plan | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Plan | null>(null);

  const { data: plans, isLoading } = useQuery({
    queryKey: ['plans', canEdit ? 'all' : 'active'],
    queryFn: async () => (await api.get<{ data: Plan[] }>('/plans', { params: canEdit ? { all: 'true' } : undefined })).data.data,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/plans/${id}`),
    onSuccess: (res) => {
      toast.success((res.data as { message?: string }).message ?? 'Plan removed');
      void qc.invalidateQueries({ queryKey: ['plans'] });
      setDeleting(null);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const perMonth = (p: Plan) => formatCurrency(Math.round(p.price / (p.durationDays / 30)));
  const bestValue = plans?.filter((p) => p.isActive).sort((a, b) => a.price / a.durationDays - b.price / b.durationDays)[0]?.id;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Membership plans"
        description={canEdit ? 'Create and manage the plans your gym sells.' : 'Compare the plans available at your gym.'}
        actions={
          canEdit && (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus /> New plan
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      ) : !plans?.length ? (
        <Card>
          <EmptyState icon={Tags} title="No plans yet" description="Create your first plan to start selling memberships." />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((p) => (
            <Card key={p.id} className={cn('relative gap-5 p-6', p.id === bestValue && 'border-primary/50 shadow-md shadow-primary/10', !p.isActive && 'opacity-70')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold">{p.name}</h3>
                    {p.id === bestValue && <Badge>Best value</Badge>}
                    {!p.isActive && <Badge variant="muted">Archived</Badge>}
                  </div>
                  {p.description && <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>}
                </div>
                {canEdit && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="-mt-1 -mr-2 size-8" aria-label={`Actions for ${p.name}`}>
                        <MoreVertical />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          setEditing(p);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil /> Edit
                      </DropdownMenuItem>
                      {canDelete && (
                        <DropdownMenuItem variant="destructive" onClick={() => setDeleting(p)}>
                          <Trash2 /> Delete
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>

              <div>
                <p className="text-4xl font-extrabold tracking-tight">{formatCurrency(p.price)}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock className="size-3.5" /> {p.durationDays} days
                  {p.durationDays > 30 && <span>- about {perMonth(p)}/month</span>}
                </p>
              </div>

              <ul className="grid gap-2.5 border-t pt-5">
                {p.features.length ? (
                  p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      {f}
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-muted-foreground">No features listed</li>
                )}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <PlanFormDialog open={formOpen} onOpenChange={setFormOpen} plan={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.name}"?`}
        description="If members have bought this plan it will be archived instead, so their history stays intact."
        confirmLabel="Delete plan"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
