import Link from 'next/link';
import { ArrowLeft, Bot, MessagesSquare, Plug, Sparkles } from 'lucide-react';
import { Logo, LogoMark } from '@/components/brand';

const POINTS = [
  { icon: MessagesSquare, title: 'Vários atendentes', text: 'A equipe toda no mesmo número' },
  { icon: Bot, title: 'Chatbot 24h', text: 'Menu de opções e 2ª via de boleto' },
  { icon: Sparkles, title: 'Inteligência artificial', text: 'Responde e passa para humano' },
  { icon: Plug, title: 'IXC e SGP', text: 'Integração com o seu sistema' },
];

/** Moldura das telas de login e cadastro: painel da marca à esquerda (computador) e formulário à direita. */
export function AuthShell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-full bg-slate-100">
      <aside className="relative hidden w-[44%] max-w-2xl flex-col justify-between overflow-hidden bg-zinc-950 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -left-32 -top-32 h-[30rem] w-[30rem] rounded-full bg-emerald-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-20 h-[28rem] w-[28rem] rounded-full bg-emerald-700/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '40px 40px' }} />
        <Link href="/" className="relative w-fit"><Logo size={38} tone="light" /></Link>
        <div className="relative">
          <h2 className="max-w-md text-4xl font-extrabold leading-tight tracking-tight">
            Atendimento no WhatsApp, <span className="bg-gradient-to-r from-emerald-300 to-emerald-500 bg-clip-text text-transparent">organizado</span>.
          </h2>
          <div className="mt-10 grid max-w-lg grid-cols-2 gap-3">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-xl bg-white/[0.04] p-4 ring-1 ring-white/10 backdrop-blur">
                <Icon size={20} className="text-emerald-400" />
                <div className="mt-2 text-sm font-semibold">{title}</div>
                <div className="text-xs text-zinc-400">{text}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-zinc-500">© {new Date().getFullYear()} ZapDesk</p>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-200/60 hover:text-slate-800"><ArrowLeft size={16} /> Voltar ao site</Link>
          <span className="lg:hidden"><LogoMark size={30} /></span>
        </div>
        <div className="flex flex-1 items-start justify-center px-4 pb-10 sm:items-center">
          <div className={`w-full ${wide ? 'max-w-xl' : 'max-w-sm'}`}>{children}</div>
        </div>
      </main>
    </div>
  );
}
