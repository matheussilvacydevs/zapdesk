import fs from 'node:fs/promises';
import path from 'node:path';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  getContentType,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isLidUser,
  jidNormalizedUser,
  makeCacheableSignalKeyStore,
  normalizeMessageContent,
  useMultiFileAuthState,
  type WAMessage,
  type WASocket,
} from 'baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import type { ConnectionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { MEDIA_DIR, SESSIONS_DIR } from '@/lib/env';
import { emit } from '../registry';
import { handleIncoming } from '../services/inbound';

const logger = pino({ level: process.env.WA_LOG_LEVEL || 'silent' });

type Session = { sock: WASocket; stopping: boolean; qrAttempts: number };

export type SendPayload = {
  messageId: string;
  text?: string;
  /** caminho relativo dentro de MEDIA_DIR */
  media?: { path: string; mime: string; fileName: string };
};

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4',
  'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'application/pdf': 'pdf',
};
const extFromMime = (mime: string, fileName?: string | null) =>
  (fileName && path.extname(fileName).slice(1)) || EXT[mime.split(';')[0]] || mime.split('/')[1]?.split(';')[0] || 'bin';

export class WhatsAppManager {
  private sessions = new Map<string, Session>();

  private async setStatus(id: string, status: ConnectionStatus, extra: { qrCode?: string | null; phone?: string | null } = {}) {
    const c = await prisma.connection.update({ where: { id }, data: { status, ...extra } });
    await emit(c.companyId, 'connection:update', c);
    return c;
  }

  /** Reabre as sessões que já estavam pareadas (chamado no boot do servidor). */
  async restoreAll() {
    const list = await prisma.connection.findMany({ where: { provider: 'BAILEYS' } });
    for (const c of list) {
      const hasSession = await fs.stat(path.join(SESSIONS_DIR, c.id, 'creds.json')).then(() => true, () => false);
      if (hasSession) this.start(c.id).catch((e) => console.error('[wa] restore', c.id, e));
      else if (c.status !== 'DISCONNECTED') await this.setStatus(c.id, 'DISCONNECTED', { qrCode: null });
    }
  }

  activeCount() {
    return [...this.sessions.values()].filter((s) => s.sock.user).length;
  }

  isConnected(id: string) {
    return !!this.sessions.get(id)?.sock.user;
  }

