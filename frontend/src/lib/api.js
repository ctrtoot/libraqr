const configuredApiUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const BASE = configuredApiUrl.endsWith('/api') ? configuredApiUrl : `${configuredApiUrl}/api`;
const IS_REMOTE_API = /^https?:\/\//i.test(BASE) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(BASE);
let wakeUpPromise = null;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForRemoteBackend() {
  if (!IS_REMOTE_API) return false;
  if (!wakeUpPromise) {
    wakeUpPromise = (async () => {
      const deadline = Date.now() + 55000;
      while (Date.now() < deadline) {
        try {
          const res = await fetch(`${BASE}/health`, { cache: 'no-store' });
          if (res.ok) return true;
        } catch {
          // Backend is still waking up (Render Free 503 without CORS) or unreachable.
        }
        await sleep(3000);
      }
      return false;
    })().finally(() => { wakeUpPromise = null; });
  }
  return wakeUpPromise;
}

export class ApiError extends Error { constructor(message, status) { super(message); this.status = status; } }
export async function api(path, options = {}) {
  const token = localStorage.getItem('libraqr_token');
  const requestInit = {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
  };
  const send = () => fetch(`${BASE}${path}`, requestInit);
  let response;
  try {
    response = await send();
    if (IS_REMOTE_API && [502, 503, 504].includes(response.status) && !path.includes('/health')) {
      if (await waitForRemoteBackend()) response = await send();
    }
  } catch {
    if (!path.includes('/health') && await waitForRemoteBackend()) {
      try { response = await send(); } catch { throw new ApiError('Không kết nối được Backend. Hãy kiểm tra ASP.NET Core API đang chạy.', 0); }
    } else {
      throw new ApiError('Không kết nối được Backend. Hãy kiểm tra ASP.NET Core API đang chạy.', 0);
    }
  }
  if (response.status === 401 && !path.includes('/auth/login')) {
    localStorage.removeItem('libraqr_token'); localStorage.removeItem('libraqr_user');
    window.dispatchEvent(new Event('libraqr-unauthorized'));
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body.message || body.title || (response.status === 401 ? 'Email hoặc mật khẩu không đúng.' : `Lỗi API ${response.status}`), response.status);
  }
  if (response.status === 204) return null;
  return response.json();
}
export const get = (path) => api(path);
export const post = (path, body) => api(path, { method: 'POST', body });
export const put = (path, body) => api(path, { method: 'PUT', body });
export const patch = (path, body) => api(path, { method: 'PATCH', body });
export const del = (path) => api(path, { method: 'DELETE' });
export const dateVN = (date) => date ? new Date(date).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
export const statusVN = { Available: 'Có sẵn', Borrowed: 'Đang mượn', Returned: 'Đã trả', Maintenance: 'Bảo trì', Lost: 'Thất lạc' };
export function exportCsv(rows, name) {
  if (!rows?.length) return;
  const keys = Object.keys(rows[0]); const esc = val => '"' + String(val ?? '').replaceAll('"','""') + '"';
  const csv = '\ufeff' + [keys.join(','), ...rows.map(row => keys.map(k => esc(row[k])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
