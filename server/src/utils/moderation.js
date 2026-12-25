// Simple, explainable moderation guard for chat messages.
// Keeps the college project free of paid APIs and easy to explain in a viva.

const BLOCKED_WORDS = [
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'idiot', 'scam', 'fraud',
  'motherfucker', 'dick', 'pussy', 'cunt', 'slut', 'whore',
];

const WORD_REGEX = new RegExp(`\\b(${BLOCKED_WORDS.join('|')})\\b`, 'i');

// Detects obvious off-platform spam dumps (e.g. repeated promo links or mass numbers).
const SPAM_LINK_REGEX = /(https?:\/\/\S+.*){3,}/i;
const PHONE_FLOOD_REGEX = /(\+?\d[\d\s-]{8,}\d.*){2,}/;

/**
 * Returns { ok: true } or { ok: false, reason: string }.
 */
export function checkMessageContent(text) {
  const clean = String(text || '').trim();
  if (!clean) return { ok: false, reason: 'Message cannot be empty' };
  if (clean.length > 1000) return { ok: false, reason: 'Message can be at most 1000 characters' };
  if (WORD_REGEX.test(clean)) {
    return { ok: false, reason: 'Please keep messages respectful. Offensive language is not allowed.' };
  }
  if (SPAM_LINK_REGEX.test(clean)) {
    return { ok: false, reason: 'Please do not send multiple links in a single message.' };
  }
  if (PHONE_FLOOD_REGEX.test(clean)) {
    return {
      ok: false,
      reason: 'Please share phone numbers using your Profile contact settings instead of pasting multiple numbers.',
    };
  }
  return { ok: true };
}
