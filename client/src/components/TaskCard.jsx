import { TASK_STATUSES } from '../services/taskService.js';

function formatTimestamp(isoValue) {
  if (!isoValue) return '';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return isoValue;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getStatusClass(status) {
  if (status === 'Done') return 'badge badge--done';
  if (status === 'In progress') return 'badge badge--progress';
  return 'badge badge--todo';
}

export default function TaskCard({ task, onStatusChange, onRequestDelete, isUpdating }) {
  return (
    <article className={`task-card ${isUpdating ? 'task-card--pending' : ''}`}>
      <div className="task-card-top">
        <span className="task-id">#{task.id}</span>
        <span className={getStatusClass(task.status)}>{task.status}</span>
      </div>

      <h3 className="task-card-title">{task.title}</h3>

      <p className="task-card-time">
        <time dateTime={task.created_at}>{formatTimestamp(task.created_at)}</time>
      </p>

      <div className="task-card-actions">
        <label className="sr-only" htmlFor={`status-select-${task.id}`}>
          Status for {task.title}
        </label>
        <select
          id={`status-select-${task.id}`}
          className="status-select"
          value={task.status}
          disabled={isUpdating}
          onChange={(event) => onStatusChange(task.id, event.target.value)}
        >
          {TASK_STATUSES.map((statusOption) => (
            <option key={statusOption} value={statusOption}>
              {statusOption}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="btn btn-danger-ghost btn-sm"
          disabled={isUpdating}
          onClick={() => onRequestDelete(task)}
          aria-label={`Delete task ${task.title}`}
        >
          Delete
        </button>
      </div>
    </article>
  );
}
