# Thanal (തണൽ) — Architecture & Design

## Visual Design System & Brand Identity

1. **Sensory-first calm**: High-legibility light surfaces (`#FFFFFF`, `#F6F8F7`, `#EFF2F0`) and Calm Mode (`#E3F2EF` / `#005F55`) reduce visual overload; zero flashing animations or aggressive red timers.
2. **One clear action per moment**: In Transition Guide mode, only the active step is presented with oversized (`>= 44px` / `64px`) tactile buttons, keyboard focus outlines, and `aria-live` status updates.
3. **Bilingual equality**: Malayalam (`Anek Malayalam`, `Gayathri`, `Noto Serif Malayalam`) and English (`Plus Jakarta Sans`, `Instrument Serif`) are styled with generous line-height and clean wrapping.
4. **Digital-to-paper continuity**: Screen cards mirror printable A4 visual routine strips and wallet-sized Pocket Calm Cards with embedded QR codes (`/print/:slug`).
5. **Color & Surface Tokens (`client/src/index.css`)**:
   - Background / Surface: `#FFFFFF` / `#F6F8F7` (`--stitch-surface`, `--stitch-surface-low`)
   - Primary / Calm Accent: **Deep Calm Teal (`#005F55`)** (`--stitch-primary`) and **Cobalt Blue (`#2563EB`)** (`--accent`)
   - Destructive / Signal Accent: **Laterite Terracotta (`#E05A3F`)** (`--destructive`)
   - Ink: `#0F172A` / `#181C1B` (`--foreground`, `--stitch-on-surface`)
6. **Motion & Accessibility**:
   - Respects both OS `prefers-reduced-motion` and the in-app reduced-motion toggle (`thanal_reduced_motion` / `.thanal-reduced-motion`), disabling GSAP motion and CSS drift/pulse animations when enabled.
   - Interactive controls meet `>= 44px` touch targets where interactive, provide explicit labels/`aria-label` attributes, and support keyboard navigation (`Escape` to dismiss overlays, visible `:focus-visible` rings).
7. **Brand Essence**: **Thanal · തണൽ** is a Malayalam-first cognitive transition and care-handoff companion for neurodivergent people, family caregivers, and Kerala frontline workers. Personality: **Calm, Dignified, Grounded**.
   - Example 1: *"One calm step at a time—at home, on the bus, and at school."*
   - Example 2: *"When routines shift, everyone in the care circle knows what helps."*

## Full-Stack Architecture

### Shared (`shared/`)
- `shared/thanalData.ts`: Shared bilingual types (`Language`, `RoutineItem`, `TriggerLogItem`, `CarePassportData`, `CalmNeedCard`, `SupportCentre`), 4 pre-seeded Kerala preset routines, Calm Mode need cards, and verified Kerala support centres.

### Frontend (`client/`)
- React 19 + TypeScript + Tailwind CSS v4 + Wouter + tRPC React Query + `qrcode.react` + `inkjs` + Google Maps (`MapView`).
- **Routes (`client/src/App.tsx`)**:
  - `/` (`Home.tsx`): Landing page with problem story, caregiver quotes, live interactive preview, competitor comparison, RPwD Act 2016 alignment, and Kerala BUDS institutional pilot model.
  - `/app` (`CompanionApp.tsx`): Interactive Thanal Companion App with Transition Guide, 1-Tap Calm Mode (`ശാന്തമാകൂ`), AI Routine Builder & Voice Dictation, Care Circle Trigger Log & Living Care Passport, Smart QR Passport sharing (`SmartQrPassportPanel.tsx`), Print & Private Cloud Archive, Interactive 3D Bots (`ThanalBots.tsx`), and Kerala Support Centre Map (`KeralaSupportMap.tsx`).
  - `/print/:slug` (`PrintCard.tsx`): Print-optimized A4 Visual Routine Strip & Pocket Calm Card page.
  - `/passport/:token` (`PassportView.tsx`): Public or PIN-gated Care Passport handoff view handling `ok`, `pin_required`, `unavailable`, `denied`, `TOO_MANY_REQUESTS`, and offline states.

### Offline Workflows & Sync Queue (`client/src/lib/offlineSync.ts`, `client/public/sw.js`)
- **Core Local Offline Workflows**: Preset and cached routines, 1-Tap Calm Mode, local Care Passport and trigger-log edits, `inkjs` social stories, and direct browser A4 printing work offline.
- **Server-Only Workflows**: Cloud AI routine generation (`routines.generateAI`), server-side STT (`voice.transcribeBase64`), private Cloud Archive uploads/signed URLs (`archive.*`), and live Smart QR Passport links (`passportShare.*`) require connectivity (and sign-in where protected).
- **Queued Sync**: Protected tRPC queries are gated on `effectiveOnline && isAuthenticated`. Offline writes are persisted in `localStorage` (`thanal_sync_queue_v2`) with stable `clientId` / `clientSyncId` idempotency keys, coalesced under an in-flight sync lock on reconnect, and surfaced with explicit `pending` / `syncing` / `synced` / `error` status plus Retry and Discard actions.
- **Service Worker (`client/public/sw.js`, cache `thanal-offline-v3`)**: Caches the app shell and static/Vite assets for offline reload and explicitly bypasses `/api/` and `/trpc/` endpoints so authenticated responses are never cached.

