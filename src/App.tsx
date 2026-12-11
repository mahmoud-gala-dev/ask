import { useEffect, useState } from 'react';
import { AppPage } from './pages/AppPage';
import { ExtensionPrompt } from './pages/ExtensionPrompt';
import { useStore } from './store';

function currentRoute(): string {
  const base = import.meta.env.BASE_URL || '/';
  let path = window.location.pathname;
  if (path.startsWith(base)) path = path.slice(base.length);
  path = path.replace(/index\.html$/, '');
  const cleaned = path.replace(/^\/+|\/+$/g, '');
  return cleaned;
}

export default function App() {
  const { data } = useStore();
  const [route, setRoute] = useState<string>(() => currentRoute());

  useEffect(() => {
    const onPop = () => setRoute(currentRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = data.settings.theme;
    root.dir = data.settings.language === 'ar' ? 'rtl' : 'ltr';
    root.lang = data.settings.language;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', data.settings.theme === 'dark' ? '#0a0e14' : '#f4f1ea');
  }, [data.settings.theme, data.settings.language]);

  if (route === 'extension-prompt') return <ExtensionPrompt />;
  return <AppPage />;
}
