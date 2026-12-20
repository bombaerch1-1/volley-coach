import { useMemo } from 'react';
import { Link } from 'wouter';
import { usePlans } from '../../stores/plans';
import { useContent } from '../../stores/content';
import { neglectedFoci, totalMinutes } from '../../planner/generator';
import { t } from '../../i18n';
import { Icon, type IconName } from '../../components/Icon';
import { activeSession } from '../training/session';
import { TutorialDialog, useTutorial } from './Tutorial';

const TILES: { to: string; title: string; text: string; icon: IconName }[] = [
  { to: '/planer/neu', title: 'Training planen', text: 'Eckdaten eingeben, Schwerpunkte setzen – Plan in einer Minute.', icon: 'wand' },
  { to: '/uebungen', title: 'Übungen', text: 'Bibliothek mit 3D-Animationen, Varianten und Coaching-Punkten.', icon: 'library' },
  { to: '/training', title: 'Training leiten', text: 'Ablauf, Timer mit Ansagen, Punkte, Teams und Musik.', icon: 'training' },
  { to: '/werkzeuge', title: 'Werkzeuge', text: 'Timer, Punktezähler, Teameinteilung, Taktiktafel.', icon: 'tools' },
  { to: '/taktik', title: 'Taktik lernen', text: 'Interaktive Szenarien zu 4-2, Annahme, Abwehr, Mixed.', icon: 'theory' },
  { to: '/regeln', title: 'Regelkunde', text: 'Situationskarten, Neuerungen 2025 und Mixed-Sonderregeln.', icon: 'rules' },
];

export default function HomePage() {
  const { plans, sessions } = usePlans();
  const { all, tactics, rules, byId } = useContent();
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = plans
    .filter((p) => !p.isTemplate && p.input.date >= today)
    .sort((a, b) => a.input.date.localeCompare(b.input.date))
    .slice(0, 3);
  const running = plans.find((p) => activeSession(p.id));
  const tour = useTutorial();
  const neglected = useMemo(() => neglectedFoci(sessions.slice(0, 4).map((s) => s.plan), byId), [sessions, byId]);

  return (
    <div className="page-inner stack">
      <header className="home-hero">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} width={64} height={64} alt="" />
        <div>
          <h1>Volley Coach</h1>
          <p className="muted">Training planen und leiten für Mixed-Teams – offline, auf Tablet, Handy und PC.</p>
        </div>
        {tour.done && (
          <button className="btn ghost home-tour-btn" onClick={tour.start}>
            <Icon name="info" /> Einführung
          </button>
        )}
      </header>

      {!tour.done && (
        <section className="card tutorial-teaser" aria-labelledby="tour-h">
          <Icon name="info" size={32} />
          <div className="tutorial-teaser-text">
            <h2 id="tour-h">Neu hier?</h2>
            <p className="muted">Die kurze Einführung zeigt in 7 Schritten die wichtigsten Funktionen – etwa eine Minute.</p>
          </div>
          <div className="row">
            <button className="btn primary" onClick={tour.start}>
              <Icon name="play" /> Einführung starten
            </button>
            <button className="btn ghost" onClick={tour.dismiss}>
              Nicht mehr anzeigen
            </button>
          </div>
        </section>
      )}
      {tour.open && <TutorialDialog onClose={tour.close} />}

      {running && (
        <Link href={`/training/${running.id}`} className="notice big-link">
          <Icon name="play" /> Laufendes Training fortsetzen: <strong>{running.title}</strong>
        </Link>
      )}

      {upcoming.length > 0 && (
        <section className="stack">
          <h2>Nächste Trainings</h2>
          <div className="grid cards">
            {upcoming.map((p) => (
              <article key={p.id} className="card plan-card">
                <h3>{p.title}</h3>
                <span className="muted small">
                  {new Date(p.input.date).toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit' })} · {totalMinutes(p.items)} min · {p.items.length} Abschnitte
                </span>
                <div className="row">
                  <Link href={`/training/${p.id}`} className="btn primary small">
                    <Icon name="play" /> Starten
                  </Link>
                  <Link href={`/planer/${p.id}`} className="btn small">
                    <Icon name="edit" /> Bearbeiten
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {neglected.length > 0 && (
        <p className="notice warn">
          <Icon name="info" /> Zuletzt wenig trainiert: {neglected.map((f) => t.focus[f]).join(', ')}.
        </p>
      )}

      <nav className="home-tiles" aria-label="Bereiche">
        {TILES.map((x) => (
          <Link key={x.to} href={x.to} className="card home-tile">
            <Icon name={x.icon} size={32} />
            <strong>{x.title}</strong>
            <span className="small muted">{x.text}</span>
          </Link>
        ))}
      </nav>

      <p className="muted small">
        {all.length} Übungen · {tactics.length} Taktik-Szenarien · {rules.length} Regelkarten · {sessions.length} durchgeführte Trainings
      </p>
    </div>
  );
}
