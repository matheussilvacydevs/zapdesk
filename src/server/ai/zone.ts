import { prisma } from '@/lib/prisma';

/**
 * IA via Zone (zone.api.br): tenta os modelos em cascata até um responder.
 * A chave fica no banco (AiConfig) — nunca no código.
 */

export type AiModel = { nome: string; rota: string; param?: string; timeout: number };

export const AI_MODELS: AiModel[] = [
  { nome: 'GPT 6 Luna', rota: '/api/ia/gpt-6-luna', timeout: 30000 },
  { nome: 'GPT 5.6 Sol', rota: '/api/ia/gpt-5-6-sol', timeout: 30000 },
  { nome: 'Llama 3.3 70B Instruct', rota: '/api/ia/llama-3.3-70b-instruct', timeout: 18000 },
  { nome: 'DeepSeek V4 Flash', rota: '/api/ia/deepseek-v4-flash', timeout: 18000 },
  { nome: 'GPT OSS 120B', rota: '/api/ia/gpt-oss-120b', timeout: 18000 },
  { nome: 'Gemini 2.5 Flash Lite', rota: '/api/ia/gemini-2.5-flash-lite', timeout: 18000 },
  { nome: 'GPT-5 Nano', rota: '/api/ia/gpt-5-nano', timeout: 18000 },
  { nome: 'GPT-4.1 Nano', rota: '/api/ia/gpt-4.1-nano', timeout: 18000 },
  { nome: 'Llama 3.1 8B Instant', rota: '/api/ia/llama-3.1-8b-instant', timeout: 18000 },
  { nome: 'Gemma 4', rota: '/api/ia/gemma-4', timeout: 18000 },
  { nome: 'GPT-4o Mini', rota: '/api/ia/gpt-4o-mini', timeout: 20000 },
  { nome: 'DeepSeek V3.2', rota: '/api/ia/deepseek-v3.2', timeout: 22000 },
  { nome: 'Claude Haiku 4.5', rota: '/api/ia/claude-haiku', timeout: 25000 },
  { nome: 'Gemini', rota: '/api/ia/gemini', timeout: 25000 },
  { nome: 'ChatGPT 5.6 Luna', rota: '/api/v2/chatgpt', timeout: 25000 },
  { nome: 'Microsoft Copilot', rota: '/api/copilot', timeout: 25000 },
  { nome: 'Microsoft Copilot 2', rota: '/api/copilot2', timeout: 25000 },
  { nome: 'Multi AI', rota: '/api/ia/multiai', param: 'q', timeout: 25000 },
  { nome: 'Mistral', rota: '/api/v2/mistral', timeout: 25000 },
  { nome: 'QuillBot Chat', rota: '/api/ia/quillbot-chat', timeout: 25000 },
  { nome: 'DeepAI', rota: '/api/ia/deepai', timeout: 35000 },
  { nome: 'Compound', rota: '/api/v2/ia/compound', timeout: 35000 },
  { nome: 'Grok 4.5', rota: '/api/ia/grok-4-5', timeout: 45000 },
];

export type AiSettings = { baseUrl: string; apiKey: string; models: string[] };

/** O nginx da Zone responde 414 acima de ~8 KB de URL. */
const MAX_URL_TEXT = 6500;

function fitUrl(text: string) {
  if (encodeURIComponent(text).length <= MAX_URL_TEXT) return text;
  // mantém o começo (instruções) e o fim (pergunta atual), corta o meio
  const mark = '\n[...]\n';
  let size = text.length;
  let out = text;
  while (encodeURIComponent(out).length > MAX_URL_TEXT && size > 200) {
    size = Math.floor(size * 0.9);
    const head = Math.floor(size * 0.4);
    out = text.slice(0, head) + mark + text.slice(text.length - (size - head));
  }
  return out;
}

/** Respostas de erro que alguns provedores devolvem como se fossem texto normal. */
const JUNK = /Update Copilot to continue|Restart Edge to get|^\s*<!doctype|^\s*<html/i;

