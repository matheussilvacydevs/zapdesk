import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, route } from '@/lib/api';

export const GET = route(async (_req, s) =>
  prisma.queue.findMany({ where: { companyId: s.companyId }, orderBy: { name: 'asc' }, include: { users: { select: { userId: true } } } }),
);

export const POST = route(async (req, s) => {
  const b = z.object({ name: z.string().min(1), color: z.string().default('#2563eb') }).parse(await req.json());
  return prisma.queue.create({ data: { ...b, companyId: s.companyId } });
}, { roles: ADMINS });
