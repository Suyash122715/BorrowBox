import api from './client.js';

const data = (r) => r.data.data;

export const postReview = (payload) => api.post('/reviews', payload).then(data);
export const fetchUserProfile = (id) => api.get(`/users/${id}`).then((r) => ({ ...r.data.data }));

export const fetchSaved = () => api.get('/wishlist').then(data);
export const saveItem = (id) => api.post(`/wishlist/${id}`);
export const unsaveItem = (id) => api.delete(`/wishlist/${id}`);

export const fetchNotifications = () => api.get('/notifications').then(data);
export const fetchUnreadCount = () => api.get('/notifications/unread-count').then((r) => r.data.data.unread);
export const markNotificationRead = (id) => api.patch(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => api.patch('/notifications/read-all');

export const postReport = (payload) => api.post('/reports', payload).then(data);
export const fetchBlockedUsers = () => api.get('/users/me/blocked').then((r) => r.data.data.users);
export const blockUser = (id) => api.post(`/users/${id}/block`).then(data);
export const unblockUser = (id) => api.delete(`/users/${id}/block`).then(data);

export const admin = {
  stats: () => api.get('/admin/stats').then(data),
  users: (params) => api.get('/admin/users', { params }).then((r) => r.data),
  setSuspended: (id, suspended) => api.patch(`/admin/users/${id}/suspension`, { suspended }).then(data),
  items: (params) => api.get('/admin/items', { params }).then((r) => r.data),
  removeItem: (id) => api.delete(`/admin/items/${id}`),
  requests: (params) => api.get('/admin/requests', { params }).then((r) => r.data),
  reports: (params) => api.get('/admin/reports', { params }).then((r) => r.data),
  reviewReport: (id, payload) => api.patch(`/admin/reports/${id}`, payload).then(data),
};
