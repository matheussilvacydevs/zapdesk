import type { Metadata, Viewport } from 'next';
import { THEME_BOOT_SCRIPT } from '@/lib/theme';
import './globals.css';

// Endereço público do painel: domínio próprio (APP_URL) ou o domínio de produção da Vercel
const siteUrl = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'ZapDesk — Atendimento WhatsApp', template: '%s · ZapDesk' },
  description: 'Central de atendimento via WhatsApp para provedores e empresas: vários atendentes, chatbot, IA e integração com ERP.',
  applicationName: 'ZapDesk',
  appleWebApp: { capable: true, title: 'ZapDesk', statusBarStyle: 'black-translucent' },
  openGraph: { type: 'website', siteName: 'ZapDesk', locale: 'pt_BR', title: 'ZapDesk — Atendimento WhatsApp', description: 'Vários atendentes, chatbot, IA e integração com ERP no mesmo WhatsApp.' },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#059669' }, { media: '(prefers-color-scheme: dark)', color: '#0f1115' }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
