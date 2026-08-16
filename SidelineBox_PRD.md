# SidelineBox — Product Requirements Document
### Multimodal Sideline Neurological Baseline & Acute Telemetry Tracker
**Version:** 1.0 (Hackathon Build) · **Timeline:** 48 hours · **Status:** Build-ready

---

## 0. Non-Negotiable Framing (read this before writing code)

SidelineBox is a **decision-support screening tool**, not a diagnostic device. Every screen,
every export, every judge-facing sentence must say "possible deviation detected — refer to a
medical professional," never "concussion confirmed" or "cleared to play." This is not a legal
disclaimer bolted on at the end — it is a UI requirement (see §5.6) because:

- False negatives on a real diagnostic claim risk a concussed athlete returning to play →
  second-impact syndrome risk. This is a real harm, not a hackathon technicality.
- All demo data is **synthetic/mock**. Do not capture real biometric video/audio of minors
  without consent infrastructure you do not have in 48 hours (see §7 Data Ethics).

---

## 1. Corrected Statistical Foundation

**The original spec's flaw:** a "z-score against baseline" requires a mean *and* standard
deviation. A single pre-season recording is one data point — you cannot compute variance from
n=1. Any z-score built on that is fabricated, not calculated.

**Fix — Baseline Capture Protocol:**
- Each athlete performs **3–5 baseline trials** per modality (voice, ocular) at intake, spaced
  ~30 seconds apart.
- Per-athlete `mean_baseline` and `sd_baseline` are computed from those trials, per feature
  (jitter, shimmer, F0 stability, pursuit latency, fixation stability).
- Sideline (post-hit) test produces a single reading per feature → real z-score:
  `z = (sideline_value - mean_baseline) / sd_baseline`
- If `sd_baseline` is near-zero (low natural variance athlete), floor it with a population
  minimum SD per feature (derived from a small reference table you seed — see §8) to avoid
  divide-by-near-zero explosions.

This is the difference between a defensible scoring engine and "magic math" a judge will
puncture in one question.

---

## 2. Assumptions (surfaced explicitly — pressure-test these before building)

| # | Assumption | Risk if false |
|---|---|---|
| 1 | Phone can be braced/mounted for ocular test (not fully handheld) | Motion noise dominates signal → false deviations |
| 2 | Audio capture happens in a relatively quiet moment (fixed phrase, mic close) | Outdoor SNR destroys jitter/shimmer accuracy |
| 3 | 3–5 baseline trials are feasible pre-season logistically | Without this, scoring engine has no statistical basis (see §1) |
| 4 | Demo uses synthetic data, not real athlete biometrics | Consent/privacy exposure for minors |
| 5 | Judges evaluate demo polish + reasoning, not clinical validation | If a judge is medically literate, the "decision-support not diagnosis" framing is what saves you |

---

## 3. System Architecture

```
┌─────────────────────────────┐        ┌──────────────────────────────┐
│  Client (React + Vite)      │        │  Backend (FastAPI)             │
│  - Camera/mic capture        │  REST  │  - Librosa/PyWorld pipeline    │
│  - MediaPipe Iris (client-   │───────▶│  - Feature extraction          │
│    side EAR/iris landmarks)  │        │  - Baseline mean/SD storage    │
│  - Upload raw audio + iris   │        │  - Z-score anomaly scorer      │
│    landmark stream            │◀───────│  - Triage classification       │
│  - Results/report UI          │  JSON  │  - PDF export (stretch)        │
└─────────────────────────────┘        └──────────────────────────────┘
                                                    │
                                          ┌──────────────────┐
                                          │ SQLite / Postgres │
                                          │ athlete_baselines │
                                          │ sideline_tests     │
                                          └──────────────────┘
```

**Why client-side iris tracking:** raw video should never leave the device (privacy + bandwidth).
Only landmark coordinates (x,y,z per frame) and derived EAR/pursuit-latency metrics are sent to
the backend. This also sidesteps a chunk of the biometric-data-liability problem in §7.

---

## 4. Backend Spec (FastAPI)

