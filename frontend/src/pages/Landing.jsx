import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Timer, Activity, TrendingUp, Info } from 'lucide-react';

const BIOMARKERS = [
  'Jitter', 'Shimmer', 'F0 Stability', 'Speech Pause Ratio',
  'Eyelid Stability', 'Pursuit Latency', 'Fixation Stability',
];

const STEPS = [
  {
    icon: Timer,
    tint: 'bg-primary-50 text-primary-600',
    title: '60-Second Baseline',
    body: 'Pre-season, every athlete reads a short phrase and completes a smooth-pursuit task. Seven voice and ocular biomarkers are captured in under a minute.',
  },
  {
    icon: Activity,
    tint: 'bg-emerald-50 text-emerald-600',
    title: 'Sideline Triage in Minutes',
    body: 'After a suspected impact, repeat the same 60-second protocol on the sideline. Features are extracted and scored against the athlete\u2019s own baseline in real time.',
  },
  {
    icon: TrendingUp,
    tint: 'bg-amber-50 text-amber-600',
    title: 'Recovery Tracking',
    body: 'Every test is stored in a longitudinal timeline, so staff can watch the trend back toward baseline and make an informed return-to-play decision.',
  },
];

export default function Landing() {
  return (
    <div className="relative min-h-[80vh]">
      {/* Soft clinical top wash — structure, not decoration */}
      <div className="absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-primary-50 via-slate-50 to-transparent -z-10" />

      <div className="max-w-4xl w-full mx-auto px-4 pt-14 pb-12 space-y-14 text-center">
        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-5"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600">
            Sideline neuro screening
          </p>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
            60 seconds. One baseline.<br />
            <span className="text-primary-600">Faster sideline calls.</span>
          </h1>
          <p className="text-lg text-slate-500 max-w-2xl mx-auto">
            Multimodal sideline neurological baseline &amp; acute telemetry tracker.
            Compare post-incident audio and ocular biometrics against pre-season baselines —
            <span className="text-slate-700 font-medium"> screening support, not diagnosis.</span>
          </p>
        </motion.div>

        {/* Three-step story */}
        <div className="grid md:grid-cols-3 gap-4 text-left">
          {STEPS.map((s, i) => (
            <motion.div
              key={s.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 * i }}
              className="card p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <div className={`p-2.5 rounded-lg ${s.tint}`}>
                  <s.icon className="w-5 h-5" />
                </div>
                <span className="font-mono text-xs font-medium text-slate-400">0{i + 1}</span>
              </div>
              <h3 className="font-semibold text-lg text-slate-900">{s.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{s.body}</p>
            </motion.div>
          ))}
        </div>

        {/* Biomarker strip */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {BIOMARKERS.map(b => (
            <span key={b} className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
              {b}
            </span>
          ))}
        </div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.3 }}
        >
          <Link to="/roster" className="btn btn-primary btn-lg">
            Go to Athlete Roster
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>

        {/* Mandatory framing strip */}
        <div className="framing-strip max-w-2xl mx-auto text-left">
          <Info className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
          <p>
            <strong>Screening flag only. Not a medical diagnosis.</strong> When in doubt, sit them
            out — refer to a licensed medical professional.
          </p>
        </div>
      </div>
    </div>
  );
}
