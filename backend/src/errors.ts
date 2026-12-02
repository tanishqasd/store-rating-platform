import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  _next,
) => {
  if (error instanceof ZodError) {
    res.status(422).json({
      error: {
        message: 'Please check the highlighted fields.',
        fields: Object.fromEntries(
          error.issues.map((i) => [i.path.join('.'), i.message]),
        ),
      },
    });
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: { message: error.message } });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      res.status(409).json({
        error: { message: 'That email or store owner is already in use.' },
      });
      return;
    }
    if (error.code === 'P2025' || error.code === 'P2003') {
      res
        .status(404)
        .json({ error: { message: 'The related record was not found.' } });
      return;
    }
  }
  if (error instanceof SyntaxError) {
    res.status(400).json({ error: { message: 'Malformed JSON request.' } });
    return;
  }
  if (
    typeof error === 'object' &&
    error &&
    'status' in error &&
    error.status === 413
  ) {
    res.status(413).json({ error: { message: 'Request is too large.' } });
    return;
  }
  console.error(
    'Request failed',
    error instanceof Error ? error.name : 'UnknownError',
  );
  res
    .status(500)
    .json({ error: { message: 'Something went wrong. Please try again.' } });
};
