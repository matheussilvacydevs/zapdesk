import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { COOKIE, signSession } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    return await login(req);
  } catch (e) {
    console.error('[login]', e);
    return NextResponse.json({ error: `Erro no servidor: ${(e as Error).message}` }, { status: 500 });
  }
}

async function login(req: Request) {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() }, include: { company: true } });
  if (!user || !user.active || !(await bcrypt.compare(parsed.data.password, user.passwordHash)))
    return NextResponse.json({ error: 'E-mail ou senha incorretos' }, { status: 401 });
  if (!user.companyId || (user.company && !user.company.active && user.role !== 'SUPERADMIN'))
    return NextResponse.json({ error: 'Empresa inativa' }, { status: 403 });
  const token = await signSession({ userId: user.id, companyId: user.companyId, role: user.role, name: user.name });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7, secure: process.env.COOKIE_SECURE === 'true' });
  return res;
}
