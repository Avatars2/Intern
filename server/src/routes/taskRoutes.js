import { Router } from 'express';
import { createTaskController } from '../controllers/taskController.js';

export function createTaskRoutes(db) {
  const router = Router();
  const controller = createTaskController(db);

  router.get('/', controller.listTasks);
  router.get('/:id', controller.getTask);
  router.post('/', controller.createTask);
  router.patch('/:id', controller.updateTask);
  router.delete('/:id', controller.deleteTask);

  return router;
}
