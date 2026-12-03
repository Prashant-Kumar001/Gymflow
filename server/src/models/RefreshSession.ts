import { Schema, model, type Types } from 'mongoose';
import { jsonTransform } from './User';

export interface IRefreshSession {
  user: Types.ObjectId;
  /** All rotations of one login share a family so reuse can revoke the whole chain. */
  family: string;
  tokenHash: string;
  expiresAt: Date;
  rotatedAt?: Date;
  revokedAt?: Date;
  userAgent?: string;
  ip?: string;
  createdAt: Date;
}

const sessionSchema = new Schema<IRefreshSession>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    family: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    rotatedAt: { type: Date },
    revokedAt: { type: Date },
    userAgent: { type: String, maxlength: 255 },
    ip: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { virtuals: true, versionKey: false, transform: jsonTransform } },
);

// MongoDB removes expired sessions automatically
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshSession = model<IRefreshSession>('RefreshSession', sessionSchema);
