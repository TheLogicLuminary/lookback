import type { Count, GroupStats } from '../analytics/group';
import { displayName, type Award, type Interpretation, type Tribe } from '../ai/interpret';
import { CHAPTER_IDS, CODE_ONLY, type Caption, type ChapterId } from './ids';
import { buildBoards, type Board } from './boards';
import { hallOfFame, superlatives } from './superlatives';

export interface Person {
  name: string;
  count: number;
}

export interface Pair {
  a: string;
  b: string;
  count: number;
  longest?: number;
}

export interface Headline {
  date: string;
  count: number;
  members: number;
  topic: string | null;
}

export interface ChapterDataMap {
  cover: { groupName: string | null; year: number | null; from: string; to: string; messages: number; members: number; activeDays: number };
  'big-number': { messages: number; words: number; media: number; perDay: number; days: number };
  'headline-act': Headline;
  'breaking-news': { items: Headline[] };
  'exam-season': { months: { key: string; count: number; partial: boolean }[]; peak: string | null; quiet: string | null };
  clock: { hours: number[]; weekdays: number[]; peakHour: number; peakDay: number; nightShare: number };
  'main-characters': { cards: { name: string; messages: number; share: number; rank: number; peakHour: number | null; award: string | null }[] };
  queens: { rows: Person[] };
  'birthday-squad': { total: number; rows: Person[] };
  couples: { pairs: Pair[] };
  beef: { pairs: Pair[] };
  'real-oracle': { name: string; replies: number; messages: number; ratio: number; runners: { name: string; ratio: number }[] };
  tribes: { tribes: Tribe[] };
  market: { sellers: { name: string; posts: number; sells: string | null }[] };
  customers: { rows: Person[] };
  'ask-and-answer': { askers: Person[]; answerers: Person[] };
  'the-plug': { rows: Person[]; domains: Person[] };
  'channel-lord': { rows: (Person & { channels: number })[]; total: number; people: number };
  ghosts: { silent: number; known: number; joined: number; left: number; vanished: Person | null };
  deleted: { total: number; edited: number; rows: Person[] };
  'words-of-year': { words: { text: string; count: number }[] };
  'emoji-wall': { emojis: { emoji: string; count: number }[]; total: number };
  'by-the-numbers': { stats: { label: string; value: string }[] };
  'stake-milestone': {
    tuesday: number;
    friday: number;
    gatheringTotal: number;
    osogboMentions: number;
    osogboPeakDate: string | null;
    streakDays: number | null;
    streakRange: string | null;
    year: number | null;
  };
  awards: { awards: Award[]; group: { title: string; line: string } | null };
  'final-flyer': { groupName: string | null; year: number | null; messages: number; groupTitle: string | null; topYappers: string[]; topWords: string[] };
  board: Board;
}

export type Chapter = {
  [K in ChapterId]: { id: K; data: ChapterDataMap[K]; caption: Caption; captionSource: 'ai' | 'fallback' };
}[ChapterId];

export const MIN = {
  members: 2,
  rows: 3,
  links: 3,
  questions: 3,
  deleted: 3,
  awards: 3,
  months: 2,
  pair: 10,
  rallies: 2,
  sellerPosts: 10,
  inquiries: 5,
  oracleMessages: 200,
  channels: 10,
} as const;

export interface StoryOptions {
  queens?: readonly string[];
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const n = (x: number) => x.toLocaleString('en-US');
const plural = (c: number, one: string, many = `${one}s`) => `${n(c)} ${c === 1 ? one : many}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const person = (c: Count) => ({ name: displayName(c.key), count: c.count });
const hourLabel = (h: number) => (h === 0 ? '12 AM' : h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h - 12} PM`);
const dayLabel = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const monthLabel = (key: string | null) => (key ? new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) : '');
const titled = (name: string | null, year: number | null, fallback: string) =>
  !name ? (year ? `${fallback} ${year}` : fallback) : year && !name.includes(String(year)) ? `${name} ${year}` : name;

