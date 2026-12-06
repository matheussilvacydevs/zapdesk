import { prisma } from '@/lib/prisma';
import { ADMINS, route } from '@/lib/api';
import { DEMO_COMPANY_ID } from '@/lib/demo';
import { planById } from '@/lib/plans';
import { beneficiary } from '@/server/billing/asaas';
import { listPayments } from '@/server/billing/service';
import { billingState } from '@/server/billing/state';
import { getPlatform } from '@/server/platform';

export const GET = route(async (_req, s) => {
  const c = await prisma.company.findUniqueOrThrow({ where: { id: s.companyId } });
  const p = await getPlatform();
  const configured = !!p.asaas.apiKey;
  const payments = configured && c.asaasSubscriptionId ? await listPayments(c.asaasSubscriptionId).catch(() => []) : [];
  return {
    configured,
    sandbox: p.asaas.env === 'sandbox',
    company: { name: c.name, document: c.document, plan: c.plan, planName: planById(c.plan)?.name ?? null, trialEndsAt: c.trialEndsAt, paidUntil: c.paidUntil, hasSubscription: !!c.asaasSubscriptionId },
    state: billingState(c, p.billing.graceDays, configured),
    // a demonstração é aberta a visitantes: não mostra os dados do dono
    beneficiary: configured && c.id !== DEMO_COMPANY_ID ? await beneficiary() : null,
    payments: payments.slice(0, 24).map((x) => ({ id: x.id, value: x.value, status: x.status, dueDate: x.dueDate, paymentDate: x.paymentDate ?? null, invoiceUrl: x.invoiceUrl, billingType: x.billingType })),
  };
}, { roles: ADMINS });
