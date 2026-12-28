import { getConfig } from '../src/config/env.js';
import { createDatabase } from '../src/database/db.js';
import * as taskService from '../src/services/taskService.js';

const SAMPLE_TASKS = [
  { title: 'Plan three-layer data contract', status: 'Done' },
  { title: 'Persist task rows in SQLite', status: 'In progress' },
  { title: 'Connect React board to Express API', status: 'To do' },
];

const shouldReset = process.argv.includes('--reset');
const { dbPath } = getConfig();
const db = createDatabase(dbPath);

try {
  if (shouldReset) {
    db.exec('DELETE FROM tasks;');
    db.exec("DELETE FROM sqlite_sequence WHERE name = 'tasks';");
  }

  const existingCount = taskService.countTasks(db);
  if (existingCount === 0) {
    for (const item of SAMPLE_TASKS) {
      taskService.createTask(db, item);
    }
    console.log(`Seeded ${SAMPLE_TASKS.length} sample tasks into ${dbPath}`);
  } else {
    console.log(
      `Skipped seed: ${existingCount} task(s) already exist in ${dbPath}. Pass --reset to replace.`
    );
  }

  const rows = taskService.listTasks(db);
  console.table(rows);
} finally {
  db.close();
}
