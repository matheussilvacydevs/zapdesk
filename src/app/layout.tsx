import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'ZapDesk — Atendimento WhatsApp', description: 'CRM de atendimento multiagente via WhatsApp' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
