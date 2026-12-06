import type { BotNode, BotNodeType } from '@prisma/client';
import { autoAssign } from '../services/distribution';
import { prisma } from '@/lib/prisma';
import { formatDoc, greetingByHour, isValidDoc, money, onlyDigits, renderTemplate } from '@/lib/utils';
import { WANTS_HUMAN, aiBotReply } from '../ai/prompts';
import { erpFor, type ErpClient } from '../erp';
import { companySettings, isOpenNow } from '../services/hours';
import { sendToTicket, storeMedia } from '../services/messages';
import { updateTicket } from '../services/tickets';

type ErpAction = Extract<BotNodeType, 'ERP_INVOICE' | 'ERP_UNLOCK' | 'ERP_STATUS'>;
type BotState = {
  nodeId: string | null;
  awaiting?: 'document' | 'contract';
  action?: ErpAction;
  invalid?: number;
  contractIds?: string[];
  /** conversa livre com o assistente de IA */
  mode?: 'ai';
  aiNodeId?: string;
  aiTurns?: number;
  aiSince?: string;
};

const MAX_INVALID = 3;
/** depois de tantas respostas da IA sem resolver, passa para um humano */
const MAX_AI_TURNS = 15;
const FOOTER = '\n\n*0* - Voltar ao menu principal\n*#* - Falar com um atendente';

async function say(ticketId: string, text: string) {
  await sendToTicket(ticketId, { text, fromBot: true });
}

async function getCtx(ticketId: string) {
  const ticket = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    include: { contact: true, connection: true, company: true },
  });
  return { ticket, state: (ticket.botState ?? { nodeId: null }) as BotState };
}

async function setState(ticketId: string, state: BotState) {
  await prisma.ticket.update({ where: { id: ticketId }, data: { botState: state } });
}

async function children(companyId: string, parentId: string | null) {
  return prisma.botNode.findMany({ where: { companyId, parentId }, orderBy: [{ order: 'asc' }, { key: 'asc' }] });
}

function menuText(nodes: BotNode[], withBack: boolean) {
  const lines = nodes.map((n) => `*${n.key}* - ${n.label}`);
  if (withBack) lines.push('*0* - Voltar ao menu principal');
  lines.push('*#* - Falar com um atendente');
  return lines.join('\n');
}

async function showMenu(ticketId: string, companyId: string, nodeId: string | null, intro?: string | null) {
  const opts = await children(companyId, nodeId);
  await say(ticketId, `${intro ? `${intro}\n\n` : ''}${menuText(opts, nodeId !== null)}`);
  await setState(ticketId, { nodeId });
}

export async function botOnNewTicket(ticketId: string) {
  const { ticket } = await getCtx(ticketId);
  const greeting = renderTemplate(ticket.connection.greetingMessage, {
    // contatos sem nome real (ex.: ".") não viram "Olá .!"
    nome: /\p{L}/u.test(ticket.contact.name) ? ticket.contact.name.split(' ')[0] : '',
    empresa: ticket.company.name,
    saudacao: greetingByHour(),
    protocolo: ticket.protocol,
  });
  await showMenu(ticketId, ticket.companyId, null, `${greeting.replace(/ +([!?.,])/g, '$1')}\n\nDigite o número da opção desejada:`);
}

/** Tira o ticket do bot e coloca na fila de espera humana. */
async function toHuman(ticketId: string, queueId: string | null, message?: string | null) {
  const { ticket } = await getCtx(ticketId);
  const queue = queueId ? await prisma.queue.findUnique({ where: { id: queueId } }) : null;
  const settings = companySettings(ticket.company);
  await say(ticketId, message || `Certo! Você será atendido${queue ? ` pelo setor *${queue.name}*` : ''} em instantes. Aguarde, por favor. 😊\nProtocolo: *${ticket.protocol}*`);
  if (!isOpenNow(settings)) await say(ticketId, settings.outOfHoursMessage);
  await updateTicket(ticketId, { status: 'PENDING', queueId: queueId ?? ticket.queueId, botState: undefined });
  await autoAssign(ticketId);
}

