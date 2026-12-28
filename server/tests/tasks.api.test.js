import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/database/db.js';
import * as taskService from '../src/services/taskService.js';

function removeDbFiles(dbFile) {
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${dbFile}${suffix}`;
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }
}

async function startTestServer(db) {
  const app = createApp({ db });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return { server, baseUrl };
}

async function stopTestServer(server) {
  await new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

describe('SQLite persistence and schema constraints', () => {
  let tempDir;
  let dbFile;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lycron-db-test-'));
    dbFile = path.join(tempDir, 'tasks.test.db');
  });

  afterEach(() => {
    removeDbFiles(dbFile);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('retains the exact IDs and rows after closing and reopening SQLite', () => {
    const db1 = createDatabase(dbFile);
    const first = taskService.createTask(db1, { title: 'Task one', status: 'To do' });
    const second = taskService.createTask(db1, { title: 'Task two', status: 'In progress' });
    db1.close();

    const db2 = createDatabase(dbFile);
    const rows = taskService.listTasks(db2);
    db2.close();

    assert.equal(rows.length, 2);
    assert.deepEqual(
      rows.map((r) => ({ id: r.id, title: r.title, status: r.status })),
      [
        { id: second.id, title: 'Task two', status: 'In progress' },
        { id: first.id, title: 'Task one', status: 'To do' },
      ]
    );
  });

  it('rejects blank title and invalid status at the SQLite constraint level', () => {
    const db = createDatabase(dbFile);
    try {
      const insertStmt = db.prepare('INSERT INTO tasks (title, status) VALUES (?, ?)');
      assert.throws(() => insertStmt.run('   ', 'To do'), /CHECK constraint failed/);
      assert.throws(() => insertStmt.run('Valid title', 'Archived'), /CHECK constraint failed/);
      assert.throws(() => insertStmt.run('x'.repeat(81), 'To do'), /CHECK constraint failed/);
    } finally {
      db.close();
    }
  });
});

describe('Tasks Express API', () => {
  let tempDir;
  let dbFile;
  let db;
  let server;
  let baseUrl;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lycron-api-test-'));
    dbFile = path.join(tempDir, 'tasks.api.test.db');
    db = createDatabase(dbFile);
    const started = await startTestServer(db);
    server = started.server;
    baseUrl = started.baseUrl;
  });

  afterEach(async () => {
    await stopTestServer(server);
    db.close();
    removeDbFiles(dbFile);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('GET /api/health reports connected database and starting count', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, 'ok');
    assert.equal(data.database, 'connected');
    assert.equal(data.taskCount, 0);
  });

  it('POST /api/tasks trims title, defaults status to To do, returns 201, and increases row count', async () => {
    const beforeCount = taskService.countTasks(db);
    assert.equal(beforeCount, 0);

    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '   Prepare demo   ' }),
    });

    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(typeof created.id, 'number');
    assert.equal(created.title, 'Prepare demo');
    assert.equal(created.status, 'To do');
    assert.ok(created.created_at);

    const afterCount = taskService.countTasks(db);
    assert.equal(afterCount, 1);

    const listRes = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(listRes.status, 200);
    const tasks = await listRes.json();
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].id, created.id);
  });

  it('enforces boundary lengths of 1, 80, and 81 characters plus spaces-only rejection', async () => {
    // 1-char title -> 201
    const res1 = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'A' }),
    });
    assert.equal(res1.status, 201);

    // 80-char title with surrounding spaces -> 201, trimmed to 80
    const title80 = 'x'.repeat(80);
    const res80 = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: `  ${title80}  ` }),
    });
    assert.equal(res80.status, 201);
    const created80 = await res80.json();
    assert.equal(created80.title.length, 80);

    const countBeforeRejections = taskService.countTasks(db);
    assert.equal(countBeforeRejections, 2);

    // Spaces-only title -> 400, count unchanged
    const resBlank = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '     ' }),
    });
    assert.equal(resBlank.status, 400);
    const blankErr = await resBlank.json();
    assert.match(blankErr.error, /blank|spaces/i);
    assert.equal(taskService.countTasks(db), countBeforeRejections);

    // 81-char title -> 400, count unchanged
    const title81 = 'y'.repeat(81);
    const res81 = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title81 }),
    });
    assert.equal(res81.status, 400);
    const err81 = await res81.json();
    assert.match(err81.error, /80/);
    assert.equal(taskService.countTasks(db), countBeforeRejections);
  });

  it('PATCH /api/tasks/:id updates status, rejects unknown status with 400, and missing ID with 404', async () => {
    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Prepare demo' }),
    });
    const created = await createRes.json();

    // Valid status change to Done
    const patchRes = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Done' }),
    });
    assert.equal(patchRes.status, 200);
    const updated = await patchRes.json();
    assert.equal(updated.id, created.id);
    assert.equal(updated.status, 'Done');

    // Filter via query param
    const filteredRes = await fetch(`${baseUrl}/api/tasks?status=Done`);
    assert.equal(filteredRes.status, 200);
    const filtered = await filteredRes.json();
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, created.id);

    // Unknown status -> 400
    const badStatusRes = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Cancelled' }),
    });
    assert.equal(badStatusRes.status, 400);

    // Missing ID -> 404
    const missingRes = await fetch(`${baseUrl}/api/tasks/99999`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'In progress' }),
    });
    assert.equal(missingRes.status, 404);
  });

  it('DELETE /api/tasks/:id removes existing task and returns 404 for missing ID', async () => {
    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Delete me' }),
    });
    const created = await createRes.json();
    assert.equal(taskService.countTasks(db), 1);

    const deleteRes = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 200);
    const body = await deleteRes.json();
    assert.equal(body.task.id, created.id);
    assert.equal(taskService.countTasks(db), 0);

    const missingDeleteRes = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: 'DELETE',
    });
    assert.equal(missingDeleteRes.status, 404);
  });
});
