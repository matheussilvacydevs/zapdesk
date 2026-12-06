import { prisma } from '@/lib/prisma';
import { COOKIE, SESSION_COOKIE_OPTS, signSession } from '@/lib/auth';
import { HttpError, route } from '@/lib/api';
import { NextResponse } from 'next/server';

/** Administrador global "entra" numa empresa para configurar ou dar suporte. */
export const POST = route<{ id: string }>(async (_req, s, { id }) => {
  const c = await prisma.company.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!c) throw new HttpError(404, 'Empresa não encontrada');
  const u = await prisma.user.findUniqueOrThrow({ where: { id: s.userId }, select: { sessionVersion: true } });
  const res = NextResponse.json({ ok: true, company: c });
  res.cookies.set(COOKIE, await signSession({ userId: s.userId, companyId: c.id, role: s.role, name: s.name, sv: u.sessionVersion }), SESSION_COOKIE_OPTS);
  return res;
}, { roles: ['SUPERADMIN'] });
