import type { GroupStats, MemberStat } from '../analytics/group';
import { displayName } from '../ai/interpret';

export type BoardColor = 'lavender' | 'yellow' | 'green' | 'red' | 'cream' | 'coal';
export type BoardLayout = 'podium' | 'receipt' | 'bars';

export interface Board {
  key: string;
  title: string;
  unit: string;
  color: BoardColor;
  layout: BoardLayout;
  rankStart?: number;
  rows: { name: string; count: number }[];
  headline: string;
  body: string;
}

const n = (x: number) => x.toLocaleString('en-US');

interface Spec {
  key: string;
  title: string;
  unit: string;
  layout?: BoardLayout;
  rankStart?: number;
  pick?: (m: MemberStat) => number;
  min?: number;
  headline: (name: string, v: string) => string;
  body: (name: string, v: string) => string;
}

export const BOARD_SPECS: Spec[] = [
  {
    key: 'bench', title: 'Just Outside Top 5', unit: 'messages', layout: 'bars', rankStart: 6,
    headline: () => 'Ranks 6 to 10',
    body: (name, v) => `${name} sent ${v} messages and landed at #6. Right behind the top five.`,
  },
  {
    key: 'couples', title: 'Best Chat Duos', unit: 'replies',
    headline: (name) => `${name} stay on the same wavelength`,
    body: (_, v) => `${v} quick replies back and forth. When one types, the other is already online.`,
  },
  {
    key: 'angry', title: 'Loudest Keyboard', unit: 'shouts', pick: (m) => m.shouts + m.exclaims,
    headline: (name) => `${name} types with full volume`,
    body: (_, v) => `${v} messages in caps or extra punctuation. We can hear you from the back row.`,
  },
  {
    key: 'tags', title: 'The @Mention Squad', unit: 'tags', pick: (m) => m.mentions,
    headline: (name) => `${name} takes roll call in chat`,
    body: (_, v) => `${v} @mentions this year. Nobody gets to mute this group in peace.`,
  },
  {
    key: 'night', title: 'Midnight Owls', unit: 'after midnight', pick: (m) => m.night,
    headline: (name) => `${name} forgets what bedtime is`,
    body: (_, v) => `${v} messages between midnight and 5 AM. Go and sleep.`,
  },
  {
    key: 'morning', title: 'Early Risers', unit: 'before 9AM', pick: (m) => m.early,
    headline: (name) => `${name} is online before sunrise`,
    body: (_, v) => `${v} messages before 9 AM. Already texting before most people brush.`,
  },
  {
    key: 'alarm', title: 'The Alarm Clocks', unit: 'mornings', pick: (m) => m.firstOfDay,
    headline: (name) => `${name} opens the gate every morning`,
    body: (_, v) => `First person to speak on ${v} days. Someone has to wake the group up.`,
  },
  {
    key: 'lecture', title: 'Daytime Texters', unit: 'daytime messages', pick: (m) => m.lecture,
    headline: (name) => `${name} never leaves the chat dry`,
    body: (_, v) => `${v} messages on weekdays between 8 AM and 4 PM. Multitasking champion.`,
  },
  {
    key: 'stickers', title: 'Sticker Distributors', unit: 'stickers', pick: (m) => m.media.sticker ?? 0,
    headline: (name) => `${name} refuses to type when a sticker fits`,
    body: (_, v) => `${v} stickers dropped. Why use English when one face says it all.`,
  },
  {
    key: 'resurrect', title: 'Chat Revivers', unit: 'revivals', pick: (m) => m.starters,
    headline: (name) => `${name} wakes up dead chats`,
    body: (_, v) => `Restarted the chat ${v} times after hours of silence. Refusing to let the group sleep.`,
  },
  {
    key: 'killers', title: 'Closing Prayer Committee', unit: 'chats ended', pick: (m) => m.killers,
    headline: (name) => `Once ${name} types, everyone closes WhatsApp`,
    body: (_, v) => `Sent the last message before a 3-hour silence ${v} times. Basically gave the closing prayer.`,
  },
  {
    key: 'oneword', title: 'The "Ok" & "Amen" Club', unit: 'one-word replies', pick: (m) => m.oneWord,
    headline: (name) => `${name} saves data one word at a time`,
    body: (_, v) => `${v} one-word replies. Short, neat, and zero extra syllables.`,
  },
  {
    key: 'essays', title: 'Conference Talk Writers', unit: 'essays', pick: (m) => m.essays, min: 3,
    headline: (name) => `${name} writes full talks in WhatsApp`,
    body: (_, v) => `${v} messages of 40+ words. Ready for the pulpit at any time.`,
  },
  {
    key: 'double', title: 'Serial Double Texters', unit: 'streaks', pick: (m) => m.doubleTexts,
    headline: (name) => `${name} replies to ${name}`,
    body: (_, v) => `Sent 3+ messages in a row ${v} times. Holding a whole council meeting solo.`,
  },
  {
    key: 'photos', title: 'Stake Photographers', unit: 'photos', pick: (m) => m.media.image ?? 0,
    headline: (name) => `${name} has all the pictures`,
    body: (_, v) => `${v} photos shared. Gathering flyers, group shots, and receipts.`,
  },
  {
    key: 'voice', title: 'Voice Note Speakers', unit: 'voice notes', pick: (m) => m.media.audio ?? 0,
    headline: (name) => `${name} prefers the microphone`,
    body: (_, v) => `${v} voice notes. Typing is clearly optional.`,
  },
  {
    key: 'polls', title: 'Poll Coordinators', unit: 'polls', pick: (m) => m.media.poll ?? 0, min: 3,
    headline: (name) => `${name} puts everything to a vote`,
    body: (_, v) => `${v} polls created. Deciding Tuesday and Friday plans by common consent.`,
  },
  {
    key: 'weekend', title: 'Weekend Regulars', unit: 'weekend messages', pick: (m) => m.weekend,
    headline: (name) => `${name} runs Saturday and Sunday`,
    body: (_, v) => `${v} messages on weekends. Always active around church days.`,
  },
  {
    key: 'punct', title: 'Extra Punctuation', unit: 'messages', pick: (m) => m.exclaims,
    headline: (name) => `${name} never uses just one mark`,
    body: (_, v) => `${v} messages with repeated exclamation or question marks. Always urgent.`,
  },
  {
    key: 'edits', title: 'Fast Repentance Editors', unit: 'edits', pick: (m) => m.edited,
    headline: (name) => `${name} fixes typos at light speed`,
    body: (_, v) => `${v} messages edited after sending. We still saw the first draft.`,
  },
  {
    key: 'ghosts', title: 'Back From Break', unit: 'days away', pick: (m) => m.longestAbsence, min: 21,
    headline: (name) => `${name} walked back in like nothing happened`,
    body: (_, v) => `Quiet for ${v} days straight, then popped up asking what they missed.`,
  },
  {
    key: 'novel', title: 'The Stake Chroniclers', unit: 'words', pick: (m) => m.words,
    headline: (name) => `${name} wrote a whole book`,
    body: (_, v) => `${v} words typed this year. Future stake historians will say thank you.`,
  },
  {
    key: 'attendance', title: 'Full Attendance', unit: 'days active', pick: (m) => m.activeDays,
    headline: (name) => `${name} never misses roll call`,
    body: (_, v) => `Showed up on ${v} different days. Better attendance than Sunday morning.`,
  },
];

