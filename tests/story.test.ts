import { describe, expect, it, vi } from 'vitest';
import { createSession } from '../src/app/session';
import { computeGroupStats } from '../src/engine/analytics/group';
import type { GenerateRequest, LlmClient } from '../src/engine/ai/gemini';
import { buildFacts, displayName, quoteChecker, validate } from '../src/engine/ai/interpret';
import { createOpenAiClient, toOpenAiSchema } from '../src/engine/ai/openai';
import { parseWhatsApp } from '../src/engine/parse/whatsapp';
import { buildLookback } from '../src/engine/pipeline';
import { buildStory } from '../src/engine/story/build';
import { renderChat, sampleMessages } from './fixtures/sample-chat';

const chat = parseWhatsApp(renderChat(sampleMessages(), 'ios'));
const stats = computeGroupStats(chat, 2026);
const facts = buildFacts(stats, chat);

function fakeLlm(response: unknown): LlmClient & { calls: GenerateRequest[] } {
  const calls: GenerateRequest[] = [];
  return {
    calls,
    async generateJson<T>(req: GenerateRequest) {
      calls.push(req);
      return response as T;
    },
  };
}

const good = {
  wordsOfTheYear: ['osogbo stake is born', 'amen', 'not a candidate'],
  burstTopics: [{ index: 0, topic: 'Celebrating the birth of Osogbo Stake' }],
  awards: [
    { member: 'Josh', title: 'Minister of Voice Notes', reason: 'Would rather talk than type.' },
    { member: 'Hannah A.', title: 'Sticker Distribution Specialist', reason: 'Fluent in stickers.' },
    { member: 'Grace', title: 'CEO of Is There Refreshments', reason: 'Always first to ask about Tuesday refreshments.' },
    { member: 'Nobody', title: 'Ghost', reason: 'Not in the group.' },
    { member: 'Josh', title: 'Second Title', reason: 'Second award for the same person.' },
    { member: 'Daniel', title: 'Minister of Voice Notes', reason: 'Same title twice.' },
  ],
  courseRep: { member: 'YSA Rep 📋', reason: 'First with every Tuesday & Friday announcement.' },
  groupPersonality: { title: 'The Tuesday & Friday Crew', line: 'Grew big enough to birth Osogbo Stake.' },
  captions: [
    { chapter: 'cover', headline: 'Ile-Ife Stake YSA, the year in messages', body: 'Here is how the stake stayed connected.' },
    { chapter: 'main-characters', headline: 'Someone sent 99,999 messages', body: 'Invented.' },
    { chapter: 'deleted', headline: 'Secrets were kept', body: 'As Josh said, remember stake prayer is at nine today.' },
  ],
};

describe('facts sent to Gemini', () => {
  it('masks phone-number names and strips links', () => {
    const json = JSON.stringify(facts);
    expect(json).not.toContain('801 234 5678');
    expect(json).toContain('### *** 5678');
    expect(json).not.toContain('801 234');
    expect(json).not.toContain('churchofjesuschrist.org');
  });

  it('only offers word candidates the code counted', () => {
    expect(facts.wordCandidates.every((c) => c.count >= 3)).toBe(true);
  });
});

describe('validate', () => {
  const out = validate(good, facts, quoteChecker(chat));

  it('keeps only words of the year that the code counted, with the real count', () => {
    expect(out.wordsOfTheYear.map((w) => w.text)).toEqual(['osogbo stake is born', 'amen']);
    expect(out.wordsOfTheYear[0]!.count).toBe(stats.wordCandidates.phrases.find((p) => p.key === 'osogbo stake is born')!.count);
  });

  it('gives each real member at most one award', () => {
    expect(out.awards.map((a) => [a.member, a.title])).toEqual([
      ['Josh', 'Minister of Voice Notes'],
      ['Hannah A.', 'Sticker Distribution Specialist'],
      ['Grace', 'CEO of Is There Refreshments'],
    ]);
    expect(out.courseRep).toEqual({ member: 'YSA Rep 📋', reason: 'First with every Tuesday & Friday announcement.' });
  });

  it('drops invented numbers and quoted messages', () => {
    expect(out.captions.cover).toBeDefined();
    expect(out.captions['main-characters']).toBeUndefined();
    expect(out.captions.deleted).toBeUndefined();
    expect(out.dropped.map((d) => d.reason)).toEqual(expect.arrayContaining(['numbers not in facts: 99,999', 'quotes a message']));
  });
});

