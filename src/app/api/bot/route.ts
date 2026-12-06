import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { NodeBody } from '@/server/schemas';

export const GET = route(async (_req, s) =>
  prisma.botNode.findMany({ where: { companyId: s.companyId }, orderBy: [{ order: 'asc' }, { key: 'asc' }] }),
);

export const POST = route(async (req, s) => {
  const b = NodeBody.parse(await req.json());
  if (b.key === '0' || b.key === '#') throw new HttpError(400, 'As teclas 0 e # são reservadas');
  if (b.parentId && !(await prisma.botNode.findFirst({ where: { id: b.parentId, companyId: s.companyId, type: 'MENU' } })))
    throw new HttpError(400, 'Nó pai precisa ser um submenu');
  return prisma.botNode.create({ data: { ...b, parentId: b.parentId ?? null, companyId: s.companyId } });
}, { roles: ADMINS });
