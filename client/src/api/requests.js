import api from './client.js';

export const createRequest = (payload) => api.post('/requests', payload).then((r) => r.data.data.request);
export const fetchOutgoing = () => api.get('/requests/outgoing').then((r) => r.data.data.requests);
export const fetchIncoming = () => api.get('/requests/incoming').then((r) => r.data.data.requests);
export const changeStatus = (id, action) => api.patch(`/requests/${id}/status`, { action }).then((r) => r.data.data.request);
export const updateMeetup = (id, payload) => api.patch(`/requests/${id}/meetup`, payload).then((r) => r.data.data.request);
export const requestExtension = (id, payload) => api.post(`/requests/${id}/extend`, payload).then((r) => r.data.data.request);
export const decideExtension = (id, action) => api.patch(`/requests/${id}/extend`, { action }).then((r) => r.data.data.request);
export const saveConditionCheck = (id, formData) => api.post(`/requests/${id}/condition`, formData).then((r) => r.data.data.request);
