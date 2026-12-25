import api from './client.js';

export const fetchConversations = () => api.get('/conversations').then((r) => r.data.data.conversations);
export const fetchUnreadMessagesCount = () => api.get('/conversations/unread-count').then((r) => r.data.data.count);
export const startConversation = (itemId, requestId = null) =>
  api.post('/conversations', { itemId, ...(requestId ? { requestId } : {}) }).then((r) => r.data.data.conversation);
export const fetchMessages = (conversationId, after = null) =>
  api.get(`/conversations/${conversationId}/messages`, { params: after ? { after } : {} }).then((r) => r.data.data);
export const sendMessage = (conversationId, text) =>
  api.post(`/conversations/${conversationId}/messages`, { text }).then((r) => r.data.data.message);
export const markConversationRead = (conversationId) =>
  api.patch(`/conversations/${conversationId}/read`).then((r) => r.data.data);
export const reportConversation = (conversationId, payload) =>
  api.post(`/conversations/${conversationId}/report`, payload).then((r) => r.data.data.report);
