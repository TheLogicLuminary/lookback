import { motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import ellipses from './assets/ellipses.svg';
import type { Chapter, ChapterDataMap, Person } from '../engine/story/build';
import type { Board } from '../engine/story/boards';
import type { ChapterId } from '../engine/story/ids';
import { vy, At, Avatar, Big, bg, bouncy, Canvas, Caption, COLORS, fit, Header, LOGO, Mark, n, spring, useCountUp, type Accent, type Tone } from './kit';

export interface SlideProps<K extends ChapterId> {
  data: ChapterDataMap[K];
  caption: Chapter['caption'];
  groupName: string | null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hourLabel = (h: number) => (h === 0 ? '12AM' : h === 12 ? '12PM' : h < 12 ? `${h}AM` : `${h - 12}PM`);
const dayParts = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  return { day: d.getUTCDate(), month: MONTHS[d.getUTCMonth()]!.toUpperCase() };
};
const shortDate = (date: string) => {
  const p = dayParts(date);
  return `${p.day} ${p.month}`;
};
const pct = (x: number) => `${Math.round(x * 100)}%`;

function Rows({ rows, y, tone, gap = 150, size = 120, delay = 0.25 }: { rows: { name: string; line: string; count?: string }[]; y: number; tone: Tone; gap?: number; size?: number; delay?: number }) {
  return (
    <>
      {rows.map((r, i) => (
        <At key={r.name + i} x={70} y={y + i * gap} w={940} kind="left" delay={delay + i * 0.08}>
          <div className="row">
            <span className="rank">{i + 1}</span>
            <Avatar name={r.name} size={size} border={tone === 'coal' ? COLORS.cream : COLORS.coal} />
            <div className="row-name">
              <b>{r.name}</b>
              <span>{r.line}</span>
            </div>
            {r.count && <span className="row-count">{r.count}</span>}
          </div>
        </At>
      ))}
    </>
  );
}

function Cover({ data, caption }: SlideProps<'cover'>) {
  const messages = useCountUp(data.messages);
  const year = String(data.year ?? new Date().getFullYear());
  const name = data.groupName ?? 'The Group Chat';
  return (
    <Canvas tone="coal" image={bg(1)}>
      <At x={0} y={0} kind="fade" style={{ width: 265, height: 1060, background: COLORS.coal }}>
        <span />
      </At>
      <At x={18} y={220} kind="left" delay={0.25}>
        <div className="vyear">
          <Big size={232} color={COLORS.lavender} stroke={COLORS.coal}>
            {year}
          </Big>
        </div>
      </At>
      <At x={70} y={1060} kind="pop" delay={0.4} bounce>
        <img
          src={LOGO}
          alt="The Church of Jesus Christ of Latter-day Saints"
          style={{ height: 204, width: 'auto', objectFit: 'contain', display: 'block', filter: 'drop-shadow(0 8px 24px rgb(0 0 0 / 0.35))' }}
        />
      </At>
      <At x={210} y={1114} kind="up" delay={0.45}>
        <span className="eyebrow">Ile-Ife Nigeria Stake</span>
        <br />
        <span className="eyebrow">YSA Wrapped</span>
      </At>
      <At x={70} y={1272} w={940} kind="up" delay={0.55}>
        <div className="display" style={{ fontSize: fit(name, 940, 120, 60, 0.78), lineHeight: 1.06 }}>
          {name}
        </div>
      </At>
      <At x={70} y={1418} w={940} kind="up" delay={0.7}>
        <div className="stat-row">
          <div>
            <b style={{ color: COLORS.lavender }}>{n(messages)}</b>
            <span>Messages</span>
          </div>
          <div>
            <b>{n(data.members)}</b>
            <span>People talked</span>
          </div>
        </div>
      </At>
      <At x={70} y={1560} w={940} kind="fade" delay={1}>
        <p className="cap-b plain" style={{ marginTop: 0, opacity: 0.85 }}>
          {caption.headline}
        </p>
      </At>
    </Canvas>
  );
}

function BigNumber({ data, caption }: SlideProps<'big-number'>) {
  const v = useCountUp(data.messages, true, 400);
  const text = n(data.messages);
  return (
    <Canvas tone="coal">
      <At y={560} center kind="up" delay={0.1}>
        <span className="display" style={{ fontSize: 66 }}>
          {caption.headline}
        </span>
      </At>
      <At y={690} center kind="pop" delay={0.3} bounce>
        <Big size={fit(text, 1040, 330, 150, 0.78)} color={COLORS.lavender} stroke={COLORS.cream}>
          {n(v)}
        </Big>
      </At>
      <At x={110} y={1100} w={860} kind="up" delay={0.9} style={{ textAlign: 'center' }}>
        <p className="cap-b plain" style={{ fontSize: 40 }}>
          {caption.body}
        </p>
        <p className="note" style={{ marginTop: 40 }}>
          About {n(data.perDay)} a day, every day, for {n(data.days)} days
        </p>
      </At>
    </Canvas>
  );
}

function HeadlineAct({ data, caption }: SlideProps<'headline-act'>) {
  const count = useCountUp(data.count, true, 500);
  const d = dayParts(data.date);
  return (
    <Canvas tone="cream" image={bg(13)}>
      <Header y={330} text="The day the group broke" tone="cream" />
      <At y={470} center kind="drop" delay={0.25} bounce>
        <Big size={560} color={COLORS.yellow} stroke={COLORS.coal}>
          {d.day}
        </Big>
      </At>
      <At y={960} center kind="wipe" delay={0.55}>
        <Mark size={96} fill={COLORS.coal} ink={COLORS.cream} pad={24}>
          {d.month}
        </Mark>
      </At>
      <At y={1130} center kind="up" delay={0.7}>
        <span className="num" style={{ fontSize: 90 }}>
          {n(count)}
        </span>
        <span className="label">messages in a few hours · {n(data.members)} people typing</span>
      </At>
      <Caption headline={caption.headline} body={caption.body} center delay={0.9} />
    </Canvas>
  );
}

function BreakingNews({ data, caption }: SlideProps<'breaking-news'>) {
  return (
    <Canvas tone="coal" fill={COLORS.red}>
      <At x={0} y={245} kind="fade" style={{ left: -120, right: -120 }}>
        <div className="tape" style={{ position: 'relative', left: 0, right: 0, transform: 'rotate(-4deg)', background: COLORS.coal, color: COLORS.cream, height: 96, fontSize: 46 }}>
          <span>BREAKING NEWS · BREAKING NEWS · BREAKING NEWS · BREAKING NEWS · BREAKING NEWS · BREAKING NEWS · </span>
        </div>
      </At>
      <At x={70} y={395} w={940} kind="up" delay={0.15}>
        <div className="display" style={{ fontSize: 64, lineHeight: 1.1, color: COLORS.cream, marginBottom: 24 }}>
          {caption.headline}
        </div>
        <div style={{ color: COLORS.cream }}>
          {data.items.map((it, i) => (
            <motion.div key={it.date} className="ticker-item" initial={{ opacity: 0, x: 120 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.35 + i * 0.12 }}>
              <span className="date">{shortDate(it.date)}</span>
              <div>
                <b>{it.topic ?? `${n(it.members)} people typing at once`}</b>
                <span>{n(it.count)} messages in a few hours</span>
              </div>
            </motion.div>
          ))}
        </div>
      </At>
      <At x={70} y={1465} w={940} kind="up" delay={1}>
        <p className="cap-b plain" style={{ color: COLORS.cream, marginTop: 0 }}>
          {caption.body}
        </p>
      </At>
    </Canvas>
  );
}

function MoodSwings({ data, caption }: SlideProps<'exam-season'>) {
  const max = Math.max(...data.months.map((m) => m.count));
  return (
    <Canvas tone="cream">
      <Header y={450} text="Mood swings" tone="cream" />
      <At x={70} y={590} w={940} kind="fade" delay={0.1}>
        <div className="bars" style={{ height: 620 }}>
          {data.months.map((m, i) => {
            const hot = m.key === data.peak;
            const cold = m.key === data.quiet;
            return (
              <div key={m.key}>
                <small>{n(Math.round(m.count / 100) / 10)}k</small>
                <motion.i
                  className={m.partial ? 'partial' : undefined}
                  style={{ height: `${(m.count / max) * 82}%`, background: hot ? COLORS.red : cold ? COLORS.lavender : COLORS.coal }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ ...bouncy, delay: 0.25 + i * 0.06 }}
                />
                <span>{MONTHS[Number(m.key.slice(5)) - 1]}</span>
              </div>
            );
          })}
        </div>
      </At>
      <Caption headline={caption.headline} body={caption.body} delay={0.8} />
    </Canvas>
  );
}

