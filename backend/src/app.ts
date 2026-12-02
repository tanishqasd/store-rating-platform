import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { config } from './config.js';
import { db } from './db.js';
import { checkOrigin } from './middleware/auth.js';
import { errorHandler } from './errors.js';
import { auth } from './routes/auth.js';
import { admin } from './routes/admin.js';
import { stores } from './routes/stores.js';
import { owner } from './routes/owner.js';

export const app = express();
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: config.NODE_ENV === 'production' ? [] : null,
      },
    },
  }),
);
app.use(cors({ origin: config.APP_ORIGIN, credentials: true }));
app.use(express.json({ limit: '16kb' }), cookieParser());
app.use(
  '/api',
  (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  },
  checkOrigin,
);
app.get('/api/health', async (_req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ data: { status: 'ok' } });
  } catch {
    res.status(503).json({ error: { message: 'Database unavailable.' } });
  }
});
app.use('/api/auth', auth);
app.use('/api/admin', admin);
app.use('/api/stores', stores);
app.use('/api/owner', owner);
app.use('/api', (_req, res) =>
  res.status(404).json({ error: { message: 'Endpoint not found.' } }),
);
const sourceDir = path.dirname(fileURLToPath(import.meta.url));
const webPath =
  [
    path.resolve(sourceDir, '../../frontend/dist'),
    path.resolve(sourceDir, '../../../../frontend/dist'),
  ].find((p) => existsSync(p)) ?? '';
if (webPath) {
  app.use(express.static(webPath));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(webPath, 'index.html')));
}
app.use(errorHandler);
