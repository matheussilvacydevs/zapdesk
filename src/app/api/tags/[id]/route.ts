import { prisma } from '@/lib/prisma';
import { MANAGERS, route } from '@/lib/api';

export const DELETE = route<{ id: string }>(async (_req, s, { id }) => {
  await prisma.tag.deleteMany({ where: { id, companyId: s.companyId } });
  return { ok: true };
}, { roles: MANAGERS });
