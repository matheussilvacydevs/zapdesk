import path from 'node:path';

export const STORAGE_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || './storage');
export const SESSIONS_DIR = path.join(STORAGE_DIR, 'sessions');
export const MEDIA_DIR = path.join(STORAGE_DIR, 'media');

export function jwtSecret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error('variável JWT_SECRET não configurada (mín. 16 caracteres)');
  return new TextEncoder().encode(s);
}
