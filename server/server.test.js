import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "./server.js";

function listenTemp(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test("API test plan and persistence across restarts", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "task-board-"));
  const dbFile = path.join(dir, "tasks.db");

  let app = createApp(dbFile);
  let { server, baseUrl } = await listenTemp(app);

  try {
    // 1. POST the same title twice -> 201 twice, two different IDs
    const r1 = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Draft landing page" }),
    });
    assert.equal(r1.status, 201);
    const t1 = await r1.json();

    const r2 = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Draft landing page" }),
    });
    assert.equal(r2.status, 201);
    const t2 = await r2.json();
    assert.notEqual(t1.id, t2.id);

    // 2. POST a title of spaces -> 400, no new row
    const rBlank = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "   " }),
    });
    assert.equal(rBlank.status, 400);

    // 3. PATCH status "Later" -> 400, row unchanged
    const rBadStatus = await fetch(`${baseUrl}/tasks/${t2.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Later" }),
    });
    assert.equal(rBadStatus.status, 400);

    // 4. PATCH ID 99 -> 404
    const rMissing = await fetch(`${baseUrl}/tasks/99`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Done" }),
    });
    assert.equal(rMissing.status, 404);

    // Update only t2 by ID; t1 with same title stays "To do"
    const rPatch = await fetch(`${baseUrl}/tasks/${t2.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Done" }),
    });
    assert.equal(rPatch.status, 200);
    const patched = await rPatch.json();
    assert.equal(patched.status, "Done");

    // 5. Restart the server, then GET -> same tasks
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();

    app = createApp(dbFile);
    ({ server, baseUrl } = await listenTemp(app));

    const rList = await fetch(`${baseUrl}/tasks`);
    assert.equal(rList.status, 200);
    const list = await rList.json();
    assert.equal(list.length, 2);
    assert.equal(list.find((t) => t.id === t1.id).status, "To do");
    assert.equal(list.find((t) => t.id === t2.id).status, "Done");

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