function Clock({ data, caption }: SlideProps<'clock'>) {
  const max = Math.max(...data.hours);
  const R = 170;
  return (
    <Canvas tone="coal">
      <Header y={245} text="The group clock" />
      <At x={40} y={310} kind="pop" delay={0.15}>
        <svg width={1000} height={880} viewBox="-500 -440 1000 880">
          <circle r={R - 10} fill={COLORS.cream} />
          <text y={-20} textAnchor="middle" fontFamily="var(--display)" fontSize={hourLabel(data.peakHour).length > 3 ? 74 : 92} fill={COLORS.coal}>
            {hourLabel(data.peakHour)}
          </text>
          <text y={48} textAnchor="middle" fontFamily="var(--text)" fontWeight={800} fontSize={30} fill={COLORS.coal} letterSpacing={3}>
            PEAK HOUR
          </text>
          {data.hours.map((h, i) => {
            const len = 30 + (h / max) * 190;
            const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
            const peak = i === data.peakHour;
            return (
              <motion.line
                key={i}
                x1={Math.cos(a) * R}
                y1={Math.sin(a) * R}
                x2={Math.cos(a) * (R + len)}
                y2={Math.sin(a) * (R + len)}
                stroke={peak ? COLORS.yellow : i < 5 ? COLORS.lavender : COLORS.cream}
                strokeWidth={34}
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.7, delay: 0.3 + i * 0.03, ease: [0.16, 1, 0.3, 1] }}
              />
            );
          })}
          {[0, 6, 12, 18].map((h) => {
            const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
            return (
              <text key={h} x={Math.cos(a) * 450} y={Math.sin(a) * 400 + 10} textAnchor="middle" fontFamily="var(--text)" fontWeight={800} fontSize={30} fill={COLORS.cream} opacity={0.7}>
                {hourLabel(h)}
              </text>
            );
          })}
        </svg>
      </At>
      <At x={70} y={1235} w={940} kind="up" delay={0.9}>
        <div style={{ display: 'flex', gap: 12 }}>
          {DAYS.map((d, i) => (
            <span key={d} style={{ flex: 1, textAlign: 'center', padding: '16px 0', fontWeight: 800, fontSize: 30, borderRadius: 999, background: i === data.peakDay ? COLORS.yellow : 'transparent', color: i === data.peakDay ? COLORS.coal : COLORS.cream, border: `3px solid ${i === data.peakDay ? COLORS.yellow : COLORS.cream}` }}>
              {d}
            </span>
          ))}
        </div>
      </At>
      <Caption headline={caption.headline} body={caption.body} delay={1} />
    </Canvas>
  );
}

function WrapCard({ card, total, depth }: { card: ChapterDataMap['main-characters']['cards'][number]; total: number; depth: number }) {
  const size = fit(card.name, 600, 120, 60, 0.82);
  return (
    <motion.div
      className="wcard"
      initial={false}
      animate={{ x: depth * 22, y: depth * 26, scale: 1 - depth * 0.03, opacity: depth > 3 ? 0 : 1, rotate: depth === 0 ? 0 : depth % 2 ? 1.5 : -1.5 }}
      exit={{ x: 900, rotate: 18, opacity: 0, transition: { duration: 0.45, ease: [0.4, 0, 1, 1] } }}
      transition={spring}
      style={{ zIndex: total - depth }}
    >
      <div className="wcard-holo" />
      <div className="wcard-face">
        <div style={{ alignSelf: 'center', marginTop: 10 }}>
          <Avatar name={card.name} size={350} border="rgb(255 255 255 / 0.9)" />
        </div>
        <div className="wcard-name" style={{ fontSize: size }}>
          {card.name}
        </div>
        {card.award && <div className="wcard-award">{card.award}</div>}
        <div className="wcard-stats">
          <div>
            <span>Messages</span>
            <b>{n(card.messages)}</b>
          </div>
          <div>
            <span>Of the chat</span>
            <b>{pct(card.share)}</b>
          </div>
          {card.peakHour !== null && (
            <div>
              <span>Peak</span>
              <b>{hourLabel(card.peakHour)}</b>
            </div>
          )}
        </div>
      </div>
      <div className="wcard-tab">
        <span className="display">ILE-IFE YSA WRAPPED</span>
        <span>No. {card.rank} main character</span>
      </div>
    </motion.div>
  );
}

