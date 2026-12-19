import { z } from 'zod';
import { engineerFields as fields } from '../models/Engineer.js';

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

export const engineerIdSchema = z.strictObject({ id: z.string().regex(/^[a-f\d]{24}$/i) });

const digits = z.string().regex(/^[1-9]\d*$/);
const positiveInteger = digits.transform(Number).pipe(z.int().positive());

export const listEngineersSchema = z
  .strictObject({
    search: z.string().max(100).trim().optional(),
    role: role.optional(),
    availability: availability.optional(),
    page: positiveInteger.default(1),
    limit: positiveInteger.pipe(z.number().max(100)).default(10),
  })
  .refine(({ page, limit }) => Number.isSafeInteger((page - 1) * limit));
