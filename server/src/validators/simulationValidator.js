import { z } from 'zod';
import { maxLevels } from '../models/Policy.js';
import { listQuery, objectId } from './common.js';

const engineer = objectId.toLowerCase();
const entry = z.discriminatedUnion('response', [
  z.strictObject({ engineer, response: z.literal('no_response') }),
  z.strictObject({
    engineer,
    response: z.literal('acknowledge'),
    delayMinutes: z.int().min(0).max(1440),
  }),
]);

export const runSimulationSchema = z.strictObject({
  incidentName: z.string().trim().min(1).max(150),
  incidentTime: z.iso
    .datetime({ offset: true })
    .refine((value) => Number.isFinite(Date.parse(value))),
  policyId: objectId.toLowerCase(),
  scenario: z
    .array(entry)
    .min(1)
    .max(maxLevels)
    .refine((entries) => new Set(entries.map((item) => item.engineer)).size === entries.length),
});

export const listSimulationsSchema = listQuery({
  outcome: z.enum(['compliant', 'breached', 'unacknowledged']).optional(),
  policyId: objectId.toLowerCase().optional(),
});
