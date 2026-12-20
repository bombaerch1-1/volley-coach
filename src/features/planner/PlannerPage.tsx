import { useMemo } from 'react';
import { Link, useLocation } from 'wouter';
import { usePlans } from '../../stores/plans';
import { useContent } from '../../stores/content';
import { useSettings } from '../../stores/settings';
import { neglectedFoci, totalMinutes } from '../../planner/generator';
import { t } from '../../i18n';
import { Icon } from '../../components/Icon';
import { uid } from '../../lib/id';
import type { TrainingPlan } from '../../domain/schema';
import { toast } from '../../components/Toast';

const fmtDate = (d: string) => {
  const x = new Date(d);
  return isNaN(x.getTime()) ? d : x.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
};

export function copyPlan(p: TrainingPlan, patch: Partial<TrainingPlan> = {}): TrainingPlan {
  return {
    ...structuredClone(p),
    id: uid('plan'),
    isTemplate: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    items: p.items.map((i) => ({ ...i, uid: uid('i') })),
    ...patch,
  };
}

export default function PlannerPage() {
  const { plans, sessions, savePlan, deletePlan, deleteSession } = usePlans();
  const { templates, byId } = useContent();
  const level = useSettings((s) => s.defaultLevel);
  const [, go] = useLocation();
  const own = plans.filter((p) => !p.isTemplate);
  const ownTemplates = plans.filter((p) => p.isTemplate);
  const neglected = useMemo(() => neglectedFoci(sessions.slice(0, 4).map((s) => s.plan), byId), [sessions, byId]);

  const fromTemplate = async (tpl: TrainingPlan) => {
    const today = new Date().toISOString().slice(0, 10);
    const p = await savePlan(copyPlan(tpl, { title: `${tpl.title} (${fmtDate(today)})`, input: { ...tpl.input, date: today } }));
    go(`/planer/${p.id}`);
  };

  return (
    <div className="page-inner stack">
      <div className="page-head">
        <h1>Trainingsplaner</h1>
        <Link href="/planer/neu" className="btn primary">
          <Icon name="wand" /> Neues Training planen
        </Link>
      </div>

      {neglected.length > 0 && (
        <div className="notice warn" role="status">
          <Icon name="info" /> In den letzten {Math.min(4, sessions.length)} Einheiten kamen zu kurz: <strong>{neglected.map((f) => t.focus[f]).join(', ')}</strong>. Der Generator berücksichtigt das bei neuen Plänen automatisch.
        </div>
      )}

      <section className="stack">
        <h2>Meine Pläne</h2>
        {own.length === 0 && <p className="muted">Noch keine Pläne. Starte mit „Neues Training planen“ oder einer Vorlage unten.</p>}
        <div className="grid cards">
          {own.map((p) => (
            <article key={p.id} className="card plan-card">
              <Link href={`/planer/${p.id}`} className="plan-card-link">
                <h3>{p.title}</h3>
                <p className="muted small">
                  {fmtDate(p.input.date)} · {totalMinutes(p.items)} min · {p.items.length} Abschnitte · {t.level[p.input.level]}
                </p>
              </Link>
              <div className="row">
                <Link href={`/training/${p.id}`} className="btn primary small">
                  <Icon name="play" /> Starten
                </Link>
                <button className="btn small" onClick={async () => {
                  const c = await savePlan(copyPlan(p, { title: `${p.title} (Kopie)` }));
                  go(`/planer/${c.id}`);
                }}>
                  <Icon name="copy" /> Duplizieren
                </button>
                <button className="btn small ghost" aria-label={`${p.title} löschen`} onClick={async () => {
                  if (!confirm(`„${p.title}“ löschen?`)) return;
                  await deletePlan(p.id);
                  toast('Plan gelöscht');
                }}>
                  <Icon name="trash" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="stack">
        <h2>Vorlagen</h2>
        <p className="muted small">Vorlage wählen → wird als neuer Plan mit heutigem Datum angelegt und lässt sich anpassen.</p>
        <div className="grid cards">
          {[...ownTemplates, ...templates].map((p) => (
            <article key={p.id} className="card plan-card">
              <h3>
                {p.title} {ownTemplates.includes(p) && <span className="chip green">eigene</span>}
              </h3>
              {p.description && <p className="small clamp-2">{p.description}</p>}
              <p className="muted small">
                {p.input.durationMin} min · {t.level[p.input.level]} · {p.input.women + p.input.men} Pers. · {p.input.courts} Feld{p.input.courts > 1 ? 'er' : ''}
              </p>
              <div className="row">
                <button className="btn small primary" onClick={() => fromTemplate(p)}>
                  <Icon name="plus" /> Verwenden
                </button>
                {ownTemplates.includes(p) && (
                  <>
                    <Link className="btn small" href={`/planer/${p.id}`}>
                      <Icon name="edit" /> Bearbeiten
                    </Link>
                    <button className="btn small ghost" aria-label={`Vorlage ${p.title} löschen`} onClick={() => confirm(`Vorlage „${p.title}“ löschen?`) && void deletePlan(p.id)}>
                      <Icon name="trash" />
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
        {templates.length === 0 && <p className="muted">Vorlagen werden geladen …</p>}
      </section>

      <section className="stack">
        <h2>Historie</h2>
        {sessions.length === 0 && <p className="muted">Durchgeführte Trainings erscheinen hier mit Notizen und Team-RPE.</p>}
        <table className="table">
          {sessions.length > 0 && (
            <thead>
              <tr>
                <th>Datum</th>
                <th>Training</th>
                <th>Dauer</th>
                <th>Team-RPE</th>
                <th>Notizen</th>
              </tr>
            </thead>
          )}
          <tbody>
            {sessions.slice(0, 30).map((s) => (
              <tr key={s.id}>
                <td>{fmtDate(s.date)}</td>
                <td>{plans.some((p) => p.id === s.planId) ? <Link href={`/planer/${s.planId}`}>{s.plan.title}</Link> : s.plan.title}</td>
                <td>{s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : '–'} min</td>
                <td>{s.teamRpe ?? '–'}</td>
                <td className="small">
                  {s.good || s.bad || s.notes.length ? (
                    <details>
                      <summary>{[s.good && `+ ${s.good}`, s.bad && `− ${s.bad}`].filter(Boolean).join(' · ') || `${s.notes.length} Notiz(en)`}</summary>
                      <ul className="list-plain">
                        {s.notes.map((n, i) => (
                          <li key={i}>
                            {new Date(n.t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} – {n.text}
                          </li>
                        ))}
                      </ul>
                      <button className="btn small ghost" onClick={() => confirm('Eintrag aus der Historie löschen?') && void deleteSession(s.id)}>
                        <Icon name="trash" /> Eintrag löschen
                      </button>
                    </details>
                  ) : (
                    '–'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="muted small">Standard-Niveau für neue Pläne: {t.level[level]} (änderbar unter „Mehr“).</p>
    </div>
  );
}
