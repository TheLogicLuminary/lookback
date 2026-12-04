import type { ChatMessage, MediaKind, ParsedChat } from '../types';

const DAY_MS = 86_400_000;
const NIGHT_END_HOUR = 5;
const STARTER_GAP_MS = 3 * 3_600_000;
const ANSWER_WINDOW_MS = 15 * 60_000;
const BURST_WINDOW_MS = 3 * 3_600_000;
const MAX_BURSTS = 5;
const TOP = 10;
const RALLY_GAP_MS = 5 * 60_000;
const RALLY_MIN = 6;
const PRICE_RE = /(?:₦|\$|£|€|#|\bN)\s?\d[\d,]{1,}|\b\d+(?:\.\d+)?\s?k\b/i;
const BIRTHDAY_RE = /\b(?:happy\s+birthday|hbd|birthday\s+to\s+you|wishing\s+you[^.!?\n]{0,30}birthday)\b/i;
const OSOGBO_RE = /\b(?:osogbo|oshogbo)\b/i;
const DISTINCT_MIN = 3;

const URL_RE = /https?:\/\/[^\s<>()]+/gi;
const PICTO_RE = /\p{Extended_Pictographic}/u;
const SKIN_AND_VS_RE = /[\u{1F3FB}-\u{1F3FF}️]/gu;
const WORD_RE = /[\p{L}][\p{L}'’]*/gu;

export interface Count<T = string> {
  key: T;
  count: number;
}

export interface MemberStat {
  name: string;
  messages: number;
  words: number;
  media: Partial<Record<MediaKind, number>>;
  deleted: number;
  edited: number;
  links: number;
  channels: number;
  channelSet: Set<string>;
  questions: number;
  answers: number;
  starters: number;
  night: number;
  peakHour: number | null;
  signatureEmoji: string | null;
  activeDays: number;
  first: number;
  last: number;
  early: number;
  weekend: number;
  lecture: number;
  oneWord: number;
  essays: number;
  longestWords: number;
  emojiCount: number;
  shouts: number;
  exclaims: number;
  killers: number;
  firstOfDay: number;
  doubleTexts: number;
  mentions: number;
  longestAbsence: number;
  prices: number;
  inquiries: number;
  pulled: number;
  birthdays: number;
  distinct: string[];
}

export interface Burst {
  date: string;
  start: number;
  end: number;
  count: number;
  members: number;
}

export interface GroupStats {
  groupName: string | null;
  platform: ParsedChat['platform'];
  scope: { year: number | null; from: string; to: string; days: number };
  totals: {
    messages: number;
    text: number;
    media: number;
    deleted: number;
    edited: number;
    words: number;
    emoji: number;
    links: number;
    activeMembers: number;
    knownMembers: number;
    silentMembers: number;
    joined: number;
    left: number;
  };
  members: MemberStat[];
  rhythm: { hours: number[]; weekdays: number[]; peakHour: number | null; peakWeekday: number | null; nightShare: number };
  days: { active: number; busiest: { date: string; count: number } | null; longestStreak: { days: number; start: string; end: string } | null };
  bursts: Burst[];
  duo: { a: string; b: string; count: number } | null;
  duos: { a: string; b: string; count: number }[];
  beefs: { a: string; b: string; rallies: number; longest: number }[];
  months: { key: string; count: number; partial: boolean }[];
  peakMonth: string | null;
  quietestMonth: string | null;
  emoji: Count[];
  media: Partial<Record<MediaKind, number>>;
  mediaTypesKnown: boolean;
  domains: Count[];
  wordCandidates: { words: Count[]; phrases: Count[] };
  ysa: {
    birthdays: number;
    birthdayLeaders: Count[];
    tuesdayMessages: number;
    fridayMessages: number;
    gatheringDayMessages: number;
    osogboMentions: number;
    osogboPeakDate: string | null;
  };
  leaders: {
    talkers: Count[];
    night: Count[];
    voiceNotes: Count[];
    stickers: Count[];
    links: Count[];
    deleted: Count[];
    questions: Count[];
    answers: Count[];
    starters: Count[];
    longest: { name: string; words: number } | null;
  };
}

export function dateKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export function emojiIn(text: string): string[] {
  const out: string[] = [];
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) {
    if (PICTO_RE.test(segment)) out.push(segment.replace(SKIN_AND_VS_RE, ''));
  }
  return out;
}

export function wordsIn(text: string): string[] {
  return (text.replace(URL_RE, ' ').replace(/@\d+/g, ' ').toLowerCase().match(WORD_RE) ?? []).map((w) => w.replace(/’/g, "'"));
}

function countBy<T>(items: Iterable<T>): Map<T, number> {
  const m = new Map<T, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return m;
}

function top<T>(m: ReadonlyMap<T, number>, n = TOP): Count<T>[] {
  return [...m]
    .filter(([, c]) => c > 0)
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key)))
    .slice(0, n);
}

