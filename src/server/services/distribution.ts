import { prisma } from '@/lib/prisma';
import { companySettings } from './hours';
import { saveMessage } from './messages';
import { updateTicket } from './tickets';

/**
 * Distribuição automática: entrega a conversa da fila para o atendente online do setor
 * com menos atendimentos abertos. Só age se a empresa ligou a opção em Configurações.
 */
export async function autoAssign(ticketId: string) {
  const t = await prisma.ticket.findUnique({ where: { id: ticketId }, include: { company: true } });
  if (!t || t.status !== 'PENDING' || t.userId || !companySettings(t.company).autoAssign) return null;
  const candidates = await prisma.user.findMany({
    where: {
      companyId: t.companyId, active: true, online: true, role: { in: ['AGENT', 'SUPERVISOR', 'ADMIN'] },
      ...(t.queueId ? { queues: { some: { queueId: t.queueId } } } : {}),
    },
    select: { id: true, name: true, _count: { select: { tickets: { where: { status: 'OPEN' } } } } },
  });
  if (!candidates.length) return null; // ninguém online: fica na fila
  const min = Math.min(...candidates.map((c) => c._count.tickets));
  const pool = candidates.filter((c) => c._count.tickets === min);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  await saveMessage({ ticketId, fromMe: true, internal: true, body: `🔀 Distribuído automaticamente para ${pick.name}` });
  return updateTicket(ticketId, { status: 'OPEN', userId: pick.id, acceptedAt: new Date() });
}
