import path from 'node:path';

export const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR || './storage');
export const SESSIONS_DIR = path.join(STORAGE_DIR, 'sessions');
export const MEDIA_DIR = path.join(STORAGE_DIR, 'media');

export function jwtSecret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error('JWT_SECRET ausente ou curto demais (.env)');
  return new TextEncoder().encode(s);
}