function argmax(values: readonly number[]): number | null {
  let best: number | null = null;
  values.forEach((v, i) => {
    if (v > 0 && (best === null || v > values[best]!)) best = i;
  });
  return best;
}

export function availableYears(chat: ParsedChat): { year: number; messages: number }[] {
  return top(countBy(chat.messages.map((m) => new Date(m.ts).getUTCFullYear())), 100)
    .map(({ key, count }) => ({ year: key, messages: count }))
    .sort((a, b) => b.year - a.year);
}

export function defaultYear(chat: ParsedChat): number | null {
  const years = availableYears(chat);
  if (years.length <= 1) return years[0]?.year ?? null;
  const max = Math.max(...years.map((y) => y.messages));
  return years.find((y) => y.messages >= max * 0.25)?.year ?? null;
}

function findBursts(messages: readonly ChatMessage[]): Burst[] {
  const bursts: Burst[] = [];
  const taken: [number, number][] = [];
  const candidates: Burst[] = [];
  let j = 0;
  for (let i = 0; i < messages.length; i++) {
    while (messages[i]!.ts - messages[j]!.ts > BURST_WINDOW_MS) j++;
    candidates.push({
      date: dateKey(messages[j]!.ts),
      start: messages[j]!.ts,
      end: messages[i]!.ts,
      count: i - j + 1,
      members: new Set(messages.slice(j, i + 1).map((m) => m.author)).size,
    });
  }
  candidates.sort((a, b) => b.count - a.count || a.start - b.start);
  for (const c of candidates) {
    if (bursts.length >= MAX_BURSTS) break;
    if (taken.some(([s, e]) => c.start <= e && c.end >= s)) continue;
    bursts.push(c);
    taken.push([c.start, c.end]);
  }
  return bursts;
}

const MAX_GRAM = 4;
const SUBSUMED_RATIO = 0.8;

function ngrams(messages: readonly ChatMessage[]): { words: Count[]; phrases: Count[] } {
  const uni = new Map<string, number>();
  const multi = new Map<string, number>();
  for (const m of messages) {
    if (m.kind !== 'text') continue;
    const w = wordsIn(m.text);
    for (let i = 0; i < w.length; i++) {
      if (w[i]!.length > 1) uni.set(w[i]!, (uni.get(w[i]!) ?? 0) + 1);
      for (let len = 2; len <= MAX_GRAM && i + len <= w.length; len++) {
        const g = w.slice(i, i + len).join(' ');
        multi.set(g, (multi.get(g) ?? 0) + 1);
      }
    }
  }
  const frequent = [...multi].filter(([, c]) => c >= 3).sort((a, b) => b[0].split(' ').length - a[0].split(' ').length || b[1] - a[1]);
  const kept: [string, number][] = [];
  for (const [g, c] of frequent) {
    const inside = kept.some(([k, kc]) => ` ${k} `.includes(` ${g} `) && kc >= c * SUBSUMED_RATIO);
    if (!inside) kept.push([g, c]);
  }
  return { words: top(new Map([...uni].filter(([, c]) => c >= 3)), 90), phrases: top(new Map(kept), 60) };
}

