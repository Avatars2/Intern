import { DatabaseSync } from "node:sqlite";

export const JOURNAL_MODE = "WAL";
export const SYNCHRONOUS_MODE = "NORMAL";

/**
 * Open (or create) the SQLite task store with WAL mode, STRICT schema,
 * CHECK constraints, and prepared statements.
 */
export function openStore(file) {
  const db = new DatabaseSync(file);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 2000;

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL CHECK (length(trim(title)) > 0),
      status TEXT NOT NULL CHECK (status IN ('To do', 'In progress', 'Done')),
      created_at TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1
    ) STRICT;
  `);

  const columns = db.prepare("PRAGMA table_info(tasks)").all();
  if (!columns.some((col) => col.name === "version")) {
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec("ALTER TABLE tasks ADD COLUMN version INTEGER NOT NULL DEFAULT 1;");
      db.exec("PRAGMA user_version = 1;");
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  } else if (db.prepare("PRAGMA user_version").get().user_version < 1) {
    db.exec("PRAGMA user_version = 1;");
  }

  const add = db.prepare(
    "INSERT INTO tasks (id, title, status, created_at) VALUES (?, ?, ?, ?)"
  );
  const create = db.prepare(
    "INSERT INTO tasks (title, status, created_at) VALUES (?, ?, ?) RETURNING *"
  );
  const move = db.prepare(
    "UPDATE tasks SET status = ?, version = version + 1 WHERE id = ? AND version = ?"
  );
  const all = db.prepare("SELECT * FROM tasks ORDER BY id ASC");
  const byId = db.prepare("SELECT * FROM tasks WHERE id = ?");
  const remove = db.prepare("DELETE FROM tasks WHERE id = ?");

  return { db, add, create, move, all, byId, remove };
}

/**
 * Seed tasks atomically inside a single immediate transaction.
 * Rolls back all inserts if any row fails.
 */
export function seed({ db, add }, titles) {
  db.exec("BEGIN IMMEDIATE");
  try {
    titles.forEach((t, i) => {
      const cleanTitle = typeof t === "string" ? t.trim() : t;
      add.run(i + 1, cleanTitle, "To do", new Date().toISOString());
    });
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
