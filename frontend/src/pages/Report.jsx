import { useState, useEffect } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { api } from '../services/api';
import { normalizeTestResponse, sidelineRowToView } from '../services/transform';

// Print-optimized sideline report (browser save-as-PDF via the Print button
// on TriageResult). Same data flow and framing rules as the live result page.
export default function Report() {
  const { id, testId } = useParams();
  const location = useLocation();

  const [athlete, setAthlete] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [injuries, setInjuries] = useState([]);

  useEffect(() => {
    api.getAthlete(id).then(setAthlete).catch(console.error);
    api.getInjuries(id).then(setInjuries).catch(console.error);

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

  if (!athlete || !result) {
    if (error) {
      return (
        <div className="p-8 text-slate-500" role="alert">
          {error}
          <button onClick={() => window.print()} className="btn btn-primary mt-4 block">
            Print
          </button>
        </div>
      );
    }
    // Skeleton placeholder while the report loads
    return (
      <div className="max-w-3xl mx-auto space-y-6" role="status" aria-live="polite" aria-label="Loading report">
        <div className="p-8 rounded-2xl border border-slate-200 bg-white space-y-6">
          <div className="w-20 h-20 rounded-full skeleton mx-auto" />
          <div className="space-y-3 text-center">
            <div className="h-7 w-2/3 skeleton mx-auto" />
            <div className="h-4 w-1/2 skeleton mx-auto" />
          </div>
        </div>
        <div className="card p-6 space-y-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-4 skeleton" />
          ))}
        </div>
      </div>
    );
  }

  const isGreen = result.triage_status === 'green';
  const isYellow = result.triage_status === 'yellow';

  const title = isGreen ? 'Within Expected Range'
    : isYellow ? 'Possible Deviation — Retest'
    : 'Significant Deviation — Sit Out';

  const subtitle = isGreen
    ? 'Biomarkers are within normal baseline variance.'
    : isYellow
      ? 'Mild deviation detected. Consider secondary physical screening.'
      : 'Significant biomarker deviation detected. Immediate clinical evaluation required.';

  const banner = isGreen ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
    : isYellow ? 'border-amber-300 bg-amber-50 text-amber-900'
    : 'border-red-300 bg-red-50 text-red-900';

  const recordedAt = result.recorded_at
    ? new Date(result.recorded_at).toLocaleString()
    : '—';

  return (
    <div className="max-w-2xl mx-auto py-10 px-6 space-y-6">
      {/* Print actions (hidden in print) */}
      <div className="print:hidden flex justify-end">
        <button
          onClick={() => window.print()}
          className="btn btn-primary"
        >
          Print / Save as PDF
        </button>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between border-b-2 border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sideline Assessment Report</h1>
          <p className="text-slate-500 mt-1">{athlete.name} · {athlete.team || ''}</p>
        </div>
        <div className="text-right text-sm text-slate-500">
          <p>{recordedAt}</p>
          <p>Test #{result.id}</p>
        </div>
      </div>

      {/* Triage banner */}
      <div className={`p-6 rounded-2xl border-2 ${banner}`}>
        <h2 className="text-3xl font-bold">{title}</h2>
        <p className="mt-1 opacity-90">{subtitle}</p>
      </div>

      {/* Injury history — context only, never part of the z-score verdict */}
      {injuries.length > 0 && (
        <div className="card p-4 text-sm">
          <p className="font-medium text-slate-800 mb-1.5">
            Injury history on file ({injuries.length})
          </p>
          <ul className="space-y-1 text-slate-500">
            {injuries.map(injury => (
              <li key={injury.id}>
                {new Date(injury.injury_date).toLocaleDateString(undefined, {
                  year: 'numeric', month: 'short', day: 'numeric',
                })}
                {' · '}{injury.injury_type}
                {injury.cleared ? ' · cleared' : ' · not cleared'}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-slate-400">
            Context for staff decision-making only — this record does not influence the
            z-score verdict above.
          </p>
        </div>
      )}

      {/* Key metrics */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wider text-slate-400">Max Z-Score</p>
          <p className="text-2xl font-bold mt-1 text-slate-900 tabular-nums">{result.max_z_score.toFixed(2)}σ</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wider text-slate-400">Deviations</p>
          <p className="text-2xl font-bold mt-1 text-slate-900 tabular-nums">
            {result.deviations_count ?? 0}/{result.total_features ?? 0}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wider text-slate-400">Assessment</p>
          <p className="text-2xl font-bold mt-1 text-slate-900 capitalize">{result.triage_status}</p>
        </div>
      </div>

      {/* Feature table */}
      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-slate-400 uppercase tracking-wider text-xs">
              <th className="px-4 py-3">Biomarker</th>
              <th className="px-4 py-3">Value</th>
              <th className="px-4 py-3">Baseline (mean ± SD)</th>
              <th className="px-4 py-3">Z-Score</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {(result.breakdown ?? []).map(f => (
              <tr key={f.name} className="border-t border-slate-100">
                <td className="px-4 py-2.5 font-medium text-slate-800">{f.label}</td>
                <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700">
                  {f.sideline_value != null ? `${f.sideline_value.toFixed(3)}${f.unit ? ` ${f.unit}` : ''}` : '—'}
                </td>
                <td className="px-4 py-2.5 font-mono tabular-nums text-slate-500">
                  {f.baseline_mean != null
                    ? `${f.baseline_mean.toFixed(3)} ± ${f.baseline_sd.toFixed(3)}`
                    : '—'}
                </td>
                <td className={`px-4 py-2.5 font-mono tabular-nums ${Math.abs(f.z_score) > 2.5 ? 'text-red-600' : Math.abs(f.z_score) > 1.5 ? 'text-amber-600' : 'text-slate-700'}`}>
                  {f.z_score >= 0 ? '+' : ''}{f.z_score.toFixed(2)}σ
                </td>
                <td className="px-4 py-2.5 text-slate-600">{f.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Interpretation */}
      <div className="text-sm text-slate-500 space-y-2">
        <p>
          Z-scores represent the number of standard deviations the current test deviates from the
          athlete's baseline. Values above 1.5σ flag as yellow (caution); values above 2.5σ flag as
          red (immediate removal from play).
        </p>
        <p>
          Baseline: {athlete.name}'s pre-season voice + ocular capture (5 trials per modality).
        </p>
      </div>

      {/* Mandatory framing */}
      <div className="framing-strip">
        <strong>Screening flag only. Not a medical diagnosis.</strong> When in doubt, sit them out —
        refer to a licensed medical professional.
      </div>
    </div>
  );
}