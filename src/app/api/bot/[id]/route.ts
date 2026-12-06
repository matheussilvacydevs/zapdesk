import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { NodeBody } from '@/server/schemas';

type P = { id: string };
const own = async (companyId: string, id: string) => {
  if (!(await prisma.botNode.findFirst({ where: { id, companyId } }))) throw new HttpError(404, 'Opção não encontrada');
};

export const PATCH = route<P>(async (req, s, { id }) => {
  await own(s.companyId, id);
  const b = NodeBody.partial().parse(await req.json());
  delete b.parentId;
  if (b.key === '0' || b.key === '#') throw new HttpError(400, 'As teclas 0 e # são reservadas');
  return prisma.botNode.update({ where: { id }, data: b });
}, { roles: ADMINS });

export const DELETE = route<P>(async (_req, s, { id }) => {
  await own(s.companyId, id);
  await prisma.botNode.delete({ where: { id } });
  return { ok: true };
}, { roles: ADMINS });
