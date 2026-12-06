import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { MANAGERS, route } from '@/lib/api';

export const GET = route(async (_req, s) => prisma.quickReply.findMany({ where: { companyId: s.companyId }, orderBy: { shortcut: 'asc' } }));

export const POST = route(async (req, s) => {
  const b = z.object({ shortcut: z.string().min(1).transform((v) => v.replace(/^\//, '')), message: z.string().min(1) }).parse(await req.json());
  return prisma.quickReply.create({ data: { ...b, companyId: s.companyId } });
}, { roles: MANAGERS });
