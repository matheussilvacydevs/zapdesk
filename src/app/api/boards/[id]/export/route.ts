import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';
import { csvResponse, fmtDate, fmtNum, toCsv } from '@/lib/csv';
import { boardFor } from '@/server/services/kanban';

export const GET = route<{ id: string }>(async (_req, s, { id }) => {
  const b = await boardFor(s.companyId, id);
  const cards = await prisma.card.findMany({
    where: { boardId: id },
    include: { column: { select: { name: true, position: true } }, contact: { select: { name: true, number: true } }, assignee: { select: { name: true } } },
    orderBy: [{ column: { position: 'asc' } }, { position: 'asc' }],
  });
  const csv = toCsv(
    ['Etapa', 'Título', 'Cliente', 'WhatsApp', 'Valor (R$)', 'Responsável', 'Prazo', 'Anotações', 'Criado em', 'Atualizado em'],
    cards.map((c) => [c.column.name, c.title, c.contact?.name, c.contact?.number, fmtNum(c.value), c.assignee?.name, c.dueDate?.toLocaleDateString('pt-BR'), c.notes, fmtDate(c.createdAt), fmtDate(c.updatedAt)]),
  );
  return csvResponse(`kanban_${b.name.replace(/[^\w-]+/g, '_')}.csv`, csv);
});
