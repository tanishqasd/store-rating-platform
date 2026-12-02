import { z } from 'zod';

// Match PostgreSQL character lengths, including characters outside the BMP.
const characterCount = (value: string) => Array.from(value).length;
export const name = z
  .string()
  .trim()
  .refine(
    (value) => characterCount(value) >= 20,
    'Name must contain at least 20 characters.',
  )
  .refine(
    (value) => characterCount(value) <= 60,
    'Name must contain at most 60 characters.',
  );
export const address = z
  .string()
  .trim()
  .min(1, 'Address is required.')
  .refine(
    (value) => characterCount(value) <= 400,
    'Address must contain at most 400 characters.',
  );
export const email = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.')
  .max(254);
export const password = z
  .string()
  .min(8, 'Password must contain at least 8 characters.')
  .max(16, 'Password must contain at most 16 characters.')
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[^A-Za-z0-9\s]/, 'Include at least one special character.');
export const role = z.enum(['ADMIN', 'USER', 'STORE_OWNER']);
export const registration = z
  .object({ name, email, address, password })
  .strict();
export const login = z
  .object({
    email,
    password: z.string().min(1, 'Password is required.').max(128),
  })
  .strict();
export const passwordChange = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required.')
      .max(128),
    newPassword: password,
  })
  .strict();
export const createUser = registration.extend({ role }).strict();
export const createStore = z
  .object({
    name,
    email,
    address,
    ownerId: z.string().uuid().optional(),
    owner: registration.optional(),
  })
  .strict()
  .refine((v) => !(v.owner && v.ownerId), {
    message: 'Select an existing owner or create a new owner, not both.',
    path: ['ownerId'],
  });
export const rating = z
  .object({
    rating: z.number().int('Rating must be an integer.').min(1).max(5),
  })
  .strict();
export const id = z.string().uuid('Invalid record ID.');
export const listBase = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  direction: z.enum(['asc', 'desc']).default('asc'),
};
const filter = z.string().trim().max(400).optional();
export const userList = z
  .object({
    ...listBase,
    name: filter,
    email: filter,
    address: filter,
    role: role.optional(),
    sort: z.enum(['name', 'email', 'address', 'role']).default('name'),
  })
  .strict();
export const storeList = z
  .object({
    ...listBase,
    name: filter,
    email: filter,
    address: filter,
    sort: z.enum(['name', 'email', 'address', 'averageRating']).default('name'),
  })
  .strict();
export const ownerList = z
  .object({
    ...listBase,
    name: filter,
    sort: z.enum(['name', 'rating', 'updatedAt']).default('updatedAt'),
    direction: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();
