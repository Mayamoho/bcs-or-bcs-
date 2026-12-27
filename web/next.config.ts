import type { NextConfig } from "next";

// Address of the Go API. The browser never sees it: it only talks to this site.
const api = (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");

// React needs eval() in development only, so production stays strict.
const evalInDev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";

const nextConfig: NextConfig = {
  devIndicators: false, // its button would cover our bottom navigation
  poweredByHeader: false, // do not advertise the framework
  output: process.env.DOCKER ? "standalone" : undefined, // small image for Docker only
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } }, // compiles Tailwind
  },
  // /api/... is passed on to the Go API. Because browser and API share one address,
  // login cookies are first-party and no CORS rules are needed.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" }, // do not guess file types
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }, // we need none of these
          {
            key: "Content-Security-Policy", // only our own files may load, and nobody may frame us
            value: `default-src 'self'; script-src 'self' 'unsafe-inline'${evalInDev}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'${evalInDev ? " ws:" : ""}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