### 4.1 Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/athletes` | Create athlete profile (mock roster) |
| POST | `/athletes/{id}/baseline/audio` | Upload one baseline audio trial |
| POST | `/athletes/{id}/baseline/ocular` | Upload one baseline ocular landmark trial |
| GET | `/athletes/{id}/baseline/status` | Returns trial count + whether baseline is "complete" (≥3 trials both modalities) |
| POST | `/athletes/{id}/sideline-test` | Submit sideline audio + ocular data → returns triage result |
| GET | `/athletes/{id}/history` | All past sideline tests for trend view |
| GET | `/athletes/{id}/report/pdf` | Stretch: generate incident PDF |

### 4.2 Acoustic Feature Pipeline (Librosa / PyWorld)

Extract per audio sample:
- **Jitter** (F0 period-to-period variation)
- **Shimmer** (amplitude variation)
- **F0 stability** (std dev of fundamental frequency over utterance)
- **Speech-pause distribution** (silence segment count/duration via energy thresholding)

Preprocessing (mandatory, not optional — see Fixable flaw in critique):
- Noise gate at -40dB floor
- Trim leading/trailing silence
- Reject clips <1.5s or with SNR below threshold → prompt re-record, don't silently score garbage

### 4.3 Ocular Feature Pipeline (client-computed, backend-scored)

