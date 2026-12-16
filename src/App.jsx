import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { CmsProvider } from './data/CmsContext';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { RouterProvider, useRouter } from './router';
import { loadRoute } from './routePreload';
import { Footer } from './components/Footer';
import { warmUpGame } from './gameWarmup';
import { Menu } from './components/Menu';
import SiteLoader from './components/SiteLoader';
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

/**
 * Любая ошибка рендера раньше давала пустой экран. Теперь показываем текст
 * ошибки и кнопку обновления: понятно, что произошло, и видно, что делать.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error('[lednique] render error:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 32,
          textAlign: 'center',
          font: '16px/1.6 system-ui, sans-serif',
          color: '#fff',
          background: '#000',
        }}
      >
        <p style={{ margin: 0, maxWidth: 560 }}>
          Что-то пошло не так при отрисовке страницы. Обновите сайт — если ошибка повторится,
          пришлите текст ниже.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            font: 'inherit',
            padding: '10px 22px',
            borderRadius: 999,
            border: 0,
            background: '#cbff31',
            color: '#0a0a0a',
            cursor: 'pointer',
          }}
        >
          Обновить
        </button>
        <code style={{ fontSize: 12, opacity: 0.55, maxWidth: 560, wordBreak: 'break-word' }}>
          {String(this.state.error?.message || this.state.error)}
        </code>
      </div>
    );
  }
}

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
    // Hero показываем сразу после первого кадра — без ожидания window.load.
    document.documentElement.classList.add('is-loaded');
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

  useEffect(() => {
    // Прогрев ленивых чанков: разделы и кейсы открываются мгновенно.
    const t = setTimeout(() => {
      ['/design', '/ai', '/ar', '/resume'].forEach((p) => {
        try {
          loadRoute(p);
        } catch {
          /* прогрев не критичен */
        }
      });
      // Блок под первым экраном: карточки «Сегодня в меню» и кейсы в боксе.
      import('./pages/HomeBelowFold').catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <SiteLoader />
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
    <ErrorBoundary>
      <I18nProvider>
        <CmsProvider>
          <RouterProvider>
            <AppShell />
          </RouterProvider>
        </CmsProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}

export default App;
