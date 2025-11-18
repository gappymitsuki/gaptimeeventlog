/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@gappy/database', '@gappy/ui', 'recharts'],
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3001'],
    },
  },
};

module.exports = nextConfig;
