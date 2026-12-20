import { lazy, Suspense, useEffect } from 'react';
import { Router, Route, Switch, Link, useLocation } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { t } from './i18n';
import { Icon, type IconName } from './components/Icon';
import { applyTheme, useSettings } from './stores/settings';
import { useContent } from './stores/content';
import { usePlans } from './stores/plans';
import { useUpdate } from './lib/pwa';
import { Toaster } from './components/Toast';

const Home = lazy(() => import('./features/home/HomePage'));
const Library = lazy(() => import('./features/library/LibraryPage'));
const ExerciseDetail = lazy(() => import('./features/library/ExerciseDetail'));
const ExerciseEditor = lazy(() => import('./features/editor/ExerciseEditor'));
const Planner = lazy(() => import('./features/planner/PlannerPage'));
const PlanEditor = lazy(() => import('./features/planner/PlanEditor'));
const PrintView = lazy(() => import('./features/planner/PrintView'));
const Training = lazy(() => import('./features/training/TrainingMode'));
const TrainingStart = lazy(() => import('./features/training/TrainingStart'));
const Tools = lazy(() => import('./features/tools/ToolsPage'));
const Theory = lazy(() => import('./features/theory/TheoryPage'));
const Scenario = lazy(() => import('./features/theory/ScenarioPage'));
const Rules = lazy(() => import('./features/rules/RulesPage'));
const Settings = lazy(() => import('./features/settings/SettingsPage'));

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: t.nav.home, icon: 'home' },
  { to: '/uebungen', label: t.nav.library, icon: 'library' },
  { to: '/planer', label: t.nav.planner, icon: 'planner' },
  { to: '/training', label: t.nav.training, icon: 'training' },
  { to: '/werkzeuge', label: t.nav.tools, icon: 'tools' },
  { to: '/taktik', label: t.nav.theory, icon: 'theory' },
  { to: '/regeln', label: t.nav.rules, icon: 'rules' },
];

function Nav() {
  const [loc] = useLocation();
  const active = (to: string) => (to === '/' ? loc === '/' : loc.startsWith(to));
  return (
    <nav className="nav" aria-label="Hauptnavigation">
      <div className="nav-logo" aria-hidden>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} width={44} height={44} alt="" />
      </div>
      {NAV.map((n) => (
        <Link key={n.to} href={n.to} aria-current={active(n.to) ? 'page' : undefined}>
          <Icon name={n.icon} />
          {n.label}
        </Link>
      ))}
      <span className="spacer" />
      <Link href="/mehr" aria-current={active('/mehr') ? 'page' : undefined}>
        <Icon name="settings" />
        {t.nav.settings}
      </Link>
    </nav>
  );
}

function UpdateBanner() {
  const { needRefresh, update } = useUpdate();
  if (!needRefresh || !update) return null;
  return (
    <div className="toast" role="status">
      Neue Version verfügbar.{' '}
      <button className="btn small primary" onClick={() => update()}>
        Aktualisieren
      </button>
    </div>
  );
}

function Shell() {
  const [loc] = useLocation();
  const immersive = loc.startsWith('/training/') || loc.endsWith('/druck');
  if (immersive) {
    return (
      <Suspense fallback={<div className="empty">Lädt …</div>}>
        <Switch>
          <Route path="/training/:planId" component={Training} />
          <Route path="/planer/:id/druck" component={PrintView} />
        </Switch>
      </Suspense>
    );
  }
  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Zum Inhalt springen
      </a>
      <Nav />
      <main className="page" id="main" tabIndex={-1}>
        <Suspense fallback={<div className="empty">Lädt …</div>}>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/uebungen" component={Library} />
            <Route path="/uebungen/neu" component={ExerciseEditor} />
            <Route path="/uebungen/:id/bearbeiten" component={ExerciseEditor} />
            <Route path="/uebungen/:id" component={ExerciseDetail} />
            <Route path="/planer" component={Planner} />
            <Route path="/planer/:id" component={PlanEditor} />
            <Route path="/training" component={TrainingStart} />
            <Route path="/werkzeuge" component={Tools} />
            <Route path="/werkzeuge/:tool" component={Tools} />
            <Route path="/taktik" component={Theory} />
            <Route path="/taktik/:id" component={Scenario} />
            <Route path="/regeln" component={Rules} />
            <Route path="/regeln/:tab" component={Rules} />
            <Route path="/mehr" component={Settings} />
            <Route>
              <div className="empty">Seite nicht gefunden.</div>
            </Route>
          </Switch>
        </Suspense>
      </main>
    </div>
  );
}

export function App() {
  const theme = useSettings((s) => s.theme);
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const fn = () => applyTheme('system');
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, [theme]);
  useEffect(() => {
    void useContent.getState().load();
    void usePlans.getState().load();
  }, []);
  return (
    <Router hook={useHashLocation}>
      <Shell />
      <UpdateBanner />
      <Toaster />
    </Router>
  );
}
