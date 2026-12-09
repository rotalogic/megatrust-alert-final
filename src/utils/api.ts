import { t } from '../i18n';
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Throws on network failure (plain Error) and on refusal (ApiError). */
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(45_000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) throw new ApiError(data?.error || t('Server tidak merespons (HTTP {status}).', { status: res.status }), res.status);
  return data as T;
}
