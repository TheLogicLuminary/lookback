import { AI_LIMITS, AWARD_IDEAS, MAX_AWARDS } from '../../config/lookback';
import { wordsIn, type GroupStats } from '../analytics/group';
import { CHAPTER_IDS, type Caption, type ChapterId } from '../story/ids';
import type { ChatMessage, ParsedChat } from '../types';
import type { LlmClient, Schema } from './gemini';

export interface Award {
  member: string;
  title: string;
  reason: string;
}

export interface Tribe {
  name: string;
  line: string;
  members: string[];
}

export interface Interpretation {
  wordsOfTheYear: { text: string; count: number }[];
  burstTopics: Record<number, string>;
  awards: Award[];
  courseRep: { member: string; reason: string } | null;
  groupPersonality: { title: string; line: string } | null;
  tribes: Tribe[];
  market: { member: string; sells: string }[];
  captions: Partial<Record<ChapterId, Caption>>;
  dropped: { field: string; reason: string }[];
}

const CHAPTER_BRIEFS: Record<ChapterId, string> = {
  cover: 'Opening flyer for the Ile-Ife Nigeria Stake YSA group and year. Do not repeat the group name in the headline.',
  'big-number': 'The total number of messages this year (FACTS.totals.messages) and words typed (FACTS.totals.words).',
  'headline-act': 'Only the single busiest burst, FACTS.bursts[0]: its day, message count and what it was about.',
  'breaking-news': 'All five loudest bursts in FACTS.bursts, told like breaking news headlines.',
  'exam-season': 'How activity rose and fell across the months: FACTS.peakMonth and FACTS.quietestMonth.',
  clock: 'The hour of the day the group is busiest (FACTS.rhythm.peakHour), peak weekday, and after-midnight share (FACTS.rhythm.nightSharePercent). Note: YSA gathering activities are on Tuesdays and Fridays.',
  'main-characters': 'The five members who sent the most messages, FACTS.leaders.talkers. They are the main characters.',
  queens: 'The sisters in FACTS.members marked queen: true who talked the most.',
  'birthday-squad': 'How many Happy Birthday messages this stake sent (FACTS.birthdays.total) and the top birthday well-wishers (FACTS.birthdays.leaders).',
  couples: 'The pairs who reply to each other the most, FACTS.duo first. Iconic chat duos and tag-team buddies who always bounce off each other. Keep it fun and platonic, never imply romance, dating, or matchmaking.',
  beef: 'The pairs in FACTS.backAndForth who keep going back and forth fast: friendly debate board, all in good fun.',
  'real-oracle': 'The single member in FACTS.oracle whose messages pull the highest reply rate. Name FACTS.oracle.member and use their exact percentage.',
  tribes: 'The fellowship interest crews you found (your tribes picks).',
  market: 'The YSA entrepreneurs and sellers in your market picks: who sells what in this group. Supporting local Ile-Ife & Osogbo YSA talent.',
  customers: 'Members who keep replying to price posts: always asking how much, rarely buying.',
  'ask-and-answer': 'Who asked the most questions and who answered the most: the YSA help desk.',
  'the-plug': 'Who shares the most links, FACTS.leaders.links.',
  'channel-lord': 'Who keeps dropping WhatsApp channel links, FACTS.channels: keeping everybody plugged in.',
  ghosts: 'Of FACTS.totals.joined people who joined this year, FACTS.totals.silentMembers never sent a message; FACTS.totals.left people left or moved on (some perhaps to the new Osogbo Stake!).',
  deleted: 'Deleted messages (FACTS.totals.deleted, FACTS.leaders.deleted) and edited ones (FACTS.totals.edited): fast fingers and quick repentance.',
  'words-of-year': 'The words and phrases this group lived on (your wordsOfTheYear picks).',
  'emoji-wall': 'The top emojis that defined this stake chat (FACTS.topEmoji).',
  'by-the-numbers': 'The whole year in raw counts: words, media, emoji, links, longest streak.',
  'stake-milestone': 'Tribute slide celebrating Ile-Ife Nigeria Stake YSA Tuesday & Friday gatherings (FACTS.stakeMilestone) and the historic year Ile-Ife Stake split to birth Osogbo Stake.',
  awards: 'The Ile-Ife Nigeria Stake YSA Hall of Fame, a long list of awards for everyone: hype up the awards night, no single winner.',
  'final-flyer': 'Closing flyer, a warm, celebratory sign-off for Ile-Ife Nigeria Stake YSA (and a loving nod to birthing Osogbo Stake—two stakes, one YSA family).',
  board: '',
};

