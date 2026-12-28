import express from "express";
import { DatabaseSync } from "node:sqlite";
import { STATES } from "./contract.js";

/**
 * Create an Express app backed by a SQLite database file.
 */
export function createApp(file = "tasks.db") {
  const db = new DatabaseSync(file);

  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL CHECK (length(trim(title)) > 0),
      status TEXT NOT NULL CHECK (status IN ('To do', 'In progress', 'Done')),
      created_at TEXT NOT NULL
    )
  `);

  const app = express();
  app.locals.db = db;
  app.use(express.json());

  app.get("/tasks", (_req, res) => {
    try {
      const rows = db
        .prepare("SELECT id, title, status, created_at FROM tasks ORDER BY id ASC")
        .all();
      res.status(200).json(rows);
    } catch {
      res.status(500).json({ error: "Server error" });
    }
  });

  app.post("/tasks", (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title) {
      return res.status(400).json({ error: "Title is required" });
    }

    const status = "To do";
    const createdAt = new Date().toISOString();

    try {
      const row = db
        .prepare("INSERT INTO tasks (title, status, created_at) VALUES (?, ?, ?) RETURNING *")
        .get(title, status, createdAt);
      res.status(201).json(row);
    } catch {
      res.status(500).json({ error: "Server error" });
    }
  });

  app.patch("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;

    if (!STATES.includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: "Task not found" });
    }

    try {
      const row = db
        .prepare("UPDATE tasks SET status = ? WHERE id = ? RETURNING *")
        .get(status, id);
      if (!row) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.status(200).json(row);
    } catch {
      res.status(500).json({ error: "Server error" });
    }
  });

  app.delete("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: "Task not found" });
    }

    try {
      const result = db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
      if (result.changes === 0) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.status(204).end();
    } catch {
      res.status(500).json({ error: "Server error" });
    }
  });

  return app;
}
