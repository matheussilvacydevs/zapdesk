import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { isValidDoc } from '@/lib/utils';
import { AsaasError } from '@/server/billing/asaas';
import { ensureSubscription } from '@/server/billing/service';

/** Gera (ou reaproveita) a assinatura e devolve o link de pagamento do Asaas. */
export const POST = route(async (req, s) => {
  const b = z.object({ plan: z.string().optional(), document: z.string().optional() }).parse(await req.json().catch(() => ({})));
  if (b.document) {
    const doc = b.document.replace(/\D/g, '');
    if (!isValidDoc(doc)) throw new HttpError(400, 'CPF ou CNPJ inválido');
    await prisma.company.update({ where: { id: s.companyId }, data: { document: doc } });
  }
  try {
    const p = await ensureSubscription(s.companyId, b.plan);
    return { invoiceUrl: p?.invoiceUrl ?? null, payment: p };
  } catch (e) {
    if (e instanceof AsaasError) throw new HttpError(502, `Asaas: ${e.message}`);
    throw e;
  }
}, { roles: ADMINS });
