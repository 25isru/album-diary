import { createHash } from 'node:crypto';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Who can sign in. Read from ROTATION_MEMBERS in .env.local ("email=id,email=id") and shipped
 * only as SHA-256 hashes of the addresses, so the published app doesn't list anyone's email.
 */
function members(mode: string): Record<string, string> {
  const raw = loadEnv(mode, process.cwd(), 'ROTATION_').ROTATION_MEMBERS ?? '';
  const out: Record<string, string> = {};
  for (const pair of raw.split(',')) {
    const [email, id] = pair.split('=').map((s) => s.trim());
    if (!email || (id !== 'alex' && id !== 'deandra')) continue;
    out[createHash('sha256').update(email.toLowerCase()).digest('hex')] = id;
  }
  return out;
}

// base './' keeps asset paths relative, so the build works from any folder or host.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  server: { port: 5173 },
  define: { __MEMBERS__: JSON.stringify(members(mode)) }
}));
