// Builds a safe WhatsApp wa.me link from a phone number (only digits).
// Returns null if the number is empty or too short.
export function whatsappLink(phone, itemTitle = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 7) return null;
  const text = itemTitle ? `?text=${encodeURIComponent(`Hi! Reaching out about "${itemTitle}" on BorrowBox.`)}` : '';
  return `https://wa.me/${digits}${text}`;
}

export function isValidPhoneInput(value) {
  if (!value || !String(value).trim()) return true;
  const cleaned = String(value).replace(/[\s()-]/g, '');
  return /^\+?[1-9]\d{6,14}$/.test(cleaned);
}
