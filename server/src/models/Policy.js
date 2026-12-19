import { Schema, model } from 'mongoose';

const levelSchema = new Schema(
  {
    engineerId: { type: Schema.Types.ObjectId, ref: 'Engineer', required: true },
    timeoutMinutes: { type: Number, required: true, min: 1, max: 120, validate: Number.isInteger },
    channel: { type: String, required: true, enum: ['email', 'sms', 'phone', 'slack'] },
  },
  { _id: false },
);

function validLevels(levels) {
  if (!levels || levels.length < 1 || levels.length > 10) return false;
  const ids = new Set();
  for (const level of levels) {
    if (!level?.engineerId) return false;
    ids.add(level.engineerId.toString());
  }
  return ids.size === levels.length;
}

export const policyFields = {
  name: { type: String, required: true, trim: true, minLength: 3, maxLength: 100 },
  serviceName: { type: String, required: true, trim: true, maxLength: 100 },
  severity: { type: String, required: true, enum: ['low', 'medium', 'high', 'critical'] },
  targetMinutes: { type: Number, required: true, min: 1, max: 1440, validate: Number.isInteger },
  isActive: { type: Boolean, required: true, default: true },
  escalationLevels: { type: [levelSchema], required: true, validate: validLevels },
};

export default model('Policy', new Schema(policyFields, { timestamps: true }));
