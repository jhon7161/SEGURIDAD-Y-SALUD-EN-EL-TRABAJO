import { apiUrl } from './supabase';

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export const salesContactEmail = import.meta.env.VITE_SALES_EMAIL?.trim() || null;

export function queryErrorCode(error: unknown): string | null {
  if (!error || typeof error !== 'object' || !('data' in error)) return null;
  const data = (error as { data?: unknown }).data;
  if (!data || typeof data !== 'object' || !('error' in data)) return null;
  const apiError = (data as ApiErrorPayload).error;
  return apiError?.code ?? null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(
    message: string,
    status: number,
    code = 'api_error',
    details: unknown = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Ocurrió un error inesperado. Intenta de nuevo.';
}

export function queryErrorMessage(
  error: unknown,
  fallback = 'Ocurrió un error inesperado. Intenta de nuevo.',
): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === 'object' && 'error' in data) {
      const apiError = (data as ApiErrorPayload).error;
      if (apiError?.message) return apiError.message;
    }
    return fallback;
  }
  return errorMessage(error);
}

export async function apiFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    let payload: ApiErrorPayload = {};
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      // La respuesta no era JSON; se usa el mensaje genérico.
    }

    throw new ApiError(
      payload.error?.message ?? `La API respondió ${response.status}`,
      response.status,
      payload.error?.code,
      payload.error?.details,
    );
  }

  return (await response.json()) as T;
}
