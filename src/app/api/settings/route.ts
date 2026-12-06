import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, route } from '@/lib/api';
import { companySettings } from '@/server/services/hours';

export const GET = route(async (_req, s) => {
  const c = await prisma.company.findUniqueOrThrow({ where: { id: s.companyId } });
  const activeUsers = await prisma.user.count({ where: { companyId: s.companyId, active: true, role: { not: 'SUPERADMIN' } } });
  const connections = await prisma.connection.count({ where: { companyId: s.companyId } });
  return { name: c.name, settings: companySettings(c), plan: { maxUsers: c.maxUsers, maxConnections: c.maxConnections, activeUsers, connections } };
});

export const PUT = route(async (req, s) => {
  const b = z.object({
    name: z.string().min(1).optional(),
    settings: z.object({
      businessHours: z.object({
        enabled: z.boolean(),
        days: z.record(z.string(), z.object({ active: z.boolean(), open: z.string().regex(/^\d\d:\d\d$/), close: z.string().regex(/^\d\d:\d\d$/) })),
      }),
      outOfHoursMessage: z.string(),
      signMessages: z.boolean(),
      timezone: z.string(),
      ratingEnabled: z.boolean(),
      ratingMessage: z.string().trim().min(1).max(500),
      ratingThanks: z.string().trim().min(1).max(500),
      autoAssign: z.boolean(),
    }).partial(),
  }).parse(await req.json());
  const c = await prisma.company.findUniqueOrThrow({ where: { id: s.companyId } });
  const merged = { ...companySettings(c), ...b.settings };
  const u = await prisma.company.update({ where: { id: s.companyId }, data: { name: b.name, settings: merged } });
  return { name: u.name, settings: companySettings(u) };
}, { roles: ADMINS });
