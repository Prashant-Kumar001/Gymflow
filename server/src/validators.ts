import { z } from 'zod';
import { GENDERS, ROLES, USER_STATUSES } from './models/User';
import { PAYMENT_METHODS } from './models/Membership';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/\d/, 'Include a number');
const dayString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

const page = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

export const idParam = z.object({ id: objectId });

// ---------- auth ----------
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80),
  email,
  password,
  phone: z.string().trim().min(7).max(20).optional(),
});
export const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required').max(200) });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password });
export const verifyEmailSchema = z.object({ token: z.string().min(20).max(200) });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: password,
});

// ---------- users ----------
const profileFields = {
  name: z.string().trim().min(2, 'Name is too short').max(80),
  phone: z.string().trim().max(20).nullable(),
  gender: z.enum(GENDERS).nullable(),
  dateOfBirth: z.coerce.date().nullable(),
  address: z.string().trim().max(250).nullable(),
  emergencyContact: z.object({
    name: z.string().trim().max(80).optional(),
    phone: z.string().trim().max(20).optional(),
  }),
  healthNotes: z.string().trim().max(1000).nullable(),
};

export const updateProfileSchema = z.object(profileFields).partial().strict();

export const createUserSchema = z
  .object({
    ...profileFields,
    email,
    role: z.enum(ROLES).default('member'),
    assignedTrainer: objectId.nullable(),
  })
  .partial()
  .required({ name: true, email: true })
  .strict();

export const updateUserSchema = z
  .object({
    ...profileFields,
    role: z.enum(ROLES),
    status: z.enum(USER_STATUSES),
    assignedTrainer: objectId.nullable(),
  })
  .partial()
  .strict();

export const userListQuery = z.object({
  ...page,
  search: z.string().trim().max(80).optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  assignedTrainer: objectId.optional(),
  sort: z.enum(['createdAt', 'name', 'email']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});
export type UserListQuery = z.infer<typeof userListQuery>;

// ---------- plans ----------
export const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional(),
  price: z.coerce.number().min(0),
  durationDays: z.coerce.number().int().min(1).max(3650),
  features: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  isActive: z.boolean().default(true),
});
export const updatePlanSchema = createPlanSchema.partial().strict();

// ---------- memberships ----------
export const createMembershipSchema = z.object({
  member: objectId,
  plan: objectId,
  startDate: z.coerce.date().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).default('cash'),
  amountPaid: z.coerce.number().min(0).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const membershipListQuery = z.object({
  ...page,
  member: objectId.optional(),
  status: z.enum(['active', 'upcoming', 'expired', 'cancelled']).optional(),
});
export type MembershipListQuery = z.infer<typeof membershipListQuery>;

// ---------- attendance ----------
export const checkSchema = z.object({
  memberId: objectId.optional(),
  memberCode: z.string().trim().toUpperCase().max(20).optional(),
});

export const attendanceListQuery = z.object({
  ...page,
  from: dayString.optional(),
  to: dayString.optional(),
  member: objectId.optional(),
  open: z.enum(['true', 'false']).optional(),
});
export type AttendanceListQuery = z.infer<typeof attendanceListQuery>;

// ---------- audit ----------
export const auditListQuery = z.object({
  ...page,
  action: z.string().trim().max(60).optional(),
  entity: z.string().trim().max(60).optional(),
  actor: objectId.optional(),
});
export type AuditListQuery = z.infer<typeof auditListQuery>;
