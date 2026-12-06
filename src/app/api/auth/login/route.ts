import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { DEMO_COMPANY_ID } from '@/lib/demo';
import { refreshDemo } from '@/server/demo';
import { COOKIE, SESSION_COOKIE_OPTS, signSession } from '@/lib/auth';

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
  let companyId = user.companyId;
  if (user.role === 'SUPERADMIN') {
    // administrador global: entra na própria empresa ou, se não tiver, na primeira cadastrada
    companyId ??= (await prisma.company.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } }))?.id ?? null;
    if (!companyId) return NextResponse.json({ error: 'Nenhuma empresa cadastrada ainda' }, { status: 400 });
  } else if (user.company?.pending) {
    return NextResponse.json({ error: 'Seu cadastro está em análise. Avisaremos pelo WhatsApp assim que for liberado.' }, { status: 403 });
  } else if (!companyId || !user.company?.active) {
    return NextResponse.json({ error: 'Empresa suspensa. Fale com o suporte.' }, { status: 403 });
  }
  if (companyId === DEMO_COMPANY_ID) await refreshDemo(prisma).catch((e) => console.error('[demo]', e));
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const token = await signSession({ userId: user.id, companyId, role: user.role, name: user.name, sv: user.sessionVersion });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, token, SESSION_COOKIE_OPTS);
  return res;
}
