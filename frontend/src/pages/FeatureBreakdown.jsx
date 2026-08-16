import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Volume2, Eye, Info } from 'lucide-react';
import { api } from '../services/api';
import { normalizeTestResponse, sidelineRowToView } from '../services/transform';

export default function FeatureBreakdown() {
  const { id, testId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [athlete, setAthlete] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.getAthlete(id).then(setAthlete).catch(console.error);

    // Prefer the view object passed from TriageResult.
    const fromState = location.state?.result;
    if (fromState) {
      setResult(fromState.breakdown ? fromState : normalizeTestResponse(fromState));
      return;
    }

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
  // matching test, `result` stays null, so the error branch must be checked
  // BEFORE the `!athlete || !result` loading gate.
  if (error) return <div className="p-8 text-slate-500" role="alert">{error}</div>;

  if (!athlete || !result) {
    // Skeleton placeholders while the breakdown loads
    return (
      <div className="max-w-3xl mx-auto space-y-8" role="status" aria-live="polite" aria-label="Loading biomarker breakdown">
        <div className="space-y-3">
          <div className="h-9 w-64 skeleton" />
          <div className="h-4 w-80 skeleton" />
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {[1, 2].map(i => (
            <div key={i} className="card p-6 space-y-4">
              <div className="h-6 w-40 skeleton" />
              {[1, 2, 3].map(j => (
                <div key={j} className="space-y-2">
                  <div className="h-4 w-32 skeleton" />
                  <div className="h-2 w-full skeleton rounded-full" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const breakdown = result.breakdown ?? [];
  const audio = breakdown.filter(b => b.modality === 'audio');
  const ocular = breakdown.filter(b => b.modality === 'ocular');

  const renderZScoreBar = (f, index) => {
    const z = f.z_score;
    const absZ = Math.abs(z);
    const color = absZ > 2.5 ? 'bg-red-500' : absZ > 1.5 ? 'bg-amber-500' : 'bg-emerald-500';
    const textColor = absZ > 2.5 ? 'text-red-600' : absZ > 1.5 ? 'text-amber-600' : 'text-slate-500';
    const fillPercent = Math.min((absZ / 4.0) * 100, 100);
    const value = f.sideline_value != null
      ? `${f.sideline_value.toFixed(3)}${f.unit ? ` ${f.unit}` : ''}`
      : '—';
    const baseline = f.baseline_mean != null
      ? `baseline ${f.baseline_mean.toFixed(3)}${f.unit ? ` ${f.unit}` : ''} ± ${f.baseline_sd.toFixed(3)}`
      : null;

    return (
      <div key={f.name} className="space-y-2 animate-fade-up" style={{ animationDelay: `${index * 70}ms` }}>
        <div className="flex justify-between items-baseline gap-3 text-sm">
          <span className="text-slate-700 font-medium">{f.label}</span>
          <span className={`font-mono tabular-nums ${textColor}`}>
            {z >= 0 ? '+' : ''}{z.toFixed(2)}σ
            <span className="ml-2 text-xs font-sans text-slate-400">{f.status}</span>
          </span>
        </div>
        <div
          className="h-2 w-full bg-slate-100 rounded-full overflow-hidden relative"
          role="img"
          aria-label={`${f.label}: ${z >= 0 ? '+' : ''}${z.toFixed(2)} sigma (${f.status})`}
        >
          <div className="absolute left-[37.5%] h-full w-px bg-amber-500/70 z-10" aria-hidden="true" />
          <div className="absolute left-[62.5%] h-full w-px bg-red-500/70 z-10" aria-hidden="true" />
          <div className={`h-full ${color} transition-all duration-700`} style={{ width: `${fillPercent}%` }} />
        </div>
        <p className="text-xs text-slate-500 tabular-nums">
          {value}{baseline ? ` · ${baseline}` : ''}
        </p>
      </div>
    );
  };

  const renderGroup = (title, icon, iconTint, features, emptyText) => (
    <div className="card p-6 space-y-6">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
        <div className={`p-2 rounded-lg ${iconTint}`}>
          {icon}
        </div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      </div>
      {features.length > 0 ? (
        <div className="space-y-6">{features.map((f, i) => renderZScoreBar(f, i))}</div>
      ) : (
        <p className="text-sm text-slate-500">{emptyText}</p>
      )}
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-fade-up">
      <button
        onClick={() => navigate(-1)}
        className="btn btn-ghost px-2!"
      >
        <ArrowLeft className="w-5 h-5" aria-hidden="true" /> Back to Result
      </button>

      <div>
        <h1 className="page-title">Biomarker Breakdown</h1>
        <p className="page-sub">Detailed feature deviation analysis for {athlete.name}</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {renderGroup(
          'Acoustic Motor',
          <Volume2 className="w-5 h-5 text-primary-600" />,
          'bg-primary-50',
          audio,
          'No audio features recorded for this test.'
        )}

        {renderGroup(
          'Oculomotor',
          <Eye className="w-5 h-5 text-cyan-600" />,
          'bg-cyan-50',
          ocular,
          'No ocular features recorded for this test.'
        )}
      </div>

      <div className="bg-slate-100 border border-slate-200 p-6 rounded-xl space-y-4">
        {breakdown.filter(b => b.note).map(f => (
          <div key={f.name} className="flex gap-3">
            <Info className="w-5 h-5 text-slate-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-slate-600 leading-relaxed">
              <strong className="text-slate-800">{f.label}:</strong> {f.note}
            </p>
          </div>
        ))}
        <div className="flex gap-3 border-t border-slate-200 pt-4">
          <Info className="w-5 h-5 text-slate-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm text-slate-600 leading-relaxed">
            Z-scores represent the number of standard deviations the current test deviates from
            the athlete's baseline. Values above 1.5σ flag as yellow (caution); values above
            2.5σ flag as red (immediate removal from play). Screening support only — not a
            diagnosis.
          </p>
        </div>
      </div>
    </div>
  );
}