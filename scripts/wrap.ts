import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'vite';
import { DEFAULT_GEMINI_MODEL, DEFAULT_OPENAI_MODEL } from '../src/config/lookback';
import { withCache, type CacheStore, type CallCounter } from '../src/engine/ai/cache';
import { createGeminiClient, type LlmClient } from '../src/engine/ai/gemini';
import { createOpenAiClient } from '../src/engine/ai/openai';
import { buildFacts } from '../src/engine/ai/interpret';
import { computeGroupStats } from '../src/engine/analytics/group';
import { plannedChapters } from '../src/engine/story/build';
import { buildLookback, readChat } from '../src/engine/pipeline';
import { applyNames, isPhone, matchNames } from '../src/engine/parse/names';
import { ChatError } from '../src/engine/types';
import type { Deck } from '../src/ui/deck';
import { writeOg } from './og';

const CHATS = 'chats';
const DECK_FILE = '.lookback/deck.json';
const BUILD_DIR = '.lookback/build';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { year: { type: 'string' }, 'no-ai': { type: 'boolean', default: false }, 'ai-file': { type: 'string' }, model: { type: 'string' }, facts: { type: 'string' }, queens: { type: 'string' }, members: { type: 'string' }, 'names-from': { type: 'string' }, url: { type: 'string' } },
});

try {
  process.loadEnvFile('.env');
} catch {}

function pickChat(): string {
  if (positionals[0]) return positionals[0];
  const files = existsSync(CHATS)
    ? readdirSync(CHATS)
        .filter((f) => /\.(txt|zip)$/i.test(f) && !f.startsWith('.'))
        .map((f) => join(CHATS, f))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    : [];
  if (!files[0]) {
    console.error(`No chat found. Export the group from WhatsApp (Export chat › Without media) and put the file in ${CHATS}/.`);
    process.exit(1);
  }
  return files[0];
}

function fileStore(path: string): CacheStore {
  const data: Record<string, string> = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  return {
    get: (k) => data[k],
    set: (k, v) => {
      data[k] = v;
      writeFileSync(path, JSON.stringify(data));
    },
  };
}

function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'lookback';
}

