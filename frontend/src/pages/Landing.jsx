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
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    title: '60-Second Baseline',
    body: 'Pre-season, every athlete reads a short phrase and completes a smooth-pursuit task. Seven voice and ocular biomarkers are captured in under a minute.',
  },
  {
    icon: Activity,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    title: 'Sideline Triage in Minutes',
    body: 'After a suspected impact, repeat the same 60-second protocol on the sideline. Features are extracted and scored against the athlete\u2019s own baseline in real time.',
  },
  {
    icon: TrendingUp,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    title: 'Recovery Tracking',
    body: 'Every test is stored in a longitudinal timeline, so staff can watch the trend back toward baseline and make an informed return-to-play decision.',
  },
];

export default function Landing() {
  return (
    <div className="relative min-h-[80vh] flex flex-col items-center text-center">
      {/* Background radial gradient simulating a clinical glow */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-900 to-slate-900 -z-10" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-4xl w-full px-4 pt-16 pb-12 space-y-14"
      >
        {/* Hero */}
        <div className="space-y-5">
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-slate-50 leading-tight">
            60 seconds. One baseline.<br />
            <span className="text-blue-400">Faster sideline calls.</span>
          </h1>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Multimodal sideline neurological baseline &amp; acute telemetry tracker.
            Compare post-incident audio and ocular biometrics against pre-season baselines —
            <span className="text-slate-300"> screening support, not diagnosis.</span>
          </p>
        </div>

        {/* Three-step story */}
        <div className="grid md:grid-cols-3 gap-4 text-left">
          {STEPS.map((s, i) => (
            <motion.div
              key={s.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 * i }}
              className="flex flex-col gap-4 p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50 backdrop-blur"
            >
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${s.bg}`}>
                  <s.icon className={`w-6 h-6 ${s.color}`} />
                </div>
                <span className="text-3xl font-bold text-slate-700">{i + 1}</span>
              </div>
              <h3 className="font-bold text-lg text-slate-100">{s.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{s.body}</p>
            </motion.div>
          ))}
        </div>

        {/* Biomarker strip */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {BIOMARKERS.map(b => (
            <span key={b} className="px-3 py-1.5 rounded-full bg-slate-800/70 border border-slate-700 text-xs text-slate-300">
              {b}
            </span>
          ))}
        </div>

        {/* CTA */}
        <div>
          <Link
            to="/roster"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-8 py-4 rounded-full font-medium transition-colors"
          >
            Go to Athlete Roster
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Mandatory framing strip */}
        <div className="flex gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200/90 text-sm text-left max-w-2xl mx-auto">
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