describe('story', () => {
  it('builds every supported slide with plain text when there is no AI', () => {
    const chapters = buildStory(stats, null);
    const ids = chapters.map((c) => c.id);
    expect(ids[0]).toBe('cover');
    expect(ids.at(-1)).toBe('final-flyer');
    expect(ids).toEqual(expect.arrayContaining(['big-number', 'headline-act', 'main-characters', 'clock', 'ghosts']));
    expect(ids).not.toContain('silent-majority' as never);
    expect(ids).toContain('awards');
    const hall = chapters.find((c) => c.id === 'awards');
    expect(hall?.id === 'awards' && hall.data.awards.length).toBeGreaterThanOrEqual(10);
    expect(ids.length).toBeLessThanOrEqual(32);
    for (const c of chapters) {
      expect(c.captionSource).toBe('fallback');
      expect(`${c.caption.headline} ${c.caption.body}`).not.toMatch(/undefined|NaN|null|\[object/);
    }
  });

  it('does not repeat the year when the group name has it', () => {
    const chapters = buildStory(stats, null);
    expect(chapters[0]!.caption.headline).toBe('2026: the year Ile-Ife Stake YSA birthed Osogbo Stake');
    expect(chapters.at(-1)!.caption.headline).toBe('That was Ile-Ife Stake YSA 2026');
  });

  it('hides words of the year without Gemini, since raw phrases are fragments', () => {
    expect(buildStory(stats, null).map((c) => c.id)).not.toContain('words-of-year');
  });

  it('shows phone-number members safely', () => {
    expect(displayName('+234 801 234 5678')).toBe('### *** 5678');
    expect(JSON.stringify(buildStory(stats, null))).not.toContain('801 234 5678');
  });

  it('builds the full wrap with AI in one call', async () => {
    const llm = fakeLlm(good);
    const result = await buildLookback(chat, { year: 2026, llm });
    expect(llm.calls).toHaveLength(1);
    const ids = result.chapters.map((c) => c.id);
    expect(ids).toContain('awards');
    expect(result.chapters.find((c) => c.id === 'headline-act')!.data).toMatchObject({ topic: 'Celebrating the birth of Osogbo Stake' });
    expect(result.chapters.find((c) => c.id === 'cover')!.captionSource).toBe('ai');
  });

  it('still builds when Gemini fails', async () => {
    const llm: LlmClient = {
      async generateJson() {
        throw new Error('quota');
      },
    };
    const result = await buildLookback(chat, { year: 2026, llm });
    expect(result.aiError).toBe('quota');
    expect(result.chapters.length).toBeGreaterThan(8);
  });
});

describe('session', () => {
  it('goes from idle to ready and can switch year', async () => {
    const parse = vi.fn(async () => chat);
    const session = createSession({ parse });
    await session.load(new File(['x'], 'chat.txt'));
    expect(session.getState().status).toBe('ready');
    await session.setYear(null);
    const s = session.getState();
    expect(s.status === 'ready' && s.year).toBe(null);
    expect(parse).toHaveBeenCalledTimes(1);
  });
});

describe('OpenAI client', () => {
  it('converts Schema into strict OpenAI JSON schema', () => {
    const converted = toOpenAiSchema({
      type: 'OBJECT',
      properties: {
        words: { type: 'ARRAY', items: { type: 'STRING' } },
        note: { type: 'STRING', nullable: true },
      },
      required: ['words'],
    });
    expect(converted).toEqual({
      type: 'object',
      additionalProperties: false,
      required: ['words', 'note'],
      properties: {
        words: { type: 'array', items: { type: 'string' } },
        note: { type: ['string', 'null'] },
      },
    });
  });

  it('calls the Responses API with strict json_schema and parses JSON output', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe('gpt-5.4');
      expect(body.text.format.type).toBe('json_schema');
      expect(body.text.format.strict).toBe(true);
      return new Response(JSON.stringify({ output: [{ type: 'message', content: [{ type: 'output_text', text: '{"ok":true}' }] }] }), { status: 200 });
    });
    const client = createOpenAiClient({ apiKey: 'test-key', model: 'gpt-5.4', fetchImpl: fetchImpl as unknown as typeof fetch });
    const res = await client.generateJson<{ ok: boolean }>({
      system: 'sys',
      prompt: 'hi',
      schema: { type: 'OBJECT', properties: { ok: { type: 'BOOLEAN' } }, required: ['ok'] },
    });
    expect(res).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
