import Link from 'next/link';
import { Logo } from '@/components/brand';
import { siteInfo } from '@/server/platform';

export async function legalParty() {
  const s = await siteInfo();
  return {
    ...s,
    who: s.legalName ? `${s.legalName}${s.document ? `, inscrita no CNPJ/CPF ${s.document}` : ''}${s.address ? `, com endereço em ${s.address}` : ''}` : 'o responsável pela plataforma ZapDesk',
    contact: s.email || 'o e-mail de contato informado no site',
  };
}

/** Moldura das páginas legais. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-slate-50">
      <header className="border-b bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/"><Logo size={28} /></Link>
          <nav className="flex gap-4 text-sm text-slate-500">
            <Link href="/termos" className="hover:text-slate-800">Termos</Link>
            <Link href="/privacidade" className="hover:text-slate-800">Privacidade</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">Última atualização: {updated}</p>
        <article className="legal mt-8 space-y-4 text-[15px] leading-relaxed text-slate-700 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1">
          {children}
        </article>
      </main>
    </div>
  );
}
