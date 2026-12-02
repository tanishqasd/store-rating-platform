import 'dotenv/config';
import dotenv from 'dotenv';
import { spawnSync } from 'node:child_process';
dotenv.config({ path: 'backend/.env' });
const test = process.env.TEST_DATABASE_URL,
  dev = process.env.DATABASE_URL;
if (!test) throw new Error('Set TEST_DATABASE_URL in backend/.env.');
const url = new URL(test);
if (
  !/^postgres(?:ql)?:$/.test(url.protocol) ||
  !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
  url.pathname !== '/storerate_test' ||
  !dev ||
  new URL(dev).pathname === url.pathname
)
  throw new Error(
    'Refusing tests: use the distinct local PostgreSQL database storerate_test.',
  );
const env = { ...process.env, NODE_ENV: 'test', DATABASE_URL: test };
for (const args of [
  [
    'node_modules/prisma/build/index.js',
    'migrate',
    'deploy',
    '--schema',
    'backend/prisma/schema.prisma',
  ],
  [
    'node_modules/vitest/vitest.mjs',
    'run',
    '--config',
    'backend/vitest.config.ts',
  ],
]) {
  const result = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
