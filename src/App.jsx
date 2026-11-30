import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { CmsProvider } from './data/CmsContext';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { RouterProvider, useRouter } from './router';
import { Footer } from './components/Footer';
import { warmUpGame } from './gameWarmup';
import { Menu } from './components/Menu';
import { ResumeModal } from './components/ResumeModal';
import { HomePage } from './pages/HomePage';

// Route-level code splitting: the admin bundle (1599 LOC) and the subpages no
// longer ship with the landing page.
const AdminPage = React.lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const AiPage = React.lazy(() => import('./pages/AiPage').then((m) => ({ default: m.AiPage })));
const ArPage = React.lazy(() => import('./pages/ArPage').then((m) => ({ default: m.ArPage })));
const DesignPage = React.lazy(() =>
  import('./pages/DesignPage').then((m) => ({ default: m.DesignPage }))
);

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

  // Hand over from the HTML splash once the hero has its first painted frame.
  // Re-arm the splash on every route change (the hook tracks the path itself).

  // Previously the hero stayed at opacity:0 until window.load — i.e. until every
  // hero texture, video and wasm file had finished. Revealing it after the first
  // painted frame removes the hero from the critical-path wait entirely.
  useEffect(() => {
    // The HTML splash covers the very first frames, so the hero can be revealed
    // right away instead of waiting for it to be smooth.
    document.documentElement.classList.add('is-loaded');
  }, []);

  // Download the /ar game in the background (after load + idle), but never while
  // the visitor is already on /ar — there the iframe is the fastest path.
  useEffect(() => {
    // Прогрев нужен и на /ar: там игра стартует по кнопке, файлы качаются
    // в фоне с низким приоритетом после загрузки сайта.
    warmUpGame();
  }, [path]);

  // Админка: спрятать меню и футер сайта.
  useEffect(() => {
    document.body.classList.toggle('is-admin', path === '/admin');
    return () => document.body.classList.remove('is-admin');
  }, [path]);

  // Переход на другую страницу открывает её сверху, а не с позиции футера.
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, [path]);

  // Скелетоны: каждая картинка до загрузки размечается рамкой-анимацией.
  useEffect(() => {
    const ready = (img) => {
      img.removeAttribute('data-skel');
      img.dataset.skelDone = '1';
    };
    const scan = () => {
      document.querySelectorAll('img').forEach((img) => {
        if (img.dataset.skelBound) return;
        img.dataset.skelBound = '1';
        if (img.complete) {
          ready(img);
          return;
        }
        img.setAttribute('data-skel', '');
        img.addEventListener('load', () => ready(img), { once: true });
        img.addEventListener('error', () => ready(img), { once: true });
      });
    };
    scan();
    const mo = new MutationObserver(() => scan());
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    document.title = SITE_TITLE;
  }, [path, lang]);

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
