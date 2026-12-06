import { prisma } from '@/lib/prisma';
import { HttpError } from '@/lib/api';
import { planById } from '@/lib/plans';
import { asaas, type AsaasPayment } from './asaas';

const today = () => new Date().toISOString().slice(0, 10);

/** Cria (se preciso) cliente e assinatura mensal no Asaas e devolve a cobrança em aberto. */
export async function ensureSubscription(companyId: string, planId?: string) {
  let c = await prisma.company.findUniqueOrThrow({ where: { id: companyId }, include: { users: { where: { role: 'ADMIN', active: true }, orderBy: { createdAt: 'asc' }, take: 1 } } });
  const plan = planById(planId ?? c.plan);
  if (!plan) throw new HttpError(400, 'Escolha um plano');
  const doc = (c.document ?? '').replace(/\D/g, '');
  if (doc.length !== 11 && doc.length !== 14) throw new HttpError(400, 'Informe o CPF ou CNPJ da empresa para gerar a cobrança');
  const admin = c.users[0];

  if (!c.asaasCustomerId) {
    const cust = await asaas<{ id: string }>('/customers', {
      body: { name: c.name, cpfCnpj: doc, email: admin?.email, mobilePhone: c.phone ?? undefined, externalReference: c.id, notificationDisabled: false },
    });
    c = await prisma.company.update({ where: { id: c.id }, data: { asaasCustomerId: cust.id }, include: { users: { where: { role: 'ADMIN', active: true }, take: 1 } } });
  }

  if (c.asaasSubscriptionId && planId && planId !== c.plan) {
    // troca de plano: atualiza o valor da assinatura e das cobranças em aberto
    await asaas(`/subscriptions/${c.asaasSubscriptionId}`, { method: 'PUT', body: { value: plan.price, description: `ZapDesk — plano ${plan.name}`, updatePendingPayments: true } });
    await prisma.company.update({ where: { id: c.id }, data: { plan: plan.id, maxUsers: plan.maxUsers, maxConnections: plan.maxConnections } });
  }

  if (!c.asaasSubscriptionId) {
    const sub = await asaas<{ id: string }>('/subscriptions', {
      body: {
        // durante o teste, a 1ª cobrança vence no fim do teste (pode ser paga antes)
        customer: c.asaasCustomerId, billingType: 'UNDEFINED', value: plan.price, cycle: 'MONTHLY',
        nextDueDate: c.billingStatus === 'TRIAL' && c.trialEndsAt && c.trialEndsAt > new Date() ? c.trialEndsAt.toISOString().slice(0, 10) : today(),
        description: `ZapDesk — plano ${plan.name}`, externalReference: c.id,
      },
    });
    await prisma.company.update({ where: { id: c.id }, data: { asaasSubscriptionId: sub.id, plan: plan.id, maxUsers: plan.maxUsers, maxConnections: plan.maxConnections } });
    c.asaasSubscriptionId = sub.id;
  }
  return openPayment(c.asaasSubscriptionId!);
}

export async function listPayments(subscriptionId: string) {
  const r = await asaas<{ data: AsaasPayment[] }>(`/subscriptions/${subscriptionId}/payments`);
  return r.data.sort((a, b) => b.dueDate.localeCompare(a.dueDate));
}

/** Cobrança mais antiga ainda não paga (a que o cliente deve pagar agora). */
export async function openPayment(subscriptionId: string) {
  const list = await listPayments(subscriptionId);
  return list.filter((p) => p.status === 'PENDING' || p.status === 'OVERDUE').sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null;
}

export async function cancelSubscription(companyId: string) {
  const c = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
  if (c.asaasSubscriptionId) await asaas(`/subscriptions/${c.asaasSubscriptionId}`, { method: 'DELETE' });
  return prisma.company.update({ where: { id: companyId }, data: { billingStatus: 'CANCELED', asaasSubscriptionId: null } });
}

/** Aplica um evento de webhook do Asaas na empresa correspondente. */
export async function applyPaymentEvent(event: string, p: AsaasPayment) {
  const c = await prisma.company.findFirst({
    where: { OR: [p.subscription ? { asaasSubscriptionId: p.subscription } : {}, { asaasCustomerId: p.customer }, p.externalReference ? { id: p.externalReference } : {}].filter((o) => Object.keys(o).length) },
  });
  if (!c) return null;
  if (event === 'PAYMENT_CONFIRMED' || event === 'PAYMENT_RECEIVED') {
    const due = new Date(`${p.dueDate}T12:00:00`);
    const next = new Date(due);
    next.setMonth(next.getMonth() + 1);
    const paidUntil = c.paidUntil && c.paidUntil > next ? c.paidUntil : next;
    await prisma.company.update({ where: { id: c.id }, data: { billingStatus: c.billingStatus === 'CANCELED' ? 'CANCELED' : 'ACTIVE', paidUntil, overdueSince: null, active: true, pending: false } });
  } else if (event === 'PAYMENT_OVERDUE' || event === 'PAYMENT_CHARGEBACK_REQUESTED' || event === 'PAYMENT_REFUNDED') {
    if (c.billingStatus !== 'EXEMPT') await prisma.company.update({ where: { id: c.id }, data: { billingStatus: 'OVERDUE', overdueSince: c.overdueSince ?? new Date() } });
  }
  return c.id;
}
