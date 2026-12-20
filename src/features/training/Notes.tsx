/** Schnellnotizen per Text oder Sprache (Web Speech Recognition, falls der Browser sie anbietet). */
import { useEffect, useRef, useState } from 'react';
import type { SessionNote } from '../../data/db';
import { Icon } from '../../components/Icon';

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}

function recognitionCtor(): (new () => Recognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function Notes({ notes, onAdd, onRemove, context }: { notes: SessionNote[]; onAdd: (text: string) => void; onRemove: (index: number) => void; context?: string }) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const Ctor = recognitionCtor();

  useEffect(() => () => rec.current?.stop(), []);

  const listen = () => {
    if (!Ctor) return;
    if (listening) {
      rec.current?.stop();
      return;
    }
    setError(null);
    const r = new Ctor();
    r.lang = 'de-DE';
    r.interimResults = true;
    r.continuous = false;
    const base = text ? `${text} ` : '';
    r.onresult = (e) => {
      let s = '';
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setText(base + s);
    };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      setError(e.error === 'not-allowed' ? 'Mikrofon nicht freigegeben.' : e.error === 'network' ? 'Spracherkennung braucht in diesem Browser Internet – bitte Tastatur-Diktat nutzen.' : `Spracherkennung: ${e.error}`);
    };
    rec.current = r;
    r.start();
    setListening(true);
  };

  const add = () => {
    const v = text.trim();
    if (!v) return;
    onAdd(v);
    setText('');
  };

  return (
    <div className="stack">
      <div className="row">
        <textarea className="input" style={{ flex: 1, minWidth: 220 }} rows={2} value={text} placeholder={context ? `Notiz zu „${context}“` : 'Notiz'} aria-label="Notiz" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            add();
          }
        }} />
        {Ctor && (
          <button className={`btn icon large${listening ? ' primary' : ''}`} onClick={listen} aria-pressed={listening} aria-label={listening ? 'Aufnahme beenden' : 'Notiz sprechen'}>
            <Icon name="mic" />
          </button>
        )}
        <button className="btn primary" onClick={add} disabled={!text.trim()}>
          Speichern
        </button>
      </div>
      {!Ctor && <p className="muted small">Sprachnotiz: Mikrofon-Taste der Bildschirmtastatur (Diktierfunktion) verwenden.</p>}
      {error && <p className="notice warn small">{error}</p>}
      <ul className="list-plain notes-list">
        {[...notes].reverse().map((n, ri) => {
          const i = notes.length - 1 - ri;
          return (
            <li key={`${n.t}-${i}`} className="row">
              <span className="muted small num">{new Date(n.t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
              <span style={{ flex: 1 }}>{n.text}</span>
              <button className="btn icon ghost small" aria-label="Notiz löschen" onClick={() => onRemove(i)}>
                <Icon name="trash" size={16} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
