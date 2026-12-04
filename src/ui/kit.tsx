import { motion, useReducedMotion, type TargetAndTransition } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import bg01 from './assets/bg/bg-01.jpg';
import bg13 from './assets/bg/bg-13.jpg';
import churchSymbol from './assets/brand/church-symbol.png';

export const COLORS = {
  coal: '#272727',
  cream: '#EFEFEA',
  yellow: '#DAB503',
  lavender: '#9691FF',
  red: '#FF4834',
  green: '#95C90D',
} as const;

export type Tone = 'coal' | 'cream';
export type Accent = 'yellow' | 'lavender' | 'red' | 'green';
export const ACCENTS: Accent[] = ['lavender', 'yellow', 'green', 'red'];

const BG: Record<number, string> = { 1: bg01, 13: bg13 };
export const bg = (n: number) => BG[n];
export const LOGO = churchSymbol;

export const spring = { type: 'spring', stiffness: 260, damping: 26 } as const;
export const bouncy = { type: 'spring', stiffness: 420, damping: 18 } as const;
export const n = (x: number) => x.toLocaleString('en-US');

export function fit(text: string, width: number, max: number, min: number, ratio = 0.88): number {
  return Math.round(Math.max(min, Math.min(max, width / Math.max(1, [...text].length * ratio))));
}

