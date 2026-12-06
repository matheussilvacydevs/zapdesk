import { z } from 'zod';
import { ADMINS, route } from '@/lib/api';
import { boletoFor, ownPayment, PAID, payWithCard, pixFor } from '@/server/billing/checkout';

type P = { id: string };

/** Dados para pagar dentro do ZapDesk: QR Code Pix, linha digitável e status. `?status=1` só consulta o status. */
export const GET = route<P>(async (req, s, { id }) => {
  const { p } = await ownPayment(s.companyId, id);
  const paid = PAID.includes(p.status);
  if (paid || new URL(req.url).searchParams.get('status')) return { id: p.id, status: p.status, paid, value: p.value, dueDate: p.dueDate };
  const [pix, boleto] = await Promise.all([pixFor(id), boletoFor(id)]);
  return { id: p.id, status: p.status, paid, value: p.value, dueDate: p.dueDate, description: p.description, invoiceUrl: p.invoiceUrl, bankSlipUrl: p.bankSlipUrl ?? null, pix, boleto };
}, { roles: ADMINS });

const digits = (min: number, max: number, msg: string) => z.string().transform((v) => v.replace(/\D/g, '')).refine((v) => v.length >= min && v.length <= max, msg);

export const POST = route<P>(async (req, s, { id }) => {
  const b = z.object({
    card: z.object({
      holderName: z.string().trim().min(3, 'Nome impresso no cartão'),
      number: digits(13, 19, 'Número do cartão inválido'),
      expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/, 'Mês de validade inválido'),
      expiryYear: z.string().regex(/^20\d\d$/, 'Ano de validade inválido'),
      ccv: z.string().regex(/^\d{3,4}$/, 'Código de segurança inválido'),
    }),
    holder: z.object({
      name: z.string().trim().min(3, 'Nome do titular'),
      email: z.string().trim().email('E-mail inválido'),
      cpfCnpj: digits(11, 14, 'CPF/CNPJ do titular inválido'),
      postalCode: digits(8, 8, 'CEP inválido'),
      addressNumber: z.string().trim().min(1, 'Número do endereço'),
      phone: digits(10, 11, 'Telefone inválido'),
    }),
    autoRenew: z.boolean().default(true),
  }).parse(await req.json());
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';
  return payWithCard(s.companyId, id, b, ip);
}, { roles: ADMINS });
