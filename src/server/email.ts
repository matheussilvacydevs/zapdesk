import { getPlatform } from './platform';

/** Envia e-mail pelo Resend (configurado em Plataforma → Configurações). */
export async function sendEmail(m: { to: string; subject: string; text: string; html?: string }) {
  const { email, site } = await getPlatform();
  if (!email.resendKey || !email.from) throw new Error('Envio de e-mail não configurado');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${email.resendKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: email.from, to: [m.to], subject: m.subject, text: m.text, html: m.html ?? htmlEmail(m.text, site.legalName), reply_to: site.email || undefined }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(`Resend: ${j.message ?? res.status}`);
  }
}

export async function emailConfigured() {
  const { email } = await getPlatform();
  return !!(email.resendKey && email.from);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Corpo HTML simples: links viram botões. */
function htmlEmail(text: string, footer: string) {
  const body = esc(text)
    .replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" style="display:inline-block;background:#059669;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Abrir link</a>')
    .replace(/\n/g, '<br>');
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#1e293b"><div style="font-size:20px;font-weight:800;margin-bottom:16px">Zap<span style="color:#059669">Desk</span></div><div style="font-size:15px;line-height:1.6">${body}</div><div style="margin-top:24px;font-size:12px;color:#94a3b8">${esc(footer || 'ZapDesk')}</div></div>`;
}
