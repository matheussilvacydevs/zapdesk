import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';

export const DELETE = route<{ id: string }>(async (_req, s, { id }) => {
  await prisma.sticker.deleteMany({ where: { id, companyId: s.companyId } });
  return { ok: true };
});
