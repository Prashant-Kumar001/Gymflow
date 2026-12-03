import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ScrollText } from 'lucide-react';
import { DataPagination } from '@/components/common/DataPagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '@/lib/api';
import type { AuditLogEntry, Paginated } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

const ENTITIES = ['User', 'Plan', 'Membership', 'Attendance'];

function actionVariant(action: string): 'destructive' | 'success' | 'warning' | 'info' | 'muted' {
  if (/delete|cancel|failed/.test(action)) return 'destructive';
  if (/create|register|check_in/.test(action)) return 'success';
  if (/reset|forgot|change_password|archive/.test(action)) return 'warning';
  if (/update|login|export|check_out/.test(action)) return 'info';
  return 'muted';
}

function summarize(meta?: Record<string, unknown>) {
  if (!meta) return '';
  return Object.entries(meta)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
    .join(' | ');
}

export default function AuditLogs() {
  const [page, setPage] = useState(1);
  const [entity, setEntity] = useState('all');

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['audit', page, entity],
    queryFn: async () => (await api.get<Paginated<AuditLogEntry>>('/audit-logs', { params: { page, limit: 15, entity: entity === 'all' ? undefined : entity } })).data,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="grid gap-6">
      <PageHeader title="Audit log" description="A tamper-evident trail of sensitive actions. Entries are kept for 12 months." />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex items-center justify-between gap-3 border-b p-4">
          <p className="text-sm text-muted-foreground">{data ? `${data.meta.total} event${data.meta.total === 1 ? '' : 's'}` : ' '}</p>
          <Select
            value={entity}
            onValueChange={(v) => {
              setEntity(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All entities</SelectItem>
              {ENTITIES.map((e) => (
                <SelectItem key={e} value={e}>
                  {e}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <TableSkeleton rows={8} />
        ) : !data?.data.length ? (
          <EmptyState icon={ScrollText} title="No events yet" description="Sign-ins, member changes and payments will be recorded here." />
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="text-muted-foreground">{formatDateTime(e.createdAt)}</TableCell>
                    <TableCell className="max-w-56 truncate font-medium">{e.actorLabel ?? 'System'}</TableCell>
                    <TableCell>
                      <Badge variant={actionVariant(e.action)}>{e.action}</Badge>
                    </TableCell>
                    <TableCell className="max-w-72 truncate text-muted-foreground" title={summarize(e.meta)}>
                      {summarize(e.meta) || e.entity}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{e.ip}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <DataPagination meta={data.meta} onPage={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}
