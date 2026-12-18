import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Card, Screen, Skeleton } from './components';
import { HomeStub } from './pages/HomeStub';
import { NotFound } from './pages/NotFound';
import { useTheme } from './theme/useTheme';

const KitPage = lazy(() => import('./pages/KitPage'));

function readPath(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname || '/';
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

  if (path === '/__kit') {
    return (
      <Suspense
        fallback={
          <Screen theme={theme} onToggleTheme={toggleTheme}>
            <Card className="space-y-4">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-14 w-full" />
            </Card>
          </Screen>
        }
      >
        <KitPage theme={theme} onToggleTheme={toggleTheme} />
      </Suspense>
    );
  }

  if (path === '/') {
    return <HomeStub theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  }

  return <NotFound theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
}

export default App;
