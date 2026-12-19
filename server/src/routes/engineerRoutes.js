import { Router } from 'express';
import mongoose from 'mongoose';
import * as controller from '../controllers/engineerController.js';
import { EngineerError } from '../services/engineerService.js';
import {
  createEngineerSchema,
  engineerIdSchema,
  listEngineersSchema,
  updateEngineerSchema,
} from '../validators/engineerValidator.js';

const router = Router();

function validate(schemas) {
  return function validateRequest(req, res, next) {
    for (const [key, schema] of Object.entries(schemas)) {
      res.locals[key] = schema.parse(req[key]);
    }
    if (mongoose.connection.readyState !== 1) {
      throw new EngineerError(503, 'Database unavailable');
    }
    next();
  };
}

const byId = validate({ params: engineerIdSchema });
const patch = validate({ params: engineerIdSchema, body: updateEngineerSchema });

router.post('/', validate({ body: createEngineerSchema }), controller.createEngineer);
router.get('/', validate({ query: listEngineersSchema }), controller.listEngineers);
router.get('/:id', byId, controller.getEngineer);
router.patch('/:id', patch, controller.updateEngineer);
router.delete('/:id', byId, controller.deleteEngineer);

export default router;
