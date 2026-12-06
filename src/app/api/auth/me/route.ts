import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';

export const GET = route(async (_req, s) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: s.userId },
    select: { id: true, name: true, email: true, role: true, queues: { select: { queueId: true } } },
  });
  const company = await prisma.company.findUnique({ where: { id: s.companyId }, select: { id: true, name: true } });
  return { ...user, companyId: s.companyId, company, queueIds: user.queues.map((q) => q.queueId) };
});
