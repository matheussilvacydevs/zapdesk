import type { OutMedia } from '../whatsapp/manager';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { MEDIA_DIR } from '@/lib/env';
import { emit, isRemote, wa, workerFetch } from '../registry';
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
  await emit(ticket.companyId, 'message:new', msg);
  await emit(ticket.companyId, 'ticket:update', updated);
  return msg;
}

/** Grava um arquivo de mídia. Na Vercel envia para o worker, que guarda no volume dele. */
export async function storeMedia(companyId: string, buf: Buffer, ext: string): Promise<string> {
  if (isRemote()) {
    const res = await workerFetch(`/internal/media?companyId=${encodeURIComponent(companyId)}&ext=${encodeURIComponent(ext)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array(buf),
    });
    return (await res.json()).result;
  }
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
  media?: OutMedia;
  userId?: string | null;
  fromBot?: boolean;
};

/** Envia uma mensagem pelo WhatsApp do ticket e registra no histórico. */
export async function sendToTicket(ticketId: string, out: Outgoing) {
  const ticket = await prisma.ticket.findUniqueOrThrow({ where: { id: ticketId }, include: { contact: true } });
  const waId = `3EB0${randomBytes(9).toString('hex').toUpperCase()}`;
  const as = out.media?.as;
  const type = !out.media ? 'text' : as === 'document' ? 'document' : as === 'sticker' ? 'sticker' : as === 'voice' ? 'audio' : mediaTypeFromMime(out.media.mime);
  await wa().send(ticket.connectionId, ticket.contact.jid, {
    messageId: waId,
    text: out.text,
    media: out.media,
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
