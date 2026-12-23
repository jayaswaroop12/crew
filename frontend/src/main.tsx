import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { z } from 'zod'
// These files include "latin-ext", where the rupee sign is. The browser downloads only the parts it needs.
import '@fontsource/figtree/400.css'
import '@fontsource/figtree/600.css'
import '@fontsource/figtree/700.css'
import '@fontsource/londrina-solid/400.css'
import '@fontsource/londrina-solid/900.css'
import './index.css'
import App from './App.tsx'

// Zod would like to create code while running, but our security headers forbid that
z.config({ jitless: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
