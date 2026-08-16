# SidelineBox — Demo Story + Engineering Hygiene

Date: 2026-08-16
Status: Approved by user (design review)

## Overview

The PRD-compliance fixes are shipped and verified end-to-end (demo scenarios run
through the real pipeline; framing rules honored). This spec covers the next
round: making the product's story visible in the demo and closing the
engineering-credibility gaps. All seeded data continues to come from the real
pipeline (synthesis → feature extraction → z-score vs. baseline → triage); no
scoring math changes; no new runtime dependencies.

## Goals

- History/trend views demonstrate a full recovery trajectory from real-engine data.
- Coaches can produce a printable sideline report artifact.
- The landing page tells the 60-second story.
- Backend has a real automated test suite with isolated DB.
- CI runs lint/test/build on every push.
- Initial frontend bundle shrinks via lazy-loaded Mediapipe.

## Non-Goals

- Multiple-comparison correction on z-scores (stretch if time remains).
- Athlete CRUD / roster management features.
- Deeper pipeline work (ASR pause alignment, PYIN pitch estimation).
- Any change to the scoring math, thresholds, or seeded baseline distributions.

## 1. Seeded Recovery Timeline (backend)

`backend/seed_data/generate_seed.py` is extended so each athlete gets an 8-test
history spanning the past 14 days, generated through the real pipeline.

- Reuse the existing mock synthesis helpers (same healthy/trauma tone + ocular
  params already calibrated and verified: healthy → green, trauma → red).
- **Athlete A (Jordan Rivera)**: 8 tests, all green. Healthy params with mild
  variation (pursuit latency 168–185 ms).
- **Athlete B (Casey Mitchell)**: tests 1–5 green → test 6 red (full trauma
  params) → test 7 yellow (recovery params: healthy tone with f0_stability
  elevation and pursuit latency ~215 ms) → test 8 green (recovered).
- Persist each test through the real scoring functions (same code path as the
  `/sideline-test` endpoint) and backdate `tested_at` across the 14-day window
  (model already supports it).
- Re-seeding stays idempotent: same `drop_all`/`create_all` reset as today.
- Verification: after seeding, `GET /athletes/2/history` returns 8 rows whose
  `triage_result` sequence is `green × 5, red, yellow, green`, with plausible
  z-scores; frontend History/trend chart renders the narrative.

## 2. Printable Sideline Report (frontend)

- New route `/athlete/:id/triage/:testId/report` → `Report` page component.
- Content: athlete name, test timestamp, triage banner (color + headline +
  subtitle), max z-score, deviations count, per-feature table (label, value,
  baseline mean ± SD, z-score, status), full amber framing strip.
- Data source: `location.state?.result` if present, else `api.getHistory` +
  `sidelineRowToView` (same fallback pattern as TriageResult/FeatureBreakdown).
- "Print / Export PDF" button on TriageResult navigates to the report route with
  state, then calls `window.print()` (print CSS hides nav/footer).
- No new dependencies.

## 3. Landing Page Refresh (frontend)

Rework `Landing.jsx` into the three-step story:

1. 60-second baseline (voice + ocular biomarkers captured)
2. Sideline triage in minutes (real-time z-score vs. baseline)
3. Recovery tracking (longitudinal trend per athlete)

Include: the seven biomarkers (Jitter, Shimmer, F0 Stability, Speech Pause
Ratio, Eyelid Stability, Pursuit Latency, Fixation Stability), CTA to the
roster, and the mandatory framing strip. Static content, existing dark/neon
aesthetic, no new deps.

## 4. pytest Suite + DB Isolation (backend)

- Install `pytest` and `httpx` into `backend/venv` (dev-only).
- Test isolation: tests set `DATABASE_URL=sqlite:///./test_<pid>.db` (temp file,
  removed in fixture teardown) before app import — production `sidelinebox.db`
  is never touched.
- Suites:
  - `test_scoring.py`: z-score math, MIN_SD floor clamping, triage thresholds
    at the 1.5σ and 2.5σ boundaries, deviations_count.
  - `test_audio_validation.py`: SNR gate accepts a clean tone, rejects noise.
  - `test_audio_pipeline.py`: extraction returns sane value ranges per feature.
  - `test_api_contract.py` (TestClient): create athlete → baseline audio +
    ocular upload → sideline test → history; asserts the exact response shapes
    the frontend transform.js depends on (ids, `triage_result`,
    `triage_details.feature_breakdown`, `z_*` columns, `tested_at`).
- `pytest` must pass from `backend/` with `./venv/bin/pytest`.

## 5. CI (repo root)

`.github/workflows/ci.yml`: on push + PR —

- backend job: `pip install -r backend/requirements.txt pytest httpx && cd backend && pytest`
- frontend job: `npm ci && npm run build` (workdir `frontend`)

## 6. Bundle Split (frontend)

- `React.lazy(() => import('../components/SmoothPursuitTest'))` + `Suspense`
  fallback in both `BaselineCapture.jsx` and `SidelineTest.jsx`.
- @mediapipe/tasks-vision moves into a separate chunk fetched only when the
  ocular step mounts.

## Data Flow & Error Handling

- All new data flows reuse existing backend endpoints and normalization
  (`transform.js`); no schema changes.
- Report page: same fetch-fallback + error state pattern as TriageResult.
- Seed script failures surface via its existing print-based output; re-running
  is safe.

## Testing & Verification

- Backend: `./venv/bin/pytest` (new suites) — all green.
- Frontend: `npm run build` clean; History shows 8-test narrative; report page
  prints to PDF correctly; landing renders story sections.
- Live E2E: restart backend, curl a healthy/trauma sideline test (unchanged
  expectations: green/red), spot-check seeded history via `GET /history`.

## Out of Scope (stretch if time remains)

- Multiple-comparison correction, athlete CRUD, side-by-side test comparison,
  per-feature sparklines, toasts replacing `alert()`.
