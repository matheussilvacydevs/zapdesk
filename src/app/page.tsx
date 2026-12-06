import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import {
  ArrowRight, BarChart3, Bot, Check, Clock, FileText, MessageSquareText, MessagesSquare, Plug, QrCode, Smartphone, Sparkles, StickyNote, Users, Zap,
} from 'lucide-react';
import { COOKIE } from '@/lib/auth';
import { PLANS, brl } from '@/lib/plans';
import { Logo } from '@/components/brand';
import { ProductMockup } from '@/components/site/mockup';
import { SiteExtras } from '@/components/site/site-extras';
import { getPlatform } from '@/server/platform';

export const metadata: Metadata = {
  title: { absolute: 'ZapDesk — Atendimento no WhatsApp para provedores e empresas' },
  description: 'Vários atendentes no mesmo número, chatbot, inteligência artificial e integração com IXC e SGP. Organize o atendimento do seu WhatsApp.',
  robots: { index: true, follow: true },
};

const FEATURES = [
  { icon: Users, title: 'Vários atendentes, um número', text: 'Toda a equipe atende o mesmo WhatsApp, cada um no seu setor, sem perder conversa.' },
  { icon: Bot, title: 'Chatbot com menu', text: 'Monte o menu de opções sem programar e direcione o cliente para o setor certo.' },
  { icon: Sparkles, title: 'Inteligência artificial', text: 'A IA responde dúvidas 24h e passa para um atendente quando o cliente pede.' },
  { icon: Plug, title: 'Integração com IXC e SGP', text: '2ª via de boleto e desbloqueio de confiança direto no WhatsApp.' },
  { icon: MessageSquareText, title: 'Áudio, fotos e figurinhas', text: 'Grave áudio, envie documentos e salve figurinhas, como no WhatsApp.' },
  { icon: BarChart3, title: 'Painel de indicadores', text: 'Acompanhe atendimentos, tempo de resposta e o desempenho da equipe.' },
  { icon: Clock, title: 'Horário de atendimento', text: 'Mensagem automática fora do horário, configurada por dia da semana.' },
  { icon: Zap, title: 'Respostas rápidas', text: 'Atalhos com as respostas mais usadas para atender em segundos.' },
  { icon: StickyNote, title: 'Notas internas', text: 'Recados entre a equipe dentro da conversa, invisíveis para o cliente.' },
];

const STEPS = [
  { icon: FileText, title: 'Crie sua conta', text: 'Escolha o plano e faça o cadastro em 1 minuto.' },
  { icon: QrCode, title: 'Conecte o WhatsApp', text: 'Leia o QR code ou use o código de pareamento, como no WhatsApp Web.' },
  { icon: MessagesSquare, title: 'Comece a atender', text: 'Cadastre a equipe, monte o bot e pronto.' },
];

const FAQ = [
  { q: 'Preciso da API oficial do WhatsApp?', a: 'Não. O ZapDesk conecta pelo QR code, do mesmo jeito que o WhatsApp Web. Recomendamos usar um número dedicado ao atendimento.' },
  { q: 'Funciona no celular?', a: 'Sim. O painel se adapta a qualquer tela e pode ser instalado como aplicativo no celular e no computador.' },
  { q: 'A inteligência artificial responde sozinha?', a: 'Quando ativada, a IA responde as dúvidas com base nas informações da sua empresa e transfere para um atendente sempre que o cliente pedir.' },
  { q: 'Quais sistemas de provedor são integrados?', a: 'IXC Provedor e SGP: o cliente consulta a 2ª via do boleto e pede desbloqueio de confiança pelo próprio WhatsApp.' },
  { q: 'Posso trocar de plano depois?', a: 'Pode. É só falar com a gente que ajustamos o limite de atendentes e números.' },
];

