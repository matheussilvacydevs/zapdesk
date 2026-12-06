import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, route } from '@/lib/api';

export const GET = route(async (_req, s) => {
  const i = await prisma.erpIntegration.findUnique({ where: { companyId: s.companyId } });
  return i ? { ...i, token: i.token ? '••••••••' : '' } : null;
}, { roles: ADMINS });

export const PUT = route(async (req, s) => {
  const b = z.object({
    type: z.enum(['IXC', 'SGP', 'DEMO']),
    baseUrl: z.string().default(''),
    token: z.string().optional(),
    extra: z.record(z.string(), z.unknown()).default({}),
    active: z.boolean().default(true),
  }).parse(await req.json());
  const keepToken = !b.token || b.token === '••••••••';
  const data = { type: b.type, baseUrl: b.baseUrl.trim(), extra: b.extra as object, active: b.active, ...(keepToken ? {} : { token: b.token!.trim() }) };
  const i = await prisma.erpIntegration.upsert({ where: { companyId: s.companyId }, create: { companyId: s.companyId, ...data, token: data.token ?? '' }, update: data });
  return { ...i, token: i.token ? '••••••••' : '' };
}, { roles: ADMINS });
