export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api' + path, {
      ...options,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new ApiError(
      'Unable to connect. Check your connection and try again.',
      0,
    );
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (
      response.status === 401 &&
      path !== '/auth/login' &&
      path !== '/auth/me'
    )
      window.dispatchEvent(new Event('session-expired'));
    throw new ApiError(
      body?.error?.message ?? 'The request could not be completed.',
      response.status,
      body?.error?.fields,
    );
  }
  return body as T;
}
export const send = (method: string, data: unknown): RequestInit => ({
  method,
  body: JSON.stringify(data),
});
export const params = (values: Record<string, string | number>) => {
  const q = new URLSearchParams();
  Object.entries(values).forEach(([k, v]) => {
    if (v !== '') q.set(k, String(v));
  });
  return q.toString();
};
