import type { RequestHandler } from 'express';
import type { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { db, publicUser } from '../db.js';
import { config } from '../config.js';
import { HttpError } from '../errors.js';

declare global {
  // Express extends Request through its documented declaration-merging namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: {
        id: string;
        name: string;
        email: string;
        address: string;
        role: Role;
        createdAt: Date;
      };
      sessionId?: string;
    }
  }
}
export const cookieOptions = {
  httpOnly: true,
  secure: config.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};
export const authenticated: RequestHandler = async (req, _res, next) => {
  let claims: jwt.JwtPayload;
  try {
    const token = req.cookies?.session;
    if (typeof token !== 'string') throw new Error();
    const verified = jwt.verify(token, config.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'storerate',
      audience: 'storerate-web',
    });
    if (
      typeof verified === 'string' ||
      typeof verified.sub !== 'string' ||
      typeof verified.jti !== 'string' ||
      typeof verified.version !== 'number'
    )
      throw new Error();
    claims = verified;
  } catch {
    throw new HttpError(401, 'Please log in to continue.');
  }
  const session = await db.session.findUnique({
    where: { id: claims.jti },
    include: { user: { select: { ...publicUser, sessionVersion: true } } },
  });
  if (
    !session ||
    session.userId !== claims.sub ||
    session.expiresAt <= new Date() ||
    session.user.sessionVersion !== claims.version
  )
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  const { sessionVersion: _version, ...user } = session.user;
  req.user = user;
  req.sessionId = session.id;
  next();
};
export const allow =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role))
      throw new HttpError(
        403,
        'You do not have permission to access this resource.',
      );
    next();
  };
// JSON-only mutations plus an exact Origin check protect cookie-authenticated requests.
export const checkOrigin: RequestHandler = (req, _res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    if (req.get('origin') !== config.APP_ORIGIN)
      throw new HttpError(403, 'Request origin is not allowed.');
    if (req.method !== 'DELETE' && !req.is('application/json'))
      throw new HttpError(415, 'Send a JSON request.');
  }
  next();
};
