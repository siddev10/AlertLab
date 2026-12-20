import { Router } from 'express';
import * as controller from '../controllers/simulationController.js';
import { validateFor } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { listSimulationsSchema, runSimulationSchema } from '../validators/simulationValidator.js';

const router = Router();
const validate = validateFor('simulation');

router.post('/run', validate({ body: runSimulationSchema }), controller.runSimulation);
router.get('/', validate({ query: listSimulationsSchema }), controller.listSimulations);
router.get('/:id', validate({ params: idParams }), controller.getSimulation);

export default router;
