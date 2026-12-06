import type { Prisma } from '@prisma/client';
import type { Session } from '@/lib/auth';
import { isManager } from '@/lib/auth';
import { HttpError } from '@/lib/api';
import { prisma } from '@/lib/prisma';

export async function userQueueIds(userId: string) {
  return (await prisma.userQueue.findMany({ where: { userId }, select: { queueId: true } })).map((q) => q.queueId);
}

/** Filtro de tickets que o usuário pode ver. Gestores veem tudo da empresa. */
export async function ticketScope(s: Session): Promise<Prisma.TicketWhereInput> {
  if (isManager(s.role)) return { companyId: s.companyId };
  const queues = await userQueueIds(s.userId);
  return {
    companyId: s.companyId,
    OR: [
      { userId: s.userId },
      { status: 'PENDING', OR: [{ queueId: null }, { queueId: { in: queues } }] },
    ],
  };
}

export async function getTicketFor(s: Session, id: string) {
  const t = await prisma.ticket.findFirst({ where: { AND: [{ id }, await ticketScope(s)] } });
  if (!t) throw new HttpError(404, 'Atendimento não encontrado');
  return t;
}
