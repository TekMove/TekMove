import type { NextConfig } from "next";

/*
 * URL du back-end vue depuis le serveur Next.js :
 * - en local (`npm run dev`) : l'API tourne sur http://localhost:3000 ;
 * - dans Docker Compose : http://backend:3000 (variable API_URL du service frontend).
 */
const API_URL = process.env.API_URL ?? "http://localhost:3000"

const nextConfig: NextConfig = {
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  /*
   * Le navigateur appelle toujours l'API sur la même origine (/api/...), pour que le cookie de
   * session (httpOnly, limité à /api) suive. Dans Docker, nginx route /api vers le back-end avant
   * Next ; en développement local, c'est cette réécriture qui fait le relais.
   */
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }]
  },
};

export default nextConfig;
