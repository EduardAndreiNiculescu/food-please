// Cererile către server (aceeași adresă). Ceasul serverului vine în antetul X-Now,
// ca numărătorile din panou să meargă și după „sari +5 min”.

let offset = 0;

export const serverNow = (): number => Date.now() + offset;

export function setServerNow(now: number): void {
  if (Number.isFinite(now) && now > 0) offset = now - Date.now();
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new ApiError(0, 'network', 'Nu ajung la server. Verifică rețeaua.');
  }
  const now = Number(res.headers.get('X-Now'));
  if (now) setServerNow(now);
  const data = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'error', data?.message ?? `Eroare ${res.status}`);
  return data as T;
}

export const get = <T>(path: string) => api<T>('GET', path);
export const post = <T>(path: string, body: unknown = {}) => api<T>('POST', path, body);
