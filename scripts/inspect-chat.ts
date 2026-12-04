import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_GEMINI_MODEL, DEFAULT_OPENAI_MODEL } from '../src/config/lookback';
import { withCache, type CacheStore, type CallCounter } from '../src/engine/ai/cache';
import { createGeminiClient, type LlmClient } from '../src/engine/ai/gemini';
import { createOpenAiClient } from '../src/engine/ai/openai';
import { displayName } from '../src/engine/ai/interpret';
import { buildLookback, readChat } from '../src/engine/pipeline';
import { ChatError } from '../src/engine/types';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { year: { type: 'string' }, ai: { type: 'boolean', default: false }, model: { type: 'string' }, out: { type: 'string' } },
});

const file = positionals[0];
if (!file) {
  console.error('Usage: npm run inspect -- <chat.txt|chat.zip> [--year 2026|all] [--ai] [--model gpt-5.4] [--out result.json]');
  process.exit(1);
}

try {
  process.loadEnvFile('.env');
} catch {}

const CACHE_FILE = 'chats/.ai-cache.json';
function fileStore(path: string): CacheStore {
  const data: Record<string, string> = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  return {
    get: (k) => data[k],
    set: (k, v) => {
      data[k] = v;
      mkdirSync('chats', { recursive: true });
      writeFileSync(path, JSON.stringify(data));
    },
  };
}

function aiClient(counter: CallCounter): { client: LlmClient; label: string } | null {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
    const model = values.model?.trim() || process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
    return {
      client: withCache(createOpenAiClient({ apiKey: openAiKey, model }), fileStore(CACHE_FILE), `lookback:openai:${model}`, counter),
      label: `OpenAI (${model})`,
    };
  }
  const geminiKey = (process.env.VITE_GEMINI_API_KEY ?? process.env.GEMINI_API_KEY)?.trim();
  if (geminiKey) {
    const model = values.model?.trim() || process.env.VITE_GEMINI_MODEL?.trim() || process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
    return {
      client: withCache(createGeminiClient({ apiKey: geminiKey, model }), fileStore(CACHE_FILE), `lookback:gemini:${model}`, counter),
      label: `Gemini (${model})`,
    };
  }
  console.warn('--ai needs OPENAI_API_KEY or VITE_GEMINI_API_KEY in .env');
  return null;
}

const n = (x: number) => x.toLocaleString('en-US');

try {
  const chat = readChat(new Uint8Array(readFileSync(file)), basename(file), (p) => console.log(`  [${p.stage}] ${p.detail}`));
  const calls: CallCounter = { network: 0, cached: 0 };
  const activeAi = values.ai ? aiClient(calls) : null;
  const result = await buildLookback(chat, {
    year: values.year === 'all' ? null : values.year ? Number(values.year) : undefined,
    llm: activeAi?.client ?? null,
  });
  const { stats, ai } = result;

  console.log(`\n${stats.groupName ?? 'Unnamed group'} · ${chat.platform} export · dates read as ${chat.dateOrder} · ${chat.unparsedLines} unreadable lines`);
  console.log(`Years: ${result.years.map((y) => `${y.year} (${n(y.messages)})`).join(', ')}`);
  console.log(`Scope: ${stats.scope.year ?? 'all'} · ${stats.scope.from} → ${stats.scope.to}`);
  console.log(`Messages ${n(stats.totals.messages)} · active members ${stats.totals.activeMembers} · silent ${stats.totals.silentMembers} · media ${n(stats.totals.media)} · deleted ${stats.totals.deleted}`);
  console.log(`Top talkers: ${stats.leaders.talkers.map((c) => `${displayName(c.key)} ${n(c.count)}`).join(', ')}`);
  console.log(`Peak hour ${stats.rhythm.peakHour}:00 · night share ${Math.round(stats.rhythm.nightShare * 100)}% · top emoji ${stats.emoji.slice(0, 5).map((e) => e.key).join(' ')}`);
  console.log(`Busiest bursts: ${stats.bursts.map((b) => `${b.date} (${b.count})`).join(', ')}`);
  console.log(`Top phrases: ${stats.wordCandidates.phrases.slice(0, 8).map((p) => `${p.key} ×${p.count}`).join(', ')}`);
  if (ai) {
    console.log(`\nWords of the year: ${ai.wordsOfTheYear.map((w) => w.text).join(', ')}`);
    console.log(`Awards: ${ai.awards.map((a) => `${a.member}: ${a.title}`).join(' · ')}`);
    if (ai.dropped.length) console.log(`Dropped AI output: ${JSON.stringify(ai.dropped)}`);
  }
  if (result.aiError) console.log(`AI error: ${result.aiError}`);
  if (activeAi) console.log(`${activeAi.label} calls: ${calls.network} sent, ${calls.cached} from cache`);
  console.log(`\nSlides (${result.chapters.length}):`);
  for (const c of result.chapters) console.log(`  ${c.id.padEnd(16)} ${c.caption.headline} | ${c.caption.body}`);
  if (values.out) {
    writeFileSync(values.out, JSON.stringify(result, null, 2));
    console.log(`Wrote ${values.out}`);
  }
} catch (e) {
  console.error(e instanceof ChatError ? `${e.code}: ${e.message}` : e);
  process.exit(1);
}
