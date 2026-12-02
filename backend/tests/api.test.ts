import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { app } from '../src/app.js';
import { db } from '../src/db.js';
import { config } from '../src/config.js';
const origin = config.APP_ORIGIN,
  password = 'Password!';
const admin = request.agent(app),
  user = request.agent(app),
  owner = request.agent(app),
  other = request.agent(app);
let userId: string,
  ownerId: string,
  storeId: string,
  otherStoreId: string,
  unratedId: string;
const body = (email: string) => ({
  name: 'Test Customer Full Name',
  email,
  address: 'Pune, Maharashtra',
  password,
});
const post = (agent: typeof admin, path: string, data: unknown) =>
  agent
    .post('/api' + path)
    .set('Origin', origin)
    .send(data);
const put = (agent: typeof admin, path: string, data: unknown) =>
  agent
    .put('/api' + path)
    .set('Origin', origin)
    .send(data);
beforeAll(async () => {
  const testUrl = new URL(config.DATABASE_URL);
  if (
    config.NODE_ENV !== 'test' ||
    testUrl.pathname !== '/storerate_test' ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(testUrl.hostname)
  )
    throw new Error('Unsafe test database');
  await db.rating.deleteMany();
  await db.store.deleteMany();
  await db.session.deleteMany();
  await db.user.deleteMany();
  const hash = await bcrypt.hash(password, 4);
  for (const [email, role] of [
    ['admin@test.local', 'ADMIN'],
    ['user@test.local', 'USER'],
    ['owner@test.local', 'STORE_OWNER'],
    ['other@test.local', 'USER'],
  ] as const) {
    const u = await db.user.create({
      data: {
        name:
          email === 'other@test.local'
            ? 'Zeta Customer Full Name'
            : 'Test Account Long Enough',
        email,
        address: 'Pune, Maharashtra',
        role,
        passwordHash: hash,
      },
    });
    if (role === 'USER' && email.startsWith('user')) userId = u.id;
    if (role === 'STORE_OWNER') ownerId = u.id;
  }
  for (const [agent, email] of [
    [admin, 'admin@test.local'],
    [user, 'user@test.local'],
    [owner, 'owner@test.local'],
    [other, 'other@test.local'],
  ] as const)
    expect((await post(agent, '/auth/login', { email, password })).status).toBe(
      200,
    );
  storeId = (
    await db.store.create({
      data: {
        name: 'Alpha Test Store Market',
        email: 'alpha@test.local',
        address: 'North Pune',
        ownerId,
      },
    })
  ).id;
  otherStoreId = (
    await db.store.create({
      data: {
        name: 'Beta Test Store Market',
        email: 'beta@test.local',
        address: 'South Mumbai',
      },
    })
  ).id;
  unratedId = (
    await db.store.create({
      data: {
        name: 'Gamma Unrated Test Store',
        email: 'gamma@test.local',
        address: 'North Pune',
      },
    })
  ).id;
});
afterAll(() => db.$disconnect());
describe.sequential('authentication and validation over HTTP', () => {
  it.each([20, 60])(
    'stores a valid %i-character Unicode name without a database length mismatch',
    async (n) => {
      const r = await post(request.agent(app), '/auth/register', {
        ...body(`unicode-${n}@test.local`),
        name: '😀'.repeat(n),
      });
      expect(r.status).toBe(201);
      expect(r.body.data.name).toBe('😀'.repeat(n));
    },
  );
  it('registers a normal user and rejects duplicate normalized email', async () => {
    const r = await post(
      request.agent(app),
      '/auth/register',
      body(' NEW@TEST.LOCAL '),
    );
    expect(r.status).toBe(201);
    expect(r.body.data.role).toBe('USER');
    expect(r.body.data.email).toBe('new@test.local');
    expect(r.body.data).not.toHaveProperty('passwordHash');
    expect(
      (await post(user, '/auth/register', body('new@test.local'))).status,
    ).toBe(409);
  });
  it.each(['ADMIN', 'STORE_OWNER'])(
    'rejects public role injection %s',
    async (role) =>
      expect(
        (
          await post(user, '/auth/register', {
            ...body('escalate@test.local'),
            role,
          })
        ).status,
      ).toBe(422),
  );
  it.each([
    [19, 422],
    [20, 201],
    [60, 201],
    [61, 422],
  ])('name boundary %i', async (n, status) =>
    expect(
      (
        await post(user, '/auth/register', {
          ...body(`name${n}@test.local`),
          name: 'N'.repeat(n),
        })
      ).status,
    ).toBe(status),
  );
  it.each([
    [400, 201],
    [401, 422],
  ])('address boundary %i', async (n, status) =>
    expect(
      (
        await post(user, '/auth/register', {
          ...body(`address${n}@test.local`),
          address: 'A'.repeat(n),
        })
      ).status,
    ).toBe(status),
  );
  it.each([
    [7, 422],
    [8, 201],
    [16, 201],
    [17, 422],
  ])('password boundary %i', async (n, status) =>
    expect(
      (
        await post(user, '/auth/register', {
          ...body(`pass${n}@test.local`),
          password: 'A!' + 'A'.repeat(n - 2),
        })
      ).status,
    ).toBe(status),
  );
  it.each([
    { email: 'invalid' },
    { name: '   ' },
    { address: '   ' },
    { password: 'abcdefgh!' },
    { password: 'Abcdefgh' },
    { email: '' },
    { password: '' },
  ])('rejects invalid registration %j', async (invalid) =>
    expect(
      (
        await post(user, '/auth/register', {
          ...body('invalid@test.local'),
          ...invalid,
        })
      ).status,
    ).toBe(422),
  );
  it('rejects incorrect login and missing authentication safely', async () => {
    const r = await post(user, '/auth/login', {
      email: 'user@test.local',
      password: 'wrong',
    });
    expect(r.status).toBe(401);
    expect(r.body.error.message).toBe('Email or password is incorrect.');
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
  });
  it('expires JWTs and rejects forged tokens', async () => {
    const token = jwt.sign({ version: 0 }, config.JWT_SECRET, {
      expiresIn: -1,
      subject: userId,
      jwtid: randomUUID(),
      issuer: 'storerate',
      audience: 'storerate-web',
    });
    expect(
      (await request(app).get('/api/auth/me').set('Cookie', `session=${token}`))
        .status,
    ).toBe(401);
    expect(
      (await request(app).get('/api/auth/me').set('Cookie', 'session=forged'))
        .status,
    ).toBe(401);
  });
  it('uses HttpOnly SameSite cookies and rejects CSRF', async () => {
    const r = await post(request.agent(app), '/auth/login', {
      email: 'user@test.local',
      password,
    });
    const cookie = String(r.headers['set-cookie']);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).not.toContain('Secure');
    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .send({ email: 'user@test.local', password })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .set('Origin', 'https://evil.example')
          .send({ email: 'user@test.local', password })
      ).status,
    ).toBe(403);
  });
});
describe.sequential('administrator management', () => {
  it.each(['USER', 'ADMIN', 'STORE_OWNER'])(
    'creates %s accounts',
    async (role) => {
      const r = await post(admin, '/admin/users', {
        ...body(`created-${role}@test.local`),
        role,
      });
      expect(r.status).toBe(201);
      expect(r.body.data.role).toBe(role);
      expect(r.body.data).not.toHaveProperty('passwordHash');
    },
  );
  it.each([
    [19, 422],
    [20, 201],
    [60, 201],
    [61, 422],
  ])('enforces store name boundary %i', async (n, status) =>
    expect(
      (
        await post(admin, '/admin/stores', {
          name: 'S'.repeat(n),
          email: `store-length-${n}@test.local`,
          address: 'Pune',
        })
      ).status,
    ).toBe(status),
  );
  it.each([
    [400, 201],
    [401, 422],
  ])('enforces store address boundary %i', async (n, status) =>
    expect(
      (
        await post(admin, '/admin/stores', {
          name: 'Store Address Boundary Test',
          email: `store-address-${n}@test.local`,
          address: 'A'.repeat(n),
        })
      ).status,
    ).toBe(status),
  );
  it('rejects duplicate email', async () =>
    expect(
      (
        await post(admin, '/admin/users', {
          ...body('user@test.local'),
          role: 'USER',
        })
      ).status,
    ).toBe(409));
  it('creates a store and owner atomically', async () => {
    const r = await post(admin, '/admin/stores', {
      name: 'Provisioned Store Market',
      email: 'provisioned@test.local',
      address: 'Pune',
      owner: body('provisioned-owner@test.local'),
    });
    expect(r.status).toBe(201);
    expect(
      await db.user.findUnique({ where: { id: r.body.data.ownerId } }),
    ).toMatchObject({ role: 'STORE_OWNER' });
  });
  it('assigns an existing unassigned owner', async () => {
    const newOwner = await db.user.findUniqueOrThrow({
      where: { email: 'created-STORE_OWNER@test.local'.toLowerCase() },
    });
    expect(
      (
        await post(admin, '/admin/stores', {
          name: 'Existing Owner Test Store',
          email: 'existing@test.local',
          address: 'Pune',
          ownerId: newOwner.id,
        })
      ).status,
    ).toBe(201);
  });
  it('rejects wrong roles, missing owners and already assigned owners', async () => {
    for (const [id, status] of [
      [userId, 422],
      [randomUUID(), 422],
      [ownerId, 409],
    ] as const)
      expect(
        (
          await post(admin, '/admin/stores', {
            name: 'Invalid Owner Test Store',
            email: 'invalid-store@test.local',
            address: 'Pune',
            ownerId: id,
          })
        ).status,
      ).toBe(status);
  });
  it('rolls back duplicate-owner provisioning', async () => {
    const count = await db.store.count();
    expect(
      (
        await post(admin, '/admin/stores', {
          name: 'Rolled Back Store Market',
          email: 'rollback@test.local',
          address: 'Pune',
          owner: body('user@test.local'),
        })
      ).status,
    ).toBe(409);
    expect(await db.store.count()).toBe(count);
  });
  it('returns actual dashboard counts and safe user details', async () => {
    const r = await admin.get('/api/admin/dashboard');
    expect(r.body.data).toEqual({
      users: await db.user.count(),
      stores: await db.store.count(),
      ratings: await db.rating.count(),
    });
    const d = await admin.get('/api/admin/users/' + ownerId);
    expect(d.body.data.store.id).toBe(storeId);
    expect(d.body.data.store.averageRating).toBeNull();
    expect(d.body.data).not.toHaveProperty('passwordHash');
    expect((await admin.get('/api/admin/users/' + randomUUID())).status).toBe(
      404,
    );
  });
  it('combines case-insensitive filters and exact role', async () => {
    const r = await admin.get(
      '/api/admin/users?name=ACCOUNT&email=USER%40&address=PUNE&role=USER',
    );
    expect(r.body.meta.total).toBe(1);
    expect(r.body.data[0].id).toBe(userId);
  });
  it.each(['name', 'email', 'address', 'role'])(
    'sorts users by %s both ways and paginates accurately',
    async (sort) => {
      for (const direction of ['asc', 'desc']) {
        const r = await admin.get(
          `/api/admin/users?sort=${sort}&direction=${direction}&pageSize=50`,
        );
        expect(r.status).toBe(200);
        const values = r.body.data.map((u: Record<string, string>) => u[sort]);
        expect(values).toEqual(
          [...values]
            .sort((a, b) =>
              sort === 'role'
                ? ['ADMIN', 'USER', 'STORE_OWNER'].indexOf(a) -
                  ['ADMIN', 'USER', 'STORE_OWNER'].indexOf(b)
                : a < b
                  ? -1
                  : a > b
                    ? 1
                    : 0,
            )
            .map((_: string, i: number, a: string[]) =>
              direction === 'asc' ? a[i] : a[a.length - i - 1],
            ),
        );
      }
      const r = await admin.get('/api/admin/users?page=2&pageSize=2');
      expect(r.body.data).toHaveLength(2);
      expect(r.body.meta.total).toBe(await db.user.count());
    },
  );
  it.each([user, owner])(
    'blocks administrator access for other roles',
    async (agent) => {
      expect((await agent.get('/api/admin/users')).status).toBe(403);
      expect(
        (
          await post(agent, '/admin/users', {
            ...body('blocked@test.local'),
            role: 'ADMIN',
          })
        ).status,
      ).toBe(403);
      expect((await post(agent, '/admin/stores', {})).status).toBe(403);
    },
  );
});
describe.sequential('ratings, concurrency and owner isolation', () => {
  it('lists and searches stores with correct unrated state', async () => {
    const r = await user.get('/api/stores?name=ALPHA&address=PUNE');
    expect(r.body.meta.total).toBe(1);
    expect(r.body.data[0]).toMatchObject({
      id: storeId,
      myRating: null,
      averageRating: null,
      ratingCount: 0,
    });
    expect((await user.get('/api/stores?name=missing')).body.meta.total).toBe(
      0,
    );
  });
  it.each([0, 6, 1.2, '3', true, null, {}, []])(
    'rejects invalid rating %j',
    async (value) =>
      expect(
        (await put(user, `/stores/${storeId}/rating`, { rating: value }))
          .status,
      ).toBe(422),
  );
  it('rejects missing rating, malformed ID, missing store and body ID injection', async () => {
    expect((await put(user, `/stores/${storeId}/rating`, {})).status).toBe(422);
    expect(
      (await put(user, '/stores/invalid/rating', { rating: 3 })).status,
    ).toBe(422);
    expect(
      (await put(user, `/stores/${randomUUID()}/rating`, { rating: 3 })).status,
    ).toBe(404);
    expect(
      (
        await put(user, `/stores/${storeId}/rating`, {
          rating: 3,
          userId: ownerId,
        })
      ).status,
    ).toBe(422);
  });
  it('creates and modifies exactly one rating', async () => {
    expect(
      (await put(user, `/stores/${storeId}/rating`, { rating: 1 })).body.data
        .averageRating,
    ).toBe(1);
    expect(
      (await put(user, `/stores/${storeId}/rating`, { rating: 5 })).body.data
        .myRating,
    ).toBe(5);
    expect(await db.rating.count({ where: { userId, storeId } })).toBe(1);
  });
  it('does not overwrite another user and aggregates correctly', async () => {
    await put(other, `/stores/${storeId}/rating`, { rating: 3 });
    const r = await user.get('/api/stores/' + storeId);
    expect(r.body.data).toMatchObject({
      averageRating: 4,
      myRating: 5,
      ratingCount: 2,
    });
    expect((await owner.get('/api/owner/dashboard')).body.data).toMatchObject({
      averageRating: 4,
      ratingCount: 2,
    });
    expect(
      (await admin.get('/api/admin/users/' + ownerId)).body.data.store
        .averageRating,
    ).toBe(4);
  });
  it('handles concurrent upserts without duplicate rows', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        put(user, `/stores/${otherStoreId}/rating`, { rating: (i % 5) + 1 }),
      ),
    );
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(
      await db.rating.count({ where: { userId, storeId: otherStoreId } }),
    ).toBe(1);
  });
  it('sorts calculated averages across all pages, leaves unrated last', async () => {
    await put(user, `/stores/${otherStoreId}/rating`, { rating: 1 });
    const high = await user.get(
      '/api/stores?sort=averageRating&direction=desc&pageSize=1',
    );
    expect(high.body.data[0].id).toBe(storeId);
    const low = await user.get(
      '/api/stores?sort=averageRating&direction=asc&pageSize=1',
    );
    expect(low.body.data[0].id).toBe(otherStoreId);
  });
  it.each(['name', 'email', 'address', 'averageRating'])(
    'supports store sort %s in both directions',
    async (sort) => {
      for (const direction of ['asc', 'desc']) {
        const r = await admin.get(
          `/api/admin/stores?sort=${sort}&direction=${direction}&pageSize=50`,
        );
        expect(r.status).toBe(200);
        const values = r.body.data
          .map((item: Record<string, unknown>) => item[sort])
          .filter((v: unknown) => v !== null);
        const expected = [...values].sort((a, b) =>
          a < b ? -1 : a > b ? 1 : 0,
        );
        if (direction === 'desc') expected.reverse();
        expect(values).toEqual(expected);
        if (sort === 'averageRating') {
          const firstNull = r.body.data.findIndex(
            (item: Record<string, unknown>) => item[sort] === null,
          );
          if (firstNull >= 0)
            expect(
              r.body.data
                .slice(firstNull)
                .every((item: Record<string, unknown>) => item[sort] === null),
            ).toBe(true);
        }
      }
    },
  );
  it('scopes owner ratings and exposes only rater names', async () => {
    const r = await owner.get('/api/owner/ratings');
    expect(r.body.meta.total).toBe(2);
    expect(Object.keys(r.body.data[0].user)).toEqual(['name']);
    expect(
      r.body.data.map((item: { user: { name: string } }) => item.user.name),
    ).toContain('Zeta Customer Full Name');
    expect(JSON.stringify(r.body)).not.toContain('passwordHash');
    expect(JSON.stringify(r.body)).not.toContain('email');
    expect(
      (await owner.get('/api/owner/ratings?storeId=' + otherStoreId)).status,
    ).toBe(422);
    expect((await owner.get('/api/stores/' + otherStoreId)).status).toBe(403);
  });
  it.each(['name', 'rating', 'updatedAt'])(
    'sorts owner ratings by %s',
    async (sort) => {
      for (const direction of ['asc', 'desc']) {
        const r = await owner.get(
          `/api/owner/ratings?sort=${sort}&direction=${direction}&pageSize=1`,
        );
        expect(r.status).toBe(200);
        expect(r.body.meta.total).toBe(2);
        expect(r.body.data).toHaveLength(1);
        const all = await owner.get(
          `/api/owner/ratings?sort=${sort}&direction=${direction}&pageSize=50`,
        );
        const values = all.body.data.map(
          (item: {
            user: { name: string };
            rating: number;
            updatedAt: string;
          }) =>
            sort === 'name'
              ? item.user.name
              : sort === 'rating'
                ? item.rating
                : item.updatedAt,
        );
        const expected = [...values].sort((a, b) =>
          a < b ? -1 : a > b ? 1 : 0,
        );
        if (direction === 'desc') expected.reverse();
        expect(values).toEqual(expected);
      }
    },
  );
  it('prevents owner/admin rating manipulation and wrong role dashboards', async () => {
    for (const agent of [owner, admin])
      expect(
        (await put(agent, `/stores/${storeId}/rating`, { rating: 2 })).status,
      ).toBe(403);
    expect((await user.get('/api/owner/dashboard')).status).toBe(403);
  });
  it('handles an unrated owner store and an unassigned owner', async () => {
    const account = await db.user.create({
      data: {
        name: 'Unrated Store Owner Account',
        email: 'unrated-owner@test.local',
        address: 'Pune',
        passwordHash: await bcrypt.hash(password, 4),
        role: 'STORE_OWNER',
      },
    });
    const a = request.agent(app);
    await post(a, '/auth/login', { email: account.email, password });
    expect((await a.get('/api/owner/dashboard')).body.data.store).toBeNull();
    await db.store.update({
      where: { id: unratedId },
      data: { ownerId: account.id },
    });
    expect((await a.get('/api/owner/dashboard')).body.data).toMatchObject({
      averageRating: null,
      ratingCount: 0,
    });
    expect((await a.get('/api/owner/ratings')).body.meta.total).toBe(0);
  });
  it('persists ratings after logout/login and revokes copied cookies', async () => {
    const a = request.agent(app);
    const logged = await post(a, '/auth/login', {
      email: 'user@test.local',
      password,
    });
    const cookie = String(logged.headers['set-cookie'][0]).split(';')[0];
    expect((await post(a, '/auth/logout', {})).status).toBe(200);
    expect((await a.get('/api/auth/me')).status).toBe(401);
    expect(
      (await request(app).get('/api/auth/me').set('Cookie', cookie)).status,
    ).toBe(401);
    await post(a, '/auth/login', { email: 'user@test.local', password });
    expect((await a.get('/api/stores/' + storeId)).body.data.myRating).toBe(5);
  });
});
describe.sequential('database constraints and hostile requests', () => {
  it('rejects invalid ratings and duplicate pairs at database level', async () => {
    await expect(
      db.$executeRaw`INSERT INTO "Rating" (id,"userId","storeId",rating,"updatedAt") VALUES (${randomUUID()}::uuid,${userId}::uuid,${unratedId}::uuid,6,NOW())`,
    ).rejects.toThrow();
    await expect(
      db.rating.create({ data: { userId, storeId, rating: 3 } }),
    ).rejects.toThrow();
  });
  it('enforces foreign keys, owner role and rating role', async () => {
    await expect(
      db.store.update({ where: { id: unratedId }, data: { ownerId: userId } }),
    ).rejects.toThrow();
    await expect(
      db.rating.create({
        data: { userId: ownerId, storeId: unratedId, rating: 3 },
      }),
    ).rejects.toThrow();
    await expect(
      db.rating.create({ data: { userId, storeId: randomUUID(), rating: 3 } }),
    ).rejects.toThrow();
  });
  it.each([
    '/api/admin/users?sort=passwordHash',
    '/api/stores?sort=name;DROP%20TABLE',
    '/api/stores?page=-1',
    '/api/stores?pageSize=1000',
    '/api/stores?name[a]=b',
  ])('rejects malformed query %s', async (path) => {
    const r = await (path.includes('admin') ? admin : user).get(path);
    expect(r.status).toBe(422);
    expect(r.body.error).not.toHaveProperty('stack');
  });
  it('treats SQL injection and wildcard input as literal search text', async () => {
    expect(
      (await user.get('/api/stores').query({ name: "' OR 1=1 --" })).body.meta
        .total,
    ).toBe(0);
    expect(
      (await user.get('/api/stores').query({ name: '%' })).body.meta.total,
    ).toBe(0);
    expect(await db.user.count()).toBeGreaterThan(0);
  });
  it('handles malformed JSON without revealing internals', async () => {
    const r = await request(app)
      .post('/api/auth/login')
      .set('Origin', origin)
      .set('Content-Type', 'application/json')
      .send('{broken');
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).not.toContain('stack');
  });
  it('combines owner filters case-insensitively', async () => {
    const r = await owner.get('/api/owner/ratings?name=zEtA');
    expect(r.body.meta.total).toBe(1);
    expect(r.body.data[0].user.name).toBe('Zeta Customer Full Name');
  });
  it('protects roles of associated users in the database', async () => {
    await expect(
      db.user.update({ where: { id: ownerId }, data: { role: 'USER' } }),
    ).rejects.toThrow();
    await expect(
      db.user.update({ where: { id: userId }, data: { role: 'ADMIN' } }),
    ).rejects.toThrow();
  });
  it('reports health and missing routes', async () => {
    expect((await request(app).get('/api/health')).status).toBe(200);
    expect((await request(app).get('/api/unknown')).status).toBe(404);
  });
  it('verifies password changes, rejects old password, revokes all sessions', async () => {
    const a = request.agent(app),
      b = request.agent(app);
    for (const agent of [a, b])
      await post(agent, '/auth/login', { email: 'other@test.local', password });
    expect(
      (
        await a
          .patch('/api/auth/password')
          .set('Origin', origin)
          .send({ currentPassword: 'wrong', newPassword: 'NewPassword!' })
      ).status,
    ).toBe(400);
    expect(
      (
        await a
          .patch('/api/auth/password')
          .set('Origin', origin)
          .send({ currentPassword: password, newPassword: 'NewPassword!' })
      ).status,
    ).toBe(200);
    expect((await a.get('/api/auth/me')).status).toBe(401);
    expect((await b.get('/api/auth/me')).status).toBe(401);
    expect(
      (await post(a, '/auth/login', { email: 'other@test.local', password }))
        .status,
    ).toBe(401);
    expect(
      (
        await post(a, '/auth/login', {
          email: 'other@test.local',
          password: 'NewPassword!',
        })
      ).status,
    ).toBe(200);
  });
});
