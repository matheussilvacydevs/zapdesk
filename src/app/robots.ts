import type { MetadataRoute } from 'next';

const base = (process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')).replace(/\/$/, '');

/** O site público pode ser indexado; o painel e a API não. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: ['/', '/cadastro', '/termos', '/privacidade'], disallow: ['/api/', '/atendimentos', '/dashboard', '/kanban', '/empresas', '/assinatura'] },
    sitemap: `${base}/sitemap.xml`,
  };
}
