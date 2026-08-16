# SidelineBox

**Multimodal sideline neurological baseline & acute telemetry tracker.**

SidelineBox gives team staff a 60-second, phone-based screening protocol — a short
voice reading plus a smooth-pursuit eye-tracking task — and scores the results
against **each athlete's own pre-season baseline** in real time. Seven acoustic and
ocular biomarkers drive a green / yellow / red triage flag and feed a longitudinal
recovery timeline to guide return-to-play decisions.

> **Screening flag only. Not a medical diagnosis.** When in doubt, sit them out —
> refer to a licensed medical professional.

---

## Why it matters

- **Multimodal by design** — voice + ocular signals in one test, aligned with the
  current consensus recommendation for multimodal, sport-specific screening batteries
  (Amsterdam 2022, see [References](#references)).
- **Personal baselines, not population norms** — every feature is z-scored against the
  athlete's own pre-season data, so individual variation doesn't produce false flags.
- **60 seconds, on a phone** — no specialized hardware; audio via the microphone,
  ocular tracking via the front camera (MediaPipe face mesh).
- **Longitudinal** — every test is stored, so staff watch the trend back to baseline
  before clearing an athlete.
- **Honest framing** — the app is a research prototype and says so: a screening
  support tool, never a diagnosis.

## How it works

1. **Baseline** — pre-season, each athlete reads a short phrase (audio) and follows a
   moving target with their eyes (ocular). ≥ 3 clean trials build a personal baseline.
2. **Sideline test** — after a suspected impact, repeat the same 60-second protocol.
   Features are extracted and scored against the baseline immediately.
3. **Triage** — max |z| thresholds: **green** < 1.5σ, **yellow** ≥ 1.5σ, **red** ≥ 2.5σ.
4. **Recovery tracking** — every test lands on the athlete's timeline; return-to-play
   is a trend decision.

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

## Tech stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3 · FastAPI · SQLAlchemy · SQLite |
| Audio features | librosa · pyworld (F0, perturbation, pause analysis) |
| Ocular features | MediaPipe face mesh (eye tracking) |
| Frontend | React 18 · Vite · Tailwind CSS · framer-motion · lucide-react |
| Quality | pytest (8 tests) · ESLint-free strict build · GitHub Actions CI |

## Quick start

### One-command demo

```bash
./demo.sh            # seeds once, starts backend (:8000) + frontend (:5173)
./demo.sh --reset    # fresh demo story (also in-app: Roster -> "Reset Demo Data")
./demo.sh --stop     # stop both servers
```

Open **http://localhost:5173**. A 4-minute judge walkthrough lives in
`docs/DEMO_WALKTHROUGH.md` (local copy).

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

Two athletes, deterministic across resets (baseline draws are clamped to ±1.2σ so
the story never drifts):

- **Jordan Rivera** (Varsity Soccer) — 8 tests, all green: the healthy control.
- **Casey Mitchell** (Varsity Football) — green × 5, then **red** (game-day hit,
  3.6σ), **yellow** (next-day recovery), **green** (return-to-play candidate).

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
| POST | `/demo/reset` | Re-seed demo data (demo-only; destroys data) |

## Testing & verification

```bash
cd backend && ./venv/bin/python -m pytest -q   # 8 tests: scoring, pipeline, API contract
cd frontend && npm run build                    # production build
```

CI (`.github/workflows/ci.yml`) runs backend tests + frontend build on every push.

During development the feature extraction was fuzz-verified: 2,000+ latency trials
and 5,000 transform runs produce identical output to the previous implementation,
and triage scores are deterministic to ≤ 1e-12.

## Project structure

```
backend/
  app/
    models/        # SQLAlchemy: athlete, baseline trial, sideline test
    routers/       # athletes, baseline, sideline, demo
    services/      # scoring (z-scores, triage), audio/ocular pipelines
    utils/         # audio validation (duration, noise gate)
    schemas/       # Pydantic request/response models
  seed_data/       # deterministic demo story generator (real pipeline)
  tests/           # pytest suite
frontend/
  src/
    components/    # SmoothPursuitTest (ocular task)
    pages/         # Landing, Science, Roster, BaselineCapture, SidelineTest,
                   # TriageResult, FeatureBreakdown, History, Report
    services/      # API client, feature transform
    utils/         # mock audio generator, classnames
demo.sh            # one-command launcher / reset / stop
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
