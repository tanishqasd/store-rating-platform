import 'dotenv/config';
import { z } from 'zod';

const parsed = z
  .object({
    DATABASE_URL: z
      .string()
      .url()
      .refine((v) => /^postgres(?:ql)?:/.test(v), 'PostgreSQL URL required'),
    JWT_SECRET: z
      .string()
      .min(32)
      .refine(
        (v) => !v.startsWith('REPLACE_'),
        'Replace the example JWT secret',
      ),
    APP_ORIGIN: z
      .string()
      .url()
      .refine(
        (v) => new URL(v).origin === v,
        'Use an origin without a trailing slash',
      ),
    PORT: z.coerce.number().int().min(1024).max(65535).default(3001),
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
  })
  .safeParse(process.env);
if (!parsed.success)
  throw new Error(
    `Invalid environment: ${parsed.error.issues.map((i) => i.path.join('.') + ': ' + i.message).join('; ')}`,
  );
export const config = parsed.data;
if (
  config.NODE_ENV === 'production' &&
  !config.APP_ORIGIN.startsWith('https://')
)
  throw new Error('Production requires an HTTPS APP_ORIGIN');
