# Crew frontend

React, TypeScript, Vite, Tailwind CSS and shadcn/ui.

| Command | What it does |
|---|---|
| `npm install` | Downloads the libraries (first time only) |
| `npm run dev` | Starts the website at http://localhost:5173 |
| `npm test` | Runs the tests |
| `npm run lint` | Looks for common mistakes |
| `npm run build` | Checks the types and builds the final files |

The backend must be running on http://localhost:8081. To use another address, copy `.env.example` to `.env.local`.

## Folders in `src`
- `lib/api.ts`: the only file that talks to the backend; keeps the access token in memory
- `auth`: who is logged in, and which pages need a login
- `components/ui`: shadcn/ui building blocks in our design
- `components`: larger shared parts, such as the top bar
- `pages`: one file per page or form
- `index.css`: the design colours, fonts and sizes
