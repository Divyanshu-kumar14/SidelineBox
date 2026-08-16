import { Routes, Route, Link } from 'react-router-dom';
import Landing from './pages/Landing';
import Science from './pages/Science';
import AthleteRoster from './pages/AthleteRoster';
import BaselineCapture from './pages/BaselineCapture';
import SidelineTest from './pages/SidelineTest';
import TriageResult from './pages/TriageResult';
import FeatureBreakdown from './pages/FeatureBreakdown';
import History from './pages/History';
import Report from './pages/Report';

function App() {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-50 font-sans flex flex-col">
      {/* Persistent Top Nav */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="text-xl font-bold tracking-tight">
            Sideline<span className="text-blue-500">Box</span>
          </Link>
          <nav className="flex gap-4 text-sm font-medium text-slate-400">
            <Link to="/science" className="hover:text-slate-50 transition-colors">
              Science
            </Link>
            <Link to="/roster" className="hover:text-slate-50 transition-colors">
              Roster
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 relative">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/science" element={<Science />} />
          <Route path="/roster" element={<AthleteRoster />} />
          <Route path="/athlete/:id/baseline" element={<BaselineCapture />} />
          <Route path="/athlete/:id/test" element={<SidelineTest />} />
          <Route path="/athlete/:id/triage/:testId" element={<TriageResult />} />
          <Route path="/athlete/:id/triage/:testId/breakdown" element={<FeatureBreakdown />} />
          <Route path="/athlete/:id/triage/:testId/report" element={<Report />} />
          <Route path="/athlete/:id/history" element={<History />} />
        </Routes>
      </main>
      
      <footer className="py-4 px-4 text-center border-t border-amber-500/20 bg-amber-500/10">
        <p className="text-sm text-amber-200/90 flex items-center justify-center gap-2">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
          <span>Screening flag only. Not a medical diagnosis. When in doubt, sit them out — refer to a licensed medical professional.</span>
        </p>
      </footer>
    </div>
  );
}

export default App;
