# Thanal (തണൽ) — Cognitive Transition & Care-Handoff Companion

React 19 / Express / tRPC / Drizzle ORM application for Malayalam-first cognitive transition guidance, 1-Tap Calm Mode, Care Circle handoffs, and printable A4 visual routine cards.

## Setup & Development

1. Copy `.env.example` to `.env` for local development and populate values from your secret manager. Never commit `.env` or live API keys.
   - Runtime configuration is read strictly from `process.env` (there is no runtime `.env` filesystem fallback).
   - In non-production mode, omitting `DATABASE_URL` activates an owner-scoped in-memory store so unit tests and local checks run without live database or AI/voice credentials.
2. Install dependencies:
   - `pnpm install`
3. Database migrations:
   - `pnpm db:migrate`: apply checked-in SQL migrations under `drizzle/`.
   - `pnpm db:push`: generate and apply new schema changes.
4. Run and verify:
   - `pnpm dev`: development server; honors `PORT` (default `3000`).
   - `pnpm check`: TypeScript type check (`tsc --noEmit`).
   - `pnpm test`: run Vitest suite (`server/thanal.test.ts`, `server/security.test.ts`, `server/auth.logout.test.ts`, `server/platform.test.ts`).
   - `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.

## Runtime & Security Notes

- `server/_core/publicConfig.ts` exposes only named public runtime values (`APP_CONFIG` / `/api/platform/config.js`); private keys remain server-side.
- `server/_core/index.ts` and `server/_core/security.ts` configure Express `trust proxy` via `TRUST_PROXY` (default `false`), derive client IPs from `req.ip` / `socket.remoteAddress` (never raw `X-Forwarded-For` headers), enforce allowlist CORS via `ALLOWED_ORIGINS`, and apply security headers plus `Cache-Control: no-store` on `/api/*`.
- Private archive documents are stored via `storagePutPrivate` and accessed via short-lived `storageGetSignedUrl` links after ownership checks. `server/_core/storageProxy.ts` defaults `MANUS_STORAGE_GATEWAY_MODE` to `strict_public_only` so `private/*` paths are never served publicly.
