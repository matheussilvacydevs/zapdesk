import { toOggOpus, toStickerWebp } from './convert';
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
import { alertDisconnected } from '../alerts';
import QRCode from 'qrcode';
import type { ConnectionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { MEDIA_DIR, SESSIONS_DIR } from '@/lib/env';
import { emit } from '../registry';
import { handleIncoming } from '../services/inbound';

const logger = pino({ level: process.env.WA_LOG_LEVEL || 'silent' });

type Session = { sock: WASocket; stopping: boolean; qrAttempts: number; pairingRequested: boolean };

export type SendPayload = {
  messageId: string;
  text?: string;
  /** caminho relativo dentro de MEDIA_DIR */
  media?: OutMedia;
};

/** `as`: como o WhatsApp deve mostrar o arquivo (auto = pelo tipo; voice = mensagem de voz). */
export type OutMedia = { path: string; mime: string; fileName: string; as?: 'auto' | 'document' | 'voice' | 'sticker' };

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4',
  'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'application/pdf': 'pdf',
};
const extFromMime = (mime: string, fileName?: string | null) =>
  (fileName && path.extname(fileName).slice(1)) || EXT[mime.split(';')[0]] || mime.split('/')[1]?.split(';')[0] || 'bin';

export class WhatsAppManager {
  private sessions = new Map<string, Session>();
  /** conexões aguardando pareamento por código: id -> telefone (só dígitos) */
  private pairing = new Map<string, string>();
  /** geração da tentativa atual por conexão: só a mais recente pode agir (evita sockets duplicados) */
  private gen = new Map<string, number>();
  private bump(id: string) {
    const g = (this.gen.get(id) ?? 0) + 1;
    this.gen.set(id, g);
    return g;
  }