export async function botOnMessage(ticketId: string, raw: string) {
  const { ticket, state } = await getCtx(ticketId);
  const text = (raw || '').trim();

  if (text === '#') return toHuman(ticketId, null);
  if (text === '0') return showMenu(ticketId, ticket.companyId, null, 'Menu principal:');

  if (state.mode === 'ai') return aiTurn(ticketId, state);

  if (state.awaiting === 'document' && state.action) {
    if (!isValidDoc(text)) {
      return say(ticketId, `CPF/CNPJ inválido. Digite apenas os números do CPF ou CNPJ do titular.${FOOTER}`);
    }
    await prisma.contact.update({ where: { id: ticket.contactId }, data: { document: onlyDigits(text) } });
    return runErp(ticketId, state.action, onlyDigits(text), state);
  }

  if (state.awaiting === 'contract' && state.action) {
    const idx = Number(text) - 1;
    const id = state.contractIds?.[idx];
    if (!id) return say(ticketId, `Opção inválida. Digite o número do contrato.${FOOTER}`);
    return runErp(ticketId, state.action, ticket.contact.document!, { ...state, contractIds: [id] });
  }

  const opts = await children(ticket.companyId, state.nodeId);
  const node = opts.find((n) => n.key.toLowerCase() === text.toLowerCase());
  if (!node) {
    const invalid = (state.invalid ?? 0) + 1;
    if (invalid >= MAX_INVALID) return toHuman(ticketId, null, 'Não consegui entender. Vou te transferir para um atendente, aguarde um momento.');
    await setState(ticketId, { ...state, invalid });
    return say(ticketId, `Opção inválida. Escolha uma das opções abaixo:\n\n${menuText(opts, state.nodeId !== null)}`);
  }
  return enterNode(ticketId, node);
}

async function enterNode(ticketId: string, node: BotNode) {
  const { ticket } = await getCtx(ticketId);
  switch (node.type) {
    case 'MENU':
      return showMenu(ticketId, ticket.companyId, node.id, node.message || `*${node.label}*`);
    case 'QUEUE':
      return toHuman(ticketId, node.queueId, node.message);
    case 'MESSAGE':
      await setState(ticketId, { nodeId: node.parentId });
      return say(ticketId, `${node.message || node.label}${FOOTER}`);
    case 'AI': {
      const intro = node.message || `Oi! Sou o assistente virtual da *${ticket.company.name}*. Pode me perguntar o que precisar. 😊`;
      await say(ticketId, `${intro}${FOOTER}`);
      // a IA só vê a conversa a partir daqui (sem os menus da URA)
      return setState(ticketId, { nodeId: node.parentId, mode: 'ai', aiNodeId: node.id, aiTurns: 0, aiSince: new Date().toISOString() });
    }
    case 'ERP_INVOICE':
    case 'ERP_UNLOCK':
    case 'ERP_STATUS': {
      if (ticket.contact.document) return runErp(ticketId, node.type, ticket.contact.document, { nodeId: node.parentId });
      await setState(ticketId, { nodeId: node.parentId, awaiting: 'document', action: node.type });
      return say(ticketId, node.message || 'Para continuar, digite o *CPF ou CNPJ* do titular do contrato (somente números):');
    }
  }
}

