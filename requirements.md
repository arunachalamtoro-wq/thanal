# Thanal (തണൽ) — Product Requirements

## Core Product Requirements

1. **Landing Page (`/`)**:
   - Presents the Thanal problem statement, verified caregiver quotes, competitor comparison (Avaz, Vidyagni/NISH, Jellow, Goblin Tools), Eight Lenses & Seven Principles of Universal Design (RPwD Act 2016 Section 2(ze)), and the Kerala BUDS / Grama Panchayat pilot model.
   - Includes an embedded live interactive preview and direct CTAs to launch the Companion App (`/app`).
2. **Bilingual Malayalam-First & English Toggle**:
   - Persistent `മലയാളം / English` language switcher across both the landing page and companion app using plain everyday language and accessible Malayalam typography.
3. **Next-Step Visual & Voice Transition Guide**:
   - Displays one step at a time with large (`>= 44px` / `64px`) touch targets, clear icons, gentle progress dots (no red ticking timers), Back/Undo support, and spoken Malayalam/English audio (`speechSynthesis` / Calm Narrator).
4. **Pre-Seeded Kerala Scenario Templates**:
   - Four ready-to-use routines in `shared/thanalData.ts`: *Kochi Water Metro & Bus Trip*, *BUDS School Morning*, *PHC Hospital Visit*, and *Homework & Sensory Break*.
5. **AI Micro-Step Routine Generator with Honest Fallback**:
   - Converts a caregiver or user task in Malayalam, Manglish, or English into 4–6 sensory-safe bilingual steps via LLM with Zod output validation and medical/crisis safety guardrails.
   - When AI providers are unavailable or offline, returns clearly labeled scenario-specific fallback steps (`isFallback: true`, `source: "fallback"`, `fallbackReason`, `disclaimer`) and never presents medical or crisis advice as professional guidance.
6. **1-Tap Calm Mode (`ശാന്തമാകൂ`) & Accessibility**:
   - Always reachable from `/` and `/app`; switches to a low-glare Calm Mode takeover with a 4s-in/4s-out breathing circle (static when reduced motion is active) and four large spoken non-verbal need cards (*Too loud*, *Need water*, *Need quiet space*, *Wait a minute*).
   - Respects both OS `prefers-reduced-motion` and the in-app reduced-motion setting, with keyboard focus rings, `aria-live` status announcements, and accessible form/button labels.
7. **Care Circle Trigger Log, Living Care Passport & Secure Smart QR Sharing**:
   - 2-tap logging of distress triggers and effective calmers (`care.addLog` with `clientSyncId` idempotency), compiled into an owner-scoped Living Care Passport with 1-tap `wa.me` WhatsApp and `sms:` handoff summaries.
   - Optional Smart QR Care Passport links (`/passport/:token`) use high-entropy random tokens, explicit owner consent, optional salted `scrypt` PIN protection with attempt lockouts, expiry/revocation controls, and non-identifying audit logs.
8. **1-Click Printable A4 Visual Routine Strip & Pocket Calm Card (`/print/:slug`)**:
   - Print-ready A4 layout with cut-and-laminate visual routine strip, wallet-sized Pocket Calm Card, and embedded QR code linking back to the routine.
9. **Core Local Offline Workflows + Queued Cloud Synchronization**:
   - Core workflows—preset/cached routines, 1-Tap Calm Mode, local Care Passport and trigger-log edits, `inkjs` social stories, and direct browser A4 printing—continue working offline via `localStorage` and the app-shell service worker (`client/public/sw.js`).
   - Protected offline writes are queued in `localStorage` (`thanal_sync_queue_v2`) with stable idempotency keys, synced when online and authenticated, and displayed with clear `pending` / `syncing` / `synced` / `error` controls (Retry / Discard). Server-only features (Cloud AI, Sarvam/Whisper voice transcription, Private Cloud Archive, Smart QR Passport sharing) clearly indicate when connectivity or sign-in is required.

## Confirmed Power-Ups

1. **Voice Dictation Input (Speech-to-Text)**:
   - Caregivers and frontline workers can record voice input in the AI Routine Builder and Trigger Log using browser Web Speech API when available or server-side `Sarvam AI (saaras:v3)` with Manus Whisper fallback (`voice.transcribeBase64`).
2. **Kerala Support Centre Map (Google Maps Proxy)**:
   - Interactive Google Map (`MapView` / `KeralaSupportMap.tsx`) displaying verified Kerala support centres (NISH Thiruvananthapuram, Ernakulam DEIC, Kudumbashree BUDS Schools, RSET Kakkanad, and Ernakulam PHCs) with accessible filter chips and directions links.
3. **Private Cloud Card Archive**:
   - Authenticated owners can save A4 Visual Routine & Pocket Calm Card snapshots to private cloud storage (`archive.saveCard` via `storagePutPrivate`) with emergency contacts stripped unless explicitly consented (`includeEmergencyContact`), and reopen them via short-lived signed URLs (`storageGetSignedUrl`).
