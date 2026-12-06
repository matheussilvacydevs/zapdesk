import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';

export const GET = route(async (_req, s) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: s.userId },
    select: { id: true, name: true, email: true, role: true, companyId: true, company: { select: { name: true } }, queues: { select: { queueId: true } } },
  });
  return { ...user, queueIds: user.queues.map((q) => q.queueId) };
});
