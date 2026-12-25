import { describe, it, expect } from 'vitest';
import { whatsappLink, isValidPhoneInput } from './contact.js';

describe('contact helpers', () => {
  it('builds a wa.me link with digits only and optional encoded message', () => {
    expect(whatsappLink('+91 98765-43210', 'Calculator')).toBe(
      'https://wa.me/919876543210?text=Hi!%20Reaching%20out%20about%20%22Calculator%22%20on%20BorrowBox.'
    );
  });

  it('returns null for empty or invalid phone numbers', () => {
    expect(whatsappLink('')).toBeNull();
    expect(whatsappLink('123')).toBeNull();
  });

  it('validates optional phone input', () => {
    expect(isValidPhoneInput('')).toBe(true);
    expect(isValidPhoneInput('+919876543210')).toBe(true);
    expect(isValidPhoneInput('bad-number')).toBe(false);
  });
});