### Backend (`server/`, `drizzle/`)
- Express + tRPC (`server/routers.ts`) + Drizzle ORM (`drizzle/schema.ts`) + MySQL (with automatic non-production in-memory fallback in `server/db.ts` when `DATABASE_URL` is unset).
- **Database Tables (`drizzle/schema.ts`, `drizzle/0003_security_hardening.sql`)**:
  - `users`: Authenticated user accounts.
  - `routines`: Custom user routines scoped by `ownerId`.
  - `triggerLogs`: Care Circle trigger/calmer logs scoped by `ownerId` with `(ownerId, clientSyncId)` unique index for offline sync idempotency.
  - `carePassports`: Owner-scoped Care Passports (`ownerId`, `profileKey`).
  - `archivedCards`: Private printable archive metadata (`ownerId`, `storageKey`, `includeEmergencyContact`; no `publicUrl`).
  - `sharedPassports`: Tokenized share records (`ownerId`, 32-char `base64url` `token`, salted `scrypt` `accessPin`, `failedPinAttempts`, `pinLockedUntil`, `expiresAt`, `revoked`, `includeEmergencyContact`).
  - `passportAuditLogs`: Non-identifying audit trail (`ownerId`, `shareId`, `tokenFingerprint`, `eventType`, `ipHash`, `success`, `reason`).
- **Security Architecture**:
  - **Owner-Scoped Data Isolation**: All user data procedures (`routines.list/create/delete/generateAI`, `care.listLogs/addLog/getPassport/savePassport`, `archive.list/saveCard/getSignedUrl/delete`, `passportShare.create/list/revoke`) require `protectedProcedure` and filter strictly by `ctx.user.id` (server-derived `profileKey = "user-" + ctx.user.id`; client-supplied `profileKey` is never trusted).
  - **Hashed PINs & Protected Passport Sharing**: `passportShare.create` requires `consentConfirmed: true`, generates a 24-byte (`32`-char `base64url`) random token, and hashes optional PINs using salted `crypto.scryptSync`. `passportShare.view` uses constant-time `crypto.timingSafeEqual`, enforces expiry/revocation, a 5-attempt PIN lockout, and per-IP/per-share rate limits, and returns generic `unavailable` / `pin_required` / `denied` states without leaking `displayName`, internal IDs, or PIN validity.
  - **Private Archive Storage & Signed URLs**: `archive.saveCard` strips emergency contacts unless `includeEmergencyContact: true`, uploads HTML cards via `storagePutPrivate` (`private/` prefix), and issues short-lived signed URLs via `storageGetSignedUrl` (300s default, clamped `[60, 3600]`s) only after ownership verification. `server/_core/storageProxy.ts` defaults to `strict_public_only` (returning 404 for `private/*`).
  - **HTTP & Rate-Limit Trust Boundary (`server/_core/security.ts`, `server/_core/index.ts`, `server/_core/env.ts`)**: `trust proxy` defaults to `false` (configurable via `TRUST_PROXY`), `getClientIp()` relies on Express `req.ip` / `socket.remoteAddress` rather than raw `X-Forwarded-For`, secrets are read strictly from `process.env` (zero runtime `.env` filesystem fallback), and `assertRateLimit()` protects sensitive endpoints (`passportShare`, `routines.generateAI`, `voice.*`, `bots.converse`, `/api/voice/calm-tts`).
  - **Honest AI Fallback**: `routines.generateAI` validates LLM output with Zod and clinical/crisis safety guardrails, falling back to scenario-specific Malayalam, Manglish, and English templates when AI is unavailable or unsafe and returning `{ routine, source: "ai" | "fallback", isFallback, fallbackReason, disclaimer }` without presenting medical or crisis advice as professional guidance.
- **tRPC Router Namespaces (`server/routers.ts`)**:
  - `auth`: session/logout procedures.
  - `routines`: `presets` (public), `list`, `create`, `delete`, `generateAI` (protected).
  - `care`: `listLogs`, `addLog`, `getPassport`, `savePassport` (protected).
  - `voice`: `transcribeBase64` (`Sarvam AI saaras:v3` with Whisper fallback), `speakCalm`.
  - `bots`: `converse` (interactive care companion bots with deterministic offline/fallback support).
  - `archive`: `list`, `saveCard`, `getSignedUrl`, `delete` (protected).
  - `centres`: `list` (verified Kerala support centres).
  - `passportShare`: `create`, `list`, `revoke` (protected), `view` (public token/PIN-gated).
