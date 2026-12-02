import { app } from './app.js';
import { config } from './config.js';
import { db } from './db.js';
await db.$connect();
const encoding = await db.$queryRaw<
  { server_encoding: string }[]
>`SHOW server_encoding`;
if (encoding[0]?.server_encoding !== 'UTF8') {
  await db.$disconnect();
  throw new Error(
    'StoreRate requires a UTF8 PostgreSQL database. See the README database setup.',
  );
}
const server = app.listen(config.PORT, '127.0.0.1', () =>
  console.log(`StoreRate API: http://127.0.0.1:${config.PORT}`),
);
const close = () => {
  server.close(() => {
    void db.$disconnect().then(() => process.exit(0));
  });
};
process.on('SIGTERM', close);
process.on('SIGINT', close);
