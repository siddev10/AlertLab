import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { handleError, notFound } from './middleware/errors.js';
import dashboardRouter from './routes/dashboardRoutes.js';
import engineerRouter from './routes/engineerRoutes.js';
import healthRouter from './routes/health.js';
import policyRouter from './routes/policyRoutes.js';
import readyRouter from './routes/ready.js';
import simulationRouter from './routes/simulationRoutes.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL }));
if (env.NODE_ENV !== 'test') {
  // Exclude URLs, headers and bodies: any of these could contain secrets.
  app.use(morgan(':method :status :response-time ms'));
}
app.use(express.json({ limit: '100kb' }));
app.use('/api/health', healthRouter);
app.use('/api/ready', readyRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/engineers', engineerRouter);
app.use('/api/policies', policyRouter);
app.use('/api/simulations', simulationRouter);
app.use(notFound);
app.use(handleError);

export default app;
