import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const apiUrl = process.env.VITE_API_URL ?? 'http://localhost:8081'

/**
 * Rules that the browser follows on our pages. Only the finished website (npm run preview) sends them,
 * because the development server needs its own inline scripts.
 */
const securityHeaders = {
  'Content-Security-Policy': [
    "default-src 'none'", // everything not listed below is forbidden
    "script-src 'self'", // only our own script files, so injected scripts do not run
    "style-src 'self' 'unsafe-inline'", // the dialogs and messages add small styles while running
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${apiUrl}`,
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'", // no other website can show ours in a frame
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer', // an invite link is secret, so other websites must not see our addresses
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // "@/lib/api" is a short way to write "src/lib/api" from any folder.
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // The backend accepts this address only, so never move to another port silently.
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true, headers: securityHeaders },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    testTimeout: 20_000, // a busy or slow computer needs longer; a fast one is not slowed down
    restoreMocks: true,
    unstubGlobals: true,
  },
})
