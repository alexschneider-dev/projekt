import type { NextConfig } from "next";


const config: NextConfig = {
  output: "standalone",
  transpilePackages: ["@projekt/shared"],
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "/marketplace",
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default config;
