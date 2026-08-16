import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, TrendingUp, Download, ShieldAlert, Plus, Trash2, X } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';
import { api } from '../services/api';
import { sidelineRowToView } from '../services/transform';

export default function History() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [athlete, setAthlete] = useState(null);
  const [history, setHistory] = useState([]);
  const [injuries, setInjuries] = useState([]);
  const [showInjuryForm, setShowInjuryForm] = useState(false);
  const [isSavingInjury, setIsSavingInjury] = useState(false);
  const [injuryForm, setInjuryForm] = useState({
    injury_date: new Date().toISOString().slice(0, 10),
    injury_type: 'concussion',
    cleared: false,
    notes: '',
  });

  useEffect(() => {
    api.getAthlete(id).then(setAthlete).catch(console.error);
    api.getHistory(id)
      .then(rows => setHistory(rows.map(sidelineRowToView)))
      .catch(console.error);
    fetchInjuries();
  }, [id]);

  const fetchInjuries = async () => {
    try {
      const rows = await api.getInjuries(id);
      setInjuries(rows);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddInjury = async (e) => {
    e.preventDefault();
    if (!injuryForm.injury_date) return;
    setIsSavingInjury(true);
    try {
      await api.addInjury(id, {
        ...injuryForm,
        injury_date: new Date(injuryForm.injury_date).toISOString(),
        notes: injuryForm.notes || null,
      });
      setShowInjuryForm(false);
      setInjuryForm({
        injury_date: new Date().toISOString().slice(0, 10),
        injury_type: 'concussion',
        cleared: false,
        notes: '',
      });
      await fetchInjuries();
    } catch (err) {
      console.error(err);
      alert('Failed to add injury record.');
    } finally {
      setIsSavingInjury(false);
    }
  };

  const handleDeleteInjury = async (injuryId) => {
    if (!window.confirm('Delete this injury record?')) return;
    try {
      await api.deleteInjury(id, injuryId);
      await fetchInjuries();
    } catch (err) {
      console.error(err);
      alert('Failed to delete injury record.');
    }
  };

  const handleExportCsv = async () => {
    try {
      await api.exportHistoryCsv(id);
    } catch (err) {
      console.error(err);
      alert('Export failed.');
    }
  };

  if (!athlete) {
    // Skeleton placeholders while history loads
    return (
      <div className="max-w-4xl mx-auto space-y-8" role="status" aria-live="polite" aria-label="Loading history">
        <div className="space-y-3">
          <div className="h-9 w-72 skeleton" />
          <div className="h-4 w-64 skeleton" />
        </div>
        <div className="h-[400px] skeleton rounded-xl" />
        <div className="grid md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 skeleton rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const chartData = history.map(h => ({
    date: new Date(h.recorded_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    audioZ: h.audio_z_score,
    ocularZ: h.ocular_z_score,
    maxZ: h.max_z_score
  })).reverse(); // chronological

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-up">
      <button
        onClick={() => navigate('/roster')}
        className="btn btn-ghost px-2!"
      >
        <ArrowLeft className="w-5 h-5" aria-hidden="true" /> Back to Roster
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2.5">
            <TrendingUp className="w-7 h-7 text-primary-600" aria-hidden="true" />
            Longitudinal Trend
          </h1>
          <p className="page-sub">Recovery and deviation tracking for {athlete.name}</p>
        </div>
        <button
          onClick={handleExportCsv}
          className="btn btn-secondary"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {chartData.length === 0 ? (
        <div className="card p-12 text-center text-slate-500" role="status">
          No sideline tests recorded yet.
        </div>
      ) : (
        <div
          className="card p-6"
          role="img"
          aria-label={`Line chart of audio and ocular Z-scores over time for ${athlete.name}. Caution threshold at 1.5 sigma, danger threshold at 2.5 sigma.`}
        >
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={12}
                  label={{ value: 'Z-Score Deviation', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: 8,
                    color: '#0f172a',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                    fontSize: 13,
                  }}
                  itemStyle={{ color: '#0f172a' }}
                  labelStyle={{ color: '#475569', fontWeight: 600 }}
                />

                {/* Threshold lines */}
                <ReferenceLine y={1.5} stroke="#d97706" strokeDasharray="3 3" label={{ position: 'top', value: 'Caution (1.5σ)', fill: '#d97706', fontSize: 12 }} />
                <ReferenceLine y={2.5} stroke="#dc2626" strokeDasharray="3 3" label={{ position: 'top', value: 'Danger (2.5σ)', fill: '#dc2626', fontSize: 12 }} />

                <Line type="monotone" dataKey="audioZ" name="Audio Z-Score" stroke="#005eb8" strokeWidth={2} dot={{ r: 4, fill: '#005eb8' }} />
                <Line type="monotone" dataKey="ocularZ" name="Ocular Z-Score" stroke="#0891b2" strokeWidth={2} dot={{ r: 4, fill: '#0891b2' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-4">
        <div className="card p-4">
          <p className="section-label mb-1">Total Tests</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{history.length}</p>
        </div>
        <div className="card p-4">
          <p className="section-label mb-1">Highest Deviation</p>
          <p className="text-2xl font-bold text-red-600 tabular-nums">
            {history.length > 0 ? Math.max(...history.map(h => h.max_z_score)).toFixed(2) : 0}σ
          </p>
        </div>
        <div className="card p-4">
          <p className="section-label mb-1">Latest Status</p>
          <p className={`text-2xl font-bold capitalize tabular-nums ${
            history[0]?.triage_status === 'green' ? 'text-emerald-600' :
            history[0]?.triage_status === 'yellow' ? 'text-amber-600' : 'text-red-600'
          }`}>
            {history.length > 0 ? history[0].triage_status : 'N/A'}
          </p>
        </div>
      </div>

      {/* Prior-injury history — context for staff, never part of the z-score math */}
      <section className="space-y-4" aria-labelledby="injuries-heading">
        <div className="flex items-center justify-between">
          <h2 id="injuries-heading" className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <ShieldAlert className="w-5 h-5 text-amber-500" aria-hidden="true" />
            Injury History
          </h2>
          <button
            onClick={() => setShowInjuryForm(v => !v)}
            className="btn btn-secondary py-1.5!"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Record
          </button>
        </div>

        <p className="text-xs text-slate-500">
          Context only — injury history does not change the z-score verdict. Use it to weigh
          re-injury risk (e.g., a second hit soon after a prior concussion).
        </p>

        {showInjuryForm && (
          <form
            onSubmit={handleAddInjury}
            className="card p-5 space-y-4"
            aria-label="Add injury record"
          >
            <div className="grid md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="injury-date" className="label">Date</label>
                <input
                  id="injury-date"
                  type="date"
                  required
                  value={injuryForm.injury_date}
                  onChange={e => setInjuryForm({ ...injuryForm, injury_date: e.target.value })}
                  className="input"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="injury-type" className="label">Type</label>
                <select
                  id="injury-type"
                  value={injuryForm.injury_type}
                  onChange={e => setInjuryForm({ ...injuryForm, injury_type: e.target.value })}
                  className="input"
                >
                  <option value="concussion">Concussion</option>
                  <option value="suspected concussion">Suspected concussion</option>
                  <option value="head/neck impact">Head/neck impact</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="space-y-1.5 flex items-end">
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={injuryForm.cleared}
                    onChange={e => setInjuryForm({ ...injuryForm, cleared: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300 bg-white focus:ring-2 focus:ring-primary-500/40"
                  />
                  Cleared to return
                </label>
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="injury-notes" className="label">Notes</label>
              <textarea
                id="injury-notes"
                rows={2}
                value={injuryForm.notes}
                onChange={e => setInjuryForm({ ...injuryForm, notes: e.target.value })}
                placeholder="e.g., Cleared after 9 days; no lingering symptoms."
                className="input"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowInjuryForm(false)}
                className="btn btn-secondary"
              >
                <X className="w-4 h-4" aria-hidden="true" /> Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingInjury}
                className="btn btn-primary"
              >
                {isSavingInjury ? 'Saving…' : 'Save Record'}
              </button>
            </div>
          </form>
        )}

        {injuries.length === 0 ? (
          <div className="card p-8 text-center text-slate-500 text-sm" role="status">
            No injury records on file.
          </div>
        ) : (
          <ul className="space-y-2">
            {injuries.map(injury => (
              <li
                key={injury.id}
                className="card flex flex-wrap items-center gap-3 p-4"
              >
                <div className="flex-1 min-w-[200px]">
                  <p className="font-medium text-slate-900">
                    {new Date(injury.injury_date).toLocaleDateString(undefined, {
                      year: 'numeric', month: 'short', day: 'numeric',
                    })}
                    <span className="text-slate-500 font-normal"> · {injury.injury_type}</span>
                  </p>
                  {injury.notes && <p className="text-sm text-slate-500 mt-0.5">{injury.notes}</p>}
                </div>
                {injury.cleared ? (
                  <span className="chip chip-good">Cleared</span>
                ) : (
                  <span className="chip chip-warn">Not cleared</span>
                )}
                <button
                  onClick={() => handleDeleteInjury(injury.id)}
                  aria-label={`Delete injury record from ${new Date(injury.injury_date).toLocaleDateString()}`}
                  className="btn btn-ghost p-1.5! text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}