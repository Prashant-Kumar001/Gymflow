export type Role = 'admin' | 'manager' | 'trainer' | 'member';
export type UserStatus = 'active' | 'suspended';

export interface ActiveMembership {
  planName: string;
  startDate: string;
  endDate: string;
  daysLeft: number;
}

export interface TrainerRef {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  phone?: string | null;
  gender?: 'male' | 'female' | 'other' | null;
  dateOfBirth?: string | null;
  address?: string | null;
  emergencyContact?: { name?: string; phone?: string };
  healthNotes?: string | null;
  assignedTrainer?: TrainerRef | null;
  memberCode?: string;
  emailVerified: boolean;
  lastLoginAt?: string;
  createdAt: string;
  activeMembership?: ActiveMembership | null;
}

export interface Plan {
  id: string;
  name: string;
  description?: string;
  price: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
}

export type MembershipStatus = 'active' | 'upcoming' | 'expired' | 'cancelled';

export interface Membership {
  id: string;
  member: { id: string; name: string; email: string; memberCode?: string };
  plan: { id: string; name: string } | null;
  planName: string;
  startDate: string;
  endDate: string;
  amountPaid: number;
  paymentMethod: 'cash' | 'card' | 'upi' | 'online';
  paidAt: string;
  status: 'active' | 'cancelled';
  displayStatus: MembershipStatus;
  notes?: string;
}

export interface Attendance {
  id: string;
  member: { id: string; name: string; memberCode?: string };
  checkIn: string;
  checkOut?: string | null;
  date: string;
  source: 'self' | 'staff';
  durationMinutes: number | null;
  autoClosed: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorLabel?: string;
  action: string;
  entity: string;
  entityId?: string;
  meta?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}

export interface SessionInfo {
  id: string;
  userAgent?: string;
  ip?: string;
  createdAt: string;
  current: boolean;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface StaffDashboard {
  scope: 'staff';
  role: 'admin' | 'manager' | 'trainer';
  kpis: {
    totalMembers: number;
    activeMembers: number;
    newThisMonth: number;
    expiringSoon: number;
    todayCheckIns: number;
    inGymNow: number;
    trainers: number;
    revenueThisMonth: number | null;
    revenueChangePct: number | null;
  };
  revenueSeries: { month: string; revenue: number }[] | null;
  memberGrowth: { month: string; members: number }[];
  attendanceSeries: { date: string; visits: number }[];
  planDistribution: { name: string; value: number }[];
  expiringSoon: {
    id: string;
    member: { id: string; name: string; memberCode?: string; phone?: string };
    planName: string;
    endDate: string;
    daysLeft: number;
  }[];
  recentCheckIns: Attendance[];
}

export interface MemberDashboard {
  scope: 'member';
  memberCode?: string;
  trainer: TrainerRef | null;
  membership: { planName: string; startDate: string; endDate: string; totalDays: number; daysLeft: number } | null;
  upcomingMembership: { planName: string; startDate: string } | null;
  visitsThisMonth: number;
  streak: number;
  checkedIn: boolean;
  attendanceSeries: { date: string; visits: number }[];
  recentVisits: Attendance[];
}

export type Dashboard = StaffDashboard | MemberDashboard;

export const isStaffRole = (r?: Role) => r === 'admin' || r === 'manager';
export const isStaffOrTrainer = (r?: Role) => r === 'admin' || r === 'manager' || r === 'trainer';

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  manager: 'Manager',
  trainer: 'Trainer',
  member: 'Member',
};
