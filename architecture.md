# Sahachari (സഹചാരി) — Architecture & Design

## Visual Design System

Three candidate styles sampled from the tails of the distribution:
1. **Kerala Warm Editorial Tactility** (p = 0.06) — Sunlit warm ivory paper surfaces, deep backwater forest-teal authority, terracotta warmth, and generous sensory-safe spacing inspired by Kerala print craft and Montessori tactile cards. *(Selected)*
2. **Nordic Quiet Care** (p = 0.04) — Pale birch neutrals, muted slate-blue cards, and clinical minimalist precision.
3. **High-Contrast Civic Wayfinding** (p = 0.05) — Bold public-transit signage blocks, oversized pictograms, and stark monochrome surfaces.

### Selected Style: Kerala Warm Editorial Tactility

- **Design Movement**: Editorial Civic Tactility — combining the calm readability of warm letterpress print with tactile, zero-clutter assistive cards designed for sensory safety.
- **Core Principles**:
  1. **Sensory-first calm**: Warm ivory (`#FAF7F2`) backgrounds prevent harsh white glare for neurodivergent eyes; zero flashing animations or aggressive red timers.
  2. **One clear action per moment**: In User Mode, only the current step is visible with oversized (`>=64px`) tactile buttons.
  3. **Bilingual equality**: Malayalam (`Noto Sans Malayalam`) and English (`Plus Jakarta Sans`) sit as equal visual citizens, never cramped or secondary.
  4. **Digital-to-paper continuity**: Screen cards mirror the exact visual grammar of the printable A4 routine strips and wallet Calm Cards.
- **Color Philosophy**:
  - Background: Warm Kasavu Ivory (`#FAF7F2`) — feels like calm natural paper, lowers visual fatigue.
  - Primary / Signature Brand Color: **Backwater Forest Teal (`#1B5E53`)** — grounded, calm, unmistakably Kerala, WCAG AAA contrast with white text.
  - Accent: **Laterite Terracotta (`#C75B39`)** — warm human signal for key CTAs and transition warnings without triggering alarm.
  - Calm Mode Surface: **Soft Sage Mist (`#E6F0EC`)** with deep eucalyptus ink (`#143D36`) — slows breathing and visually quiets the entire screen.
- **Layout Paradigm**: Asymmetric editorial bands on the landing page (story + live interactive preview side-by-side, full-bleed evidence quotes, structured comparison table), transitioning into a distraction-free single-column card canvas inside the Companion App.
- **Signature Elements**:
  1. Tactile stepping-stone progress dots (calm visual progress without stressful ticking timers).
  2. Dual-script Malayalam + English step cards with unified icon + text + audio speaker badge.
  3. Cut-line A4 printable routine strip and wallet-sized Pocket Calm Card with embedded QR code.
- **Interaction Philosophy**: Every tap gives immediate, calm, predictable feedback (gentle scale settle, optional spoken Malayalam/English voice, always-present Back/Undo). Never require drag-and-drop, pinch-zoom, or double-tap.
- **Animation**: Slow, organic eases (`cubic-bezier(0.22, 1, 0.36, 1)`), strictly respecting `prefers-reduced-motion`. Calm Mode breathing ring follows a steady 4s-in / 4s-out cadence.
- **Typography System**:
  - Display headings: `Fraunces` (warm editorial serif) paired with `Noto Sans Malayalam` (700) for Malayalam headlines.
  - UI & Body: `Plus Jakarta Sans` + `Noto Sans Malayalam` (400/500/600/700) for crisp legibility at all sizes.
- **Brand Essence**: Sahachari is a Malayalam-first, offline-and-paper cognitive transition and care-handoff companion for neurodivergent people, family caregivers, and Kerala frontline workers. Personality: **Calm, Dignified, Grounded**.
- **Brand Voice**: Plain, respectful, human-first. Never clinical, never patronizing.
  - Example 1: *"One calm step at a time—at home, on the bus, and at school."*
  - Example 2: *"When routines shift, everyone in the care circle knows what helps."*
- **Wordmark & Logo**: Two gently interlocking stepping-stone arcs forming a calm ripple in Backwater Teal (`#1B5E53`) and Laterite Terracotta (`#C75B39`), paired with **Sahachari · സഹചാരി**.
- **Signature Brand Color**: Backwater Forest Teal (`#1B5E53`).

## Full-Stack Architecture

- **Frontend (`client/`)**: React 19 + TypeScript + Tailwind CSS v4 + Wouter routing + tRPC React Query client + `qrcode.react` + Google Maps via Manus proxy (`MapView`).
  - Routes:
    - `/` — High-impact Hackathon Landing Page (problem story, verified quotes, live interactive preview widget, competitor comparison table, RPwD Act 2016 & Eight Lenses alignment, Kerala BUDS institutional pilot model, direct launch to Companion App).
    - `/app` — Full Interactive **Sahachari Companion App** with 5 integrated tabs/views:
      1. **Transition Guide (User Mode)**: Next-step visual + Malayalam/English voice cards, 4 pre-seeded Kerala scenarios, offline-first persistence.
      2. **Calm Mode (`ശാന്തമാകൂ`)**: 1-tap sensory-safe takeover with breathing ring + 4 spoken non-verbal need cards.
      3. **AI Routine Builder & Voice Dictation**: Manus `invokeLLM` bilingual step generator + Microphone Voice Dictation (MediaRecorder -> S3 -> Whisper STT + Web Speech API instant fallback).
      4. **Care Circle & Trigger Memory**: 2-tap trigger/calmer logger, Living Care Passport, 1-tap WhatsApp/SMS handoff.
      5. **Print & Archive + Kerala Support Map**: 1-click A4 Visual Routine Strip & Pocket Calm Card print view with QR code, Cloud Shareable Card Archive (S3 storage), and Interactive Kerala Support Centre Map (BUDS schools, NISH, DEICs, PHCs).
    - `/print/:routineId` — Clean, print-optimized A4 Visual Routine Strip & Wallet Pocket Calm Card page.
- **Backend (`server/`)**: Express + tRPC (`server/routers.ts`) + Drizzle ORM (`drizzle/schema.ts`) + MySQL.
  - Tables: `routines`, `triggerLogs`, `carePassports`, `archivedCards`, `supportCentres` (plus starter `users`).
  - Public/guest-friendly tRPC procedures (no forced login barrier for caregivers or hackathon judges, adhering to Universal Design & zero-friction access) backed by MySQL with automatic local-first `localStorage` fallback when offline.
  - Endpoints:
    - `routines.list`, `routines.create`, `routines.delete`, `routines.generateAI` (Manus `invokeLLM` structured JSON schema).
    - `care.listLogs`, `care.addLog`, `care.getPassport`, `care.savePassport`.
    - `voice.transcribeBase64` (uploads recorded audio to S3 via `storagePutPrivate` / `storageGetSignedUrl` and calls `transcribeAudio`).
    - `archive.list`, `archive.saveCard` (uploads standalone printable HTML/SVG card snapshot via `storagePutPublic` to S3 and saves metadata in DB).
    - `centres.list` (verified Kerala BUDS schools, NISH, DEICs, and Ernakulam PHCs for the interactive Google Map).
