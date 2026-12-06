import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { MANAGERS, route } from '@/lib/api';

export const GET = route(async (_req, s) => prisma.tag.findMany({ where: { companyId: s.companyId }, orderBy: { name: 'asc' } }));
export const POST = route(async (req, s) => {
  const b = z.object({ name: z.string().min(1), color: z.string().default('#64748b') }).parse(await req.json());
  return prisma.tag.create({ data: { ...b, companyId: s.companyId } });
}, { roles: MANAGERS });
