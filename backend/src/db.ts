import { PrismaClient } from '@prisma/client';
export const db = new PrismaClient();
export const publicUser = {
  id: true,
  name: true,
  email: true,
  address: true,
  role: true,
  createdAt: true,
} as const;
