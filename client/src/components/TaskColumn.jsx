import TaskCard from './TaskCard.jsx';

function getColumnModifier(status) {
  if (status === 'Done') return 'task-column--done';
  if (status === 'In progress') return 'task-column--progress';
  return 'task-column--todo';
}

export default function TaskColumn({
  status,
  tasks,
  updatingTaskId,
  onStatusChange,
  onRequestDelete,
}) {
  return (
    <section
      className={`task-column ${getColumnModifier(status)}`}
      aria-labelledby={`column-heading-${status.replace(/\s+/g, '-').toLowerCase()}`}
    >
      <header className="task-column-header">
        <h2
          id={`column-heading-${status.replace(/\s+/g, '-').toLowerCase()}`}
          className="task-column-title"
        >
          {status}
        </h2>
        <span className="column-count">{tasks.length}</span>
      </header>

      <div className="task-column-body">
        {tasks.length === 0 ? (
          <p className="column-empty">No tasks in {status}.</p>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              isUpdating={updatingTaskId === task.id}
              onStatusChange={onStatusChange}
              onRequestDelete={onRequestDelete}
            />
          ))
        )}
      </div>
    </section>
  );
}
