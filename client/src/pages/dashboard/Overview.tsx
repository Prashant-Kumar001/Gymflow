import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlarmClock, CalendarCheck, Flame, IndianRupee, Plus, UserPlus, Users, UserCheck, Activity, Dumbbell, UserRound } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { UserAvatar } from '@/components/common/UserAvatar';
import { MembershipFormDialog } from '@/components/forms/MembershipFormDialog';
import { SelfCheckIn } from '@/components/forms/SelfCheckIn';
import { UserFormDialog } from '@/components/forms/UserFormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { Dashboard, MemberDashboard, StaffDashboard } from '@/lib/types';
import { formatCompact, formatCurrency, formatDate, formatTime, greeting, timeAgo } from '@/lib/utils';

const PIE_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];

const tooltipStyle = {
  backgroundColor: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 10,
  color: 'var(--popover-foreground)',
  fontSize: 12,
  boxShadow: '0 8px 24px rgb(0 0 0 / 0.12)',
};

const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: 'var(--muted-foreground)', fontSize: 12 },
} as const;

function ChartCard({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function StaffView({ data }: { data: StaffDashboard }) {
  const { user } = useAuth();
  const [addMember, setAddMember] = useState(false);
  const [sell, setSell] = useState(false);
  const isTrainer = data.role === 'trainer';
  const k = data.kpis;
  const planTotal = data.planDistribution.reduce((s, p) => s + p.value, 0);

  return (
    <div className="grid gap-6">
      <PageHeader
        title={`${greeting()}, ${user?.name.split(' ')[0]}`}
        description={isTrainer ? 'Here is how your assigned members are doing.' : "Here's what is happening at your gym today."}
        actions={
          !isTrainer && (
            <>
              <Button variant="outline" onClick={() => setAddMember(true)}>
                <UserPlus /> Add member
              </Button>
              <Button onClick={() => setSell(true)}>
                <Plus /> New membership
              </Button>
            </>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title={isTrainer ? 'My members' : 'Total members'} value={k.totalMembers} icon={Users} hint={`${k.newThisMonth} joined this month`} />
        <StatCard title="Active memberships" value={k.activeMembers} icon={UserCheck} tone="blue" hint={k.totalMembers ? `${Math.round((k.activeMembers / k.totalMembers) * 100)}% of members` : undefined} />
        {isTrainer ? (
          <StatCard title="In the gym now" value={k.inGymNow} icon={Activity} tone="violet" hint={`${k.todayCheckIns} check-ins today`} />
        ) : (
          <StatCard title="Revenue this month" value={formatCurrency(k.revenueThisMonth)} icon={IndianRupee} tone="violet" trend={k.revenueChangePct} hint="vs last month" />
        )}
        <StatCard title="Expiring in 7 days" value={k.expiringSoon} icon={AlarmClock} tone="amber" hint={isTrainer ? 'your members' : `${k.todayCheckIns} check-ins today`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {data.revenueSeries ? (
          <ChartCard title="Revenue" description="Last 6 months, collected payments" className="lg:col-span-2">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.revenueSeries} margin={{ left: -10, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" {...axisProps} />
                  <YAxis {...axisProps} tickFormatter={(v: number) => formatCompact(v)} width={52} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(Number(v)), 'Revenue']} cursor={{ stroke: 'var(--border)' }} />
                  <Area type="monotone" dataKey="revenue" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#rev)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        ) : (
          <ChartCard title="Member growth" description="New members per month" className="lg:col-span-2">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.memberGrowth} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" {...axisProps} />
                  <YAxis {...axisProps} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--muted)' }} formatter={(v) => [v, 'New members']} />
                  <Bar dataKey="members" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        )}

        <ChartCard title="Plans in use" description="Active memberships by plan">
          {planTotal === 0 ? (
            <EmptyState icon={Dumbbell} title="No active plans yet" />
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.planDistribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={76} paddingAngle={3} strokeWidth={0}>
                      {data.planDistribution.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="grid w-full gap-2">
                {data.planDistribution.map((p, i) => (
                  <li key={p.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      {p.name}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {p.value} <span className="font-normal text-muted-foreground">({Math.round((p.value / planTotal) * 100)}%)</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ChartCard title="Daily check-ins" description="Last 7 days">
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.attendanceSeries.map((d) => ({ ...d, label: format(parseISO(d.date), 'EEE') }))} margin={{ left: -24, right: 4, top: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" {...axisProps} />
                <YAxis {...axisProps} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--muted)' }} formatter={(v) => [v, 'Check-ins']} />
                <Bar dataKey="visits" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <div className="grid gap-1.5">
              <CardTitle>Expiring soon</CardTitle>
              <CardDescription>Renewals due in the next 7 days</CardDescription>
            </div>
            {!isTrainer && (
              <Button asChild variant="ghost" size="sm">
                <Link to="/dashboard/memberships">All</Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {data.expiringSoon.length === 0 ? (
              <EmptyState icon={AlarmClock} title="Nothing expiring" description="All current memberships are good for at least a week." />
            ) : (
              <ul className="divide-y">
                {data.expiringSoon.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-2.5">
                    <UserAvatar name={m.member.name} className="size-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{m.member.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {m.planName} - {formatDate(m.endDate)}
                      </p>
                    </div>
                    <Badge variant={m.daysLeft <= 2 ? 'destructive' : 'warning'}>{m.daysLeft === 0 ? 'Today' : `${m.daysLeft}d`}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <div className="grid gap-1.5">
              <CardTitle>Recent check-ins</CardTitle>
              <CardDescription>
                <span className="font-semibold text-foreground">{k.inGymNow}</span> inside right now
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/dashboard/attendance">All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentCheckIns.length === 0 ? (
              <EmptyState icon={CalendarCheck} title="No visits yet" />
            ) : (
              <ul className="divide-y">
                {data.recentCheckIns.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2.5">
                    <UserAvatar name={a.member?.name} className="size-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{a.member?.name}</p>
                      <p className="text-xs text-muted-foreground">{timeAgo(a.checkIn)}</p>
                    </div>
                    {!a.checkOut ? <Badge variant="success">Inside</Badge> : <span className="text-xs text-muted-foreground">{formatTime(a.checkOut)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <UserFormDialog open={addMember} onOpenChange={setAddMember} defaultRole="member" />
      <MembershipFormDialog open={sell} onOpenChange={setSell} />
    </div>
  );
}

function MemberView({ data }: { data: MemberDashboard }) {
  const { user } = useAuth();
  const m = data.membership;
  const used = m && m.totalDays > 0 ? Math.min(100, Math.round(((m.totalDays - m.daysLeft) / m.totalDays) * 100)) : 0;
  const last14 = data.attendanceSeries.map((d) => ({ ...d, label: format(parseISO(d.date), 'd MMM') }));

  return (
    <div className="grid gap-6">
      <PageHeader title={`${greeting()}, ${user?.name.split(' ')[0]}`} description="Your membership and training at a glance." />

      <SelfCheckIn />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="Current streak" value={`${data.streak} day${data.streak === 1 ? '' : 's'}`} icon={Flame} tone="amber" hint="Consecutive training days" />
        <StatCard title="Visits this month" value={data.visitsThisMonth} icon={CalendarCheck} tone="blue" />
        <StatCard title="Member ID" value={data.memberCode ?? '-'} icon={UserRound} tone="violet" hint="Show this at the front desk" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>My membership</CardTitle>
            <CardDescription>{m ? `${m.planName} plan` : 'No active plan'}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {m ? (
              <>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-4xl font-extrabold tracking-tight">{m.daysLeft}</p>
                    <p className="text-sm text-muted-foreground">days remaining</p>
                  </div>
                  <Badge variant={m.daysLeft <= 7 ? 'warning' : 'success'}>{m.daysLeft <= 7 ? 'Renew soon' : 'Active'}</Badge>
                </div>
                <div className="grid gap-2">
                  <Progress value={used} />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{formatDate(m.startDate)}</span>
                    <span>{formatDate(m.endDate)}</span>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState icon={AlarmClock} title="You do not have an active membership" description="Visit the front desk to pick a plan and start training." action={<Button asChild variant="outline"><Link to="/dashboard/plans">View plans</Link></Button>} />
            )}
            {data.upcomingMembership && (
              <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
                <span className="font-semibold">{data.upcomingMembership.planName}</span> renewal starts on {formatDate(data.upcomingMembership.startDate)}.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>My trainer</CardTitle>
            <CardDescription>Your go-to coach</CardDescription>
          </CardHeader>
          <CardContent>
            {data.trainer ? (
              <div className="flex items-center gap-3">
                <UserAvatar name={data.trainer.name} className="size-12" />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{data.trainer.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{data.trainer.phone ?? data.trainer.email}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No trainer assigned yet. Ask the front desk to match you with one.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Last 14 days" description="Days you trained">
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last14} margin={{ left: -30, right: 4 }}>
                <XAxis dataKey="label" {...axisProps} interval={1} />
                <YAxis {...axisProps} hide domain={[0, 1]} />
                <Tooltip contentStyle={tooltipStyle} cursor={false} formatter={(v) => [Number(v) ? 'Trained' : 'Rest day', '']} />
                <Bar dataKey="visits" radius={4} fill="var(--chart-1)" minPointSize={3}>
                  {last14.map((d, i) => (
                    <Cell key={i} fill={d.visits ? 'var(--chart-1)' : 'var(--muted)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <Card>
          <CardHeader>
            <CardTitle>Recent visits</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentVisits.length === 0 ? (
              <EmptyState icon={CalendarCheck} title="No visits yet" description="Your first workout will show up here." />
            ) : (
              <ul className="divide-y">
                {data.recentVisits.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-semibold">{formatDate(a.checkIn)}</span>
                    <span className="text-muted-foreground">
                      {formatTime(a.checkIn)} - {a.checkOut ? formatTime(a.checkOut) : 'in progress'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="grid gap-6">
      <Skeleton className="h-10 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

export default function Overview() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get<{ data: Dashboard }>('/dashboard')).data.data,
    refetchInterval: 60_000,
  });

  if (isLoading) return <OverviewSkeleton />;
  if (isError || !data)
    return (
      <EmptyState icon={Activity} title="Could not load the dashboard" description="Please check your connection and try again." action={<Button onClick={() => void refetch()}>Retry</Button>} />
    );
  return data.scope === 'staff' ? <StaffView data={data} /> : <MemberView data={data} />;
}
