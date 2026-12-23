/**
 * Animationsplayer: 3D (lazy) bzw. 2D, Play/Pause, Zeitlupe, Einzelschritt, Kamera-Presets,
 * didaktische Ebenen, Vergleich richtig/falsch, Vollbild.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Scene } from '../../domain/schema';
import { applyAlt } from '../../engine/timeline';
import { captionAt, captionTrack } from '../../engine/captions';
import { t } from '../../i18n';
import { useSettings } from '../../stores/settings';
import { Icon } from '../../components/Icon';
import { Playback, usePlaybackState } from './playback';
import { DEFAULT_LAYERS, type CameraPreset, type Layers } from './layers';
import Stage2D from './Stage2D';
import './player.css';

const Stage3D = lazy(() => import('./Stage3D'));

let webglOk: boolean | null = null;
export function hasWebGL(): boolean {
  if (webglOk !== null) return webglOk;
  try {
    const c = document.createElement('canvas');
    webglOk = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webglOk = false;
  }
  return webglOk;
}

interface Props {
  scene: Scene;
  coachingPoints?: string[];
  /** Kurzformen der Coaching-Punkte für die Leiste unter dem Bild */
  captions?: string[];
  title?: string;
  autoplay?: boolean;
  /** große Bedienelemente (Trainingsmodus) */
  large?: boolean;
  startFullscreen?: boolean;
  onClose?: () => void;
}

