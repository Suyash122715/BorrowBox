import api from './client.js';

export const fetchItems = (params, signal) => api.get('/items', { params, signal }).then((r) => r.data);
export const fetchItem = (id) => api.get(`/items/${id}`).then((r) => r.data.data.item);
export const fetchMyItems = () => api.get('/items/mine').then((r) => r.data.data.items);
export const createItem = (form) => api.post('/items', form).then((r) => r.data.data.item);
export const updateItem = (id, form) => api.put(`/items/${id}`, form).then((r) => r.data.data.item);
export const deleteItem = (id) => api.delete(`/items/${id}`);
export const fetchStats = () => api.get('/stats').then((r) => r.data.data);
