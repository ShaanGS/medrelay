// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Landing } from '../src/landing/landing';
import { exampleBeats } from '../src/landing/example';
import { analyze } from '../src/domain/analyze';
import { sampleScenario } from '../src/data/sample';
import { axeViolations } from './axe';
import { must } from './helpers';

describe('landing page', () => {
  it('leads with the promise and sends every call to action to the dashboard', () => {
    render(<Landing />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Stop medicine stockouts');
    const ctas = screen.getAllByRole('link', { name: /dashboard/i });
    expect(ctas.length).toBeGreaterThanOrEqual(3);
    expect(ctas.every((a) => a.getAttribute('href') === '/app/')).toBe(true);
  });

  it('lists the six capabilities', () => {
    render(<Landing />);
    const features = must(
      screen.getByRole('heading', { name: /See the shortage coming/ }).closest('section'),
      'features',
    );
    expect(within(features).getAllByRole('listitem')).toHaveLength(6);
  });

  it("tells the challenge's example with the engine's own numbers", () => {
    render(<Landing />);
    const example = must(screen.getByRole('heading', { name: /wrong place/ }).closest('section'), 'example');
    expect(example.textContent).toContain('4.1 days');
    expect(example.textContent).toContain('31 units');
    expect(example.textContent).toContain('21 units');
  });

  it('keeps the product preview inert and out of the accessibility tree', () => {
    render(<Landing />);
    const frame = must(
      screen.getByRole('region', { name: 'Product preview' }).querySelector('[inert]'),
      'preview frame',
    );
    expect(frame.getAttribute('aria-hidden')).toBe('true');
  });

  it('has no axe WCAG 2.2 AA violations', async () => {
    const { container } = render(<Landing />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('example story', () => {
  it('returns three beats for the sample network', () => {
    expect(exampleBeats(analyze(sampleScenario))).toHaveLength(3);
  });
  it('tells no story when no transfer saves expiring stock', () => {
    expect(
      exampleBeats({ forecasts: [], expiryRisks: [], transfers: [], purchases: [], insights: [] }),
    ).toEqual([]);
  });
});