export function useCountUp(target: number, active = true, delay = 250): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? target : 0);
  useEffect(() => {
    if (!active || reduce) {
      setValue(reduce ? target : 0);
      return;
    }
    let raf = 0;
    let start: number | undefined;
    const duration = Math.min(1800, 700 + Math.log10(target + 1) * 260);
    const step = (t: number) => {
      start ??= t + delay;
      const p = Math.max(0, Math.min(1, (t - start) / duration));
      setValue(Math.round(target * (1 - (1 - p) ** 4)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, active, reduce, delay]);
  return value;
}

const MAX_STRETCH = 1.3;
export const vy = (y: number) => `calc(${y}px * var(--k, 1))`;

export function Canvas({ tone, image, fill, grain = true, children }: { tone: Tone; image?: string; fill?: string; grain?: boolean; children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ s: 0.35, x: 0, y: 0, h: 1920 });
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const update = (width: number, height: number) => {
      if (!width || !height) return;
      const s = Math.min(width / 1080, height / 1920);
      const h = Math.min(1920 * MAX_STRETCH, Math.max(1920, height / s));
      setBox({ s, x: (width - 1080 * s) / 2, y: Math.max(0, (height - h * s) / 2), h });
    };
    const rect = el.getBoundingClientRect();
    update(rect.width, rect.height);
    const ro = new ResizeObserver(([e]) => update(e!.contentRect.width, e!.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const ink = tone === 'coal' ? COLORS.cream : COLORS.coal;
  const paper = fill ?? (tone === 'coal' ? COLORS.coal : COLORS.cream);
  return (
    <div ref={wrap} className="canvas-wrap" style={{ background: paper }}>
      <div
        className="canvas"
        style={{ height: box.h, transform: `translate(${box.x}px, ${box.y}px) scale(${box.s})`, color: ink, background: paper, '--ink': ink, '--paper': paper, '--k': box.h / 1920 } as CSSProperties}
      >
        {image && (
          <motion.img className="bg" src={image} alt="" initial={{ scale: 1.12, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }} />
        )}
        {children}
        {grain && <div className="grain" aria-hidden="true" />}
        <footer className="foot" data-share-only>
          <img src={churchSymbol} alt="The Church of Jesus Christ of Latter-day Saints" />
          <span>ILE-IFE NIGERIA STAKE YSA · {new Date().getFullYear()}</span>
        </footer>
      </div>
    </div>
  );
}

type RevealKind = 'up' | 'wipe' | 'pop' | 'fade' | 'left' | 'right' | 'drop' | 'tilt';

const VARIANTS: Record<RevealKind, { initial: TargetAndTransition; animate: TargetAndTransition }> = {
  up: { initial: { opacity: 0, y: 90 }, animate: { opacity: 1, y: 0 } },
  left: { initial: { opacity: 0, x: -140 }, animate: { opacity: 1, x: 0 } },
  right: { initial: { opacity: 0, x: 140 }, animate: { opacity: 1, x: 0 } },
  pop: { initial: { opacity: 0, scale: 0.4 }, animate: { opacity: 1, scale: 1 } },
  drop: { initial: { opacity: 0, y: -160, rotate: -6 }, animate: { opacity: 1, y: 0, rotate: 0 } },
  tilt: { initial: { opacity: 0, rotate: 8, scale: 0.8 }, animate: { opacity: 1, rotate: 0, scale: 1 } },
  fade: { initial: { opacity: 0 }, animate: { opacity: 1 } },
  wipe: { initial: { clipPath: 'inset(0 100% 0 0)' }, animate: { clipPath: 'inset(0 0% 0 0)' } },
};

export function At({
  x,
  y,
  w,
  center,
  kind = 'up',
  delay = 0,
  bounce,
  className,
  style,
  children,
}: {
  x?: number;
  y: number;
  w?: number;
  center?: boolean;
  kind?: RevealKind;
  delay?: number;
  bounce?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const v = VARIANTS[kind];
  const pos: CSSProperties = center ? { left: 0, right: 0, top: vy(y), textAlign: 'center' } : { left: x, top: vy(y), width: w };
  const transition = kind === 'wipe' ? { duration: 0.7, ease: [0.65, 0, 0.35, 1] as const, delay } : { ...(bounce ? bouncy : spring), delay };
  return (
    <motion.div className={`at${className ? ` ${className}` : ''}`} style={{ ...pos, ...style }} initial={v.initial} animate={v.animate} transition={transition}>
      {children}
    </motion.div>
  );
}

export function Mark({ children, size, fill = 'var(--ink)', ink = 'var(--paper)', pad = 14, font = 'display' }: { children: ReactNode; size: number; fill?: string; ink?: string; pad?: number; font?: 'display' | 'body' }) {
  return (
    <span className={`mark ${font}`} style={{ fontSize: size, background: fill, color: ink, padding: `0 ${pad}px` }}>
      {children}
    </span>
  );
}

export function Big({ children, size, color, stroke }: { children: ReactNode; size: number; color: string; stroke: string }) {
  return (
    <span className="big" style={{ fontSize: size, color, WebkitTextStroke: `${Math.max(3, size / 80)}px ${stroke}` }}>
      {children}
    </span>
  );
}

export function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return h >>> 0;
}

export function initials(name: string): string {
  const digits = /(\d{3,4})$/.exec(name)?.[1];
  if (name.startsWith('###') && digits) return digits.slice(-2);
  const parts = name.replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  const first = [...(parts[0] ?? '?')];
  return (parts.length > 1 ? first[0]! + [...parts[1]!][0]! : first.slice(0, 2).join('')).toUpperCase();
}

export const accentFor = (name: string): Accent => ACCENTS[hash(name) % ACCENTS.length]!;

export function Avatar({ name, size, border, fill, square }: { name: string; size: number; border?: string; fill?: Accent; square?: boolean }) {
  const color = COLORS[fill ?? accentFor(name)];
  const ring = border ? `${Math.max(4, size / 40)}px solid ${border}` : undefined;
  return (
    <span className="avatar" style={{ width: size, height: size, borderRadius: square ? size * 0.12 : '50%', background: color, border: ring, fontSize: size * 0.36 }} aria-hidden="true">
      <span className="avatar-shine" />
      {initials(name)}
    </span>
  );
}

export function Caption({ headline, body, note, center, delay = 0.45, plain }: { headline: string; body?: string; note?: string; center?: boolean; delay?: number; plain?: boolean }) {
  return (
    <motion.div className="at caption" style={{ left: 70, width: 940, textAlign: center ? 'center' : 'left' }} initial={{ opacity: 0, y: 90 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay }}>
      <h1 className={`cap-h${plain ? ' plain' : ''}`}>
        <span className="hl">{headline}</span>
      </h1>
      {body && (
        <p className={`cap-b${plain ? ' plain' : ''}`}>
          <span className="hl">{body}</span>
        </p>
      )}
      {note && <p className="note" style={{ marginTop: 22 }}>{note}</p>}
    </motion.div>
  );
}

export function Header({ y, text, tone = 'coal', delay = 0.05, size = 52 }: { y: number; text: string; tone?: Tone; delay?: number; size?: number }) {
  const fill = tone === 'coal' ? COLORS.cream : COLORS.coal;
  const ink = tone === 'coal' ? COLORS.coal : COLORS.cream;
  return (
    <At y={y} center kind="wipe" delay={delay}>
      <Mark size={size} fill={fill} ink={ink} pad={22}>
        {text}
      </Mark>
    </At>
  );
}

export function Stagger({ children, delay = 0.2, step = 0.09, className, style }: { children: ReactNode[]; delay?: number; step?: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={className} style={style}>
      {children.map((c, i) => (
        <motion.div key={i} initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: delay + i * step }}>
          {c}
        </motion.div>
      ))}
    </div>
  );
}