export function computeGroupStats(chat: ParsedChat, year: number | null = defaultYear(chat)): GroupStats {
  const inScope = (ts: number) => year === null || new Date(ts).getUTCFullYear() === year;
  const messages = chat.messages.filter((m) => inScope(m.ts)).sort((a, b) => a.ts - b.ts);
  const events = chat.events.filter((e) => inScope(e.ts));

  const members = new Map<string, MemberStat & { hours: number[]; emoji: Map<string, number>; days: Set<string> }>();
  const member = (name: string, ts: number) => {
    let s = members.get(name);
    if (!s) {
      s = {
        name, messages: 0, words: 0, media: {}, deleted: 0, edited: 0, links: 0, channels: 0, channelSet: new Set(), questions: 0, answers: 0, starters: 0, night: 0,
        peakHour: null, signatureEmoji: null, activeDays: 0, first: ts, last: ts,
        early: 0, weekend: 0, lecture: 0, oneWord: 0, essays: 0, longestWords: 0, emojiCount: 0, shouts: 0, exclaims: 0,
        killers: 0, firstOfDay: 0, doubleTexts: 0, mentions: 0, longestAbsence: 0, prices: 0, inquiries: 0, pulled: 0, birthdays: 0, distinct: [],
        hours: new Array<number>(24).fill(0), emoji: new Map(), days: new Set(),
      };
      members.set(name, s);
    }
    return s;
  };

  const hours = new Array<number>(24).fill(0);
  const weekdays = new Array<number>(7).fill(0);
  const allEmoji = new Map<string, number>();
  const domains = new Map<string, number>();
  const mediaTotals: Partial<Record<MediaKind, number>> = {};
  let words = 0;
  let links = 0;
  let longest: { name: string; words: number } | null = null;
  let lastQuestion: { author: string; ts: number; answered: boolean } | null = null;
  const pairs = new Map<string, number>();
  const rallies = new Map<string, { rallies: number; longest: number }>();
  const memberWords = new Map<string, Map<string, number>>();
  const groupWords = new Map<string, number>();
  const osogboDays = new Map<string, number>();
  let birthdayTotal = 0;
  let osogboMentions = 0;
  let lastPrice: { author: string; ts: number; buyers: Set<string> } | null = null;
  let rally = { key: '', len: 0 };
  let run = 0;
  const closeRally = () => {
    if (rally.len >= RALLY_MIN) {
      const r = rallies.get(rally.key) ?? { rallies: 0, longest: 0 };
      r.rallies++;
      r.longest = Math.max(r.longest, rally.len);
      rallies.set(rally.key, r);
    }
  };

  messages.forEach((m, i) => {
    const s = member(m.author, m.ts);
    const d = new Date(m.ts);
    const hour = d.getUTCHours();
    const weekday = (d.getUTCDay() + 6) % 7;
    s.messages++;
    if (s.messages > 1) s.longestAbsence = Math.max(s.longestAbsence, Math.floor((m.ts - s.last) / DAY_MS));
    s.last = m.ts;
    if (hour >= 5 && hour < 9) s.early++;
    if (weekday >= 5) s.weekend++;
    else if (hour >= 8 && hour < 16) s.lecture++;
    if (!s.days.has(dateKey(m.ts))) s.firstOfDay += [...members.values()].some((o) => o !== s && o.days.has(dateKey(m.ts))) ? 0 : 1;
    const nextMsg = messages[i + 1];
    if (nextMsg && nextMsg.ts - m.ts >= STARTER_GAP_MS) s.killers++;
    const before = messages[i - 1];
    if (before && before.author === m.author) {
      run++;
      if (run === 2) s.doubleTexts++;
    } else run = 0;
    if (before && before.author !== m.author && m.ts - before.ts <= ANSWER_WINDOW_MS) {
      const key = [before.author, m.author].sort().join('\u0000');
      pairs.set(key, (pairs.get(key) ?? 0) + 1);
      member(before.author, before.ts).pulled++;
    }
    const twoBack = messages[i - 2];
    if (before && before.author !== m.author && m.ts - before.ts <= RALLY_GAP_MS) {
      const key = [before.author, m.author].sort().join('\u0000');
      if (key === rally.key && twoBack?.author === m.author) rally.len++;
      else {
        closeRally();
        rally = { key, len: 2 };
      }
    } else {
      closeRally();
      rally = { key: '', len: 0 };
    }
    s.hours[hour]!++;
    s.days.add(dateKey(m.ts));
    hours[hour]!++;
    weekdays[weekday]!++;
    if (hour < NIGHT_END_HOUR) s.night++;
    if (m.edited) s.edited++;
    const prev = messages[i - 1];
    if (!prev || m.ts - prev.ts >= STARTER_GAP_MS) s.starters++;

    if (m.kind === 'deleted') s.deleted++;
    if (m.kind === 'media' && m.media) {
      s.media[m.media] = (s.media[m.media] ?? 0) + 1;
      mediaTotals[m.media] = (mediaTotals[m.media] ?? 0) + 1;
    }
    if (!m.text) return;

    const w = wordsIn(m.text).length;
    s.words += w;
    if (m.kind === 'text') {
      if (w === 1) s.oneWord++;
      if (w >= 40) s.essays++;
      s.longestWords = Math.max(s.longestWords, w);
      const letters = m.text.replace(/[^\p{L}]/gu, '');
      if (letters.length >= 4 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) s.shouts++;
      if (/[!?]{2,}/.test(m.text)) s.exclaims++;
      s.mentions += (m.text.match(/(?:^|\s)@[\p{L}\p{N}+~]/gu) ?? []).length;
    }
    words += w;
    if (!longest || w > longest.words) longest = { name: m.author, words: w };

    for (const e of emojiIn(m.text)) {
      s.emoji.set(e, (s.emoji.get(e) ?? 0) + 1);
      s.emojiCount++;
      allEmoji.set(e, (allEmoji.get(e) ?? 0) + 1);
    }
    for (const url of m.text.match(URL_RE) ?? []) {
      s.links++;
      links++;
      const channel = /whatsapp\.com\/channel\/([\w-]+)/i.exec(url)?.[1];
      if (channel) {
        s.channels++;
        s.channelSet.add(channel);
      }
      try {
        const host = new URL(url).hostname.replace(/^www\./, '');
        domains.set(host, (domains.get(host) ?? 0) + 1);
      } catch {}
    }

    if (m.text && BIRTHDAY_RE.test(m.text)) {
      s.birthdays++;
      birthdayTotal++;
    }
    if (m.text && OSOGBO_RE.test(m.text)) {
      osogboMentions++;
      const dk = dateKey(m.ts);
      osogboDays.set(dk, (osogboDays.get(dk) ?? 0) + 1);
    }

    if (m.kind !== 'text') return;
    if (lastPrice && m.author !== lastPrice.author && m.ts - lastPrice.ts <= ANSWER_WINDOW_MS && !lastPrice.buyers.has(m.author)) {
      s.inquiries++;
      lastPrice.buyers.add(m.author);
    }
    if (PRICE_RE.test(m.text.replace(URL_RE, ' '))) {
      s.prices++;
      lastPrice = { author: m.author, ts: m.ts, buyers: new Set() };
    }
    const mw = memberWords.get(m.author) ?? new Map<string, number>();
    memberWords.set(m.author, mw);
    for (const word of new Set(wordsIn(m.text))) {
      if (word.length < 3) continue;
      mw.set(word, (mw.get(word) ?? 0) + 1);
      groupWords.set(word, (groupWords.get(word) ?? 0) + 1);
    }
    if (lastQuestion && !lastQuestion.answered && m.author !== lastQuestion.author && m.ts - lastQuestion.ts <= ANSWER_WINDOW_MS && !m.text.includes('?')) {
      s.answers++;
      lastQuestion.answered = true;
    }
    if (m.text.includes('?')) {
      s.questions++;
      lastQuestion = { author: m.author, ts: m.ts, answered: false };
    }
  });
  closeRally();

  const distinctFor = (name: string) =>
    [...(memberWords.get(name) ?? [])]
      .filter(([w, c]) => c >= DISTINCT_MIN && c / groupWords.get(w)! >= 0.3)
      .sort((a, b) => b[1] / groupWords.get(b[0])! - a[1] / groupWords.get(a[0])! || b[1] - a[1])
      .slice(0, 10)
      .map(([w]) => w);

  const memberList: MemberStat[] = [...members.values()]
    .map(({ hours: h, emoji, days, ...rest }) => ({
      ...rest,
      peakHour: argmax(h),
      signatureEmoji: top(emoji, 1)[0]?.key ?? null,
      activeDays: days.size,
      distinct: distinctFor(rest.name),
    }))
    .sort((a, b) => b.messages - a.messages || a.name.localeCompare(b.name));

  const authors = new Set(members.keys());
  const departed = new Set(events.filter((e) => e.type === 'left' || e.type === 'removed').flatMap((e) => e.subjects ?? []));
  const known = new Set([...authors, ...chat.events.flatMap((e) => (e.type === 'added' || e.type === 'joined' ? (e.subjects ?? []) : []))]);
  const silent = [...known].filter((n) => !authors.has(n) && !departed.has(n));

  const dayCounts = countBy(messages.map((m) => dateKey(m.ts)));
  const dayKeys = [...dayCounts.keys()].sort();
  let streak: GroupStats['days']['longestStreak'] = null;
  let runStart = 0;
  for (let i = 0; i < dayKeys.length; i++) {
    const next = dayKeys[i + 1];
    if (next && Date.parse(next) - Date.parse(dayKeys[i]!) === DAY_MS) continue;
    const len = i - runStart + 1;
    if (!streak || len > streak.days) streak = { days: len, start: dayKeys[runStart]!, end: dayKeys[i]! };
    runStart = i + 1;
  }

  const monthCounts = countBy(messages.map((m) => dateKey(m.ts).slice(0, 7)));
  const firstDay = dayKeys[0] ?? '';
  const lastDay = dayKeys.at(-1) ?? '';
  const monthEnd = (key: string) => new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate();
  const partial = (key: string) => (firstDay.startsWith(key) && !firstDay.endsWith('-01')) || (lastDay.startsWith(key) && Number(lastDay.slice(8)) < monthEnd(key));
  const months = [...monthCounts].map(([key, count]) => ({ key, count, partial: partial(key) })).sort((a, b) => a.key.localeCompare(b.key));
  const whole = months.filter((m) => !m.partial);
  const byCount = [...(whole.length >= 2 ? whole : months)].sort((a, b) => b.count - a.count);
  const leader = (pick: (s: MemberStat) => number) => top(new Map(memberList.map((s) => [s.name, pick(s)])), 5);
  const from = dayKeys[0] ?? '';
  const to = dayKeys.at(-1) ?? '';

  return {
    groupName: chat.groupName ?? null,
    platform: chat.platform,
    scope: { year, from, to, days: from && to ? (Date.parse(to) - Date.parse(from)) / DAY_MS + 1 : 0 },
    totals: {
      messages: messages.length,
      text: messages.filter((m) => m.kind === 'text').length,
      media: messages.filter((m) => m.kind === 'media').length,
      deleted: messages.filter((m) => m.kind === 'deleted').length,
      edited: messages.filter((m) => m.edited).length,
      words,
      emoji: [...allEmoji.values()].reduce((a, b) => a + b, 0),
      links,
      activeMembers: authors.size,
      knownMembers: known.size,
      silentMembers: silent.length,
      joined: new Set(events.filter((e) => e.type === 'joined' || e.type === 'added').flatMap((e) => e.subjects ?? [e.text])).size,
      left: new Set(events.filter((e) => e.type === 'left' || e.type === 'removed').flatMap((e) => e.subjects ?? [e.text])).size,
    },
    members: memberList,
    rhythm: {
      hours,
      weekdays,
      peakHour: argmax(hours),
      peakWeekday: argmax(weekdays),
      nightShare: messages.length ? hours.slice(0, NIGHT_END_HOUR).reduce((a, b) => a + b, 0) / messages.length : 0,
    },
    days: {
      active: dayKeys.length,
      busiest: top(dayCounts, 1).map(({ key, count }) => ({ date: key, count }))[0] ?? null,
      longestStreak: streak,
    },
    bursts: findBursts(messages),
    duo: top(pairs, 1).map(({ key, count }) => {
      const [a, b] = key.split('\u0000') as [string, string];
      return { a, b, count };
    })[0] ?? null,
    duos: top(pairs, 6).map(({ key, count }) => {
      const [a, b] = key.split('\u0000') as [string, string];
      return { a, b, count };
    }),
    beefs: [...rallies]
      .map(([key, r]) => {
        const [a, b] = key.split('\u0000') as [string, string];
        return { a, b, ...r };
      })
      .sort((x, y) => y.rallies - x.rallies || y.longest - x.longest)
      .slice(0, 6),
    months,
    peakMonth: byCount[0]?.key ?? null,
    quietestMonth: byCount.length > 1 ? byCount.at(-1)!.key : null,
    emoji: top(allEmoji, 15),
    media: mediaTotals,
    mediaTypesKnown: !mediaTotals.unknown,
    domains: top(domains, 8),
    wordCandidates: ngrams(messages),
    ysa: {
      birthdays: birthdayTotal,
      birthdayLeaders: leader((s) => s.birthdays),
      tuesdayMessages: weekdays[1]!,
      fridayMessages: weekdays[4]!,
      gatheringDayMessages: weekdays[1]! + weekdays[4]!,
      osogboMentions,
      osogboPeakDate: top(osogboDays, 1)[0]?.key ?? null,
    },
    leaders: {
      talkers: leader((s) => s.messages),
      night: leader((s) => s.night),
      voiceNotes: leader((s) => s.media.audio ?? 0),
      stickers: leader((s) => s.media.sticker ?? 0),
      links: leader((s) => s.links + (s.media.document ?? 0)),
      deleted: leader((s) => s.deleted),
      questions: leader((s) => s.questions),
      answers: leader((s) => s.answers),
      starters: leader((s) => s.starters),
      longest,
    },
  };
}
