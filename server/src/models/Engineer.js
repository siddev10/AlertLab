import { Schema, model } from 'mongoose';
import { z } from 'zod';

const email = z.email();
const time = /^([01]\d|2[0-3]):[0-5]\d$/;

function requiresShift() {
  return !this.is24x7;
}

// Shift boundaries are local times in Asia/Kolkata. Overnight shifts are valid.
export const engineerFields = {
  name: { type: String, required: true, trim: true, minLength: 2, maxLength: 80 },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    validate: (value) => email.safeParse(value).success,
  },
  role: {
    type: String,
    required: true,
    enum: [
      'DevOps Engineer',
      'Site Reliability Engineer',
      'Cloud Engineer',
      'Backend Engineer',
      'Engineering Manager',
    ],
  },
  availability: {
    type: String,
    required: true,
    enum: ['available', 'unavailable', 'on_leave'],
    default: 'available',
  },
  is24x7: { type: Boolean, required: true, default: false },
  shiftStart: { type: String, required: requiresShift, match: time },
  shiftEnd: {
    type: String,
    required: requiresShift,
    match: time,
    validate(value) {
      return this.is24x7 || value !== this.shiftStart;
    },
  },
};

const engineerSchema = new Schema(engineerFields, { timestamps: true });
engineerSchema.index({ email: 1 }, { unique: true });

export default model('Engineer', engineerSchema);
