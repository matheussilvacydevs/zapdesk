import { prisma } from '@/lib/prisma';
import { MANAGERS, route } from '@/lib/api';

export const GET = route(async (_req, s) => {
  const companyId = s.companyId;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [byStatus, closedToday, newToday, byQueue, agents, closedTickets] = await Promise.all([
    prisma.ticket.groupBy({ by: ['status'], where: { companyId, status: { not: 'CLOSED' } }, _count: true }),
    prisma.ticket.count({ where: { companyId, status: 'CLOSED', closedAt: { gte: today } } }),
    prisma.ticket.count({ where: { companyId, createdAt: { gte: today } } }),
    prisma.ticket.groupBy({ by: ['queueId'], where: { companyId, status: { in: ['PENDING', 'OPEN'] } }, _count: true }),
    prisma.user.findMany({
      where: { companyId, active: true },
      select: { id: true, name: true, online: true, _count: { select: { tickets: { where: { status: 'OPEN' } } } } },
      orderBy: { name: 'asc' },
    }),
    prisma.ticket.findMany({ where: { companyId, closedAt: { gte: today }, acceptedAt: { not: null } }, select: { createdAt: true, acceptedAt: true, closedAt: true } }),
  ]);
  const queues = await prisma.queue.findMany({ where: { companyId } });
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length / 60000) : 0);
  return {
    counts: Object.fromEntries(byStatus.map((r) => [r.status, r._count])),
    closedToday,
    newToday,
    avgWaitMin: avg(closedTickets.map((t) => +t.acceptedAt! - +t.createdAt)),
    avgHandleMin: avg(closedTickets.map((t) => +t.closedAt! - +t.acceptedAt!)),
    byQueue: byQueue.map((r) => ({ name: queues.find((q) => q.id === r.queueId)?.name ?? 'Sem setor', color: queues.find((q) => q.id === r.queueId)?.color ?? '#94a3b8', count: r._count })),
    agents: agents.map((a) => ({ id: a.id, name: a.name, online: a.online, open: a._count.tickets })),
  };
}, { roles: MANAGERS });
