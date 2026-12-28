import {
  ALLOWED_STATUSES,
  DEFAULT_STATUS,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from '../config/env.js';

export function validateTaskId(rawId) {
  const idText = String(rawId ?? '').trim();
  if (!/^\d+$/.test(idText)) {
    return { valid: false, error: 'Task ID must be a positive integer.' };
  }
  const id = Number(idText);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { valid: false, error: 'Task ID must be a positive integer.' };
  }
  return { valid: true, value: id };
}

export function validateTitle(rawTitle) {
  if (typeof rawTitle !== 'string') {
    return {
      valid: false,
      error: 'Title must be a non-empty text string.',
    };
  }

  const trimmed = rawTitle.trim();
  if (trimmed.length < TITLE_MIN_LENGTH) {
    return {
      valid: false,
      error: 'Title is required and cannot be blank or spaces only.',
    };
  }

  if (trimmed.length > TITLE_MAX_LENGTH) {
    return {
      valid: false,
      error: `Title must be ${TITLE_MAX_LENGTH} characters or fewer (currently ${trimmed.length}).`,
    };
  }

  return { valid: true, value: trimmed };
}

export function validateStatus(rawStatus) {
  if (typeof rawStatus !== 'string' || !ALLOWED_STATUSES.includes(rawStatus)) {
    return {
      valid: false,
      error: `Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`,
    };
  }
  return { valid: true, value: rawStatus };
}

export function validateCreateTaskPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  const titleCheck = validateTitle(body.title);
  if (!titleCheck.valid) {
    return { valid: false, error: titleCheck.error };
  }

  let status = DEFAULT_STATUS;
  if (body.status !== undefined) {
    const statusCheck = validateStatus(body.status);
    if (!statusCheck.valid) {
      return { valid: false, error: statusCheck.error };
    }
    status = statusCheck.value;
  }

  return {
    valid: true,
    value: {
      title: titleCheck.value,
      status,
    },
  };
}

export function validateUpdateTaskPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  const updates = {};

  if (body.status !== undefined) {
    const statusCheck = validateStatus(body.status);
    if (!statusCheck.valid) {
      return { valid: false, error: statusCheck.error };
    }
    updates.status = statusCheck.value;
  }

  if (body.title !== undefined) {
    const titleCheck = validateTitle(body.title);
    if (!titleCheck.valid) {
      return { valid: false, error: titleCheck.error };
    }
    updates.title = titleCheck.value;
  }

  if (Object.keys(updates).length === 0) {
    return {
      valid: false,
      error: 'Provide at least a valid status or title to update.',
    };
  }

  return { valid: true, value: updates };
}
