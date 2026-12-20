/**
 * Regelkunde: Situationskarten (international / Mixedrunde Mittelfranken), Quizmodus.
 * Karten sind Daten (content/rules/*.json) – lokale Korrekturen werden als Überschreibung gespeichert.
 */
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import type { RuleCard } from '../../domain/schema';
import { useContent } from '../../stores/content';
import { useProgress } from '../../stores/progress';
import { kvGet, kvSet } from '../../data/db';
import { t } from '../../i18n';
import { matches } from '../../lib/search';
import { Icon } from '../../components/Icon';
import { Dialog } from '../../components/Dialog';
import { toast } from '../../components/Toast';
import { QuizCard } from '../theory/Quiz';
import { mulberry32 } from '../../planner/generator';

type Tab = 'international' | 'mixed' | 'quiz';
type Override = Pick<RuleCard, 'situation' | 'explanation' | 'sources'> & { updatedAt: number };

const TOPICS = Object.keys(t.ruleTopic) as RuleCard['topic'][];

export default function RulesPage() {
  const params = useParams<{ tab?: string }>();
  const [, nav] = useLocation();
  const tab: Tab = params.tab === 'mixed' || params.tab === 'quiz' ? params.tab : 'international';
  const { rules, status } = useContent();
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  useEffect(() => {
    void kvGet<Record<string, Override>>('rule-overrides', {}).then(setOverrides);
  }, []);
  const cards = useMemo(() => rules.map((r) => (overrides[r.id] ? { ...r, ...overrides[r.id], edited: true } : { ...r, edited: false })), [rules, overrides]);

  const saveOverride = async (id: string, o: Override | null) => {
    const next = { ...overrides };
    if (o) next[id] = o;
    else delete next[id];
    setOverrides(next);
    await kvSet('rule-overrides', next);
    toast(o ? 'Änderung gespeichert (nur auf diesem Gerät)' : 'Original wiederhergestellt');
  };

  return (
    <div className="page-inner stack">
      <div className="page-head">
        <h1>Regelkunde</h1>
      </div>
      <div className="tabs" role="tablist" aria-label="Bereich">
        {(
          [
            ['international', 'Regeln (FIVB/DVV 2025–2028)'],
            ['mixed', 'Mixedrunde Mittelfranken'],
            ['quiz', 'Quiz'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => nav(id === 'international' ? '/regeln' : `/regeln/${id}`, { replace: true })}>
            {label}
          </button>
        ))}
      </div>
      {status !== 'ready' ? (
        <p className="muted">Lädt …</p>
      ) : tab === 'quiz' ? (
        <RuleQuiz cards={cards} />
      ) : (
        <CardList cards={cards.filter((c) => (tab === 'mixed' ? c.area === 'mixed-mfr' : c.area === 'international'))} mixed={tab === 'mixed'} onSave={saveOverride} />
      )}
    </div>
  );
}

type ViewCard = RuleCard & { edited: boolean };

