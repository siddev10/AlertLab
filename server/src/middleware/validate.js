import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export function validateFor(resource) {
  return function validate(schemas) {
    return function validateRequest(req, res, next) {
      res.locals.validationMessage = `Invalid ${resource} request`;
      for (const [key, schema] of Object.entries(schemas)) {
        res.locals[key] = schema.parse(req[key]);
      }
      if (mongoose.connection.readyState !== 1) {
        throw new ApiError(503, 'Database unavailable');
      }
      next();
    };
  };
}
