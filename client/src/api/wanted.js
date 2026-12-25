import api from './client.js';

export const fetchWanted = (params = {}) => api.get('/wanted', { params }).then((r) => r.data.data.posts);
export const createWanted = (payload) => api.post('/wanted', payload).then((r) => r.data.data.post);
export const closeWanted = (id) => api.delete(`/wanted/${id}`).then((r) => r.data.data.post);
export const respondToWanted = (id, itemId = null) =>
  api.post(`/wanted/${id}/respond`, itemId ? { itemId } : {}).then((r) => r.data.data);
