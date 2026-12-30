import type { NextConfig } from "next";

/**
 * The Python serverless function (api/index.py) is reached through rewrites
 * that pass the original path in the `__p` query param — the same trick the
 * old vercel.json used. API_PROXY_ORIGIN lets local dev point the rewrites at
 * a locally-running copy of the Python handler (e.g. http://127.0.0.1:3101);
 * in production it stays empty and `/api` hits the Vercel Python function.
 */
const API_ORIGIN = process.env.API_PROXY_ORIGIN ?? "";

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/api/:name/:arg",
          destination: `${API_ORIGIN}/api?__p=/api/:name/:arg`,
        },
        {
          source: "/api/:name((?!tmdb-stills$)[^/]+)",
          destination: `${API_ORIGIN}/api?__p=/api/:name`,
        },
        { source: "/epg.xml", destination: `${API_ORIGIN}/api?__p=/epg.xml` },
        {
          source: "/epg/:slug.xml",
          destination: `${API_ORIGIN}/api?__p=/epg/:slug.xml`,
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
