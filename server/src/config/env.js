import dotenv from 'dotenv';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'test') dotenv.config({ quiet: true });

const schema = z.object({
  MONGODB_URI: z
    .string()
    .trim()
    .transform((value) => value || undefined)
    .refine((value) => !value || /^mongodb(?:\+srv)?:\/\/[^/?#\s]+\S*$/.test(value))
    .optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CLIENT_URL: z
    .url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .default('http://localhost:5173'),
});

const result = schema.safeParse(process.env);
if (!result.success || (result.data.NODE_ENV === 'production' && !result.data.MONGODB_URI)) {
  throw new Error('Invalid server configuration');
}

export const env = result.data;
