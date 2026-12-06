import webpush from 'web-push';
import { prisma } from '@/lib/prisma';

const KEY = 'vapid';
let vapid: { publicKey: string; privateKey: string } | null = null;

/** Chaves VAPID geradas uma vez e guardadas no banco (painel e worker usam as mesmas). */
export async function getVapid() {
  if (vapid) return vapid;
  let row = await prisma.systemSetting.findUnique({ where: { key: KEY } });
  if (!row) {
    const k = webpush.generateVAPIDKeys();
    row = await prisma.systemSetting.create({ data: { key: KEY, value: JSON.stringify(k) } }).catch(() => prisma.systemSetting.findUniqueOrThrow({ where: { key: KEY } }));
  }
  vapid = JSON.parse(row.value);
  return vapid!;
}

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

export async function sendPush(userIds: string[], payload: PushPayload) {
  if (!userIds.length) return;
  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: [...new Set(userIds)] } } });
  if (!subs.length) return;
  const { publicKey, privateKey } = await getVapid();
  const contact = process.env.APP_URL?.startsWith('https://') ? process.env.APP_URL : 'https://zapdesk.app';
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
        vapidDetails: { subject: contact, publicKey, privateKey }, TTL: 3600, urgency: 'high',
      });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
      else console.error('[push]', code, (e as Error).message);
    }
  }));
}

const lastByTicket = new Map<string, number>();

/** Mensagem nova de cliente: avisa o atendente responsável ou, se está na fila, quem atende aquele setor. */
export async function notifyInbound(ticketId: string, preview: string) {
  const now = Date.now();
  if (now - (lastByTicket.get(ticketId) ?? 0) < 30_000) return; // no máximo 1 aviso a cada 30 s por conversa
  lastByTicket.set(ticketId, now);
  const t = await prisma.ticket.findUnique({ where: { id: ticketId }, include: { contact: { select: { name: true } }, queue: { select: { name: true } } } });
  if (!t || t.status === 'BOT' || t.status === 'CLOSED') return;
  let users: string[];
  if (t.userId) users = [t.userId];
  else {
    const list = await prisma.user.findMany({
      where: { companyId: t.companyId, active: true, role: { not: 'SUPERADMIN' }, ...(t.queueId ? { OR: [{ queues: { some: { queueId: t.queueId } } }, { role: { in: ['ADMIN', 'SUPERVISOR'] } }] } : {}) },
      select: { id: true },
    });
    users = list.map((u) => u.id);
  }
  await sendPush(users, {
    title: t.userId ? t.contact.name : `${t.contact.name} aguardando${t.queue ? ` · ${t.queue.name}` : ''}`,
    body: preview.slice(0, 140) || 'Nova mensagem',
    url: `/atendimentos?ticket=${t.id}`,
    tag: `ticket-${t.id}`,
  });
}

/** Aviso para administradores da empresa (ex.: WhatsApp desconectou). */
export async function notifyAdmins(companyId: string, payload: PushPayload) {
  const admins = await prisma.user.findMany({ where: { companyId, active: true, role: { in: ['ADMIN', 'SUPERVISOR'] } }, select: { id: true } });
  await sendPush(admins.map((a) => a.id), payload);
}
