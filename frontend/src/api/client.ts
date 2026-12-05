export class ApiError extends Error {
  status: number;

  constructor(status: number, message = 'İstek tamamlanamadı.') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new ApiError(response.status);
  }

  return response.json() as Promise<T>;
}

export async function readJsonResponse<T>(
  response: Response,
  fallbackMessage = 'Bilgilerini kontrol edip tekrar dene.',
): Promise<T> {
  const data = await response.json();
  if (!response.ok) {
    const message = typeof data.detail === 'string' ? data.detail : fallbackMessage;
    throw new ApiError(response.status, message);
  }

  return data as T;
}

export async function mutateJson<T>(
  url: string,
  method: 'POST' | 'PUT' | 'DELETE',
  body: object | undefined,
  csrf: string | null,
): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: 'same-origin',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf ?? '' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (response.status === 204) {
    return undefined as T;
  }

  return readJsonResponse<T>(response);
}
