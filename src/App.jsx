import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { CmsProvider } from './data/CmsContext';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { RouterProvider, useRouter } from './router';
import { loadRoute } from './routePreload';
import { Footer } from './components/Footer';
import { warmUpGame } from './gameWarmup';
import { Menu } from './components/Menu';
import { ResumeModal } from './components/ResumeModal';
import { HomePage } from './pages/HomePage';

// Route-level code splitting: админка и подстраницы не входят в стартовый бандл.
// Загрузчики живут в routePreload.js — тот же модуль использует router для
// префетча чанка сразу по клику.
const AdminPage = React.lazy(() => loadRoute('/admin').then((m) => ({ default: m.AdminPage })));
const AiPage = React.lazy(() => loadRoute('/ai').then((m) => ({ default: m.AiPage })));
const ArPage = React.lazy(() => loadRoute('/ar').then((m) => ({ default: m.ArPage })));
const DesignPage = React.lazy(() => loadRoute('/design').then((m) => ({ default: m.DesignPage })));

const SITE_TITLE = 'lednique – portfolio';

function AppShell() {
  const { path, navigate } = useRouter();
  const { lang } = useI18n();
  const [resumeOpen, setResumeOpen] = useState(false);

  const isResumeVisible = resumeOpen || path === '/resume';

  const handleOpenResume = useCallback(() => {
    setResumeOpen(true);
  }, []);

  const handleCloseResume = useCallback(() => {
    setResumeOpen(false);
    if (path === '/resume') {
      navigate('/');
    }
  }, [navigate, path]);

  useEffect(() => {
    // The HTML splash covers the very first frames, so the hero can be revealed
    // right away instead of waiting for it to be smooth.
    document.documentElement.classList.add('is-loaded');
    // Снимаем статичный сплэш из app.html (у него есть страховочный таймер,
    // но обычно он уходит сразу после первого кадра).
    window.__ledniqueBoot?.finish?.();
  }, []);

  // Download the /ar game in the background (after load + idle).
  useEffect(() => {
    warmUpGame();
  }, []);

  // Админка: спрятать меню и футер сайта.
  useEffect(() => {
    document.body.classList.toggle('is-admin', path === '/admin');
    return () => document.body.classList.remove('is-admin');
  }, [path]);

  useEffect(() => {
    document.title = SITE_TITLE;
  }, [path, lang]);

  // Скелетоны картинок.
  // Раньше MutationObserver следил за ВСЕМ body (childList + subtree) и на
  // каждый кадр анимации заново обходил document.querySelectorAll('img') —
  // это заметно нагружало главный поток на главной странице. Теперь сканируем
  // один раз при монтировании и при смене маршрута, плюс точечно — новые img
  // через делегированные события load/error на document.
  useEffect(() => {
    const ready = (img) => {
      if (!img.hasAttribute('data-skel')) return;
      img.removeAttribute('data-skel');
      img.dataset.skelDone = '1';
    };
    const scan = () => {
      document.querySelectorAll('img:not([data-skel-bound])').forEach((img) => {
        img.dataset.skelBound = '1';
        if (img.complete) {
          ready(img);
          return;
        }
        img.setAttribute('data-skel', '');
      });
    };
    const onLoad = (e) => {
      if (e.target instanceof HTMLImageElement) ready(e.target);
    };
    scan();
    document.addEventListener('load', onLoad, true);
    document.addEventListener('error', onLoad, true);
    const timer = window.setTimeout(scan, 600);
    return () => {
      document.removeEventListener('load', onLoad, true);
      document.removeEventListener('error', onLoad, true);
      window.clearTimeout(timer);
    };
  }, [path]);

  const renderPage = () => {
    switch (path) {
      case '/design':
        return <DesignPage />;
      case '/ai':
        return <AiPage />;
      case '/ar':
        return <ArPage />;
      case '/admin':
        return <AdminPage />;
      case '/resume':
      case '/':
      default:
        return <HomePage />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <Menu onOpenResume={handleOpenResume} />
      <div className="site">
        <main>
          <React.Suspense fallback={null}>{renderPage()}</React.Suspense>
        </main>
        <Footer />
      </div>
      <AnimatePresence>
        {isResumeVisible && <ResumeModal onClose={handleCloseResume} />}
      </AnimatePresence>
    </MotionConfig>
  );
}

export function App() {
  return (
    <I18nProvider>
      <CmsProvider>
        <RouterProvider>
          <AppShell />
        </RouterProvider>
      </CmsProvider>
    </I18nProvider>
  );
}

export default App;
