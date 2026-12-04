import type { GroupStats, MemberStat } from '../analytics/group';
import type { Award } from '../ai/interpret';
import { displayName } from '../ai/interpret';

const n = (x: number) => x.toLocaleString('en-US');
const s = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;

interface Rule {
  title: string;
  pick: (m: MemberStat) => number;
  line: (v: number, m: MemberStat) => string;
  min?: number;
  lowest?: boolean;
}

const RULES: Rule[] = [
  { title: 'Chief Yapper', pick: (m) => m.messages, line: (v) => `${s(v, 'message')}. Their keyboard never got a day off.` },
  { title: 'Chief Birthday Celebrant', pick: (m) => m.birthdays, min: 5, line: (v) => `Wished Happy Birthday ${s(v, 'time')}. Never misses a celebration.` },
  { title: 'Silent Observer in 4K', pick: (m) => m.messages, lowest: true, line: (v) => `Only ${s(v, 'message')} all year. Reading everything in peace.` },
  { title: 'Midnight Owl', pick: (m) => m.night, line: (v) => `${s(v, 'message')} between midnight and 5 AM. Sleep is clearly optional.` },
  { title: 'Early Morning Texter', pick: (m) => m.early, line: (v) => `${s(v, 'message')} before 9 AM. Already online before sunrise.` },
  { title: 'Daytime Multitasker', pick: (m) => m.lecture, line: (v) => `${s(v, 'message')} on weekdays between 8 AM and 4 PM. Always in the loop.` },
  { title: 'Weekend Regular', pick: (m) => m.weekend, line: (v) => `${s(v, 'message')} on Saturdays and Sundays.` },
  { title: 'Human Alarm Clock', pick: (m) => m.firstOfDay, line: (v) => `First to talk on ${s(v, 'day')}. Officially opens the group each morning.` },
  { title: 'Closing Prayer Committee', pick: (m) => m.killers, line: (v) => `Sent the last message before silence ${s(v, 'time')}. Basically closed the meeting.` },
  { title: 'Chat Reviver', pick: (m) => m.starters, line: (v) => `Restarted the chat ${s(v, 'time')} after hours of quiet.` },
  { title: 'Voice Note Speaker', pick: (m) => m.media.audio ?? 0, line: (v) => `${s(v, 'voice note')}. Recording a mini podcast for the stake.` },
  { title: 'Sticker Distributor', pick: (m) => m.media.sticker ?? 0, line: (v) => `${s(v, 'sticker')} dropped when words felt like too much work.` },
  { title: 'Official Stake Photographer', pick: (m) => m.media.image ?? 0, line: (v) => `${s(v, 'photo')} shared. Keeping the stake photo album full.` },
  { title: 'Stake Video Director', min: 5, pick: (m) => m.media.video ?? 0, line: (v) => `${s(v, 'video')} shared all year.` },
  { title: 'GIF Enthusiast', min: 5, pick: (m) => m.media.gif ?? 0, line: (v) => `${s(v, 'GIF')} instead of typing.` },
  { title: 'The Link Plug', pick: (m) => m.links + (m.media.document ?? 0), line: (v) => `${s(v, 'link or file', 'links and files')}. Half the stake only knows the venue because of them.` },
  { title: 'Most Curious Member', pick: (m) => m.questions, line: (v) => `${s(v, 'question')}. Asking what everybody else was shy to ask.` },
  { title: 'Unpaid Help Desk', pick: (m) => m.answers, line: (v) => `Answered ${s(v, 'question')}. Always first to respond.` },
  { title: 'Deleted It Before Anyone Saw', pick: (m) => m.deleted, line: (v) => `${s(v, 'deleted message')}. Fast fingers, quick repentance.` },
  { title: 'Quick-Edit Specialist', pick: (m) => m.edited, line: (v) => `Edited ${s(v, 'message')} after sending.` },
  { title: 'One-Word Reply Champ', pick: (m) => m.oneWord, line: (v) => `${s(v, 'one-word reply', 'one-word replies')}. Ok, lol, amen.` },
  { title: 'Conference Talk Writer', pick: (m) => m.essays, line: (v) => `${s(v, 'message')} of 40+ words. Ready for the pulpit anytime.` },
  { title: 'Longest Single Message', pick: (m) => m.longestWords, min: 30, line: (v) => `One message, ${n(v)} words. A whole Sunday lesson in one bubble.` },
  { title: 'LOUDEST KEYBOARD', min: 5, pick: (m) => m.shouts, line: (v) => `${s(v, 'message')} in full caps. Heard clearly from the back row.` },
  { title: 'Extra Punctuation', pick: (m) => m.exclaims, line: (v) => `${s(v, 'message')} with double punctuation. Always urgent.` },
  { title: 'Emoji Specialist', pick: (m) => m.emojiCount, line: (v, m) => `${s(v, 'emoji', 'emoji')}${m.signatureEmoji ? `, mostly ${m.signatureEmoji}` : ''}.` },
  { title: 'Serial Double Texter', pick: (m) => m.doubleTexts, line: (v) => `Sent 3+ messages in a row ${s(v, 'time')}. Holding a council meeting solo.` },
  { title: 'Roll Call Captain', min: 10, pick: (m) => m.mentions, line: (v) => `${s(v, 'mention')}. Making sure nobody misses the memo.` },
  { title: 'Back From a Break', pick: (m) => m.longestAbsence, min: 14, line: (v) => `Quiet for ${s(v, 'day')} straight, then popped back in like nothing happened.` },
  { title: 'Full Attendance', pick: (m) => m.activeDays, line: (v) => `Showed up on ${s(v, 'day')}. Never missed a roll call.` },
  { title: 'Stake Chronicler', pick: (m) => m.words, line: (v) => `${s(v, 'word')} typed this year. That is a full journal volume.` },
];

export const MAX_HALL = 70;

export function superlatives(stats: GroupStats): Award[] {
  const members = stats.members.filter((m) => m.messages > 0);
  const out: Award[] = [];
  const wins = new Map<string, number>();
  const cap = Math.max(2, Math.ceil(RULES.length / Math.max(1, members.length)) + 1);
  for (const r of RULES) {
    const ranked = members
      .map((m) => ({ m, v: r.pick(m) }))
      .filter(({ m, v }) => displayName(m.name).trim() && (r.lowest ? v > 0 : v >= (r.min ?? 3)))
      .sort((a, b) => (r.lowest ? a.v - b.v : b.v - a.v) || a.m.name.localeCompare(b.m.name));
    if (r.lowest && members.length < 4) continue;
    const pick = ranked.find(({ m }) => (wins.get(m.name) ?? 0) < cap) ?? ranked[0];
    if (!pick) continue;
    wins.set(pick.m.name, (wins.get(pick.m.name) ?? 0) + 1);
    out.push({ member: displayName(pick.m.name), title: r.title, reason: r.line(pick.v, pick.m) });
  }
  if (stats.duo && stats.duo.count >= 10) {
    out.splice(1, 0, { member: `${displayName(stats.duo.a)} & ${displayName(stats.duo.b)}`, title: 'Best Duo (Always in Sync)', reason: `Replied to each other ${s(stats.duo.count, 'time')}.` });
  }
  return out;
}

export function hallOfFame(ai: readonly Award[], computed: readonly Award[]): Award[] {
  const seen = new Set<string>();
  const out: Award[] = [];
  for (const a of [...ai, ...computed]) {
    const key = a.title.toLowerCase().replace(/[^a-z]/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
    if (out.length >= MAX_HALL) break;
  }
  return out;
}