function MainCharacters({ data, caption }: SlideProps<'main-characters'>) {
  const [top, setTop] = useState(data.cards.length - 1);
  useEffect(() => {
    if (top === 0) return;
    const t = window.setTimeout(() => setTop((x) => x - 1), top === data.cards.length - 1 ? 1600 : 1250);
    return () => window.clearTimeout(t);
  }, [top, data.cards.length]);
  const showing = data.cards.slice(0, top + 1);
  return (
    <Canvas tone="coal" fill="#1b1830">
      <div className="at" style={{ inset: 0, background: 'radial-gradient(90% 60% at 50% 30%, #5b4bd6 0%, #2a2160 45%, #141221 100%)' }} />
      <At y={205} center kind="pop" delay={0.1}>
        <span className="display" style={{ fontSize: 66, color: COLORS.lavender }}>
          #{top + 1}
        </span>
      </At>
      <div className="card-stack">
        {showing.map((c) => (
          <WrapCard key={c.name} card={c} total={data.cards.length} depth={top - c.rank + 1} />
        )).reverse()}
      </div>
      <Caption headline={caption.headline} body={caption.body} center delay={1.2} plain />
    </Canvas>
  );
}

function Confetti({ colors = [COLORS.yellow, COLORS.lavender, COLORS.red, COLORS.green, COLORS.cream] }: { colors?: string[] }) {
  const pieces = Array.from({ length: 24 }, (_, i) => ({
    x: ((i * 47 + 19) % 96) + 2,
    delay: (i % 8) * 0.14,
    size: 14 + (i % 4) * 6,
    rot: (i * 53) % 360,
    drift: ((i % 5) - 2) * 34,
    color: colors[i % colors.length]!,
  }));
  return (
    <div className="confetti" aria-hidden="true" data-noshare>
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          style={{ left: `${p.x}%`, width: p.size, height: p.size * 0.55, background: p.color }}
          initial={{ y: -60, x: 0, rotate: p.rot, opacity: 0 }}
          animate={{ y: 1960, x: p.drift, rotate: p.rot + 320, opacity: [0, 0.95, 0.95, 0] }}
          transition={{ duration: 4.4 + (i % 4) * 0.6, delay: p.delay, repeat: Infinity, repeatDelay: 1.6, ease: 'linear' }}
        />
      ))}
    </div>
  );
}

function Queens({ data, caption }: SlideProps<'queens'>) {
  return (
    <Canvas tone="cream">
      <Header y={330} text="Sisters of the group" tone="cream" />
      <Rows tone="cream" y={480} rows={data.rows.map((r) => ({ name: r.name, line: `${n(r.count)} messages` }))} />
      <Caption headline={caption.headline} body={caption.body} />
    </Canvas>
  );
}

function BirthdaySquad({ data, caption }: SlideProps<'birthday-squad'>) {
  const total = useCountUp(data.total, true, 350);
  return (
    <Canvas tone="coal" fill="#1b152a">
      <div className="at" style={{ inset: 0, background: 'radial-gradient(95% 50% at 50% 18%, #4b2d7f 0%, #24193d 50%, #151022 100%)' }} />
      <Confetti />
      <Header y={225} text="The Birthday Squad" />
      <At y={335} center kind="pop" delay={0.2} bounce>
        <Big size={190} color={COLORS.yellow} stroke={COLORS.cream}>
          {n(total)}
        </Big>
        <span className="label" style={{ marginTop: 12 }}>
          🎂 Happy Birthday wishes 🎉
        </span>
      </At>
      <Rows tone="coal" y={615} gap={140} size={102} delay={0.35} rows={data.rows.slice(0, 5).map((r) => ({ name: r.name, line: `${n(r.count)} birthday wishes` }))} />
      <Caption headline={caption.headline} body={caption.body} delay={0.9} plain />
    </Canvas>
  );
}

function PairRow({ a, b, line, i, accent }: { a: string; b: string; line: string; i: number; accent: Accent }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...bouncy, delay: 0.3 + i * 0.12 }} style={{ display: 'flex', alignItems: 'center', gap: 28, padding: '20px 0', borderBottom: '3px solid currentColor' }}>
      <div className="poster-face">
        <Avatar name={a} size={102} border={COLORS.cream} />
        <Avatar name={b} size={102} border={COLORS.cream} />
      </div>
      <div className="row-name">
        <b style={{ fontSize: 34 }}>
          {a} <span style={{ color: COLORS[accent] }}>&amp;</span> {b}
        </b>
        <span>{line}</span>
      </div>
    </motion.div>
  );
}

function Couples({ data, caption }: SlideProps<'couples'>) {
  const top = data.pairs[0]!;
  return (
    <Canvas tone="coal">
      <Header y={235} text="Best chat duos" />
      <At y={355} center kind="pop" delay={0.15} bounce>
        <div style={{ display: 'inline-flex', alignItems: 'center' }}>
          <Avatar name={top.a} size={240} border={COLORS.cream} />
          <motion.span className="display pulse" style={{ fontSize: 112, color: COLORS.yellow, margin: '0 -18px', zIndex: 2 }}>
            &amp;
          </motion.span>
          <Avatar name={top.b} size={240} border={COLORS.cream} />
        </div>
      </At>
      <At x={70} y={645} w={940} kind="fade">
        {data.pairs.slice(1, 4).map((p, i) => (
          <PairRow key={p.a + p.b} a={p.a} b={p.b} line={`${n(p.count)} quick replies`} i={i} accent="yellow" />
        ))}
      </At>
      <Caption headline={caption.headline} body={caption.body} delay={0.9} />
    </Canvas>
  );
}

function Beef({ data, caption }: SlideProps<'beef'>) {
  return (
    <Canvas tone="coal" fill={COLORS.coal}>
      <div className="tape" style={{ top: vy(220), transform: 'rotate(3deg)' }}>
        <span>FRIENDLY DEBATE · ROUND 1 · SPEAK UP · FRIENDLY DEBATE · ROUND 2 · SPEAK UP · FRIENDLY DEBATE · </span>
      </div>
      <At x={70} y={420} w={940} kind="fade">
        {data.pairs.slice(0, 3).map((p, i) => (
          <motion.div key={p.a + p.b} initial={{ opacity: 0, x: i % 2 ? 200 : -200 }} animate={{ opacity: 1, x: 0 }} transition={{ ...bouncy, delay: 0.25 + i * 0.15 }} style={{ padding: '26px 0', borderBottom: `3px solid ${COLORS.cream}` }}>
            <div className="vs">
              <div className="vs-side">
                <Avatar name={p.a} size={i === 0 ? 170 : 110} border={COLORS.cream} />
                <b>{p.a}</b>
              </div>
              <span className="vs-mid">VS</span>
              <div className="vs-side">
                <Avatar name={p.b} size={i === 0 ? 170 : 110} border={COLORS.cream} />
                <b>{p.b}</b>
              </div>
            </div>
            <div style={{ textAlign: 'center', marginTop: 10, fontWeight: 800, fontSize: 30, color: COLORS.yellow }}>
              {n(p.count)} rounds{p.longest ? ` · longest ${p.longest} messages back to back` : ''}
            </div>
          </motion.div>
        ))}
      </At>
      <Caption headline={caption.headline} body={caption.body} delay={1} />
    </Canvas>
  );
}