Client sends landmark stream during a fixed-target smooth-pursuit test (target moves
left-right on screen, athlete's eyes must track it):
- **EAR (Eye Aspect Ratio)** time series → blink/fixation stability
- **Pursuit latency** — delay between target direction change and gaze direction change
- **Fixation stability** — variance of gaze position during static-hold segments

### 4.4 Scoring Engine

```python
def score_feature(sideline_value, mean_baseline, sd_baseline, min_sd_floor):
    sd = max(sd_baseline, min_sd_floor)
    z = (sideline_value - mean_baseline) / sd
    return z

def triage(z_scores: dict) -> str:
    max_abs_z = max(abs(z) for z in z_scores.values())
    if max_abs_z < 1.5:
        return "green"
    elif max_abs_z < 2.5:
        return "yellow"
    else:
        return "red"
```

Return the **full z-score breakdown per feature**, not just the color — the UI must show which
specific modality deviated (this is what makes it read as a real clinical-support tool instead
of a magic 8-ball).

---

## 5. Frontend Spec — UI/UX (Polish Layer)

Design language: **clinical-grade calm authority**, not flashy consumer app. Judges should feel
"a hospital built this," not "an agency built this." Liquid-glass and shader effects are used
sparingly, for hierarchy — not decoration on every panel.

### 5.1 Stack
- React + Vite + Tailwind
- **KokonutUI** → hero action-search-style athlete lookup bar, glass card for the triage result (this is your one "reads as expensive" moment — spend it on the triage card, nothing else)
- **Magic UI** → Animated Beam connecting "Baseline" → "Sideline Test" → "Triage Result" on the landing/how-it-works section (tells the data story visually in 3 seconds)
- **React Bits** → subtle shader gradient (Silk) behind the hero only — not behind data screens, which need to stay legible and clinical
- **Motion** (motion.dev) → spring transitions between triage states (green→yellow→red should feel like a physical alert escalating, not a linear fade)
- **Anime.js** → staggered reveal of the per-feature z-score bars on the results screen
- **Bklit** → the z-score breakdown chart (bar/radar chart per feature) styled to match, not default matplotlib-looking output
- **Rive** *(stretch, cut first if time-constrained)* → cursor-reactive pulse icon on the "Run Sideline Test" button

### 5.2 Screens

1. **Landing / How It Works** — Animated Beam diagram: Baseline capture → Sideline test → Deviation report. One sentence, bold: *"Screening support, not diagnosis."*
2. **Athlete Roster** — KokonutUI search bar, list of mock athletes with baseline-complete status badges
3. **Baseline Capture Flow** — step-by-step wizard, trial counter (1 of 3-5), live waveform + landmark preview so it feels real-time and legitimate
4. **Sideline Test Flow** — 60-second guided flow: audio phrase prompt → ocular pursuit test → auto-submit
5. **Triage Result Card** — the KokonutUI glass hero moment: large color state (green/yellow/red), confidence framing ("2 of 5 metrics outside expected range"), NOT a bare verdict
6. **Feature Breakdown** — Bklit radar/bar chart of all z-scores, plain-language annotation per feature
7. **History/Trend View** — sparkline per athlete across multiple sideline tests over a season

### 5.3 Critical UI rule
The triage card must **always** show the underlying feature breakdown one click away — never
let "red" stand alone without the "why." A black-box verdict is both bad UX and bad ethics for
this use case.

### 5.4 Accessibility
Color is never the only signal — pair green/yellow/red with icon + text label (colorblind
coaches exist, and this is a safety tool).

### 5.5 Loading states
Real-time waveform/landmark preview during capture is not optional polish — it's what makes
judges trust the pipeline is actually doing something, not faking a spinner.

### 5.6 Mandatory framing element
A persistent, non-dismissible strip on every result screen:
> "Screening flag only. Not a medical diagnosis. When in doubt, sit them out — refer to a
> licensed medical professional."

---

## 6. 48-Hour Build Roadmap

### Core Path (must work for demo)
- **Hr 0–4:** Repo scaffold, FastAPI skeleton, DB schema (athletes, baseline_trials, sideline_tests)
- **Hr 4–10:** Acoustic pipeline (Librosa/PyWorld) working end-to-end on mock audio files
- **Hr 10–16:** Client-side MediaPipe iris tracking + EAR/pursuit-latency extraction
- **Hr 16–22:** Baseline capture flow (3-5 trials) → mean/SD storage
- **Hr 22–30:** Scoring engine + triage classification + z-score breakdown API
- **Hr 30–40:** Frontend build — roster, capture flow, triage result card, feature breakdown chart
- **Hr 40–46:** UI polish pass — KokonutUI hero card, Magic UI beam diagram, Motion transitions, Anime.js stagger
- **Hr 46–48:** Seed demo data, rehearse demo script, buffer for bugs

### Stretch (cut ruthlessly if behind)
- SCAT-6 symptom questionnaire correlation
- Printable PDF incident report
- Rive cursor-reactive elements
- Multi-season trend analytics

**Cut order if time runs short:** Rive → PDF export → SCAT-6 correlation → trend view. Never
cut the mandatory framing strip or the feature-breakdown transparency — those are what separate
this from "AI hallucinated a health app."

---

## 7. Data Ethics (Blind Spot — Do Not Skip)

- **Demo data:** synthetic/mock athletes only. No real minors' biometric video/audio.
- **Video never leaves device:** only derived landmark coordinates and audio feature vectors
  transmit to backend — reduces both liability and bandwidth.
- **Judge Q&A prep:** have a one-line answer ready — *"This is architected as clinician
  decision-support, all demo data is synthetic, and a real deployment would require IRB review
  and clinical validation before any real-athlete use."* Saying this unprompted, before a judge
  asks, is a credibility multiplier.

---

## 8. Demo Data Seeding (Required Fix from Original Spec)

Pre-seed **2 synthetic athletes**, each with **5 baseline trials** (not 1 — see §1):

- **Athlete A ("Healthy Re-test"):** sideline test values drawn within ~0.5 SD of baseline
  mean across all features → should resolve to green with tight, believable z-scores.
- **Athlete B ("Acute Trauma Delta"):** sideline test values shifted 2.5–3.5 SD from baseline
  on ocular pursuit latency and F0 stability specifically (not all 5 features uniformly — real
  concussion presentation is uneven across domains, and uniform deviation looks synthetic to
  anyone paying attention) → resolves to red with a clear per-feature story.

Generate these with a script that samples from `N(mean_baseline, sd_baseline)` for the healthy
case and deliberately shifts specific feature distributions for the trauma case — don't hand-type
plausible-looking numbers, actually run it through your real scoring engine so the demo is
provably not faked end-to-end.

---

## 9. Demo Script (3 minutes)

1. (20s) Landing page, Animated Beam diagram — state the problem in one sentence, state the
   framing disclaimer out loud.
2. (40s) Show Athlete A's completed baseline (5 trials, mean/SD visible) — establish this isn't
   a single-sample hack.
3. (60s) Run sideline test on Athlete B live (using pre-seeded trauma-delta mock input) →
   watch the triage card animate green→red, click through to feature breakdown, narrate which
   specific metrics deviated and why that maps to real neuromotor signs.
4. (40s) Show Athlete A re-test resolving green, for contrast.
5. (20s) Close on the ethics/validation line from §7 — land it as a strength, not a caveat.
