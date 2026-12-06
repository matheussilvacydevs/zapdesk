import { prisma } from '@/lib/prisma';
import { aiConfigFor, askAi, conversationText } from './zone';

export const HANDOFF_TAG = '[ATENDENTE]';

/** Cliente pedindo uma pessoa: transfere sem depender da IA (vários modelos se confundem com isso). */
export const WANTS_HUMAN = /\b(atendente|humano|pessoa|operador|falar com (algu[eé]m|voc[eê]s)|suporte humano)\b/i;
/** A IA disse que vai transferir/verificar com a equipe → transfere de verdade. */
const SAYS_HANDOFF = /(transferir|encaminhar|passar|verificar)[^.!?\n]{0,40}\b(atendente|equipe|especialista)/i;

function plainBullets(text: string) {
  return text
    .split('\n')
    .map((l) => l.replace(/[*_]{1,2}/g, '').replace(/^\s*(?:[-•]|\d+[.)])\s+/, '• ').trimEnd())
    .filter((l, i, a) => l.trim() || (a[i - 1] ?? '').trim())
    .join('\n')
    .trim();
}

function tidy(text: string) {
  return text
    .replace(/\*\*([^*\n]+)\*\*/g, '*$1*') // markdown → negrito do WhatsApp
    .replace(/^\s*(assistente|atendente|resposta|mensagem)\s*:\s*/i, '')
    .replace(/^["“](.*)["”]$/s, '$1')
    .trim();
}

function companyBlock(name: string, instructions: string) {
  return `### Empresa\n${name}\n\n### Informações da empresa (use somente isto como fonte)\n${instructions.trim() || '(nenhuma informação cadastrada)'}`;
}

/** Resposta do assistente virtual do chatbot. `handoff` = cliente deve ir para um humano. */
export async function aiBotReply(ticketId: string, since?: Date) {
  const built = await buildBotPrompt(ticketId, since);
  if (!built) return null;
  const r = await askAi(built.cfg, built.prompt, 45000, { rejectRefusals: true });
  const text = tidy(r.text);
  const handoff = text.includes(HANDOFF_TAG) || SAYS_HANDOFF.test(text);
  return { text: text.replace(HANDOFF_TAG, '').trim(), handoff, model: r.model };
}

/**
 * Monta o pedido para a IA de forma direta (informações → conversa → mensagem atual).
 * Só entra a conversa desde que o cliente abriu o assistente (`since`), sem os menus da URA:
 * histórico poluído faz vários modelos recusarem.
 */
export async function buildBotPrompt(ticketId: string, since?: Date) {
  const t = await prisma.ticket.findUniqueOrThrow({ where: { id: ticketId }, include: { company: true } });
  const cfg = await aiConfigFor(t.companyId);
  if (!cfg) return null;
  const lines = (await conversationText(t.contactId, 12, since)).split('\n').filter(Boolean);
  // a última mensagem do cliente vira a "mensagem atual"
  let current = '';
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].startsWith('Cliente: ')) { current = lines[i].slice(9); lines.splice(i); break; }
  }
  const history = lines.map((l) => l.replace(/^Assistente: /, 'Empresa: ').replace(/^Atendente( \([^)]*\))?: /, 'Empresa: ')).join('\n');
  const prompt = [
    `Responda a um cliente da empresa "${t.company.name}" que está falando com o atendimento pelo WhatsApp.`,
    '',
    'Informações da empresa (use só isto; se a resposta não estiver aqui, diga que vai verificar com um atendente):',
    cfg.instructions.trim() || '(sem informações cadastradas)',
    '',
    ...(history ? ['Conversa anterior:', history, ''] : []),
    `Mensagem atual do cliente: "${current}"`,
    '',
    'Como responder:',
    '- Português do Brasil, cordial, no máximo 4 linhas. Pode usar *negrito*.',
    '- Não invente telefones, preços, prazos ou promoções que não estejam nas informações.',
    `- Se o cliente pedir para falar com uma pessoa/atendente, ou a dúvida não puder ser resolvida com as informações acima, diga numa frase curta que vai transferir para um atendente e coloque ${HANDOFF_TAG} no final.`,
    '- Escreva apenas o texto da resposta.',
  ].join('\n');
  return { cfg, prompt };
}

export type AssistAction = 'suggest' | 'improve' | 'summarize';

/** Ferramentas do atendente dentro do chat. */
export async function aiAssist(companyId: string, contactId: string, action: AssistAction, draft: string, agentName: string) {
  const cfg = await aiConfigFor(companyId);
  if (!cfg) throw new Error('A inteligência artificial não está ativada (Integrações › Inteligência artificial)');
  if (!cfg.assistEnabled) throw new Error('As ferramentas de IA para atendentes estão desativadas');
  const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
  let prompt: string;
  if (action === 'improve') {
    if (!draft.trim()) throw new Error('Escreva a mensagem primeiro para a IA melhorar');
    prompt = [
      'Reescreva a mensagem abaixo de um atendente para um cliente no WhatsApp: corrija ortografia e gramática e deixe cordial e profissional, mantendo o mesmo sentido e um tamanho parecido. Português do Brasil.',
      'Responda somente com a mensagem reescrita, sem aspas e sem explicações.',
      '',
      `Mensagem: ${draft}`,
    ].join('\n');
  } else {
    const history = await conversationText(contactId, action === 'summarize' ? 40 : 20);
    if (!history) throw new Error('Ainda não há mensagens nesta conversa');
    prompt =
      action === 'suggest'
        ? [
            `Você ajuda ${agentName}, atendente da empresa "${company.name}", a responder clientes no WhatsApp.`,
            'Escreva a próxima mensagem do atendente para o cliente: curta, cordial, objetiva, em português do Brasil. Não invente informações que não estejam abaixo.',
            draft.trim() ? `Use esta ideia do atendente como base: ${draft}` : '',
            '',
            companyBlock(company.name, cfg.instructions),
            '',
            '### Conversa',
            history,
            '',
            'Responda somente com o texto da mensagem, sem aspas e sem prefixo.',
          ].join('\n')
        : [
            'Resuma o atendimento abaixo para outro atendente, em português do Brasil, em no máximo 5 tópicos curtos:',
            'motivo do contato, o que já foi feito/respondido, e o que está pendente.',
            '',
            '### Conversa',
            history,
          ].join('\n');
  }
  const r = await askAi(cfg, prompt, 50000, { rejectRefusals: true });
  const text = tidy(r.text);
  // o resumo vira nota interna: tópicos limpos, sem marcações soltas
  return { text: action === 'summarize' ? plainBullets(text) : text, model: r.model };
}
