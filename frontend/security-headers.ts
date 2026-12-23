/**
 * Rules that the browser follows on our pages. Only the finished website sends them (npm run preview and Docker),
 * because the development server needs its own inline scripts.
 *
 * @param apiUrl address of the backend, or empty if it has the same address as the website
 */
export function securityHeaders(apiUrl: string): Record<string, string> {
  return {
    'Content-Security-Policy': [
      "default-src 'none'", // everything not listed below is forbidden
      "script-src 'self'", // only our own script files, so injected scripts do not run
      "style-src 'self' 'unsafe-inline'", // the dialogs and messages add small styles while running
      "img-src 'self' data:",
      "font-src 'self'",
      `connect-src ${apiUrl || "'self'"}`,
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
}

// "node security-headers.ts" prints the same rules for nginx, so both always match
if (import.meta.main) {
  for (const [name, value] of Object.entries(securityHeaders(process.env.VITE_API_URL ?? ''))) {
    console.log(`add_header ${name} "${value}" always;`)
  }
}
