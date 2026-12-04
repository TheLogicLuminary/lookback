import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { RestartIcon } from '@solar-icons/react/linear/restart';
import { VolumeCrossIcon } from '@solar-icons/react/linear/volume-cross';
import { VolumeLoudIcon } from '@solar-icons/react/linear/volume-loud';
import type { Deck } from './deck';
import { shareSlide } from './share';
import { SCROLLABLE, SlideBody } from './slides';

const SONGS = import.meta.glob('./assets/song.{mp3,m4a,ogg,wav}', { eager: true, import: 'default' }) as Record<string, string>;
const SONG = Object.values(SONGS)[0] ?? null;
const SONG_TITLE = import.meta.env.VITE_SONG_TITLE as string | undefined;

const REPO = 'https://github.com/TheLogicLuminary/lookback';
const SLIDE_MS = 7500;

function GitHubMark() {
  return (
    <svg width={21} height={21} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function PlayPauseMark({ paused }: { paused: boolean }) {
  return paused ? (
    <svg width={18} height={18} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M4 2.5v11l9.5-5.5L4 2.5z" />
    </svg>
  ) : (
    <svg width={18} height={18} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="3" y="2.5" width="3.5" height="11" rx="1" />
      <rect x="9.5" y="2.5" width="3.5" height="11" rx="1" />
    </svg>
  );
}
const HOLD_MS = 220;
const SWIPE_PX = 40;
const SCROLL_PX = 8;
const VOLUME = 0.28;
const FADE_MS = 2500;

function fadeIn(a: HTMLAudioElement) {
  a.volume = 0;
  const start = performance.now();
  const step = (t: number) => {
    const p = Math.min(1, (t - start) / FADE_MS);
    a.volume = VOLUME * p * p;
    if (p < 1 && !a.paused) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function useSong() {
  const audio = useMemo(() => {
    if (!SONG) return null;
    const a = new Audio(SONG);
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0;
    return a;
  }, []);
  useEffect(() => () => audio?.pause(), [audio]);
  return audio;
}

export function Player({ deck }: { deck: Deck }) {
  const song = useSong();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(!!song);
  const [playing, setPlaying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const story = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; held: boolean; inScroll: boolean; timer: number } | null>(null);
  const last = deck.chapters.length - 1;
  const chapter = deck.chapters[index]!;
  const lingers = SCROLLABLE.has(chapter.id) || index === last;

  const go = useCallback(
    (to: number) => {
      const next = Math.max(0, Math.min(last, to));
      if (next === index) return;
      setDirection(next > index ? 1 : -1);
      setIndex(next);
    },
    [index, last],
  );

  useEffect(() => {
    if (paused || lingers) return;
    const t = window.setTimeout(() => go(index + 1), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [index, paused, lingers, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(index + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(index - 1);
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [index, go]);

  useEffect(() => {
    if (!song || !soundOn) return;
    const start = () => {
      song.play().then(() => { fadeIn(song); setPlaying(true); }).catch(() => {});
    };
    addEventListener('pointerdown', start, { once: true });
    addEventListener('keydown', start, { once: true });
    return () => {
      removeEventListener('pointerdown', start);
      removeEventListener('keydown', start);
    };
  }, [song, soundOn]);

  const toggleSound = () => {
    if (!song) return;
    if (soundOn) {
      song.pause();
      setPlaying(false);
    } else {
      song.play().then(() => { fadeIn(song); setPlaying(true); }).catch(() => {});
    }
    setSoundOn(!soundOn);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [data-jump]')) return;
    const inScroll = !!target.closest('[data-scroll]');
    const timer = window.setTimeout(() => {
      if (!press.current) return;
      press.current.held = true;
      if (!inScroll) setPaused(true);
    }, HOLD_MS);
    press.current = { x: e.clientX, y: e.clientY, held: false, inScroll, timer };
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    window.clearTimeout(p.timer);
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (p.held) return p.inScroll ? undefined : setPaused(false);
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) return go(index + (dx < 0 ? 1 : -1));
    if (!p.inScroll && dy < -SWIPE_PX * 1.5 && Math.abs(dy) > Math.abs(dx)) return go(index + 1);
    if (p.inScroll && Math.abs(dy) > SCROLL_PX) return;
    const rect = e.currentTarget.getBoundingClientRect();
    go(e.clientX - rect.left < rect.width * 0.3 ? index - 1 : index + 1);
  };

  const onPointerCancel = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };

  const share = async () => {
    setPaused(true);
    setToast('Making your image…');
    const r = await shareSlide(story.current, deck.groupName ?? 'Lookback', index + 1);
    setToast(r === 'saved' ? 'Saved. Post it and tag the group.' : r === 'failed' ? 'Could not make the image. Screenshot it instead.' : null);
    window.setTimeout(() => setToast(null), 2600);
  };

  const progressStyle = { '--dur': `${SLIDE_MS}ms`, '--state': paused ? 'paused' : 'running' } as CSSProperties;

  return (
    <MotionConfig reducedMotion="user">
      <main className="stage">
        <div
          ref={story}
          className="story"
          role="group"
          aria-roledescription="story"
          aria-label={`${deck.groupName ?? 'Group'} Lookback, slide ${index + 1} of ${last + 1}`}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            <motion.section
              key={index}
              className="slide"
              initial={{ opacity: 0, scale: 1.06, filter: 'blur(14px)', y: direction * 60 }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', y: 0 }}
              exit={{ opacity: 0, scale: 0.94, filter: 'blur(10px)', y: direction * -60 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              aria-live="polite"
            >
              <SlideBody chapter={chapter} groupName={deck.groupName} />
            </motion.section>
          </AnimatePresence>

          <div className="progress" style={progressStyle} role="tablist" aria-label="Jump to slide">
            {deck.chapters.map((_, i) => (
              <button
                key={i}
                type="button"
                data-jump
                className={i < index ? 'done' : i === index ? (lingers || paused ? 'now held' : 'now') : undefined}
                onClick={() => go(i)}
                aria-label={`Slide ${i + 1} of ${last + 1}`}
                aria-selected={i === index}
                role="tab"
              >
                <i key={i === index ? `now-${index}` : i} />
              </button>
            ))}
          </div>

          <div className="topbar">
            <span className="nowplaying">
              {playing && (
                <span className="eq on" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
              <b>{(playing && SONG_TITLE) || deck.groupName || 'Ile-Ife Stake YSA Wrapped'}</b>
              <span className="slide-count">
                {index + 1}/{last + 1}
              </span>
            </span>
            <span className="topbar-end">
              <button className="round" type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Resume slides' : 'Pause slides'}>
                <PlayPauseMark paused={paused} />
              </button>
              <a className="round" href={REPO} target="_blank" rel="noreferrer" aria-label="View YSA Lookback on GitHub">
                <GitHubMark />
              </a>
              <button className="round" type="button" onClick={toggleSound} disabled={!song} aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}>
                {soundOn && song ? <VolumeLoudIcon size={22} /> : <VolumeCrossIcon size={22} />}
              </button>
            </span>
          </div>

          <div className="bottombar">
            {index === last ? (
              <div className="end-actions">
                <button className="pill" type="button" onClick={share}>
                  Share this story
                </button>
                <button className="pill dark" type="button" onClick={() => go(0)}>
                  <RestartIcon size={18} /> Again
                </button>
              </div>
            ) : (
              <button className="pill" type="button" onClick={share}>
                Share this story
              </button>
            )}
          </div>

          {toast && (
            <p className="toast" role="status">
              {toast}
            </p>
          )}
          {index === 0 && <p className="hint">Tap or swipe · hold to pause</p>}
        </div>
      </main>
    </MotionConfig>
  );
}
