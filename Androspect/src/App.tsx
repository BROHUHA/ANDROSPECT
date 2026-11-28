import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Titlebar from './components/layout/Titlebar';
import Sidebar from './components/layout/Sidebar';
import AppPreloader from './components/layout/AppPreloader';
import Dashboard from './pages/Dashboard';
import { useSocketStore } from './store';

// Lazy-loaded pages for code splitting
const Devices = lazy(() => import('./pages/Devices'));
const Spectate = lazy(() => import('./pages/Spectate'));
const Telemetry = lazy(() => import('./pages/Telemetry'));
const Files = lazy(() => import('./pages/Files'));
const PayloadBuilder = lazy(() => import('./pages/PayloadBuilder'));
const Settings = lazy(() => import('./pages/Settings'));
const Dependencies = lazy(() => import('./pages/Dependencies'));
const Guide = lazy(() => import('./pages/Guide'));

function PageLoader() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100%',
      gap: 12,
      color: 'var(--text-muted)',
      fontSize: 13,
    }}>
      <div className="spinner" />
      Loading...
    </div>
  );
}

export default function App() {
  const isListening = useSocketStore((s) => s.isListening);

  return (
    <BrowserRouter>
      <div className="app-layout">
        {/* Initial Brand Preloader */}
        <AppPreloader />

        {/* Background Mesh */}
        <div className="bg-mesh" />

        {/* Titlebar */}
        <Titlebar isListening={isListening} />

        {/* Body */}
        <div className="app-body">
          <Sidebar />
          <main className="main-content">
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/devices" element={<Devices />} />
                <Route path="/spectate" element={<Spectate />} />
                <Route path="/spectate/:id" element={<Spectate />} />
                <Route path="/telemetry" element={<Telemetry />} />
                <Route path="/files" element={<Files />} />
                <Route path="/payload" element={<PayloadBuilder />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/dependencies" element={<Dependencies />} />
                <Route path="/guide" element={<Guide />} />
              </Routes>
            </Suspense>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}
