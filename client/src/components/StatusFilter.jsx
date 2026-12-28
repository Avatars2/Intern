import { TASK_STATUSES } from '../services/taskService.js';

export default function StatusFilter({ activeFilter, onFilterChange, counts }) {
  const options = ['All', ...TASK_STATUSES];

  return (
    <div className="status-filter" role="group" aria-label="Filter tasks by status">
      {options.map((option) => {
        const count = option === 'All' ? counts.total : counts[option] ?? 0;
        const isActive = activeFilter === option;

        return (
          <button
            key={option}
            type="button"
            className={`filter-pill ${isActive ? 'filter-pill--active' : ''}`}
            aria-pressed={isActive}
            onClick={() => onFilterChange(option)}
          >
            <span>{option}</span>
            <span className="filter-count">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
