import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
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
  if (error) return <div className="p-8 text-slate-400" role="alert">{error}</div>;

  if (!athlete || !result) {
    // Skeleton placeholders (ARIA: role="status" + aria-live announce "loading" once)
    return (
      <div className="max-w-3xl mx-auto space-y-6" role="status" aria-live="polite" aria-label="Loading test result">
        <div className="p-8 rounded-3xl border border-slate-700/50 bg-slate-800/40 space-y-6">
          <div className="w-24 h-24 rounded-full bg-slate-700/60 animate-pulse mx-auto" />
          <div className="space-y-3 text-center">
            <div className="h-8 w-2/3 bg-slate-700/60 animate-pulse rounded-lg mx-auto" />
            <div className="h-4 w-1/2 bg-slate-700/40 animate-pulse rounded-lg mx-auto" />
          </div>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
          <div className="h-4 w-24 bg-slate-700/40 animate-pulse rounded mb-3" />
          <div className="h-6 w-48 bg-slate-700/60 animate-pulse rounded" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-slate-800/50 rounded-2xl animate-pulse" />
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

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
      {/* Hero Banner — aria-live region so screen readers announce the verdict */}
      <div
        role="status"
        aria-live="polite"
        aria-label={`Triage verdict: ${title}`}
        className={`p-8 rounded-3xl border text-center space-y-6 ${
          isGreen ? 'bg-emerald-950/30 border-emerald-500/30' :
          isYellow ? 'bg-yellow-950/30 border-yellow-500/30' :
          'bg-red-950/30 border-red-500/30'
        }`}
      >
        <div className="flex justify-center" aria-hidden="true">
          {isGreen && <CheckCircle className="w-24 h-24 text-emerald-500" />}
          {isYellow && <Activity className="w-24 h-24 text-yellow-500" />}
          {isRed && <ShieldAlert className="w-24 h-24 text-red-500 animate-pulse" />}
        </div>
        
        <div>
          <h1 className="text-4xl font-bold text-white tracking-tight">{title}</h1>
          <p className="text-slate-400 mt-2 text-lg">{subtitle}</p>
          {hasBreakdown && (
            <p className="inline-block mt-3 px-4 py-1.5 rounded-full bg-slate-900/60 border border-slate-700 text-slate-300 text-sm font-medium">
              {deviationLabel}
            </p>
          )}
        </div>
      </div>
      
      {/* Athlete Context */}
      <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6 flex justify-between items-center">
        <div>
          <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Athlete</p>
          <p className="text-xl font-bold">{athlete.name}</p>
        </div>
        <div className="text-right">
          <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Max Z-Score</p>
          <p className={`text-xl font-bold ${
             isGreen ? 'text-emerald-400' :
             isYellow ? 'text-yellow-400' :
             'text-red-400'
          }`}>
            {result.max_z_score.toFixed(2)}σ
          </p>
        </div>
      </div>

      {/* Mandatory framing — never a bare verdict */}
      <div className="flex gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200/90 text-sm">
        <Info className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Screening flag only. Not a medical diagnosis.</strong> When in doubt, sit them
          out — refer to a licensed medical professional.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button 
          onClick={() => navigate(`/athlete/${id}/triage/${testId}/breakdown`, { state: { result } })}
          className="bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-between p-6 rounded-2xl transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.99]"
        >
          <div className="text-left">
            <h3 className="font-bold text-lg">Biomarker Breakdown</h3>
            <p className="text-slate-400 text-sm">View exact feature deviations</p>
          </div>
          <ChevronRight className="w-6 h-6 text-slate-500 group-hover:text-white transition-colors" />
        </button>
        
        <button 
          onClick={() => navigate(`/athlete/${id}/history`)}
          className="bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-between p-6 rounded-2xl transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.99]"
        >
          <div className="text-left">
            <h3 className="font-bold text-lg">Longitudinal Trend</h3>
            <p className="text-slate-400 text-sm">View recovery trajectory</p>
          </div>
          <History className="w-6 h-6 text-slate-500 group-hover:text-white transition-colors" />
        </button>

        <button 
          onClick={() => navigate(`/athlete/${id}/triage/${testId}/report`, { state: { result } })}
          className="bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-between p-6 rounded-2xl transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.99]"
        >
          <div className="text-left">
            <h3 className="font-bold text-lg">Print / Export PDF</h3>
            <p className="text-slate-400 text-sm">Printable sideline report</p>
          </div>
          <Printer className="w-6 h-6 text-slate-500 group-hover:text-white transition-colors" />
        </button>
      </div>

      <div className="pt-8 flex justify-center">
        <button 
          onClick={() => navigate('/roster')}
          className="text-slate-400 hover:text-white font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 rounded-lg px-3 py-2 transition-all"
        >
          Return to Roster
        </button>
      </div>
    </div>
  );
}
