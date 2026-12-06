import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, MANAGERS, route } from '@/lib/api';

type P = { id: string };
const own = async (companyId: string, id: string) => {
  if (!(await prisma.quickReply.findFirst({ where: { id, companyId } }))) throw new HttpError(404, 'Não encontrada');
};

export const PATCH = route<P>(async (req, s, { id }) => {
  await own(s.companyId, id);
  const b = z.object({ shortcut: z.string().min(1).optional(), message: z.string().min(1).optional() }).parse(await req.json());
  return prisma.quickReply.update({ where: { id }, data: b });
}, { roles: MANAGERS });

export const DELETE = route<P>(async (_req, s, { id }) => {
  await own(s.companyId, id);
  await prisma.quickReply.delete({ where: { id } });
  return { ok: true };
}, { roles: MANAGERS });
