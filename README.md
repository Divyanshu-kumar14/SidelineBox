# SidelineBox

**Multimodal sideline neurological baseline & acute telemetry tracker.**

SidelineBox gives team staff a **60-second, phone-based screening protocol** — a short
voice reading plus a smooth-pursuit eye-tracking task — and scores the results against
**each athlete's own pre-season baseline** in real time. Seven acoustic and ocular
biomarkers drive a green / yellow / red triage flag and feed a longitudinal recovery
timeline to guide return-to-play decisions.

> **Screening flag only. Not a medical diagnosis.** When in doubt, sit them out —
> refer to a licensed medical professional.

---

## The pitch (60 seconds for judges)

- **No hardware, no specialists.** Any phone + the front camera + the microphone
  runs a protocol grounded in published concussion-screening research (Amsterdam 2022,
  King-Devick, eye-tracking meta-analyses — see [References](#references)).
- **Personal baselines, not population norms.** Every metric is z-scored against the
  athlete's own pre-season data, so individual variation doesn't cause false flags.
- **The whole story in one demo.** Deterministic seeded data: a healthy control, a
  game-day hit that flags red at 3.6σ, next-day yellow, and a return-to-play trend —
  recreated identically on every reset.

## What's new (latest advancements)

- **Injury-history records** — staff log prior concussions / head impacts per athlete
  (date, type, cleared status, notes). Kept strictly as context for re-injury-risk
  decisions; it never feeds the z-score verdict.
- **CSV export** — one click downloads the full sideline timeline for staff records
  and electronic filing.
- **Print-ready assessment report** — every triage result converts to a clean,
  print-safe report (browser → save as PDF) with the feature table and framing notice.
- **Clinical light redesign** — the interface was rebuilt around a hospital-grade
  design system: light clinical shell, single restrained blue accent, Inter
  typography, labeled steppers, threshold ticks on z-score bars, and a status-coded
  triage hero. Built for demo-room screens and judges' eyes.
- **Deterministic demo story** — baseline draws are clamped to ±1.2σ, so the seeded
  narrative never drifts across resets (see [Quick start](#quick-start)).

## Why it matters

- **Multimodal by design** — voice + ocular signals in one test, aligned with the
  current consensus recommendation for multimodal, sport-specific screening batteries
  (Amsterdam 2022, see [References](#references)).
- **60 seconds, on a phone** — no specialized hardware; audio via the microphone,
  ocular tracking via the front camera (MediaPipe face mesh).
- **Longitudinal** — every test is stored, so staff watch the trend back to baseline
  before clearing an athlete.
- **Honest framing** — the app is a research prototype and says so on every screen:
  a screening support tool, never a diagnosis.

## How it works

1. **Baseline** — pre-season, each athlete reads a short phrase (audio) and follows a
   moving target with their eyes (ocular). ≥ 3 clean trials build a personal baseline.
2. **Sideline test** — after a suspected impact, repeat the same 60-second protocol.
   Features are extracted and scored against the baseline immediately.
3. **Triage** — max |z| thresholds: **green** < 1.5σ, **yellow** ≥ 1.5σ, **red** ≥ 2.5σ.
4. **Recovery tracking** — every test lands on the athlete's timeline; return-to-play
   is a trend decision, with injury-history context alongside.

### The seven biomarkers

| Modality | Feature | What it measures |
|----------|---------|------------------|
| Voice | Jitter | Cycle-to-cycle variation in vocal-fold vibration frequency |
| Voice | Shimmer | Cycle-to-cycle variation in vocal amplitude |
| Voice | F0 Stability | Pitch spread across the reading passage |
| Voice | Speech Pause Ratio | Pause time relative to speaking time |
| Ocular | Eyelid Stability | Blink-dynamics variability during pursuit |
| Ocular | Pursuit Latency | Time from target motion onset to gaze acquisition (ms) |
| Ocular | Fixation Stability | Gaze positional variance during fixation |

## Screenshots

| | |
|---|---|
| **Landing** — the 60-second pitch | **Roster** — persistent actions, no hover-hunting |
| ![Landing](screenshots/new-landing.png) | ![Roster](screenshots/new-roster.png) |
| **Triage result** — the red flag, status-coded | **Biomarker breakdown** — threshold ticks at 1.5σ / 2.5σ |
| ![Triage](screenshots/new-triageRed.png) | ![Breakdown](screenshots/new-breakdown.png) |
| **History** — recovery trend with injury records | **Report** — print/save-as-PDF, paper-safe |
| ![History](screenshots/new-history.png) | ![Report](screenshots/new-report.png) |

## Quick start

### One-command demo

```bash
./demo.sh            # seeds once, starts backend (:8000) + frontend (:5173)
./demo.sh --reset    # fresh demo story (also in-app: Roster -> "Reset Demo Data")
./demo.sh --stop     # stop both servers
```

Open **http://localhost:5173**. A 4-minute judge walkthrough with the exact demo
script lives in [`docs/DEMO_WALKTHROUGH.md`](docs/DEMO_WALKTHROUGH.md).

### Manual setup

```bash
# Backend
cd backend
python -m venv venv
./venv/bin/pip install -r requirements.txt
./venv/bin/python seed_data/generate_seed.py     # seed the demo story
./venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000

# Frontend (separate terminal)
cd frontend
npm install
npm run dev -- --port 5173
```

### Seeded demo story

Two athletes, deterministic across resets:

- **Jordan Rivera** (Varsity Soccer) — 8 tests, all green: the healthy control.
- **Casey Mitchell** (Varsity Football) — green × 5, then **red** (game-day hit,
  3.6σ), **yellow** (next-day recovery), **green × 2** (return-to-play candidate),
  with an injury record on file to show the context panel.

## API

Base URL: `http://localhost:8000` (no `/api` prefix). Interactive docs at
`/docs` (Swagger UI).

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/athletes` | List athletes with baseline status |
| POST | `/athletes` | Create athlete |
| GET | `/athletes/{id}` | Athlete detail |
| GET | `/athletes/{id}/baseline/status` | Baseline completeness |
| POST | `/athletes/{id}/baseline/audio` | Upload baseline voice trial (WAV) |
| POST | `/athletes/{id}/baseline/ocular` | Submit baseline ocular trial |
| POST | `/athletes/{id}/sideline-test` | Run sideline test (audio + ocular) |
| GET | `/athletes/{id}/history` | Test timeline (oldest → newest) |
| GET | `/athletes/{id}/history.csv` | Export timeline as CSV |
| GET | `/athletes/{id}/injuries` | Injury-history records |
| POST | `/athletes/{id}/injuries` | Add an injury record (context only) |
| DELETE | `/athletes/{id}/injuries/{injury_id}` | Remove an injury record |
| POST | `/demo/reset` | Re-seed demo data (demo-only; destroys data) |

## Testing & verification

```bash
cd backend && ./venv/bin/python -m pytest -q   # 11 tests: scoring, pipeline, API contract, injuries, CSV
cd frontend && npm run build                    # production build
```

During development the feature extraction was fuzz-verified: 2,000+ latency trials
and 5,000 transform runs produce identical output to the previous implementation,
and triage scores are deterministic to ≤ 1e-12. The frontend is smoke-tested on all
nine routes (zero console errors, no dead styles).

## Project structure

```
backend/
  app/
    models/        # SQLAlchemy: athlete, baseline trial, sideline test, injury
    routers/       # athletes, baseline, sideline, demo
    services/      # scoring (z-scores, triage), audio/ocular pipelines
    utils/         # audio validation (duration, noise gate)
    schemas/       # Pydantic request/response models (incl. injury)
  seed_data/       # deterministic demo story generator (real pipeline)
  tests/           # pytest suite (scoring, API, injuries + CSV export)
frontend/
  src/
    components/    # SmoothPursuitTest (ocular task)
    pages/         # Landing, Science, Roster, BaselineCapture, SidelineTest,
                   # TriageResult, FeatureBreakdown, History, Report
    services/      # API client (athletes, tests, injuries, CSV), feature transform
    utils/         # mock audio generator, classnames
demo.sh            # one-command launcher / reset / stop
screenshots/       # UI screenshots referenced above
docs/              # judge walkthrough (local copy; not tracked in git)
```

## References

The screening paradigm is grounded in published sports-concussion research
(the software itself is an unvalidated research prototype):

1. Galetta KM, Barrett J, Allen M, et al. *The King-Devick test as a determinant of
   head trauma and concussion in boxers and MMA fighters.* Neurology. 2011;76(17):1456–1462.
   doi:10.1212/WNL.0b013e31821184c9
2. Patricios JS, Schneider KJ, Dvorak J, et al. *Consensus statement on concussion in
   sport: the 6th International Conference on Concussion in Sport – Amsterdam,
   October 2022.* Br J Sports Med. 2023;57(11):695–711. doi:10.1136/bjsports-2023-106898
3. Snegireva N, Derman W, Patricios J, Welman KE. *Eye tracking technology in
   sports-related concussion: a systematic review and meta-analysis.* Physiol Meas.
   2018;39(12):12TR01. doi:10.1088/1361-6579/aaef44

## License

MIT — see [LICENSE](LICENSE).
