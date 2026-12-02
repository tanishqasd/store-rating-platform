import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { db, publicUser } from '../db.js';
import { config } from '../config.js';
import { HttpError } from '../errors.js';
import { authenticated, cookieOptions } from '../middleware/auth.js';
import {
  registration,
  login,
  passwordChange,
} from '../../../shared/validation.js';

export const auth = Router();
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: { message: 'Too many attempts. Try again in 15 minutes.' },
  },
});
const dummyHash = await bcrypt.hash('UnusedPassword!', 12);
auth.post('/register', limiter, async (req, res) => {
  const { password, ...data } = registration.parse(req.body);
  const user = await db.user.create({
    data: {
      ...data,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'USER',
    },
    select: publicUser,
  });
  res.status(201).json({ data: user });
});
auth.post('/login', limiter, async (req, res) => {
  const input = login.parse(req.body);
  const user = await db.user.findUnique({ where: { email: input.email } });
  const valid = await bcrypt.compare(
    input.password,
    user?.passwordHash ?? dummyHash,
  );
  if (!user || !valid)
    throw new HttpError(401, 'Email or password is incorrect.');
  const sessionId = randomUUID();
  await db.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await tx.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      },
    });
  });
  const token = jwt.sign({ version: user.sessionVersion }, config.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '2h',
    subject: user.id,
    jwtid: sessionId,
    issuer: 'storerate',
    audience: 'storerate-web',
  });
  res.cookie('session', token, {
    ...cookieOptions,
    maxAge: 2 * 60 * 60 * 1000,
  });
  res.json({
    data: await db.user.findUnique({
      where: { id: user.id },
      select: publicUser,
    }),
  });
});
auth.get('/me', authenticated, (req, res) => res.json({ data: req.user }));
auth.post('/logout', authenticated, async (req, res) => {
  await db.session.deleteMany({ where: { id: req.sessionId } });
  res
    .clearCookie('session', cookieOptions)
    .json({ data: { message: 'Logged out.' } });
});
auth.patch('/password', authenticated, async (req, res) => {
  const input = passwordChange.parse(req.body);
  const user = await db.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash)))
    throw new HttpError(400, 'Current password is incorrect.');
  const hash = await bcrypt.hash(input.newPassword, 12);
  await db.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: user.id, passwordHash: user.passwordHash },
      data: { passwordHash: hash, sessionVersion: { increment: 1 } },
    });
    if (!updated.count)
      throw new HttpError(
        409,
        'Password changed in another session. Please log in again.',
      );
    await tx.session.deleteMany({ where: { userId: user.id } });
  });
  res
    .clearCookie('session', cookieOptions)
    .json({ data: { message: 'Password changed. Please log in again.' } });
});
