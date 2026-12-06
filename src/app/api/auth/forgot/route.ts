import { NextResponse } from 'next/server';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { emailConfigured, sendEmail } from '@/server/email';

const hits = new Map<string, number[]>();
const limited = (k: string) => {
  const now = Date.now();
  const l = (hits.get(k) ?? []).filter((t) => now - t < 3600_000);
  l.push(now);
  hits.set(k, l);
  return l.length > 5;
};

/** Pede o link de redefinição. Sempre responde igual, para não revelar quais e-mails existem. */
export async function POST(req: Request) {
  const parsed = z.object({ email: z.string().trim().email() }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'E-mail inválido' }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  if (limited(ip) || limited(email)) return NextResponse.json({ error: 'Muitas tentativas. Tente mais tarde.' }, { status: 429 });
  if (!(await emailConfigured())) return NextResponse.json({ error: 'A recuperação por e-mail ainda não está disponível. Peça ao administrador da sua empresa para trocar sua senha.' }, { status: 503 });

  const user = await prisma.user.findUnique({ where: { email } });
  if (user?.active) {
    const token = randomBytes(32).toString('base64url');
    await prisma.passwordReset.create({ data: { userId: user.id, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3600_000) } });
    const origin = process.env.APP_URL || new URL(req.url).origin;
    await sendEmail({
      to: user.email,
      subject: 'Redefinir sua senha do ZapDesk',
      text: `Olá, ${user.name.split(' ')[0]}!\n\nRecebemos um pedido para redefinir a sua senha. Use o link abaixo (vale por 1 hora):\n\n${origin}/redefinir-senha?token=${token}\n\nSe não foi você, ignore este e-mail. Sua senha continua a mesma.`,
    }).catch((e) => console.error('[forgot]', e));
  }
  return NextResponse.json({ ok: true });
}
