import { Link } from 'wouter';
import type { Exercise } from '../../domain/schema';
import { t } from '../../i18n';
import { Icon } from '../../components/Icon';
import { FOCUS_COLORS, formatMin } from './exerciseText';

export function FocusBars({ ex }: { ex: Exercise }) {
  const total = ex.focus.reduce((a, f) => a + f.weight, 0);
  return (
    <div className="focus-bars" aria-label={`Schwerpunkte: ${ex.focus.map((f) => t.focus[f.focus]).join(', ')}`} role="img">
      {ex.focus.map((f) => (
        <span key={f.focus} style={{ width: `${(f.weight / total) * 100}%`, background: FOCUS_COLORS[f.focus] }} title={t.focus[f.focus]} />
      ))}
    </div>
  );
}

export function ExerciseCard({ ex, fav, onFav }: { ex: Exercise; fav: boolean; onFav: () => void }) {
  const main = ex.focus.filter((f) => f.weight === 3).map((f) => t.focus[f.focus]);
  return (
    <article className="card ex-card">
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <span className="chip green">{t.category[ex.category]}</span>
        <button className="btn icon ghost" aria-pressed={fav} aria-label={fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten'} onClick={onFav} style={{ color: fav ? '#ca8a04' : undefined }}>
          <svg viewBox="0 0 24 24" width={22} height={22} fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z" />
          </svg>
        </button>
      </div>
      <h3>
        <Link href={`/uebungen/${ex.id}`} className="stretched">
          {ex.title}
        </Link>
      </h3>
      <p className="muted small clamp-2">{ex.summary}</p>
      <FocusBars ex={ex} />
      <div className="row small muted" style={{ marginTop: 10, gap: 12 }}>
        <span>
          <Icon name="clock" size={16} /> {formatMin(ex.durationMin)}
        </span>
        <span>
          <Icon name="teams" size={16} /> {ex.players.min}–{ex.players.max}
        </span>
        <span>RPE {ex.intensity}</span>
        <span>{main.join(' · ')}</span>
        {ex.source === 'custom' && <span className="chip">{t.library.own}</span>}
      </div>
    </article>
  );
}
