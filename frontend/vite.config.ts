import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { securityHeaders } from './security-headers.ts'

const apiUrl = process.env.VITE_API_URL ?? 'http://localhost:8081'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // "@/lib/api" is a short way to write "src/lib/api" from any folder.
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // The backend accepts this address only, so never move to another port silently.
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true, headers: securityHeaders(apiUrl) },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    testTimeout: 20_000, // a busy or slow computer needs longer; a fast one is not slowed down
    restoreMocks: true,
    unstubGlobals: true,
  },
})
