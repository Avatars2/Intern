const API_BASE = '/api';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', isNetworkError = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.isNetworkError = isNetworkError;
  }
}

export async function apiRequest(path, options = {}) {
  const { headers, ...restOptions } = options;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      ...restOptions,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the server. Check that the Express API is running and retry.',
      { status: 0, code: 'NETWORK_ERROR', isNetworkError: true }
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    // Vite dev proxy returns 502/504 with non-JSON body when Express is stopped
    if (response.status >= 502 && !data?.error) {
      throw new ApiError(
        'Server is unavailable right now. Your changes were not saved — please retry once the server is running.',
        { status: response.status, code: 'SERVER_UNAVAILABLE', isNetworkError: true }
      );
    }

    throw new ApiError(
      data?.error || `Request failed with status ${response.status}.`,
      {
        status: response.status,
        code: data?.code || 'HTTP_ERROR',
        isNetworkError: false,
      }
    );
  }

  return data;
}
