import { ADMINS, HttpError, route } from '@/lib/api';
import { AsaasError } from '@/server/billing/asaas';
import { cancelSubscription } from '@/server/billing/service';

export const POST = route(async (_req, s) => {
  try {
    await cancelSubscription(s.companyId);
    return { ok: true };
  } catch (e) {
    if (e instanceof AsaasError) throw new HttpError(502, `Asaas: ${e.message}`);
    throw e;
  }
}, { roles: ADMINS });
