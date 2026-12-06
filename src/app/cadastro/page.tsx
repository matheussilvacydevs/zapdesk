import type { Metadata } from 'next';
import { SignupForm } from './form';

export const metadata: Metadata = { title: 'Criar conta' };

export default async function CadastroPage({ searchParams }: { searchParams: Promise<{ plano?: string }> }) {
  const { plano } = await searchParams;
  return <SignupForm initialPlan={plano} />;
}
