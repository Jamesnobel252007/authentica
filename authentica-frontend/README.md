# Authentica — Frontend (MVP)

Frontend-only build for Authentica, an AI-assisted document verification and
forgery-analysis platform. There is no backend: every data-dependent screen
is wired to a typed mock service layer (`src/services/`) that returns fake
data via `Promise`s with artificial delay, so it's easy to swap in real API
calls later.

## Stack

- React + TypeScript
- Vite
- Tailwind CSS
- React Router
- lucide-react icons
- recharts (available for future chart needs)

## Getting started

```bash
npm install
npm run dev
```

Then open the printed local URL. This is a demo: any email/password on the
login screen will sign you in.

## Project structure

```
src/
  components/       Reusable UI building blocks (StatusBadge, DataTable, etc.)
  components/layout Sidebar, Topbar, AppShell
  pages/            One file per screen (Login, Dashboard, Upload, ...)
  services/         Mock service layer + seed data — swap for real API calls
  types/            Shared TypeScript interfaces
  context/          Mock auth context
  routes/           ProtectedRoute guard
```

## Screens

Login → Dashboard → Verify (Upload) → Analysis (progress) → Result Summary →
Evidence (Detailed Report) → Tamper Map → History → Settings.

## Swapping in a real backend

Every function in `src/services/verificationService.ts` and
`src/services/authService.ts` is already typed and returns a `Promise`.
Replace the internal mock logic with real `fetch`/`axios` calls — no
component code needs to change.

## Verification pipeline

Every uploaded file — no document-type prompt, nothing to configure — is run
through all 12 forensic methods, in this order:

1. Image quality & metadata check
2. Error Level Analysis (ELA)
3. Copy-move detection
4. Noise analysis
5. Font & edge analysis
6. Pixel & color consistency
7. OCR + data consistency
8. Template comparison
9. QR / barcode verification
10. Digital signature verification
11. Official issuer / database verification
12. AI / U-Net tamper localization

The Analysis screen steps through all 12 live, and the full pipeline is
paced to take about 2 minutes end to end (`STEP_DURATION_MS` in
`verificationService.ts`) — tune that constant to change the pacing. The
Result Summary, Detailed Report, and Tamper Map screens all show
per-method tracking (pass / flagged / not applicable) with the reasoning
behind each result.

## Non-goals (by design, for this MVP)

- No real backend, OCR/ML integration, or database
- No real auth/session handling
- Only certificate-style documents are modeled with sample data for now
