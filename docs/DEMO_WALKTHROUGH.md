# SidelineBox — Judge Demo Walkthrough

~4-minute guided demo. Every screen below is one click away. The seeded story
is deterministic, so the same beats play out every time.

## Quick start

```bash
./demo.sh            # seeds once, starts backend (:8000) + frontend (:5173)
./demo.sh --reset    # fresh story at any time (also available in-app: Roster → "Reset Demo Data")
./demo.sh --stop     # stop both servers
```

Open **http://localhost:5173**.

---

## Act 1 — The problem (30s) · Home

Landing page. One line to sell: *"Every athlete gets a 60-second pre-season
baseline — voice + eye tracking. After a suspected impact, the same 60-second
test on the sideline tells staff how far their biometrics moved from their own
normal. Screening support, not diagnosis."*

Say: SCAT/King-Devick require trained staff and take minutes; this runs on a
phone, scores in real time, and every test is stored for recovery tracking.

---

## Act 2 — Two athletes, two stories (60s) · Roster → History

Click **Roster** (top nav). Two athletes, both with complete baselines.

**Jordan Rivera (Varsity Soccer)** → open **History** (hover card → link).
Eight tests, all **green** — a healthy athlete returning to baseline every time.
This is the "normal" control story.

Back to **Roster** → **Casey Mitchell (Varsity Football)** → **History**:
- Green × 5 (normal season)
- **RED** — game-day hit (2 days ago, 3.6σ deviation)
- **YELLOW** — next-day re-test (recovering)
- **GREEN** — return-to-play candidate

Say: *"The red-to-yellow-to-green arc is the exact recovery curve a clinician
wants to see before clearing an athlete."*

---

## Act 3 — The red flag, dissected (60s) · Triage → Breakdown

From Casey's history, click the **RED** test. The triage page shows the verdict
plus the disclaimer strip: *"Screening flag only. Not a medical diagnosis."*

Click **View Feature Breakdown**:
- 7 biomarkers, each an accessible z-score bar vs the athlete's own baseline
  (1.5σ/2.5σ thresholds marked).
- **Pursuit Latency** is the big one — eye-tracking literature (Snegireva 2018)
  shows slowed visual acquisition is a hallmark post-concussion deficit.
- Voice markers (jitter/shimmer) flag too — exploratory but observable.

Say: *"Every bar is scored against Casey's own baseline, not population norms —
that's why his 'normal' jitter may differ from Jordan's."*

---

## Act 4 — From baseline to flag in one flow (60s) · Baseline capture

Pick **Jordan Rivera** → **Capture Baseline** (or the existing **Run Test** flow).
Show the 60-second protocol: read a phrase (voice) + smooth-pursuit tracking
(ocular). Feature extraction → z-score → triage happens end-to-end on the
backend (librosa/pyworld + MediaPipe).

If the judges want a live re-test, use **Run Test** with the mock recorder —
the pipeline scores a real, repeatable trajectory in seconds.

---

## Act 5 — The science (30s) · Science page

Top nav → **Science**. Show:
- The 7 biomarkers (4 voice, 3 ocular) and what each measures.
- The evidence base: real, cited literature (Galetta/King-Devick 2011,
  Amsterdam consensus 2022, eye-tracking meta-analysis 2018).
- The honesty section — research prototype, synthetic demo data, not a medical
  device. Judges trust demos that state their limits.

---

## Reset & re-demo

Roster → **Reset Demo Data** (or `./demo.sh --reset`) restores the exact story
in ~10 seconds for the next demo slot.

---

## Talking points (60-second elevator)

1. **Multimodal** — voice + ocular in one 60-second test (consensus calls for
   multimodal batteries, not single tests).
2. **Personal baseline** — z-scores vs the athlete's own data, not population
   norms.
3. **Longitudinal** — every test feeds the recovery timeline; return-to-play
   decisions are trend-based.
4. **Honest framing** — screening support only; when in doubt, sit them out.
5. **Real pipeline** — librosa/pyworld speech analysis + MediaPipe eye tracking,
   with input validation and deterministic scoring.
