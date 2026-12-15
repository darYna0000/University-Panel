const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function httpGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_BASE_URL не налаштовано в середовищі.');
  }

  const normalizedBase = API_BASE_URL.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  const response = await fetch(`${normalizedBase}${normalizedPath}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw new ApiError(
      `Помилка сервера: ${response.status} ${response.statusText}`,
      response.status
    );
  }

  return (await response.json()) as T;
}