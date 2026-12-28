import { DEFAULT_STATUS } from '../config/env.js';

export function listTasks(db, statusFilter) {
  if (statusFilter) {
    const stmt = db.prepare(
      'SELECT id, title, status, created_at FROM tasks WHERE status = ? ORDER BY id DESC'
    );
    return stmt.all(statusFilter);
  }
  const stmt = db.prepare(
    'SELECT id, title, status, created_at FROM tasks ORDER BY id DESC'
  );
  return stmt.all();
}

export function getTaskById(db, id) {
  const stmt = db.prepare(
    'SELECT id, title, status, created_at FROM tasks WHERE id = ?'
  );
  return stmt.get(id) ?? null;
}

export function createTask(db, { title, status = DEFAULT_STATUS }) {
  const createdAt = new Date().toISOString();
  const stmt = db.prepare(
    'INSERT INTO tasks (title, status, created_at) VALUES (?, ?, ?)'
  );
  const result = stmt.run(title, status, createdAt);
  return getTaskById(db, Number(result.lastInsertRowid));
}

export function updateTask(db, id, updates) {
  const existing = getTaskById(db, id);
  if (!existing) {
    return null;
  }

  const nextTitle = updates.title ?? existing.title;
  const nextStatus = updates.status ?? existing.status;

  const stmt = db.prepare(
    'UPDATE tasks SET title = ?, status = ? WHERE id = ?'
  );
  stmt.run(nextTitle, nextStatus, id);

  return getTaskById(db, id);
}

export function deleteTask(db, id) {
  const existing = getTaskById(db, id);
  if (!existing) {
    return null;
  }

  const stmt = db.prepare('DELETE FROM tasks WHERE id = ?');
  const result = stmt.run(id);
  if (result.changes === 0) {
    return null;
  }
  return existing;
}

export function countTasks(db) {
  const row = db.prepare('SELECT COUNT(*) AS count FROM tasks').get();
  return Number(row.count);
}
