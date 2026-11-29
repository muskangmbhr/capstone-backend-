export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('parkeasy_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const BASE = import.meta.env.VITE_API_URL || '';
  const res = await fetch(`${BASE}/api${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Request failed');
  }
  return data;
}
