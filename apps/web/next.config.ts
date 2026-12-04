import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Rewrites buffer the body; allow large PDF uploads (matches API MAX_UPLOAD_MB)
  experimental: {
    proxyClientMaxBodySize: "220mb",
  },
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // Local next dev: proxy /api → FastAPI (production uses Caddy gateway instead)
  async rewrites() {
    if (process.env.NODE_ENV === "production") return [];
    const api = (process.env.API_PROXY_URL || "http://127.0.0.1:8001").replace(/\/$/, "");
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },

  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    };
    return config;
  },
};

export default nextConfig;