function CardList({ cards, mixed, onSave }: { cards: ViewCard[]; mixed: boolean; onSave: (id: string, o: Override | null) => void }) {
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState<RuleCard['topic'] | ''>('');
  const [onlyNew, setOnlyNew] = useState(false);
  const list = cards.filter((c) => (!topic || c.topic === topic) && (!onlyNew || c.isNew) && (!q || matches(`${c.title} ${c.situation} ${c.explanation} ${c.sources.map((s) => s.rule).join(' ')}`, q)));
  return (
    <div className="stack">
      {mixed && (
        <div className="notice">
          <Icon name="info" /> Grundlage: Mixed-Ordnung des Bezirks Mittelfranken (Fassung 27.02.2020). Wo sie nichts regelt, gelten die internationalen Regeln sowie VSPO und Freizeitsportordnung des BVV. Karten mit dem Hinweis „unsicher“ bitte vor dem Spiel mit der Spielleitung klären.
        </div>
      )}
      <div className="filters">
        <div className="row">
          <input className="input" style={{ flex: 1, minWidth: 200 }} type="search" placeholder="Suchen (z. B. Netz, 12.5, Leihspieler)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Regelkarten durchsuchen" />
          {!mixed && (
            <button className="chip" aria-pressed={onlyNew} onClick={() => setOnlyNew(!onlyNew)}>
              Nur Neuerungen 2025
            </button>
          )}
        </div>
        <div className="chips" role="group" aria-label="Thema">
          <button className="chip" aria-pressed={!topic} onClick={() => setTopic('')}>
            Alle
          </button>
          {TOPICS.filter((tp) => cards.some((c) => c.topic === tp)).map((tp) => (
            <button key={tp} className="chip" aria-pressed={topic === tp} onClick={() => setTopic(topic === tp ? '' : tp)}>
              {t.ruleTopic[tp]} ({cards.filter((c) => c.topic === tp).length})
            </button>
          ))}
        </div>
      </div>
      <p className="muted small">{list.length} Karten</p>
      <div className="grid cols-2">
        {list.map((c) => (
          <RuleCardView key={c.id} card={c} onSave={onSave} />
        ))}
      </div>
    </div>
  );
}

function RuleCardView({ card, onSave }: { card: ViewCard; onSave: (id: string, o: Override | null) => void }) {
  const setRule = useProgress((s) => s.setRule);
  const [edit, setEdit] = useState(false);
  return (
    <article className="card rule-card" id={card.id}>
      <div className="row between">
        <h3>{card.title}</h3>
        <span className="row" style={{ gap: 4 }}>
          {card.isNew && <span className="chip new">NEU 2025</span>}
          {card.uncertain && <span className="chip warn">unsicher</span>}
          {card.edited && <span className="chip">bearbeitet</span>}
        </span>
      </div>
      <span className="muted small">{t.ruleTopic[card.topic]}</span>
      <p>{card.situation}</p>
      <QuizCard q={{ question: card.question, options: card.options, correct: card.correct, explanation: card.explanation, frame: card.frame }} onAnswer={(ok) => setRule(card.id, ok)} />
      {card.uncertain && (
        <p className="notice warn small">
          <Icon name="warn" /> {card.uncertain}
        </p>
      )}
      <div className="sources">
        Quelle:{' '}
        {card.sources.map((s, i) => (
          <span key={i}>
            {i > 0 && '; '}
            {s.url ? (
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.document}
              </a>
            ) : (
              s.document
            )}
            , Regel {s.rule} (Stand {new Date(s.asOf).toLocaleDateString('de-DE')})
          </span>
        ))}
      </div>
      <div className="row">
        <button className="btn small ghost" onClick={() => setEdit(true)}>
          <Icon name="edit" /> Korrigieren
        </button>
      </div>
      {edit && <EditRule card={card} onClose={() => setEdit(false)} onSave={(o) => {
        onSave(card.id, o);
        setEdit(false);
      }} />}
    </article>
  );
}

