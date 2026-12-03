import { Schema, model, type Types } from 'mongoose';
import { jsonTransform } from './User';

export interface IAttendance {
  member: Types.ObjectId;
  checkIn: Date;
  checkOut?: Date | null;
  /** YYYY-MM-DD in the gym timezone, for cheap per-day grouping. */
  date: string;
  source: 'self' | 'staff';
  markedBy?: Types.ObjectId;
  autoClosed: boolean;
  createdAt: Date;
}

const attendanceSchema = new Schema<IAttendance>(
  {
    member: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, default: null },
    date: { type: String, required: true },
    source: { type: String, enum: ['self', 'staff'], default: 'staff' },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    autoClosed: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { virtuals: true, versionKey: false, transform: jsonTransform } },
);

attendanceSchema.index({ member: 1, checkIn: -1 });
attendanceSchema.index({ member: 1, checkOut: 1 });
attendanceSchema.index({ date: 1 });

attendanceSchema.virtual('durationMinutes').get(function (this: IAttendance) {
  if (!this.checkOut) return null;
  return Math.max(0, Math.round((this.checkOut.getTime() - this.checkIn.getTime()) / 60_000));
});

export const Attendance = model<IAttendance>('Attendance', attendanceSchema);
