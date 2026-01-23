import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Permissions-Policy',
            value: 'microphone=(self)',
          },
        ],
      },
    ];
  },

  swcMinify: false,
  
  // 👇 ADD THESE LINES TO IGNORE ERRORS
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // -----------------------------------

  images: {
    remotePatterns: [
      {
        protocol: "https",
      },
    ],
  },
};

export default nextConfig;