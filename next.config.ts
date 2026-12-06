import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  turbopack: { root: import.meta.dirname },
  serverExternalPackages: ['baileys', '@prisma/client', 'pino', 'qrcode', 'socket.io'],
  experimental: { serverActions: { bodySizeLimit: '30mb' } },
};

export default nextConfig;