const PHONE_NAME = /^\+?[\d\s()-]{7,}$/;
const NUMBER_RE = /\d[\d,]*(?:\.\d+)?/g;

export function displayName(name: string): string {
  return PHONE_NAME.test(name) ? `### *** ${name.replace(/\D/g, '').slice(-4)}` : name;
}

const hourLabel = (h: number | null) => (h === null ? null : h === 0 ? '12 AM' : h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h - 12} PM`);
const dayLabel = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const monthLabel = (key: string | null) => (key ? new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) : null);

function scrub(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, '[link]')
    .replace(/@\d+/g, '@member')
    .replace(/\+?\d[\d\s-]{6,}\d/g, '[number]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

function spread<T>(items: readonly T[], n: number): T[] {
  if (items.length <= n) return [...items];
  const step = items.length / n;
  return Array.from({ length: n }, (_, i) => items[Math.floor(i * step)]!);
}

export function buildFacts(stats: GroupStats, chat: ParsedChat, queens: ReadonlySet<string> = new Set()) {
  const texts = chat.messages.filter((m) => m.kind === 'text' && m.text.trim());
  const sampleFor = (pick: (m: ChatMessage) => boolean, n: number) => spread(texts.filter(pick), n).map((m) => scrub(m.text)).filter(Boolean);
  const awardees = stats.members.filter((m) => displayName(m.name).trim().length > 0).slice(0, AI_LIMITS.maxAwardees);

  return {
    group: { name: stats.groupName, year: stats.scope.year, from: stats.scope.from && dayLabel(stats.scope.from), to: stats.scope.to && dayLabel(stats.scope.to) },
    totals: stats.totals,
    rhythm: { peakHour: hourLabel(stats.rhythm.peakHour), nightSharePercent: Math.round(stats.rhythm.nightShare * 100) },
    duo: stats.duo && { members: [displayName(stats.duo.a), displayName(stats.duo.b)], replies: stats.duo.count },
    oracle: (() => {
      const top = stats.members
        .filter((m) => displayName(m.name).trim() && m.messages >= 200)
        .map((m) => ({ member: displayName(m.name), replies: m.pulled, messages: m.messages, ratioPercent: Math.round((m.pulled / m.messages) * 100) }))
        .sort((a, b) => b.ratioPercent - a.ratioPercent || b.replies - a.replies)[0];
      return top ?? null;
    })(),
    backAndForth: stats.beefs.slice(0, 3).map((b) => ({ members: [displayName(b.a), displayName(b.b)], replies: undefined, rallies: b.rallies, longestRally: b.longest })),
    busiestDay: stats.days.busiest && { date: dayLabel(stats.days.busiest.date), messages: stats.days.busiest.count },
    longestStreakDays: stats.days.longestStreak?.days ?? null,
    peakMonth: monthLabel(stats.peakMonth),
    quietestMonth: monthLabel(stats.quietestMonth),
    leaders: Object.fromEntries(
      Object.entries(stats.leaders).map(([k, v]) => [k, Array.isArray(v) ? v.slice(0, 3).map((c) => ({ member: displayName(c.key), count: c.count })) : v && { member: displayName(v.name), words: v.words }]),
    ),
    bursts: stats.bursts.slice(0, AI_LIMITS.maxBusyDays).map((b, index) => ({
      index,
      date: dayLabel(b.date),
      messages: b.count,
      members: b.members,
      sample: sampleFor((m) => m.ts >= b.start && m.ts <= b.end, AI_LIMITS.maxSamplePerDay),
    })),
    channels: {
      total: stats.members.reduce((a, m) => a + m.channels, 0),
      people: stats.members.filter((m) => m.channels > 0).length,
      top: [...stats.members].sort((a, b) => b.channels - a.channels).filter((m) => m.channels > 0).slice(0, 3).map((m) => ({ member: displayName(m.name), links: m.channels, differentChannels: m.channelSet.size })),
    },
    wordCandidates: [...stats.wordCandidates.phrases, ...stats.wordCandidates.words].slice(0, AI_LIMITS.maxWordCandidates).map((c) => ({ text: c.key, count: c.count })),
    topEmoji: stats.emoji.slice(0, 8).map((e) => ({ emoji: e.key, count: e.count })),
    birthdays: {
      total: stats.ysa.birthdays,
      leaders: stats.ysa.birthdayLeaders.slice(0, 5).map((c) => ({ member: displayName(c.key), count: c.count })),
    },
    stakeMilestone: {
      tuesdayMessages: stats.ysa.tuesdayMessages,
      fridayMessages: stats.ysa.fridayMessages,
      gatheringDayMessages: stats.ysa.gatheringDayMessages,
      osogboMentions: stats.ysa.osogboMentions,
      osogboPeakDate: stats.ysa.osogboPeakDate && dayLabel(stats.ysa.osogboPeakDate),
      longestStreakDays: stats.days.longestStreak?.days ?? null,
    },
    members: awardees.map((s) => ({
      member: displayName(s.name),
      messages: s.messages,
      night: s.night,
      voiceNotes: s.media.audio ?? 0,
      stickers: s.media.sticker ?? 0,
      links: s.links,
      questions: s.questions,
      answers: s.answers,
      starters: s.starters,
      deleted: s.deleted,
      tags: s.mentions,
      priceMessages: s.prices,
      repliesReceived: s.pulled,
      ...(queens.has(s.name) ? { queen: true } : {}),
      distinctWords: s.distinct,
      sample: sampleFor((m) => m.author === s.name, AI_LIMITS.maxSamplePerMember),
    })),
  };
}

export type Facts = ReturnType<typeof buildFacts>;

const SYSTEM = `You are the funniest friend in the Ile-Ife Nigeria Stake YSA WhatsApp group (The Church of Jesus Christ of Latter-day Saints), writing the captions and awards for your group's year-in-review slides.

