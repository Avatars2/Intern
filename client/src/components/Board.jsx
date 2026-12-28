import { TASK_STATUSES } from '../services/taskService.js';
import EmptyState from './EmptyState.jsx';
import TaskColumn from './TaskColumn.jsx';

export default function Board({
  tasks,
  activeFilter,
  updatingTaskId,
  onStatusChange,
  onRequestDelete,
  onClearFilter,
}) {
  const visibleStatuses =
    activeFilter === 'All' ? TASK_STATUSES : TASK_STATUSES.filter((s) => s === activeFilter);

  const visibleTasks =
    activeFilter === 'All' ? tasks : tasks.filter((task) => task.status === activeFilter);

  if (visibleTasks.length === 0) {
    return <EmptyState activeFilter={activeFilter} onClearFilter={onClearFilter} />;
  }

  return (
    <div
      className={`board-grid ${visibleStatuses.length === 1 ? 'board-grid--single' : ''}`}
      aria-label="Task board columns"
    >
      {visibleStatuses.map((status) => (
        <TaskColumn
          key={status}
          status={status}
          tasks={tasks.filter((task) => task.status === status)}
          updatingTaskId={updatingTaskId}
          onStatusChange={onStatusChange}
          onRequestDelete={onRequestDelete}
        />
      ))}
    </div>
  );
}
