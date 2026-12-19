import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i);
export const idParams = z.strictObject({ id: objectId });

const digits = z.string().regex(/^[1-9]\d*$/);
const positiveInteger = digits.transform(Number).pipe(z.int().positive());

export function listQuery(filters) {
  return z
    .strictObject({
      search: z
        .string()
        .max(100)
        .trim()
        .refine((text) => !text.includes('\0'))
        .optional(),
      ...filters,
      page: positiveInteger.default(1),
      limit: positiveInteger.pipe(z.number().max(100)).default(10),
    })
    .refine(({ page, limit }) => Number.isSafeInteger((page - 1) * limit));
}