function RealOracle({ data, caption }: SlideProps<'real-oracle'>) {
  const ratio = useCountUp(Math.round(data.ratio * 100), true, 700);
  return (
    <Canvas tone="coal" fill={COLORS.coal}>
      <img className="at spin" src={ellipses} alt="" style={{ left: 181, top: vy(-410), width: 718, opacity: 0.9 }} />
      <At x={290} y={245} kind="pop" delay={0.1} bounce>
        <Avatar name={data.name} size={500} border={COLORS.cream} />
      </At>
      <At x={47} y={725} kind="up" delay={0.4}>
        <div className="namebox" style={{ width: 986, background: COLORS.coal, color: COLORS.cream, borderColor: COLORS.cream }}>
          <span className="display" style={{ fontSize: 40 }}>
            When they speak, we listen
          </span>
          <span className="display" style={{ fontSize: fit(data.name, 860, 96, 52, 0.8) }}>
            {data.name}
          </span>
        </div>
        <div style={{ textAlign: 'center', marginTop: 32 }}>
          <span className="label">of their messages got a reply</span>
          <span className="num" style={{ fontSize: 152, color: COLORS.lavender }}>
            {ratio}%
          </span>
        </div>
        <p className="cap-b plain" style={{ textAlign: 'center', padding: '0 40px', marginTop: 18 }}>
          {caption.body}
        </p>
        <p className="note" style={{ textAlign: 'center', marginTop: 18, lineHeight: 1.4, padding: '0 30px' }}>
          Runners up: {data.runners.map((r) => `${r.name} ${pct(r.ratio)}`).join(' · ')}
        </p>
      </At>
    </Canvas>
  );
}

function Tribes({ data, caption }: SlideProps<'tribes'>) {
  const list = data.tribes.slice(0, 5);
  const gap = list.length >= 5 ? 190 : 230;
  return (
    <Canvas tone="cream">
      <At x={70} y={215} w={940} kind="up" style={{ textAlign: 'center' }}>
        <span className="display" style={{ fontSize: fit(caption.headline, 900, 52, 38, 0.78) }}>
          {caption.headline}
        </span>
      </At>
      {list.map((t, i) => (
        <At key={t.name} x={70} y={335 + i * gap} w={940} kind="left" delay={0.2 + i * 0.12}>
          <div style={{ display: 'flex', gap: 22, alignItems: 'flex-start' }}>
            <span className="display" style={{ fontSize: 54, minWidth: 50 }}>
              {i + 1}
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0, flex: 1 }}>
              <div>
                <Mark size={fit(t.name, 820, 62, 38, 0.78)} fill={COLORS.coal} ink={COLORS.cream} pad={14}>
                  {t.name}
                </Mark>
              </div>
              <div className="tribe">
                <div className="tribe-faces">
                  {t.members.slice(0, 4).map((m) => (
                    <Avatar key={m} name={m} size={60} border={COLORS.cream} />
                  ))}
                </div>
                <span style={{ fontWeight: 700, fontSize: 24, lineHeight: 1.3 }}>{t.members.slice(0, 4).join(', ')}</span>
              </div>
            </div>
          </div>
        </At>
      ))}
      <At x={70} y={1450} w={940} kind="up" delay={0.9}>
        <p className="cap-b" style={{ marginTop: 0 }}>
          <span className="hl">{caption.body}</span>
        </p>
      </At>
    </Canvas>
  );
}

function Market({ data, caption }: SlideProps<'market'>) {
  return (
    <Canvas tone="coal" fill={COLORS.yellow}>
      <div className="tape" style={{ top: vy(220), transform: 'rotate(-3deg)', background: COLORS.coal, color: COLORS.yellow }}>
        <span>YSA MARKETPLACE · DM FOR PRICE · SUPPORT LOCAL · YSA MARKETPLACE · DM FOR PRICE · SUPPORT LOCAL · </span>
      </div>
      <At x={70} y={410} w={940} kind="up" delay={0.1}>
        <div className="display" style={{ fontSize: 72, color: COLORS.coal }}>
          {caption.headline}
        </div>
      </At>
      {data.sellers.slice(0, 5).map((s, i) => (
        <At key={s.name} x={70 + (i % 2) * 40} y={580 + i * 165} w={900} kind={i % 2 ? 'right' : 'left'} delay={0.3 + i * 0.12} bounce>
          <div className="tag" style={{ transform: `rotate(${i % 2 ? 1.5 : -1.5}deg)` }}>
            <Avatar name={s.name} size={96} />
            <div className="row-name">
              <b style={{ fontSize: 40 }}>{s.name}</b>
              <span>{s.sells ? `Sells ${s.sells}` : 'Sells something, DM to find out'}</span>
            </div>
            <span className="row-count">{n(s.posts)}</span>
          </div>
        </At>
      ))}
      <At x={70} y={1420} w={940} kind="up" delay={1}>
        <p className="cap-b plain" style={{ color: COLORS.coal }}>
          {caption.body}
        </p>
      </At>
    </Canvas>
  );
}

function Customers({ data, caption }: SlideProps<'customers'>) {
  return (
    <Canvas tone="coal">
      <Header y={260} text="How much? (never buys)" />
      {data.rows.map((r, i) => (
        <At key={r.name} x={i % 2 ? 230 : 70} y={420 + i * 170} kind={i % 2 ? 'right' : 'left'} delay={0.25 + i * 0.12} bounce>
          <div className="bubble">
            <Avatar name={r.name} size={90} />
            <div>
              <b>"How much?"</b>
              <br />
              <span>
                {r.name} · {n(r.count)} times
              </span>
            </div>
          </div>
        </At>
      ))}
      <Caption headline={caption.headline} body={caption.body} delay={1} />
    </Canvas>
  );
}

