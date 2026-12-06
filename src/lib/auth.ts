import { cookies } from 'next/headers';
import type { Role } from '@prisma/client';
import { COOKIE, verifyToken } from './token';

export * from './token';

export async function getSession() {
  const c = await cookies();
  const s = await verifyToken(c.get(COOKIE)?.value);
  // token de socket não vale como sessão do painel
  return s && (s as { typ?: string }).typ !== 'socket' ? s : null;
}

export const isManager = (role: Role) => role === 'ADMIN' || role === 'SUPERADMIN' || role === 'SUPERVISOR';
export const isAdmin = (role: Role) => role === 'ADMIN' || role === 'SUPERADMIN';
