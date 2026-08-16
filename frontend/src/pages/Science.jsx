import { motion } from 'framer-motion';
import {
  Mic, Volume2, Gauge, Clock, Eye, Crosshair, Target,
  ScanLine, ShieldAlert, Activity, TrendingUp, BookOpen,
  FlaskConical, Info,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const AUDIO_BIOMARKERS = [
  {
    icon: Volume2,
    name: 'Jitter',
    what: 'Cycle-to-cycle variation in vocal-fold vibration frequency (fundamental frequency, F0).',
    why: 'Elevated jitter reflects reduced vocal motor control — a classic acoustic marker of neurological dysarthria.',
  },
  {
    icon: Mic,
    name: 'Shimmer',
    what: 'Cycle-to-cycle variation in vocal amplitude (loudness).',
    why: 'Elevated shimmer signals instability in vocal fold closure and breath control, commonly co-occurs with jitter.',
  },
  {
    icon: Gauge,
    name: 'F0 Stability',
    what: 'Spread of pitch across the whole reading passage (std-dev of F0).',
    why: 'A healthy read is prosodically steady; wider spread can indicate motor or attentional variability.',
  },
  {
    icon: Clock,
    name: 'Speech Pause Ratio',
    what: 'Total pause time relative to total speaking time while reading.',
    why: 'Impaired pacing and delayed motor planning show up as longer, more frequent pauses.',
  },
];

const OCULAR_BIOMARKERS = [
  {
    icon: Eye,
    name: 'Eyelid Stability',
    what: 'Variability of the eye-aspect ratio (blink dynamics) during smooth-pursuit tracking.',
    why: 'Oculomotor dysregulation after impact can destabilize blink rhythm and eyelid control.',
  },
  {
    icon: Crosshair,
    name: 'Pursuit Latency',
    what: 'Time (ms) from target-motion onset until the gaze locks onto the moving target.',
    why: 'Slowed visual acquisition is one of the most replicated oculomotor findings after concussion.',
  },
  {
    icon: Target,
    name: 'Fixation Stability',
    what: 'Spatial variance of gaze while holding a fixed point.',
    why: 'Gaze drift during fixation reveals attention and oculomotor control quality.',
  },
];

const PIPELINE_STEPS = [
  {
    icon: ScanLine,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    title: '1 · Capture',
    body: 'A 60-second protocol: the athlete reads a short phrase into a phone microphone, then follows a moving target with their eyes using the front camera.',
  },
  {
    icon: ShieldAlert,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    title: '2 · Validate',
    body: 'Recordings are checked for duration and signal quality (noise gate) before any feature is computed — bad input never reaches scoring.',
  },
  {
    icon: Gauge,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    title: '3 · Extract',
    body: 'Audio features come from librosa + pyworld (pitch, perturbation, pauses). Ocular features come from MediaPipe face-mesh tracking of the eyes.',
  },
  {
    icon: Activity,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    title: '4 · Score vs baseline',
    body: 'Every feature is z-scored against the athlete\u2019s own pre-season baseline (mean/sd, with numerical floors). No population norms — everyone is their own control.',
  },
  {
    icon: TrendingUp,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    title: '5 · Triage',
    body: 'Max |z| < 1.5σ → green. ≥ 1.5σ → yellow (elevated). ≥ 2.5σ → red (flagged). Multiple elevated features strengthen the signal, and every test feeds the recovery timeline.',
  },
];

const REFERENCES = [
  {
    authors: 'Galetta KM, Barrett J, Allen M, et al.',
    title: 'The King-Devick test as a determinant of head trauma and concussion in boxers and MMA fighters.',
    journal: 'Neurology. 2011;76(17):1456\u20131462.',
    doi: 'doi:10.1212/WNL.0b013e31821184c9',
  },
  {
    authors: 'Patricios JS, Schneider KJ, Dvorak J, et al.',
    title: 'Consensus statement on concussion in sport: the 6th International Conference on Concussion in Sport \u2013 Amsterdam, October 2022.',
    journal: 'Br J Sports Med. 2023;57(11):695\u2013711.',
    doi: 'doi:10.1136/bjsports-2023-106898',
  },
  {
    authors: 'Snegireva N, Derman W, Patricios J, Welman KE.',
    title: 'Eye tracking technology in sports-related concussion: a systematic review and meta-analysis.',
    journal: 'Physiol Meas. 2018;39(12):12TR01.',
    doi: 'doi:10.1088/1361-6579/aaef44',
  },
];

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Science() {
  return (
    <div className="relative min-h-[80vh]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-900 to-slate-900 -z-10" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-4xl w-full mx-auto px-4 pt-12 pb-12 space-y-12"
      >
        {/* Hero */}
        <div className="space-y-4 text-center">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-50">
            The science behind the <span className="text-blue-400">sideline</span>
          </h1>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto">
            Seven voice and ocular biomarkers, scored against each athlete&apos;s own
            baseline. Here&apos;s what they measure, why they matter, and the published
            evidence the screening paradigm builds on.
          </p>
        </div>

        {/* Why these markers */}
        <section className="space-y-4" aria-labelledby="why-heading">
          <h2 id="why-heading" className="text-2xl font-bold text-slate-100">Why these markers</h2>
          <div className="space-y-3 text-sm text-slate-400 leading-relaxed">
            <p>
              <span className="text-slate-300 font-medium">Ocular-motor markers</span> build directly on
              established sideline research: eye-tracking studies show measurable saccade and pursuit
              deficits after concussion, and rapid number-naming tests (King-Devick) are an accepted
              sideline screening tool. The current international consensus (Amsterdam 2022) recommends
              multimodal, sport-specific screening batteries — not a single test.
            </p>
            <p>
              <span className="text-slate-300 font-medium">Voice markers</span> (jitter, shimmer, pause
              timing) are well documented in motor-speech research and are treated here as
              <span className="text-slate-300"> exploratory</span>: promising, cheap to capture, and
              candidate biomarkers — not yet diagnostic-grade evidence.
            </p>
          </div>
        </section>

        {/* Acoustic biomarkers */}
        <section className="space-y-4" aria-labelledby="audio-heading">
          <h2 id="audio-heading" className="text-2xl font-bold text-slate-100">
            Voice biomarkers <span className="text-sm font-medium text-slate-500">(4)</span>
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            {AUDIO_BIOMARKERS.map(b => (
              <div
                key={b.name}
                className="p-5 rounded-2xl bg-slate-800/50 border border-slate-700/50 backdrop-blur"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-xl bg-emerald-500/10">
                    <b.icon className="w-5 h-5 text-emerald-400" />
                  </div>
                  <h3 className="font-bold text-slate-100">{b.name}</h3>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{b.what}</p>
                <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                  <span className="text-slate-400 font-medium">Why it matters: </span>{b.why}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Ocular biomarkers */}
        <section className="space-y-4" aria-labelledby="ocular-heading">
          <h2 id="ocular-heading" className="text-2xl font-bold text-slate-100">
            Ocular biomarkers <span className="text-sm font-medium text-slate-500">(3)</span>
          </h2>
          <div className="grid md:grid-cols-3 gap-4">
            {OCULAR_BIOMARKERS.map(b => (
              <div
                key={b.name}
                className="p-5 rounded-2xl bg-slate-800/50 border border-slate-700/50 backdrop-blur"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-xl bg-blue-500/10">
                    <b.icon className="w-5 h-5 text-blue-400" />
                  </div>
                  <h3 className="font-bold text-slate-100">{b.name}</h3>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{b.what}</p>
                <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                  <span className="text-slate-400 font-medium">Why it matters: </span>{b.why}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Pipeline */}
        <section className="space-y-4" aria-labelledby="pipeline-heading">
          <h2 id="pipeline-heading" className="text-2xl font-bold text-slate-100">From recording to flag</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {PIPELINE_STEPS.map(s => (
              <div
                key={s.title}
                className="flex flex-col gap-3 p-5 rounded-2xl bg-slate-800/50 border border-slate-700/50 backdrop-blur"
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${s.bg}`}>
                    <s.icon className={`w-5 h-5 ${s.color}`} />
                  </div>
                </div>
                <h3 className="font-bold text-sm text-slate-100">{s.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Limitations */}
        <section
          className="space-y-3 p-5 rounded-2xl bg-slate-800/50 border border-slate-700/50 backdrop-blur"
          aria-labelledby="limitations-heading"
        >
          <h2 id="limitations-heading" className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <FlaskConical className="w-5 h-5 text-amber-400" />
            Research prototype — read the limits
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-400 leading-relaxed">
            <li>
              <span className="text-slate-300">Not a medical device.</span> This software is a
              research prototype, not FDA/CE cleared, and must never be the sole basis for a
              medical decision.
            </li>
            <li>
              <span className="text-slate-300">Demo data is synthetic.</span> The seeded athletes use
              procedurally generated speech and gaze signals; real-world calibration is required.
            </li>
            <li>
              <span className="text-slate-300">Voice markers are exploratory.</span> The acoustic
              features are well-established measures of vocal health in motor-speech research, but
              their concussion-specific sensitivity is still an open research question.
            </li>
            <li>
              <span className="text-slate-300">Baselines are personal.</span> Scores are only as good
              as the pre-season baseline; new athletes need ≥ 3 clean trials before triage is meaningful.
            </li>
          </ul>
        </section>

        {/* References */}
        <section className="space-y-4" aria-labelledby="references-heading">
          <h2 id="references-heading" className="flex items-center gap-2 text-2xl font-bold text-slate-100">
            <BookOpen className="w-6 h-6 text-blue-400" />
            References
          </h2>
          <ol className="space-y-3">
            {REFERENCES.map((r, i) => (
              <li key={i} className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/50 backdrop-blur text-sm">
                <p className="text-slate-300 leading-relaxed">
                  <span className="font-medium">{r.authors}</span> {r.title}
                </p>
                <p className="mt-1 text-xs text-slate-500">{r.journal}</p>
                <p className="text-xs text-blue-400/80">{r.doi}</p>
              </li>
            ))}
          </ol>
          <p className="text-xs text-slate-500 leading-relaxed">
            These references ground the screening <em>paradigm</em> (ocular-motor sideline testing,
            multimodal batteries, eye-tracking findings). The SidelineBox implementation itself is an
            original research prototype and has not been clinically validated.
          </p>
        </section>

        {/* Mandatory framing strip */}
        <div className="flex gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200/90 text-sm text-left">
          <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <p>
            <strong>Screening flag only. Not a medical diagnosis.</strong> When in doubt, sit them
            out — refer to a licensed medical professional.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
