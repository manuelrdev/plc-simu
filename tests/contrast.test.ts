import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** WCAG AA: every pair of text and background colours needs at least 4.5:1, in both themes. */
const css = readFileSync('src/index.css', 'utf8');

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const SURFACES = ['bg', 'surface-1', 'surface-2', 'surface-elevated'];
const TEXTS = ['ink', 'muted', 'accent', 'live', 'danger', 'warn', 'gold'];
const PAIRS = [
  ...TEXTS.flatMap((text) => SURFACES.map((surface) => [text, surface])),
  ...['accent', 'live', 'danger', 'warn', 'gold'].map((tone) => [tone, `${tone}-soft`]),
  ...['ink', 'muted'].flatMap((text) => ['accent-soft', 'warn-soft'].map((soft) => [text, soft])),
  ['on-status', 'live'], ['on-status', 'danger'], ['on-status', 'warn'],
  ['white', 'primary'], ['white', 'primary-hover'],
];

const light = tokens(':root');
describe.each([['light', light], ['dark', { ...light, ...tokens('.dark') }]] as const)('%s theme', (_, theme) => {
  const colours: Record<string, string> = { ...theme, white: '#ffffff' };
  it.each(PAIRS)('%s on %s is readable', (text, surface) => {
    expect(colours[text], text).toBeDefined();
    expect(colours[surface], surface).toBeDefined();
    expect(contrast(colours[text], colours[surface])).toBeGreaterThanOrEqual(4.5);
  });
});

it('no Button gets its colours through className, where the CSS order would decide which one wins', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'));
  const bad = files.flatMap((f) => (readFileSync(`src/${f}`, 'utf8').match(/<Button\b[^>]*?className="[^"]*\b(?:bg|text)-[^"]*"/g) ?? []).map((m) => `${f}: ${m}`));
  expect(bad).toEqual([]);
});
