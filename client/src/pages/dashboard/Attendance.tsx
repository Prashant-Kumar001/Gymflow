import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarCheck, LogIn, LogOut, ScanLine } from 'lucide-react';
import { DataPagination } from '@/components/common/DataPagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { MemberPicker, type PickedMember } from '@/components/forms/MemberPicker';
import { SelfCheckIn } from '@/components/forms/SelfCheckIn';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import type { Attendance as AttendanceRow, Paginated } from '@/lib/types';
import { formatDate, formatDuration, formatTime } from '@/lib/utils';

/** Front-desk panel: check a member in or out by searching, or by typing the code on their card. */
function FrontDesk() {
  const qc = useQueryClient();
  const [member, setMember] = useState<PickedMember | null>(null);
  const [code, setCode] = useState('');

  const run = useMutation({
    mutationFn: ({ action }: { action: 'check-in' | 'check-out' }) => {
      const body = member ? { memberId: member.id } : { memberCode: code.trim() };
      return api.post(`/attendance/${action}`, body);
    },
    onSuccess: (res) => {
      toast.success((res.data as { message: string }).message);
      setMember(null);
      setCode('');
      for (const key of ['attendance', 'dashboard']) void qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const ready = !!member || code.trim().length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScanLine className="size-5 text-primary" /> Front desk
        </CardTitle>
        <CardDescription>Check members in or out. Check-in requires an active membership.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-start">
        <div className="grid gap-2">
          <p className="text-sm font-medium">Search a member</p>
          <MemberPicker value={member} onChange={(m) => { setMember(m); if (m) setCode(''); }} />
        </div>
        <div className="hidden items-center self-stretch lg:flex">
          <span className="text-xs font-semibold text-muted-foreground uppercase">or</span>
        </div>
        <div className="grid gap-2">
          <p className="text-sm font-medium">Member code</p>
          <Input
            value={code}
            disabled={!!member}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="GF-A1B2C3D4"
            autoComplete="off"
            className="font-mono tracking-wider"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button disabled={!ready} loading={run.isPending && run.variables?.action === 'check-in'} onClick={() => run.mutate({ action: 'check-in' })}>
              <LogIn /> Check in
            </Button>
            <Button variant="outline" disabled={!ready} loading={run.isPending && run.variables?.action === 'check-out'} onClick={() => run.mutate({ action: 'check-out' })}>
              <LogOut /> Check out
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Attendance() {
  const { hasRole } = useAuth();
  const isMember = hasRole('member');
  const canDesk = hasRole('admin', 'manager');
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'all' | 'open'>('all');

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['attendance', page, view],
    queryFn: async () => (await api.get<Paginated<AttendanceRow>>('/attendance', { params: { page, limit: 12, open: view === 'open' ? 'true' : undefined } })).data,
    placeholderData: keepPreviousData,
    refetchInterval: view === 'open' ? 30_000 : false,
  });

  const checkOut = useMutation({
    mutationFn: (memberId: string) => api.post('/attendance/check-out', { memberId }),
    onSuccess: (res) => {
      toast.success((res.data as { message: string }).message);
      for (const key of ['attendance', 'dashboard']) void qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <div className="grid gap-6">
      <PageHeader title={isMember ? 'My visits' : 'Attendance'} description={isMember ? 'Your check-in history.' : 'Live gym floor and visit history.'} />

      {isMember && <SelfCheckIn />}
      {canDesk && <FrontDesk />}

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <p className="text-sm text-muted-foreground">{data ? `${data.meta.total} visit${data.meta.total === 1 ? '' : 's'}` : ' '}</p>
          {!isMember && (
            <Tabs
              value={view}
              onValueChange={(v) => {
                setView(v as 'all' | 'open');
                setPage(1);
              }}
            >
              <TabsList className="h-9">
                <TabsTrigger value="all">All visits</TabsTrigger>
                <TabsTrigger value="open">In gym now</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : !data?.data.length ? (
          <EmptyState icon={CalendarCheck} title={view === 'open' ? 'Nobody is inside right now' : 'No visits recorded'} description="Check-ins will appear here as they happen." />
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <TableHeader>
                <TableRow>
                  {!isMember && <TableHead>Member</TableHead>}
                  <TableHead>Date</TableHead>
                  <TableHead>In</TableHead>
                  <TableHead>Out</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Source</TableHead>
                  {canDesk && <TableHead className="w-28" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((a) => (
                  <TableRow key={a.id}>
                    {!isMember && (
                      <TableCell>
                        <p className="font-semibold">{a.member?.name}</p>
                        <p className="text-xs text-muted-foreground">{a.member?.memberCode}</p>
                      </TableCell>
                    )}
                    <TableCell className="font-medium">{formatDate(a.checkIn)}</TableCell>
                    <TableCell>{formatTime(a.checkIn)}</TableCell>
                    <TableCell>{a.checkOut ? formatTime(a.checkOut) : <StatusBadge status="inside" />}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatDuration(a.durationMinutes)}
                      {a.autoClosed && (
                        <Badge variant="muted" className="ml-2" title="Closed automatically because the member forgot to check out">
                          auto
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground capitalize">{a.source}</TableCell>
                    {canDesk && (
                      <TableCell>
                        {!a.checkOut && (
                          <Button size="sm" variant="outline" loading={checkOut.isPending && checkOut.variables === a.member?.id} onClick={() => checkOut.mutate(a.member.id)}>
                            <LogOut /> Out
                          </Button>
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
    </div>
  );
}
