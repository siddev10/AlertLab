import app from './app.js';
import { env } from './config/env.js';

const server = app.listen(env.PORT, () => {
  console.log(`AlertLab API listening on port ${env.PORT}`);
});

function shutdown() {
  console.log('Stopping AlertLab API');
  server.close((error) => {
    if (error) process.exitCode = 1;
  });
  // Give in-flight requests a bounded window to finish.
  setTimeout(() => server.closeAllConnections(), 10_000).unref();
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
