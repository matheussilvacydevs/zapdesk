import type { Prisma, Ticket } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { emit } from '../registry';

export const ticketInclude = {
  contact: { include: { tags: { include: { tag: true } } } },
  queue: true,
  user: { select: { id: true, name: true } },
  connection: { select: { id: true, name: true, status: true } },
} satisfies Prisma.TicketInclude;

export type TicketFull = Prisma.TicketGetPayload<{ include: typeof ticketInclude }>;

export async function loadTicket(id: string) {
  return prisma.ticket.findUniqueOrThrow({ where: { id }, include: ticketInclude });
}

export async function updateTicket(id: string, data: Prisma.TicketUncheckedUpdateInput) {
  const t = await prisma.ticket.update({ where: { id }, data, include: ticketInclude });
  await emit(t.companyId, 'ticket:update', t);
  return t;
}

export async function emitTicket(t: Ticket | string) {
  const full = await loadTicket(typeof t === 'string' ? t : t.id);
  await emit(full.companyId, 'ticket:update', full);
  return full;
}
