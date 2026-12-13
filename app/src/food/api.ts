// Cererile către serverul Nibiru Food din rețeaua locală. Timeout scurt, erori clare.
import { useFood } from './store';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(method: 'GET' | 'POST', path: string, body?: unknown, timeoutMs = 6000): Promise<T> {
  const base = useFood.getState().serverUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}/api${path}`, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const now = Number(res.headers.get('x-now'));
    if (now > 0) useFood.setState({ serverOffset: now - Date.now() });
    const data = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null;
    if (!res.ok) throw new ApiError(res.status, data?.error ?? 'error', data?.message ?? `Eroare ${res.status}`);
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const lang = useFood.getState().lang;
    throw new ApiError(0, 'network', lang === 'en' ? 'Cannot reach the server.' : 'Nu ajung la server.');
  } finally {
    clearTimeout(timer);
  }
}

export const get = <T>(path: string, timeoutMs?: number) => api<T>('GET', path, undefined, timeoutMs);
export const post = <T>(path: string, body: unknown = {}, timeoutMs?: number) => api<T>('POST', path, body, timeoutMs);