const SPEEDS = ['auto', 1, 0.5, 0.25] as const;
const speedLabel = (s: (typeof SPEEDS)[number]) => (s === 'auto' ? 'Auto' : s === 1 ? '1×' : s === 0.5 ? '½×' : '¼×');
/** Geräteeinstellung „Bewegung reduzieren“: ruhende Kamera als Voreinstellung */
const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function AnimationPlayer({ scene, coachingPoints = [], captions, title, autoplay = true, large, startFullscreen, onClose }: Props) {
  const netHeight = useSettings((s) => s.netHeight);
  const theme = typeof document !== 'undefined' ? document.documentElement.dataset.theme : 'light';
  const playback = useMemo(() => {
    const p = new Playback();
    p.playing = autoplay;
    return p;
  }, [autoplay]);
  const snap = usePlaybackState(playback);
  const [camera, setCamera] = useState<CameraPreset>(() => (calm() ? 'trainer' : 'auto'));
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [compare, setCompare] = useState<'right' | 'wrong'>('right');
  const [mode, setMode] = useState<'3d' | '2d'>(() => (hasWebGL() ? '3d' : '2d'));
  const [fs, setFs] = useState(!!startFullscreen);
  const [showLayers, setShowLayers] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const active = useMemo(() => (compare === 'wrong' && scene.wrong ? applyAlt(scene, scene.wrong) : scene), [scene, compare]);
  useEffect(() => {
    setCompare('right');
    playback.seek(0);
    if (autoplay) playback.play();
  }, [scene, playback, autoplay]);
  useEffect(() => {
    playback.seek(0);
  }, [compare, playback]);

  // Vollbild: echte Fullscreen-API, auf dem iPad (ohne API für Elemente) als Overlay
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (fs && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => undefined);
    if (!fs && document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
  }, [fs]);
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setFs(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const track = useMemo(
    () => captionTrack(active.cues.map((c) => ({ t: c.t, text: (c.cp !== undefined ? captions?.[c.cp] || coachingPoints[c.cp] : c.text) ?? '' })), snap.duration),
    [active, captions, coachingPoints, snap.duration],
  );
  useEffect(() => {
    playback.tail = layers.cues ? track.tail : 0;
  }, [playback, track, layers.cues]);
  const caption = layers.cues ? captionAt(track.captions, snap.t)?.text : undefined;
  const marks = active.marks;
  const wrong = compare === 'wrong' ? scene.wrong : undefined;
  // die Phase bleibt stehen, bis die nächste beginnt
  const phase = layers.timing && !wrong ? marks.filter((m) => snap.t >= m.t).at(-1)?.label : undefined;

  const onKey = (e: KeyboardEvent) => {
    if (e.key === ' ') {
      e.preventDefault();
      playback.toggle();
    } else if (e.key === 'ArrowRight') playback.step(1);
    else if (e.key === 'ArrowLeft') playback.step(-1);
    else if (e.key === 'f') setFs((v) => !v);
    else if (e.key === 'Escape' && fs) setFs(false);
  };

  const toggleLayer = (k: keyof Layers) => setLayers((l) => ({ ...l, [k]: !l[k] }));
  const speed = snap.auto ? 'auto' : (snap.speed as 1 | 0.5 | 0.25);
  const speedIdx = SPEEDS.indexOf(speed);
  const slowed = snap.auto && snap.playing && snap.rate < 0.8;

  return (
    <div ref={root} className={`player ${fs ? 'player-fs' : ''} ${large ? 'player-large' : ''}`} onKeyDown={onKey} tabIndex={-1} role="region" aria-label={title ? `Animation: ${title}` : 'Animation'}>
      <div className="player-stage">
        {mode === '3d' ? (
          <Suspense fallback={<div className="player-loading">{t.viewer.loading}</div>}>
            <Stage3D scene={active} playback={playback} netHeight={netHeight} camera={camera} layers={layers} dark={theme === 'dark'} />
          </Suspense>
        ) : (
          <Stage2D scene={active} playback={playback} netHeight={netHeight} orientation="horizontal" layers={layers} title={title} />
        )}
        {fs && onClose === undefined && (
          <button className="btn icon player-close" onClick={() => setFs(false)} aria-label="Vollbild beenden">
            <Icon name="close" />
          </button>
        )}
        {onClose && (
          <button className="btn icon player-close" onClick={onClose} aria-label={t.common.close}>
            <Icon name="close" />
          </button>
        )}
      </div>

      <div className={`player-caption${wrong ? ' wrong' : ''}`}>
        <div className="caption-top">
          <span className="caption-phase">{wrong ? `✗ ${wrong.label}` : phase}</span>
          {(slowed || snap.speed < 1) && <span className="caption-speed">{slowed ? t.viewer.slow : speedLabel(speed)}</span>}
        </div>
        <div className="caption-text" aria-live="polite">
          {caption && <span key={caption}>{caption}</span>}
        </div>
      </div>

      <div className="player-timeline">
        <input
          type="range"
          min={0}
          max={snap.duration}
          step={0.05}
          value={snap.t}
          onChange={(e) => playback.seek(Number(e.target.value))}
          aria-label="Zeitpunkt"
          aria-valuetext={`${snap.t.toFixed(1)} von ${snap.duration.toFixed(1)} Sekunden`}
        />
        {layers.timing && (
          <div className="player-marks" aria-hidden>
            {marks.map((m, i) => (
              <span key={i} style={{ left: `${(m.t / snap.duration) * 100}%` }} title={m.label} />
            ))}
          </div>
        )}
      </div>

      <div className="player-controls">
        <div className="row">
          <button className="btn icon" onClick={() => playback.step(-1)} aria-label="Einzelschritt zurück">
            <Icon name="stepb" />
          </button>
          <button className="btn icon primary" onClick={() => playback.toggle()} aria-label={snap.playing ? t.viewer.pause : t.viewer.play}>
            <Icon name={snap.playing ? 'pause' : 'play'} />
          </button>
          <button className="btn icon" onClick={() => playback.step(1)} aria-label={t.viewer.step}>
            <Icon name="stepf" />
          </button>
          <button className="btn icon" onClick={() => playback.restart()} aria-label={t.viewer.replay}>
            <Icon name="replay" />
          </button>
          <button className="btn" onClick={() => playback.setSpeed(SPEEDS[(speedIdx + 1) % SPEEDS.length])} aria-label={`${t.viewer.speed} ${speedLabel(speed)}${speed === 'auto' ? `: ${t.viewer.speedAuto}` : ''}`}>
            <Icon name="slow" />
            {speedLabel(speed)}
          </button>
          <span className="muted small badge-num">
            {snap.t.toFixed(1)} / {snap.duration.toFixed(1)} s
          </span>
        </div>
        <div className="row">
          {scene.wrong && (
            <div className="segmented" role="group" aria-label="Vergleich richtig/falsch">
              <button aria-pressed={compare === 'right'} onClick={() => setCompare('right')}>
                ✓ {t.viewer.compareRight}
              </button>
              <button aria-pressed={compare === 'wrong'} onClick={() => setCompare('wrong')}>
                ✗ {t.viewer.compareWrong}
              </button>
            </div>
          )}
          {mode === '3d' && (
            <div className="segmented" role="group" aria-label="Kamera">
              {(
                [
                  ['auto', t.viewer.cameraAuto],
                  ['trainer', t.viewer.cameraTrainer],
                  ['bird', t.viewer.cameraBird],
                  ['player', t.viewer.cameraPlayer],
                  ['free', t.viewer.cameraFree],
                ] as const
              ).map(([k, label]) => (
                <button key={k} aria-pressed={camera === k} onClick={() => setCamera(k)}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <button className="btn" onClick={() => setShowLayers((v) => !v)} aria-expanded={showLayers}>
            <Icon name="layers" /> {t.viewer.layers}
          </button>
          {hasWebGL() && (
            <button className="btn" onClick={() => setMode((m) => (m === '3d' ? '2d' : '3d'))}>
              {mode === '3d' ? '2D' : '3D'}
            </button>
          )}
          <button className="btn icon" onClick={() => setFs((v) => !v)} aria-label={t.viewer.fullscreen}>
            <Icon name={fs ? 'exitfs' : 'fullscreen'} />
          </button>
        </div>
        {showLayers && (
          <div className="row player-layers">
            {(
              [
                ['paths', t.viewer.layerPaths],
                ['ball', t.viewer.layerBall],
                ['zones', t.viewer.layerZones],
                ['view', t.viewer.layerView],
                ['timing', t.viewer.layerTiming],
                ['cues', t.viewer.layerCues],
              ] as const
            ).map(([k, label]) => (
              <button key={k} className="chip" aria-pressed={layers[k]} onClick={() => toggleLayer(k)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
