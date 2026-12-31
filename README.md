# Task Board — Day 004 (Full Stack)

A full-stack Task Board backed by **SQLite** (`node:sqlite`), **Express**, and **React + Vite**. It persists tasks durably on disk using WAL mode, `STRICT` tables, `CHECK` constraints, prepared statements, and optimistic version-based concurrency control (`version`) to prevent lost updates across tabs.

## Day 004 — Screen States and Recovery

The React board distinguishes the following states:

- **Loading:** shown while `GET /tasks` is pending.
- **Empty:** shown when the API succeeds and returns no tasks.
- **Three tasks:** cards show the saved task ID, title, status, creation time, and optimistic version.
- **API unavailable:** shown when the first load or a later refresh fails.
- **Retry:** calls `loadTasks()` again without refreshing the browser page.

The load request also uses an `AbortController` and request ID. A newer refresh aborts or supersedes an older request, preventing an old response from replacing the newest task list.

For duplicate titles, the saved SQLite `id` is the only task identity. Sorting or reversing the cards does not change task identity.

### Recovery Check

1. Stop the Express server.
2. Reload or retry the React view.
3. Confirm the “Could not load tasks” state and **Retry** button appear.
4. Restart Express with `npm start` in `server/`.
5. Click **Retry**.
6. Confirm the saved tasks return without a full browser refresh.

Evidence for this check is stored in `info/` as screenshots and `info/Full-Stack-D004-Yuvraj.pdf`.

---

## Tech Stack & Runtime

- **Node.js**: `>=24.16.0` (required by [`server/package.json`](server/package.json) for `node:sqlite` and the NUL-byte `TEXT` fix; verified with `v26.15.1` via `node -v`)
- **Backend (`server/`)**: Express `^4.21.2`, built-in `node:sqlite` (`DatabaseSync`), built-in `node:test`
- **Frontend (`client/`)**: React `^19.0.0`, Vite `^6.0.0`

---

## SQLite Persistence & Settings

Configured in [`server/store.js`](server/store.js) (`openStore`):

| Setting / Feature | Value | Notes |
| --- | --- | --- |
| **Journal Mode** | `WAL` (`PRAGMA journal_mode = WAL`) | Allows concurrent readers while a writer appends to `-wal` |
| **Synchronous Mode** | `NORMAL` (`PRAGMA synchronous = NORMAL`) | Faster commits in WAL mode without database corruption on crash (vs. `FULL`) |
| **Busy Timeout** | `2000` ms (`PRAGMA busy_timeout = 2000`) | Waits up to 2s on lock contention before returning `SQLITE_BUSY` |
| **Schema Strictness** | `STRICT` table + `CHECK` constraints | Enforces types, non-blank `title`, and valid `status` in SQLite |
| **Migration** | `PRAGMA user_version = 1` | Automatically adds `version` to Day 001 databases inside `BEGIN IMMEDIATE` |

### `tasks` Table Schema

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  status TEXT NOT NULL CHECK (status IN ('To do', 'In progress', 'Done')),
  created_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
) STRICT;
```

- **Atomic seeding**: `seed()` wraps inserts in `BEGIN IMMEDIATE` / `COMMIT` and executes `ROLLBACK` if any row fails validation.
- **Optimistic locking**: `PATCH /tasks/:id` runs `UPDATE tasks SET status = ?, version = version + 1 WHERE id = ? AND version = ?`. If `changes === 0`, the server checks whether the row is missing (`404`) or moved to a newer version (`409` with the current row).

---

## Project Structure

```text
.
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js        # Proxies /tasks -> http://localhost:3001
│   └── src/
│       ├── App.jsx           # Board UI, screen states, retry, filters, ordering, 409 conflicts
│       ├── index.css         # Loading, empty, error, task, and retry styles
│       └── main.jsx
├── server/
│   ├── contract.js           # Allowed STATES and reference task helpers
│   ├── contract.test.js      # Contract unit tests
│   ├── package.json
│   ├── server.js             # Express app & REST endpoints
│   ├── server.test.js        # API integration tests (incl. 409 & 503 SQLITE_BUSY)
│   ├── start.js              # Binds Express API to 127.0.0.1:3001
│   ├── store.js              # SQLite store, WAL/NORMAL setup, migration, seed()
│   └── store.test.js         # Store, rollback, constraint, and migration tests
├── .gitignore
└── README.md
```

---

## Installation

```bash
cd server && npm install
cd ../client && npm install
```

---

## Running the Application

Start the backend and frontend in two separate terminals:

**Terminal 1 — Backend API (`http://127.0.0.1:3001`):**

```bash
cd server
npm start
# or: node start.js
```

**Terminal 2 — Frontend Vite Dev Server (proxies `/tasks` to port `3001`):**

```bash
cd client
npm run dev
```

To create or preview a production frontend build:

```bash
cd client
npm run build
npm run preview
```

---

## Running Tests

Run the backend unit and API integration test suite from `server/`:

```bash
cd server
npm test
# or: node --test
```

Test coverage across the 3 test files (9 tests total):
- [`server/contract.test.js`](server/contract.test.js) — immutable status transition and input validation
- [`server/store.test.js`](server/store.test.js) — transactional seeding & restart persistence, rollback on invalid row, duplicate primary key (`errcode 1555`) & stale version guard, `STRICT`/`CHECK` constraints, Day 001 -> Day 002 schema migration
- [`server/server.test.js`](server/server.test.js) — `POST`/`GET`/`PATCH`/`DELETE` persistence across server restarts, duplicate ID & stale version `409` responses, validation (`400`/`404`), and `503` with `Retry-After: 1` on `SQLITE_BUSY`

---

## API Reference

| Method & Path | Request Body | Success | Error Responses |
| --- | --- | --- | --- |
| `GET /tasks` | — | `200` Task array (`ORDER BY id ASC`) | `503` (`SQLITE_BUSY`), `500` |
| `GET /tasks/:id` | — | `200` Exact task by stored ID | `404` missing task, `503` |
| `POST /tasks` | `{ "title": string, "id"?: number }` | `201` Created task (`status: "To do"`, `version: 1`) | `400` invalid title/id, `409` duplicate `id`, `503` |
| `PATCH /tasks/:id` | `{ "status": string, "version": number }` | `200` Updated task (`version + 1`) | `400` invalid status/version, `404` missing task, `409` stale version (`{ error, current }`), `503` |
| `DELETE /tasks/:id` | — | `204` No Content | `404` missing task, `503` |

---

## Clean Database Reset

Database files (`tasks.db`, `tasks.db-wal`, `tasks.db-shm`) are excluded from Git via [`.gitignore`](.gitignore). To reset to an empty database:

1. Stop the backend server (`Ctrl+C`).
2. Remove the SQLite files inside `server/`:
   ```bash
   rm -f server/tasks.db server/tasks.db-wal server/tasks.db-shm
   ```
3. Restart the backend (`cd server && node start.js`) to recreate a fresh `tasks.db`.
