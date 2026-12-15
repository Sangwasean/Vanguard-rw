/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Unknown addresses get app/global-not-found.tsx, a full-screen 404 without the app's sidebar and header.
    globalNotFound: true,
  },
  images: {
    // Video posters and athlete photos will be served from Cloudinary
    remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com' }],
  },
  async headers() {
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }];
  },
};
export default nextConfig;