function inline(html: string, dir: string): string {
  const read = (src: string) => readFileSync(join(dir, src.replace(/^\//, '')), 'utf8');
  let moduleScript = '';
  const withoutExternalScript = html
    .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, (_, src: string) => {
      moduleScript = `<script type="module">${read(src).replace(/<\/script/gi, '<\\/script')}</script>`;
      return '';
    })
    .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g, (_, href: string) => `<style>${read(href).replace(/<\/style/gi, '<\\/style')}</style>`);
  return moduleScript ? withoutExternalScript.replace('</body>', () => `    ${moduleScript}\n  </body>`) : withoutExternalScript;
}

const file = pickChat();
const n = (x: number) => x.toLocaleString('en-US');

try {
  console.log(`Reading ${file}`);
  let chat = readChat(new Uint8Array(readFileSync(file)), basename(file));
  const namesFile = join(CHATS, 'names.json');
  const names: Record<string, string> = existsSync(namesFile) ? JSON.parse(readFileSync(namesFile, 'utf8')) : {};
  if (values['names-from']) {
    const other = values['names-from'];
    Object.assign(names, matchNames(chat, readChat(new Uint8Array(readFileSync(other)), basename(other))));
    writeFileSync(namesFile, JSON.stringify(names, null, 1));
  }
  if (Object.keys(names).length) {
    chat = applyNames(chat, names);
    const left = new Set(chat.messages.map((m) => m.author).filter(isPhone)).size;
    console.log(`  Names: ${Object.keys(names).length} phone numbers matched to names, ${left} still numbers`);
  }

  const year = values.year === 'all' ? null : values.year ? Number(values.year) : undefined;
  const queensFile = values.queens ?? join(CHATS, 'queens.txt');
  const queens = existsSync(queensFile)
    ? readFileSync(queensFile, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('[x]')).map((l) => l.slice(3).trim())
    : [];
  if (values.members) {
    const stats = computeGroupStats(chat, year);
    writeFileSync(values.members, `Put x inside the brackets for every sister, then save.\n\n${stats.members.map((m) => `[ ] ${m.name}`).join('\n')}\n`);
    console.log(`Member list written to ${values.members}. Mark the sisters with [x] and save it as ${join(CHATS, 'queens.txt')}.`);
    process.exit(0);
  }
  if (values.facts) {
    const stats = computeGroupStats(chat, year);
    writeFileSync(values.facts, JSON.stringify({ chapters: plannedChapters(stats, { queens }), facts: buildFacts(stats, chat, new Set(queens)) }, null, 1));
    console.log(`Facts written to ${values.facts}. Write the answer as JSON and run again with --ai-file <answer.json>.`);
    process.exit(0);
  }

  const aiFile = values['ai-file'];
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = (process.env.VITE_GEMINI_API_KEY ?? process.env.GEMINI_API_KEY)?.trim();
  const provider = !aiFile && !values['no-ai'] ? (openAiKey ? 'openai' : geminiKey ? 'gemini' : null) : null;
  const calls: CallCounter = { network: 0, cached: 0 };
  mkdirSync(CHATS, { recursive: true });
  const model =
    values.model?.trim() ||
    (provider === 'openai'
      ? process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL
      : process.env.VITE_GEMINI_MODEL?.trim() || process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL);
  const fromFile: LlmClient | null = aiFile ? { generateJson: async <T,>() => JSON.parse(readFileSync(aiFile, 'utf8')) as T } : null;
  const rawClient: LlmClient | null =
    provider === 'openai'
      ? createOpenAiClient({ apiKey: openAiKey!, model })
      : provider === 'gemini'
        ? createGeminiClient({ apiKey: geminiKey!, model })
        : null;
  const llm = fromFile ?? (rawClient ? withCache(rawClient, fileStore(join(CHATS, '.ai-cache.json')), `lookback:${provider}:${model}`, calls) : null);

  const result = await buildLookback(chat, {
    year,
    llm,
    queens,
    onProgress: (p) => console.log(`  ${p.detail}`),
  });
  const providerLabel = provider === 'openai' ? `OpenAI (${model})` : `Gemini (${model})`;
  if (result.aiError) console.log(`  ${providerLabel} was unavailable (${result.aiError}), so slides use plain text.`);
  if (provider) console.log(`  ${providerLabel}: ${calls.network} call${calls.network === 1 ? '' : 's'} sent, ${calls.cached} from cache`);
  if (aiFile) console.log(`  Copy from ${aiFile}, no AI calls made`);
  for (const d of result.ai?.dropped ?? []) console.log(`  dropped ${d.field}: ${d.reason}`);

  const deck: Deck = {
    groupName: result.stats.groupName,
    year: result.stats.scope.year,
    from: result.stats.scope.from,
    to: result.stats.scope.to,
    aiUsed: !!result.ai,
    generatedAt: new Date().toISOString(),
    chapters: result.chapters,
  };
  mkdirSync('.lookback', { recursive: true });
  writeFileSync(DECK_FILE, JSON.stringify(deck));

  process.env.LOOKBACK_DECK = resolve(DECK_FILE);
  await build({
    configFile: resolve('vite.config.ts'),
    logLevel: 'warn',
    publicDir: false,
    build: {
      outDir: BUILD_DIR,
      emptyOutDir: true,
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: { output: { codeSplitting: false } },
    },
  });

  const slug = slugify(`${deck.groupName ?? basename(file).replace(/\.\w+$/, '')}${deck.year && !deck.groupName?.includes(String(deck.year)) ? `-${deck.year}` : ''}`);
  const outDir = join('websites', slug);
  mkdirSync(outDir, { recursive: true });
  const title = `${(deck.groupName ?? 'Ile-Ife Nigeria Stake YSA').replace(/[<>&"]/g, '')} · ${deck.year ?? ''} YSA Wrapped`;
  const hasOg = writeOg(deck, join(outDir, 'og.png'));
  const base = values.url ? values.url.replace(/\/+$/, '') + '/' : '';
  const desc = `${n(result.stats.totals.messages)} messages, ${result.stats.totals.activeMembers} people, one group chat. Tap through the year.`;
  const iconPath = resolve('src/ui/assets/brand/church-symbol.png');
  const faviconTag = existsSync(iconPath)
    ? `<link rel="icon" type="image/png" href="data:image/png;base64,${readFileSync(iconPath).toString('base64')}" />`
    : '';
  const meta = [
    ...(faviconTag ? [faviconTag] : []),
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta name="description" content="${desc}" />`,
    `<meta property="og:type" content="website" />`,
    ...(values.url ? [`<meta property="og:url" content="${base}" />`] : []),
    ...(hasOg ? [`<meta property="og:image" content="${base}og.png" />`, '<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />', '<meta name="twitter:card" content="summary_large_image" />', `<meta name="twitter:image" content="${base}og.png" />`] : []),
  ].join('\n    ');
  const html = inline(readFileSync(join(BUILD_DIR, 'index.html'), 'utf8'), BUILD_DIR).replace(/<title>.*?<\/title>/, `<title>${title}</title>\n    ${meta}`);
  writeFileSync(join(outDir, 'index.html'), html);
  if (values.url) {
    writeFileSync(
      join(outDir, 'vercel.json'),
      JSON.stringify({ rewrites: [{ source: '/(.*)', destination: '/index.html' }] }, null, 2) + '\n',
    );
  }
  if (!hasOg) console.log('OG image skipped (needs macOS with Swift).');
  rmSync(BUILD_DIR, { recursive: true, force: true });

  console.log(`\n${result.chapters.length} slides · ${n(result.stats.totals.messages)} messages · ${result.stats.totals.activeMembers} people`);
  console.log(`Open: ${resolve(outDir, 'index.html')}  (${Math.round(html.length / 1024)} KB, one file)`);
} catch (e) {
  console.error(e instanceof ChatError ? e.message : e);
  process.exit(1);
}
