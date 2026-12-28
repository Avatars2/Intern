import { useState } from 'react';
import { TITLE_MAX_LENGTH } from '../services/taskService.js';

export default function TaskForm({ onCreateTask, isSubmitting }) {
  const [title, setTitle] = useState('');
  const [validationError, setValidationError] = useState('');

  const trimmedLength = title.trim().length;
  const isTooLong = trimmedLength > TITLE_MAX_LENGTH;

  async function handleSubmit(event) {
    event.preventDefault();

    const trimmed = title.trim();
    if (trimmed.length === 0) {
      setValidationError('Title is required and cannot be blank or spaces only.');
      return;
    }

    if (trimmed.length > TITLE_MAX_LENGTH) {
      setValidationError(
        `Title must be ${TITLE_MAX_LENGTH} characters or fewer (currently ${trimmed.length}).`
      );
      return;
    }

    setValidationError('');
    const result = await onCreateTask(trimmed);
    if (result?.ok) {
      setTitle('');
    } else if (result?.error) {
      // Keep unsaved text in the input so the user never loses work on failure
      setValidationError(result.error);
    }
  }

  function handleChange(event) {
    setTitle(event.target.value);
    if (validationError) {
      setValidationError('');
    }
  }

  return (
    <section className="task-form-card" aria-labelledby="new-task-heading">
      <form className="task-form" onSubmit={handleSubmit} noValidate>
        <div className="task-form-header">
          <label id="new-task-heading" htmlFor="task-title-input" className="task-form-label">
            Add a new task
          </label>
          <span
            className={`char-counter ${isTooLong ? 'char-counter--error' : ''}`}
            aria-live="polite"
          >
            {trimmedLength} / {TITLE_MAX_LENGTH}
          </span>
        </div>

        <div className="task-form-controls">
          <input
            id="task-title-input"
            type="text"
            className={`task-input ${validationError ? 'task-input--error' : ''}`}
            placeholder="e.g. Prepare demo"
            value={title}
            onChange={handleChange}
            disabled={isSubmitting}
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? 'task-form-error' : 'task-form-hint'}
          />
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Add task'}
          </button>
        </div>

        {validationError ? (
          <p id="task-form-error" className="field-error" role="alert">
            {validationError}
          </p>
        ) : (
          <p id="task-form-hint" className="field-hint">
            Trimmed title must be 1 to 80 characters. New tasks start in &ldquo;To do&rdquo;.
          </p>
        )}
      </form>
    </section>
  );
}