/** Recusas genéricas: o modelo não entendeu o pedido — melhor tentar o próximo. */
export const REFUSAL = /n[ãa]o posso (cumprir|atender|fornecer|continuar|ajudar com (esse|este|isso))|I can(?:'|no)t (help|assist|comply)|I'm sorry, but I can/i;

function clean(t: string) {
  return t.replace(/:::[\w-]+(\{[^}]*\})?\s*/g, '').replace(/:::/g, '').trim();
}

function extractText(d: any): string | null {
  if (!d || typeof d !== 'object') return null;
  const c = [d.resposta, d.response, d.reply, d.text, d.result, d.content, d.output, d.answer, d.resultado, d.message,
    d.data?.resultado, d.data?.resposta, d.data?.text, d.data?.result, d.resultado?.resposta, d.resultado?.text, d.resultado?.result];
  for (const x of c) if (typeof x === 'string' && x.trim()) return clean(x);
  return null;
}

async function callModel(cfg: AiSettings, m: AiModel, text: string, deadline: number) {
  const url = new URL(m.rota, cfg.baseUrl || 'https://zone.api.br');
  url.searchParams.set('apikey', cfg.apiKey);
  url.searchParams.set(m.param ?? 'text', fitUrl(text));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(1000, Math.min(m.timeout, deadline - Date.now())));
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json,text/plain,*/*' }, signal: ctrl.signal });
    const raw = await r.text();
    let d: any;
    try { d = JSON.parse(raw); } catch { throw new Error(`resposta não é JSON (HTTP ${r.status})`); }
    if (!r.ok || d.status === false || d.ok === false) {
      const msg = d?.error?.message || d?.error || d?.msg || d?.message || `HTTP ${r.status}`;
      throw new Error(typeof msg === 'string' ? msg.slice(0, 200) : `HTTP ${r.status}`);
    }
    const out = extractText(d);
    if (!out) throw new Error('resposta vazia');
    if (JUNK.test(out)) throw new Error('resposta inválida do provedor');
    return out;
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('tempo esgotado');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Pergunta à IA tentando os modelos em ordem. `budgetMs` limita o tempo total. */
export async function askAi(cfg: AiSettings, prompt: string, budgetMs = 55000, opts: { rejectRefusals?: boolean } = {}): Promise<{ text: string; model: string }> {
  if (!cfg.apiKey) throw new Error('Chave da API de IA não configurada (Integrações › Inteligência artificial)');
  const models = cfg.models.length ? cfg.models.map((r) => AI_MODELS.find((m) => m.rota === r)).filter((m): m is AiModel => !!m) : AI_MODELS;
  const deadline = Date.now() + budgetMs;
  const fails: string[] = [];
  for (const m of models) {
    if (Date.now() > deadline - 1500) break;
    try {
      const text = await callModel(cfg, m, prompt, deadline);
      if (opts.rejectRefusals && REFUSAL.test(text)) throw new Error('recusou responder');
      return { text, model: m.nome };
    } catch (e) {
      fails.push(`${m.nome}: ${(e as Error).message}`);
      console.warn(`[ia] ${m.nome} falhou: ${(e as Error).message}`);
    }
  }
  throw new Error(`Nenhuma IA respondeu agora. ${fails.slice(0, 3).join(' · ')}`);
}

export async function aiConfigFor(companyId: string) {
  const c = await prisma.aiConfig.findUnique({ where: { companyId } });
  if (!c || !c.enabled || !c.apiKey) return null;
  return { ...c, models: Array.isArray(c.models) ? (c.models as string[]) : [] };
}

/** Monta o histórico recente do atendimento como texto para a IA. */
export async function conversationText(contactId: string, limit = 20, since?: Date) {
  const msgs = await prisma.message.findMany({
    where: { contactId, internal: false, ...(since ? { createdAt: { gte: since } } : {}) },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { user: { select: { name: true } } },
  });
  return msgs
    .reverse()
    .map((m) => {
      const who = !m.fromMe ? 'Cliente' : m.fromBot ? 'Assistente' : `Atendente${m.user ? ` (${m.user.name})` : ''}`;
      const body = m.body?.trim() || (m.type !== 'text' ? `[${m.type}]` : '');
      return body ? `${who}: ${body}` : null;
    })
    .filter(Boolean)
    .join('\n');
}
