# Sahachari (സഹചാരി) — Product Requirements

## Core Product Requirements (Confirmed Blueprint)

1. **High-Impact Landing Page (`/`)**:
   - Presents the Sahachari problem statement, verified verbatim caregiver/Reddit quotes, competitor gap comparison (Avaz, Vidyagni/NISH, Jellow, Goblin Tools), Eight Lenses & Seven Principles of Universal Design (RPwD Act 2016 Section 2(ze)), and the Kerala BUDS / Grama Panchayat sustainability pilot model.
   - Includes an embedded live interactive preview and direct CTAs to launch the full Companion App (`/app`).
2. **Bilingual Malayalam-First & English Toggle**:
   - Persistent `മലയാളം / English` language switcher across both the landing page and companion app, using plain everyday language.
3. **Next-Step Visual & Voice Transition Guide**:
   - Displays one step at a time with large (`>=64px`) touch targets, clear icons, gentle progress dots (no red ticking timers), Back/Undo support, and spoken Malayalam/English audio (`speechSynthesis`).
4. **Pre-Seeded Kerala Scenario Templates**:
   - Four ready-to-demo routines: *Kochi Water Metro & Bus Trip*, *BUDS School Morning*, *PHC Hospital Visit*, and *Homework & Sensory Break*.
5. **AI Micro-Step Routine Generator**:
   - Converts any caregiver or user task in Malayalam, Manglish, or English into 4–6 sensory-safe bilingual steps via Manus `invokeLLM` with structured JSON output and offline deterministic fallback.
6. **1-Tap Calm Mode (`ശാന്തമാകൂ`)**:
   - Always reachable from any screen in `/app`; switches to a low-contrast Soft Sage sensory-safe takeover with a 4s-in/4s-out breathing circle and four large spoken non-verbal need cards (*Too loud*, *Need water*, *Need quiet space*, *Wait a minute*).
7. **Care Circle Trigger & Calmer Log + Living Care Passport + WhatsApp/SMS Handoff**:
   - 2-tap logging of distress triggers and effective calmers, auto-compiled into a Living Care Passport with 1-tap `wa.me` WhatsApp and `sms:` handoff summaries in Malayalam or English.
8. **1-Click Printable A4 Visual Routine Strip & Pocket Calm Card**:
   - Print-ready A4 layout with cut-and-laminate visual routine strip, wallet-sized Pocket Calm Card, and embedded QR code linking back to the voice-guided routine.
9. **Offline-First Local Persistence + Database Synchronization**:
   - Synchronizes routines, trigger logs, and passports with MySQL when online while seamlessly persisting and functioning offline in `localStorage` aboard the Kochi Water Metro.

## Confirmed Power-Ups

1. **Voice Dictation Input (Speech-to-Text)**:
   - Caregivers and frontline workers can record voice input in the AI Routine Builder and Trigger Log; uses browser Web Speech API when available and server-side Whisper transcription (`transcribeAudio`) via MediaRecorder + S3 upload.
2. **Kerala Support Centre Map (Google Maps Proxy)**:
   - Interactive Google Map (`MapView`) displaying verified Kerala support centres (NISH Thiruvananthapuram, Ernakulam DEIC, Kakkanad / Ernakulam Kudumbashree BUDS Schools, RSET Kakkanad, and Ernakulam PHCs) with filter chips and directions links.
3. **Shareable PDF/Card Archive (Cloud File Storage)**:
   - Saves generated A4 Visual Routine & Pocket Calm Card printable documents to Manus Cloud Storage (`storagePutPublic`), storing shareable links in the database so BUDS coordinators can reprint or share across families.