function EditRule({ card, onClose, onSave }: { card: ViewCard; onClose: () => void; onSave: (o: Override | null) => void }) {
  const [situation, setSituation] = useState(card.situation);
  const [explanation, setExplanation] = useState(card.explanation);
  const [sources, setSources] = useState(card.sources);
  const setSrc = (i: number, patch: Partial<RuleCard['sources'][number]>) => setSources(sources.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  return (
    <Dialog title={`Regelkarte bearbeiten: ${card.title}`} onClose={onClose} wide>
      <div className="stack">
        <p className="muted small">Änderungen gelten nur auf diesem Gerät und sind im Backup enthalten. Dauerhafte Korrekturen bitte in content/rules/*.json übernehmen (siehe README).</p>
        <label className="field">
          Situation
          <textarea className="input" rows={3} value={situation} onChange={(e) => setSituation(e.target.value)} />
        </label>
        <label className="field">
          Auflösung / Begründung
          <textarea className="input" rows={5} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </label>
        {sources.map((s, i) => (
          <fieldset key={i} className="focus-sliders">
            <legend>Quelle {i + 1}</legend>
            <label className="field">
              Dokument
              <input className="input" value={s.document} onChange={(e) => setSrc(i, { document: e.target.value })} />
            </label>
            <div className="input-grid">
              <label className="field">
                Regel / Ziffer
                <input className="input" value={s.rule} onChange={(e) => setSrc(i, { rule: e.target.value })} />
              </label>
              <label className="field">
                Stand
                <input className="input" type="date" value={s.asOf.slice(0, 10)} onChange={(e) => setSrc(i, { asOf: e.target.value })} />
              </label>
            </div>
            <label className="field">
              Link
              <input className="input" type="url" value={s.url ?? ''} onChange={(e) => setSrc(i, { url: e.target.value || undefined })} />
            </label>
          </fieldset>
        ))}
        <div className="row">
          <button className="btn primary" onClick={() => onSave({ situation, explanation, sources, updatedAt: Date.now() })} disabled={situation.length < 20 || explanation.length < 20}>
            Speichern
          </button>
          {card.edited && (
            <button className="btn" onClick={() => onSave(null)}>
              Original wiederherstellen
            </button>
          )}
          <button className="btn ghost" onClick={onClose}>
            Abbrechen
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function RuleQuiz({ cards }: { cards: ViewCard[] }) {
  const { rules: progress, setRule } = useProgress();
  const [area, setArea] = useState<'alle' | 'international' | 'mixed-mfr' | 'falsch'>('alle');
  const [round, setRound] = useState(1);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const pool = useMemo(() => {
    const base = cards.filter((c) => (area === 'alle' ? true : area === 'falsch' ? progress[c.id] && !progress[c.id].ok : c.area === area));
    const rnd = mulberry32(round * 9973 + base.length);
    return [...base].sort(() => rnd() - 0.5).slice(0, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, area, round]);
  const card = pool[i];
  const known = cards.filter((c) => progress[c.id]?.ok).length;
  const restart = () => {
    setRound(round + 1);
    setI(0);
    setScore(0);
    setAnswered(false);
  };
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div className="row">
        <div className="segmented" role="group" aria-label="Fragen aus">
          {(
            [
              ['alle', 'Alle'],
              ['international', 'International'],
              ['mixed-mfr', 'Mixed MFR'],
              ['falsch', 'Falsch beantwortete'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} aria-pressed={area === k} onClick={() => {
              setArea(k);
              setI(0);
              setScore(0);
              setAnswered(false);
            }}>
              {l}
            </button>
          ))}
        </div>
        <span className="muted small">
          Sicher beantwortet: {known} / {cards.length}
        </span>
      </div>
      {!pool.length && <p className="empty">Keine Karten in dieser Auswahl{area === 'falsch' ? ' – alles richtig beantwortet' : ''}.</p>}
      {card && (
        <div className="card stack" key={`${round}-${i}-${card.id}`}>
          <div className="row between">
            <span className="muted small">
              Frage {i + 1} / {pool.length} · {card.area === 'mixed-mfr' ? 'Mixedrunde' : t.ruleTopic[card.topic]}
            </span>
            <span className="chip green">{score} richtig</span>
          </div>
          <h3>{card.title}</h3>
          <p>{card.situation}</p>
          <QuizCard q={{ question: card.question, options: card.options, correct: card.correct, explanation: card.explanation, frame: card.frame }} onAnswer={(ok) => {
            setRule(card.id, ok);
            if (ok) setScore(score + 1);
            setAnswered(true);
          }} />
          <p className="sources">Quelle: {card.sources.map((s) => `${s.document} ${s.rule}`).join('; ')}</p>
          {answered && (
            <div className="row">
              {i < pool.length - 1 ? (
                <button className="btn primary" onClick={() => {
                  setI(i + 1);
                  setAnswered(false);
                }}>
                  Nächste Frage <Icon name="next" />
                </button>
              ) : (
                <>
                  <strong>
                    Ergebnis: {score} / {pool.length}
                  </strong>
                  <button className="btn primary" onClick={restart}>
                    <Icon name="replay" /> Neue Runde
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
