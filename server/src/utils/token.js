import jwt from 'jsonwebtoken';

export function signToken(id, remember = false) {
  const expiresIn = remember ? '30d' : process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn });
}
