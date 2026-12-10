import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const css = readFileSync(resolve(__dirname, '../src/styles.css'), 'utf8');
const v = (name: string): string => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`).exec(css)?.[1] ?? '#000000';

describe('colour contrast (WCAG AA, 4.5:1 for text)', () => {
  const pairs: [string, string, string][] = [
    ['body text', v('ink'), v('bg')],
    ['muted text on cards', v('muted'), v('card')],
    ['muted text on page', v('muted'), v('bg')],
    ['critical badge', v('crit'), v('crit-bg')],
    ['high badge', v('high'), v('high-bg')],
    ['watch badge', v('mod'), v('mod-bg')],
    ['ok badge', v('ok'), v('ok-bg')],
    ['button text', '#ffffff', v('accent')],
    ['approved button', '#ffffff', v('ok')],
    ['sidebar links', v('sidebar-ink'), v('sidebar-bg')],
    ['muted text on alternate surfaces', v('muted'), v('surface-alt')],
    ['badge count', v('accent-ink'), v('accent')],
    ['table header text', v('ink'), v('table-head')],
    ['text on hovered rows', v('ink'), v('surface-alt')],
  ];
  it.each(pairs)('%s meets 4.5:1', (_label, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['page', v('bg')],
    ['cards', v('card')],
  ])('focus ring meets 3:1 against the %s background', (_label, bg) => {
    expect(ratio(v('focus'), bg)).toBeGreaterThanOrEqual(3);
  });

  it('uses no font size below 0.75rem (12px)', () => {
    const sizes = [...css.matchAll(/font-size:\s*([\d.]+)rem/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0.75);
    expect(css).not.toMatch(/font-size:\s*\d+px/);
  });
});
