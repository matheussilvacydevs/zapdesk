import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';
import { getTicketFor } from '@/server/services/access';
import { updateTicket } from '@/server/services/tickets';
import { registry } from '@/server/registry';

export const POST = route<{ id: string }>(async (_req, s, { id }) => {
  const t = await getTicketFor(s, id);
  if (t.unreadCount === 0) return { ok: true };
  const unread = await prisma.message.findMany({
    where: { ticketId: id, fromMe: false, waId: { not: null } },
    orderBy: { createdAt: 'desc' },
    take: t.unreadCount,
    select: { waId: true },
  });
  const contact = await prisma.contact.findUniqueOrThrow({ where: { id: t.contactId } });
  await registry.wa?.markRead(t.connectionId, contact.jid, unread.map((m) => m.waId!));
  await updateTicket(id, { unreadCount: 0 });
  return { ok: true };
});
