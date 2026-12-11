/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: '/', destination: '/home', permanent: false },
      { source: '/login', destination: '/home', permanent: false },
      { source: '/register', destination: '/home', permanent: false },
    ];
  },
};

export default nextConfig;
