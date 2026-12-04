import { isVisibleName } from './names';
import { unzipSync } from 'fflate';
import { ChatError, type ChatMessage, type DateOrder, type MediaKind, type ParsedChat, type Platform, type SystemEvent, type SystemEventType } from '../types';

const MAX_TEXT_BYTES = 300 * 1024 * 1024;
const BIDI = /[‎‏‪-‮⁦-⁩﻿]/g;
const HEADER =
  /^(\[)?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([ap])\.?\s?m\.?)?(\])?\s*(?:-\s)?(.*)$/i;

interface RawEntry {
  parts: [number, number, number];
  aLen: number;
  hour: number;
  minute: number;
  second: number;
  pm: boolean | null;
  bracketed: boolean;
  body: string;
}

const MEDIA_WORD: Record<string, MediaKind> = {
  image: 'image',
  photo: 'image',
  video: 'video',
  audio: 'audio',
  sticker: 'sticker',
  gif: 'gif',
  document: 'document',
  'contact card': 'contact',
};

const ATTACHED_PREFIX: [RegExp, MediaKind][] = [
  [/PHOTO|^IMG-/i, 'image'],
  [/VIDEO|^VID-/i, 'video'],
  [/AUDIO|^PTT-|^AUD-|\.opus$/i, 'audio'],
  [/STICKER|^STK-|\.webp$/i, 'sticker'],
  [/GIF/i, 'gif'],
  [/\.vcf$/i, 'contact'],
];

