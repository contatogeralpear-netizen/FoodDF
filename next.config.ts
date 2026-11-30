import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ['image/webp'],
    qualities: [75, 90, 95],
    remotePatterns: [
      {
        protocol: 'https',
        // Só o Storage deste projeto (evita usar o otimizador de imagens com qualquer projeto Supabase).
        hostname: 'qegwmsvwmanppoksqsgp.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
};

export default nextConfig;
