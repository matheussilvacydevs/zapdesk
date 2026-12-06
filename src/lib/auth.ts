import { cookies } from 'next/headers';
import type { Role } from '@prisma/client';
import { COOKIE, verifyToken } from './token';

export * from './token';

export async function getSession() {
  const c = await cookies();
  return verifyToken(c.get(COOKIE)?.value);
}

export const isManager = (role: Role) => role === 'ADMIN' || role === 'SUPERADMIN' || role === 'SUPERVISOR';
export const isAdmin = (role: Role) => role === 'ADMIN' || role === 'SUPERADMIN';
