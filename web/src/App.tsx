import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useTheme } from './theme/useTheme';

const HomeStub = lazy(() => import('./pages/HomeStub'));
const KitPage = lazy(() => import('./pages/KitPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

function readPath(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname || '/';
}

function RouteFallback() {
  return (
    <div
      className="flex min-h-[100svh] flex-col gap-4 bg-bg p-4"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="baari-skeleton h-12 w-full rounded-[var(--radius-md)]" />
      <div className="baari-skeleton h-40 w-full rounded-[var(--radius-lg)]" />
      <div className="baari-skeleton mt-auto h-14 w-full rounded-[var(--radius-md)]" />
    </div>
  );
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [path, setPath] = useState<string>(readPath);

  useEffect(() => {
    const onPopState = () => setPath(readPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: string) => {
    if (window.location.pathname !== next) {
      window.history.pushState(null, '', next);
      setPath(next);
      window.scrollTo({ top: 0 });
    }
  }, []);

  let view;
  if (path === '/__kit') {
    view = <KitPage theme={theme} onToggleTheme={toggleTheme} />;
  } else if (path === '/') {
    view = <HomeStub theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  } else {
    view = <NotFound theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  }

  return <Suspense fallback={<RouteFallback />}>{view}</Suspense>;
}

export default App;
