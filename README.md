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

## Deployment (Cloudflare Pages)

- Build command: `npm run build` · Output directory: `dist`
- Environment variables: `VITE_API_URL` = the deployed backend URL, e.g. `https://<service>.onrender.com/api`; optional `VITE_SENTRY_DSN` for error monitoring (no patient data is sent)
- `public/_headers` adds security headers and a Content-Security-Policy. **If the API address changes, update `connect-src` there.** Without a `404.html`, Pages serves `index.html` for every route (SPA mode).

## Security notes

- The access token is kept in `sessionStorage` (cleared when the tab closes) and sent as a bearer token.
- Signing out clears every cached record from memory.
- What a user can do is enforced by the backend; the menu only hides what their role cannot use.
