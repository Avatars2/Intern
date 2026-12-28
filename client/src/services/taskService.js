import { apiRequest } from './api.js';

export const TASK_STATUSES = ['To do', 'In progress', 'Done'];
export const TITLE_MIN_LENGTH = 1;
export const TITLE_MAX_LENGTH = 80;

export function fetchHealth() {
  return apiRequest('/health', { method: 'GET' });
}

export function fetchTasks(status) {
  const query = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest(`/tasks${query}`, { method: 'GET' });
}

export function createTask(title) {
  return apiRequest('/tasks', {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
}

export function updateTaskStatus(id, status) {
  return apiRequest(`/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function deleteTask(id) {
  return apiRequest(`/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
