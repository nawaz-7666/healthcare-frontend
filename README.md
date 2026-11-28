# Vithara HealthCare — Frontend

Staff web app and public appointment booking page for Vithara HealthCare.

**Stack:** React 19 · Vite 8 · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI) · TanStack Query · React Router 8 · React Hook Form + Zod

## Getting started

Requirements: Node.js 24+ and the [backend](https://github.com/nawaz-7666/healthcare-backend) running locally.

```bash
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:3000/api
npm run dev              # http://localhost:5173
```

Sign in with a demo staff account from the backend seed (e.g. `reception@vithara.test`).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |

## Structure

```
src/
  components/      shared components (layout, brand, auth guard) and ui/ (shadcn)
  lib/             api client, auth context, roles, navigation
  pages/           one file per page
  router.tsx       routes (public: /login, /book — everything else needs sign-in)
```

## Deployment (Cloudflare Workers static assets)

Live at **https://vithara-healthcare.vithara-healthcare-frontend.workers.dev** (worker `vithara-healthcare`, see `wrangler.jsonc`).

```bash
npx wrangler login     # once per computer (browser approval)
npm run deploy         # builds and uploads
```

- `.env.production` holds the public production settings (`VITE_API_URL`); it is committed on purpose — no secrets there.
  Optional `VITE_SENTRY_DSN` for error monitoring (no patient data is sent).
- `wrangler.jsonc` → `not_found_handling: "single-page-application"` serves `index.html` for every route.
- `public/_headers` adds security headers and a Content-Security-Policy. **If the API address changes, update `connect-src` there.**
- The backend must list the site address in `CORS_ORIGINS` (Render).
- The repo is connected to Cloudflare Workers Builds: every push to `main` builds (`npm run build`) and deploys
  (`npx wrangler deploy`) automatically. `npm run deploy` still works for a manual deploy.

## Security notes

- The access token is kept in `sessionStorage` (cleared when the tab closes) and sent as a bearer token.
- Signing out clears every cached record from memory.
- What a user can do is enforced by the backend; the menu only hides what their role cannot use.
