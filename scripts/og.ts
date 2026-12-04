import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Deck } from '../src/ui/deck';

const ASSETS = resolve('src/ui/assets');
const data = (path: string, type: string) => `data:${type};base64,${readFileSync(join(ASSETS, path)).toString('base64')}`;
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (x: number) => x.toLocaleString('en-US');

function page(deck: Deck): string {
  const cover = deck.chapters.find((c) => c.id === 'cover')?.data as { messages?: number; members?: number } | undefined;
  const name = deck.groupName ?? 'The group chat';
  const year = String(deck.year ?? new Date().getFullYear());
  const size = Math.max(52, Math.min(96, Math.round(640 / Math.max(1, [...name].length * 0.62))));
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: D; src: url(${data('fonts/dela-gothic-one.woff2', 'font/woff2')}); }
@font-face { font-family: A; font-weight: 800; src: url(${data('fonts/alexandria-800.woff2', 'font/woff2')}); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; background: #272727; color: #EFEFEA; font-family: A, sans-serif; font-weight: 800; position: relative; }
.bg { position: absolute; right: -40px; top: -60px; width: 560px; height: 760px; object-fit: cover; transform: rotate(6deg); border: 10px solid #EFEFEA; border-radius: 28px; box-shadow: 0 30px 60px rgb(0 0 0 / .5); }
.card { position: absolute; right: 150px; top: 120px; width: 300px; height: 410px; border-radius: 26px; transform: rotate(-9deg); background: linear-gradient(135deg, #f6e7b4 0%, #b9e3ff 30%, #9691FF 60%, #6d5cf0 100%); box-shadow: 0 24px 50px rgb(0 0 0 / .45); padding: 28px; display: flex; flex-direction: column; justify-content: space-between; color: #fff; }
.card b { font-family: D; font-size: 84px; line-height: 1; color: #272727; }
.card span { font-size: 20px; letter-spacing: .08em; text-transform: uppercase; text-shadow: 0 1px 8px rgb(0 0 0 / .3); }
.year { position: absolute; left: 56px; top: 40px; font-family: D; font-size: 150px; line-height: 1; color: #9691FF; -webkit-text-stroke: 4px #EFEFEA; }
.logo { position: absolute; left: 56px; top: 214px; height: 112px; width: auto; object-fit: contain; }
.eyebrow { position: absolute; left: 132px; top: 244px; font-size: 22px; letter-spacing: .16em; text-transform: uppercase; line-height: 1.4; }
.name { position: absolute; left: 56px; top: 340px; width: 640px; font-family: D; font-size: ${size}px; line-height: 1.05; }
.stats { position: absolute; left: 56px; bottom: 50px; display: flex; gap: 46px; }
.stats b { display: block; font-family: D; font-size: 52px; line-height: 1; }
.stats b.l { color: #9691FF; }
.stats span { font-size: 18px; letter-spacing: .12em; text-transform: uppercase; opacity: .75; }
.sticker { position: absolute; right: 70px; bottom: 40px; padding: 14px 26px; background: #DAB503; color: #272727; font-family: D; font-size: 30px; border-radius: 999px; transform: rotate(-6deg); box-shadow: 0 10px 24px rgb(0 0 0 / .35); }
.tape { position: absolute; left: -40px; right: -40px; top: 6px; height: 0; }
</style></head><body>
<img class="bg" src="${data('bg/bg-01.jpg', 'image/jpeg')}">
<div class="card"><span>Ile-Ife Nigeria Stake</span><b>#1</b><span>${esc(year)} YSA Wrapped</span></div>
<div class="year">${esc(year)}</div>
<img class="logo" src="${data('brand/church-symbol.png', 'image/png')}">
<div class="eyebrow">Ile-Ife Nigeria Stake<br>YSA Wrapped</div>
<div class="name">${esc(name)}</div>
<div class="stats">${cover?.messages ? `<div><b class="l">${n(cover.messages)}</b><span>Messages</span></div>` : ''}${cover?.members ? `<div><b>${n(cover.members)}</b><span>People</span></div>` : ''}</div>
<div class="sticker">Tap to see it 👀</div>
</body></html>`;
}

export function writeOg(deck: Deck, outFile: string): boolean {
  const dir = mkdtempSync(join(tmpdir(), 'lookback-og-'));
  try {
    const html = join(dir, 'og.html');
    writeFileSync(html, page(deck));
    const r = spawnSync('swift', [resolve('scripts/snap.swift'), html, resolve(outFile), '1200', '630'], { stdio: 'pipe', timeout: 120_000 });
    return r.status === 0;
  } catch {
    return false;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
