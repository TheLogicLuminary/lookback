import { describe, expect, it } from 'vitest';
import { computeGroupStats, emojiIn } from '../src/engine/analytics/group';
import { decodeChatFile, parseWhatsApp } from '../src/engine/parse/whatsapp';
import { ChatError } from '../src/engine/types';
import { iosZip, renderChat, sampleMessages, type Style } from './fixtures/sample-chat';

const messages = sampleMessages();
const STYLES: Style[] = ['android-us', 'android-gb', 'ios'];

describe('parseWhatsApp', () => {
  it.each(STYLES)('reads every message from a %s export', (style) => {
    const chat = parseWhatsApp(renderChat(messages, style));
    const expected = messages.filter((m) => m.author !== null).length;
    expect(chat.messages).toHaveLength(expected);
    expect(chat.unparsedLines).toBe(0);
  });

  it('gives the same timestamps whatever the phone format', () => {
    const [a, b, c] = STYLES.map((s) => parseWhatsApp(renderChat(messages, s)).messages.map((m) => Math.floor(m.ts / 60_000)));
    expect(a).toEqual(b);
    expect(b).toEqual(c);
  });

  it('detects the date order', () => {
    expect(parseWhatsApp(renderChat(messages, 'android-us')).dateOrder).toBe('mdy');
    expect(parseWhatsApp(renderChat(messages, 'android-gb')).dateOrder).toBe('dmy');
    expect(parseWhatsApp(renderChat(messages, 'ios')).dateOrder).toBe('dmy');
  });

  it('detects the platform and the group name', () => {
    const ios = parseWhatsApp(renderChat(messages, 'ios'));
    expect(ios.platform).toBe('ios');
    expect(ios.groupName).toBe('Ile-Ife Stake YSA 2026');
    const android = parseWhatsApp(renderChat(messages, 'android-gb'));
    expect(android.platform).toBe('android');
    expect(android.groupName).toBe('Ile-Ife Stake YSA 2026');
  });

  it('keeps multi-line messages together', () => {
    const chat = parseWhatsApp(renderChat(messages, 'android-gb'));
    const announcement = chat.messages.find((m) => m.author === 'YSA Rep 📋' && m.text.startsWith('Good morning everyone'));
    expect(announcement?.text.split('\n')).toHaveLength(3);
  });

  it('classifies media, deletions and edits', () => {
    const ios = parseWhatsApp(renderChat(messages, 'ios'));
    expect(ios.messages.filter((m) => m.media === 'audio')).toHaveLength(2);
    expect(ios.messages.filter((m) => m.media === 'sticker')).toHaveLength(1);
    expect(ios.messages.filter((m) => m.kind === 'deleted')).toHaveLength(1);
    expect(ios.messages.find((m) => m.edited)?.text).toBe('fixed it');

    const android = parseWhatsApp(renderChat(messages, 'android-gb'));
    expect(android.messages.filter((m) => m.kind === 'media' && m.media === 'unknown')).toHaveLength(3);
  });

  it('turns system lines into events, not messages', () => {
    for (const style of STYLES) {
      const chat = parseWhatsApp(renderChat(messages, style));
      expect(chat.messages.some((m) => /added|created group|left$/.test(m.text))).toBe(false);
      const added = chat.events.find((e) => e.type === 'added');
      expect(added?.actor).toBe('Naomi Okafor');
      expect(added?.subjects).toContain('Ruth');
      expect(chat.events.some((e) => e.type === 'left' && e.subjects?.includes('Samuel'))).toBe(true);
    }
  });

  it('reads the iPhone ZIP', () => {
    const { text, name } = decodeChatFile(iosZip(renderChat(messages, 'ios')), 'WhatsApp Chat - Ile-Ife Stake YSA 2026.zip');
    expect(name).toBe('_chat.txt');
    expect(parseWhatsApp(text, name).messages.length).toBeGreaterThan(1000);
  });

  it('drops the ~ WhatsApp puts before unsaved names', () => {
    const chat = parseWhatsApp('[05/01/2026, 09:00:00] ~ Tolu: hello\n[05/01/2026, 09:01:00] Ada: hi');
    expect(chat.messages.map((m) => m.author)).toEqual(['Tolu', 'Ada']);
  });

  it('strips trailing iOS omitted markers from captioned media', () => {
    const chat = parseWhatsApp('[19/05/2026, 17:54:11] ~ Paragon: Live now ‎image omitted\n[19/05/2026, 17:55:00] Naomi: See you Tuesday ‎video omitted <This message was edited>');
    expect(chat.messages).toHaveLength(2);
    expect(chat.messages[0]).toMatchObject({ author: 'Paragon', kind: 'media', media: 'image', text: 'Live now' });
    expect(chat.messages[1]).toMatchObject({ author: 'Naomi', kind: 'media', media: 'video', text: 'See you Tuesday', edited: true });
  });

  it('rejects files that are not chats', () => {
    expect(() => parseWhatsApp('hello\nworld')).toThrowError(ChatError);
  });
});

describe('computeGroupStats', () => {
  const chat = parseWhatsApp(renderChat(messages, 'ios'));
  const stats = computeGroupStats(chat, 2026);

  it('counts everyone who spoke and everyone who never did', () => {
    expect(stats.totals.activeMembers).toBe(8);
    expect(stats.totals.silentMembers).toBe(3);
    expect(stats.totals.left).toBe(1);
  });

  it('finds the busiest burst on stake split day', () => {
    expect(stats.bursts[0]).toMatchObject({ date: '2026-05-12' });
    expect(stats.bursts[0]!.count).toBeGreaterThanOrEqual(120);
  });

  it('ranks the leaders', () => {
    expect(stats.leaders.voiceNotes[0]).toEqual({ key: 'Josh', count: 2 });
    expect(stats.leaders.stickers[0]).toEqual({ key: 'Hannah A.', count: 1 });
    expect(stats.leaders.deleted[0]).toEqual({ key: 'Daniel', count: 1 });
    expect(stats.leaders.talkers).toHaveLength(5);
  });

  it('collects candidate words and phrases for AI to choose from', () => {
    const phrases = stats.wordCandidates.phrases.map((p) => p.key);
    expect(phrases).toContain('osogbo stake is born');
    expect(phrases).toContain('save me a seat');
    expect(phrases).not.toContain('me a');
    expect(phrases).not.toContain('save me a');
    expect(stats.wordCandidates.words.map((w) => w.key)).toContain('amen');
  });

  it('counts emoji as people see them', () => {
    expect(emojiIn('amen 😭😭 👍🏾 ❤️')).toEqual(['😭', '😭', '👍', '❤']);
    expect(stats.emoji[0]?.key).toBe('😭');
  });

  it('is deterministic', () => {
    expect(computeGroupStats(parseWhatsApp(renderChat(messages, 'ios')), 2026)).toEqual(stats);
  });
});
