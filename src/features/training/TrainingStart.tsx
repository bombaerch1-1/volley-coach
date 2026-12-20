import { Link, useLocation } from 'wouter';
import { usePlans } from '../../stores/plans';
import { useContent } from '../../stores/content';
import { totalMinutes } from '../../planner/generator';
import { t } from '../../i18n';
import { Icon } from '../../components/Icon';
import { copyPlan } from '../planner/PlannerPage';
import { activeSession } from './session';

export default function TrainingStart() {
  const { plans, savePlan } = usePlans();
  const templates = useContent((s) => s.templates);
  const [, go] = useLocation();
  const today = new Date().toISOString().slice(0, 10);
  const own = plans.filter((p) => !p.isTemplate).sort((a, b) => Math.abs(+new Date(a.input.date) - +new Date(today)) - Math.abs(+new Date(b.input.date) - +new Date(today)));
  const running = own.filter((p) => activeSession(p.id));

  return (
    <div className="page-inner stack">
      <div className="page-head">
        <h1>Training leiten</h1>
      </div>
      {running.length > 0 && (
        <div className="notice" role="status">
          Laufendes Training: {running.map((p) => (
            <Link key={p.id} href={`/training/${p.id}`} className="btn small primary" style={{ marginLeft: 8 }}>
              <Icon name="play" /> {p.title} fortsetzen
            </Link>
          ))}
        </div>
      )}
      <section className="stack">
        <h2>Plan wählen</h2>
        {own.length === 0 && (
          <p className="muted">
            Noch kein Plan vorhanden. <Link href="/planer/neu">Jetzt einen Plan erstellen</Link> oder unten eine Vorlage direkt starten.
          </p>
        )}
        <div className="grid cards">
          {own.slice(0, 9).map((p) => (
            <Link key={p.id} href={`/training/${p.id}`} className="card plan-card big-link">
              <h3>
                {p.title} {p.input.date === today && <span className="chip green">heute</span>}
              </h3>
              <span className="muted small">
                {totalMinutes(p.items)} min · {p.items.length} Abschnitte · {t.level[p.input.level]}
              </span>
              <span className="btn primary">
                <Icon name="play" /> Starten
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section className="stack">
        <h2>Schnellstart mit Vorlage</h2>
        <div className="chips">
          {templates.map((tpl) => (
            <button key={tpl.id} className="chip" onClick={async () => {
              const p = await savePlan(copyPlan(tpl, { input: { ...tpl.input, date: today } }));
              go(`/training/${p.id}`);
            }}>
              {tpl.title} · {tpl.input.durationMin} min
            </button>
          ))}
        </div>
      </section>
      <section className="stack">
        <h2>Nur Werkzeuge</h2>
        <div className="row">
          <Link href="/werkzeuge/timer" className="btn">
            <Icon name="timer" /> Timer
          </Link>
          <Link href="/werkzeuge/zaehler" className="btn">
            <Icon name="score" /> Punktezähler
          </Link>
          <Link href="/werkzeuge/teams" className="btn">
            <Icon name="teams" /> Teams einteilen
          </Link>
          <Link href="/werkzeuge/tafel" className="btn">
            <Icon name="board" /> Taktiktafel
          </Link>
          <Link href="/werkzeuge/musik" className="btn">
            <Icon name="music" /> Musik
          </Link>
        </div>
      </section>
    </div>
  );
}
