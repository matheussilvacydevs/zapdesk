import fs from 'node:fs/promises';
import path from 'node:path';
import { generateMessageIDV2 } from 'baileys';
import { prisma } from '@/lib/prisma';
import { MEDIA_DIR } from '@/lib/env';
import { emit, wa } from '../registry';
import { ticketInclude } from './tickets';

const preview = (type: string, body: string) =>
  body || ({ image: '📷 Imagem', video: '🎥 Vídeo', audio: '🎤 Áudio', document: '📄 Documento', sticker: '🏷️ Figurinha', location: '📍 Localização' } as Record<string, string>)[type] || '';

export type NewMessage = {
  ticketId: string;
  body?: string;
  type?: string;
  fromMe: boolean;
  fromBot?: boolean;
  internal?: boolean;
  userId?: string | null;
  waId?: string | null;
  mediaPath?: string | null;
  mediaMime?: string | null;
  fileName?: string | null;
  ack?: number;
  createdAt?: Date;
};

/** Persiste uma mensagem, atualiza o ticket e notifica o front em tempo real. */
export async function saveMessage(m: NewMessage) {
  const ticket = await prisma.ticket.findUniqueOrThrow({ where: { id: m.ticketId } });
  const type = m.type ?? 'text';
  const msg = await prisma.message.create({
    data: {
      companyId: ticket.companyId,
      ticketId: ticket.id,
      contactId: ticket.contactId,
      userId: m.userId ?? null,
      waId: m.waId ?? null,
      fromMe: m.fromMe,
      fromBot: m.fromBot ?? false,
      internal: m.internal ?? false,
      type,
      body: m.body ?? '',
      mediaPath: m.mediaPath ?? null,
      mediaMime: m.mediaMime ?? null,
      fileName: m.fileName ?? null,
      ack: m.ack ?? (m.fromMe ? 1 : 3),
      ...(m.createdAt ? { createdAt: m.createdAt } : {}),
    },
    include: { user: { select: { id: true, name: true } } },
  });
  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data: m.internal
      ? {}
      : {
          lastMessage: preview(type, m.body ?? '').slice(0, 200),
          lastMessageAt: msg.createdAt,
          ...(m.fromMe ? {} : { unreadCount: { increment: 1 } }),
        },
    include: ticketInclude,
  });
  emit(ticket.companyId, 'message:new', msg);
  emit(ticket.companyId, 'ticket:update', updated);
  return msg;
}

export async function storeMedia(companyId: string, buf: Buffer, ext: string) {
  const dir = path.join(MEDIA_DIR, companyId);
  await fs.mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext.replace(/[^a-z0-9]/gi, '') || 'bin'}`;
  await fs.writeFile(path.join(dir, name), buf);
  return `${companyId}/${name}`;
}

export function mediaTypeFromMime(mime: string) {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'document';
}

type Outgoing = {
  text?: string;
  media?: { path: string; mime: string; fileName: string };
  userId?: string | null;
  fromBot?: boolean;
};

/** Envia uma mensagem pelo WhatsApp do ticket e registra no histórico. */
export async function sendToTicket(ticketId: string, out: Outgoing) {
  const ticket = await prisma.ticket.findUniqueOrThrow({ where: { id: ticketId }, include: { contact: true } });
  const waId = generateMessageIDV2();
  const type = out.media ? mediaTypeFromMime(out.media.mime) : 'text';
  await wa().send(ticket.connectionId, ticket.contact.jid, {
    messageId: waId,
    text: out.text,
    media: out.media ? { ...out.media, absPath: path.join(MEDIA_DIR, out.media.path) } : undefined,
  });
  return saveMessage({
    ticketId,
    body: out.text ?? '',
    type,
    fromMe: true,
    fromBot: out.fromBot,
    userId: out.userId,
    waId,
    mediaPath: out.media?.path,
    mediaMime: out.media?.mime,
    fileName: out.media?.fileName,
    ack: 2,
  });
}
