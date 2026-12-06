import type { MetadataRoute } from 'next';

const base = (process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')).replace(/\/$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/cadastro', '/login', '/termos', '/privacidade'].map((p) => ({ url: `${base}${p}`, changeFrequency: 'monthly', priority: p === '' ? 1 : 0.5 }));
}
