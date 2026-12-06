import { z } from 'zod';
import { route } from '@/lib/api';
import { aiAssist } from '@/server/ai/prompts';
import { getTicketFor } from '@/server/services/access';

export const maxDuration = 60;

/** Ferramentas de IA do atendente: sugerir resposta, melhorar texto, resumir conversa. */
export const POST = route<{ id: string }>(async (req, s, { id }) => {
  const b = z.object({ action: z.enum(['suggest', 'improve', 'summarize']), text: z.string().max(4000).default('') }).parse(await req.json());
  const t = await getTicketFor(s, id);
  return aiAssist(s.companyId, t.contactId, b.action, b.text, s.name);
});
