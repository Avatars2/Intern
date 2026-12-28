import { AppError } from '../middleware/errorHandler.js';
import * as taskService from '../services/taskService.js';
import {
  validateCreateTaskPayload,
  validateStatus,
  validateTaskId,
  validateUpdateTaskPayload,
} from '../validators/taskValidator.js';

export function createTaskController(db) {
  return {
    listTasks(req, res) {
      const { status } = req.query;
      let statusFilter;
      if (status !== undefined && status !== '' && status !== 'All') {
        const statusCheck = validateStatus(status);
        if (!statusCheck.valid) {
          throw new AppError(400, statusCheck.error, 'VALIDATION_ERROR');
        }
        statusFilter = statusCheck.value;
      }

      const tasks = taskService.listTasks(db, statusFilter);
      res.status(200).json(tasks);
    },

    getTask(req, res) {
      const idCheck = validateTaskId(req.params.id);
      if (!idCheck.valid) {
        throw new AppError(400, idCheck.error, 'INVALID_ID');
      }

      const task = taskService.getTaskById(db, idCheck.value);
      if (!task) {
        throw new AppError(404, `Task ${idCheck.value} was not found.`, 'NOT_FOUND');
      }

      res.status(200).json(task);
    },

    createTask(req, res) {
      const payloadCheck = validateCreateTaskPayload(req.body);
      if (!payloadCheck.valid) {
        throw new AppError(400, payloadCheck.error, 'VALIDATION_ERROR');
      }

      const task = taskService.createTask(db, payloadCheck.value);
      res.status(201).json(task);
    },

    updateTask(req, res) {
      const idCheck = validateTaskId(req.params.id);
      if (!idCheck.valid) {
        throw new AppError(400, idCheck.error, 'INVALID_ID');
      }

      const payloadCheck = validateUpdateTaskPayload(req.body);
      if (!payloadCheck.valid) {
        throw new AppError(400, payloadCheck.error, 'VALIDATION_ERROR');
      }

      const updated = taskService.updateTask(db, idCheck.value, payloadCheck.value);
      if (!updated) {
        throw new AppError(404, `Task ${idCheck.value} was not found.`, 'NOT_FOUND');
      }

      res.status(200).json(updated);
    },

    deleteTask(req, res) {
      const idCheck = validateTaskId(req.params.id);
      if (!idCheck.valid) {
        throw new AppError(400, idCheck.error, 'INVALID_ID');
      }

      const deleted = taskService.deleteTask(db, idCheck.value);
      if (!deleted) {
        throw new AppError(404, `Task ${idCheck.value} was not found.`, 'NOT_FOUND');
      }

      res.status(200).json({
        message: 'Task deleted successfully.',
        task: deleted,
      });
    },
  };
}
