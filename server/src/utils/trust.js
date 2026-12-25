// Basic, honest trust-signal helpers for BorrowBox.
// NOTE: Email domain checking is ONLY a lightweight allowlist check (not cryptographic
// inbox verification with OTP/magic links). We label this clearly in the UI and docs.

export function getAllowedDomains() {
  const raw = process.env.ALLOWED_EMAIL_DOMAINS || '';
  return raw
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

export function isCollegeDomainMatch(email) {
  const domains = getAllowedDomains();
  if (!domains.length || !email) return false;
  const domain = String(email).toLowerCase().split('@')[1] || '';
  return domains.some((d) => domain === d || domain.endsWith(`.${d}`));
}
