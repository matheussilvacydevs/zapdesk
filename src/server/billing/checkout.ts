import { prisma } from '@/lib/prisma';
import { HttpError } from '@/lib/api';
import { asaas, AsaasError, type AsaasPayment } from './asaas';
import { applyPaymentEvent } from './service';

export const PAID = ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'];

/** Busca a cobrança no Asaas garantindo que é desta empresa. */
export async function ownPayment(companyId: string, paymentId: string) {
  const c = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId)) throw new HttpError(400, 'Cobrança inválida');
  const p = await asaas<AsaasPayment>(`/payments/${paymentId}`);
  const mine = (c.asaasCustomerId && p.customer === c.asaasCustomerId) || (c.asaasSubscriptionId && p.subscription === c.asaasSubscriptionId);
  if (!mine) throw new HttpError(404, 'Cobrança não encontrada');
  // se já foi paga e o webhook ainda não chegou, libera na hora
  if (PAID.includes(p.status)) await applyPaymentEvent('PAYMENT_RECEIVED', p);
  return { c, p };
}

export async function pixFor(paymentId: string) {
  return asaas<{ encodedImage: string; payload: string; expirationDate: string }>(`/payments/${paymentId}/pixQrCode`).catch(() => null);
}
export async function boletoFor(paymentId: string) {
  return asaas<{ identificationField: string; barCode: string }>(`/payments/${paymentId}/identificationField`).catch(() => null);
}

export type CardInput = {
  card: { holderName: string; number: string; expiryMonth: string; expiryYear: string; ccv: string };
  holder: { name: string; email: string; cpfCnpj: string; postalCode: string; addressNumber: string; phone: string };
  autoRenew: boolean;
};

/** Cobra o cartão (os dados passam direto para o Asaas; nada é guardado aqui). */
export async function payWithCard(companyId: string, paymentId: string, input: CardInput, remoteIp: string) {
  const { c, p } = await ownPayment(companyId, paymentId);
  if (PAID.includes(p.status)) return { status: p.status, renew: false };
  const body = { creditCard: input.card, creditCardHolderInfo: input.holder };
  let paid: AsaasPayment & { threeDSecureChallengeUrl?: string | null };
  try {
    paid = await asaas(`/payments/${paymentId}/payWithCreditCard`, { body });
  } catch (e) {
    if (e instanceof AsaasError) throw new HttpError(402, e.message);
    throw e;
  }
  if (PAID.includes(paid.status)) await applyPaymentEvent('PAYMENT_CONFIRMED', paid);
  // cobrar os próximos meses automaticamente no mesmo cartão
  let renew = false;
  if (input.autoRenew && c.asaasSubscriptionId && PAID.includes(paid.status)) {
    try {
      await asaas(`/subscriptions/${c.asaasSubscriptionId}`, { method: 'PUT', body: { billingType: 'CREDIT_CARD' } });
      try {
        await asaas(`/subscriptions/${c.asaasSubscriptionId}/updateCreditCard`, { body: { ...body, remoteIp } });
        renew = true;
      } catch {
        await asaas(`/subscriptions/${c.asaasSubscriptionId}`, { method: 'PUT', body: { billingType: 'UNDEFINED' } }).catch(() => {});
      }
    } catch { /* fica como está: o cliente paga por Pix/boleto nos próximos meses */ }
  }
  return { status: paid.status, renew, challengeUrl: paid.threeDSecureChallengeUrl ?? null };
}
