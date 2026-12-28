# Task Board — Day 001 (Full Stack)

Frontend and backend are separated into two folders:
- `server/` — Node.js 24 + Express + SQLite API
- `client/` — React + Vite frontend

## Install
```bash
cd server && npm install
cd ../client && npm install
```

## Run Tests
```bash
cd server && node --test
```

## Run App
Terminal 1 (Backend API on port 3001):
```bash
cd server && node start.js
```

Terminal 2 (Frontend Vite dev server):
```bash
cd client && npm run dev
```

## Clean Database Reset
Stop the backend server, delete `server/tasks.db`, and run `node start.js` again inside `server/`.
