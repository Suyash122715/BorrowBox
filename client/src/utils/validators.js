// Client-side checks that mirror the server rules (the server remains the authority).
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateProfile(v) {
  const e = {};
  if (!v.name || v.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
  if (!v.college?.trim()) e.college = 'College is required';
  if (!v.department?.trim()) e.department = 'Department is required';
  if (!(Number(v.year) >= 1 && Number(v.year) <= 6)) e.year = 'Choose your year of study';
  return e;
}

export function validateRegister(v) {
  const e = validateProfile(v);
  if (!EMAIL.test(v.email || '')) e.email = 'Enter a valid email address';
  if (!v.password || v.password.length < 8) e.password = 'Password must be at least 8 characters';
  else if (!/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) e.password = 'Password needs a letter and a number';
  if (v.confirmPassword !== v.password) e.confirmPassword = 'Passwords do not match';
  return e;
}

export function validateImage(file) {
  if (!file) return '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Use a JPG, PNG or WebP image';
  if (file.size > 2 * 1024 * 1024) return 'Image must be under 2 MB';
  return '';
}
