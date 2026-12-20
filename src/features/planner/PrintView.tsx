/** Druckansicht (1–2 Seiten A4). PDF über „Drucken → Als PDF sichern“ des Browsers. */
import { useEffect } from 'react';
import { Link, useParams } from 'wouter';
import { usePlans } from '../../stores/plans';
import { useContent } from '../../stores/content';
import { t } from '../../i18n';
import { loadCurve, loadSummary, totalMinutes } from '../../planner/generator';
import { formatMin } from '../library/exerciseText';
import { BLOCK_COLORS, LoadChart } from './PlanEditor';
import { Icon } from '../../components/Icon';
import './print.css';

export default function PrintView() {
  const { id } = useParams<{ id: string }>();
  const { plans, loaded } = usePlans();
  const { byId, templates, status } = useContent();
  const plan = plans.find((p) => p.id === id) ?? templates.find((p) => p.id === id);

  useEffect(() => {
    document.documentElement.classList.add('print-mode');
    return () => document.documentElement.classList.remove('print-mode');
  }, []);

  if (!plan) return <div className="empty">{loaded && status === 'ready' ? 'Plan nicht gefunden.' : 'Lädt …'}</div>;
  const date = new Date(plan.input.date);
  const summary = loadSummary(loadCurve(plan.items, byId));
  const materials = new Set<string>();
  plan.items.forEach((i) => byId.get(i.exerciseId)?.material.forEach((m) => materials.add(t.material[m])));
  let clock = 0;

  return (
    <div className="print-page">
      <div className="print-actions no-print">
        <Link href={`/planer/${plan.id}`} className="btn">
          <Icon name="prev" /> Zurück
        </Link>
        <button className="btn primary" onClick={() => window.print()}>
          <Icon name="print" /> Drucken / als PDF sichern
        </button>
        <span className="muted small">Tipp: Im Druckdialog „Als PDF sichern“ wählen, Ränder „Standard“, Hintergrundgrafiken an.</span>
      </div>
      <header className="print-head">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} width={40} height={40} alt="" />
        <div style={{ flex: 1 }}>
          <h1>{plan.title}</h1>
          <p>
            {isNaN(date.getTime()) ? plan.input.date : date.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })} · {formatMin(totalMinutes(plan.items))} min · {plan.input.women} Frauen / {plan.input.men} Männer · {t.level[plan.input.level]} · {plan.input.courts} Feld{plan.input.courts > 1 ? 'er' : ''}
            {plan.input.seasonPhase ? ` · ${t.season[plan.input.seasonPhase]}` : ''}
          </p>
          {plan.input.goal && (
            <p>
              <strong>Ziel:</strong> {plan.input.goal}
            </p>
          )}
        </div>
        <div className="print-load">
          <LoadChart items={plan.items} byId={byId} height={70} />
          <span>
            Ø RPE {summary.avg} · Spitze {summary.peak}
          </span>
        </div>
      </header>
      <p className="print-material">
        <strong>Material:</strong> Bälle, Netz{[...materials].filter((m) => m !== 'Bälle' && m !== 'Netz').map((m) => `, ${m}`).join('')}
      </p>
      <table className="print-table">
        <thead>
          <tr>
            <th style={{ width: '9%' }}>Zeit</th>
            <th style={{ width: '30%' }}>Übung</th>
            <th>Ablauf &amp; Coaching</th>
          </tr>
        </thead>
        <tbody>
          {plan.items.map((it) => {
            const ex = byId.get(it.exerciseId);
            const v = ex?.variants.find((x) => x.level === it.variant);
            const start = clock;
            clock += it.durationMin;
            return (
              <tr key={it.uid} style={{ borderLeft: `5px solid ${BLOCK_COLORS[it.block ?? 'technik']}` }}>
                <td>
                  <strong>{Math.round(start)}′</strong>
                  <br />
                  {formatMin(it.durationMin)} min
                </td>
                <td>
                  <span className="print-block">{t.block[it.block ?? 'technik']}</span>
                  <br />
                  <strong>{ex?.title ?? it.exerciseId}</strong>
                  <br />
                  {v && (
                    <span className="small">
                      {t.difficulty[it.variant]}: {v.name}
                    </span>
                  )}
                </td>
                <td>
                  {v && <p>{v.description}</p>}
                  {v && v.constraints.length > 0 && <p className="small">Regeln: {v.constraints.join(' · ')}</p>}
                  {v && (
                    <p className="small">
                      <strong>Coaching:</strong> {v.coachingPoints.join(' · ')}
                    </p>
                  )}
                  {it.reason && <p className="small">↳ {it.reason}</p>}
                  {it.note && (
                    <p className="small">
                      <strong>Notiz:</strong> {it.note}
                    </p>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <section className="print-notes">
        <strong>Notizen / Beobachtungen</strong>
        <div className="lines" />
      </section>
    </div>
  );
}