export default async function LandingPage() {
  const logged = (await cookies()).has(COOKIE);
  const { site, billing } = await getPlatform();
  const trial = !billing.requireApproval && billing.trialDays > 0 ? billing.trialDays : 0;
  return (
    <div className="min-h-full bg-white text-slate-800 dark:bg-slate-100">
      {/* Topo */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-zinc-950/85 text-white backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
          <Link href="/" aria-label="ZapDesk"><Logo size={32} tone="light" /></Link>
          <nav className="hidden flex-1 gap-6 text-sm text-zinc-300 md:flex">
            <a href="#recursos" className="hover:text-white">Recursos</a>
            <a href="#como-funciona" className="hover:text-white">Como funciona</a>
            <a href="#planos" className="hover:text-white">Planos</a>
            <a href="#duvidas" className="hover:text-white">Dúvidas</a>
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {logged ? (
              <Link href="/atendimentos" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500">Abrir painel <ArrowRight size={15} /></Link>
            ) : (
              <>
                <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-200 hover:bg-white/10">Entrar</Link>
                <Link href="/cadastro" className="whitespace-nowrap rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500"><span className="sm:hidden">Criar conta</span><span className="hidden sm:inline">Começar agora</span></Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Destaque */}
      <section className="relative overflow-hidden bg-zinc-950 text-white">
        <div className="pointer-events-none absolute -left-40 -top-40 h-[36rem] w-[36rem] rounded-full bg-emerald-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-72 -right-40 h-[30rem] w-[30rem] rounded-full bg-emerald-700/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '44px 44px', maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)' }} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-zinc-950" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:py-24 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-white/10">
              <Sparkles size={13} /> Agora com inteligência artificial
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Todo o atendimento do seu WhatsApp, <span className="bg-gradient-to-r from-emerald-300 to-emerald-500 bg-clip-text text-transparent">organizado</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-zinc-400">
              Equipe, chatbot e IA atendendo no mesmo número. Feito para provedores de internet e empresas que não podem deixar cliente sem resposta.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/cadastro" className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 font-semibold shadow-lg shadow-emerald-900/40 hover:bg-emerald-500">
                Criar minha conta <ArrowRight size={18} />
              </Link>
              <a href="#planos" className="inline-flex items-center justify-center rounded-xl px-6 py-3.5 font-semibold text-zinc-200 ring-1 ring-white/15 hover:bg-white/5">Ver planos</a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-zinc-400">
              {[trial ? `${trial} dias grátis` : 'Conecta pelo QR code', 'Funciona no celular', 'Integra com IXC e SGP'].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><Check size={15} className="text-emerald-400" /> {t}</li>
              ))}
            </ul>
          </div>
          <ProductMockup />
        </div>
      </section>

      {/* Recursos */}
      <section id="recursos" className="scroll-mt-16 py-20">
        <div className="mx-auto max-w-6xl px-4">
          <SectionTitle kicker="Recursos" title="Tudo o que o seu atendimento precisa" text="Sem planilha, sem celular passando de mão em mão e sem cliente esquecido." />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="group rounded-2xl border bg-surface p-6 transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 transition group-hover:bg-emerald-600 group-hover:text-white"><Icon size={21} /></span>
                <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* IA */}
      <section className="bg-slate-50 py-20 dark:bg-slate-50">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-2">
          <div>
            <SectionTitle align="left" kicker="Inteligência artificial" title="Uma atendente que nunca dorme" text="A IA conhece os planos, horários e informações da sua empresa. Ela responde na hora e, quando o cliente quer falar com alguém, passa para o setor certo." />
            <ul className="mt-6 space-y-3 text-sm">
              {['Responde dúvidas no chatbot, 24 horas', 'Resume a conversa para quem vai atender', 'Melhora e corrige o texto do atendente', 'Transfere para humano quando o cliente pede'].map((t) => (
                <li key={t} className="flex items-start gap-2.5"><span className="mt-0.5 rounded-full bg-emerald-600 p-0.5 text-white"><Check size={12} /></span> {t}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border bg-surface p-5 shadow-xl">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"><Sparkles size={16} /> Resumo da conversa (IA)</div>
            <div className="space-y-2 rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-900 ring-1 ring-amber-100">
              <p>• Cliente Carla, plano 500 MB, sem conexão desde as 9h.</p>
              <p>• Já reiniciou o roteador; luz LOS vermelha.</p>
              <p>• Região com manutenção, previsão 14h.</p>
              <p>• Próximo passo: confirmar retorno e, se persistir, agendar visita.</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              {['Resumir', 'Melhorar texto', 'Sugerir resposta', 'Corrigir'].map((t) => <span key={t} className="rounded-full border px-3 py-1 text-slate-600">{t}</span>)}
            </div>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="scroll-mt-16 py-20">
        <div className="mx-auto max-w-6xl px-4">
          <SectionTitle kicker="Como funciona" title="Comece a atender hoje mesmo" />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="relative rounded-2xl border bg-surface p-6">
                <span className="absolute right-5 top-4 text-5xl font-black text-slate-100 dark:text-slate-200">{i + 1}</span>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white"><Icon size={21} /></span>
                <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
                <p className="mt-1.5 text-sm text-slate-500">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-500"><Smartphone size={16} /> Instale o painel como app no celular e atenda de qualquer lugar.</div>
        </div>
      </section>

      {/* Planos */}
      <section id="planos" className="scroll-mt-16 bg-slate-50 py-20 dark:bg-slate-50">
        <div className="mx-auto max-w-6xl px-4">
          <SectionTitle kicker="Planos" title="Escolha o tamanho da sua operação" text={`${trial ? `${trial} dias grátis para testar. ` : ''}Valores mensais por empresa, pagos com Pix, boleto ou cartão. Precisa de mais? Fale com a gente.`} />
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.id} className={`relative flex flex-col rounded-2xl p-7 ${p.highlight ? 'bg-zinc-950 text-white shadow-2xl ring-2 ring-emerald-500 lg:-my-3 lg:py-10' : 'border bg-surface'}`}>
                {p.highlight && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">Mais escolhido</span>}
                <h3 className="text-lg font-bold">{p.name}</h3>
                <p className={`mt-1 text-sm ${p.highlight ? 'text-zinc-400' : 'text-slate-500'}`}>{p.tagline}</p>
                <div className="mt-5 flex items-end gap-1">
                  <span className="text-4xl font-extrabold tracking-tight">{brl(p.price)}</span>
                  <span className={`mb-1 text-sm ${p.highlight ? 'text-zinc-400' : 'text-slate-500'}`}>/mês</span>
                </div>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2"><Check size={16} className={`mt-0.5 shrink-0 ${p.highlight ? 'text-emerald-400' : 'text-emerald-600'}`} /> {f}</li>
                  ))}
                </ul>
                <Link href={`/cadastro?plano=${p.id}`} className={`mt-7 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-semibold ${p.highlight ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'border border-slate-300 text-slate-800 hover:border-emerald-500 hover:text-emerald-700'}`}>
                  Escolher {p.name} <ArrowRight size={16} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dúvidas */}
      <section id="duvidas" className="scroll-mt-16 py-20">
        <div className="mx-auto max-w-3xl px-4">
          <SectionTitle kicker="Dúvidas" title="Perguntas frequentes" />
          <div className="mt-10 divide-y rounded-2xl border bg-surface">
            {[...FAQ, { q: 'Como meu acesso é liberado?', a: trial ? `Na hora: você cria a conta e já tem ${trial} dias grátis para testar. Depois, é só assinar pelo próprio painel com Pix, boleto ou cartão.` : 'Depois do cadastro, nossa equipe confere os dados e libera o acesso. Avisamos pelo WhatsApp informado.' }].map(({ q, a }) => (
              <details key={q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                  {q}
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-500">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Chamada final */}
      <section className="px-4 pb-20">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-zinc-950 px-6 py-14 text-center text-white">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-emerald-500/30 blur-3xl" />
          <h2 className="relative text-3xl font-extrabold tracking-tight sm:text-4xl">Pronto para organizar seu WhatsApp?</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-zinc-400">{trial ? `Crie sua conta e teste grátis por ${trial} dias. Leva 1 minuto.` : 'Crie sua conta agora. Liberamos o acesso e ajudamos você a conectar o primeiro número.'}</p>
          <Link href="/cadastro" className="relative mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-7 py-3.5 font-semibold hover:bg-emerald-500">Criar minha conta <ArrowRight size={18} /></Link>
        </div>
      </section>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row">
          <Logo size={26} />
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            <a href="#planos" className="hover:text-slate-800">Planos</a>
            <Link href="/login" className="hover:text-slate-800">Entrar</Link>
            <Link href="/cadastro" className="hover:text-slate-800">Criar conta</Link>
            <Link href="/termos" className="hover:text-slate-800">Termos de Uso</Link>
            <Link href="/privacidade" className="hover:text-slate-800">Privacidade</Link>
          </div>
          <span className="text-center sm:text-right">
            © {new Date().getFullYear()} {site.legalName || 'ZapDesk'}
            {site.document && <span className="block text-xs">CNPJ {site.document}</span>}
          </span>
        </div>
        <p className="mx-auto mt-4 max-w-6xl px-4 text-center text-[11px] text-slate-400">WhatsApp é marca registrada da Meta Platforms, Inc. O ZapDesk não é afiliado ao WhatsApp nem à Meta.</p>
      </footer>
      <SiteExtras />
    </div>
  );
}

function SectionTitle({ kicker, title, text, align = 'center' }: { kicker: string; title: string; text?: string; align?: 'center' | 'left' }) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : ''}>
      <span className="text-sm font-semibold uppercase tracking-wider text-emerald-600">{kicker}</span>
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{title}</h2>
      {text && <p className="mt-3 text-slate-500">{text}</p>}
    </div>
  );
}
