import { prisma } from '@/lib/prisma';
import type { Incoming } from './inbound';
import { companySettings } from './hours';
import { saveMessage, sendToTicket } from './messages';
import { emitTicket } from './tickets';

const WINDOW = 24 * 3600_000;

/** Lê uma nota de 1 a 5: "4", "nota 5", "5️⃣", "⭐⭐⭐". */
export function parseRating(text: string): number | null {
  const t = text.trim().toLowerCase();
  const stars = (t.match(/⭐|★/g) ?? []).length;
  if (stars >= 1 && stars <= 5 && t.replace(/⭐|★|\s/g, '') === '') return stars;
  const m = t.match(/^(?:nota\s*)?([1-5])(?:️?⃣)?\s*[.!]?$/);
  return m ? Number(m[1]) : null;
}

/** Pede a avaliação depois do encerramento (se a empresa ligou a pesquisa). */
export async function askRating(ticketId: string) {
  const t = await prisma.ticket.findUnique({ where: { id: ticketId }, include: { company: true } });
  if (!t || !t.acceptedAt) return; // só avalia atendimento humano
  const s = companySettings(t.company);
  if (!s.ratingEnabled) return;
  await sendToTicket(ticketId, { fromBot: true, text: s.ratingMessage });
  await prisma.ticket.update({ where: { id: ticketId }, data: { ratingAskedAt: new Date() } });
}

/**
 * Mensagem de um contato sem atendimento aberto: se o último encerrado está esperando nota,
 * grava a nota e agradece (true). Qualquer outra resposta cancela a espera e segue o fluxo normal (false).
 */
export async function handleRatingReply(contactId: string, m: Incoming) {
  const last = await prisma.ticket.findFirst({
    where: { contactId, status: 'CLOSED', rating: null, ratingAskedAt: { gte: new Date(Date.now() - WINDOW) } },
    orderBy: { closedAt: 'desc' },
    include: { company: true },
  });
  if (!last) return false;
  const rating = m.type === 'text' || m.type === 'chat' || !m.media ? parseRating(m.body) : null;
  if (!rating) {
    await prisma.ticket.update({ where: { id: last.id }, data: { ratingAskedAt: null } });
    return false;
  }
  await saveMessage({ ticketId: last.id, body: m.body, type: m.type, fromMe: false, waId: m.waId, ack: 3, createdAt: m.timestamp });
  await prisma.ticket.update({ where: { id: last.id }, data: { rating, unreadCount: 0 } });
  await sendToTicket(last.id, { fromBot: true, text: companySettings(last.company).ratingThanks }).catch(() => {});
  await emitTicket(last.id);
  return true;
}
