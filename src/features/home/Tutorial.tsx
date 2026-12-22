/**
 * Kurze Einführung auf der Startseite: 7 Schritte zu den wichtigsten Funktionen.
 * Beim ersten Start als Hinweiskarte angeboten, danach jederzeit über „Einführung“ erneut aufrufbar.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import { Dialog } from '../../components/Dialog';
import { Icon, type IconName } from '../../components/Icon';

const KEY = 'vc-tutorial-done';

interface Step {
  icon: IconName;
  title: string;
  lead: string;
  points: string[];
  /** Ziel für „Ausprobieren“ */
  to?: string;
  cta?: string;
}

export const TUTORIAL_STEPS: Step[] = [
  {
    icon: 'home',
    title: 'Willkommen bei Volley Coach',
    lead: 'Trainings für dein Mixed-Team planen und in der Halle leiten – komplett offline, ohne Konto.',
    points: [
      'Navigation: links auf Tablet und PC, unten auf dem Handy.',
      'Auf dem iPad als App installieren: Safari → Teilen → „Zum Home-Bildschirm“.',
      'Nach dem ersten Öffnen funktioniert alles auch ohne Internet.',
    ],
  },
  {
    icon: 'library',
    title: 'Übungen',
    lead: 'Über 120 Übungen mit Suche und Filtern nach Schwerpunkt, Niveau und Personenzahl.',
    points: [
      'Jede Übung hat drei Varianten (leicht, mittel, schwer) mit eigener 3D-Animation.',
      'In der Animation: Die Kamera folgt der Aktion, Ballkontakte laufen automatisch in Zeitlupe. „Übersicht“ zeigt das ganze Feld.',
      'Mit ★ als Favorit merken; eigene Übungen über „Neue Übung“ anlegen.',
    ],
    to: '/uebungen',
    cta: 'Übungen ansehen',
  },
  {
    icon: 'wand',
    title: 'Training planen',
    lead: 'Eckdaten eingeben, Schwerpunkte setzen – der Plan steht in einer Minute.',
    points: [
      'Dauer, Damen/Herren, Niveau und vorhandenes Material eintragen.',
      'Schwerpunkte mit den Reglern gewichten (Summe immer 100 %), dann „Plan erstellen“.',
      'Übungen tauschen, verschieben, Variante und Zeit ändern; drucken oder als Vorlage speichern.',
    ],
    to: '/planer/neu',
    cta: 'Ersten Plan erstellen',
  },
  {
    icon: 'training',
    title: 'Training leiten',
    lead: 'In der Halle: Plan starten und das Tablet sichtbar hinlegen.',
    points: [
      'Großer Timer mit Signalton und Sprachansage, dazu aktuelle und nächste Übung.',
      'Der Bildschirm bleibt an; Vollbild über das Symbol oben rechts.',
      'Am Ende kurz bewerten – das Training landet in der Historie.',
    ],
    to: '/training',
    cta: 'Zum Trainingsmodus',
  },
  {
    icon: 'tools',
    title: 'Werkzeuge',
    lead: 'Hilfen für jedes Training – auch ohne Plan.',
    points: [
      'Punktezähler für bis zu drei Felder, mit Sonderwertungen wie Bonuspunkten.',
      'Teameinteilung mit Mindestanzahl Damen je Team.',
      'Taktiktafel zum Zeichnen und Musik passend zur Trainingsphase.',
    ],
    to: '/werkzeuge',
    cta: 'Werkzeuge öffnen',
  },
  {
    icon: 'theory',
    title: 'Taktik & Regeln',
    lead: 'Wissen fürs Team – Schritt für Schritt erklärt.',
    points: [
      'Taktik-Szenarien zu 4-2, Annahme, Abwehr und Mixed, jeweils mit Quiz.',
      'Regel-Situationskarten inklusive der Sonderregeln der Mixedrunde.',
      'Regel-Quiz mit zufälligen Karten zum Üben.',
    ],
    to: '/taktik',
    cta: 'Szenarien ansehen',
  },
  {
    icon: 'download',
    title: 'Daten & Einstellungen',
    lead: 'Alles bleibt auf diesem Gerät gespeichert.',
    points: [
      'Unter „Mehr“: Daten sichern und auf einem anderen Gerät importieren.',
      'Netzhöhe, Stimme der Ansagen, Darstellung und optional die Spielerliste einstellen.',
      'Diese Einführung findest du jederzeit wieder auf der Startseite.',
    ],
    to: '/mehr',
    cta: 'Einstellungen öffnen',
  },
];

export function tutorialDone(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

function markDone() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* privater Modus: ohne Merken weiter */
  }
}

export function useTutorial() {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(tutorialDone);
  const close = useCallback(() => {
    markDone();
    setDone(true);
    setOpen(false);
  }, []);
  return { open, done, start: () => setOpen(true), close, dismiss: close };
}

export function TutorialDialog({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const step = TUTORIAL_STEPS[i];
  const last = i === TUTORIAL_STEPS.length - 1;
  const go = useCallback((n: number) => setI(Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, n))), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(i + 1);
      if (e.key === 'ArrowLeft') go(i - 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [i, go]);

  return (
    <Dialog title="Einführung" onClose={onClose}>
      <div className="tutorial">
        <div className="tutorial-step" aria-live="polite">
          <div className="tutorial-icon" aria-hidden>
            <Icon name={step.icon} size={44} />
          </div>
          <p className="tutorial-count small muted">
            Schritt {i + 1} von {TUTORIAL_STEPS.length}
          </p>
          <h3 className="tutorial-title">{step.title}</h3>
          <p className="tutorial-lead">{step.lead}</p>
          <ul className="tutorial-points">
            {step.points.map((p) => (
              <li key={p}>
                <Icon name="check" size={18} />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          {step.to && (
            <Link href={step.to} className="btn small" onClick={onClose}>
              <Icon name="next" size={18} /> {step.cta}
            </Link>
          )}
        </div>

        <div className="tutorial-dots" role="group" aria-label="Schritte">
          {TUTORIAL_STEPS.map((s, k) => (
            <button key={s.title} className="tutorial-dot" aria-current={k === i ? 'step' : undefined} aria-label={`Schritt ${k + 1}: ${s.title}`} onClick={() => go(k)}>
              <span />
            </button>
          ))}
        </div>

        <div className="row between tutorial-nav">
          <button className="btn" onClick={() => go(i - 1)} disabled={i === 0}>
            <Icon name="prev" size={18} /> Zurück
          </button>
          {last ? (
            <button className="btn primary" onClick={onClose}>
              <Icon name="check" size={18} /> Los geht’s
            </button>
          ) : (
            <button className="btn primary" onClick={() => go(i + 1)}>
              Weiter <Icon name="next" size={18} />
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
