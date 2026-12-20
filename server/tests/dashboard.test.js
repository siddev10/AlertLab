import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, it, vi } from 'vitest';
import app from '../src/app.js';
import Engineer from '../src/models/Engineer.js';
import Policy from '../src/models/Policy.js';
import Simulation from '../src/models/Simulation.js';

const path = '/api/dashboard/summary';
afterEach(() => {
  vi.restoreAllMocks();
});

it('requires readiness before querying', async () => {
  vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
  await request(app).get(path).expect(503, { success: false, message: 'Database unavailable' });
});

it('returns empty counts without inventing an acknowledgement', async () => {
  vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  for (const model of [Engineer, Policy, Simulation])
    vi.spyOn(model, 'aggregate').mockResolvedValue([]);
  await request(app)
    .get(path)
    .expect(200, {
      success: true,
      message: 'Dashboard summary retrieved',
      data: {
        engineers: { total: 0, available: 0 },
        policies: { total: 0, active: 0 },
        simulations: {
          total: 0,
          compliant: 0,
          breached: 0,
          unacknowledged: 0,
          averageAcknowledgementMinutes: null,
          risk: { critical: 0, high: 0, medium: 0, low: 0, none: 0, notAnalyzed: 0 },
        },
      },
    });
});

it.each([
  ['Error', 500, 'Internal server error'],
  ['MongoNetworkError', 503, 'Database unavailable'],
])('sanitizes %s', async (name, status, message) => {
  vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  for (const model of [Engineer, Policy]) vi.spyOn(model, 'aggregate').mockResolvedValue([]);
  vi.spyOn(Simulation, 'aggregate').mockRejectedValue(
    Object.assign(new Error('private details'), { name }),
  );
  await request(app).get(path).expect(status, { success: false, message });
});
