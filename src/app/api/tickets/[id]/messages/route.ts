import type { OutMedia } from '@/server/whatsapp/manager';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';
import { isManager } from '@/lib/auth';
import { getTicketFor } from '@/server/services/access';
import { companySettings } from '@/server/services/hours';
import { saveMessage, sendToTicket, storeMedia } from '@/server/services/messages';
import { updateTicket } from '@/server/services/tickets';
import { isRemote } from '@/server/registry';

type P = { id: string };

export const GET = route<P>(async (req, s, { id }) => {
  await getTicketFor(s, id);
  const t = await prisma.ticket.findUniqueOrThrow({ where: { id } });
  const before = new URL(req.url).searchParams.get('before');
  // Histórico completo do contato (todos os tickets), paginado
  const msgs = await prisma.message.findMany({
    where: { contactId: t.contactId, ...(before ? { createdAt: { lt: new Date(before) } } : {}) },
    include: { user: { select: { id: true, name: true } }, ticket: { select: { protocol: true } } },
    orderBy: { createdAt: 'desc' },
    take: 60,
  });
  return msgs.reverse();
});

// POST: JSON { body, internal? } ou multipart (file + body)
export const POST = route<P>(async (req, s, { id }) => {
  const t = await getTicketFor(s, id);
  if (t.status === 'CLOSED') throw new HttpError(400, 'Atendimento encerrado. Reabra para enviar mensagens.');
  if (t.userId && t.userId !== s.userId && !isManager(s.role)) throw new HttpError(403, 'Atendimento pertence a outro atendente');

  let text = '';
  let internal = false;
  let media: OutMedia | undefined;
  if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
    const fd = await req.formData();
    text = String(fd.get('body') ?? '');
    const file = fd.get('file');
    if (file instanceof File && file.size) {
      // Na Vercel o corpo da requisição é limitado a ~4,5MB
      const max = isRemote() ? 4 * 1024 * 1024 : 30 * 1024 * 1024;
      if (file.size > max) throw new HttpError(400, `Arquivo maior que ${max / 1024 / 1024}MB`);
      const ext = file.name.includes('.') ? file.name.split('.').pop()! : 'bin';
      const as = String(fd.get('as') ?? 'auto');
      media = {
        path: await storeMedia(s.companyId, Buffer.from(await file.arrayBuffer()), ext),
        mime: (file.type || 'application/octet-stream').split(';')[0],
        fileName: file.name,
        as: (['auto', 'document', 'voice', 'sticker'] as const).find((x) => x === as) ?? 'auto',
      };
    }
  } else {
    const b = await req.json();
    text = String(b.body ?? '');
    internal = !!b.internal;
    if (b.stickerId) {
      const st = await prisma.sticker.findFirst({ where: { id: String(b.stickerId), companyId: s.companyId } });
      if (!st) throw new HttpError(404, 'Figurinha não encontrada');
      media = { path: st.path, mime: st.mime, fileName: 'figurinha.webp', as: 'sticker' };
      text = '';
    }
  }
  if (!text.trim() && !media) throw new HttpError(400, 'Mensagem vazia');

  if (internal) return saveMessage({ ticketId: id, body: text, fromMe: true, internal: true, userId: s.userId });

  // Ao responder, o atendente assume o ticket
  if (t.status !== 'OPEN' || !t.userId) await updateTicket(id, { status: 'OPEN', userId: t.userId ?? s.userId, acceptedAt: t.acceptedAt ?? new Date(), botState: undefined });

  const company = await prisma.company.findUniqueOrThrow({ where: { id: s.companyId } });
  if (text.trim() && media?.as !== 'sticker' && media?.as !== 'voice' && companySettings(company).signMessages) text = `*${s.name}:*\n${text}`;
  return sendToTicket(id, { text: text || undefined, media, userId: s.userId });
});
