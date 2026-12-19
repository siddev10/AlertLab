import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';

const connectionErrors = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoServerSelectionError',
  'MongooseServerSelectionError',
  'MongoNotConnectedError',
  'MongoTopologyClosedError',
  'MongoServerClosedError',
  'MongoClientClosedError',
]);

export function notFound(_req, res) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

export function handleError(error, _req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof ApiError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  if (error instanceof ZodError || error instanceof mongoose.Error.ValidationError) {
    const message = res.locals.validationMessage ?? 'Bad request';
    return res.status(400).json({ success: false, message });
  }
  if (connectionErrors.has(error.name)) {
    return res.status(503).json({ success: false, message: 'Database unavailable' });
  }

  const messages = {
    400: 'Bad request',
    413: 'Request body too large',
    415: 'Unsupported media type',
  };
  const status = Object.hasOwn(messages, error.status) ? error.status : 500;
  const message =
    error.type === 'entity.parse.failed'
      ? 'Malformed JSON'
      : (messages[status] ?? 'Internal server error');
  res.status(status).json({ success: false, message });
}
