import type { Metadata } from 'next';
import { SiteExtras } from '@/components/site/site-extras';
import { SignupForm } from './form';

export const metadata: Metadata = { title: 'Criar conta', robots: { index: true, follow: true } };

export default async function CadastroPage({ searchParams }: { searchParams: Promise<{ plano?: string }> }) {
  const { plano } = await searchParams;
  return (
    <>
      <SignupForm initialPlan={plano} />
      <SiteExtras whatsapp={false} />
    </>
  );
}
