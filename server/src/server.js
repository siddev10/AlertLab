import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';

let server;
let stopping;

function drain() {
  return new Promise((resolve) => {
    const timer = setTimeout(() => server.closeAllConnections(), 10_000);
    timer.unref();
    server.close((error) => {
      clearTimeout(timer);
      if (error) process.exitCode = 1;
      resolve();
    });
  });
}

async function stop() {
  console.log('Stopping AlertLab API');
  try {
    if (server) await drain();
  } finally {
    await disconnectDatabase();
  }
}

function shutdown() {
  stopping ??= stop().catch(() => {
    console.error('API shutdown failed');
    process.exitCode = 1;
  });
  return stopping;
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

try {
  if (env.MONGODB_URI) {
    await connectDatabase(env.MONGODB_URI);
  } else if (env.NODE_ENV === 'development') {
    console.warn('MongoDB is not configured. Readiness will return 503.');
  }

  if (stopping) {
    await stopping;
  } else {
    server = app.listen(env.PORT, (error) => {
      if (error || stopping) return;
      console.log(`AlertLab API listening on port ${env.PORT}`);
    });
    server.on('error', () => {
      console.error('API listener failed');
      process.exitCode = 1;
      shutdown();
    });
  }
} catch {
  console.error('API startup failed');
  process.exitCode = 1;
  await shutdown();
}
