import localFont from 'next/font/local';

/** Figtree, latin subset, one variable file (OFL, packages/ui/fonts). Local so it works offline. */
export const figtree = localFont({
  src: '../../../packages/ui/fonts/figtree-latin-wght-normal.woff2',
  variable: '--font-figtree',
  weight: '300 900',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});
