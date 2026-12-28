import fs from 'node:fs';
import { getConfig } from '../src/config/env.js';
import { createDatabase } from '../src/database/db.js';

const { testDbPath } = getConfig();

for (const suffix of ['', '-wal', '-shm']) {
  const filePath = `${testDbPath}${suffix}`;
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

const db = createDatabase(testDbPath);
db.close();

console.log(`Disposable test database reset at: ${testDbPath}`);