function Column({ title, rows, x, delay, unit }: { title: string; rows: Person[]; x: number; delay: number; unit: string }) {
  return (
    <At x={x} y={385} w={460} kind="up" delay={delay}>
      <span className="label" style={{ marginBottom: 20 }}>
        {title}
      </span>
      {rows.slice(0, 5).map((r, i) => (
        <motion.div key={r.name} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: delay + 0.1 + i * 0.07 }} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '16px 0' }}>
          <span className="display" style={{ fontSize: 34, minWidth: 28 }}>
            {i + 1}
          </span>
          <Avatar name={r.name} size={72} />
          <div className="row-name">
            <b style={{ fontSize: 28, lineHeight: 1.16 }}>{r.name}</b>
            <span style={{ fontSize: 24 }}>
              {n(r.count)} {unit}
            </span>
          </div>
        </motion.div>
      ))}
    </At>
  );
}

function AskAndAnswer({ data, caption }: SlideProps<'ask-and-answer'>) {
  return (
    <Canvas tone="cream">
      <Header y={240} text="The YSA help desk" tone="cream" />
      <Column title="Asked the most" rows={data.askers} x={60} delay={0.2} unit="questions" />
      <Column title="Answered the most" rows={data.answerers} x={560} delay={0.4} unit="answers" />
      <Caption headline={caption.headline} body={caption.body} delay={0.9} />
    </Canvas>
  );
}

function ThePlug({ data, caption }: SlideProps<'the-plug'>) {
  return (
    <Canvas tone="coal">
      <Header y={245} text="The plug" />
      <Rows tone="coal" y={385} gap={136} size={98} rows={data.rows.slice(0, 5).map((r) => ({ name: r.name, line: `${n(r.count)} links shared` }))} />
      <At x={70} y={1115} w={940} kind="fade" delay={0.8}>
        <span className="note" style={{ display: 'block', lineHeight: 1.4 }}>
          Most shared: {data.domains.slice(0, 3).map((d) => d.name).join(' · ')}
        </span>
      </At>
      <Caption headline={caption.headline} body={caption.body} delay={0.9} />
    </Canvas>
  );
}

function ChannelLord({ data, caption }: SlideProps<'channel-lord'>) {
  const lord = data.rows[0]!;
  const count = useCountUp(lord.count, true, 600);
  const dots = Math.min(12, Math.max(3, lord.channels));
  const R = 290;
  const rest = data.rows.slice(1).map((r) => `${r.name} ${n(r.count)}`).join(' · ');
  return (
    <Canvas tone="coal">
      <Header y={250} text="The Channel Champ" />
      <At x={190} y={380} kind="pop" delay={0.15}>
        <div style={{ position: 'relative', width: 700, height: 700 }}>
          <div className="spin" style={{ position: 'absolute', inset: 0, animationDuration: '26s' }}>
            {Array.from({ length: dots }, (_, i) => {
              const a = (i / dots) * Math.PI * 2 - Math.PI / 2;
              return (
                <motion.span
                  key={i}
                  className="follow-dot"
                  style={{ left: 350 + Math.cos(a) * R - 60, top: 350 + Math.sin(a) * R - 60 }}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ ...bouncy, delay: 0.5 + i * 0.08 }}
                >
                  +
                </motion.span>
              );
            })}
          </div>
          <div style={{ position: 'absolute', left: 170, top: 170 }}>
            <Avatar name={lord.name} size={360} border={COLORS.green} />
          </div>
          <motion.span className="crown" initial={{ y: -200, rotate: -30, opacity: 0 }} animate={{ y: 0, rotate: -12, opacity: 1 }} transition={{ ...bouncy, delay: 0.9 }}>
            👑
          </motion.span>
        </div>
      </At>
      <At y={1100} center kind="up" delay={0.4}>
        <span className="num" style={{ fontSize: 190, color: COLORS.green }}>
          {n(count)}
        </span>
        <span className="label">
          channel links · {n(lord.channels)} different channels
        </span>
      </At>
      <Caption headline={caption.headline} body={caption.body} delay={1} note={rest ? `Other top channel sharers: ${rest}` : undefined} />
    </Canvas>
  );
}

function Ghosts({ data, caption }: SlideProps<'ghosts'>) {
  const silent = useCountUp(data.silent, true, 500);
  return (
    <Canvas tone="coal">
      <At y={560} center kind="pop" delay={0.2}>
        <div className="ghost">
          <svg width={300} height={340} viewBox="0 0 100 114">
            <path d="M50 4C26 4 10 22 10 46v62l12-10 10 10 9-10 9 10 9-10 9 10 10-10 12 10V46C90 22 74 4 50 4Z" fill={COLORS.cream} />
            <ellipse cx="37" cy="46" rx="7" ry="10" fill={COLORS.coal} />
            <ellipse cx="63" cy="46" rx="7" ry="10" fill={COLORS.coal} />
          </svg>
        </div>
      </At>
      <At y={930} center kind="up" delay={0.4}>
        <Big size={260} color={COLORS.lavender} stroke={COLORS.cream}>
          {n(silent)}
        </Big>
        <span className="label">joined this year, never typed a word</span>
      </At>
      <At x={70} y={1270} w={940} kind="up" delay={0.7}>
        <div className="stat-row" style={{ justifyContent: 'center' }}>
          <div>
            <b>{n(data.joined)}</b>
            <span>Joined</span>
          </div>
          <div>
            <b>{n(data.left)}</b>
            <span>Left or removed</span>
          </div>
        </div>
      </At>
      <Caption headline={caption.headline} body={caption.body} center delay={0.9} />
    </Canvas>
  );
}

function Deleted({ data, caption }: SlideProps<'deleted'>) {
  return (
    <Canvas tone="coal" fill={COLORS.coal}>
      <div className="tape" style={{ top: vy(225), transform: 'rotate(-5deg)', height: 92, fontSize: 46 }}>
        <span>WAIT A MINUTE · WE SAW THAT · WAIT A MINUTE · WE SAW THAT · WAIT A MINUTE · WE SAW THAT · </span>
      </div>
      <div className="tape" style={{ top: vy(1125), transform: 'rotate(4deg)', height: 92, fontSize: 46 }}>
        <span>FAST FINGERS · QUICK REPENTANCE · FAST FINGERS · QUICK REPENTANCE · FAST FINGERS · QUICK REPENTANCE · </span>
      </div>
      <At x={70} y={395} w={940} kind="up" delay={0.1}>
        <div className="stat-row">
          <div>
            <b style={{ fontSize: 120, color: COLORS.red }}>{n(data.total)}</b>
            <span>Deleted</span>
          </div>
          <div>
            <b style={{ fontSize: 120, color: COLORS.yellow }}>{n(data.edited)}</b>
            <span>Edited</span>
          </div>
        </div>
      </At>
      <At x={70} y={635} w={940} kind="fade" delay={0.3}>
        <span className="label" style={{ marginBottom: 10 }}>
          Most wanted
        </span>
        {data.rows.slice(0, 3).map((r, i) => (
          <motion.div key={r.name} className="row" initial={{ opacity: 0, x: -80 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.45 + i * 0.1 }} style={{ padding: '14px 0' }}>
            <span className="rank" style={{ fontSize: 44 }}>
              {i + 1}
            </span>
            <Avatar name={r.name} size={92} border={COLORS.cream} />
            <div className="row-name">
              <b style={{ fontSize: 38 }}>{r.name}</b>
            </div>
            <span className="row-count">{n(r.count)}</span>
          </motion.div>
        ))}
      </At>
      <Caption headline={caption.headline} body={caption.body} delay={0.9} />
    </Canvas>
  );
}

