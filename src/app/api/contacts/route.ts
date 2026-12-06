import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';
import { onlyDigits } from '@/lib/utils';

export const GET = route(async (req, s) => {
  const q = new URL(req.url).searchParams.get('search')?.trim();
  const digits = q ? onlyDigits(q) : '';
  return prisma.contact.findMany({
    where: {
      companyId: s.companyId,
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, ...(digits ? [{ number: { contains: digits } }, { document: { contains: digits } }] : [])] } : {}),
    },
    include: { tags: { include: { tag: true } }, _count: { select: { tickets: true } } },
    orderBy: { updatedAt: 'desc' },
    take: 200,
  });
});

export const POST = route(async (req, s) => {
  const b = z.object({ name: z.string().min(1), number: z.string().min(8), email: z.string().optional(), document: z.string().optional() }).parse(await req.json());
  const number = onlyDigits(b.number);
  return prisma.contact.create({
    data: { companyId: s.companyId, name: b.name, number, jid: `${number}@s.whatsapp.net`, email: b.email, document: b.document ? onlyDigits(b.document) : null },
  });
});