  async start(id: string) {
    const existing = this.sessions.get(id);
    if (existing) {
      existing.stopping = true;
      existing.sock.end(undefined);
      this.sessions.delete(id);
    }
    const conn = await prisma.connection.findUniqueOrThrow({ where: { id } });
    await this.setStatus(id, 'CONNECTING', { qrCode: null });

    const { state, saveCreds } = await useMultiFileAuthState(path.join(SESSIONS_DIR, id));
    const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));

    const sock = makeWASocket({
      ...(version ? { version } : {}),
      logger,
      auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
      browser: Browsers.ubuntu('ZapDesk'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      emitOwnEvents: false,
      generateHighQualityLinkPreview: false,
      getMessage: async () => undefined,
    });
    const session: Session = { sock, stopping: false, qrAttempts: 0 };
    this.sessions.set(id, session);

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (u) => {
      if (session.stopping) return;
      try {
        if (u.qr) {
          session.qrAttempts++;
          await this.setStatus(id, 'QRCODE', { qrCode: await QRCode.toDataURL(u.qr) });
        }
        if (u.connection === 'open') {
          session.qrAttempts = 0;
          const phone = sock.user?.id ? jidNormalizedUser(sock.user.id).split('@')[0] : null;
          await this.setStatus(id, 'CONNECTED', { qrCode: null, phone });
          console.log(`[wa] ${conn.name} conectado (${phone})`);
        }
        if (u.connection === 'close') {
          const code = (u.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
          this.sessions.delete(id);
          if (code === DisconnectReason.loggedOut) {
            await fs.rm(path.join(SESSIONS_DIR, id), { recursive: true, force: true });
            await this.setStatus(id, 'DISCONNECTED', { qrCode: null });
          } else if (code === DisconnectReason.timedOut && session.qrAttempts > 0) {
            // QR expirou sem leitura: para e espera o usuário pedir um novo.
            await this.setStatus(id, 'DISCONNECTED', { qrCode: null });
          } else {
            const delay = code === DisconnectReason.restartRequired ? 0 : 3000;
            setTimeout(() => this.start(id).catch((e) => console.error('[wa] reconnect', e)), delay);
          }
        }
      } catch (e) {
        console.error('[wa] connection.update', e);
      }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify' && type !== 'append') return;
      for (const m of messages) {
        try {
          await this.onMessage(conn.id, conn.companyId, sock, m);
        } catch (e) {
          console.error('[wa] erro ao processar mensagem', e);
        }
      }
    });

    sock.ev.on('messages.update', async (updates) => {
      for (const { key, update } of updates) {
        if (!key.id || update.status == null) continue;
        const msgs = await prisma.message.findMany({ where: { waId: key.id, companyId: conn.companyId } });
        for (const msg of msgs) {
          if (update.status <= msg.ack) continue;
          const m = await prisma.message.update({ where: { id: msg.id }, data: { ack: update.status } });
          await emit(conn.companyId, 'message:ack', { id: m.id, ticketId: m.ticketId, ack: m.ack });
        }
      }
    });
  }

  private async onMessage(connectionId: string, companyId: string, sock: WASocket, m: WAMessage) {
    const remoteJid = m.key.remoteJid;
    if (!remoteJid || !m.message || !m.key.id) return;
    if (isJidGroup(remoteJid) || isJidBroadcast(remoteJid) || isJidNewsletter(remoteJid)) return;

    const content = normalizeMessageContent(m.message);
    const kind = content ? getContentType(content) : undefined;
    if (!content || !kind) return;
    if (['protocolMessage', 'reactionMessage', 'senderKeyDistributionMessage', 'pollUpdateMessage'].includes(kind)) return;

    // Já registrada (ex.: enviada pelo próprio sistema)?
    if (await prisma.message.findFirst({ where: { waId: m.key.id, companyId }, select: { id: true } })) return;

    // Prefira o JID com número de telefone; contas novas podem vir só com LID.
    let jid = jidNormalizedUser(remoteJid);
    if (isLidUser(jid)) {
      const alt = m.key.remoteJidAlt ?? (await sock.signalRepository.lidMapping.getPNForLID(jid).catch(() => null));
      if (alt) jid = jidNormalizedUser(alt);
    }

    let type = 'text';
    let body = '';
    let media: { buf: Buffer; mime: string; fileName?: string | null } | undefined;
    const c = content as Record<string, any>;
    switch (kind) {
      case 'conversation': body = c.conversation; break;
      case 'extendedTextMessage': body = c.extendedTextMessage.text ?? ''; break;
      case 'imageMessage': type = 'image'; body = c.imageMessage.caption ?? ''; break;
      case 'videoMessage': type = 'video'; body = c.videoMessage.caption ?? ''; break;
      case 'audioMessage': type = 'audio'; break;
      case 'stickerMessage': type = 'sticker'; break;
      case 'documentMessage': type = 'document'; body = c.documentMessage.caption ?? ''; break;
      case 'locationMessage': {
        type = 'location';
        const { degreesLatitude: lat, degreesLongitude: lng } = c.locationMessage;
        body = `https://maps.google.com/?q=${lat},${lng}`;
        break;
      }
      case 'contactMessage': body = `👤 Contato: ${c.contactMessage.displayName ?? ''}`; break;
      case 'buttonsResponseMessage': body = c.buttonsResponseMessage.selectedDisplayText ?? c.buttonsResponseMessage.selectedButtonId ?? ''; break;
      case 'listResponseMessage': body = c.listResponseMessage.singleSelectReply?.selectedRowId ?? c.listResponseMessage.title ?? ''; break;
      default: body = `[mensagem não suportada: ${kind}]`;
    }

    if (['image', 'video', 'audio', 'sticker', 'document'].includes(type)) {
      const inner = c[kind];
      try {
        const buf = await downloadMediaMessage(m, 'buffer', {}, { logger, reuploadRequest: sock.updateMediaMessage });
        media = { buf, mime: inner.mimetype ?? 'application/octet-stream', fileName: inner.fileName };
      } catch (e) {
        console.error('[wa] falha ao baixar mídia', e);
        body = body || '[mídia indisponível]';
      }
    }

    await handleIncoming({
      connectionId,
      companyId,
      jid,
      pushName: m.pushName ?? undefined,
      fromMe: !!m.key.fromMe,
      waId: m.key.id,
      type,
      body,
      media: media && { ...media, ext: extFromMime(media.mime, media.fileName) },
      timestamp: m.messageTimestamp ? new Date(Number(m.messageTimestamp) * 1000) : new Date(),
      fetchAvatar: () => sock.profilePictureUrl(jid, 'image').catch(() => undefined),
    });
  }

  async send(connectionId: string, jid: string, p: SendPayload) {
    const s = this.sessions.get(connectionId);
    if (!s?.sock.user) throw new Error('Conexão do WhatsApp não está ativa');
    const opts = { messageId: p.messageId };
    if (p.media) {
      const buf = await fs.readFile(path.join(MEDIA_DIR, p.media.path));
      const mime = p.media.mime;
      if (mime.startsWith('image/')) await s.sock.sendMessage(jid, { image: buf, mimetype: mime, caption: p.text }, opts);
      else if (mime.startsWith('video/')) await s.sock.sendMessage(jid, { video: buf, mimetype: mime, caption: p.text }, opts);
      else if (mime.startsWith('audio/')) await s.sock.sendMessage(jid, { audio: buf, mimetype: mime, ptt: mime.includes('ogg') }, opts);
      else await s.sock.sendMessage(jid, { document: buf, mimetype: mime, fileName: p.media.fileName, caption: p.text }, opts);
    } else {
      await s.sock.sendMessage(jid, { text: p.text ?? '' }, opts);
    }
  }

  async markRead(connectionId: string, jid: string, waIds: string[]) {
    const s = this.sessions.get(connectionId);
    if (!s?.sock.user || !waIds.length) return;
    await s.sock.readMessages(waIds.map((id) => ({ remoteJid: jid, id, fromMe: false }))).catch(() => {});
  }

  /** Verifica se um número tem WhatsApp e devolve o JID correto. */
  async checkNumber(connectionId: string, number: string) {
    const s = this.sessions.get(connectionId);
    if (!s?.sock.user) throw new Error('Conexão do WhatsApp não está ativa');
    const [r] = (await s.sock.onWhatsApp(number)) ?? [];
    return r?.exists ? jidNormalizedUser(r.jid) : null;
  }

  async logout(id: string) {
    const s = this.sessions.get(id);
    this.sessions.delete(id);
    if (s) {
      s.stopping = true;
      await s.sock.logout().catch(() => s.sock.end(undefined));
    }
    await fs.rm(path.join(SESSIONS_DIR, id), { recursive: true, force: true });
    await this.setStatus(id, 'DISCONNECTED', { qrCode: null, phone: null });
  }
}
