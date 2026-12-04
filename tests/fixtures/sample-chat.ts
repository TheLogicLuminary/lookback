import { strToU8, zipSync } from 'fflate';

export type Style = 'android-us' | 'android-gb' | 'ios';

export interface SampleMessage {
  at: Date;
  author: string | null;
  body: string;
}

const MEMBERS = ['Naomi Okafor', 'Josh', 'Hannah A.', 'Daniel', 'Grace', 'Samuel', 'YSA Rep 📋', '+234 801 234 5678'];
const LURKERS = ['Caleb', 'Miriam', 'Ruth'];
const CHATTER = [
  'who is bringing refreshments for Tuesday gathering?',
  'what time does Friday gathering start today?',
  'anyone need a ride to the stake center?',
  'lol 😂😂',
  'see you at linger longer 😭',
  'congrats to the new Osogbo Stake!',
  'save me a seat',
  'remember stake prayer is at nine today',
  'https://churchofjesuschrist.org/study/scriptures',
  'thank you so much 🙏',
  'amen 😭😭😭',
  'please fill out the activity form',
];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleMessages(seed = 7, count = 1500, year = 2026): SampleMessage[] {
  const rand = rng(seed);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;
  const out: SampleMessage[] = [
    { at: new Date(Date.UTC(year, 0, 5, 9, 0)), author: null, body: 'Naomi Okafor created group "Ile-Ife Stake YSA 2026"' },
    { at: new Date(Date.UTC(year, 0, 5, 9, 1)), author: null, body: `Naomi Okafor added ${[...MEMBERS.slice(1), ...LURKERS].join(', ')}` },
  ];
  for (let i = 0; i < count; i++) {
    const day = Math.floor(rand() * 330) + 6;
    const hour = rand() < 0.2 ? Math.floor(rand() * 4) : 8 + Math.floor(rand() * 15);
    out.push({ at: new Date(Date.UTC(year, 0, day, hour, Math.floor(rand() * 60), Math.floor(rand() * 60))), author: pick(MEMBERS.slice(0, 6)), body: pick(CHATTER) });
  }
  for (let i = 0; i < 120; i++) {
    out.push({ at: new Date(Date.UTC(year, 4, 12, 20, i, 0)), author: pick(MEMBERS), body: i % 9 === 0 ? 'who is coming Friday?' : 'osogbo stake is born 😭' });
  }
  out.push({ at: new Date(Date.UTC(year, 1, 3, 7, 0)), author: 'YSA Rep 📋', body: 'Good morning everyone\nTuesday gathering holds by 5pm at the stake center\nRefreshments will be served' });
  out.push({ at: new Date(Date.UTC(year, 1, 3, 7, 5)), author: 'Josh', body: '<<MEDIA:audio>>' });
  out.push({ at: new Date(Date.UTC(year, 1, 3, 7, 6)), author: 'Josh', body: '<<MEDIA:audio>>' });
  out.push({ at: new Date(Date.UTC(year, 1, 3, 7, 7)), author: 'Hannah A.', body: '<<MEDIA:sticker>>' });
  out.push({ at: new Date(Date.UTC(year, 1, 3, 7, 8)), author: 'Daniel', body: '<<DELETED>>' });
  out.push({ at: new Date(Date.UTC(year, 1, 3, 7, 9)), author: 'Grace', body: 'fixed it <<EDITED>>' });
  out.push({ at: new Date(Date.UTC(year, 5, 1, 12, 0)), author: null, body: 'Samuel left' });
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

const pad = (n: number) => String(n).padStart(2, '0');

function stamp(d: Date, style: Style): string {
  const Y = d.getUTCFullYear();
  const M = d.getUTCMonth() + 1;
  const D = d.getUTCDate();
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  if (style === 'android-us') return `${M}/${D}/${String(Y).slice(2)}, ${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
  if (style === 'android-gb') return `${pad(D)}/${pad(M)}/${Y}, ${pad(h)}:${pad(m)}`;
  return `[${pad(D)}/${pad(M)}/${Y}, ${pad(h)}:${pad(m)}:${pad(d.getUTCSeconds())}]`;
}

function body(raw: string, style: Style): string {
  const ios = style === 'ios';
  return raw
    .replace(/<<MEDIA:(\w+)>>/, (_, k: string) => (ios ? `‎${k} omitted` : '<Media omitted>'))
    .replace('<<DELETED>>', ios ? '‎This message was deleted.' : 'This message was deleted')
    .replace(' <<EDITED>>', ' <This message was edited>');
}

export function renderChat(messages: readonly SampleMessage[], style: Style, groupName = 'Ile-Ife Stake YSA 2026'): string {
  const ios = style === 'ios';
  const lines = messages.map((msg) => {
    const head = stamp(msg.at, style);
    const sep = ios ? ' ' : ' - ';
    if (msg.author === null) return ios ? `${head} ${groupName}: ‎${msg.body}` : `${head}${sep}${msg.body}`;
    return `${head}${sep}${msg.author}: ${body(msg.body, style)}`;
  });
  const intro = ios
    ? `[05/01/2026, 08:59:00] ${groupName}: ‎Messages and calls are end-to-end encrypted.`
    : `${stamp(new Date(Date.UTC(2026, 0, 5, 8, 59)), style)} - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.`;
  return [intro, ...lines].join('\n');
}

export function iosZip(text: string): Uint8Array {
  return zipSync({ '_chat.txt': strToU8(text) });
}
