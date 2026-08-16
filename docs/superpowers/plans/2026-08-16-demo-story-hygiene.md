# Demo Story + Engineering Hygiene Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the demo-story and engineering-hygiene improvements: seeded recovery timeline, printable report, landing page refresh, pytest suite with isolated DB, CI, and Mediapipe bundle split.

**Architecture:** Backend-first. Add an isolated test DB via `DATABASE_URL` env override (pydantic-settings already supports it), a shared synthetic-audio module in `backend/seed_data/`, and extend the seed script to persist an 8-test recovery timeline through the real extraction → z-score → triage chain. Then frontend pages (report route, landing, lazy Mediapipe) and a CI workflow. No scoring-math changes, no new runtime deps.

**Tech Stack:** FastAPI + SQLAlchemy + pytest/httpx (dev), React 18 + Vite + React Router, GitHub Actions.

## Global Constraints

- Never modify `backend/sidelinebox.db` from tests — tests use `DATABASE_URL` env override with a temp file (env var wins over `.env` in pydantic-settings).
- No scoring-math changes: `triage()` thresholds stay <1.5 green, <2.5 yellow, else red; deviations = count(|z| > 1.5).
- Timeline colors must be deterministic regardless of random baseline draws → use `mean + k * sd` latency targeting (k=3.6 red, k=2.2 yellow), matching the existing seed script's proven pattern.
- Seed stays idempotent (`drop_all`/`create_all`).
- Demo-mode behavior and the framing rules (§0/§5.6 copy) must not regress.
- Every task ends with a passing verification and a commit (conventional format, on branch `Divyanshu-kumar14/feat/demo-story-engineering-hygiene`).

---

### Task 1: pytest infra + existing suites green

**Files:**
- Modify: `backend/requirements.txt` (add dev deps comment + `pytest`, `httpx`)
- Create: `backend/tests/conftest.py`
- Test: `backend/tests/test_scoring.py` (existing), `backend/tests/test_audio_pipeline.py` (existing)

**Interfaces:**
- Consumes: existing `app.services.scoring` / `app.services.audio_pipeline` (unchanged).
- Produces: `backend/tests/conftest.py` — sets `DATABASE_URL` before app import, exposes `client` fixture (fastapi TestClient) and autouse `fresh_db` fixture; later used by Task 3.

- [ ] **Step 1: Install dev deps**

```bash
cd backend && ./venv/bin/pip install pytest httpx
```

- [ ] **Step 2: Append dev deps to requirements.txt**

```
# dev
pytest
httpx
```

- [ ] **Step 3: Create conftest.py**

```python
"""Test isolation: never touch the real sidelinebox.db.

DATABASE_URL is set BEFORE any app module import so pydantic-settings picks
up the temp path (env vars beat .env files).
"""
import os
import shutil
import tempfile

_TMP = tempfile.mkdtemp(prefix="sidelinebox_tests_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_TMP, 'test.db')}"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402
from app.database import Base, engine  # noqa: E402


@pytest.fixture(scope="function", autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


def pytest_sessionfinish(session, exitstatus):
    shutil.rmtree(_TMP, ignore_errors=True)
```

- [ ] **Step 4: Run existing suites**

