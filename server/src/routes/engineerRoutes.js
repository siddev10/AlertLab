import { Router } from 'express';
import * as controller from '../controllers/engineerController.js';
import { validateFor } from '../middleware/validate.js';
import {
  createEngineerSchema,
  engineerIdSchema,
  listEngineersSchema,
  updateEngineerSchema,
} from '../validators/engineerValidator.js';

const router = Router();

const validate = validateFor('engineer');

const byId = validate({ params: engineerIdSchema });
const patch = validate({ params: engineerIdSchema, body: updateEngineerSchema });

router.post('/', validate({ body: createEngineerSchema }), controller.createEngineer);
router.get('/', validate({ query: listEngineersSchema }), controller.listEngineers);
router.get('/:id', byId, controller.getEngineer);
router.patch('/:id', patch, controller.updateEngineer);
router.delete('/:id', byId, controller.deleteEngineer);

export default router;
