import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { CATEGORIES, LEVELS, type Category, type Focus, type Level } from '../../domain/schema';
import { t } from '../../i18n';
import { useContent } from '../../stores/content';
import { matches } from '../../lib/search';
import { Icon } from '../../components/Icon';
import { ExerciseCard } from './ExerciseCard';
import { searchText } from './exerciseText';

const FILTER_FOCI: Focus[] = ['aufschlag', 'annahme', 'zuspiel', 'angriff', 'block', 'feldabwehr', 'stellungsspiel', 'kommunikation', 'spielverstaendnis', 'athletik', 'mobilitaet'];

/** Filterzustand bleibt beim Zurücknavigieren erhalten */
let saved = { q: '', cats: [] as Category[], foci: [] as Focus[], level: '' as Level | '', favs: false, own: false, players: 0 };

export default function LibraryPage() {
  const { all, favorites, toggleFavorite, status } = useContent();
  const [f, setF] = useState(saved);
  const update = (patch: Partial<typeof f>) => {
    const next = { ...f, ...patch };
    saved = next;
    setF(next);
  };
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const list = useMemo(
    () =>
      all
        .filter((e) => !f.cats.length || f.cats.includes(e.category))
        .filter((e) => !f.foci.length || f.foci.some((fo) => e.focus.some((x) => x.focus === fo && x.weight >= 2)))
        .filter((e) => !f.level || e.levels.includes(f.level))
        .filter((e) => !f.favs || favorites.has(e.id))
        .filter((e) => !f.own || e.source === 'custom')
        .filter((e) => !f.players || (e.players.min <= f.players && e.players.max * Math.max(1, e.courts) >= f.players))
        .filter((e) => matches(searchText(e), f.q))
        .sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.title.localeCompare(b.title, 'de')),
    [all, f, favorites],
  );
  const active = f.cats.length + f.foci.length + (f.level ? 1 : 0) + (f.favs ? 1 : 0) + (f.own ? 1 : 0) + (f.players ? 1 : 0) + (f.q ? 1 : 0);

  return (
    <div className="page-inner">
      <div className="page-head">
        <h1>{t.library.title}</h1>
        <Link href="/uebungen/neu" className="btn primary">
          <Icon name="plus" /> {t.library.newExercise}
        </Link>
      </div>
      <div className="filters">
        <div className="row">
          <label className="sr-only" htmlFor="lib-q">
            {t.common.search}
          </label>
          <input id="lib-q" className="input" style={{ flex: 1, minWidth: 220 }} type="search" placeholder={t.library.searchPlaceholder} value={f.q} onChange={(e) => update({ q: e.target.value })} />
          <select className="input" style={{ width: 'auto' }} value={f.level} onChange={(e) => update({ level: e.target.value as Level | '' })} aria-label="Niveau">
            <option value="">Alle Niveaus</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {t.level[l]}
              </option>
            ))}
          </select>
          <select className="input" style={{ width: 'auto' }} value={f.players} onChange={(e) => update({ players: Number(e.target.value) })} aria-label="Spielerzahl">
            <option value={0}>Spielerzahl</option>
            {[4, 6, 8, 10, 12, 14, 16].map((n) => (
              <option key={n} value={n}>
                {n} Spieler
              </option>
            ))}
          </select>
          <button className="chip" aria-pressed={f.favs} onClick={() => update({ favs: !f.favs })}>
            ★ {t.library.favorites}
          </button>
          <button className="chip" aria-pressed={f.own} onClick={() => update({ own: !f.own })}>
            {t.library.own}
          </button>
        </div>
        <div className="scroll-row" role="group" aria-label="Kategorie">
          {CATEGORIES.map((c) => (
            <button key={c} className="chip" aria-pressed={f.cats.includes(c)} onClick={() => update({ cats: toggle(f.cats, c) })}>
              {t.category[c]}
            </button>
          ))}
        </div>
        <div className="scroll-row" role="group" aria-label="Schwerpunkt">
          {FILTER_FOCI.map((fo) => (
            <button key={fo} className="chip" aria-pressed={f.foci.includes(fo)} onClick={() => update({ foci: toggle(f.foci, fo) })}>
              {t.focus[fo]}
            </button>
          ))}
        </div>
        <div className="row between">
          <span className="muted" aria-live="polite">
            {status === 'loading' ? 'Lädt …' : t.library.results(list.length)}
          </span>
          {active > 0 && (
            <button className="btn small ghost" onClick={() => update({ q: '', cats: [], foci: [], level: '', favs: false, own: false, players: 0 })}>
              {t.common.reset}
            </button>
          )}
        </div>
      </div>
      {list.length === 0 && status === 'ready' ? (
        <p className="empty">{t.library.noResults}</p>
      ) : (
        <div className="grid cards">
          {list.map((e) => (
            <ExerciseCard key={e.id} ex={e} fav={favorites.has(e.id)} onFav={() => toggleFavorite(e.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