Run: `./venv/bin/pytest tests/ -v`
Expected: all existing scoring + audio pipeline tests PASS (they don't touch the DB).

- [ ] **Step 5: Commit**

```bash
git add backend/requirements.txt backend/tests/conftest.py
git commit -m "test: Add isolated test DB for pytest suite"
```

---

### Task 2: Seeded recovery timeline

**Files:**
- Create: `backend/seed_data/synthetic_audio.py`
- Modify: `backend/seed_data/generate_seed.py`

**Interfaces:**
- Consumes: `synthetic_audio.synth_audio_wav_bytes(**tone_params) -> bytes`, `synthetic_audio.synth_ocular(pursuit_latency, ear_std, fixation_stability) -> dict`; `app.utils.audio_validation.validate_and_clean_audio(bytes, name)`, `app.services.audio_pipeline.extract_audio_features(sig, sr)`, `app.services.ocular_pipeline.extract_ocular_features(dict)`, `compute_all_z_scores(feats, stats)`, `triage(zs)`; `BaselineTrial`, `SidelineTest`, `Athlete` models.
- Produces: extended `generate_seed.py` whose `main()` seeds both athletes with an 8-test history (Athlete A: 8 green; Athlete B: green×5, red, yellow, green — newest last), all persisted through the real pipeline; reused by no other task but verified via curl.

- [ ] **Step 1: Create synthetic_audio.py** (params mirror frontend `src/utils/mockAudio.js` — do not drift)

```python
"""Synthetic demo audio/ocular generators, mirroring frontend/src/utils/mockAudio.js.

Calibrated to what THIS pipeline's extractors measure on healthy synthetic
speech (DIO jitter floor ~0.0045, SNR gate needs >=128ms silence gaps), so
seeded demo tests score realistically through the REAL extraction chain.
"""
import struct

import numpy as np

SR = 16000

HEALTHY_TONE = {"f0": 110.0, "fm_depth": 3.5, "fm_rate": 1.5, "fast_alt": 3.0, "am_depth": 0.5, "am_rate": 3.5, "room_noise": 0.02}
TRAUMA_TONE = {"f0": 112.0, "fm_depth": 13.0, "fm_rate": 2.2, "fast_alt": 8.0, "am_depth": 0.5, "am_rate": 5.0, "room_noise": 0.02}


def _tone(duration, f0, fm_depth, fm_rate, fast_alt, am_depth, am_rate, room_noise):
    n = int(duration * SR)
    t = np.arange(n) / SR
    phase = 2 * np.pi * f0 * t
    if fm_depth > 0:
        phase += (fm_depth / fm_rate) * np.sin(2 * np.pi * fm_rate * t)
    if fast_alt > 0:
        frames = np.arange(n) // 80  # 5ms frames @16k -> period-to-period jitter
        fw = fast_alt * np.where(frames % 2 == 0, 1, -1)
        phase += 2 * np.pi * np.cumsum(fw) / SR
    sig = np.sin(phase)
    if am_depth > 0:
        am = 1 + am_depth * np.sin(2 * np.pi * am_rate * t + np.random.uniform(0, 6.28))
        sig *= am
    sig *= 0.3
    if room_noise > 0:
        sig += np.random.normal(0, room_noise, n)
    edge = int(0.02 * SR)
    if n > 2 * edge:
        sig[:edge] *= np.linspace(0, 1, edge)
        sig[-edge:] *= np.linspace(1, 0, edge)
    return sig


def _phrase(tone_s, silence_s, n_segments, **kw):
    segs = []
    for _ in range(n_segments):
        segs.append(_tone(tone_s, **kw))
        segs.append(np.zeros(int(silence_s * SR)))
    return np.concatenate(segs)


def synth_audio_wav_bytes(**tone_params):
    """16-bit PCM mono WAV bytes of 5x(0.85s tone + 0.15s silence)."""
    sig = _phrase(0.85, 0.15, 5, **tone_params)
    pcm = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    n = len(pcm)
    data = pcm.tobytes()
    hdr = b"RIFF" + struct.pack("<I", 36 + len(data)) + b"WAVE"
    hdr += b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, SR, SR * 2, 2, 16)
    hdr += b"data" + struct.pack("<I", len(data))
    return hdr + data


def synth_ocular(pursuit_latency, ear_std=0.008, fixation_stability=0.006):
    return {
        "ear_timeseries": [round(float(v), 5) for v in np.random.normal(0.3, ear_std, 60)],
        "pursuit_latency": float(pursuit_latency),
        "fixation_stability": fixation_stability,
    }
```

- [ ] **Step 2: Extend generate_seed.py — pipeline-test helper + timeline plan**

Add imports: `from app.utils.audio_validation import validate_and_clean_audio`, `from app.services.audio_pipeline import extract_audio_features`, `from app.services.ocular_pipeline import extract_ocular_features`, `from seed_data import synthetic_audio as sa`.

Add helpers (before `main()`):

```python
def run_pipeline_test(db, athlete_id, stats, audio_bytes, ocular, tested_at):
    """Persist one SidelineTest through the REAL extraction -> z-score -> triage chain."""
    cleaned, sr = validate_and_clean_audio(audio_bytes, "seed.wav")
    feats = {**extract_audio_features(cleaned, sr), **extract_ocular_features(ocular)}
    zs = compute_all_z_scores(feats, stats)
    t = triage(zs)
    db.add(SidelineTest(
        athlete_id=athlete_id, tested_at=tested_at, triage_result=t["color"],
        **feats,
        z_jitter=zs.get("jitter"), z_shimmer=zs.get("shimmer"),
        z_f0_stability=zs.get("f0_stability"), z_pause_distribution=zs.get("pause_distribution"),
        z_ear_stability=zs.get("ear_stability"), z_pursuit_latency=zs.get("pursuit_latency"),
        z_fixation_stability=zs.get("fixation_stability"),
    ))
    return t["color"]


def seed_timeline(db, athlete_id, stats, plan):
    """plan: list of (days_ago, scenario, latency_delta_sigmas).
    scenario in {"healthy", "trauma", "recovering"}.
    Latency is targeted as mean + delta_sigmas * sd so colors are deterministic
    regardless of random baseline draws (proven pattern from the old seed)."""
    for days_ago, scenario, sigmas in plan:
        latency = stats["pursuit_latency"]["mean"] + sigmas * max(
            stats["pursuit_latency"]["sd"], settings.MIN_SD_FLOORS["pursuit_latency"]
        )
        if scenario == "trauma":
            tone, ear_std, fix = sa.TRAUMA_TONE, 0.009, 0.005
        else:
            tone, ear_std, fix = sa.HEALTHY_TONE, 0.008, 0.006
        ocular = sa.synth_ocular(latency, ear_std=ear_std, fixation_stability=fix)
        color = run_pipeline_test(
            db, athlete_id, stats, sa.synth_audio_wav_bytes(**tone), ocular,
            datetime.utcnow() - timedelta(days=days_ago),
        )
        print(f"  d-{days_ago:>2} {scenario:<10} -> {color}")
```

- [ ] **Step 3: Replace the single-test blocks in main() with timelines**

After the baseline trials + stats for each athlete (keep trial generation unchanged), replace the old `test_a`/`test_b` blocks with:

```python
    # Athlete A: 8 tests over 14 days, all green (consistent healthy athlete)
    seed_timeline(db, athlete_a.id, a_stats, [
        (14, "healthy", 0.0), (12, "healthy", 0.0), (10, "healthy", 0.0),
        (8, "healthy", 0.0), (6, "healthy", 0.0), (4, "healthy", 0.0),
        (2, "healthy", 0.0), (0, "healthy", 0.0),
    ])
    db.commit()
    print("Athlete A (Healthy) Timeline Seeded.")

    # Athlete B: game-day injury + recovery narrative.
    # 3.6 sigma -> red, 2.2 sigma -> yellow, 0 sigma -> green (deterministic).
    seed_timeline(db, athlete_b.id, b_stats, [
        (14, "healthy", 0.0), (12, "healthy", 0.0), (10, "healthy", 0.0),
        (8, "healthy", 0.0), (6, "healthy", 0.0),
        (4, "trauma", 3.6),
        (3, "recovering", 2.2),
        (1, "healthy", 0.0),
    ])
    db.commit()
    print("Athlete B (Trauma) Timeline Seeded: green x5 -> red -> yellow -> green")
```

Remove the old `test_a = SidelineTest(...)` / `test_b = SidelineTest(...)` blocks and their prints.

- [ ] **Step 4: Run seed + verify timeline via API**

```bash
cd backend && ./venv/bin/python seed_data/generate_seed.py
./venv/bin/uvicorn app.main:app --port 8000 &   # in background
curl -s http://localhost:8000/athletes/1/history | python3 -c "import json,sys; h=json.load(sys.stdin); print(len(h), [r['triage_result'] for r in h])"
curl -s http://localhost:8000/athletes/2/history | python3 -c "import json,sys; h=json.load(sys.stdin); print(len(h), [r['triage_result'] for r in h])"
```

Expected: athlete 1 → `8 ['green', ...x8]`; athlete 2 → `8 ['green', 'green', 'green', 'green', 'green', 'red', 'yellow', 'green']` (newest first). Kill the server.

- [ ] **Step 5: Commit**

```bash
git add backend/seed_data/synthetic_audio.py backend/seed_data/generate_seed.py
git commit -m "feat(seed): Seed 14-day recovery timeline through real pipeline"
```

---

### Task 3: API contract tests

**Files:**
- Create: `backend/tests/test_api_contract.py`

**Interfaces:**
- Consumes: `conftest.py` `client` + `fresh_db` fixtures (Task 1); `seed_data/synthetic_audio` (Task 2); existing endpoints POST `/athletes` (JSON `{name, team, position}`), POST `/athletes/{id}/baseline/audio` (multipart `file`), POST `/athletes/{id}/baseline/ocular` (JSON `{ear_timeseries, pursuit_latency, fixation_stability}`), GET `/athletes/{id}/baseline/status`, POST `/athletes/{id}/sideline-test` (multipart `audio_file` + form `ocular_data_str`), GET `/athletes/{id}/history`.
- Produces: contract lock for the exact shapes `frontend/src/services/transform.js` depends on (ids, `triage_result`, `triage_details.feature_breakdown` fields, `z_*` history columns, `tested_at`).

- [ ] **Step 1: Write the failing contract tests**

```python
import io
import json
import sys

sys.path.insert(0, "seed_data")
from synthetic_audio import HEALTHY_TONE, synth_audio_wav_bytes, synth_ocular


def _wav_file(name="trial.wav"):
    return io.BytesIO(synth_audio_wav_bytes(**HEALTHY_TONE)), name


def _ocular():
    return synth_ocular(pursuit_latency=175.0, ear_std=0.008, fixation_stability=0.006)


def _create_athlete(client, name="Test Athlete"):
    r = client.post("/athletes", json={"name": name, "team": "Test Team", "position": "Midfielder"})
    assert r.status_code == 200, r.text
    return r.json()["id"]


def _complete_baseline(client, athlete_id):
    for i in range(3):
        audio, name = _wav_file(f"trial_{i}.wav")
        r = client.post(f"/athletes/{athlete_id}/baseline/audio", files={"file": (name, audio, "audio/wav")})
        assert r.status_code == 200, r.text
        r = client.post(f"/athletes/{athlete_id}/baseline/ocular", json=_ocular())
        assert r.status_code == 200, r.text


def test_sideline_test_response_shape(client):
    athlete_id = _create_athlete(client)
    _complete_baseline(client, athlete_id)

    audio, name = _wav_file("sideline.wav")
    r = client.post(
        f"/athletes/{athlete_id}/sideline-test",
        files={"audio_file": (name, audio, "audio/wav")},
        data={"ocular_data_str": json.dumps(_ocular())},
    )
    assert r.status_code == 200, r.text
    res = r.json()

    # Live-response shape used by transform.normalizeTestResponse
    assert isinstance(res["id"], int)
    assert res["triage_result"] in {"green", "yellow", "red"}
    assert isinstance(res["tested_at"], str)
    td = res["triage_details"]
    assert td["color"] == res["triage_result"]
    assert isinstance(td["max_abs_z"], float)
    assert isinstance(td["deviations_count"], int)
    for f in td["feature_breakdown"]:
        assert set(f) == {"name", "sideline_value", "baseline_mean", "baseline_sd", "z_score", "status"}
        assert f["status"] in {"Normal", "Possible Deviation", "Significant Deviation"}


def test_history_row_shape(client):
    athlete_id = _create_athlete(client)
    _complete_baseline(client, athlete_id)

    audio, name = _wav_file("sideline.wav")
    client.post(
        f"/athletes/{athlete_id}/sideline-test",
        files={"audio_file": (name, audio, "audio/wav")},
        data={"ocular_data_str": json.dumps(_ocular())},
    )
    r = client.get(f"/athletes/{athlete_id}/history")
    assert r.status_code == 200, r.text
    rows = r.json()
    assert len(rows) == 1
    row = rows[0]
    # Row shape used by transform.sidelineRowToView
    for k in ("id", "triage_result", "tested_at"):
        assert k in row
    for zk in ("z_jitter", "z_shimmer", "z_f0_stability", "z_pause_distribution",
               "z_ear_stability", "z_pursuit_latency", "z_fixation_stability"):
        assert zk in row


def test_sideline_test_requires_baseline(client):
    athlete_id = _create_athlete(client)
    audio, name = _wav_file("sideline.wav")
    r = client.post(
        f"/athletes/{athlete_id}/sideline-test",
        files={"audio_file": (name, audio, "audio/wav")},
        data={"ocular_data_str": json.dumps(_ocular())},
    )
    assert r.status_code == 400
```

- [ ] **Step 2: Run tests — verify they pass**

Run: `cd backend && ./venv/bin/pytest tests/test_api_contract.py -v`
Expected: 3 PASS (baseline uploads exercise the real audio validation; ~20-40s runtime).

- [ ] **Step 3: Run the full suite**

Run: `./venv/bin/pytest tests/ -v`
Expected: all PASS (scoring + audio pipeline + contract).

- [ ] **Step 4: Commit**

```bash
git add backend/tests/test_api_contract.py
git commit -m "test: Lock API contract shapes for frontend transform"
```

---

### Task 4: Landing page refresh

**Files:**
- Modify: `frontend/src/pages/Landing.jsx` (full rewrite)

**Interfaces:**
- Consumes: existing `react-router-dom` `Link`, `framer-motion`, `lucide-react` icons; app route `/roster`.
- Produces: static three-step story landing; no other task consumes it.

- [ ] **Step 1: Rewrite Landing.jsx**

Replace the whole file with the three-step story layout (keep the dark/neon aesthetic, `motion` entrance, and `/roster` CTA):

- Hero: "60 seconds. One baseline. Faster sideline calls." + subhead with the screening-only framing ("Screening support, not diagnosis." preserved).
- Three numbered steps in cards: **1 · 60-Second Baseline** (voice + ocular biomarkers captured pre-season), **2 · Sideline Triage in Minutes** (post-incident recording scored against baseline in real time), **3 · Recovery Tracking** (longitudinal trends per athlete).
- Biomarker strip: Jitter · Shimmer · F0 Stability · Speech Pause Ratio · Eyelid Stability · Pursuit Latency · Fixation Stability (as small pills).
- CTA: "Go to Athlete Roster" → `/roster`.
- Footer strip inside the page: "Screening flag only. Not a medical diagnosis. When in doubt, sit them out — refer to a licensed medical professional."

Use lucide icons `Timer`, `Activity`, `Brain`, `TrendingUp`, `ArrowRight`, `Info` — no new deps.

- [ ] **Step 2: Build to verify**

Run: `cd frontend && npm run build`
Expected: build succeeds; no new warnings beyond the existing chunk-size warning.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/Landing.jsx
git commit -m "feat(landing): Tell the three-step sideline story"
```

---

### Task 5: Printable sideline report

**Files:**
- Create: `frontend/src/pages/Report.jsx`
- Modify: `frontend/src/App.jsx` (route + import), `frontend/src/pages/TriageResult.jsx` (Print button), `frontend/src/index.css` (print CSS)

**Interfaces:**
- Consumes: `api.getHistory`, `sidelineRowToView` / `normalizeTestResponse` from `services/transform` (existing); route params `:id` `:testId`.
- Produces: route `/athlete/:id/triage/:testId/report` rendering a print-optimized report; TriageResult gains a "Print / Export PDF" button navigating there.

- [ ] **Step 1: Create Report.jsx** (mirror TriageResult's data flow)

`location.state?.result` if present, else `api.getHistory(id)` → find by testId → `sidelineRowToView`. Layout: athlete name + team, test timestamp (formatted from `recorded_at`), triage banner (color-coded headline + subtitle from the same copy as TriageResult), max z-score + deviations count, full feature table (label, value, baseline mean ± SD, z-score, status) from `result.breakdown`, then the full amber framing strip. Use plain markup + Tailwind; print-friendly (no nav, no buttons).

- [ ] **Step 2: Add route in App.jsx**

```jsx
import Report from './pages/Report';
// ...
<Route path="/athlete/:id/triage/:testId/report" element={<Report />} />
```

- [ ] **Step 3: Add Print button to TriageResult.jsx**

In the action-buttons grid, add a third card (or a dedicated button above the grid):

```jsx
<button
  onClick={() => navigate(`/athlete/${id}/triage/${testId}/report`, { state: { result } })}
  className="... (same card style) ..."
>
  <div className="text-left">
    <h3 className="font-bold text-lg">Print / Export PDF</h3>
    <p className="text-slate-400 text-sm">Printable sideline report</p>
  </div>
  <Printer className="w-6 h-6 text-slate-500 group-hover:text-white transition-colors" />
</button>
```

(Import `Printer` from `lucide-react`. Grid becomes `grid-cols-3` on desktop, `grid-cols-1` on mobile.)

- [ ] **Step 4: Print CSS in index.css**

```css
@media print {
  header, footer, nav, button { display: none !important; }
  body { background: white !important; }
}
```

- [ ] **Step 5: Build + manual check**

Run: `cd frontend && npm run build`
Expected: builds; with backend running, `/athlete/1/triage/<id>/report` renders seeded data and prints to PDF (manual check).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/Report.jsx frontend/src/App.jsx frontend/src/pages/TriageResult.jsx frontend/src/index.css
git commit -m "feat(report): Add printable sideline report view"
```

---

### Task 6: Mediapipe bundle split

**Files:**
- Modify: `frontend/src/pages/BaselineCapture.jsx`, `frontend/src/pages/SidelineTest.jsx`

**Interfaces:**
- Consumes: `frontend/src/components/SmoothPursuitTest.jsx` (default export, unchanged).
- Produces: lazy-loaded chunk for @mediapipe/tasks-vision; smaller initial bundle.

- [ ] **Step 1: Lazy-load SmoothPursuitTest in both pages**

In each page, replace the static import:

```jsx
import { lazy, Suspense, ... } from 'react';
// remove: import SmoothPursuitTest from '../components/SmoothPursuitTest';
const SmoothPursuitTest = lazy(() => import('../components/SmoothPursuitTest'));
```

And wrap each usage site:

```jsx
<Suspense fallback={<div className="h-64 flex items-center justify-center text-slate-500">Loading vision model…</div>}>
  <SmoothPursuitTest onComplete={...} />
</Suspense>
```

- [ ] **Step 2: Build and confirm split**

Run: `cd frontend && npm run build`
Expected: build succeeds; output lists a separate chunk (e.g. `SmoothPursuitTest-*.js` or similar) and the main bundle shrinks vs. 846 kB.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/BaselineCapture.jsx frontend/src/pages/SidelineTest.jsx
git commit -m "perf: Lazy-load Mediapipe vision model"
```

---

### Task 7: CI workflow

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `backend/requirements.txt` (Task 1), frontend `package-lock.json` (exists).
- Produces: push/PR CI running backend pytest + frontend build.

- [ ] **Step 1: Create ci.yml**

```yaml
name: CI

on:
  push:
  pull_request:

jobs:
  backend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
          cache: pip
          cache-dependency-path: backend/requirements.txt
      - run: pip install -r requirements.txt pytest httpx
      - run: pytest -v

  frontend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm run build
```

- [ ] **Step 2: Verify YAML sanity**

Run: `python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/ci.yml')); print('yaml ok')"`
Expected: `yaml ok`.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: Add backend tests + frontend build workflow"
```

---

### Task 8: Full verification pass

**Files:** none (verification only)

- [ ] **Step 1: Backend suite**

Run: `cd backend && ./venv/bin/pytest tests/ -v`
Expected: all PASS.

- [ ] **Step 2: Frontend build**

Run: `cd frontend && npm run build`
Expected: succeeds; Mediapipe chunk split visible.

- [ ] **Step 3: Live E2E smoke**

```bash
cd backend && ./venv/bin/uvicorn app.main:app --port 8000 &
curl -s http://localhost:8000/athletes/2/history | python3 -c "import json,sys; print([r['triage_result'] for r in json.load(sys.stdin)])"
# expect: ['green','green','green','green','green','red','yellow','green']
```

Expected: seeded narrative intact; then kill server and commit any stragglers.

- [ ] **Step 4: Final commit + status**

```bash
git status --short && git log --oneline -10
```

Expected: clean tree, feature-branch commit history showing all seven feature commits.
