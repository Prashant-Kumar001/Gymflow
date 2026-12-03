import { Schema, model, type Types } from 'mongoose';
import { jsonTransform } from './User';

export const PAYMENT_METHODS = ['cash', 'card', 'upi', 'online'] as const;

export interface IMembership {
  member: Types.ObjectId;
  plan: Types.ObjectId;
  planName: string;
  startDate: Date;
  endDate: Date;
  amountPaid: number;
  paymentMethod: (typeof PAYMENT_METHODS)[number];
  paidAt: Date;
  status: 'active' | 'cancelled';
  cancelledAt?: Date;
  notes?: string;
  createdBy?: Types.ObjectId;
  reminderSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const membershipSchema = new Schema<IMembership>(
  {
    member: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: Schema.Types.ObjectId, ref: 'Plan', required: true },
    planName: { type: String, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    amountPaid: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cash' },
    paidAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['active', 'cancelled'], default: 'active' },
    cancelledAt: { type: Date },
    notes: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reminderSentAt: { type: Date },
  },
  { timestamps: true, toJSON: { virtuals: true, versionKey: false, transform: jsonTransform } },
);

membershipSchema.index({ member: 1, status: 1, endDate: -1 });
membershipSchema.index({ paidAt: -1 });
membershipSchema.index({ status: 1, endDate: 1 });

/** active | upcoming | expired | cancelled, derived from dates at read time. */
membershipSchema.virtual('displayStatus').get(function (this: IMembership) {
  if (this.status === 'cancelled') return 'cancelled';
  const now = Date.now();
  if (this.endDate.getTime() < now) return 'expired';
  if (this.startDate.getTime() > now) return 'upcoming';
  return 'active';
});

export const Membership = model<IMembership>('Membership', membershipSchema);
