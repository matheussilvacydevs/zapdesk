import type { MetadataRoute } from 'next';

/** Permite instalar o painel como app no celular/computador. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ZapDesk — Atendimento WhatsApp',
    short_name: 'ZapDesk',
    description: 'Central de atendimento via WhatsApp para provedores e empresas',
    start_url: '/atendimentos',
    display: 'standalone',
    background_color: '#0f1115',
    theme_color: '#059669',
    lang: 'pt-BR',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
