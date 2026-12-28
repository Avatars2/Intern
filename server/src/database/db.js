import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { getConfig } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

let defaultDb = null;

/**
 * Open a SQLite database at the given path and ensure the tasks schema exists.
 */
export function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  return db;
}

/**
 * Return the singleton database connection for the running server.
 */
export function getDb() {
  if (!defaultDb) {
    const { dbPath } = getConfig();
    defaultDb = createDatabase(dbPath);
  }
  return defaultDb;
}

/**
 * Close the singleton database connection if it is open.
 */
export function closeDb() {
  if (defaultDb) {
    defaultDb.close();
    defaultDb = null;
  }
}