Real context about this stake (weave in naturally only when relevant, never force it onto every slide):
- This is Ile-Ife Nigeria Stake YSA, a whole stake, not one ward.
- Regular YSA gathering activities happen on Tuesdays and Fridays.
- A big milestone this year: Ile-Ife Nigeria Stake grew big enough to split and birth Osogbo Stake. Same YSA family, just two stakes now.

How to write (this matters more than anything):
- Sound like a real, sharp, funny human friend talking after church or walking back from Friday gathering. Deadpan observations, dry wit, short punchy sentences, unexpected punchlines, light effortless Nigerian English where it fits naturally.
- Keep it clean, kind, and respectful of the Savior and sacred things, while still being genuinely hilarious.
- NEVER sound like an AI or a corporate copywriter. Specifically:
  - ZERO em-dashes (—) and ZERO en-dashes (–). Use a period or comma, or just write two short sentences.
  - ZERO semicolons (;) and NO unnecessary punctuation (no "!!", "??", "..." spam).
  - NO AI buzzwords or cliches: never use "energy", "vibe", "vibes", "chaos", "organized chaos", "institution", "legendary", "epic", "iconic", "delve", "tapestry", "testament", "unstoppable", "journey", "seasoning", "missionaries of", "quietly", "proper X behavior", "full X mode".
  - NO "Not just X, it's Y" or "Did not come to X, came to Y" or "From X to Y, this year gave us A, B, C, and D" templates.
  - NO lazy lists of three or four abstract nouns ("fellowship, gist, growth, and screenshots" / "laughs, love, and fellowship"). Make ONE concrete, funny point instead.
  - Keep captions short and tight: headlines 3 to 7 words, bodies 10 to 22 words. Leave room for the punchline to land.
  - NEVER explain how stats or metrics were calculated (do not mention counting rules, time windows, or methodology). Just tell the joke.

