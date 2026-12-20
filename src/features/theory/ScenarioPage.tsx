import { useEffect, useState } from 'react';
import { Link, useParams } from 'wouter';
import { useContent } from '../../stores/content';
import { useProgress } from '../../stores/progress';
import { t } from '../../i18n';
import { Icon } from '../../components/Icon';
import { FrameView, useOrientation } from '../court/FrameView';
import { QuizCard } from './Quiz';

export default function ScenarioPage() {
  const { id } = useParams<{ id: string }>();
  const { tactics, status } = useContent();
  const setScenario = useProgress((s) => s.setScenario);
  const orientation = useOrientation();
  const s = tactics.find((x) => x.id === id);
  const [step, setStep] = useState(0);
  const [quiz, setQuiz] = useState(false);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    setStep(0);
    setQuiz(false);
    setAnswers([]);
  }, [id]);
  useEffect(() => {
    if (!auto || !s) return;
    const h = setTimeout(() => {
      if (step < s.steps.length - 1) setStep(step + 1);
      else setAuto(false);
    }, 3500);
    return () => clearTimeout(h);
  }, [auto, step, s]);

  if (!s) return <div className="empty">{status === 'ready' ? 'Szenario nicht gefunden.' : 'Lädt …'}</div>;
  const st = s.steps[step];
  const idx = tactics.indexOf(s);
  const next = tactics[idx + 1];

  const answer = (i: number, ok: boolean) => {
    const a = [...answers];
    a[i] = ok;
    setAnswers(a);
    if (a.filter((x) => x !== undefined).length === s.quiz.length) setScenario(s.id, a.filter(Boolean).length, s.quiz.length);
  };

  return (
    <div className="page-inner stack">
      <div className="page-head">
        <Link href="/taktik" className="btn icon ghost" aria-label="Zurück zur Übersicht">
          <Icon name="prev" />
        </Link>
        <h1>{s.title}</h1>
        <span className="chip">{t.tacticTopic[s.topic]}</span>
      </div>
      <p className="muted">{s.summary}</p>
      {s.uncertain && (
        <div className="notice warn">
          <Icon name="warn" /> {s.uncertain}
        </div>
      )}
      {!quiz ? (
        <div className="scenario-layout">
          <div className={`frame-box ${orientation === 'horizontal' ? 'h' : 'v'}`}>
            <FrameView frame={st.frame} orientation={orientation} title={st.title} />
          </div>
          <section className="stack" aria-live="polite">
            <nav className="step-dots" aria-label="Schritte">
              {s.steps.map((x, i) => (
                <button key={i} aria-current={i === step ? 'step' : undefined} aria-label={`Schritt ${i + 1}: ${x.title}`} onClick={() => setStep(i)}>
                  {i + 1}
                </button>
              ))}
            </nav>
            <h2>{st.title}</h2>
            <p style={{ fontSize: '1.08rem' }}>{st.text}</p>
            {st.hint && (
              <p className="notice small">
                <Icon name="info" /> {st.hint}
              </p>
            )}
            <div className="row">
              <button className="btn" onClick={() => setStep(step - 1)} disabled={step === 0}>
                <Icon name="prev" /> Zurück
              </button>
              {step < s.steps.length - 1 ? (
                <button className="btn primary" onClick={() => setStep(step + 1)}>
                  Weiter <Icon name="next" />
                </button>
              ) : (
                <button className="btn primary" onClick={() => setQuiz(true)}>
                  <Icon name="quiz" /> Zur Entscheidungsaufgabe
                </button>
              )}
              <button className="btn ghost" aria-pressed={auto} onClick={() => setAuto(!auto)}>
                <Icon name={auto ? 'pause' : 'play'} /> Automatisch
              </button>
            </div>
            <p className="muted small">
              Legende: Kreis = Frau, Quadrat = Mann · grün = eigenes Team, blau = Gegner · gestrichelt = Laufweg, gelb = Ballweg.
            </p>
          </section>
        </div>
      ) : (
        <section className="stack" style={{ maxWidth: 760 }}>
          <h2>Entscheidungsaufgabe</h2>
          {s.quiz.map((q, i) => (
            <div key={i} className="card">
              <QuizCard q={q} onAnswer={(ok) => answer(i, ok)} />
            </div>
          ))}
          {answers.filter((x) => x !== undefined).length === s.quiz.length && (
            <div className="notice" role="status">
              Ergebnis: {answers.filter(Boolean).length} von {s.quiz.length} richtig.
            </div>
          )}
          <div className="row">
            <button className="btn" onClick={() => {
              setQuiz(false);
              setStep(0);
              setAnswers([]);
            }}>
              <Icon name="replay" /> Szenario wiederholen
            </button>
            {next && (
              <Link href={`/taktik/${next.id}`} className="btn primary">
                Nächstes Szenario: {next.title} <Icon name="next" />
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
