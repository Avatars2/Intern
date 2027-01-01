import { useEffect, useRef, useState } from "react";

const STATES = ["To do", "In progress", "Done"];
const SAMPLE_TITLES = ["Draft landing page", "Review copy", "Draft landing page"];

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
  const [statusFilter, setStatusFilter] = useState("All");
  const [reversed, setReversed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [failedRetry, setFailedRetry] = useState(null);
  const [conflict, setConflict] = useState(null);
  const loadControllerRef = useRef(null);
  const loadRequestRef = useRef(0);
  const submitLockRef = useRef(false);

  async function loadTasks() {
    const requestId = ++loadRequestRef.current;

    if (loadControllerRef.current) {
      loadControllerRef.current.abort();
    }

    const controller = new AbortController();
    loadControllerRef.current = controller;

    setLoading(true);
    setLoadError("");

    try {
      const res = await fetch("/tasks", { signal: controller.signal });
      if (!res.ok) throw new Error(`Could not load tasks (${res.status})`);

      const nextTasks = await res.json();

      if (requestId === loadRequestRef.current) {
        setTasks(nextTasks);
        setLoadError("");
      }
    } catch (err) {
      if (err.name === "AbortError") return;

      if (requestId === loadRequestRef.current) {
        setLoadError(err.message);
      }
    } finally {
      if (requestId === loadRequestRef.current) {
        setLoading(false);
        loadControllerRef.current = null;
      }
    }
  }

  useEffect(() => {
    loadTasks();

    return () => {
      loadRequestRef.current += 1;
      loadControllerRef.current?.abort();
    };
  }, []);

  async function handleAdd(e) {
    e.preventDefault();

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Title is required. Enter a title, not just spaces.");
      return;
    }

    if (submitLockRef.current) return;

    submitLockRef.current = true;
    setError("");
    setSubmitting(true);

    const idempotencyKey = crypto.randomUUID();

    try {
      const res = await fetch("/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({ title: cleanTitle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);

      setTasks((prev) => {
        if (prev.some((task) => task.id === data.id)) return prev;
        return [...prev, data];
      });
      setTitle("");
    } catch (err) {
      setError(`Could not save the task: ${err.message}. Your draft was kept.`);
      await loadTasks();
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleSeedSamples() {
    setError("");
    setSubmitting(true);
    try {
      const created = [];
      for (const sampleTitle of SAMPLE_TITLES) {
        const res = await fetch("/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: sampleTitle }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
        created.push(data);
      }
      setTasks((prev) => [...prev, ...created]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id, nextStatus, overrideVersion) {
    const existing = tasks.find((t) => t.id === id);
    const versionToSend = overrideVersion ?? existing?.version;

    setError("");
    setFailedRetry(null);
    setSavingId(id);

    try {
      const res = await fetch(`/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, version: versionToSend }),
      });
      const data = await res.json();

      if (res.status === 409 && data.current) {
        setConflict({
          id,
          attemptedStatus: nextStatus,
          attemptedVersion: versionToSend,
          current: data.current,
        });
        return;
      }

      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);

      setTasks((prev) => prev.map((t) => (t.id === id ? data : t)));
      if (conflict?.id === id) {
        setConflict(null);
      }
    } catch (err) {
      setError(
        `Could not update task #${id} to "${nextStatus}": ${err.message}. Kept last saved status.`
      );
      setFailedRetry({ id, status: nextStatus, version: versionToSend });
    } finally {
      setSavingId(null);
    }
  }

  function handleAcceptServerRow() {
    if (!conflict) return;
    setTasks((prev) =>
      prev.map((t) => (t.id === conflict.id ? conflict.current : t))
    );
    setConflict(null);
  }

  async function handleOverwriteWithChoice() {
    if (!conflict) return;
    const { id, attemptedStatus, current } = conflict;
    setTasks((prev) => prev.map((t) => (t.id === id ? current : t)));
    await handleStatusChange(id, attemptedStatus, current.version);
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
      if (conflict?.id === id) {
        setConflict(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  const filteredTasks =
    statusFilter === "All"
      ? tasks
      : tasks.filter((t) => t.status === statusFilter);
  const visibleTasks = reversed ? [...filteredTasks].reverse() : filteredTasks;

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
          <p className="eyebrow">Full Stack • Day 005 • Pending Saves</p>
          <h1 className="board-title">Task Board</h1>
          <p className="board-subtitle">
            Saves wait for the server response, then use the stored task ID to keep cards reliable.
          </p>
        </div>

        <div className="header-pills">
          <span className="order-pill">WAL · STRICT · v#</span>
          <span className="order-pill">
            {reversed ? "Newest ID first" : "Oldest ID first"}
          </span>
        </div>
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

      <form className="composer-card" onSubmit={handleAdd} aria-busy={submitting}>
        <label className="task-label" htmlFor="task-title">
          Task title
        </label>
        <input
          id="task-title"
          className="task-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter a task title (e.g. Draft landing page)"
          disabled={submitting}
          aria-describedby="task-title-help"
        />
        <span id="task-title-help" className="visually-hidden">
          Titles containing only spaces cannot be saved.
        </span>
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

      <div className="filter-bar" role="tablist" aria-label="Filter tasks by status">
        {["All", ...STATES].map((state) => (
          <button
            key={state}
            type="button"
            role="tab"
            aria-selected={statusFilter === state}
            className={`filter-chip ${statusFilter === state ? "active" : ""}`}
            onClick={() => setStatusFilter(state)}
          >
            {state}
          </button>
        ))}
      </div>

      {loadError && (
        <section className="load-error-banner" role="alert" aria-live="assertive">
          <div>
            <strong>Could not load tasks</strong>
            <p>{loadError}</p>
          </div>
          <button
            className="btn btn-primary"
            type="button"
            onClick={loadTasks}
            disabled={loading}
          >
            {loading ? "Retrying..." : "Retry"}
          </button>
        </section>
      )}

      {conflict && (
        <section className="conflict-banner" role="alert" aria-live="assertive">
          <div className="conflict-header">
            <span className="conflict-badge">409 Conflict</span>
            <strong>
              Task #{conflict.id} (&ldquo;{conflict.current.title}&rdquo;) changed in another tab
            </strong>
          </div>
          <p className="conflict-detail">
            You tried to move from <code>v{conflict.attemptedVersion}</code> to{" "}
            <strong>{conflict.attemptedStatus}</strong>, but SQLite already saved{" "}
            <strong>{conflict.current.status}</strong> at <code>v{conflict.current.version}</code>.
          </p>
          <div className="conflict-actions">
            <button
              className="btn btn-primary"
              type="button"
              onClick={handleAcceptServerRow}
            >
              Keep Latest ({conflict.current.status} · v{conflict.current.version})
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              disabled={savingId === conflict.id}
              onClick={handleOverwriteWithChoice}
            >
              Overwrite as {conflict.attemptedStatus} (v{conflict.current.version} → v
              {conflict.current.version + 1})
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => setConflict(null)}
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      {error && (
        <div className="alert-banner" role="alert">
          <span>{error}</span>
          <div className="alert-actions">
            {failedRetry && (
              <button
                className="btn btn-primary"
                type="button"
                onClick={() =>
                  handleStatusChange(
                    failedRetry.id,
                    failedRetry.status,
                    failedRetry.version
                  )
                }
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

      {loadError ? null : loading ? (
        <div className="empty-state">Loading tasks from SQLite...</div>
      ) : visibleTasks.length === 0 ? (
        <div className="empty-state">
          {tasks.length === 0 ? (
            <>
              <p>
                No tasks in the database yet. Add <strong>Draft landing page</strong> above or
                seed the 3 sample tasks to test duplicate titles and versions.
              </p>
              <button
                className="btn btn-primary empty-seed-btn"
                type="button"
                disabled={submitting}
                onClick={handleSeedSamples}
              >
                {submitting ? "Seeding..." : "Seed 3 Sample Tasks"}
              </button>
            </>
          ) : (
            <p>
              No tasks match the <strong>{statusFilter}</strong> filter.
            </p>
          )}
        </div>
      ) : (
        <ul className="task-list">
          {visibleTasks.map((t) => {
            const busy = savingId === t.id;
            const isConflicted = conflict?.id === t.id;
            return (
              <li
                className={`task-card ${isConflicted ? "task-card-conflict" : ""}`}
                key={t.id}
              >
                <div className="task-main">
                  <div className="task-badges">
                    <span className="task-id">ID #{t.id}</span>
                    <span className="task-version" title="Optimistic lock version">
                      v{t.version ?? 1}
                    </span>
                  </div>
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
