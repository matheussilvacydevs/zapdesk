import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, route } from '@/lib/api';

export const GET = route(async (_req, s) =>
  prisma.connection.findMany({ where: { companyId: s.companyId }, orderBy: { createdAt: 'asc' } }),
);

export const POST = route(async (req, s) => {
  const b = z.object({ name: z.string().min(1) }).parse(await req.json());
  const first = (await prisma.connection.count({ where: { companyId: s.companyId } })) === 0;
  return prisma.connection.create({ data: { companyId: s.companyId, name: b.name, isDefault: first } });
}, { roles: ADMINS });
