import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';
import { isManager } from '@/lib/auth';
import { renderTemplate } from '@/lib/utils';
import { getTicketFor } from '@/server/services/access';
import { loadTicket, updateTicket } from '@/server/services/tickets';
import { saveMessage, sendToTicket } from '@/server/services/messages';
import { askRating } from '@/server/services/rating';

type P = { id: string };

export const GET = route<P>(async (_req, s, { id }) => {
  await getTicketFor(s, id);
  return loadTicket(id);
});

const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('accept') }),
  z.object({ action: z.literal('transfer'), queueId: z.string().nullable().optional(), userId: z.string().nullable().optional() }),
  z.object({ action: z.literal('close'), silent: z.boolean().optional() }),
  z.object({ action: z.literal('reopen') }),
  z.object({ action: z.literal('return') }), // devolve para a fila
]);

export const PATCH = route<P>(async (req, s, { id }) => {
  const t = await getTicketFor(s, id);
  const body = Body.parse(await req.json());
  const me = await prisma.user.findUniqueOrThrow({ where: { id: s.userId } });
  const canTouch = isManager(s.role) || t.userId === s.userId || t.userId === null;
  if (!canTouch) throw new HttpError(403, 'Atendimento pertence a outro atendente');

  switch (body.action) {
    case 'accept': {
      if (t.status === 'OPEN' && t.userId && t.userId !== s.userId && !isManager(s.role)) throw new HttpError(409, 'Já aceito por outro atendente');
      return updateTicket(id, { status: 'OPEN', userId: s.userId, acceptedAt: new Date(), botState: undefined, unreadCount: 0 });
    }
    case 'transfer': {
      if (body.queueId && !(await prisma.queue.findFirst({ where: { id: body.queueId, companyId: s.companyId } }))) throw new HttpError(400, 'Setor inválido');
      const target = body.userId ? await prisma.user.findFirst({ where: { id: body.userId, companyId: s.companyId } }) : null;
      if (body.userId && !target) throw new HttpError(400, 'Atendente inválido');
      const queue = body.queueId ? await prisma.queue.findUnique({ where: { id: body.queueId } }) : null;
      await saveMessage({ ticketId: id, fromMe: true, internal: true, userId: s.userId, body: `🔀 ${me.name} transferiu para ${[queue?.name, target?.name].filter(Boolean).join(' / ') || 'fila geral'}` });
      return updateTicket(id, {
        queueId: body.queueId === undefined ? t.queueId : body.queueId,
        userId: target?.id ?? null,
        status: target ? 'OPEN' : 'PENDING',
        botState: undefined,
      });
    }
    case 'return':
      return updateTicket(id, { status: 'PENDING', userId: null });
    case 'close': {
      const full = await loadTicket(id);
      if (!body.silent && full.connection.status === 'CONNECTED') {
        const company = await prisma.company.findUniqueOrThrow({ where: { id: s.companyId } });
        const conn = await prisma.connection.findUniqueOrThrow({ where: { id: t.connectionId } });
        if (conn.closingMessage.trim())
          await sendToTicket(id, { fromBot: true, text: renderTemplate(conn.closingMessage, { nome: full.contact.name, protocolo: t.protocol, empresa: company.name, atendente: me.name }) }).catch(() => {});
      }
      const closed = await updateTicket(id, { status: 'CLOSED', closedAt: new Date(), unreadCount: 0, botState: undefined, userId: t.userId ?? s.userId, rating: null, ratingAskedAt: null });
      if (!body.silent && full.connection.status === 'CONNECTED') await askRating(id).catch((e) => console.error('[rating]', e));
      return closed;
    }
    case 'reopen': {
      const open = await prisma.ticket.findFirst({ where: { contactId: t.contactId, status: { not: 'CLOSED' }, id: { not: id } } });
      if (open) throw new HttpError(409, 'Este contato já possui um atendimento em aberto');
      return updateTicket(id, { status: 'OPEN', userId: s.userId, closedAt: null });
    }
  }
});
