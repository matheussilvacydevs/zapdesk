import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import type { AsaasPayment } from '@/server/billing/asaas';
import { applyPaymentEvent } from '@/server/billing/service';
import { getPlatform } from '@/server/platform';

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Webhook do Asaas (configure em Asaas → Integrações → Webhooks, com o token de autenticação). */
export async function POST(req: Request) {
  const { asaas } = await getPlatform(true);
  const token = req.headers.get('asaas-access-token') ?? '';
  if (!asaas.webhookToken || !same(token, asaas.webhookToken)) return NextResponse.json({ error: 'token inválido' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { id?: string; event?: string; payment?: AsaasPayment } | null;
  if (!body?.event) return NextResponse.json({ ok: true });
  const id = body.id ?? `${body.event}:${body.payment?.id}:${body.payment?.status}`;
  // o Asaas entrega "pelo menos uma vez": ignora repetidos
  if (await prisma.billingEvent.findUnique({ where: { id } })) return NextResponse.json({ ok: true, duplicate: true });
  let companyId: string | null = null;
  try {
    if (body.payment && body.event.startsWith('PAYMENT_')) companyId = await applyPaymentEvent(body.event, body.payment);
  } catch (e) {
    console.error('[asaas webhook]', e);
    return NextResponse.json({ error: 'falha ao processar' }, { status: 500 });
  }
  await prisma.billingEvent.create({ data: { id, event: body.event, companyId, payload: body as object } }).catch(() => {});
  return NextResponse.json({ ok: true });
}
