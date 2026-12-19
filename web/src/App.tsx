import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { isMockMode } from './api/client';
import { useTheme } from './theme/useTheme';

const HomePage = lazy(() => import('./pages/HomePage'));
const NewQueuePage = lazy(() => import('./pages/NewQueuePage'));
const JoinPage = lazy(() => import('./pages/JoinPage'));
const TokenPage = lazy(() => import('./pages/TokenPage'));
const OperatorPage = lazy(() => import('./pages/OperatorPage'));
const PosterPage = lazy(() => import('./pages/PosterPage'));
const BoardPage = lazy(() => import('./pages/BoardPage'));
const KitPage = lazy(() => import('./pages/KitPage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const ScenarioPanel = lazy(() => import('./components/ScenarioPanel'));

interface LocationState {
  pathname: string;
  search: string;
}

function readLocation(): LocationState {
  if (typeof window === 'undefined') return { pathname: '/', search: '' };
  return { pathname: window.location.pathname || '/', search: window.location.search || '' };
}

function RouteFallback() {
  return (
    <div
      className="flex min-h-[100svh] flex-col gap-4 bg-bg p-4"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="baari-skeleton h-12 w-full rounded-[var(--radius-md)]" />
      <div className="baari-skeleton h-48 w-full rounded-[var(--radius-lg)]" />
      <div className="baari-skeleton mt-auto h-14 w-full rounded-[var(--radius-md)]" />
    </div>
  );
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [loc, setLoc] = useState<LocationState>(readLocation);
  const [refreshSignal, setRefreshSignal] = useState(0);

  useEffect(() => {
    const onPopState = () => setLoc(readLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: string) => {
    const url = new URL(next, window.location.origin);
    const full = `${url.pathname}${url.search}`;
    const current = `${window.location.pathname}${window.location.search}`;
    if (full !== current) {
      window.history.pushState(null, '', full);
      setLoc({ pathname: url.pathname, search: url.search });
      window.scrollTo({ top: 0 });
    }
  }, []);

  const params = new URLSearchParams(loc.search);
  const showScenario = isMockMode() && params.get('demo') === '1';
  const path = loc.pathname;

  let view;
  let activeQueueId = 'DEMO26';
  let activeTokenId = 'demoTok047';

  const joinMatch = /^\/q\/([^/]+)\/join\/?$/.exec(path);
  const opMatch = /^\/q\/([^/]+)\/operator\/?$/.exec(path);
  const posterMatch = /^\/q\/([^/]+)\/poster\/?$/.exec(path);
  const boardMatch = /^\/q\/([^/]+)\/board\/?$/.exec(path);
  const tokenMatch = /^\/t\/([^/]+)\/?$/.exec(path);

  if (path === '/') {
    view = <HomePage theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  } else if (path === '/new') {
    view = <NewQueuePage theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  } else if (joinMatch && joinMatch[1]) {
    activeQueueId = decodeURIComponent(joinMatch[1]);
    view = (
      <JoinPage
        queueId={activeQueueId}
        joinKey={params.get('k') ?? ''}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />
    );
  } else if (tokenMatch && tokenMatch[1]) {
    activeTokenId = decodeURIComponent(tokenMatch[1]);
    view = (
      <TokenPage
        tokenId={activeTokenId}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        refreshSignal={refreshSignal}
      />
    );
  } else if (opMatch && opMatch[1]) {
    activeQueueId = decodeURIComponent(opMatch[1]);
    view = (
      <OperatorPage
        queueId={activeQueueId}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />
    );
  } else if (posterMatch && posterMatch[1]) {
    activeQueueId = decodeURIComponent(posterMatch[1]);
    view = (
      <PosterPage
        queueId={activeQueueId}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />
    );
  } else if (boardMatch && boardMatch[1]) {
    activeQueueId = decodeURIComponent(boardMatch[1]);
    view = <BoardPage queueId={activeQueueId} />;
  } else if (path === '/__kit') {
    view = <KitPage theme={theme} onToggleTheme={toggleTheme} />;
  } else {
    view = <NotFound theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  }

  return (
    <>
      <Suspense fallback={<RouteFallback />}>{view}</Suspense>
      {showScenario ? (
        <Suspense fallback={null}>
          <ScenarioPanel
            queueId={activeQueueId}
            tokenId={activeTokenId}
            onTrigger={() => setRefreshSignal((s) => s + 1)}
          />
        </Suspense>
      ) : null}
    </>
  );
}

export default App;
