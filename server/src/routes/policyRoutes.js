import { Router } from 'express';
import * as controller from '../controllers/policyController.js';
import { validateFor } from '../middleware/validate.js';
import {
  createPolicySchema,
  listPoliciesSchema,
  policyIdSchema,
  updatePolicySchema,
} from '../validators/policyValidator.js';

const router = Router();
const validate = validateFor('policy');
const byId = validate({ params: policyIdSchema });
const patch = validate({ params: policyIdSchema, body: updatePolicySchema });

router.post('/', validate({ body: createPolicySchema }), controller.createPolicy);
router.get('/', validate({ query: listPoliciesSchema }), controller.listPolicies);
router.get('/:id', byId, controller.getPolicy);
router.patch('/:id', patch, controller.updatePolicy);
router.delete('/:id', byId, controller.deletePolicy);

export default router;
