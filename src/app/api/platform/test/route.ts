import { z } from 'zod';
import { HttpError, route } from '@/lib/api';
import { requireOwner } from '@/server/owner';
import { asaas, toBeneficiary, type CommercialInfo } from '@/server/billing/asaas';
import { sendEmail } from '@/server/email';

/** Testa a chave do Asaas (mostra os dados comerciais) ou o envio de e-mail. */
export const POST = route(async (req, s) => {
  await requireOwner(s);
  const b = z.object({ what: z.enum(['asaas', 'email']), to: z.string().email().optional() }).parse(await req.json());
  try {
    if (b.what === 'asaas') return { beneficiary: toBeneficiary(await asaas<CommercialInfo>('/myAccount/commercialInfo/')) };
    await sendEmail({ to: b.to!, subject: 'Teste de e-mail do ZapDesk', text: `Olá, ${s.name}! O envio de e-mails do ZapDesk está funcionando.` });
    return { ok: true };
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
}, { roles: ['SUPERADMIN'] });
