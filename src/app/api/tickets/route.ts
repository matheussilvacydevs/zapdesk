import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';
import { newProtocol, onlyDigits } from '@/lib/utils';
import { ticketScope } from '@/server/services/access';
import { emitTicket, ticketInclude } from '@/server/services/tickets';
import { wa } from '@/server/registry';

// GET /api/tickets?tab=open|pending|bot|closed&search=&queueId=
export const GET = route(async (req, s) => {
  const url = new URL(req.url);
  const tab = url.searchParams.get('tab') ?? 'open';
  const search = url.searchParams.get('search')?.trim();
  const queueId = url.searchParams.get('queueId');
  const where: Prisma.TicketWhereInput[] = [await ticketScope(s)];
  if (tab === 'active') where.push({ status: { not: 'CLOSED' } });
  if (tab === 'open') where.push({ status: 'OPEN', userId: s.userId });
  if (tab === 'all-open') where.push({ status: 'OPEN' });
  if (tab === 'pending') where.push({ status: 'PENDING' });
  if (tab === 'bot') where.push({ status: 'BOT' });
  if (tab === 'closed') where.push({ status: 'CLOSED' });
  if (queueId) where.push({ queueId });
  if (search) {
    const digits = onlyDigits(search);
    where.push({
      OR: [
        { protocol: { contains: search } },
        { contact: { name: { contains: search, mode: 'insensitive' } } },
        ...(digits ? [{ contact: { number: { contains: digits } } }, { contact: { document: { contains: digits } } }] : []),
      ],
    });
  }
  return prisma.ticket.findMany({
    where: { AND: where },
    include: ticketInclude,
    orderBy: { lastMessageAt: 'desc' },
    take: tab === 'closed' ? 100 : 500,
  });
});

// POST /api/tickets  { number, connectionId? } — inicia conversa ativa
export const POST = route(async (req, s) => {
  const body = z.object({ number: z.string().min(8), name: z.string().optional(), connectionId: z.string().optional() }).parse(await req.json());
  const conn = body.connectionId
    ? await prisma.connection.findFirst({ where: { id: body.connectionId, companyId: s.companyId } })
    : (await prisma.connection.findFirst({ where: { companyId: s.companyId, status: 'CONNECTED' }, orderBy: { isDefault: 'desc' } }));
  if (!conn) throw new HttpError(400, 'Nenhuma conexão de WhatsApp ativa');
  const jid = await wa().checkNumber(conn.id, onlyDigits(body.number));
  if (!jid) throw new HttpError(400, 'Este número não possui WhatsApp');

  const contact = await prisma.contact.upsert({
    where: { companyId_jid: { companyId: s.companyId, jid } },
    create: { companyId: s.companyId, jid, number: onlyDigits(jid.split('@')[0]), name: body.name || onlyDigits(body.number) },
    update: {},
  });
  const existing = await prisma.ticket.findFirst({ where: { contactId: contact.id, status: { not: 'CLOSED' } }, include: { user: true } });
  if (existing) {
    if (existing.userId && existing.userId !== s.userId) throw new HttpError(409, `Contato já está em atendimento com ${existing.user?.name}`);
    return prisma.ticket.update({ where: { id: existing.id }, data: { status: 'OPEN', userId: s.userId, botState: undefined }, include: ticketInclude });
  }
  const t = await prisma.ticket.create({
    data: { companyId: s.companyId, contactId: contact.id, connectionId: conn.id, protocol: newProtocol(), status: 'OPEN', userId: s.userId, acceptedAt: new Date() },
  });
  return emitTicket(t);
});