const SYSTEM_PATTERNS: [RegExp, SystemEventType][] = [
  [/\bcreated (?:the )?group\b|\bcreated this group\b/i, 'created'],
  [/\bjoined using (?:this group's|an) invite link\b|\bjoined from the community\b|\bjoined\b\.?$/i, 'joined'],
  [/\badded\b/i, 'added'],
  [/\bremoved\b/i, 'removed'],
  [/\bleft\.?$/i, 'left'],
  [/\bchanged (?:the subject|the group name|this group's name)\b/i, 'renamed'],
  [/\b(?:changed|deleted) (?:this group's|the group) icon\b/i, 'icon'],
  [/\bchanged the group description\b/i, 'description'],
  [/^missed (?:voice|video|group) call/i, 'call'],
];

export function decodeChatFile(bytes: Uint8Array, fileName: string): { text: string; name: string } {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(bytes, { filter: (f) => /\.txt$/i.test(f.name) && !f.name.startsWith('__MACOSX') && f.originalSize <= MAX_TEXT_BYTES });
    } catch {
      throw new ChatError('not-a-zip', 'That ZIP could not be opened. Export the chat again and try once more.');
    }
    const names = Object.keys(entries).sort((a, b) => Number(/chat/i.test(b)) - Number(/chat/i.test(a)));
    const name = names[0];
    if (!name) throw new ChatError('not-a-chat', 'There is no chat text inside this ZIP. Export the chat from WhatsApp and choose "Without media".');
    return { text: new TextDecoder().decode(entries[name]), name };
  }
  if (bytes.byteLength > MAX_TEXT_BYTES) throw new ChatError('too-large', 'This file is too large to be a chat export.');
  return { text: new TextDecoder().decode(bytes), name: fileName };
}

function readEntries(text: string): { entries: RawEntry[]; unparsed: number } {
  const entries: RawEntry[] = [];
  let unparsed = 0;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/[  ]/g, ' ').replace(/^[‎﻿]+/, '');
    const m = HEADER.exec(line);
    if (m) {
      const [, open, a, b, c, h, mi, s, ampm, close, body] = m;
      entries.push({
        parts: [Number(a), Number(b), Number(c)],
        aLen: a!.length,
        hour: Number(h),
        minute: Number(mi),
        second: s ? Number(s) : 0,
        pm: ampm ? ampm.toLowerCase() === 'p' : null,
        bracketed: !!open && !!close,
        body: body ?? '',
      });
      continue;
    }
    const last = entries.at(-1);
    if (last) last.body += `\n${rawLine}`;
    else if (rawLine.trim()) unparsed++;
  }
  return { entries, unparsed };
}

function toDate(e: RawEntry, order: DateOrder): number {
  const [a, b, c] = e.parts;
  const [y, m, d] = order === 'ymd' ? [a, b, c] : order === 'dmy' ? [c, b, a] : [c, a, b];
  const year = y < 100 ? 2000 + y : y;
  let hour = e.hour % 24;
  if (e.pm !== null) hour = (e.hour % 12) + (e.pm ? 12 : 0);
  return Date.UTC(year, m - 1, d, hour, e.minute, e.second);
}

function valid(e: RawEntry, order: DateOrder): boolean {
  const [a, b, c] = e.parts;
  const [, m, d] = order === 'ymd' ? [a, b, c] : order === 'dmy' ? [c, b, a] : [c, a, b];
  return m >= 1 && m <= 12 && d >= 1 && d <= 31;
}

export function detectDateOrder(entries: readonly RawEntry[]): DateOrder {
  if (entries.some((e) => e.aLen === 4)) return 'ymd';
  const candidates: DateOrder[] = ['dmy', 'mdy'];
  const usable = candidates.filter((o) => entries.every((e) => valid(e, o)));
  if (usable.length === 1) return usable[0]!;
  const inversions = (o: DateOrder) => {
    let count = 0;
    for (let i = 1; i < entries.length; i++) if (toDate(entries[i]!, o) < toDate(entries[i - 1]!, o)) count++;
    return count;
  };
  return inversions('mdy') < inversions('dmy') ? 'mdy' : 'dmy';
}

function mediaKind(body: string): MediaKind | null {
  const t = body.trim();
  if (/^<media omitted>$/i.test(t)) return 'unknown';
  const omitted = /^(image|photo|video|audio|sticker|gif|document|contact card) omitted$/i.exec(t);
  if (omitted) return MEDIA_WORD[omitted[1]!.toLowerCase()] ?? 'unknown';
  const attached = /^<attached: (.+)>$/i.exec(t) ?? /^(.+?) \(file attached\)/i.exec(t);
  if (attached) {
    const file = attached[1]!.trim();
    return ATTACHED_PREFIX.find(([re]) => re.test(file))?.[1] ?? 'document';
  }
  if (/^location: https?:\/\//i.test(t)) return 'location';
  if (/^POLL:/.test(t)) return 'poll';
  return null;
}

function systemType(text: string): SystemEventType {
  return SYSTEM_PATTERNS.find(([re]) => re.test(text))?.[1] ?? 'other';
}

function splitNames(s: string): string[] {
  return s
    .replace(/\.$/, '')
    .split(/,\s*|\s+and\s+/)
    .map((n) => n.trim())
    .filter((n) => n && n.toLowerCase() !== 'you');
}

function toEvent(ts: number, text: string): SystemEvent {
  const clean = text.replace(BIDI, '').trim();
  const type = systemType(clean);
  const event: SystemEvent = { ts, type, text: clean };
  const actorMatch = /^(.+?) (?:added|removed|left|joined|created|changed|deleted)\b/.exec(clean);
  if (actorMatch && actorMatch[1]!.toLowerCase() !== 'you') event.actor = actorMatch[1]!.replace(/^~\s*/, '').trim();
  if (type === 'added' || type === 'removed') {
    const subj = /\b(?:added|removed) (.+)$/.exec(clean);
    if (subj) event.subjects = splitNames(subj[1]!);
  }
  if ((type === 'joined' || type === 'left') && event.actor) event.subjects = [event.actor];
  return event;
}

export function parseWhatsApp(text: string, sourceFile = 'chat.txt'): ParsedChat {
  const { entries, unparsed } = readEntries(text);
  if (!entries.length) {
    throw new ChatError('not-a-chat', 'This doesn’t look like a WhatsApp chat export. In WhatsApp, open the group, tap ⋮ › More › Export chat › Without media.');
  }

  const dateOrder = detectDateOrder(entries);
  const platform: Platform = entries.filter((e) => e.bracketed).length > entries.length / 2 ? 'ios' : 'android';
  const messages: ChatMessage[] = [];
  const events: SystemEvent[] = [];
  const systemAuthors = new Map<string, number>();
  const blanks = new Map<string, string>();
  const visible = (raw: string) => {
    if (isVisibleName(raw)) return raw;
    if (!blanks.has(raw)) blanks.set(raw, blanks.size ? `Invisible Name ${blanks.size + 1}` : 'Invisible Name');
    return blanks.get(raw)!;
  };

  for (const e of entries) {
    if (!valid(e, dateOrder)) continue;
    const ts = toDate(e, dateOrder);
    const sep = e.body.indexOf(': ');
    if (sep <= 0) {
      events.push(toEvent(ts, e.body));
      continue;
    }

    const author = visible(e.body.slice(0, sep).replace(BIDI, '').replace(/^~\s*/, '').trim());
    const rawBody = e.body.slice(sep + 2);
    const markedSystem = /^‎/.test(rawBody);
    let edited = false;
    const rawTrimmed = rawBody.replace(/\s*<This message was edited>\s*$/i, () => {
      edited = true;
      return '';
    });
    let body = rawTrimmed.replace(BIDI, '').trim();

    let media = mediaKind(body);
    let inlineCaption: string | null = null;
    if (!media) {
      const trailing = /\s*‎(image|photo|video|audio|sticker|gif|document|contact card) omitted\s*$/i.exec(rawTrimmed);
      if (trailing) {
        media = MEDIA_WORD[trailing[1]!.toLowerCase()] ?? 'unknown';
        inlineCaption = rawTrimmed.slice(0, trailing.index).replace(BIDI, '').trim();
      }
    }

    if (/^(this message was deleted|you deleted this message)\.?$/i.test(body)) {
      messages.push({ ts, author, kind: 'deleted', text: '' });
    } else if (/^waiting for this message/i.test(body)) {
      messages.push({ ts, author, kind: 'missing', text: '' });
    } else if (/^missed (voice|video|group) call/i.test(body)) {
      events.push({ ts, type: 'call', text: body, actor: author });
    } else if (!media && markedSystem) {
      systemAuthors.set(author, (systemAuthors.get(author) ?? 0) + (/end-to-end encrypted|created (this )?group|you were added/i.test(body) ? 1000 : 1));
      events.push(toEvent(ts, body));
    } else if (media) {
      const caption = inlineCaption ?? (media === 'document' || media === 'image' || media === 'video' ? body.split('\n').slice(1).join('\n').trim() : '');
      messages.push({ ts, author, kind: 'media', media, text: caption, ...(edited ? { edited } : {}) });
    } else {
      messages.push({ ts, author, kind: 'text', text: body, ...(edited ? { edited } : {}) });
    }
  }

  if (!messages.length) throw new ChatError('empty', 'This chat has no messages we could read.');

  const renamed = [...events].reverse().find((e) => e.type === 'renamed');
  const fromRename = renamed && /to ["“](.+)["”]\.?$/.exec(renamed.text)?.[1];
  const created = events.find((e) => e.type === 'created');
  const fromCreated = created && /created (?:the )?group ["“](.+)["”]\.?$/i.exec(created.text)?.[1];
  const fromIos = platform === 'ios' ? [...systemAuthors].sort((a, b) => b[1] - a[1])[0]?.[0] : undefined;
  const fromFile = /WhatsApp Chat (?:with|-) (.+?)(?:\.txt)?$/i.exec(sourceFile.split('/').pop() ?? '')?.[1];
  const groupName = fromRename ?? fromCreated ?? fromFile ?? fromIos;

  const result: ParsedChat = { messages, events, platform, dateOrder, sourceFile, unparsedLines: unparsed };
  if (groupName) result.groupName = groupName;
  return result;
}
