import request from 'supertest';
import { describe, it } from 'vitest';
import app from '../src/app.js';

describe('GET /api/health', () => {
  it('returns HTTP 200 without a database', async () => {
    await request(app).get('/api/health').expect(200);
  });

  it('returns the process health contract', async () => {
    await request(app)
      .get('/api/health')
      .expect('Content-Type', /json/)
      .expect({
        success: true,
        message: 'AlertLab API is running',
        data: { status: 'healthy' },
      });
  });
});

describe('API errors', () => {
  it('returns 404 for an unknown API route', async () => {
    await request(app)
      .get('/api/missing')
      .expect(404, { success: false, message: 'Route not found' });
  });

  it('returns 400 for malformed JSON before routing', async () => {
    await request(app).post('/api/health').type('json').send('{"broken":').expect(400, {
      success: false,
      message: 'Malformed JSON',
    });
  });
});
