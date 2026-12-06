import { ALL_PLANS } from '@/lib/plans';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';
import { getPlatform } from '@/server/platform';

const limit = z.number().int().min(1).max(10000).nullable();

export const PATCH = route<{ id: string }>(async (req, s, { id }) => {
  const b = z.object({
    name: z.string().min(1).optional(),
    document: z.string().optional(),
    active: z.boolean().optional(),
    maxUsers: limit.optional(),
    maxConnections: limit.optional(),
    notes: z.string().max(4000).optional(),
    plan: z.enum(ALL_PLANS.map((p) => p.id) as [string, ...string[]]).nullable().optional(),
    billingStatus: z.enum(['EXEMPT', 'TRIAL', 'ACTIVE', 'OVERDUE', 'CANCELED']).optional(),
    trialEndsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    paidUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  }).parse(await req.json());
  if (b.active === false && id === s.companyId) throw new HttpError(400, 'Entre em outra empresa antes de suspender esta');
  const before = await prisma.company.findUnique({ where: { id } });
  if (!before) throw new HttpError(404, 'Empresa não encontrada');
  const day = (d: string | null | undefined) => (d === undefined ? undefined : d ? new Date(`${d}T23:59:59-03:00`) : null);
  const data = { ...b, trialEndsAt: day(b.trialEndsAt), paidUntil: day(b.paidUntil) };
  // ativar também aprova um cadastro pendente; o teste grátis começa a contar agora
  if (b.active && before.pending) {
    Object.assign(data, { pending: false });
    if (before.billingStatus === 'TRIAL' && !before.trialEndsAt && b.trialEndsAt === undefined)
      Object.assign(data, { trialEndsAt: new Date(Date.now() + (await getPlatform()).billing.trialDays * 864e5) });
  }
  if (b.billingStatus === 'ACTIVE' || b.billingStatus === 'EXEMPT') Object.assign(data, { overdueSince: null });
  const c = await prisma.company.update({ where: { id }, data });
  // suspender derruba as sessões de quem é da empresa
  if (b.active === false) await prisma.user.updateMany({ where: { companyId: id, role: { not: 'SUPERADMIN' } }, data: { sessionVersion: { increment: 1 } } });
  return c;
}, { roles: ['SUPERADMIN'] });

export const DELETE = route<{ id: string }>(async (req, s, { id }) => {
  const { confirm } = z.object({ confirm: z.string() }).parse(await req.json().catch(() => ({})));
  const c = await prisma.company.findUnique({ where: { id } });
  if (!c) throw new HttpError(404, 'Empresa não encontrada');
  if (confirm !== c.name) throw new HttpError(400, 'Digite o nome exato da empresa para confirmar');
  if (id === s.companyId) throw new HttpError(400, 'Entre em outra empresa antes de excluir esta');
  if (await prisma.user.count({ where: { companyId: id, role: 'SUPERADMIN' } })) throw new HttpError(400, 'Há administradores globais vinculados a esta empresa');
  await prisma.company.delete({ where: { id } });
  return { ok: true };
}, { roles: ['SUPERADMIN'] });
