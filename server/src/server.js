import { createApp } from './app.js';
import { getConfig } from './config/env.js';
import { closeDb, getDb } from './database/db.js';

const { port, dbPath } = getConfig();
const db = getDb();
const app = createApp({ db });

const server = app.listen(port, () => {
  console.log(`Task board API listening on http://localhost:${port}`);
  console.log(`SQLite database file: ${dbPath}`);
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}. Closing server and SQLite database...`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
