import { CalendarCheck, IdCard, LayoutDashboard, ScrollText, Tags, UserCog, Users, type LucideIcon } from 'lucide-react';
import type { Role } from './types';

export interface NavItem {
  to: string;
  label: string;
  memberLabel?: string;
  icon: LucideIcon;
  roles: Role[];
  end?: boolean;
}

const ALL: Role[] = ['admin', 'manager', 'trainer', 'member'];

export const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, roles: ALL, end: true },
  { to: '/dashboard/members', label: 'Members', icon: Users, roles: ['admin', 'manager', 'trainer'] },
  { to: '/dashboard/team', label: 'Team', icon: UserCog, roles: ['admin', 'manager'] },
  { to: '/dashboard/plans', label: 'Plans', icon: Tags, roles: ALL },
  { to: '/dashboard/memberships', label: 'Memberships', memberLabel: 'My membership', icon: IdCard, roles: ALL },
  { to: '/dashboard/attendance', label: 'Attendance', memberLabel: 'My visits', icon: CalendarCheck, roles: ALL },
  { to: '/dashboard/audit', label: 'Audit log', icon: ScrollText, roles: ['admin'] },
];
