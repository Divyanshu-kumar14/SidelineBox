import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, TrendingUp } from 'lucide-react';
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
  
  useEffect(() => {
    api.getAthlete(id).then(setAthlete).catch(console.error);
    api.getHistory(id)
      .then(rows => setHistory(rows.map(sidelineRowToView)))
      .catch(console.error);
  }, [id]);

  if (!athlete) {
    // Skeleton placeholders while history loads
    return (
      <div className="max-w-4xl mx-auto space-y-8" role="status" aria-live="polite" aria-label="Loading history">
        <div className="space-y-3">
          <div className="h-9 w-72 bg-slate-700/60 animate-pulse rounded-lg" />
          <div className="h-4 w-64 bg-slate-700/40 animate-pulse rounded-lg" />
        </div>
        <div className="h-[400px] bg-slate-800/50 border border-slate-700 rounded-2xl animate-pulse" />
        <div className="grid md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-slate-800/50 border border-slate-700 rounded-xl animate-pulse" />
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
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-left-4">
      <button 
        onClick={() => navigate('/roster')}
        className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 rounded-lg px-2 py-1"
      >
        <ArrowLeft className="w-5 h-5" aria-hidden="true" /> Back to Roster
      </button>

      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <TrendingUp className="w-8 h-8 text-blue-500" aria-hidden="true" />
          Longitudinal Trend
        </h1>
        <p className="text-slate-400">Recovery and deviation tracking for {athlete.name}</p>
      </div>

      {chartData.length === 0 ? (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-12 text-center text-slate-400" role="status">
          No sideline tests recorded yet.
        </div>
      ) : (
        <div 
          className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6"
          role="img"
          aria-label={`Line chart of audio and ocular Z-scores over time for ${athlete.name}. Caution threshold at 1.5 sigma, danger threshold at 2.5 sigma.`}
        >
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="date" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" label={{ value: 'Z-Score Deviation', angle: -90, position: 'insideLeft', fill: '#94a3b8' }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#f8fafc' }}
                  itemStyle={{ color: '#f8fafc' }}
                />
                
                {/* Threshold lines */}
                <ReferenceLine y={1.5} stroke="#eab308" strokeDasharray="3 3" label={{ position: 'top', value: 'Caution (1.5σ)', fill: '#eab308' }} />
                <ReferenceLine y={2.5} stroke="#ef4444" strokeDasharray="3 3" label={{ position: 'top', value: 'Danger (2.5σ)', fill: '#ef4444' }} />
                
                <Line type="monotone" dataKey="audioZ" name="Audio Z-Score" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="ocularZ" name="Ocular Z-Score" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-700 p-4 rounded-xl">
          <p className="text-slate-400 text-sm font-medium mb-1">Total Tests</p>
          <p className="text-2xl font-bold">{history.length}</p>
        </div>
        <div className="bg-slate-900 border border-slate-700 p-4 rounded-xl">
          <p className="text-slate-400 text-sm font-medium mb-1">Highest Deviation</p>
          <p className="text-2xl font-bold text-red-400">
            {history.length > 0 ? Math.max(...history.map(h => h.max_z_score)).toFixed(2) : 0}σ
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-700 p-4 rounded-xl">
          <p className="text-slate-400 text-sm font-medium mb-1">Latest Status</p>
          <p className={`text-2xl font-bold capitalize ${
            history[0]?.triage_status === 'green' ? 'text-emerald-400' :
            history[0]?.triage_status === 'yellow' ? 'text-yellow-400' : 'text-red-400'
          }`}>
            {history.length > 0 ? history[0].triage_status : 'N/A'}
          </p>
        </div>
      </div>
    </div>
  );
}
