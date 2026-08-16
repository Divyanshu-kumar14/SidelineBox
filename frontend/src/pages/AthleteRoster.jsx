import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, CheckCircle2, CircleDashed, User, X, RotateCcw, Users } from 'lucide-react';
import { api } from '../services/api';

export default function AthleteRoster() {
  const [athletes, setAthletes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newAthlete, setNewAthlete] = useState({ name: '', team: '', position: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    fetchAthletes();
  }, []);

  const fetchAthletes = async () => {
    try {
      const data = await api.getAthletes();
      setAthletes(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetDemo = async () => {
    if (!window.confirm('Reset demo data? This restores the seeded story and discards all changes.')) return;
    setIsResetting(true);
    try {
      await api.resetDemoData();
      window.location.reload();
    } catch (err) {
      console.error(err);
      alert('Reset failed. Is the backend running?');
      setIsResetting(false);
    }
  };

  const handleAddAthlete = async (e) => {
    e.preventDefault();
    if (!newAthlete.name) return;

    setIsSubmitting(true);
    try {
      await api.createAthlete(newAthlete);
      setIsModalOpen(false);
      setNewAthlete({ name: '', team: '', position: '' });
      await fetchAthletes(); // Refresh list
    } catch (err) {
      console.error(err);
      alert('Failed to add athlete');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredAthletes = athletes.filter(a =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    (a.team && a.team.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Athlete Roster</h1>
          <p className="page-sub">Select an athlete for baseline capture or testing.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleResetDemo}
            disabled={isResetting}
            className="btn btn-secondary"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            {isResetting ? 'Resetting…' : 'Reset Demo Data'}
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Athlete
          </button>
        </div>
      </div>

      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" aria-hidden="true" />
        <input
          type="text"
          placeholder="Search athletes or teams..."
          aria-label="Search athletes or teams"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input pl-10"
        />
      </div>

      {loading ? (
        // Skeleton grid — aria-busy tells assistive tech the list is loading
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4" role="status" aria-busy="true" aria-label="Loading athletes">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-44 skeleton rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAthletes.map(athlete => {
            const isComplete = athlete.baseline_status?.is_complete;
            return (
              <div
                key={athlete.id}
                className="card card-interactive group flex flex-col gap-4 p-6"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500" aria-hidden="true">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900 truncate">{athlete.name}</h3>
                    <p className="text-sm text-slate-500 truncate">{athlete.team} • {athlete.position}</p>
                  </div>
                </div>

                <div className="mt-auto">
                  {isComplete ? (
                    <span className="chip chip-good">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Baseline Complete
                    </span>
                  ) : (
                    <span className="chip chip-neutral">
                      <CircleDashed className="w-3.5 h-3.5" aria-hidden="true" /> Baseline Incomplete
                    </span>
                  )}
                </div>

                {/* Persistent actions — always visible, works on touch */}
                <div className="flex gap-2.5 pt-1">
                  <Link
                    to={`/athlete/${athlete.id}/baseline`}
                    className="btn btn-secondary flex-1"
                  >
                    Capture Baseline
                  </Link>
                  <Link
                    to={`/athlete/${athlete.id}/test`}
                    tabIndex={isComplete ? 0 : -1}
                    aria-disabled={isComplete ? undefined : 'true'}
                    className={`btn flex-1 ${
                      isComplete
                        ? 'btn-primary'
                        : 'btn-secondary opacity-50 cursor-not-allowed'
                    }`}
                    onClick={(e) => {
                      if (!isComplete) e.preventDefault();
                    }}
                  >
                    Run Test
                  </Link>
                </div>
              </div>
            );
          })}
          {filteredAthletes.length === 0 && (
            <div className="col-span-full card p-12 flex flex-col items-center gap-3 text-center" role="status">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center" aria-hidden="true">
                <Users className="w-6 h-6 text-slate-400" />
              </div>
              <div>
                <p className="font-medium text-slate-700">
                  {search ? 'No athletes match your search' : 'No athletes yet'}
                </p>
                <p className="text-sm text-slate-500 mt-0.5">
                  {search ? 'Try a different name or team.' : 'Add your first athlete to begin screening.'}
                </p>
              </div>
              {!search && (
                <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
                  <Plus className="w-4 h-4" aria-hidden="true" /> Add Athlete
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add Athlete Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Athlete"
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="card bg-white w-full max-w-md overflow-hidden shadow-xl shadow-slate-900/10 animate-scale-in rounded-2xl">
            <div className="flex justify-between items-center p-6 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Add Athlete</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Close add athlete dialog"
                className="btn btn-ghost p-2!"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAddAthlete} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="label" htmlFor="athlete-name">Name <span className="text-red-500">*</span></label>
                <input
                  id="athlete-name"
                  required
                  type="text"
                  value={newAthlete.name}
                  onChange={e => setNewAthlete({ ...newAthlete, name: e.target.value })}
                  className="input"
                  placeholder="e.g., Jane Doe"
                />
              </div>
              <div className="space-y-2">
                <label className="label" htmlFor="athlete-team">Team</label>
                <input
                  id="athlete-team"
                  type="text"
                  value={newAthlete.team}
                  onChange={e => setNewAthlete({ ...newAthlete, team: e.target.value })}
                  className="input"
                  placeholder="e.g., Varsity Soccer"
                />
              </div>
              <div className="space-y-2">
                <label className="label" htmlFor="athlete-position">Position</label>
                <input
                  id="athlete-position"
                  type="text"
                  value={newAthlete.position}
                  onChange={e => setNewAthlete({ ...newAthlete, position: e.target.value })}
                  className="input"
                  placeholder="e.g., Forward"
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newAthlete.name}
                  className="btn btn-primary flex-1"
                >
                  {isSubmitting ? 'Adding...' : 'Add Athlete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
