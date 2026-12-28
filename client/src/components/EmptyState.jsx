export default function EmptyState({ activeFilter = 'All', onClearFilter }) {
  const isFiltered = activeFilter !== 'All';

  return (
    <div className="empty-state">
      <p className="empty-state-title">
        {isFiltered ? `No tasks in "${activeFilter}"` : 'No tasks yet'}
      </p>
      <p className="empty-state-subtitle">
        {isFiltered
          ? 'Switch the filter or move an existing card into this status.'
          : 'Add your first task above. Every saved card is persisted in SQLite.'}
      </p>
      {isFiltered && onClearFilter && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClearFilter}>
          Show all tasks
        </button>
      )}
    </div>
  );
}
