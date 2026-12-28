import { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';
import Board from './components/Board.jsx';
import DeleteConfirmation from './components/DeleteConfirmation.jsx';
import ErrorMessage from './components/ErrorMessage.jsx';
import Loading from './components/Loading.jsx';
import Navbar from './components/Navbar.jsx';
import StatusFilter from './components/StatusFilter.jsx';
import TaskForm from './components/TaskForm.jsx';
import {
  createTask,
  deleteTask,
  fetchTasks,
  updateTaskStatus,
} from './services/taskService.js';

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [bannerError, setBannerError] = useState('');
  const [apiStatus, setApiStatus] = useState('checking');

  const loadTasks = useCallback(async () => {
    setIsLoading(true);
    setBannerError('');
    setApiStatus('checking');

    try {
      const data = await fetchTasks();
      setTasks(Array.isArray(data) ? data : []);
      setApiStatus('online');
    } catch (error) {
      setBannerError(error.message || 'Failed to load tasks.');
      setApiStatus(error.isNetworkError ? 'offline' : 'online');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;

    fetchTasks()
      .then((data) => {
        if (ignore) return;
        setTasks(Array.isArray(data) ? data : []);
        setApiStatus('online');
      })
      .catch((error) => {
        if (ignore) return;
        setBannerError(error.message || 'Failed to load tasks.');
        setApiStatus(error.isNetworkError ? 'offline' : 'online');
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  const counts = useMemo(() => {
    const summary = {
      total: tasks.length,
      'To do': 0,
      'In progress': 0,
      Done: 0,
    };

    for (const task of tasks) {
      if (Object.hasOwn(summary, task.status)) {
        summary[task.status] += 1;
      }
    }

    return summary;
  }, [tasks]);

  async function handleCreateTask(title) {
    setIsSubmitting(true);
    setBannerError('');

    try {
      const savedTask = await createTask(title);
      setTasks((prev) => [savedTask, ...prev]);
      setApiStatus('online');
      return { ok: true };
    } catch (error) {
      const message = error.message || 'Failed to save task.';
      if (error.isNetworkError) {
        setApiStatus('offline');
        setBannerError(message);
      }
      return { ok: false, error: message };
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusChange(taskId, nextStatus) {
    setUpdatingTaskId(taskId);
    setBannerError('');

    try {
      const updatedTask = await updateTaskStatus(taskId, nextStatus);
      setTasks((prev) => prev.map((item) => (item.id === taskId ? updatedTask : item)));
      setApiStatus('online');
    } catch (error) {
      setBannerError(error.message || 'Failed to update task status.');
      if (error.isNetworkError) {
        setApiStatus('offline');
      }
    } finally {
      setUpdatingTaskId(null);
    }
  }

  function handleRequestDelete(task) {
    setDeleteError('');
    setTaskToDelete(task);
  }

  function handleCancelDelete() {
    if (isDeleting) return;
    setDeleteError('');
    setTaskToDelete(null);
  }

  async function handleConfirmDelete(taskId) {
    setIsDeleting(true);
    setDeleteError('');

    try {
      await deleteTask(taskId);
      setTasks((prev) => prev.filter((item) => item.id !== taskId));
      setTaskToDelete(null);
      setApiStatus('online');
    } catch (error) {
      setDeleteError(error.message || 'Failed to delete task.');
      if (error.isNetworkError) {
        setApiStatus('offline');
      }
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="app-shell">
      <Navbar totalCount={counts.total} apiStatus={apiStatus} />

      <main className="main-content">
        <TaskForm onCreateTask={handleCreateTask} isSubmitting={isSubmitting} />

        <div className="toolbar">
          <StatusFilter
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            counts={counts}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadTasks}
            disabled={isLoading}
          >
            Refresh
          </button>
        </div>

        <ErrorMessage
          message={bannerError}
          onRetry={loadTasks}
          onDismiss={() => setBannerError('')}
        />

        {isLoading ? (
          <Loading />
        ) : (
          <Board
            tasks={tasks}
            activeFilter={activeFilter}
            updatingTaskId={updatingTaskId}
            onStatusChange={handleStatusChange}
            onRequestDelete={handleRequestDelete}
            onClearFilter={() => setActiveFilter('All')}
          />
        )}
      </main>

      <DeleteConfirmation
        task={taskToDelete}
        isDeleting={isDeleting}
        error={deleteError}
        onCancel={handleCancelDelete}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
