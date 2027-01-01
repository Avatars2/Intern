import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createApp } from "./server.js";

function listenTemp(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test("API test plan: persistence, optimistic version conflicts (409), duplicate ID, and validation", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "task-board-"));
  const dbFile = path.join(dir, "tasks.db");

  let app = createApp(dbFile);
  let { server, baseUrl } = await listenTemp(app);

  try {
    // 1. POST the same title twice -> 201 twice, two different IDs, both at version 1
    const r1 = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Draft landing page" }),
    });
    assert.equal(r1.status, 201);
    const t1 = await r1.json();
    assert.equal(t1.version, 1);

    // Detail lookup identifies the exact row, even when titles are duplicated
    const rDetail = await fetch(`${baseUrl}/tasks/${t1.id}`);
    assert.equal(rDetail.status, 200);
    const detail = await rDetail.json();
    assert.equal(detail.id, t1.id);
    assert.equal(detail.title, "Draft landing page");

    const rMissingDetail = await fetch(`${baseUrl}/tasks/999999`);
    assert.equal(rMissingDetail.status, 404);
    assert.equal((await rMissingDetail.json()).error, "Task not found");

    const r2 = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Draft landing page" }),
    });
    assert.equal(r2.status, 201);
    const t2 = await r2.json();
    assert.notEqual(t1.id, t2.id);
    assert.equal(t2.version, 1);

    // 2. Duplicate explicit ID -> 409, first row unchanged
    const rDupId = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t1.id, title: "Other title" }),
    });
    assert.equal(rDupId.status, 409);
    const dupBody = await rDupId.json();
    assert.equal(dupBody.current.title, "Draft landing page");

    // 3. POST title of spaces, tabs, or newlines -> 400, no new row
    const rBlank = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: " \t\n " }),
    });
    assert.equal(rBlank.status, 400);

    // 4. PATCH status "Later" -> 400, row unchanged
    const rBadStatus = await fetch(`${baseUrl}/tasks/${t2.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Later", version: 1 }),
    });
    assert.equal(rBadStatus.status, 400);

    // 5. PATCH ID 99 -> 404
    const rMissing = await fetch(`${baseUrl}/tasks/99`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Done", version: 1 }),
    });
    assert.equal(rMissing.status, 404);

    // 6. Two PATCH requests carrying version 1 -> 200 (version 2), then 409 with current row
    const rPatch1 = await fetch(`${baseUrl}/tasks/${t2.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "In progress", version: 1 }),
    });
    assert.equal(rPatch1.status, 200);
    const patched = await rPatch1.json();
    assert.equal(patched.status, "In progress");
    assert.equal(patched.version, 2);

    const rStale = await fetch(`${baseUrl}/tasks/${t2.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Done", version: 1 }),
    });
    assert.equal(rStale.status, 409);
    const staleBody = await rStale.json();
    assert.equal(staleBody.current.id, t2.id);
    assert.equal(staleBody.current.status, "In progress");
    assert.equal(staleBody.current.version, 2);

    // 7. Restart the server, then GET -> same tasks and versions survive
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();

    app = createApp(dbFile);
    ({ server, baseUrl } = await listenTemp(app));

    const rList = await fetch(`${baseUrl}/tasks`);
    assert.equal(rList.status, 200);
    const list = await rList.json();
    assert.equal(list.length, 2);
    assert.equal(list.find((t) => t.id === t1.id).status, "To do");
    assert.equal(list.find((t) => t.id === t2.id).status, "In progress");
    assert.equal(list.find((t) => t.id === t2.id).version, 2);

    // Delete t2 -> 204, deleting again -> 404, new task does not reuse deleted ID
    const rDel = await fetch(`${baseUrl}/tasks/${t2.id}`, { method: "DELETE" });
    assert.equal(rDel.status, 204);
    const rDelAgain = await fetch(`${baseUrl}/tasks/${t2.id}`, { method: "DELETE" });
    assert.equal(rDelAgain.status, 404);

    const r3 = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "After delete" }),
    });
    assert.equal(r3.status, 201);
    const t3 = await r3.json();
    assert.ok(t3.id > t2.id);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Repeated POST with the same idempotency key creates only one row", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "task-idempotent-"));
  const dbFile = path.join(dir, "tasks.db");
  const app = createApp(dbFile);
  const { server, baseUrl } = await listenTemp(app);

  try {
    const headers = {
      "Content-Type": "application/json",
      "Idempotency-Key": "day-5-pending-save",
    };

    const first = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "Draft landing page" }),
    });
    assert.equal(first.status, 201);
    const created = await first.json();

    const second = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "Draft landing page" }),
    });
    assert.equal(second.status, 201);
    const repeated = await second.json();

    assert.equal(repeated.id, created.id);

    const list = await (await fetch(`${baseUrl}/tasks`)).json();
    assert.equal(list.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("API returns 503 with Retry-After when writer lock hits SQLITE_BUSY", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "task-busy-"));
  const dbFile = path.join(dir, "tasks.db");

  const app = createApp(dbFile);
  app.locals.db.exec("PRAGMA busy_timeout = 0;");
  const { server, baseUrl } = await listenTemp(app);
  const locker = new DatabaseSync(dbFile);

  try {
    locker.exec("BEGIN IMMEDIATE");
    const rBusy = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Blocked write" }),
    });
    assert.equal(rBusy.status, 503);
    assert.equal(rBusy.headers.get("retry-after"), "1");
    locker.exec("ROLLBACK");
  } finally {
    locker.close();
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
