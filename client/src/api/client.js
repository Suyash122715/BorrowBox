import axios from 'axios';

// One axios instance for the whole app: the base URL comes from env, never hardcoded in pages.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const TOKEN_KEY = 'borrowbox_token';

// Browser storage can throw (private windows, blocked cookies), so every access is guarded.
// If storage is unavailable the token lives in memory for this tab only.
let memoryToken = null;
const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };

export const getToken = () => safe(() => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY), null) || memoryToken;
export function saveToken(token, remember) {
  clearToken();
  memoryToken = token;
  safe(() => (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token));
}
export function clearToken() {
  memoryToken = null;
  safe(() => { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); });
}

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired or revoked session anywhere in the app logs the user out via an event.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && getToken()) window.dispatchEvent(new Event('auth:expired'));
    return Promise.reject(err);
  }
);

// Normalises axios errors into { message, fields } for forms and toasts.
export function parseError(err) {
  if (!err.response) return { message: 'Cannot reach the server. Check your connection and try again.', fields: {} };
  return { message: err.response.data?.message || 'Something went wrong', fields: err.response.data?.errors || {} };
}

export default api;
