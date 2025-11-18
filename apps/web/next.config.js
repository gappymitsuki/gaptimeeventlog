/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@gappy/core', '@gappy/database'],
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000'],
    },
  },
};

module.exports = nextConfig;
