import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createHealthRoutes } from './routes/healthRoutes.js';
import { createTaskRoutes } from './routes/taskRoutes.js';

export function createApp({ db }) {
  const app = express();

  app.use(express.json());

  app.use('/api/health', createHealthRoutes(db));
  app.use('/api/tasks', createTaskRoutes(db));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
