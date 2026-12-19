import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, it, vi } from 'vitest';
import app from '../src/app.js';

afterEach(() => {
  vi.restoreAllMocks();
});

it('reports a connected database', async () => {
  vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  await request(app)
    .get('/api/ready')
    .expect(200, {
      success: true,
      message: 'Application is ready',
      data: { database: 'connected' },
    });
});

it('checks the current state on every request', async () => {
  const state = vi.spyOn(mongoose.connection, 'readyState', 'get');
  for (const value of [0, 2, 3, 99]) {
    state.mockReturnValue(value);
    await request(app)
      .get('/api/ready')
      .expect(503, {
        success: false,
        message: 'Database unavailable',
        data: { database: 'disconnected' },
      });
  }
  state.mockReturnValue(1);
  await request(app).get('/api/ready').expect(200);
});
