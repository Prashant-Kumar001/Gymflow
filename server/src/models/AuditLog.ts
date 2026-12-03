import { Schema, model, type Types } from 'mongoose';
import { jsonTransform } from './User';

export interface IAuditLog {
  actor?: Types.ObjectId;
  actorLabel?: string;
  action: string;
  entity: string;
  entityId?: string;
  meta?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
}

const auditSchema = new Schema<IAuditLog>(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User' },
    actorLabel: { type: String },
    action: { type: String, required: true, index: true },
    entity: { type: String, required: true, index: true },
    entityId: { type: String },
    meta: { type: Schema.Types.Mixed },
    ip: { type: String },
    userAgent: { type: String, maxlength: 255 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { virtuals: true, versionKey: false, transform: jsonTransform } },
);

// Keep one year of history
auditSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 86400 });

export const AuditLog = model<IAuditLog>('AuditLog', auditSchema);
