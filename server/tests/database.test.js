import { EventEmitter } from 'node:events';
import mongoose from 'mongoose';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';

vi.mock('mongoose', async (importOriginal) => ({
  ...(await importOriginal()),
  default: { connection: { readyState: 0 }, connect: vi.fn(), disconnect: vi.fn() },
}));
vi.mock('dotenv', () => ({ default: { config: vi.fn() } }));
vi.mock('../src/app.js', () => ({ default: { listen: vi.fn() } }));

const uri = 'mongodb://localhost/example';
const originalExitCode = process.exitCode;
let signals;
let listener;
let listen;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('MONGODB_URI', '  ' + uri + '  ');
  vi.stubEnv('NODE_ENV', 'test');
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  signals = new EventEmitter();
  listener = new EventEmitter();
  listener.close = vi.fn((done) => done());
  listener.closeAllConnections = vi.fn();
  listen = (await import('../src/app.js')).default.listen.mockReturnValue(listener);
  const on = process.on.bind(process);
  vi.spyOn(process, 'on').mockImplementation((name, fn) => {
    if (['SIGINT', 'SIGTERM'].includes(name)) return signals.on(name, fn);
    return on(name, fn);
  });
});

afterEach(() => {
  process.exitCode = originalExitCode;
  mongoose.connection.readyState = 0;
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

it('shares pending connections and reuses an open connection', async () => {
  await Promise.all([connectDatabase(uri), connectDatabase(uri)]);
  mongoose.connection.readyState = 1;
  await connectDatabase(uri);
  expect(mongoose.connect).toHaveBeenCalledTimes(1);
  await disconnectDatabase();
  expect(mongoose.disconnect).toHaveBeenCalledOnce();
});

it('imports the real app without connecting even with a configured URI', async () => {
  const { default: app } = await vi.importActual('../src/app.js');
  expect(app.listen).not.toBe(listen);
  expect(mongoose.connect).not.toHaveBeenCalled();
  expect(listen).not.toHaveBeenCalled();
});

it('warns once and listens without a development URI', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('MONGODB_URI', '  ');
  await import('../src/server.js');
  expect(console.warn).toHaveBeenCalledOnce();
  expect(mongoose.connect).not.toHaveBeenCalled();
  expect(listen).toHaveBeenCalledOnce();
});

it.each([undefined, 'invalid-private-input'])('rejects bad production settings', async (value) => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('MONGODB_URI', value);
  await expect(import('../src/server.js')).rejects.toThrow(/^Invalid server configuration$/);
  expect(listen).not.toHaveBeenCalled();
});

it('sanitizes connection failure and cleans up before listening', async () => {
  const marker = 'synthetic-test-only';
  const testUri = `mongodb://test:${marker}@localhost/example`;
  vi.stubEnv('MONGODB_URI', testUri);
  mongoose.connect.mockRejectedValueOnce(new Error(testUri));
  await import('../src/server.js');
  expect(listen).not.toHaveBeenCalled();
  expect(process.exitCode).toBe(1);
  expect(console.error).toHaveBeenCalledWith('API startup failed');
  expect(mongoose.connect).toHaveBeenCalledWith(testUri, expect.any(Object));
  for (const logger of [console.log, console.warn, console.error]) {
    for (const args of logger.mock.calls) {
      expect(args.map(String).join(' ')).not.toContain(marker);
      expect(JSON.stringify(args)).not.toContain(marker);
    }
  }
  expect(mongoose.disconnect).toHaveBeenCalledOnce();
});

it('waits for startup and drains once before disconnecting', async () => {
  await import('../src/server.js');
  expect(mongoose.connect).toHaveBeenCalledWith(uri, { serverSelectionTimeoutMS: 5000 });
  expect(mongoose.connect).toHaveBeenCalledBefore(listen);
  signals.emit('SIGINT');
  signals.emit('SIGTERM');
  await vi.waitFor(() => expect(mongoose.disconnect).toHaveBeenCalledOnce());
  expect(listener.close).toHaveBeenCalledOnce();
  expect(listener.close).toHaveBeenCalledBefore(mongoose.disconnect);
});

it('does not listen after a signal during connection', async () => {
  mongoose.connect.mockImplementationOnce(async () => signals.emit('SIGTERM'));
  await import('../src/server.js');
  expect(listen).not.toHaveBeenCalled();
  expect(mongoose.disconnect).toHaveBeenCalledOnce();
});

it('cleans up on listener error', async () => {
  await import('../src/server.js');
  listener.emit('error', new Error(uri));
  await vi.waitFor(() => expect(mongoose.disconnect).toHaveBeenCalledOnce());
  expect(process.exitCode).toBe(1);
  expect(console.error).toHaveBeenCalledWith('API listener failed');
});
