import { z } from 'zod';
import { ADMINS, HttpError, route } from '@/lib/api';
import { erpFor } from '@/server/erp';

// Consulta um CPF/CNPJ no ERP configurado, para validar a integração.
export const POST = route(async (req, s) => {
  const { document } = z.object({ document: z.string().min(11) }).parse(await req.json());
  const erp = await erpFor(s.companyId);
  if (!erp) throw new HttpError(400, 'Nenhuma integração ativa');
  const client = await erp.findClient(document.replace(/\D/g, ''));
  if (!client) return { found: false };
  const invoices = await erp.openInvoices(client);
  return { found: true, client, invoices };
}, { roles: ADMINS });
