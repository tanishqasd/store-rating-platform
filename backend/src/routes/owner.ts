import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { db } from '../db.js';
import { authenticated, allow } from '../middleware/auth.js';
import { ownerList } from '../../../shared/validation.js';

export const owner = Router();
owner.use(authenticated, allow('STORE_OWNER'));
owner.get('/dashboard', async (req, res) => {
  const store = await db.store.findUnique({ where: { ownerId: req.user!.id } });
  if (!store) {
    res.json({ data: { store: null, averageRating: null, ratingCount: 0 } });
    return;
  }
  const aggregate = await db.rating.aggregate({
    where: { storeId: store.id },
    _avg: { rating: true },
    _count: true,
  });
  res.json({
    data: {
      store,
      averageRating: aggregate._avg.rating,
      ratingCount: aggregate._count,
    },
  });
});
owner.get('/ratings', async (req, res) => {
  const q = ownerList.parse(req.query);
  const where: Prisma.RatingWhereInput = {
    store: { ownerId: req.user!.id },
    ...(q.name
      ? { user: { name: { contains: q.name, mode: 'insensitive' } } }
      : {}),
  };
  const order: Prisma.RatingOrderByWithRelationInput =
    q.sort === 'name'
      ? { user: { name: q.direction } }
      : { [q.sort]: q.direction };
  const [rows, total] = await db.$transaction(
    [
      db.rating.findMany({
        where,
        select: {
          id: true,
          rating: true,
          createdAt: true,
          updatedAt: true,
          user: { select: { name: true } },
        },
        orderBy: [order, { id: 'asc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      db.rating.count({ where }),
    ],
    { isolationLevel: 'RepeatableRead' },
  );
  res.json({ data: rows, meta: { total, page: q.page, pageSize: q.pageSize } });
});
