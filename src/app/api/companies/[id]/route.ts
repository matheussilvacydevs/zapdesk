import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';

export const PATCH = route<{ id: string }>(async (req, _s, { id }) => {
  const b = z.object({ name: z.string().min(1).optional(), document: z.string().optional(), active: z.boolean().optional() }).parse(await req.json());
  return prisma.company.update({ where: { id }, data: b });
}, { roles: ['SUPERADMIN'] });
