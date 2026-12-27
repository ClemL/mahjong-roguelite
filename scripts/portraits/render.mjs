#!/usr/bin/env node
/**
 * Draw the opponents into public/opponents: a portrait for the dialog, in
 * every style, and one pixel sprite for chat bubbles and name plates.
 *
 *   node scripts/portraits/render.mjs                 everything
 *   node scripts/portraits/render.mjs --sheet out.png --styles underworld --signs rat,tiger
 *   node scripts/portraits/render.mjs --pixels out.png                  (--forms demon for a rebuild)
 *
 * --styles also takes a rebuild: furnace, neon or demon.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1]; };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
const source = ['ink', 'wardrobe', 'arms', 'styles', 'zodiac', 'poses', 'evil', 'print', 'pixel'].map((f) => readFileSync(join(here, `${f}.js`), 'utf8')).join('\n');
await page.addScriptTag({ content: source });

const signs = arg('signs')?.split(',') ?? (await page.evaluate('Object.keys(ZODIAC)'));
const forms = arg('forms')?.split(',') ?? ['furnace', 'neon', 'demon'];
const styles = arg('styles')?.split(',') ?? (await page.evaluate('Object.keys(STYLES)'));
const save = (path, url) => writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));

if (arg('sheet')) {
  save(arg('sheet'), await page.evaluate(([a, b, c, d]) => sheet(a, b, c, d), [signs, styles, Number(arg('cols') ?? 4), Number(arg('size') ?? 420)]));
} else if (arg('pixels')) {
  save(arg('pixels'), await page.evaluate(([a, f]) => pixelSheet(a, 8, f), [signs, arg('forms')]));
} else {
  const out = join(here, '../../public/opponents');
  // The rebuilds are printed one way, whichever style the table has chosen.
  for (const style of [...styles, ...forms]) {
    mkdirSync(join(out, style), { recursive: true });
    for (const sign of signs) {
      save(join(out, style, `${sign}.webp`), await page.evaluate(([a, b]) => file(a, b), [sign, style]));
    }
  }
  for (const form of ['', ...forms]) {
    mkdirSync(join(out, 'pixel', form), { recursive: true });
    for (const sign of signs) save(join(out, 'pixel', form, `${sign}.png`), await page.evaluate(([a, f]) => strip(a, f), [sign, form]));
  }
}
await browser.close();
