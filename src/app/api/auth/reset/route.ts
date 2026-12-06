import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  const parsed = z.object({ token: z.string().min(20), password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(100) }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos' }, { status: 400 });
  const r = await prisma.passwordReset.findUnique({ where: { tokenHash: createHash('sha256').update(parsed.data.token).digest('hex') } });
  if (!r || r.usedAt || r.expiresAt < new Date()) return NextResponse.json({ error: 'Link inválido ou expirado. Peça um novo.' }, { status: 400 });
  await prisma.$transaction([
    prisma.passwordReset.update({ where: { id: r.id }, data: { usedAt: new Date() } }),
    // troca a senha e derruba as sessões abertas
    prisma.user.update({ where: { id: r.userId }, data: { passwordHash: await bcrypt.hash(parsed.data.password, 10), sessionVersion: { increment: 1 } } }),
  ]);
  return NextResponse.json({ ok: true });
}
