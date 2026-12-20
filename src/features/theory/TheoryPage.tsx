import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { LEVELS, type Level, type TacticScenario } from '../../domain/schema';
import { useContent } from '../../stores/content';
import { useProgress } from '../../stores/progress';
import { t } from '../../i18n';
import { Icon } from '../../components/Icon';

const TOPICS = Object.keys(t.tacticTopic) as TacticScenario['topic'][];

export default function TheoryPage() {
  const { tactics, status } = useContent();
  const progress = useProgress((s) => s.scenarios);
  const [topic, setTopic] = useState<TacticScenario['topic'] | ''>('');
  const [level, setLevel] = useState<Level | ''>('');
  const list = useMemo(() => tactics.filter((s) => (!topic || s.topic === topic) && (!level || s.levels.includes(level))), [tactics, topic, level]);
  const groups = TOPICS.map((tp) => ({ tp, items: list.filter((s) => s.topic === tp) })).filter((g) => g.items.length);
  const solved = Object.keys(progress).filter((id) => tactics.some((s) => s.id === id)).length;
  return (
    <div className="page-inner stack">
      <div className="page-head">
        <h1>Theorie &amp; Taktik</h1>
        <span className="muted">
          {solved} / {tactics.length} Szenarien bearbeitet
        </span>
      </div>
      <p className="muted">Interaktive Spielsituationen: Schritt für Schritt durchklicken, Laufwege beobachten, am Ende selbst entscheiden. Grundlage ist das 4-2-System mit Zuspiel von Position 2 ohne Libero.</p>
      <div className="filters">
        <div className="chips" role="group" aria-label="Thema">
          <button className="chip" aria-pressed={!topic} onClick={() => setTopic('')}>
            Alle Themen
          </button>
          {TOPICS.filter((tp) => tactics.some((s) => s.topic === tp)).map((tp) => (
            <button key={tp} className="chip" aria-pressed={topic === tp} onClick={() => setTopic(topic === tp ? '' : tp)}>
              {t.tacticTopic[tp]}
            </button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="Niveau">
          {LEVELS.map((l) => (
            <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(level === l ? '' : l)}>
              {t.level[l]}
            </button>
          ))}
        </div>
      </div>
      {status !== 'ready' && <p className="muted">Lädt …</p>}
      {groups.map((g) => (
        <section key={g.tp} className="stack">
          <h2>{t.tacticTopic[g.tp]}</h2>
          <div className="grid cards">
            {g.items.map((s) => {
              const p = progress[s.id];
              return (
                <Link key={s.id} href={`/taktik/${s.id}`} className="card plan-card big-link">
                  <h3>{s.title}</h3>
                  <p className="small clamp-2">{s.summary}</p>
                  <span className="row small muted">
                    {s.steps.length} Schritte · {s.quiz.length} Frage{s.quiz.length > 1 ? 'n' : ''}
                    {p && (
                      <span className={`chip ${p.correct === p.total ? 'green' : 'warn'}`}>
                        <Icon name="quiz" size={14} /> {p.correct}/{p.total}
                      </span>
                    )}
                    {s.uncertain && <span className="chip warn">Hinweis</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      {status === 'ready' && !groups.length && <p className="empty">Keine Szenarien für diese Auswahl.</p>}
    </div>
  );
}
