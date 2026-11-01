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
  if (!response.ok) throw new ApiError(response.status);
  return response.json() as Promise<T>;
}
