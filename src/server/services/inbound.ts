import { prisma } from '@/lib/prisma';
import { newProtocol, onlyDigits } from '@/lib/utils';
import { saveMessage, storeMedia } from './messages';
import { emitTicket } from './tickets';
import { botOnNewTicket, botOnMessage } from '../bot/engine';
import { notifyInbound } from '../push';
import { autoAssign } from './distribution';
import { handleRatingReply } from './rating';

export type Incoming = {
  connectionId: string;
  companyId: string;
  jid: string;
  pushName?: string;
  fromMe: boolean;
  waId: string;
  type: string;
  body: string;
  media?: { buf: Buffer; mime: string; fileName?: string | null; ext: string };
  timestamp: Date;
  fetchAvatar?: () => Promise<string | undefined>;
};

// Serializa mensagens do mesmo contato para não abrir dois tickets em paralelo.
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  locks.set(key, next);
  next.finally(() => { if (locks.get(key) === next) locks.delete(key); }).catch(() => {});
  return next;
}

export function handleIncoming(m: Incoming) {
  return withLock(`${m.companyId}:${m.jid}`, () => process(m));
}

async function process(m: Incoming) {
  const number = onlyDigits(m.jid.split('@')[0]);
  let contact = await prisma.contact.findUnique({ where: { companyId_jid: { companyId: m.companyId, jid: m.jid } } });
  if (!contact) {
    contact = await prisma.contact.create({
      data: {
        companyId: m.companyId,
        jid: m.jid,
        number,
        name: (!m.fromMe && m.pushName) || number,
        avatarUrl: (await m.fetchAvatar?.()) ?? null,
      },
    });
  } else if (!m.fromMe && m.pushName && contact.name === contact.number) {
    contact = await prisma.contact.update({ where: { id: contact.id }, data: { name: m.pushName } });
  }

  let ticket = await prisma.ticket.findFirst({
    where: { companyId: m.companyId, contactId: contact.id, status: { not: 'CLOSED' } },
    orderBy: { createdAt: 'desc' },
  });
  // resposta à pesquisa de satisfação de um atendimento já encerrado
  if (!ticket && !m.fromMe && (await handleRatingReply(contact.id, m))) return;
  let isNew = false;
  if (!ticket) {
    const conn = await prisma.connection.findUniqueOrThrow({ where: { id: m.connectionId } });
    const hasBot = conn.botEnabled && (await prisma.botNode.count({ where: { companyId: m.companyId, parentId: null } })) > 0;
    ticket = await prisma.ticket.create({
      data: {
        companyId: m.companyId,
        contactId: contact.id,
        connectionId: m.connectionId,
        protocol: newProtocol(),
        status: !m.fromMe && hasBot ? 'BOT' : m.fromMe ? 'OPEN' : 'PENDING',
        botState: !m.fromMe && hasBot ? { nodeId: null } : undefined,
      },
    });
    isNew = true;
  }

  const mediaPath = m.media ? await storeMedia(m.companyId, m.media.buf, m.media.ext) : null;
  await saveMessage({
    ticketId: ticket.id,
    body: m.body,
    type: m.type,
    fromMe: m.fromMe,
    waId: m.waId,
    mediaPath,
    mediaMime: m.media?.mime,
    fileName: m.media?.fileName,
    ack: m.fromMe ? 2 : 3,
    createdAt: m.timestamp,
  });
  if (isNew) await emitTicket(ticket.id);
  if (m.fromMe) return;

  if (ticket.status === 'BOT') {
    if (isNew) await botOnNewTicket(ticket.id);
    else await botOnMessage(ticket.id, m.body);
  } else if (isNew && ticket.status === 'PENDING') {
    await autoAssign(ticket.id);
  }
  notifyInbound(ticket.id, m.body || (m.media ? '📎 Mídia' : '')).catch((e) => console.error('[push]', e));
}
