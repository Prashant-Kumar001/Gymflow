import { Schema, model } from 'mongoose';
import { jsonTransform } from './User';

export interface IPlan {
  name: string;
  description?: string;
  price: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const planSchema = new Schema<IPlan>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60, unique: true },
    description: { type: String, trim: true, maxlength: 300 },
    price: { type: Number, required: true, min: 0 },
    durationDays: { type: Number, required: true, min: 1, max: 3650 },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, toJSON: { virtuals: true, versionKey: false, transform: jsonTransform } },
);

export const Plan = model<IPlan>('Plan', planSchema);