function receipts(stats: GroupStats): { label: string; value: string }[] {
  const { totals, days, rhythm, leaders } = stats;
  const rows: [string, number | string | null | undefined][] = [
    ['Words typed', totals.words],
    ['Media dropped', totals.media],
    ['Emoji', totals.emoji],
    ['Links', totals.links],
    ['Deleted', totals.deleted],
    ['Edited', totals.edited],
    ['Longest streak', days.longestStreak && days.longestStreak.days > 1 ? `${days.longestStreak.days} days` : null],
    ['Loudest day', rhythm.peakWeekday === null ? null : WEEKDAYS[rhythm.peakWeekday]],
    ['Longest message', leaders.longest && leaders.longest.words >= 20 ? `${n(leaders.longest.words)} words` : null],
    ['New members', totals.joined],
  ];
  return rows
    .filter(([, v]) => (typeof v === 'number' ? v >= 3 : !!v))
    .map(([label, v]) => ({ label, value: typeof v === 'number' ? n(v) : String(v) }))
    .slice(0, 8);
}

type Writers = { [K in ChapterId]: (d: ChapterDataMap[K]) => Caption };

const FALLBACK: Writers = {
  cover: (d) => ({
    headline: d.year ? `${d.year}: the year Ile-Ife Stake YSA birthed Osogbo Stake` : 'Ile-Ife Nigeria Stake YSA, rewound',
    body: `${plural(d.messages, 'message')}, ${plural(d.members, 'person', 'people')}, and plenty Tuesday and Friday gist.`,
  }),
  'big-number': (d) => ({ headline: 'Messages sent this year', body: `That is ${plural(d.words, 'word')}. Enough to fill a whole General Conference weekend twice.` }),
  'headline-act': (d) => ({
    headline: d.topic ?? `${dayLabel(d.date)}: nobody dropped their phone`,
    body: `${plural(d.count, 'message')} from ${plural(d.members, 'person', 'people')} in a few hours. Nobody was reading, everybody was typing.`,
  }),
  'breaking-news': () => ({ headline: 'Five times the chat went off', body: 'The days Ile-Ife Stake YSA dropped everything and started typing at once.' }),
  'exam-season': (d) => ({ headline: `${monthLabel(d.peak)} did all the heavy lifting`, body: d.quiet ? `${monthLabel(d.quiet)} barely logged in. Everybody must have been on a social media fast.` : 'Quiet months, then full house.' }),
  clock: (d) => ({ headline: `${hourLabel(d.peakHour)} is when everyone finds their phone`, body: `${WEEKDAYS[d.peakDay]}s are the loudest. Only ${pct(d.nightShare)} came after midnight, good saints.` }),
  'main-characters': (d) => ({ headline: 'The main characters', body: `${d.cards[0]!.name} sent ${plural(d.cards[0]!.messages, 'message')}. Their thumb deserves a rest.` }),
  queens: (d) => ({ headline: 'Sisters of the group', body: `${d.rows[0]!.name} led with ${plural(d.rows[0]!.count, 'message')}. The sisters kept this chat alive.` }),
  'birthday-squad': (d) => ({ headline: 'Nobody ages in silence here', body: `${plural(d.total, 'birthday wish', 'birthday wishes')} this year. ${d.rows[0]!.name} led with ${n(d.rows[0]!.count)}.` }),
  couples: (d) => ({ headline: 'Inseparable chat duos', body: `${d.pairs[0]!.a} and ${d.pairs[0]!.b} traded ${plural(d.pairs[0]!.count, 'quick reply', 'quick replies')}. When one types, the other is already online.` }),
  beef: (d) => ({ headline: 'The friendly debate board', body: `${d.pairs[0]!.a} and ${d.pairs[0]!.b} went back and forth ${plural(d.pairs[0]!.count, 'time')}. Pass the Friday snacks.` }),
  'real-oracle': (d) => ({ headline: `When ${d.name} talks, people answer`, body: `${pct(d.ratio)} of their messages got a reply. Must be nice not getting ignored.` }),
  tribes: () => ({ headline: 'Groups inside the group', body: 'Everyone found their own corner of the chat.' }),
  market: (d) => ({ headline: 'The YSA marketplace', body: `${d.sellers[0]!.name} posted prices ${plural(d.sellers[0]!.posts, 'time')}. Patronize your stake mates.` }),
  customers: (d) => ({ headline: 'Window shoppers', body: `${d.rows[0]!.name} replied to a price post ${plural(d.rows[0]!.count, 'time')}. Asking how much is free.` }),
  'ask-and-answer': (d) => ({
    headline: `${d.askers[0]!.name} asked, ${d.answerers[0]?.name ?? 'nobody'} answered`,
    body: `${plural(d.askers[0]!.count, 'question')} this year. Free customer care all year round.`,
  }),
  'channel-lord': (d) => ({ headline: `${d.rows[0]!.name}, the Channel Champ`, body: `${plural(d.rows[0]!.count, 'channel link')} across ${plural(d.rows[0]!.channels, 'channel')}. How many channels can one phone follow.` }),
  'the-plug': (d) => ({ headline: `${d.rows[0]!.name} is the link plug`, body: `${plural(d.rows[0]!.count, 'link')} shared. Flyers, forms, and talks all in one place.` }),
  ghosts: (d) => ({
    headline: `${n(d.silent)} quiet readers live here`,
    body: `${plural(d.joined, 'person', 'people')} joined this year and ${n(d.silent)} never sent a single word. ${d.left ? `${n(d.left)} moved on, plenty to Osogbo Stake.` : 'Nobody left the family.'}`,
  }),
  deleted: (d) => ({ headline: `${plural(d.total, 'message')} deleted`, body: `${plural(d.edited, 'message')} edited too. Fast fingers, quick repentance.` }),
  'words-of-year': (d) => ({ headline: `"${d.words[0]!.text}"`, body: `Said ${plural(d.words[0]!.count, 'time')}. Practically the stake motto this year.` }),
  'emoji-wall': (d) => ({ headline: `${d.emojis[0]!.emoji} did most of the talking`, body: `Dropped ${plural(d.emojis[0]!.count, 'time')} out of ${n(d.total)} total emojis.` }),
  'by-the-numbers': () => ({ headline: 'The receipts', body: 'Every number here is real. Nobody can argue with math.' }),
  'stake-milestone': (d) => ({
    headline: 'Two stakes now, still one family',
    body: `${n(d.gatheringTotal)} messages on Tuesdays and Fridays alone, and the year Ile-Ife grew big enough to birth Osogbo Stake.`,
  }),
  awards: (d) => ({ headline: d.group?.title ?? 'Stake YSA Awards Night', body: d.group?.line ?? 'Everybody goes home with a title. No appeals.' }),
  'final-flyer': (d) => ({ headline: `That was ${titled(d.groupName, d.year, 'Ile-Ife Stake YSA')}`, body: 'Two stakes now, same family. Screenshot it and see you Tuesday and Friday.' }),
  board: (d) => ({ headline: d.headline, body: d.body }),
};

