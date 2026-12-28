import { Router } from 'express';
import { countTasks } from '../services/taskService.js';

export function createHealthRoutes(db) {
  const router = Router();

  router.get('/', (_req, res) => {
    const taskCount = countTasks(db);
    res.status(200).json({
      status: 'ok',
      database: 'connected',
      taskCount,
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
