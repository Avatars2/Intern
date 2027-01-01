# Task Board — Day 005 (Full Stack)

A persisted task board built with **Node.js 24**, **Express**, **SQLite**, and **React + Vite**. Day 5 adds reliable pending-save behavior: titles are validated, submissions are locked, retries use an idempotency key, and cards are created only from the saved server response.

## Day 5 Objective

Build a labeled task form that waits for a successful save, rejects whitespace-only titles, and prevents duplicate submissions. Verify that a valid task remains after refresh and that a delayed or repeated submission creates only one SQLite row and card.

## Current Features

- Loading, empty, API failure, retry, filter, reverse, create, update, and delete states
- Saved SQLite IDs as identity, even when task titles are duplicated
- Optimistic version locking for status updates
- Whitespace-only title validation in React and the API
- Submission locking and an `Idempotency-Key` for pending saves
- Saved-server-response cards instead of temporary UI IDs

## Pending-Save Implementation

The add-task form in `client/src/App.jsx`:

1. Trims the entered title and rejects an empty or whitespace-only value.
2. Locks synchronously before starting `POST /tasks`.
3. Disables the input and submit control while the request is pending.
4. Generates an idempotency key for the save attempt.
5. Adds only the task object returned with HTTP `201`.
6. Clears the draft after success or reloads the board after failure.

The API in `server/server.js` validates the title and accepts `Idempotency-Key`. Repeated POST requests using the same key return the original saved task without creating another SQLite row.

## Verification Steps

### Automated

```bash
cd server
npm test

cd ../client
npm run build
```

Expected: 10 backend tests pass and the React production build succeeds.

### Manual — Core Check

1. Enter several spaces in **Task title** and submit.
2. Confirm HTTP `400`, no card, and no SQLite row.
3. Enter `Draft landing page` and submit once.
4. Confirm HTTP `201`, one card, and one row with a SQLite ID.
5. Refresh the browser.
6. Confirm the valid task appears once.

### Manual — Delayed Double Submit

1. Start or configure a two-second delay for the valid save.
2. Enter `Draft landing page` and submit twice with Enter.
3. Confirm one visible card and one new database row.
4. Refresh and confirm the same task ID and card remain.

### Independent Checks

- Add two tasks with the title `Review copy`; compare their IDs and creation times.
- Test a timeout after the server commits: refresh and reconcile with `GET /tasks`.
- Test one failed validation and one successful retry on a separate local copy.
- Review Day 4 behavior to confirm loading, empty, retry, filtering, reversing, and saved-ID rendering still work.

## Evidence to Record

Capture and save the following:

- Screenshot of whitespace validation.
- Screenshot of the pending **Adding...** state.
- Browser Network evidence for `POST /tasks` and HTTP `201`.
- Screenshot of one card after refresh.
- SQLite output for `Draft landing page`.
- `npm test` output showing 10 passing tests.
- `npm run build` output showing a successful build.

Example SQLite evidence:

```text
id: <unique integer>
title: Draft landing page
status: To do
version: 1
```

Store evidence in `info/` and use:

```text
Full-Stack-D005-<YourName>.pdf
```

---

## Tech Stack

- **Runtime:** Node.js 24+
- **Backend:** Express 4 and built-in `node:sqlite`
- **Frontend:** React 19 and Vite 6
- **Storage:** SQLite with WAL, `STRICT`, `CHECK`, and prepared statements
- **Tests:** Node built-in test runner

## Project Structure

```text
.
├── client/
│   ├── src/App.jsx       # Board UI and pending-save behavior
│   ├── src/index.css     # Board and form styles
│   └── package.json
├── server/
│   ├── server.js         # Express API
│   ├── store.js          # SQLite store
│   ├── server.test.js    # API and idempotency tests
│   └── package.json
├── info/                 # Screenshots and submission evidence
└── README.md
```

## Running the Project

Start the backend:

```bash
cd server
npm install
npm start
```

Start the frontend in another terminal:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL displayed in the terminal. The frontend proxies `/tasks` to `http://localhost:3001`.

## API Reference

| Method | Path | Purpose | Success | Errors |
|---|---|---|---|---|
| `GET` | `/tasks` | List saved tasks | `200` | `503`, `500` |
| `GET` | `/tasks/:id` | Find one task by SQLite ID | `200` | `404`, `503` |
| `POST` | `/tasks` | Create a task | `201` | `400`, `409`, `503` |
| `PATCH` | `/tasks/:id` | Change status using a version | `200` | `400`, `404`, `409`, `503` |
| `DELETE` | `/tasks/:id` | Delete a task | `204` | `404`, `503` |

POST body:

```json
{"title":"Draft landing page"}
```

Optional header:

```text
Idempotency-Key: <unique-save-key>
```

Repeated POST requests with the same key return the original saved task without adding another row.

## Testing

```bash
cd server
npm test
```

Coverage includes persistence, blank-title validation, duplicate IDs, stale versions, WAL/database recovery, idempotent repeated POST requests, and SQLite busy failures.

Build the frontend:

```bash
cd client
npm run build
```

## Clean Database Reset

Stop the backend, then remove the SQLite files:

```bash
rm -f server/tasks.db server/tasks.db-wal server/tasks.db-shm
```

Restart `npm start` in `server/` to create a fresh database.

## Submission Package

Submit:

- Changed files under `client/src/` and `server/`.
- The sample task `Draft landing page`.
- UI and browser Network screenshots.
- SQLite row evidence.
- Automated test and build output.

Save the report as:

```text
Full-Stack-D005-<YourName>.pdf
```
