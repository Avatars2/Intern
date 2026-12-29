import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openStore, seed } from "./store.js";

function withTempDb(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "task-store-"));
  const dbFile = path.join(dir, "tasks.db");
  try {
    fn(dbFile);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("core: seeds three tasks in one transaction, moves one to In progress, and survives restart", () => {
  withTempDb((dbFile) => {
    let s = openStore(dbFile);
    seed(s, ["Draft landing page", "Review copy", "Draft landing page"]);

    const moveResult = s.move.run("In progress", 2, 1);
    assert.equal(moveResult.changes, 1);

    // Simulate script restart by closing and reopening the real database file
    s.db.close();
    s = openStore(dbFile);

    const rows = s.all.all();
    assert.equal(rows.length, 3);
    assert.deepEqual(
      rows.map((r) => r.id),
      [1, 2, 3]
    );
    assert.deepEqual(
      rows.map((r) => r.title),
      ["Draft landing page", "Review copy", "Draft landing page"]
    );

    const inProgress = rows.filter((r) => r.status === "In progress");
    assert.equal(inProgress.length, 1);
    assert.equal(inProgress[0].id, 2);
    assert.equal(inProgress[0].version, 2);

    assert.equal(s.db.prepare("PRAGMA journal_mode").get().journal_mode, "wal");
    s.db.close();
  });
});

test("core: forced error inside seeding rolls back and leaves zero partial rows", () => {
  withTempDb((dbFile) => {
    let s = openStore(dbFile);

    // Third title is whitespace-only (tabs/newlines/spaces), failing CHECK after two inserts
    assert.throws(() => {
      seed(s, ["Draft landing page", "Review copy", " \t\n "]);
    });

    s.db.close();
    s = openStore(dbFile);
    assert.equal(s.all.all().length, 0);
    s.db.close();
  });
});

test("guard: rejects duplicate primary key (1555) and stale version updates", () => {
  withTempDb((dbFile) => {
    let s = openStore(dbFile);
    seed(s, ["Draft landing page", "Review copy", "Draft landing page"]);

    assert.equal(s.move.run("In progress", 2, 1).changes, 1);
    // Stale version (still using version 1) changes 0 rows
    assert.equal(s.move.run("Done", 2, 1).changes, 0);

    // Duplicate ID 1 is rejected with SQLITE_CONSTRAINT_PRIMARYKEY (errcode 1555)
    assert.throws(
      () => s.add.run(1, "Other title", "To do", new Date().toISOString()),
      (e) => e.errcode === 1555
    );

    s.db.close();
    s = openStore(dbFile);

    const rows = s.all.all();
    assert.equal(rows[0].title, "Draft landing page");
    assert.equal(rows[1].status, "In progress");
    assert.equal(rows[1].version, 2);
    s.db.close();
  });
});

test("schema: STRICT table and CHECK constraints reject bad types and statuses", () => {
  withTempDb((dbFile) => {
    const s = openStore(dbFile);

    assert.throws(() => {
      s.add.run("not-an-int", "Valid title", "To do", new Date().toISOString());
    });
    assert.throws(() => {
      s.add.run(1, "Valid title", "Later", new Date().toISOString());
    });
    assert.throws(() => {
      s.add.run(1, "   ", "To do", new Date().toISOString());
    });

    assert.equal(s.all.all().length, 0);
    s.db.close();
  });
});

test("migration: upgrades Day 001 database without version column without losing rows", () => {
  withTempDb((dbFile) => {
    const legacy = new DatabaseSync(dbFile);
    legacy.exec(`
      CREATE TABLE tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL CHECK (length(trim(title)) > 0),
        status TEXT NOT NULL CHECK (status IN ('To do', 'In progress', 'Done')),
        created_at TEXT NOT NULL
      );
      INSERT INTO tasks (title, status, created_at)
      VALUES ('Draft landing page', 'Done', '2026-12-28T10:00:00Z');
    `);
    legacy.close();

    let s = openStore(dbFile);
    let rows = s.all.all();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].version, 1);
    assert.equal(s.db.prepare("PRAGMA user_version").get().user_version, 1);
    s.db.close();

    // Opening a second time is harmless
    s = openStore(dbFile);
    rows = s.all.all();
    assert.equal(rows.length, 1);
    assert.equal(s.move.run("In progress", rows[0].id, 1).changes, 1);
    s.db.close();
  });
});
