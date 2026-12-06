import { z } from 'zod';

export const userSelect = { id: true, name: true, email: true, role: true, active: true, online: true, lastLoginAt: true, queues: { select: { queueId: true } } } as const;

export const NodeBody = z.object({
  parentId: z.string().nullable().optional(),
  key: z.string().min(1).max(3),
  label: z.string().min(1),
  type: z.enum(['MENU', 'QUEUE', 'MESSAGE', 'ERP_INVOICE', 'ERP_UNLOCK', 'ERP_STATUS', 'AI']),
  message: z.string().nullable().optional(),
  queueId: z.string().nullable().optional(),
  order: z.number().int().optional(),
});
