import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Who can sign in. Read from ROTATION_MEMBERS in .env.local ("a@gmail.com,b@gmail.com") and
 * shipped only as SHA-256 hashes of the addresses, so the published app doesn't list anyone's email.
 */
function members(mode: string): string[] {
  const raw = loadEnv(mode, process.cwd(), 'ROTATION_').ROTATION_MEMBERS ?? '';
  return raw
    .split(',')
    .map((s) => s.split('=')[0].trim().toLowerCase())
    .filter(Boolean)
    .map((email) => createHash('sha256').update(email).digest('hex'));
}

/** The commit this is built from, so what's found out about the app can be laid beside what changed (usage.ts). */
function version(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

/** Load the two main font files along with the page, rather than after the styles ask for them. */
const preloadFonts = (): Plugin => ({
  name: 'preload-fonts',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, { bundle }) => Object.keys(bundle ?? {})
      .filter((f) => /(inter-latin-wght|bricolage-grotesque-latin-opsz)-normal.*\.woff2$/.test(f))
      .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${f}`, crossorigin: true }, injectTo: 'head' as const }))
  }
});

// base './' keeps asset paths relative, so the build works from any folder or host.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), preloadFonts()],
  server: { port: 5173 },
  build: {
    rollupOptions: {
      output: {
        // Firebase and React change far less often than the app, so an update only downloads the app's own code.
        manualChunks: (id) => (/node_modules[\\/](@?firebase|idb)[\\/]/.test(id) ? 'firebase' : /node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id) ? 'react' : undefined)
      }
    }
  },
  define: { __MEMBERS__: JSON.stringify(members(mode)), __VERSION__: JSON.stringify(version()) }
}));
