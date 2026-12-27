#!/usr/bin/env node
/**
 * Draw the opponents' portraits into public/opponents: a bust for the dialog
 * and a mini for toasts and name plates, in every style.
 *
 *   node scripts/portraits/render.mjs                 everything
 *   node scripts/portraits/render.mjs --sheet out.png --styles underworld --signs rat,tiger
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
const source = ['ink', 'wardrobe', 'styles', 'zodiac', 'print'].map((f) => readFileSync(join(here, `${f}.js`), 'utf8')).join('\n');
await page.addScriptTag({ content: source });

const signs = arg('signs')?.split(',') ?? (await page.evaluate('Object.keys(ZODIAC)'));
const styles = arg('styles')?.split(',') ?? (await page.evaluate('Object.keys(STYLES)'));
const save = (path, url) => writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));

if (arg('sheet')) {
  save(arg('sheet'), await page.evaluate(([a, b, c, d]) => sheet(a, b, c, d), [signs, styles, Number(arg('cols') ?? 4), Number(arg('size') ?? 420)]));
} else {
  const out = join(here, '../../public/opponents');
  for (const style of styles) {
    mkdirSync(join(out, style), { recursive: true });
    for (const sign of signs) {
      const { bust, mini } = await page.evaluate(([a, b]) => files(a, b), [sign, style]);
      save(join(out, style, `${sign}.webp`), bust);
      save(join(out, style, `${sign}-mini.webp`), mini);
    }
  }
}
await browser.close();
