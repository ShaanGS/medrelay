import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync(resolve(__dirname, '../src/styles.css'), 'utf8');
const v = (name: string): string => {
  const value = new RegExp(`--${name}:[ \\t]*(#[0-9a-f]{6})`).exec(css)?.[1];
  if (!value) throw new Error(`Token --${name} not found`);
  return value;
};

describe('colour contrast (WCAG 2.2 AA)', () => {
  const text: [string, string, string][] = [
    ['body text on the page', 'foreground', 'background'],
    ['body text on cards', 'card-foreground', 'card'],
    ['muted text on cards', 'muted-foreground', 'card'],
    ['muted text on the page', 'muted-foreground', 'background'],
    ['muted text on secondary surfaces', 'muted-foreground', 'secondary'],
    ['primary button text', 'primary-foreground', 'primary'],
    ['ink button text', 'ink-foreground', 'ink'],
    ['red tag', 'tag-red', 'tag-red-bg'],
    ['amber tag', 'tag-amber', 'tag-amber-bg'],
    ['green tag', 'tag-green', 'tag-green-bg'],
    ['violet tag', 'tag-violet', 'tag-violet-bg'],
    ['blue tag', 'tag-blue', 'tag-blue-bg'],
  ];
  it.each(text)('%s meets 4.5:1', (_label, fg, bg) => {
    expect(ratio(v(fg), v(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it('the soft grey used only for large headline text meets 3:1', () => {
    expect(ratio(v('soft'), v('background'))).toBeGreaterThanOrEqual(3);
  });

  it.each([['background'], ['card']])('the focus ring meets 3:1 against %s', (bg) => {
    expect(ratio(v('ring'), v(bg))).toBeGreaterThanOrEqual(3);
  });
});

/** Every .tsx file under src. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const path = join(dir, f);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith('.tsx') ? [path] : [];
  });
}

describe('type scale', () => {
  it('uses no pixel font sizes and nothing below 0.75rem (12px)', () => {
    const code = sources(resolve(__dirname, '../src'))
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    expect(code).not.toMatch(/text-\[\d+px\]/);
    const remSizes = [...code.matchAll(/text-\[([\d.]+)rem\]/g)].map((m) => Number(m[1]));
    expect(Math.min(...remSizes, 1)).toBeGreaterThanOrEqual(0.75);
  });
});
