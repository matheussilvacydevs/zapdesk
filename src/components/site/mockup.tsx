import { Bot, CheckCheck, Mic, Paperclip, Send, Sparkles } from 'lucide-react';

const TICKETS = [
  { name: 'Carla Souza', text: 'Minha internet caiu 😕', queue: 'Suporte', color: 'bg-blue-500', active: true, unread: 0 },
  { name: 'João Pedro', text: 'Me manda a 2ª via?', queue: 'Financeiro', color: 'bg-green-600', unread: 2 },
  { name: 'Mercado Bom Preço', text: 'Quero mudar de plano', queue: 'Comercial', color: 'bg-amber-500', unread: 1 },
  { name: 'Ana Lima', text: 'Obrigada! Voltou aqui 🙌', queue: 'Suporte', color: 'bg-blue-500', unread: 0 },
];

/** Ilustração do painel feita só com HTML/CSS (sem imagens). */
export function ProductMockup() {
  return (
    <div className="relative">
      <div className="overflow-hidden rounded-2xl bg-white text-slate-800 shadow-2xl ring-1 ring-white/10 dark:bg-[#171a20]">
        <div className="flex items-center gap-1.5 border-b border-black/5 bg-zinc-100 px-3 py-2 dark:border-white/5 dark:bg-zinc-800/60">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
          <span className="ml-3 truncate rounded bg-white/70 px-2 py-0.5 text-[10px] text-zinc-500 dark:bg-white/5">app.zapdesk / atendimentos</span>
        </div>
        <div className="flex h-[340px] text-[11px] sm:h-[380px]">
          <div className="hidden w-44 shrink-0 border-r border-black/5 sm:block dark:border-white/5">
            <div className="flex gap-1 p-2 text-[10px] font-medium">
              <span className="rounded bg-emerald-600 px-2 py-0.5 text-white">Abertos</span>
              <span className="rounded px-2 py-0.5 text-zinc-500">Fila 3</span>
            </div>
            {TICKETS.map((t) => (
              <div key={t.name} className={`flex items-center gap-2 px-2 py-2 ${t.active ? 'bg-emerald-50 dark:bg-emerald-500/10' : ''}`}>
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-[10px] font-bold text-zinc-600 dark:bg-zinc-700 dark:text-zinc-200">{t.name[0]}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-semibold">{t.name}</span>
                    {t.unread > 0 && <span className="rounded-full bg-emerald-600 px-1.5 text-[9px] text-white">{t.unread}</span>}
                  </div>
                  <div className="truncate text-zinc-500">{t.text}</div>
                  <span className={`mt-0.5 inline-block rounded px-1 text-[8px] text-white ${t.color}`}>{t.queue}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-2 border-b border-black/5 px-3 py-2 dark:border-white/5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-200 text-[10px] font-bold text-zinc-600 dark:bg-zinc-700 dark:text-zinc-200">C</div>
              <div className="flex-1">
                <div className="font-semibold">Carla Souza</div>
                <div className="text-[9px] text-zinc-500">Suporte Técnico · Plano 500 MB</div>
              </div>
              <span className="rounded-md bg-emerald-600 px-2 py-1 text-[9px] font-medium text-white">Resolver</span>
            </div>
            <div className="chat-bg flex-1 space-y-2 overflow-hidden p-3">
              <Bubble side="in">Oi, minha internet caiu 😕</Bubble>
              <Bubble side="out" tag={<><Bot size={9} /> Bot</>}>Olá, Carla! Escolha uma opção:{'\n'}<b>1</b> · Financeiro{'\n'}<b>2</b> · Suporte técnico</Bubble>
              <Bubble side="in">2</Bubble>
              <Bubble side="out" tag={<><Sparkles size={9} /> IA</>}>Verifiquei aqui: há uma manutenção na sua região, com previsão de retorno às 14h. Quer que eu avise quando voltar?</Bubble>
            </div>
            <div className="flex items-center gap-2 border-t border-black/5 px-3 py-2 text-zinc-400 dark:border-white/5">
              <Paperclip size={13} />
              <span className="flex-1 rounded-md bg-zinc-100 px-2 py-1 dark:bg-white/5">Digite uma mensagem…</span>
              <Mic size={13} />
              <span className="rounded-md bg-emerald-600 p-1 text-white"><Send size={11} /></span>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -left-6 -top-5 hidden items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xl ring-1 ring-black/5 md:flex dark:bg-zinc-800 dark:text-zinc-100">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Sparkles size={13} /></span>
        IA respondeu em 2s
      </div>
      <div className="absolute -bottom-4 right-6 hidden items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xl ring-1 ring-black/5 md:flex dark:bg-zinc-800 dark:text-zinc-100">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-100 text-green-700"><CheckCheck size={13} /></span>
        2ª via enviada pelo bot
      </div>
    </div>
  );
}

function Bubble({ side, tag, children }: { side: 'in' | 'out'; tag?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`flex ${side === 'out' ? 'justify-end' : ''}`}>
      <div className={`max-w-[80%] whitespace-pre-line rounded-lg px-2.5 py-1.5 shadow-sm ${side === 'out' ? 'rounded-tr-none' : 'rounded-tl-none bg-white dark:bg-zinc-800'}`} style={side === 'out' ? { background: 'var(--bubble-out)' } : undefined}>
        {tag && <div className="mb-0.5 inline-flex items-center gap-1 text-[9px] font-semibold text-emerald-700">{tag}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
}