async function runErp(ticketId: string, action: ErpAction, document: string, state: BotState) {
  const { ticket } = await getCtx(ticketId);
  const erp = await erpFor(ticket.companyId);
  if (!erp) return toHuman(ticketId, null, 'Este serviço está indisponível no momento. Vou te transferir para um atendente.');

  let client: ErpClient | null;
  try {
    client = await erp.findClient(document);
  } catch (e) {
    console.error('[bot] ERP', e);
    return toHuman(ticketId, null, 'Não consegui consultar seu cadastro agora. Vou te transferir para um atendente.');
  }
  if (!client) {
    await prisma.contact.update({ where: { id: ticket.contactId }, data: { document: null } });
    await setState(ticketId, { nodeId: state.nodeId, awaiting: 'document', action });
    return say(ticketId, `Não encontramos cadastro para o documento *${formatDoc(document)}*. Confira e digite novamente:${FOOTER}`);
  }
  await prisma.contact.update({ where: { id: ticket.contactId }, data: { erpClientId: client.id } });

  try {
    if (action === 'ERP_INVOICE') {
      const invoices = await erp.openInvoices(client);
      if (!invoices.length) {
        await say(ticketId, `${client.name.split(' ')[0]}, você não possui faturas em aberto. ✅${FOOTER}`);
      } else {
        await say(ticketId, `Encontrei ${invoices.length} fatura(s) em aberto. Seguem as mais próximas do vencimento:`);
        for (const inv of invoices.slice(0, 3)) {
          const [y, m, d] = inv.dueDate.split('-');
          const lines = [`📄 *Vencimento:* ${d}/${m}/${y}`, `💰 *Valor:* ${money(inv.amount)}`];
          if (inv.url) lines.push(`🔗 ${inv.url}`);
          await say(ticketId, lines.join('\n'));
          if (inv.digitableLine) await say(ticketId, inv.digitableLine);
          if (inv.pixCode) {
            await say(ticketId, '*PIX copia e cola* 👇');
            await say(ticketId, inv.pixCode);
          }
          const pdf = await erp.invoicePdf?.(inv).catch(() => null);
          if (pdf) {
            const p = await storeMedia(ticket.companyId, pdf, 'pdf');
            await sendToTicket(ticketId, { fromBot: true, media: { path: p, mime: 'application/pdf', fileName: `boleto-${inv.id}.pdf` } });
          }
        }
        await say(ticketId, `Posso ajudar em algo mais?${FOOTER}`);
      }
    } else {
      const contracts = client.contracts;
      if (!contracts.length) {
        await say(ticketId, `Não encontrei contratos ativos para esse cadastro.${FOOTER}`);
      } else if (action === 'ERP_STATUS') {
        const lines = contracts.map((c, i) => `*${i + 1}.* ${c.plan ?? 'Contrato ' + c.id}\nSituação: *${c.statusLabel}*${c.address ? `\n📍 ${c.address}` : ''}`);
        await say(ticketId, `${lines.join('\n\n')}${FOOTER}`);
      } else {
        // ERP_UNLOCK: se houver mais de um contrato bloqueado, pergunta qual
        const chosen = state.contractIds?.length === 1 ? contracts.filter((c) => c.id === state.contractIds![0]) : contracts.filter((c) => c.blocked);
        if (!chosen.length) {
          await say(ticketId, `Seu acesso não está bloqueado. Se estiver sem conexão, tente reiniciar o roteador. Se continuar, digite *#* para falar com o suporte.${FOOTER}`);
        } else if (chosen.length > 1) {
          await setState(ticketId, { nodeId: state.nodeId, awaiting: 'contract', action, contractIds: chosen.map((c) => c.id) });
          return say(ticketId, `Qual contrato deseja desbloquear?\n\n${chosen.map((c, i) => `*${i + 1}* - ${c.plan ?? c.id} (${c.address ?? ''})`).join('\n')}`);
        } else {
          const r = await erp.trustUnlock(client, chosen[0]);
          await say(ticketId, `${r.ok ? '✅' : '⚠️'} ${r.message}${r.ok ? '\nPode levar alguns minutos para a conexão voltar. Se necessário, reinicie o roteador.' : ''}${FOOTER}`);
        }
      }
    }
  } catch (e) {
    console.error('[bot] ERP', e);
    return toHuman(ticketId, null, 'Tive um problema ao consultar o sistema. Vou te transferir para um atendente.');
  }
  await setState(ticketId, { nodeId: state.nodeId });
}

/** Uma rodada de conversa com o assistente de IA. */
async function aiTurn(ticketId: string, state: BotState) {
  const node = state.aiNodeId ? await prisma.botNode.findUnique({ where: { id: state.aiNodeId } }) : null;
  const last = await prisma.message.findFirst({ where: { ticketId, fromMe: false }, orderBy: { createdAt: 'desc' } });
  if (last && WANTS_HUMAN.test(last.body)) return toHuman(ticketId, node?.queueId ?? null);
  const turns = (state.aiTurns ?? 0) + 1;
  if (turns > MAX_AI_TURNS) return toHuman(ticketId, node?.queueId ?? null, 'Vou te passar para um de nossos atendentes para continuar, aguarde um momento.');
  let r: Awaited<ReturnType<typeof aiBotReply>>;
  try {
    r = await aiBotReply(ticketId, state.aiSince ? new Date(state.aiSince) : undefined);
  } catch (e) {
    console.error('[bot] IA', (e as Error).message);
    r = null;
  }
  if (!r) return toHuman(ticketId, node?.queueId ?? null, 'O assistente virtual está indisponível agora. Vou te transferir para um atendente.');
  if (r.handoff) return toHuman(ticketId, node?.queueId ?? null, r.text || null);
  await setState(ticketId, { ...state, aiTurns: turns });
  await say(ticketId, r.text);
}
