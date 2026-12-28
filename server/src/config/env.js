import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '../..');

export const ALLOWED_STATUSES = ['To do', 'In progress', 'Done'];
export const DEFAULT_STATUS = 'To do';
export const TITLE_MIN_LENGTH = 1;
export const TITLE_MAX_LENGTH = 80;

export function getConfig() {
  return {
    port: Number(process.env.PORT) || 5000,
    dbPath: process.env.DB_PATH
      ? path.resolve(process.env.DB_PATH)
      : path.join(SERVER_ROOT, 'database', 'tasks.db'),
    testDbPath: path.join(SERVER_ROOT, 'database', 'tasks.test.db'),
    serverRoot: SERVER_ROOT,
  };
}
