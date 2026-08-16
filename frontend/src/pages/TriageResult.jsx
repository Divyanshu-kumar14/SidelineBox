import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldAlert, CheckCircle, Activity, ChevronRight, History, Printer, Info } from 'lucide-react';
import { api } from '../services/api';
import { normalizeTestResponse, sidelineRowToView } from '../services/transform';

export default function TriageResult() {
  const { id, testId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [athlete, setAthlete] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.getAthlete(id).then(setAthlete).catch(console.error);

    // Prefer the live response passed via navigation state (from SidelineTest).
    const fromState = location.state?.result;
    if (fromState) {
      setResult(fromState.breakdown ? fromState : normalizeTestResponse(fromState));
      return;
    }

    // Fallback: fetch history and locate the test.
    api.getHistory(id)
      .then(history => {
        const match = history.find(h => h.id.toString() === testId);
        if (match) setResult(sidelineRowToView(match));
        else setError('Test result not found.');
      })
      .catch(err => {
        console.error(err);
        setError('Failed to load test result.');
      });
  }, [id, testId]);

  // Error takes precedence over loading: when the history fallback finds no
  // matching test, `result` stays null, so check error BEFORE the loading gate.
  if (error) return <div className="p-8 text-slate-500" role="alert">{error}</div>;

  if (!athlete || !result) {
    // Skeleton placeholders (ARIA: role="status" + aria-live announce "loading" once)
    return (
      <div className="max-w-3xl mx-auto space-y-6" role="status" aria-live="polite" aria-label="Loading test result">
        <div className="p-8 rounded-2xl border border-slate-200 bg-white space-y-6">
          <div className="w-24 h-24 rounded-full skeleton mx-auto" />
          <div className="space-y-3 text-center">
            <div className="h-8 w-2/3 skeleton mx-auto" />
            <div className="h-4 w-1/2 skeleton mx-auto" />
          </div>
        </div>
        <div className="card p-6">
          <div className="h-4 w-24 skeleton mb-3" />
          <div className="h-6 w-48 skeleton" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 skeleton rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const isGreen = result.triage_status === 'green';
  const isYellow = result.triage_status === 'yellow';
  const isRed = result.triage_status === 'red';

  const title = isGreen ? "Within Expected Range"
    : isYellow ? "Possible Deviation — Retest"
    : "Significant Deviation — Sit Out";

  const subtitle = isGreen
    ? "Biomarkers are within normal baseline variance."
    : isYellow
      ? "Mild deviation detected. Consider secondary physical screening."
      : "Significant biomarker deviation detected. Immediate clinical evaluation required.";

  const hasBreakdown = result.breakdown && result.breakdown.length > 0;
  const deviationLabel = `${result.deviations_count ?? 0} of ${result.total_features ?? 0} metrics outside expected range`;

  // Status-coded hero treatment — the product's one elevated moment.
  const hero = isGreen
    ? {
        band: 'bg-emerald-500',
        card: 'from-emerald-50 via-white to-white border-emerald-200',
        ring: 'bg-emerald-50 text-emerald-600',
        pill: 'chip chip-good',
        pulse: false,
      }
    : isYellow
      ? {
          band: 'bg-amber-500',
          card: 'from-amber-50 via-white to-white border-amber-200',
          ring: 'bg-amber-50 text-amber-600',
          pill: 'chip chip-warn',
          pulse: false,
        }
      : {
          band: 'bg-red-500',
          card: 'from-red-50 via-white to-white border-red-200',
          ring: 'bg-red-50 text-red-600',
          pill: 'chip chip-bad',
          pulse: true,
        };

  const HeroIcon = isGreen ? CheckCircle : isYellow ? Activity : ShieldAlert;

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-up">
      {/* Hero Banner — aria-live region so screen readers announce the verdict */}
      <div
        role="status"
        aria-live="polite"
        aria-label={`Triage verdict: ${title}`}
        className={`relative overflow-hidden rounded-2xl border bg-gradient-to-b shadow-lg shadow-slate-900/5 ${hero.card}`}
      >
        <div className={`h-1.5 w-full ${hero.band}`} aria-hidden="true" />
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 24 }}
          className="p-8 text-center space-y-6"
        >
          <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto ${hero.ring}`} aria-hidden="true">
            <HeroIcon className={`w-12 h-12 ${hero.pulse ? 'animate-pulse' : ''}`} />
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="text-slate-500 text-lg">{subtitle}</p>
            {hasBreakdown && (
              <p className={`inline-flex mt-3 ${hero.pill}`}>
                {deviationLabel}
              </p>
            )}
          </div>
        </motion.div>
      </div>

      {/* Athlete Context */}
      <div className="card p-6 flex justify-between items-center gap-4">
        <div className="min-w-0">
          <p className="section-label mb-1">Athlete</p>
          <p className="text-xl font-bold text-slate-900 truncate">{athlete.name}</p>
        </div>
        <div className="text-right">
          <p className="section-label mb-1">Max Z-Score</p>
          <p className={`text-xl font-bold tabular-nums ${
             isGreen ? 'text-emerald-600' :
             isYellow ? 'text-amber-600' :
             'text-red-600'
          }`}>
            {result.max_z_score.toFixed(2)}σ
          </p>
        </div>
      </div>

      {/* Mandatory framing — never a bare verdict */}
      <div className="framing-strip">
        <Info className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
        <p>
          <strong>Screening flag only. Not a medical diagnosis.</strong> When in doubt, sit them
          out — refer to a licensed medical professional.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => navigate(`/athlete/${id}/triage/${testId}/breakdown`, { state: { result } })}
          className="card card-interactive flex items-center justify-between p-6 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 active:scale-[0.99]"
        >
          <div>
            <h3 className="font-semibold text-slate-900">Biomarker Breakdown</h3>
            <p className="text-sm text-slate-500 mt-0.5">View exact feature deviations</p>
          </div>
          <ChevronRight className="w-6 h-6 text-slate-400 group-hover:text-primary-600 transition-colors" aria-hidden="true" />
        </button>

        <button
          onClick={() => navigate(`/athlete/${id}/history`)}
          className="card card-interactive flex items-center justify-between p-6 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 active:scale-[0.99]"
        >
          <div>
            <h3 className="font-semibold text-slate-900">Longitudinal Trend</h3>
            <p className="text-sm text-slate-500 mt-0.5">View recovery trajectory</p>
          </div>
          <History className="w-6 h-6 text-slate-400 group-hover:text-primary-600 transition-colors" aria-hidden="true" />
        </button>

        <button
          onClick={() => navigate(`/athlete/${id}/triage/${testId}/report`, { state: { result } })}
          className="card card-interactive flex items-center justify-between p-6 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 active:scale-[0.99]"
        >
          <div>
            <h3 className="font-semibold text-slate-900">Print / Export PDF</h3>
            <p className="text-sm text-slate-500 mt-0.5">Printable sideline report</p>
          </div>
          <Printer className="w-6 h-6 text-slate-400 group-hover:text-primary-600 transition-colors" aria-hidden="true" />
        </button>
      </div>

      <div className="pt-6 flex justify-center">
        <button
          onClick={() => navigate('/roster')}
          className="btn btn-ghost"
        >
          Return to Roster
        </button>
      </div>
    </div>
  );
}