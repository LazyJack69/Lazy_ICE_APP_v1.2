import { useEffect, useState } from 'react';
import { EngineProvider } from './engine/EngineProvider';
import { AppView } from './views/App';
import { Desktop } from './views/Desktop';
import { Halo } from './views/Halo';
import { Lyrics } from './views/Lyrics';
import { Main } from './views/Main';
import { Player } from './views/Player';
import { Preview } from './views/Preview';
import { Settings } from './views/Settings';

type RouteKey = 'preview' | 'app' | 'main' | 'halo' | 'player' | 'lyrics' | 'settings' | 'desktop';

function resolveRoute(hash: string): RouteKey {
  const normalized = hash.replace(/^#\/?/, '').toLowerCase().trim();
  switch (normalized) {
    case 'app':
      return 'app';
    case 'main':
      return 'main';
    case 'halo':
      return 'halo';
    case 'player':
      return 'player';
    case 'lyrics':
      return 'lyrics';
    case 'settings':
      return 'settings';
    case 'desktop':
      return 'desktop';
    default:
      return 'preview';
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteKey>(() => resolveRoute(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      setRoute(resolveRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Toggle preview-mode / app-mode classes on <html> so transparent views stay 100% transparent
  useEffect(() => {
    const root = document.documentElement;
    if (route === 'preview') {
      root.classList.add('preview-mode');
    } else {
      root.classList.remove('preview-mode');
    }

    if (route === 'app') {
      root.classList.add('app-mode');
    } else {
      root.classList.remove('app-mode');
    }
  }, [route]);

  return (
    <EngineProvider>
      {route === 'app' && <AppView />}
      {route === 'main' && <Main />}
      {route === 'halo' && <Halo />}
      {route === 'player' && <Player />}
      {route === 'lyrics' && <Lyrics />}
      {route === 'settings' && <Settings />}
      {route === 'desktop' && <Desktop />}
      {route === 'preview' && <Preview />}
    </EngineProvider>
  );
}
