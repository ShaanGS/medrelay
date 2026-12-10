import axe from 'axe-core';

/** Runs axe (WCAG 2.2 AA + best practice) and returns readable violations; [] means clean. */
export async function axeViolations(node: Element): Promise<string[]> {
  const result = await axe.run(node, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    // jsdom has no layout engine, so contrast is checked numerically in tests/contrast.test.ts.
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
}
