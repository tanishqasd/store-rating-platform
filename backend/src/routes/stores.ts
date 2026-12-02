import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { authenticated, allow } from '../middleware/auth.js';
import { storeList, rating, id } from '../../../shared/validation.js';
import { listStores } from '../services/stores.js';

export const stores = Router();
stores.use(authenticated, allow('USER'));
stores.get('/', async (req, res) => {
  const q = storeList.parse(req.query);
  if (q.email || q.sort === 'email')
    throw new HttpError(422, 'Search stores by name or address.');
  res.json(await listStores(q, req.user!.id));
});
stores.get('/:id', async (req, res) => {
  const storeId = id.parse(req.params.id);
  const result = await listStores(storeList.parse({}), req.user!.id, storeId);
  if (!result.data.length) throw new HttpError(404, 'Store not found.');
  res.json({ data: result.data[0] });
});
stores.put('/:id/rating', async (req, res) => {
  const storeId = id.parse(req.params.id),
    input = rating.parse(req.body);
  if (
    !(await db.store.findUnique({
      where: { id: storeId },
      select: { id: true },
    }))
  )
    throw new HttpError(404, 'Store not found.');
  // Native ON CONFLICT makes simultaneous first submissions safe.
  await db.$executeRaw`INSERT INTO "Rating" (id,"userId","storeId",rating,"createdAt","updatedAt")
    VALUES (${randomUUID()}::uuid,${req.user!.id}::uuid,${storeId}::uuid,${input.rating},NOW(),NOW())
    ON CONFLICT ("userId","storeId") DO UPDATE SET rating=EXCLUDED.rating,"updatedAt"=NOW()`;
  const result = await listStores(storeList.parse({}), req.user!.id, storeId);
  res.json({ data: result.data[0] });
});
