import { z } from 'zod';
import { engineerFields as fields } from '../models/Engineer.js';
import { idParams, listQuery } from './common.js';

const role = z.enum(fields.role.enum);
const availability = z.enum(fields.availability.enum);
const time = z.string().regex(fields.shiftStart.match);
const writable = z.strictObject({
  name: z.string().trim().min(fields.name.minLength).max(fields.name.maxLength),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  role,
  availability,
  is24x7: z.boolean(),
  shiftStart: time.optional(),
  shiftEnd: time.optional(),
});

export const createEngineerSchema = writable
  .extend({
    availability: availability.default(fields.availability.default),
    is24x7: z.boolean().default(fields.is24x7.default),
  })
  .refine(({ is24x7, shiftStart, shiftEnd }) => {
    return is24x7 || (shiftStart && shiftEnd && shiftStart !== shiftEnd);
  });

const partial = writable.partial();
export const updateEngineerSchema = partial.refine((value) => Object.keys(value).length > 0);

export const engineerIdSchema = idParams;
export const listEngineersSchema = listQuery({
  role: role.optional(),
  availability: availability.optional(),
});
