import { API_URL } from '../api/client.js';

// Uploaded files are served from the API origin (API_URL without the trailing /api).
export const assetUrl = (path) => (path ? (/^(https?:|blob:|data:)/.test(path) ? path : API_URL.replace(/\/api\/?$/, '') + path) : '');
