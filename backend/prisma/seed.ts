import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { registration, createStore } from '../../shared/validation.js';
const db = new PrismaClient();
if (
  process.env.NODE_ENV === 'production' ||
  process.env.ALLOW_DEMO_SEED !== 'true'
)
  throw new Error(
    'Demo seed is local only. Set ALLOW_DEMO_SEED=true explicitly.',
  );
const password = 'StoreRate!2026';
const hash = await bcrypt.hash(password, 12);
try {
  await db.$transaction(
    async (tx) => {
      const people = [
        {
          email: 'admin@storerate.local',
          name: 'StoreRate System Administrator',
          role: 'ADMIN' as const,
        },
        {
          email: 'user@storerate.local',
          name: 'Ananya Sharma Customer',
          role: 'USER' as const,
        },
        ...Array.from({ length: 17 }, (_, i) => ({
          email: `customer${i + 1}@storerate.local`,
          name: `StoreRate Customer ${String(i + 1).padStart(2, '0')}`,
          role: 'USER' as const,
        })),
        ...Array.from({ length: 12 }, (_, i) => ({
          email:
            i === 0 ? 'owner@storerate.local' : `owner${i + 1}@storerate.local`,
          name: `StoreRate Store Owner ${String(i + 1).padStart(2, '0')}`,
          role: 'STORE_OWNER' as const,
        })),
      ];
      const users = [];
      for (const p of people) {
        const data = registration.parse({
          name: p.name,
          email: p.email,
          address: '24 Market Road, Pune, Maharashtra',
          password,
        });
        users.push(
          await tx.user.upsert({
            where: { email: p.email },
            create: {
              name: data.name,
              email: data.email,
              address: data.address,
              passwordHash: hash,
              role: p.role,
            },
            update: {},
          }),
        );
      }
      const names = [
        'The Cornerstone Bookshop',
        'Green Basket Organic Market',
        'Morning Ritual Coffee House',
        'Everyday Essentials Market',
        'The Paper Trail Stationery',
        'Maple Street Home Supplies',
        'Urban Roots Garden Centre',
        'The Weekend Bicycle Store',
        'Cedar and Clay Pottery Shop',
        'Fresh Harvest Grocery Store',
        'The Little Reading Corner',
        'New Horizons General Store',
      ];
      for (let i = 0; i < names.length; i++) {
        const email = `store${i + 1}@storerate.local`,
          owner = users.filter((u) => u.role === 'STORE_OWNER')[i];
        const data = createStore.parse({
          name: names[i],
          email,
          address: `${12 + i * 7} ${i % 2 ? 'Market Road, Pune' : 'Park Avenue, Mumbai'}, Maharashtra`,
          ownerId: owner.id,
        });
        const existing = await tx.store.findFirst({ where: { email } });
        const store =
          existing ??
          (await tx.store.create({
            data: {
              name: data.name,
              email: data.email,
              address: data.address,
              ownerId: data.ownerId,
            },
          }));
        if (i < 10) {
          const customers = users.filter((u) => u.role === 'USER');
          for (let j = 0; j < Math.min(3 + i, customers.length); j++)
            await tx.rating.upsert({
              where: {
                userId_storeId: { userId: customers[j].id, storeId: store.id },
              },
              create: {
                userId: customers[j].id,
                storeId: store.id,
                rating: 1 + ((i + j + 3) % 5),
              },
              update: {},
            });
        }
      }
    },
    { timeout: 30000 },
  );
  console.log(
    'Demo seed ready: admin@storerate.local, user@storerate.local, owner@storerate.local / StoreRate!2026',
  );
} finally {
  await db.$disconnect();
}
