import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { PLANS, planById } from '@/lib/plans';
import { isValidDoc } from '@/lib/utils';
import { COOKIE, SESSION_COOKIE_OPTS, signSession } from '@/lib/auth';
import { getPlatform } from '@/server/platform';

// limite simples por IP (por instância) contra abuso
const hits = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
}

const schema = z.object({
  company: z.string().trim().min(2, 'Informe o nome da empresa').max(120),
  document: z.string({ message: 'Informe o CPF ou CNPJ' }).trim().refine((v) => isValidDoc(v.replace(/\D/g, '')), 'CPF ou CNPJ inválido'),
  terms: z.literal(true, { message: 'É preciso aceitar os Termos de Uso e a Política de Privacidade' }),
  name: z.string().trim().min(2, 'Informe seu nome').max(80),
  phone: z.string().trim().refine((v) => v.replace(/\D/g, '').length >= 10, 'WhatsApp inválido (com DDD)'),
  email: z.string().trim().email('E-mail inválido'),
  password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(100),
  plan: z.enum(PLANS.map((p) => p.id) as [string, ...string[]]),
  website: z.string().optional(), // armadilha para robôs: fica escondido
});

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  if (tooMany(ip)) return NextResponse.json({ error: 'Muitas tentativas. Tente novamente mais tarde.' }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos' }, { status: 400 });
  const b = parsed.data;
  if (b.website) return NextResponse.json({ ok: true }); // robô
  const email = b.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } }))
    return NextResponse.json({ error: 'Este e-mail já tem cadastro. Faça login.' }, { status: 409 });
  const plan = planById(b.plan)!;
  const { billing } = await getPlatform(true);
  const approval = billing.requireApproval;
  const now = new Date();
  const company = await prisma.company.create({
    data: {
      name: b.company,
      document: b.document.replace(/\D/g, ''),
      phone: b.phone.replace(/\D/g, ''),
      plan: plan.id,
      maxUsers: plan.maxUsers,
      maxConnections: plan.maxConnections,
      // com aprovação manual o teste começa a contar quando o cadastro é aprovado
      active: !approval,
      pending: approval,
      billingStatus: 'TRIAL',
      trialEndsAt: approval ? null : new Date(+now + billing.trialDays * 864e5),
      notes: `Cadastro pelo site em ${now.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · plano ${plan.name} · aceitou os termos`,
      users: { create: { name: b.name, email, role: 'ADMIN', passwordHash: await bcrypt.hash(b.password, 10) } },
      queues: { create: [{ name: 'Financeiro', color: '#16a34a' }, { name: 'Suporte Técnico', color: '#2563eb' }, { name: 'Comercial', color: '#f59e0b' }] },
    },
    include: { users: true },
  });
  if (approval) return NextResponse.json({ ok: true, pending: true });
  // sem aprovação: já entra no painel
  const u = company.users[0];
  await prisma.user.update({ where: { id: u.id }, data: { lastLoginAt: now } });
  const res = NextResponse.json({ ok: true, pending: false, trialDays: billing.trialDays });
  res.cookies.set(COOKIE, await signSession({ userId: u.id, companyId: company.id, role: u.role, name: u.name, sv: u.sessionVersion }), SESSION_COOKIE_OPTS);
  return res;
}
