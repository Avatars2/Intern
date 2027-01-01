import express from "express";
import { STATES } from "./contract.js";
import { openStore } from "./store.js";

function isBusyError(err) {
  return (
    err?.errcode === 5 ||
    err?.code === "SQLITE_BUSY" ||
    String(err?.message || "").includes("SQLITE_BUSY")
  );
}

function sendDbError(res, err) {
  if (isBusyError(err)) {
    res.set("Retry-After", "1");
    return res.status(503).json({
      error: "Database is busy; please retry shortly.",
      retryAfterSeconds: 1,
    });
  }
  return res.status(500).json({ error: "Server error" });
}

/**
 * Create an Express app backed by the SQLite task store.
 */
export function createApp(file = "tasks.db") {
  const store = openStore(file);

  const app = express();
  const completedSaves = new Map();
  app.locals.db = store.db;
  app.locals.store = store;
  app.use(express.json());

  app.get("/tasks", (_req, res) => {
    try {
      const rows = store.all.all();
      res.status(200).json(rows);
    } catch (err) {
      sendDbError(res, err);
    }
  });

  app.get("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: "Task not found" });
    }

    try {
      const row = store.byId.get(id);
      if (!row) {
        return res.status(404).json({ error: "Task not found" });
      }
      return res.status(200).json(row);
    } catch (err) {
      return sendDbError(res, err);
    }
  });

  app.post("/tasks", (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title) {
      return res.status(400).json({ error: "Title is required" });
    }

    const hasExplicitId = req.body?.id !== undefined;
    const explicitId = Number(req.body?.id);
    if (hasExplicitId && (!Number.isInteger(explicitId) || explicitId <= 0)) {
      return res.status(400).json({ error: "ID must be a positive integer" });
    }

    const status = "To do";
    const createdAt = new Date().toISOString();

    const idempotencyKey = req.get("Idempotency-Key")?.trim();
    if (idempotencyKey && !hasExplicitId) {
      const saved = completedSaves.get(idempotencyKey);
      if (saved) return res.status(201).json(saved);
    }

    try {
      if (hasExplicitId) {
        store.add.run(explicitId, title, status, createdAt);
        const row = store.byId.get(explicitId);
        return res.status(201).json(row);
      }

      const row = store.create.get(title, status, createdAt);
      if (idempotencyKey) completedSaves.set(idempotencyKey, row);
      return res.status(201).json(row);
    } catch (err) {
      if (err?.errcode === 1555) {
        const current = store.byId.get(explicitId);
        return res.status(409).json({
          error: `Task ID #${explicitId} already exists`,
          current,
        });
      }
      return sendDbError(res, err);
    }
  });

  app.patch("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    const version = Number(req.body?.version);

    if (!STATES.includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: "Task not found" });
    }
    if (!Number.isInteger(version) || version < 1) {
      return res.status(400).json({ error: "Valid version is required" });
    }

    try {
      const result = store.move.run(status, id, version);
      if (result.changes === 0) {
        const current = store.byId.get(id);
        if (!current) {
          return res.status(404).json({ error: "Task not found" });
        }
        return res.status(409).json({
          error: `Stale version ${version}: task #${id} is already at version ${current.version}`,
          current,
        });
      }

      const updated = store.byId.get(id);
      return res.status(200).json(updated);
    } catch (err) {
      return sendDbError(res, err);
    }
  });

  app.delete("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: "Task not found" });
    }

    try {
      const result = store.remove.run(id);
      if (result.changes === 0) {
        return res.status(404).json({ error: "Task not found" });
      }
      return res.status(204).end();
    } catch (err) {
      return sendDbError(res, err);
    }
  });

  return app;
}
