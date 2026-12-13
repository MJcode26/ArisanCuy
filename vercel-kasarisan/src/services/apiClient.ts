export interface AppUser {
  uid: string;
  username: string;
  displayName: string;
  email: string;
}

// Optional bearer token kept strictly in JS memory (paired with HttpOnly session cookie)
let inMemoryToken: string | null = null;

export function setInMemoryAuthToken(token: string | null) {
  inMemoryToken = token;
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    throw new Error(data?.error || `Permintaan gagal (${res.status})`);
  }

  return data as T;
}
