/** Entscheidungsaufgabe mit sofortiger Rückmeldung und Erklärung. */
import { useState } from 'react';
import type { BoardFrame } from '../../domain/schema';
import { FrameView } from '../court/FrameView';
import { Icon } from '../../components/Icon';

export interface QuizItem {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
  frame?: BoardFrame;
}

export function QuizCard({ q, onAnswer, answered }: { q: QuizItem; onAnswer?: (ok: boolean) => void; answered?: number | null }) {
  const [choice, setChoice] = useState<number | null>(answered ?? null);
  const done = choice !== null;
  return (
    <div className="quiz stack">
      {q.frame && (
        <div className="quiz-frame">
          <FrameView frame={q.frame} title="Situation" />
        </div>
      )}
      <p className="quiz-q">{q.question}</p>
      <div className="quiz-options" role="group" aria-label="Antwortmöglichkeiten">
        {q.options.map((o, i) => {
          const state = !done ? '' : i === q.correct ? ' right' : i === choice ? ' wrong' : ' dim';
          return (
            <button key={i} className={`quiz-option${state}`} disabled={done} onClick={() => {
              setChoice(i);
              onAnswer?.(i === q.correct);
            }}>
              <span className="quiz-letter">{String.fromCharCode(65 + i)}</span>
              <span>{o}</span>
              {done && i === q.correct && <Icon name="check" />}
              {done && i === choice && i !== q.correct && <Icon name="close" />}
            </button>
          );
        })}
      </div>
      {done && (
        <div className={`notice ${choice === q.correct ? '' : 'warn'}`} role="status">
          <strong>{choice === q.correct ? 'Richtig.' : 'Nicht ganz.'}</strong> {q.explanation}
        </div>
      )}
    </div>
  );
}
