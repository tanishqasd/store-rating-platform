import { Prisma } from '@prisma/client';
import { db } from '../db.js';
import { storeList } from '../../../shared/validation.js';
import type { z } from 'zod';

export type StoreQuery = z.infer<typeof storeList>;
type Row = {
  id: string;
  name: string;
  email: string;
  address: string;
  ownerId: string | null;
  averageRating: number | null;
  ratingCount: bigint;
  myRating: number | null;
};
export async function listStores(
  q: StoreQuery,
  userId?: string,
  storeId?: string,
) {
  const filters: Prisma.Sql[] = [];
  // Escape LIKE metacharacters so search text remains literal.
  const term = (value: string) => '%' + value.replace(/[\\%_]/g, '\\$&') + '%';
  if (q.name) filters.push(Prisma.sql`s.name ILIKE ${term(q.name)}`);
  if (q.email) filters.push(Prisma.sql`s.email ILIKE ${term(q.email)}`);
  if (q.address) filters.push(Prisma.sql`s.address ILIKE ${term(q.address)}`);
  if (storeId) filters.push(Prisma.sql`s.id = ${storeId}::uuid`);
  const where = filters.length
    ? Prisma.sql`WHERE ${Prisma.join(filters, ' AND ')}`
    : Prisma.empty;
  const columns = {
    name: 's.name',
    email: 's.email',
    address: 's.address',
    averageRating: 'r."averageRating"',
  };
  const order = Prisma.raw(columns[q.sort]);
  const direction = Prisma.raw(q.direction === 'asc' ? 'ASC' : 'DESC');
  const [rows, counts] = await db.$transaction(
    [
      db.$queryRaw<Row[]>(Prisma.sql`
      SELECT s.*, r."averageRating", COALESCE(r."ratingCount",0)::bigint AS "ratingCount", mine.rating AS "myRating"
      FROM "Store" s
      LEFT JOIN (SELECT "storeId", AVG(rating)::float8 AS "averageRating",COUNT(*) AS "ratingCount" FROM "Rating" GROUP BY "storeId") r ON r."storeId"=s.id
      LEFT JOIN "Rating" mine ON mine."storeId"=s.id AND mine."userId"=${userId ?? null}::uuid
      ${where} ORDER BY ${order} ${direction} NULLS LAST,s.id ASC
      LIMIT ${q.pageSize} OFFSET ${(q.page - 1) * q.pageSize}`),
      db.$queryRaw<{ total: bigint }[]>(
        Prisma.sql`SELECT COUNT(*) AS total FROM "Store" s ${where}`,
      ),
    ],
    { isolationLevel: 'RepeatableRead' },
  );
  return {
    data: rows.map((r) => ({ ...r, ratingCount: Number(r.ratingCount) })),
    meta: {
      total: Number(counts[0].total),
      page: q.page,
      pageSize: q.pageSize,
    },
  };
}
