import { useEffect, useState } from "react";

const STATES = ["To do", "In progress", "Done"];

const STATUS_CLASS = {
  "To do": "status-todo",
  "In progress": "status-progress",
  Done: "status-done",
};

function formatTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [reversed, setReversed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [failedRetry, setFailedRetry] = useState(null);

  async function loadTasks() {
    setLoading(true);
    try {
      const res = await fetch("/tasks");
      if (!res.ok) throw new Error(`Load failed (${res.status})`);
      setTasks(await res.json());
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
      setTasks((prev) => [...prev, data]);
      setTitle("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id, status) {
    setError("");
    setFailedRetry(null);
    setSavingId(id);
    try {
      const res = await fetch(`/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
      setTasks((prev) => prev.map((t) => (t.id === id ? data : t)));
    } catch (err) {
      setError(`Could not update task #${id} to "${status}": ${err.message}. Kept last saved status.`);
      setFailedRetry({ id, status });
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(id) {
    setError("");
    setSavingId(id);
    try {
      const res = await fetch(`/tasks/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Error ${res.status}`);
      }
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  const visibleTasks = reversed ? [...tasks].reverse() : tasks;
  const counts = {
    total: tasks.length,
    todo: tasks.filter((t) => t.status === "To do").length,
    progress: tasks.filter((t) => t.status === "In progress").length,
    done: tasks.filter((t) => t.status === "Done").length,
  };

  return (
    <main className="board-shell">
      <header className="board-header">
        <div>
          <p className="eyebrow">Full Stack • Day 001 • Record Identity</p>
          <h1 className="board-title">Task Board</h1>
          <p className="board-subtitle">
            Every card is tracked by its SQLite database ID across UI, API, and storage.
          </p>
        </div>

        <span className="order-pill">
          View: {reversed ? "Reversed (Newest ID first)" : "Normal (Oldest ID first)"}
        </span>
      </header>

      <section className="stats-grid" aria-label="Task summary">
        <div className="stat-card">
          <div className="stat-label">Total</div>
          <div className="stat-value">{counts.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">To do</div>
          <div className="stat-value">{counts.todo}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">In progress</div>
          <div className="stat-value">{counts.progress}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Done</div>
          <div className="stat-value">{counts.done}</div>
        </div>
      </section>

      <form className="composer-card" onSubmit={handleAdd}>
        <input
          className="task-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter a task title (e.g. Draft landing page)"
          disabled={submitting}
        />
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? "Adding..." : "+ Add Task"}
        </button>
        <button
          className="btn btn-secondary"
          type="button"
          onClick={() => setReversed((r) => !r)}
        >
          {reversed ? "Normal Order" : "Reverse Order"}
        </button>
        <button className="btn btn-secondary" type="button" onClick={loadTasks} disabled={loading}>
          Refresh
        </button>
      </form>

      {error && (
        <div className="alert-banner" role="alert">
          <span>{error}</span>
          <div className="alert-actions">
            {failedRetry && (
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => handleStatusChange(failedRetry.id, failedRetry.status)}
              >
                Retry
              </button>
            )}
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => {
                setError("");
                setFailedRetry(null);
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="empty-state">Loading tasks from SQLite...</div>
      ) : visibleTasks.length === 0 ? (
        <div className="empty-state">
          No tasks in the database yet. Add <strong>Draft landing page</strong> above to start.
        </div>
      ) : (
        <ul className="task-list">
          {visibleTasks.map((t) => {
            const busy = savingId === t.id;
            return (
              <li className="task-card" key={t.id}>
                <div className="task-main">
                  <span className="task-id">ID #{t.id}</span>
                  <div>
                    <h2 className="task-title">{t.title}</h2>
                    <div className="task-meta" title={t.created_at}>
                      {formatTime(t.created_at)}
                    </div>
                  </div>
                </div>

                <div className="task-controls">
                  <span className={`status-badge ${STATUS_CLASS[t.status] || "status-todo"}`}>
                    {busy ? "Saving..." : t.status}
                  </span>

                  <select
                    className="status-select"
                    aria-label={`Status for task ${t.id}`}
                    value={t.status}
                    disabled={busy}
                    onChange={(e) => handleStatusChange(t.id, e.target.value)}
                  >
                    {STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <button
                    className="btn btn-danger"
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(t.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
