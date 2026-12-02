import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
dotenv.config({ path: 'backend/.env' });
if (process.env.NODE_ENV === 'production')
  throw new Error('This helper is only for local development.');
if (!process.env.DATABASE_URL) throw new Error('Configure backend/.env first.');
const url = new URL(process.env.DATABASE_URL);
if (
  !['localhost', '127.0.0.1'].includes(url.hostname) ||
  url.pathname !== '/storerate'
)
  throw new Error(
    'Local helper requires a loopback DATABASE_URL for storerate.',
  );
const modulePath = path.resolve(
  'work/postgres/node_modules/embedded-postgres/dist/index.js',
);
if (!fs.existsSync(modulePath))
  throw new Error(
    'First run: npm install --prefix work/postgres embedded-postgres@17.6.0-beta.15',
  );
const { default: EmbeddedPostgres } = await import(
  pathToFileURL(modulePath).href
);
const databaseDir = path.resolve('work/postgres-data');
const port = Number(url.port || 5432);
const pg = new EmbeddedPostgres({
  databaseDir,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  port,
  persistent: true,
  authMethod: 'scram-sha-256',
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-h', '127.0.0.1'],
  onLog: () => {},
  onError: console.error,
});
if (!fs.existsSync(path.join(databaseDir, 'PG_VERSION'))) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
for (const name of ['storerate', 'storerate_test', 'storerate_e2e_test']) {
  const exists = await client.query(
    'SELECT 1 FROM pg_database WHERE datname=$1',
    [name],
  );
  if (!exists.rowCount) await client.query(`CREATE DATABASE "${name}"`);
}
await client.end();
console.log(
  `Local PostgreSQL is ready on 127.0.0.1:${port}. Keep this terminal open.`,
);
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await pg.stop();
  process.exit(0);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
setInterval(() => {}, 60000);
