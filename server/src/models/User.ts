import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Schema, model, type Types } from 'mongoose';

export const ROLES = ['admin', 'manager', 'trainer', 'member'] as const;
export type Role = (typeof ROLES)[number];
export const USER_STATUSES = ['active', 'suspended'] as const;
export const GENDERS = ['male', 'female', 'other'] as const;

export interface IUser {
  name: string;
  email: string;
  password: string;
  role: Role;
  status: (typeof USER_STATUSES)[number];
  phone?: string | null;
  gender?: (typeof GENDERS)[number] | null;
  dateOfBirth?: Date | null;
  address?: string | null;
  emergencyContact?: { name?: string; phone?: string };
  healthNotes?: string | null;
  assignedTrainer?: Types.ObjectId | null;
  memberCode?: string;
  emailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  failedLoginAttempts: number;
  lockUntil?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const jsonTransform = (_doc: unknown, ret: Record<string, any>) => {
  delete ret._id;
  delete ret.password;
  delete ret.emailVerificationToken;
  delete ret.emailVerificationExpires;
  delete ret.passwordResetToken;
  delete ret.passwordResetExpires;
  delete ret.failedLoginAttempts;
  delete ret.lockUntil;
  return ret;
};

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'member', index: true },
    status: { type: String, enum: USER_STATUSES, default: 'active', index: true },
    phone: { type: String, trim: true, maxlength: 20 },
    gender: { type: String, enum: GENDERS },
    dateOfBirth: { type: Date },
    address: { type: String, trim: true, maxlength: 250 },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 80 },
      phone: { type: String, trim: true, maxlength: 20 },
    },
    healthNotes: { type: String, trim: true, maxlength: 1000 },
    assignedTrainer: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    memberCode: { type: String, unique: true, sparse: true },
    emailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, versionKey: false, transform: jsonTransform },
  },
);

userSchema.index({ name: 1 });
userSchema.index({ createdAt: -1 });

/** Short, human-friendly code printed on member cards (e.g. GF-9F2C41AB). Retries on the rare collision. */
userSchema.pre('validate', async function () {
  if (this.role !== 'member' || this.memberCode) return;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = `GF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    if (!(await User.exists({ memberCode: code }))) {
      this.memberCode = code;
      return;
    }
  }
  throw new Error('Could not generate a unique member code');
});

userSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

export const User = model<IUser>('User', userSchema);
