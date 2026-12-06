import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';

export const GET = route(async (_req, s) =>
  prisma.connection.findMany({ where: { companyId: s.companyId }, orderBy: { createdAt: 'asc' } }),
);

export const POST = route(async (req, s) => {
  const b = z.object({ name: z.string().min(1) }).parse(await req.json());
  const total = await prisma.connection.count({ where: { companyId: s.companyId } });
  const company = await prisma.company.findUniqueOrThrow({ where: { id: s.companyId } });
  if (company.maxConnections && total >= company.maxConnections) throw new HttpError(403, `Limite do plano atingido (${company.maxConnections} conexão(ões)). Fale com o suporte.`);
  const first = total === 0;
  return prisma.connection.create({ data: { companyId: s.companyId, name: b.name, isDefault: first } });
}, { roles: ADMINS });
