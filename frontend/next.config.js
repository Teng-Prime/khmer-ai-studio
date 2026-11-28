/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['localhost'],
  },
  async redirects() {
    return [
      { source: '/login', destination: '/studio', permanent: false },
      { source: '/register', destination: '/studio', permanent: false },
    ];
  },
};

module.exports = nextConfig;
