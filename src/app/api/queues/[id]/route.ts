import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';

type P = { id: string };
const own = async (companyId: string, id: string) => {
  if (!(await prisma.queue.findFirst({ where: { id, companyId } }))) throw new HttpError(404, 'Setor não encontrado');
};

export const PATCH = route<P>(async (req, s, { id }) => {
  await own(s.companyId, id);
  const b = z.object({ name: z.string().min(1).optional(), color: z.string().optional() }).parse(await req.json());
  return prisma.queue.update({ where: { id }, data: b });
}, { roles: ADMINS });

export const DELETE = route<P>(async (_req, s, { id }) => {
  await own(s.companyId, id);
  await prisma.queue.delete({ where: { id } });
  return { ok: true };
}, { roles: ADMINS });
