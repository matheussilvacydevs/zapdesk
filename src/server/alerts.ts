import { prisma } from '@/lib/prisma';
import { emailConfigured, sendEmail } from './email';
import { notifyAdmins } from './push';

/** WhatsApp de uma empresa caiu: avisa administradores por notificação e e-mail. */
export async function alertDisconnected(companyId: string, connName: string) {
  const title = `WhatsApp "${connName}" desconectado`;
  const body = 'Os clientes não estão sendo atendidos. Abra Conexões e leia o QR code novamente.';
  await notifyAdmins(companyId, { title, body, url: '/conexoes', tag: `conn-${connName}` });
  if (!(await emailConfigured())) return;
  const admins = await prisma.user.findMany({ where: { companyId, active: true, role: 'ADMIN' }, select: { email: true, name: true } });
  const origin = process.env.APP_URL || '';
  for (const a of admins) {
    await sendEmail({ to: a.email, subject: `⚠️ ${title}`, text: `Olá, ${a.name.split(' ')[0]}!\n\nO WhatsApp "${connName}" foi desconectado do ZapDesk. ${body}\n\n${origin}/conexoes` }).catch((e) => console.error('[alerta email]', e));
  }
}