  private async setStatus(id: string, status: ConnectionStatus, extra: { qrCode?: string | null; pairingCode?: string | null; phone?: string | null } = {}) {
    const clear = status === 'QRCODE' ? {} : { qrCode: null, pairingCode: null };
    const prev = await prisma.connection.findUnique({ where: { id }, select: { status: true } });
    const c = await prisma.connection.update({ where: { id }, data: { status, ...clear, ...extra } });
    await emit(c.companyId, 'connection:update', c);
    if (prev?.status === 'CONNECTED' && status === 'DISCONNECTED') alertDisconnected(c.companyId, c.name).catch((e) => console.error('[alerta]', e));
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

  /**
   * Inicia (ou reinicia) a conexão.
   * - sem `opts`: reconexão automática (mantém o modo escolhido antes)
   * - `{ method: 'qr' }`: conecta lendo QR code
   * - `{ method: 'code', phone }`: conecta digitando um código de 8 caracteres no celular
   */
  async start(id: string, opts?: { method: 'qr' | 'code'; phone?: string }) {
    if (opts?.method === 'code') {
      const phone = (opts.phone ?? '').replace(/\D/g, '');
      if (phone.length < 10 || phone.length > 15) throw new Error('Número inválido. Use DDI + DDD + número, ex.: 5511999998888');
      this.pairing.set(id, phone);
    } else if (opts?.method === 'qr') {
      this.pairing.delete(id);
    }
    const myGen = this.bump(id);
    const current = () => this.gen.get(id) === myGen;
    const existing = this.sessions.get(id);
    if (existing) {
      existing.stopping = true;
      existing.sock.end(undefined);
      this.sessions.delete(id);
    }
    const conn = await prisma.connection.findUniqueOrThrow({ where: { id } });
    await this.setStatus(id, 'CONNECTING', { qrCode: null });

    // Escolha manual de modo (QR/código) num número ainda não pareado: começa a sessão do zero,
    // para não herdar dados de uma tentativa anterior do outro modo.
    if (opts) {
      const credsFile = path.join(SESSIONS_DIR, id, 'creds.json');
      const registered = await fs.readFile(credsFile, 'utf8').then((t) => JSON.parse(t).registered === true, () => false);
      if (!registered) await fs.rm(path.join(SESSIONS_DIR, id), { recursive: true, force: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(path.join(SESSIONS_DIR, id));
    const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
    if (!current()) return; // outra tentativa (ou logout) começou enquanto esta preparava

    const sock = makeWASocket({
      ...(version ? { version } : {}),
      logger,
      auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
      browser: Browsers.ubuntu('Chrome'), // o pareamento por código só é aceito com um navegador "real"
      markOnlineOnConnect: false,
      syncFullHistory: false,
      emitOwnEvents: false,
      generateHighQualityLinkPreview: false,
      getMessage: async () => undefined,
    });
    const session: Session = { sock, stopping: false, qrAttempts: 0, pairingRequested: false };
    this.sessions.set(id, session);

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (u) => {
      if (session.stopping) return;
      if (!current()) {
        session.stopping = true;
        sock.end(undefined);
        return;
      }
      try {
        if (u.qr) {
          session.qrAttempts++;
          const pairPhone = this.pairing.get(id);
          if (pairPhone && !state.creds.registered) {
            // Modo código: pede o código uma vez por tentativa e ignora as renovações do QR
            if (!session.pairingRequested) {
              session.pairingRequested = true;
              const code = await sock.requestPairingCode(pairPhone);
              const pretty = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
              console.log(`[wa] código de pareamento gerado para +${pairPhone.slice(0, 4)}…${pairPhone.slice(-4)} (${pairPhone.length} dígitos)`);
              await this.setStatus(id, 'QRCODE', { qrCode: null, pairingCode: pretty });
            }
          } else {
            await this.setStatus(id, 'QRCODE', { qrCode: await QRCode.toDataURL(u.qr), pairingCode: null });
          }
        }
        if (u.connection === 'open') {
          session.qrAttempts = 0;
          this.pairing.delete(id);
          const phone = sock.user?.id ? jidNormalizedUser(sock.user.id).split('@')[0] : null;
          await this.setStatus(id, 'CONNECTED', { qrCode: null, phone });
          console.log(`[wa] ${conn.name} conectado (${phone})`);
        }
        if (u.connection === 'close') {
          const code = (u.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
          console.log(`[wa] ${conn.name} desconectou (código ${code ?? '?'}: ${u.lastDisconnect?.error?.message ?? ''})`);
          this.sessions.delete(id);
          if (code === DisconnectReason.loggedOut) {
            await fs.rm(path.join(SESSIONS_DIR, id), { recursive: true, force: true });
            await this.setStatus(id, 'DISCONNECTED', { qrCode: null });
          } else if (code === DisconnectReason.timedOut && session.qrAttempts > 0) {
            // QR/código expirou sem uso: para e espera o usuário pedir um novo.
            this.pairing.delete(id);
            await this.setStatus(id, 'DISCONNECTED', { qrCode: null });
          } else {
            const delay = code === DisconnectReason.restartRequired ? 0 : 3000;
            setTimeout(() => {
              if (current()) this.start(id).catch((e) => console.error('[wa] reconnect', e));
            }, delay);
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
      const as = p.media.as ?? 'auto';
      if (as === 'document') await s.sock.sendMessage(jid, { document: buf, mimetype: mime, fileName: p.media.fileName, caption: p.text }, opts);
      else if (as === 'sticker') await s.sock.sendMessage(jid, { sticker: mime === 'image/webp' ? buf : await toStickerWebp(buf, mime) }, opts);
      else if (as === 'voice') await s.sock.sendMessage(jid, { audio: mime.includes('ogg') ? buf : await toOggOpus(buf), mimetype: 'audio/ogg; codecs=opus', ptt: true }, opts);
      else if (mime.startsWith('image/')) await s.sock.sendMessage(jid, { image: buf, mimetype: mime, caption: p.text }, opts);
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
    this.bump(id);
    this.pairing.delete(id);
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
