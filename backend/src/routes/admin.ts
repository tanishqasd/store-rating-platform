import { Router } from 'express';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { db, publicUser } from '../db.js';
import { HttpError } from '../errors.js';
import { authenticated, allow } from '../middleware/auth.js';
import {
  createUser,
  createStore,
  userList,
  storeList,
  id,
} from '../../../shared/validation.js';
import { listStores } from '../services/stores.js';

export const admin = Router();
admin.use(authenticated, allow('ADMIN'));
admin.get('/dashboard', async (_req, res) => {
  const [users, stores, ratings] = await db.$transaction(
    [db.user.count(), db.store.count(), db.rating.count()],
    { isolationLevel: 'RepeatableRead' },
  );
  res.json({ data: { users, stores, ratings } });
});
admin.get('/users', async (req, res) => {
  const q = userList.parse(req.query);
  const where: Prisma.UserWhereInput = {};
  for (const field of ['name', 'email', 'address'] as const)
    if (q[field]) where[field] = { contains: q[field], mode: 'insensitive' };
  if (q.role) where.role = q.role;
  const [data, total] = await db.$transaction(
    [
      db.user.findMany({
        where,
        select: publicUser,
        orderBy: [{ [q.sort]: q.direction }, { id: 'asc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      db.user.count({ where }),
    ],
    { isolationLevel: 'RepeatableRead' },
  );
  res.json({ data, meta: { total, page: q.page, pageSize: q.pageSize } });
});
admin.post('/users', async (req, res) => {
  const { password, ...data } = createUser.parse(req.body);
  const user = await db.user.create({
    data: { ...data, passwordHash: await bcrypt.hash(password, 12) },
    select: publicUser,
  });
  res.status(201).json({ data: user });
});
admin.get('/users/:id', async (req, res) => {
  const user = await db.user.findUnique({
    where: { id: id.parse(req.params.id) },
    select: { ...publicUser, store: { select: { id: true, name: true } } },
  });
  if (!user) throw new HttpError(404, 'User not found.');
  const aggregate = user.store
    ? await db.rating.aggregate({
        where: { storeId: user.store.id },
        _avg: { rating: true },
        _count: true,
      })
    : null;
  res.json({
    data: {
      ...user,
      store: user.store
        ? {
            ...user.store,
            averageRating: aggregate!._avg.rating,
            ratingCount: aggregate!._count,
          }
        : null,
    },
  });
});
admin.get('/stores', async (req, res) =>
  res.json(await listStores(storeList.parse(req.query))),
);
admin.post('/stores', async (req, res) => {
  const { owner, ownerId, ...data } = createStore.parse(req.body);
  const passwordHash = owner
    ? await bcrypt.hash(owner.password, 12)
    : undefined;
  const store = await db.$transaction(async (tx) => {
    let selectedOwner = ownerId;
    if (owner) {
      const { password: _password, ...ownerData } = owner;
      selectedOwner = (
        await tx.user.create({
          data: {
            ...ownerData,
            passwordHash: passwordHash!,
            role: 'STORE_OWNER',
          },
        })
      ).id;
    }
    if (selectedOwner) {
      const user = await tx.user.findUnique({
        where: { id: selectedOwner },
        include: { store: true },
      });
      if (!user || user.role !== 'STORE_OWNER')
        throw new HttpError(422, 'Select a valid store-owner account.');
      if (user.store)
        throw new HttpError(409, 'That owner is already assigned to a store.');
    }
    return tx.store.create({ data: { ...data, ownerId: selectedOwner } });
  });
  res.status(201).json({ data: store });
});
