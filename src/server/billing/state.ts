import type { Company } from '@prisma/client';

export type BillingState = {
  status: string;
  blocked: boolean;
  /** aviso para mostrar no topo do painel */
  warning: string | null;
  daysLeft: number | null;
};

const DAY = 864e5;
const daysUntil = (d: Date) => Math.ceil((+d - Date.now()) / DAY);

/** Situação da assinatura da empresa. Empresas isentas (criadas pelo administrador) nunca bloqueiam. */
export function billingState(c: Pick<Company, 'billingStatus' | 'trialEndsAt' | 'paidUntil' | 'overdueSince'>, graceDays: number, enforce = true): BillingState {
  const s = c.billingStatus;
  // sem Asaas configurado não há como pagar: nunca bloqueia
  if (!enforce) return { status: s, blocked: false, warning: null, daysLeft: null };
  if (s === 'TRIAL') {
    const left = c.trialEndsAt ? daysUntil(c.trialEndsAt) : 0;
    if (left <= 0) return { status: s, blocked: true, warning: 'Seu período de teste terminou.', daysLeft: 0 };
    return { status: s, blocked: false, warning: left <= 3 ? `Seu teste grátis termina em ${left} dia${left > 1 ? 's' : ''}.` : null, daysLeft: left };
  }
  if (s === 'OVERDUE') {
    const since = c.overdueSince ?? new Date();
    const left = graceDays - Math.floor((Date.now() - +since) / DAY);
    if (left <= 0) return { status: s, blocked: true, warning: 'Acesso suspenso por falta de pagamento.', daysLeft: 0 };
    return { status: s, blocked: false, warning: `Pagamento em atraso. O acesso será suspenso em ${left} dia${left > 1 ? 's' : ''}.`, daysLeft: left };
  }
  if (s === 'CANCELED') {
    const left = c.paidUntil ? daysUntil(c.paidUntil) : 0;
    if (left <= 0) return { status: s, blocked: true, warning: 'Assinatura cancelada.', daysLeft: 0 };
    return { status: s, blocked: false, warning: `Assinatura cancelada. O acesso vai até ${c.paidUntil!.toLocaleDateString('pt-BR')}.`, daysLeft: left };
  }
  return { status: s, blocked: false, warning: null, daysLeft: null };
}

export const BILLING_LABEL: Record<string, string> = { EXEMPT: 'Isenta', TRIAL: 'Teste grátis', ACTIVE: 'Ativa', OVERDUE: 'Em atraso', CANCELED: 'Cancelada' };