export const MAX_BOARDS = 18;

export function buildBoards(stats: GroupStats, only?: readonly string[]): Map<string, Board> {
  const out = new Map<string, Board>();
  const colors: BoardColor[] = ['lavender', 'yellow', 'green', 'red', 'cream', 'coal'];
  const members = stats.members.filter((m) => displayName(m.name).trim());
  const layouts: BoardLayout[] = ['podium', 'receipt', 'bars'];
  const specs = only ? only.map((k) => BOARD_SPECS.find((s) => s.key === k)).filter((s): s is Spec => !!s) : BOARD_SPECS;
  specs.forEach((spec, i) => {
    let rows: { name: string; count: number }[];
    if (spec.key === 'bench') rows = members.slice(5, 10).map((m) => ({ name: displayName(m.name), count: m.messages }));
    else if (spec.key === 'couples') rows = stats.duos.slice(0, 5).map((d) => ({ name: `${displayName(d.a)} & ${displayName(d.b)}`, count: d.count }));
    else
      rows = members
        .map((m) => ({ name: displayName(m.name), count: spec.pick!(m) }))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
        .slice(0, 5);
    if (rows.length < 3 || rows[0]!.count < (spec.min ?? 5)) return;
    const top = rows[0]!;
    out.set(spec.key, {
      key: spec.key,
      title: spec.title,
      unit: spec.unit,
      color: colors[i % colors.length]!,
      layout: spec.layout ?? layouts[i % layouts.length]!,
      ...(spec.rankStart ? { rankStart: spec.rankStart } : {}),
      rows,
      headline: spec.headline(top.name, n(top.count)),
      body: spec.body(top.name, n(top.count)),
    });
  });
  return new Map([...out].slice(0, MAX_BOARDS));
}
