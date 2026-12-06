import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { wa } from '@/server/registry';

type P = { id: string };
const own = async (companyId: string, id: string) => {
  const c = await prisma.connection.findFirst({ where: { id, companyId } });
  if (!c) throw new HttpError(404, 'Conexão não encontrada');
  return c;
};

export const PATCH = route<P>(async (req, s, { id }) => {
  await own(s.companyId, id);
  const b = z.object({
    name: z.string().min(1).optional(),
    isDefault: z.boolean().optional(),
    botEnabled: z.boolean().optional(),
    greetingMessage: z.string().optional(),
    closingMessage: z.string().optional(),
  }).parse(await req.json());
  if (b.isDefault) await prisma.connection.updateMany({ where: { companyId: s.companyId }, data: { isDefault: false } });
  return prisma.connection.update({ where: { id }, data: b });
}, { roles: ADMINS });

// POST { action: 'start', method?: 'qr' | 'code', phone? } | { action: 'logout' }
export const POST = route<P>(async (req, s, { id }) => {
  await own(s.companyId, id);
  const b = z.object({
    action: z.enum(['start', 'logout']),
    method: z.enum(['qr', 'code']).default('qr'),
    phone: z.string().optional(),
  }).parse(await req.json());
  if (b.action === 'start') await wa().start(id, { method: b.method, phone: b.phone });
  else await wa().logout(id);
  return { ok: true };
}, { roles: ADMINS });

export const DELETE = route<P>(async (_req, s, { id }) => {
  await own(s.companyId, id);
  await wa().logout(id).catch(() => {});
  await prisma.connection.delete({ where: { id } });
  return { ok: true };
}, { roles: ADMINS });
