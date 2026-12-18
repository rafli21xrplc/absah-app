import type { NextConfig } from 'next';

// The API runs separately (absah-api). Proxying /api/* keeps one origin, so Better Auth cookies
// and CSP stay simple and no CORS is needed.
const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

const config: NextConfig = {
  reactStrictMode: true,
  // @absah/contracts is one barrel of zod schemas; each module builds its schemas when it loads, so importing one schema used
  // to pull in all of them (about 12 kB gzip on every page, see the budget in CLAUDE.md). This makes an import load only the
  // modules it names.
  experimental: { optimizePackageImports: ['@absah/contracts'] },
  poweredByHeader: false,
  // The dev badge sits at the right: at the left it covers the account button at the foot of the side menu.
  devIndicators: { position: 'bottom-right' },
  // Dev only: next dev allows just `localhost`. Opened as 127.0.0.1 the page's dev chunks and hot reload are blocked as
  // cross-origin, so the page never becomes interactive (it seems to load forever and the theme button does nothing).
  allowedDevOrigins: ['127.0.0.1', '0.0.0.0'],
  // Shared packages ship TypeScript source.
  transpilePackages: ['@absah/ui', '@absah/contracts', '@absah/capabilities'],
  headers() {
    // The portal service worker must never be served stale (prompt 3.3).
    return Promise.resolve([
      {
        source: '/portal-sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ]);
  },
  rewrites() {
    return Promise.resolve([{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }]);
  },
};

export default config;
