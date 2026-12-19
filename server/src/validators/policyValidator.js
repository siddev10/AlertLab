import { z } from 'zod';
import { levelFields, maxLevels, policyFields as fields } from '../models/Policy.js';
import { idParams, listQuery, objectId } from './common.js';

const severity = z.enum(fields.severity.enum);
const level = z.strictObject({
  engineerId: objectId.toLowerCase(),
  timeoutMinutes: z.int().min(levelFields.timeoutMinutes.min).max(levelFields.timeoutMinutes.max),
  channel: z.enum(levelFields.channel.enum),
});
const writable = z.strictObject({
  name: z.string().trim().min(fields.name.minLength).max(fields.name.maxLength),
  serviceName: z.string().trim().min(1).max(fields.serviceName.maxLength),
  severity,
  targetMinutes: z.int().min(fields.targetMinutes.min).max(fields.targetMinutes.max),
  isActive: z.boolean(),
  escalationLevels: z
    .array(level)
    .min(1)
    .max(maxLevels)
    .refine((levels) => {
      return new Set(levels.map(({ engineerId }) => engineerId)).size === levels.length;
    }),
});

export const createPolicySchema = writable.extend({
  isActive: writable.shape.isActive.default(fields.isActive.default),
});
export const updatePolicySchema = writable
  .partial()
  .refine((value) => Object.keys(value).length > 0);
export const policyIdSchema = idParams;
export const listPoliciesSchema = listQuery({
  severity: severity.optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});
