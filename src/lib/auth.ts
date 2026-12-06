import { cookies } from 'next/headers';
import type { Role } from '@prisma/client';
import { validateSession } from './session-check';
import { COOKIE, verifyToken } from './token';

export * from './token';
export { validateSession };

export async function getSession() {
  const c = await cookies();
  return validateSession(await verifyToken(c.get(COOKIE)?.value));
}

export const isGlobalAdmin = (role: Role) => role === 'SUPERADMIN';
export const isManager = (role: Role) => role === 'ADMIN' || role === 'SUPERADMIN' || role === 'SUPERVISOR';
export const isAdmin = (role: Role) => role === 'ADMIN' || role === 'SUPERADMIN';

export const SESSION_COOKIE_OPTS = { httpOnly: true, sameSite: 'lax' as const, path: '/', maxAge: 60 * 60 * 24 * 7, secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production' };
