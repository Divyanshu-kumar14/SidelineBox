import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, CheckCircle2, CircleDashed, User, X, RotateCcw } from 'lucide-react';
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
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Athlete Roster</h2>
          <p className="text-slate-400 mt-1">Select an athlete for baseline capture or testing.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleResetDemo}
            disabled={isResetting}
            className="inline-flex items-center gap-2 bg-slate-800/60 hover:bg-slate-700/60 disabled:opacity-50 text-slate-400 hover:text-slate-200 px-4 py-2 rounded-lg transition-colors border border-slate-700 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            {isResetting ? 'Resetting…' : 'Reset Demo Data'}
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg transition-colors border border-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Athlete
          </button>
        </div>
      </div>

      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" aria-hidden="true" />
        <input
          type="text"
          placeholder="Search athletes or teams..."
          aria-label="Search athletes or teams"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-10 pr-4 py-3 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all placeholder:text-slate-400 shadow-sm"
        />
      </div>

      {loading ? (
        // Skeleton grid — aria-busy tells assistive tech the list is loading
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4" role="status" aria-busy="true" aria-label="Loading athletes">
          {[1,2,3].map(i => (
            <div key={i} className="h-32 bg-slate-800/50 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAthletes.map(athlete => {
            const isComplete = athlete.baseline_status?.is_complete;
            return (
              <div 
                key={athlete.id} 
                className="group relative bg-slate-800/40 hover:bg-slate-800/60 focus-within:border-blue-500/50 border border-slate-700/50 rounded-2xl p-6 transition-all flex flex-col gap-4 overflow-hidden backdrop-blur-sm"
              >
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-slate-400" aria-hidden="true">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-medium text-lg">{athlete.name}</h3>
                      <p className="text-sm text-slate-400">{athlete.team} • {athlete.position}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-700/50 pt-4 mt-2">
                  <div className="flex items-center gap-2 text-sm">
                    {isComplete ? (
                      <span className="flex items-center gap-1.5 text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-md">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Baseline Complete
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-slate-400 bg-slate-800 px-2 py-1 rounded-md">
                        <CircleDashed className="w-4 h-4" aria-hidden="true" /> Baseline Incomplete
                      </span>
                    )}
                  </div>
                </div>

                {/* Hover Actions — also revealed on keyboard focus (group-focus-within) */}
                <div className="absolute inset-0 bg-slate-900/95 flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                  <Link 
                    to={`/athlete/${athlete.id}/baseline`}
                    className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                  >
                    Capture Baseline
                  </Link>
                  <Link 
                    to={`/athlete/${athlete.id}/test`}
                    tabIndex={isComplete ? 0 : -1}
                    aria-disabled={isComplete ? undefined : 'true'}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
                      isComplete 
                        ? 'bg-blue-600 hover:bg-blue-500 text-white' 
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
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
            <div className="col-span-full py-12 text-center text-slate-400" role="status">
              No athletes found.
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
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md overflow-hidden shadow-xl animate-in zoom-in-95">
            <div className="flex justify-between items-center p-6 border-b border-slate-800">
              <h3 className="text-xl font-bold">Add Athlete</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                aria-label="Close add athlete dialog"
                className="text-slate-400 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 rounded-lg"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            
            <form onSubmit={handleAddAthlete} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Name <span className="text-red-400">*</span></label>
                <input
                  required
                  type="text"
                  value={newAthlete.name}
                  onChange={e => setNewAthlete({...newAthlete, name: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  placeholder="e.g., Jane Doe"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Team</label>
                <input
                  type="text"
                  value={newAthlete.team}
                  onChange={e => setNewAthlete({...newAthlete, team: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  placeholder="e.g., Varsity Soccer"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">Position</label>
                <input
                  type="text"
                  value={newAthlete.position}
                  onChange={e => setNewAthlete({...newAthlete, position: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  placeholder="e.g., Forward"
                />
              </div>
              
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2.5 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newAthlete.name}
                  className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98]"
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
