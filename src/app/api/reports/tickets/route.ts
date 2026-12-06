import { prisma } from '@/lib/prisma';
import { MANAGERS, route } from '@/lib/api';
import { csvResponse, fmtDate, toCsv } from '@/lib/csv';

const STATUS: Record<string, string> = { BOT: 'No bot', PENDING: 'Aguardando', OPEN: 'Em atendimento', CLOSED: 'Encerrado' };
const mins = (a?: Date | null, b?: Date | null) => (a && b ? Math.round((+b - +a) / 60000) : '');

export const GET = route(async (req, s) => {
  const u = new URL(req.url);
  const ok = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const f = ok(u.searchParams.get('from')) ?? new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const t = ok(u.searchParams.get('to')) ?? new Date().toISOString().slice(0, 10);
  const from = new Date(`${f}T00:00:00-03:00`);
  const to = new Date(`${t}T23:59:59-03:00`);
  const list = await prisma.ticket.findMany({
    where: { companyId: s.companyId, createdAt: { gte: from, lte: to } },
    include: { contact: { select: { name: true, number: true, document: true } }, queue: { select: { name: true } }, user: { select: { name: true } }, connection: { select: { name: true } } },
    orderBy: { createdAt: 'asc' },
    take: 50000,
  });
  const csv = toCsv(
    ['Protocolo', 'Cliente', 'WhatsApp', 'CPF/CNPJ', 'Conexão', 'Setor', 'Atendente', 'Situação', 'Aberto em', 'Aceito em', 'Encerrado em', 'Espera (min)', 'Duração (min)', 'Nota'],
    list.map((t) => [t.protocol, t.contact.name, t.contact.number, t.contact.document, t.connection.name, t.queue?.name, t.user?.name, STATUS[t.status], fmtDate(t.createdAt), fmtDate(t.acceptedAt), fmtDate(t.closedAt), mins(t.createdAt, t.acceptedAt), mins(t.acceptedAt, t.closedAt), t.rating]),
  );
  return csvResponse(`atendimentos_${f}_a_${t}.csv`, csv);
}, { roles: MANAGERS });