export function fallbackCaption<K extends ChapterId>(id: K, data: ChapterDataMap[K]): Caption {
  return (FALLBACK[id] as (d: ChapterDataMap[K]) => Caption)(data);
}

export function buildStory(stats: GroupStats, ai: Interpretation | null, opts: StoryOptions = {}): Chapter[] {
  const chapters: Chapter[] = [];
  const push = <K extends ChapterId>(id: K, data: ChapterDataMap[K]) => {
    const aiCaption = id === 'board' ? undefined : ai?.captions[id];
    chapters.push({ id, data, caption: aiCaption ?? fallbackCaption(id, data), captionSource: aiCaption ? 'ai' : 'fallback' } as Chapter);
  };
  const { totals, leaders, bursts, rhythm } = stats;
  const members = stats.members.filter((m) => displayName(m.name).trim());
  const boards = buildBoards(stats, ['bench', 'photos', 'stickers', 'tags', 'double', 'night', 'essays', 'killers', 'oneword']);
  const board = (key: string) => {
    const b = boards.get(key);
    if (b) push('board', b);
  };
  const ranked = (pick: (m: (typeof members)[number]) => number, min = 1) =>
    members
      .map((m) => ({ name: displayName(m.name), count: pick(m) }))
      .filter((r) => r.count >= min)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 5);
  const headline = (i: number): Headline => ({ date: bursts[i]!.date, count: bursts[i]!.count, members: bursts[i]!.members, topic: ai?.burstTopics[i] ?? null });
  const rep = ai?.courseRep ? [{ member: ai.courseRep.member, title: 'Honorary Stake YSA Rep', reason: ai.courseRep.reason }] : [];
  const hall = hallOfFame([...rep, ...(ai?.awards ?? [])], superlatives(stats));

  push('cover', { groupName: stats.groupName, year: stats.scope.year, from: stats.scope.from, to: stats.scope.to, messages: totals.messages, members: totals.activeMembers, activeDays: stats.days.active });
  push('big-number', { messages: totals.messages, words: totals.words, media: totals.media, perDay: Math.round(totals.messages / Math.max(1, stats.days.active)), days: stats.days.active });

  if (bursts[0]) push('headline-act', headline(0));
  if (bursts.length >= 3) push('breaking-news', { items: bursts.map((_, i) => headline(i)) });
  if (stats.months.length >= MIN.months) push('exam-season', { months: stats.months, peak: stats.peakMonth, quiet: stats.quietestMonth });
  if (rhythm.peakHour !== null && rhythm.peakWeekday !== null) {
    push('clock', { hours: rhythm.hours, weekdays: rhythm.weekdays, peakHour: rhythm.peakHour, peakDay: rhythm.peakWeekday, nightShare: rhythm.nightShare });
  }

  if (totals.activeMembers >= MIN.members) {
    push('main-characters', {
      cards: members.slice(0, 5).map((m, i) => ({
        name: displayName(m.name),
        messages: m.messages,
        share: m.messages / (totals.messages || 1),
        rank: i + 1,
        peakHour: m.peakHour,
        award: hall.find((a) => a.member === displayName(m.name))?.title ?? null,
      })),
    });
  }
  board('bench');

  const queens = new Set(opts.queens ?? []);
  const queenRows = members.filter((m) => queens.has(m.name)).slice(0, 5).map((m) => ({ name: displayName(m.name), count: m.messages }));
  if (queenRows.length >= MIN.rows) push('queens', { rows: queenRows });

  if (stats.ysa.birthdays >= 15 && stats.ysa.birthdayLeaders.length >= MIN.rows) {
    push('birthday-squad', { total: stats.ysa.birthdays, rows: stats.ysa.birthdayLeaders.slice(0, 5).map(person) });
  }

  const pairs = stats.duos.filter((d) => d.count >= MIN.pair).slice(0, 5).map((d) => ({ a: displayName(d.a), b: displayName(d.b), count: d.count }));
  if (pairs.length >= 1) push('couples', { pairs });
  const beefs = stats.beefs.filter((b) => b.rallies >= MIN.rallies).slice(0, 5).map((b) => ({ a: displayName(b.a), b: displayName(b.b), count: b.rallies, longest: b.longest }));
  if (beefs.length >= 1) push('beef', { pairs: beefs });

  const oracles = members
    .filter((m) => m.messages >= MIN.oracleMessages)
    .map((m) => ({ m, ratio: m.pulled / m.messages }))
    .sort((a, b) => b.ratio - a.ratio);
  if (oracles.length >= MIN.rows) {
    const top = oracles[0]!;
    push('real-oracle', {
      name: displayName(top.m.name),
      replies: top.m.pulled,
      messages: top.m.messages,
      ratio: top.ratio,
      runners: oracles.slice(1, 4).map((o) => ({ name: displayName(o.m.name), ratio: o.ratio })),
    });
  }

  if ((ai?.tribes.length ?? 0) >= 2) push('tribes', { tribes: ai!.tribes });
  board('tags');
  board('double');

  const sells = new Map((ai?.market ?? []).map((x) => [x.member, x.sells]));
  const sellers = ranked((m) => m.prices, MIN.sellerPosts).map((r) => ({ name: r.name, posts: r.count, sells: sells.get(r.name) ?? null }));
  if (sellers.length >= 1) push('market', { sellers });
  const customers = ranked((m) => m.inquiries, MIN.inquiries);
  if (customers.length >= MIN.rows) push('customers', { rows: customers });

  if ((leaders.questions[0]?.count ?? 0) >= MIN.questions) push('ask-and-answer', { askers: leaders.questions.map(person), answerers: leaders.answers.map(person) });
  if ((leaders.links[0]?.count ?? 0) >= MIN.links) push('the-plug', { rows: leaders.links.map(person), domains: stats.domains.map((d) => ({ name: d.key, count: d.count })) });
  const lords = [...members].filter((m) => m.channels > 0).sort((a, b) => b.channels - a.channels);
  if ((lords[0]?.channels ?? 0) >= MIN.channels) {
    push('channel-lord', {
      rows: lords.slice(0, 4).map((m) => ({ name: displayName(m.name), count: m.channels, channels: m.channelSet.size })),
      total: members.reduce((a, m) => a + m.channels, 0),
      people: lords.length,
    });
  }
  board('photos');
  board('stickers');
  board('night');

  const gone = [...members].sort((a, b) => b.longestAbsence - a.longestAbsence)[0];
  push('ghosts', { silent: totals.silentMembers, known: totals.knownMembers, joined: totals.joined, left: totals.left, vanished: gone && gone.longestAbsence >= 14 ? { name: displayName(gone.name), count: gone.longestAbsence } : null });
  if (totals.deleted >= MIN.deleted) push('deleted', { total: totals.deleted, edited: totals.edited, rows: leaders.deleted.map(person) });
  board('essays');
  board('killers');
  board('oneword');

  const aiWords = ai?.wordsOfTheYear ?? [];
  if (aiWords.length) push('words-of-year', { words: [...aiWords].sort((a, b) => b.count - a.count) });
  if (stats.emoji.length >= 5 && stats.emoji[0]!.count >= 10) {
    push('emoji-wall', { emojis: stats.emoji.slice(0, 8).map((e) => ({ emoji: e.key, count: e.count })), total: totals.emoji });
  }
  push('by-the-numbers', { stats: receipts(stats) });
  if (stats.ysa.osogboMentions >= 3 || (stats.ysa.gatheringDayMessages >= 100 && (stats.days.longestStreak?.days ?? 0) >= 7)) {
    const st = stats.days.longestStreak;
    push('stake-milestone', {
      tuesday: stats.ysa.tuesdayMessages,
      friday: stats.ysa.fridayMessages,
      gatheringTotal: stats.ysa.gatheringDayMessages,
      osogboMentions: stats.ysa.osogboMentions,
      osogboPeakDate: stats.ysa.osogboPeakDate,
      streakDays: st?.days ?? null,
      streakRange: st ? `${dayLabel(st.start)} to ${dayLabel(st.end)}` : null,
      year: stats.scope.year,
    });
  }
  if (hall.length >= MIN.awards) push('awards', { awards: hall, group: ai?.groupPersonality ?? null });

  push('final-flyer', {
    groupName: stats.groupName,
    year: stats.scope.year,
    messages: totals.messages,
    groupTitle: ai?.groupPersonality?.title ?? null,
    topYappers: members.slice(0, 5).map((m) => displayName(m.name)),
    topWords: aiWords.slice(0, 5).map((w) => w.text),
  });

  return chapters;
}

export function plannedChapters(stats: GroupStats, opts: StoryOptions = {}): ChapterId[] {
  const fromData = new Set<ChapterId>(buildStory(stats, null, opts).map((c) => c.id));
  return CHAPTER_IDS.filter((id) => !CODE_ONLY.has(id) && (fromData.has(id) || id === 'words-of-year' || id === 'tribes'));
}