Examples of the exact tone we want (riff on this voice, do not copy):
- "Alexander had 504 messages and Kelvin had 503. One single text decided first place."
- "730 happy birthday messages. At this point this group is just a calendar with jokes."
- "October did all the heavy lifting. August barely logged in."
- "10 PM is when everyone suddenly finds their phone. Only 1% after midnight though, good saints."
- "GOZIE led the delete board. Whatever was in those messages stays between you and heaven."
- "34 people moved on this year, plenty of them to the new Osogbo Stake. Same family, new group chat."

Data and safety rules:
- Every joke must come from something real in FACTS. Use ONLY numbers that appear in FACTS; never invent or calculate a number.
- Never quote a message word for word (no 6+ consecutive words from any chat message). Joke about habits, timing, and topics instead.
- Tease gently, never wound: nothing about looks, worthiness, testimony, intelligence, real money, or health. No profanity, slurs, or crude content, and never claim two real members are actually dating.
- wordsOfTheYear: choose 5 to 8 entries from FACTS.wordCandidates EXACTLY as written, picking real group catchphrases and running topics while skipping plain grammar filler ("of the", "for the", "if you", "will be", "i no" unless truly a catchphrase).
- burstTopics: for each burst in FACTS.bursts, give a short clear topic (at most 7 words, no member names).
- awards: hand a witty, original title (2 to 6 words) to as many members in FACTS.members as you can, up to ${MAX_AWARDS}, one per member, all unique. Do not repeat formulaic patterns like "Minister of X" or "Chief X Officer" over and over. Read each member's numbers and sample to write a short, dry, genuinely funny one-line reason. Ideas to riff on (not copy): ${AWARD_IDEAS.join('; ')}.
- courseRep: the member who posts stake announcements and Tuesday/Friday gathering updates, with one funny line.
- groupPersonality: a short witty title (2 to 5 words) for Ile-Ife Stake YSA and one punchy line.
- tribes: from distinctWords and sample, find 3 to 5 real sub-crews in this chat (short funny name of 2 to 4 words, 2 to 5 members supported by the data, one funny line).
- market: for members with priceMessages above 0 whose sample shows they sell something, name what they sell in at most 5 words. Skip activity fees or transport fares.
- Members marked queen: true are sisters; give them fitting titles where it lands. Never guess anyone else's gender.
- captions: one per chapter in CHAPTERS, in order. Headline up to 7 words, body up to 24 words. No hashtags, no em-dashes, no en-dashes, no semicolons.`;

function schemaFor(chapters: readonly ChapterId[], members: string[], bursts: number): Schema {
  return {
    type: 'OBJECT',
    properties: {
      wordsOfTheYear: { type: 'ARRAY', items: { type: 'STRING' } },
      burstTopics: {
        type: 'ARRAY',
        items: { type: 'OBJECT', properties: { index: { type: 'INTEGER' }, topic: { type: 'STRING' } }, required: ['index', 'topic'] },
      },
      awards: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            member: { type: 'STRING', enum: members.length ? members : ['none'] },
            title: { type: 'STRING' },
            reason: { type: 'STRING' },
          },
          required: ['member', 'title', 'reason'],
        },
      },
      courseRep: {
        type: 'OBJECT',
        properties: { member: { type: 'STRING', enum: members.length ? members : ['none'] }, reason: { type: 'STRING' } },
        required: ['member', 'reason'],
      },
      groupPersonality: { type: 'OBJECT', properties: { title: { type: 'STRING' }, line: { type: 'STRING' } }, required: ['title', 'line'] },
      tribes: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { name: { type: 'STRING' }, line: { type: 'STRING' }, members: { type: 'ARRAY', items: { type: 'STRING', enum: members.length ? members : ['none'] } } },
          required: ['name', 'line', 'members'],
        },
      },
      market: {
        type: 'ARRAY',
        items: { type: 'OBJECT', properties: { member: { type: 'STRING', enum: members.length ? members : ['none'] }, sells: { type: 'STRING' } }, required: ['member', 'sells'] },
      },
      captions: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { chapter: { type: 'STRING', enum: [...chapters] }, headline: { type: 'STRING' }, body: { type: 'STRING' } },
          required: ['chapter', 'headline', 'body'],
        },
      },
    },
    required: bursts ? ['wordsOfTheYear', 'burstTopics', 'awards', 'courseRep', 'groupPersonality', 'captions'] : ['wordsOfTheYear', 'awards', 'courseRep', 'groupPersonality', 'captions'],
  };
}

interface Raw {
  wordsOfTheYear?: string[];
  burstTopics?: { index?: number; topic?: string }[];
  awards?: { member?: string; title?: string; reason?: string }[];
  courseRep?: { member?: string; reason?: string };
  groupPersonality?: { title?: string; line?: string };
  tribes?: { name?: string; line?: string; members?: string[] }[];
  market?: { member?: string; sells?: string }[];
  captions?: { chapter?: string; headline?: string; body?: string }[];
}

export async function interpret(
  client: LlmClient,
  facts: Facts,
  chapters: readonly ChapterId[],
  isQuote: (text: string) => boolean = () => false,
  signal?: AbortSignal,
): Promise<Interpretation> {
  const raw = await client.generateJson<Raw>({
    system: SYSTEM,
    prompt: [
      `CHAPTERS (write each caption about its own subject only):\n${JSON.stringify(chapters.map((id) => ({ chapter: id, about: CHAPTER_BRIEFS[id] })))}`,
      `FACTS:\n${JSON.stringify(facts)}`,
    ].join('\n\n'),
    schema: schemaFor(chapters, facts.members.map((m) => m.member), facts.bursts.length),
    temperature: 0.8,
    signal,
  });
  return validate(raw, facts, isQuote);
}

export function validate(raw: Raw, facts: Facts, isQuote: (text: string) => boolean = () => false): Interpretation {
  const allowed = new Set<string>([...Array.from({ length: 11 }, (_, i) => String(i))]);
  for (const m of JSON.stringify(facts).matchAll(NUMBER_RE)) allowed.add(String(Number(m[0].replace(/,/g, ''))));
  const dropped: Interpretation['dropped'] = [];
  const honest = (field: string, text: string) => {
    const bad = [...text.matchAll(NUMBER_RE)].map((m) => m[0]).filter((n) => !allowed.has(String(Number(n.replace(/,/g, '')))));
    if (bad.length) dropped.push({ field, reason: `numbers not in facts: ${bad.join(', ')}` });
    if (!bad.length && isQuote(text)) {
      dropped.push({ field, reason: 'quotes a message' });
      return false;
    }
    return bad.length === 0;
  };
  const clean = (s: unknown) =>
    typeof s === 'string'
      ? s
          .replace(/\s*[—–]\s*/g, ', ')
          .replace(/\s*;\s*/g, '. ')
          .replace(/([!?]){2,}/g, '$1')
          .replace(/\s+/g, ' ')
          .trim()
      : '';

  const candidates = new Map(facts.wordCandidates.map((c) => [c.text.toLowerCase(), c]));
  const wordsOfTheYear = (raw.wordsOfTheYear ?? [])
    .map((w) => candidates.get(clean(w).toLowerCase()))
    .filter((c): c is { text: string; count: number } => !!c)
    .filter((c, i, arr) => arr.findIndex((x) => x.text === c.text) === i)
    .slice(0, 8);

  const burstTopics: Record<number, string> = {};
  for (const b of raw.burstTopics ?? []) {
    const topic = clean(b.topic);
    if (Number.isInteger(b.index) && b.index! >= 0 && b.index! < facts.bursts.length && topic && honest(`burstTopics.${b.index}`, topic)) {
      burstTopics[b.index!] = topic;
    }
  }

  const members = new Set(facts.members.map((m) => m.member));
  const awards: Award[] = [];
  for (const a of raw.awards ?? []) {
    const member = clean(a.member);
    const title = clean(a.title);
    const reason = clean(a.reason);
    if (!members.has(member) || !title || title.split(/\s+/).length > 10 || !reason) continue;
    if (awards.some((x) => x.member === member || x.title.toLowerCase() === title.toLowerCase())) continue;
    if (!honest(`awards.${member}`, `${title} ${reason}`)) continue;
    awards.push({ member, title, reason });
    if (awards.length >= MAX_AWARDS) break;
  }

  const rep = raw.courseRep;
  const courseRep =
    rep && members.has(clean(rep.member)) && clean(rep.reason) && honest('courseRep', clean(rep.reason))
      ? { member: clean(rep.member), reason: clean(rep.reason) }
      : null;

  const gp = raw.groupPersonality;
  const groupPersonality = gp && clean(gp.title) && honest('groupPersonality', `${gp.title} ${gp.line}`) ? { title: clean(gp.title), line: clean(gp.line) } : null;

  const tribes: Tribe[] = [];
  for (const t of raw.tribes ?? []) {
    const name = clean(t.name);
    const line = clean(t.line);
    const tm = [...new Set((t.members ?? []).map(clean).filter((m) => members.has(m)))];
    if (!name || name.split(/\s+/).length > 6 || tm.length < 2 || tribes.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    if (honest(`tribes.${name}`, `${name} ${line}`)) tribes.push({ name, line, members: tm.slice(0, 6) });
    if (tribes.length >= 6) break;
  }

  const sellers = new Set(facts.members.filter((m) => m.priceMessages > 0).map((m) => m.member));
  const market: Interpretation['market'] = [];
  for (const x of raw.market ?? []) {
    const member = clean(x.member);
    const sells = clean(x.sells);
    if (!sellers.has(member) || !sells || sells.split(/\s+/).length > 8 || market.some((y) => y.member === member)) continue;
    if (honest(`market.${member}`, sells)) market.push({ member, sells });
  }

  const captions: Interpretation['captions'] = {};
  for (const c of raw.captions ?? []) {
    const id = CHAPTER_IDS.find((x) => x === c.chapter);
    const caption = { headline: clean(c.headline), body: clean(c.body) };
    if (!id || captions[id] || !caption.headline) continue;
    if (honest(`captions.${id}`, `${caption.headline} ${caption.body}`)) captions[id] = caption;
  }

  return { wordsOfTheYear, burstTopics, awards, courseRep, groupPersonality, tribes, market, captions, dropped };
}

const QUOTE_RUN = 6;

export function quoteChecker(chat: ParsedChat): (text: string) => boolean {
  const runs = new Set<string>();
  for (const m of chat.messages) {
    if (m.kind !== 'text') continue;
    const w = wordsIn(m.text);
    for (let i = 0; i + QUOTE_RUN <= w.length; i++) runs.add(w.slice(i, i + QUOTE_RUN).join(' '));
  }
  return (text) => {
    const w = wordsIn(text);
    for (let i = 0; i + QUOTE_RUN <= w.length; i++) if (runs.has(w.slice(i, i + QUOTE_RUN).join(' '))) return true;
    return false;
  };
}
