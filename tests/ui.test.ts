// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import axe from 'axe-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { must } from './helpers';

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');

beforeAll(async () => {
  const body = /<body>([\s\S]*)<\/body>/.exec(html)?.[1] ?? '';
  document.documentElement.lang = 'en';
  document.title = 'MedRelay';
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '');
  await import('../src/main');
});

const rows = (id: string): NodeListOf<HTMLTableRowElement> => document.querySelectorAll(`#${id} tbody tr`);

describe('dashboard', () => {
  it('renders every panel from the simulated network', () => {
    expect(rows('forecast')).toHaveLength(4);
    expect(rows('transfers').length).toBeGreaterThan(0);
    expect(rows('expiry').length).toBeGreaterThan(0);
    expect(rows('purchases').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('#insights li').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('#kpis .kpi')).toHaveLength(4);
    expect(document.querySelectorAll('#facilities .facility')).toHaveLength(3);
    expect(document.querySelectorAll('#health-legend li')).toHaveLength(4);
    expect(document.getElementById('nav-transfers')?.textContent).toBe(String(rows('transfers').length));
  });

  it('approving a transfer marks it approved and announces it', () => {
    const btn = must(document.querySelector<HTMLButtonElement>('#transfers button'), '#transfers button');
    btn.click();
    expect(document.getElementById('approved')?.textContent).toContain('Transfer approved');
    expect(document.querySelector<HTMLButtonElement>('#transfers button')?.disabled).toBe(true);
  });

  it('a demand surge re-runs the analysis and updates the label', () => {
    const before = document.getElementById('kpis')?.textContent;
    const surge = must(document.querySelector<HTMLInputElement>('#surge'), '#surge');
    surge.value = '2.5';
    surge.dispatchEvent(new Event('input'));
    expect(document.getElementById('surge-out')?.textContent).toBe('2.5×');
    expect(document.getElementById('kpis')?.textContent).not.toBe(before);
    expect(document.getElementById('kpis')?.textContent).toContain('vs baseline');
    expect(document.getElementById('baseline-note')?.textContent).toContain('Scenario applied');
  });

  it('distance and speed sliders update their labels', () => {
    for (const [id, value, label] of [
      ['maxkm', '20', '20 km'],
      ['speed', '80', '80 km/day'],
    ] as const) {
      const input = must(document.querySelector<HTMLInputElement>(`#${id}`), `#${id}`);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      expect(document.getElementById(`${id}-out`)?.textContent).toBe(label);
    }
  });

  it('has no axe WCAG 2.2 AA violations', async () => {
    const result = await axe.run(document.body, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] },
      // jsdom has no layout engine, so contrast is checked numerically in tests/contrast.test.ts.
      rules: { 'color-contrast': { enabled: false }, region: { enabled: true } },
    });
    expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
