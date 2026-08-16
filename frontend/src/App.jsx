import { Routes, Route, NavLink } from 'react-router-dom';
import Landing from './pages/Landing';
import Science from './pages/Science';
import AthleteRoster from './pages/AthleteRoster';
import BaselineCapture from './pages/BaselineCapture';
import SidelineTest from './pages/SidelineTest';
import TriageResult from './pages/TriageResult';
import FeatureBreakdown from './pages/FeatureBreakdown';
import History from './pages/History';
import Report from './pages/Report';

function BrandMark({ className = 'w-7 h-7' }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="currentColor" className="text-primary-600" />
      <path
        d="M7 17h4l2.5-6 4 11 2.5-7H25"
        fill="none"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function App() {
  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${
      isActive
        ? 'bg-primary-50 text-primary-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 font-sans">
      {/* Persistent Top Nav */}
      <header className="border-b border-slate-200 bg-white/85 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <NavLink to="/" className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 rounded-lg">
            <BrandMark />
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Sideline<span className="text-primary-600">Box</span>
            </span>
          </NavLink>
          <nav className="flex gap-1 text-sm" aria-label="Primary">
            <NavLink to="/science" className={navLinkClass}>
              Science
            </NavLink>
            <NavLink to="/roster" className={navLinkClass}>
              Roster
            </NavLink>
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

      {/* Persistent, non-dismissible framing strip — screening, not diagnosis */}
      <footer className="border-t border-amber-200 bg-amber-50/90">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <p className="text-sm text-amber-900 flex items-center justify-center gap-2 text-center">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
            <span><strong>Screening flag only. Not a medical diagnosis.</strong> When in doubt, sit them out — refer to a licensed medical professional.</span>
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
