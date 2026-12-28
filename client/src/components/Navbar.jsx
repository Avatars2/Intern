export default function Navbar({ totalCount, apiStatus }) {
  const isOnline = apiStatus === 'online';
  const isChecking = apiStatus === 'checking';

  let statusLabel = 'API Offline';
  let statusClass = 'status-pill status-pill--offline';
  if (isOnline) {
    statusLabel = 'API Connected';
    statusClass = 'status-pill status-pill--online';
  } else if (isChecking) {
    statusLabel = 'Connecting...';
    statusClass = 'status-pill status-pill--checking';
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-brand">
          <div className="brand-mark" aria-hidden="true">
            L
          </div>
          <div>
            <p className="brand-eyebrow">Lyrcon Solutions • Week 01</p>
            <h1 className="brand-title">Task Board</h1>
          </div>
        </div>

        <div className="navbar-meta">
          <span className="task-total-pill" aria-label={`Total saved tasks: ${totalCount}`}>
            {totalCount} {totalCount === 1 ? 'task' : 'tasks'}
          </span>
          <span className={statusClass} role="status" aria-live="polite">
            <span className="status-dot" aria-hidden="true" />
            {statusLabel}
          </span>
        </div>
      </div>
    </header>
  );
}
