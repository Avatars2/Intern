export default function ErrorMessage({
  message,
  onRetry,
  onDismiss,
  title = 'Something went wrong',
}) {
  if (!message) return null;

  return (
    <div className="error-banner" role="alert" aria-live="assertive">
      <div className="error-banner-body">
        <strong className="error-banner-title">{title}</strong>
        <p className="error-banner-text">{message}</p>
      </div>
      <div className="error-banner-actions">
        {onRetry && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
            Retry
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onDismiss}
            aria-label="Dismiss error"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