function Scroll({ top, bottom = 1660, children }: { top: number; bottom?: number; children: ReactNode }) {
  return (
    <div className="scroll" data-scroll style={{ top: vy(top), height: vy(bottom - top) }}>
      {children}
      <div className="scroll-pad" />
    </div>
  );
}

function WordsOfYear({ data, caption }: SlideProps<'words-of-year'>) {
  const max = data.words[0]?.count ?? 1;
  return (
    <Canvas tone="cream">
      <Header y={230} text="The group dictionary" tone="cream" />
      {data.words.slice(0, 7).map((w, i) => (
        <At key={w.text} x={70} y={355 + i * 132} w={940} kind="left" delay={0.2 + i * 0.08}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <span className="display" style={{ fontSize: 42, minWidth: 46 }}>
              {i + 1}
            </span>
            <div style={{ flex: 1, minWidth: 0, position: 'relative', height: 102, display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
              <motion.i style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(w.count / max) * 100}%`, background: i === 0 ? COLORS.yellow : COLORS.lavender, transformOrigin: 'left' }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...spring, delay: 0.3 + i * 0.08 }} />
              <span className="display" style={{ position: 'relative', fontSize: fit(w.text, 640, 50, 30, 0.72), paddingLeft: 18, paddingRight: 12, whiteSpace: 'nowrap' }}>
                {w.text}
              </span>
            </div>
            <span className="row-count" style={{ minWidth: 96, textAlign: 'right' }}>
              {n(w.count)}
            </span>
          </div>
        </At>
      ))}
      <Caption headline={caption.headline} body={caption.body} delay={0.9} />
    </Canvas>
  );
}

const RECEIPT_FILLS: Accent[] = ['lavender', 'yellow', 'green', 'red'];

function ByTheNumbers({ data, caption }: SlideProps<'by-the-numbers'>) {
  return (
    <Canvas tone="coal" fill={COLORS.coal}>
      <Header y={225} text="By the numbers" />
      <div className="at receipts" style={{ left: 70, right: 70, top: vy(340) }}>
        {data.stats.map((s, i) => (
          <motion.div key={s.label} className="receipt" style={{ background: COLORS[RECEIPT_FILLS[i % 4]!] }} initial={{ opacity: 0, rotate: i % 2 ? 6 : -6, y: 80 }} animate={{ opacity: 1, rotate: 0, y: 0 }} transition={{ ...bouncy, delay: 0.15 + i * 0.08 }}>
            <span className="receipt-label">{s.label}</span>
            <span className="display" style={{ fontSize: fit(s.value, 400, 78, 42, 0.8) }}>
              {s.value}
            </span>
          </motion.div>
        ))}
      </div>
      <Caption headline={caption.headline} body={caption.body} delay={0.9} />
    </Canvas>
  );
}

const showEmoji = (e: string) => (/^[❤✨☀☁⚡⭐✈✉✊✋✌✍✏✒✔✖✳✴❄❇❣➡⤴⤵⬆⬇⬅⬛⬜⭕]$/.test(e) ? `${e}\uFE0F` : e);

function EmojiWall({ data, caption }: SlideProps<'emoji-wall'>) {
  const hero = data.emojis[0]!;
  const rest = data.emojis.slice(1, 7);
  const heroCount = useCountUp(hero.count, true, 350);
  const tiles: Accent[] = ['yellow', 'lavender', 'green', 'red', 'lavender', 'yellow'];
  return (
    <Canvas tone="cream">
      <Header y={230} text="The emoji wall" tone="cream" />
      <At x={70} y={340} w={940} kind="pop" delay={0.18} bounce>
        <div className="emoji-hero">
          <span className="emoji-hero-glyph" aria-hidden="true">
            {showEmoji(hero.emoji)}
          </span>
          <div className="emoji-hero-meta">
            <span className="eyebrow" style={{ color: COLORS.yellow }}>
              #1 Most Used
            </span>
            <span className="num" style={{ fontSize: 128, color: COLORS.cream }}>
              {n(heroCount)}
            </span>
            <span className="note" style={{ color: COLORS.cream, opacity: 0.78 }}>
              out of {n(data.total)} total emojis dropped
            </span>
          </div>
        </div>
      </At>
      <div className="at emoji-grid" style={{ left: 70, right: 70, top: vy(648) }}>
        {rest.map((item, i) => (
          <motion.div
            key={item.emoji}
            className="emoji-tile"
            style={{ background: COLORS[tiles[i % tiles.length]!] }}
            initial={{ opacity: 0, scale: 0.65, rotate: i % 2 ? 5 : -5 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ ...bouncy, delay: 0.3 + i * 0.08 }}
          >
            <span className="emoji-rank">#{i + 2}</span>
            <span className="emoji-glyph">{showEmoji(item.emoji)}</span>
            <span className="emoji-count">{n(item.count)}</span>
          </motion.div>
        ))}
      </div>
      <Caption headline={caption.headline} body={caption.body} delay={0.9} />
    </Canvas>
  );
}

function StakeMilestone({ data, caption }: SlideProps<'stake-milestone'>) {
  const gather = useCountUp(data.gatheringTotal, true, 350);
  return (
    <Canvas tone="coal" fill="#0b223d">
      <div className="at" style={{ inset: 0, background: 'radial-gradient(95% 55% at 50% 18%, #1e528c 0%, #0f2c4e 52%, #08172a 100%)' }} />
      <Confetti colors={[COLORS.yellow, '#f7df8b', COLORS.cream, '#8dc4ff']} />
      <At y={235} center kind="pop" delay={0.1} bounce>
        <img
          src={LOGO}
          alt="The Church of Jesus Christ of Latter-day Saints"
          style={{ height: 200, width: 'auto', objectFit: 'contain', display: 'inline-block', filter: 'drop-shadow(0 12px 30px rgb(0 0 0 / 0.4))' }}
        />
      </At>
      <At y={465} center kind="wipe" delay={0.3}>
        <Mark size={38} fill={COLORS.yellow} ink={COLORS.coal} pad={24}>
          HISTORIC {data.year ?? new Date().getFullYear()} MILESTONE
        </Mark>
      </At>
      <At x={70} y={550} w={940} kind="up" delay={0.42} style={{ textAlign: 'center' }}>
        <div className="display" style={{ fontSize: 62, lineHeight: 1.14 }}>
          Ile-Ife Stake
          <br />
          <span style={{ color: COLORS.yellow }}>birthed Osogbo Stake</span>
        </div>
      </At>
      <At x={70} y={760} w={940} kind="up" delay={0.58}>
        <div className="milestone-grid">
          <div className="milestone-card">
            <span className="milestone-label">Tue &amp; Fri Gatherings</span>
            <b style={{ color: COLORS.yellow }}>{n(gather)}</b>
            <span>
              Tue {n(data.tuesday)} · Fri {n(data.friday)}
            </span>
          </div>
          <div className="milestone-card">
            <span className="milestone-label">{data.streakDays ? 'Nonstop Fellowship' : 'Osogbo Stake'}</span>
            <b>{data.streakDays ? `${n(data.streakDays)} days` : `${n(data.osogboMentions)}×`}</b>
            <span>{data.streakRange ?? (data.osogboPeakDate ? `Peaked ${shortDate(data.osogboPeakDate)}` : 'Two stakes, one family')}</span>
          </div>
        </div>
      </At>
      <At x={70} y={1055} w={940} kind="fade" delay={0.78}>
        <div className="milestone-ribbon">
          <span>
            {data.osogboPeakDate ? `${shortDate(data.osogboPeakDate)} · ` : ''}Two stakes now, one YSA family forever
          </span>
        </div>
      </At>
      <Caption headline={caption.headline} body={caption.body} center delay={0.95} plain />
    </Canvas>
  );
}

function Awards({ data, caption }: SlideProps<'awards'>) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const indexed = data.awards.map((a, i) => ({ a, rank: i + 1 }));
  const shown = q ? indexed.filter(({ a }) => a.member.toLowerCase().includes(q) || a.title.toLowerCase().includes(q) || a.reason.toLowerCase().includes(q)) : indexed;
  return (
    <Canvas tone="cream" fill={COLORS.cream}>
      <Scroll top={200}>
        <div className="hall-head">
          <span className="display" style={{ fontSize: 96, lineHeight: 1 }}>
            Hall of Fame
          </span>
          <span className="cap-b" style={{ marginTop: 0 }}>
            {caption.headline}. {caption.body}
          </span>
          <div className="hall-search" data-noshare>
            <input
              id="hall-search"
              name="hall-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find your name or award…"
              aria-label="Filter Hall of Fame awards by name or title"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                ×
              </button>
            )}
          </div>
          <span className="note">{q ? `${shown.length} of ${data.awards.length} awards matching "${query.trim()}"` : `${data.awards.length} awards · scroll`}</span>
        </div>
        {shown.length === 0 ? (
          <p className="cap-b" style={{ opacity: 0.7, paddingTop: 40 }}>
            No award matched "{query.trim()}". Try a first name or scroll the full list!
          </p>
        ) : (
          shown.map(({ a, rank }) => (
            <motion.div key={a.title} className="award-row" initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.25 }} transition={spring}>
              <span className="rank-s">{rank}</span>
              <Avatar name={a.member} size={130} border={COLORS.coal} />
              <div>
                <span className="award-title">{a.title}</span>
                <span className="award-who">{a.member}</span>
                <span className="award-why">{a.reason}</span>
              </div>
            </motion.div>
          ))
        )}
      </Scroll>
    </Canvas>
  );
}

function FinalFlyer({ data, caption }: SlideProps<'final-flyer'>) {
  return (
    <Canvas tone="coal" fill="#16131f">
      <div className="at" style={{ inset: 0, background: 'radial-gradient(80% 50% at 50% 35%, #4a3cc4 0%, #1f1a3f 55%, #121018 100%)' }} />
      <Confetti colors={[COLORS.yellow, COLORS.lavender, COLORS.cream, '#9fe6c2']} />
      <At x={130} y={230} kind="tilt" delay={0.1} bounce>
        <div className="wcard" style={{ position: 'relative', width: 820, height: 1120 }}>
          <div className="wcard-holo" />
          <div className="wcard-face" style={{ paddingRight: 150 }}>
            <img
              src={LOGO}
              alt="The Church of Jesus Christ of Latter-day Saints"
              style={{ height: 164, width: 'auto', objectFit: 'contain', alignSelf: 'flex-start', filter: 'drop-shadow(0 6px 16px rgb(0 0 0 / 0.3))' }}
            />
            <div className="wcard-name" style={{ fontSize: fit(data.groupName ?? 'The Group', 600, 96, 52, 0.82), marginTop: 24 }}>
              {data.groupName}
            </div>
            {data.groupTitle && <div className="wcard-award">{data.groupTitle}</div>}
            <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <span style={{ fontWeight: 800, fontSize: 26, letterSpacing: '0.06em' }}>MAIN CHARACTERS</span>
              {data.topYappers.slice(0, 5).map((y, i) => (
                <span key={y} style={{ fontWeight: 800, fontSize: 38, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {i + 1} {y}
                </span>
              ))}
            </div>
            <div className="wcard-stats">
              <div>
                <span>Messages</span>
                <b>{n(data.messages)}</b>
              </div>
              {data.topWords[0] && (
                <div>
                  <span>Word of the year</span>
                  <b style={{ fontSize: fit(data.topWords[0], 300, 64, 36, 0.8) }}>{data.topWords[0]}</b>
                </div>
              )}
            </div>
          </div>
          <div className="wcard-tab">
            <span className="display">{data.year ?? new Date().getFullYear()} ILE-IFE YSA</span>
            <span>Same time next year</span>
          </div>
        </div>
      </At>
      <At y={1420} center kind="up" delay={0.6}>
        <span className="cap-h plain" style={{ fontSize: 54 }}>
          {caption.headline}
        </span>
      </At>
    </Canvas>
  );
}

const BOARD_FILL: Record<Board['color'], { fill: string; tone: Tone }> = {
  lavender: { fill: COLORS.lavender, tone: 'cream' },
  yellow: { fill: COLORS.yellow, tone: 'cream' },
  green: { fill: COLORS.green, tone: 'cream' },
  red: { fill: COLORS.red, tone: 'cream' },
  cream: { fill: COLORS.cream, tone: 'cream' },
  coal: { fill: COLORS.coal, tone: 'coal' },
};

function BoardSlide({ data }: SlideProps<'board'>) {
  const { fill, tone } = BOARD_FILL[data.color];
  const ink = tone === 'coal' ? COLORS.cream : COLORS.coal;
  const rows = data.rows;
  const title = (
    <At y={220} center kind="wipe">
      <Mark size={fit(data.title, 880, 56, 36, 0.78)} fill={ink} ink={fill} pad={20}>
        {data.title}
      </Mark>
    </At>
  );
  const cap = <Caption headline={data.headline} body={data.body} delay={0.9} />;
  if (data.layout === 'podium') {
    const order = [rows[1], rows[0], rows[2]].filter(Boolean) as typeof rows;
    const heights = [330, 460, 250];
    return (
      <Canvas tone={tone} fill={fill}>
        {title}
        <At x={70} y={390} w={940} kind="fade">
          <div className="podium" style={{ height: 830 }}>
            {order.map((r, i) => {
              const place = r === rows[0] ? 1 : r === rows[1] ? 2 : 3;
              return (
                <div key={r.name}>
                  <motion.div initial={{ opacity: 0, y: -120 }} animate={{ opacity: 1, y: 0 }} transition={{ ...bouncy, delay: 0.7 + (3 - place) * 0.15 }}>
                    <Avatar name={r.name} size={place === 1 ? 185 : 140} border={ink} />
                  </motion.div>
                  <b>{r.name}</b>
                  <small>
                    {n(r.count)} {data.unit}
                  </small>
                  <motion.div className="block" style={{ height: heights[i], background: ink, color: fill }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...spring, delay: 0.2 + i * 0.1 }}>
                    {place}
                  </motion.div>
                </div>
              );
            })}
          </div>
        </At>
        {cap}
      </Canvas>
    );
  }
  if (data.layout === 'bars') {
    const max = rows[0]!.count;
    const start = data.rankStart ?? 1;
    return (
      <Canvas tone={tone} fill={fill}>
        {title}
        {rows.map((r, i) => (
          <At key={r.name} x={70} y={405 + i * 160} w={940} kind="fade" delay={0.15 + i * 0.1}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              {data.rankStart && (
                <span className="display" style={{ fontSize: 44, minWidth: 74, textAlign: 'center' }}>
                  #{start + i}
                </span>
              )}
              <Avatar name={r.name} size={98} border={ink} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20, fontWeight: 800, fontSize: 32, lineHeight: 1.18, marginBottom: 10 }}>
                  <span>{r.name}</span>
                  <span style={{ flex: 'none' }}>{n(r.count)}</span>
                </div>
                <motion.i style={{ display: 'block', height: 32, width: `${(r.count / max) * 100}%`, background: ink, transformOrigin: 'left', borderRadius: 999 }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...spring, delay: 0.3 + i * 0.1 }} />
              </div>
            </div>
          </At>
        ))}
        {cap}
      </Canvas>
    );
  }
  return (
    <Canvas tone={tone} fill={fill}>
      {title}
      <At x={90} y={405} w={900} kind="drop" bounce delay={0.15}>
        <div style={{ background: COLORS.cream, color: COLORS.coal, padding: '44px 48px', boxShadow: '0 24px 0 rgb(0 0 0 / 0.18)', clipPath: 'polygon(0 0, 100% 0, 100% 97%, 95% 100%, 90% 97%, 85% 100%, 80% 97%, 75% 100%, 70% 97%, 65% 100%, 60% 97%, 55% 100%, 50% 97%, 45% 100%, 40% 97%, 35% 100%, 30% 97%, 25% 100%, 20% 97%, 15% 100%, 10% 97%, 5% 100%, 0 97%)' }}>
          <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 28, letterSpacing: '0.2em' }}>OFFICIAL RECEIPT</div>
          <div style={{ borderTop: `4px dashed ${COLORS.coal}`, margin: '24px 0' }} />
          {rows.map((r, i) => (
            <div key={r.name} style={{ display: 'flex', alignItems: 'baseline', gap: 18, padding: '14px 0', fontWeight: 800, fontSize: 32, lineHeight: 1.2 }}>
              <span style={{ minWidth: 36 }}>{i + 1}</span>
              <span style={{ flex: 1 }}>{r.name}</span>
              <span style={{ flex: 'none' }}>{n(r.count)}</span>
            </div>
          ))}
          <div style={{ borderTop: `4px dashed ${COLORS.coal}`, margin: '24px 0 14px' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 26 }}>
            <span>UNIT</span>
            <span style={{ textTransform: 'uppercase' }}>{data.unit}</span>
          </div>
        </div>
      </At>
      {cap}
    </Canvas>
  );
}

type SlideComponent = (props: SlideProps<never>) => ReactNode;

const SLIDES: Record<ChapterId, SlideComponent> = {
  cover: Cover as SlideComponent,
  'big-number': BigNumber as SlideComponent,
  'headline-act': HeadlineAct as SlideComponent,
  'breaking-news': BreakingNews as SlideComponent,
  'exam-season': MoodSwings as SlideComponent,
  clock: Clock as SlideComponent,
  'main-characters': MainCharacters as SlideComponent,
  queens: Queens as SlideComponent,
  'birthday-squad': BirthdaySquad as SlideComponent,
  couples: Couples as SlideComponent,
  beef: Beef as SlideComponent,
  'real-oracle': RealOracle as SlideComponent,
  tribes: Tribes as SlideComponent,
  market: Market as SlideComponent,
  customers: Customers as SlideComponent,
  'ask-and-answer': AskAndAnswer as SlideComponent,
  'the-plug': ThePlug as SlideComponent,
  'channel-lord': ChannelLord as SlideComponent,
  ghosts: Ghosts as SlideComponent,
  deleted: Deleted as SlideComponent,
  'words-of-year': WordsOfYear as SlideComponent,
  'emoji-wall': EmojiWall as SlideComponent,
  'by-the-numbers': ByTheNumbers as SlideComponent,
  'stake-milestone': StakeMilestone as SlideComponent,
  awards: Awards as SlideComponent,
  'final-flyer': FinalFlyer as SlideComponent,
  board: BoardSlide as SlideComponent,
};

export const SCROLLABLE: ReadonlySet<ChapterId> = new Set(['awards']);

export function SlideBody({ chapter, groupName }: { chapter: Chapter; groupName: string | null }) {
  const Comp = SLIDES[chapter.id];
  return <Comp data={chapter.data as never} caption={chapter.caption} groupName={groupName} />;
}
