// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dashboard } from '../src/app/dashboard';
import { matches } from '../src/app/use-plan';
import { weekOverWeek } from '../src/app/stat-cards';
import { axeViolations } from './axe';
import { must } from './helpers';

const column = (name: string): HTMLElement =>
  must(screen.getByRole('heading', { name: new RegExp(name) }).closest('section'), name);

describe('dashboard', () => {
  it('shows the headline numbers and all four board columns', () => {
    render(<Dashboard />);
    expect(screen.getByRole('heading', { level: 1, name: 'Supply overview' })).toBeTruthy();
    expect(screen.getByText('Stockouts predicted')).toBeTruthy();
    for (const name of ['Stockout risks', 'Transfers', 'Expiring stock', 'Purchase orders']) {
      expect(column(name)).toBeTruthy();
    }
    expect(within(column('Stockout risks')).getByText('4.1 days')).toBeTruthy();
  });

  it('approving a transfer marks it approved, announces it and moves focus to the notice', () => {
    render(<Dashboard />);
    const before = screen.getAllByRole('button', { name: /^Approve \d+ units/ }).length;
    fireEvent.click(must(screen.getAllByRole('button', { name: /^Approve \d+ units/ })[0], 'approve button'));
    const notice = screen.getByRole('status');
    expect(notice.textContent).toContain(
      'Transfer approved: 21 units of Amoxicillin 500 mg from Facility B to Facility A',
    );
    expect(document.activeElement).toBe(notice);
    expect(screen.getAllByRole('button', { name: /^Approve \d+ units/ })).toHaveLength(before - 1);
  });

  it('approve all clears every pending transfer and disables itself', () => {
    render(<Dashboard />);
    const all = screen.getByRole('button', { name: 'Approve all transfers' });
    fireEvent.click(all);
    expect(screen.getByRole('status').textContent).toContain('3 transfers approved');
    expect(screen.queryAllByRole('button', { name: /^Approve \d+ units/ })).toHaveLength(0);
    expect(all).toHaveProperty('disabled', true);
  });

  it('search narrows the board to matching medicines', () => {
    render(<Dashboard />);
    fireEvent.change(screen.getByRole('searchbox', { name: /Search medicines/ }), {
      target: { value: 'insulin' },
    });
    const risks = within(column('Stockout risks')).getAllByRole('listitem');
    expect(risks.length).toBe(3);
    expect(risks.every((li) => li.textContent.includes('Insulin'))).toBe(true);
  });

  it('the sidebar switches views', () => {
    render(<Dashboard />);
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', { name: /Forecast/ }),
    );
    expect(screen.getByRole('table', { name: 'Days of stock left per medicine and facility' })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', { name: /Procurement/ }),
    );
    expect(screen.getByRole('table', { name: 'Purchase recommendations' })).toBeTruthy();
  });

  it('the tab strip and the board column links open the detailed views', () => {
    render(<Dashboard />);
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Expiry/ }));
    expect(screen.getByRole('table', { name: 'Batches at risk of expiring' })).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Board/ }));
    fireEvent.click(screen.getByRole('button', { name: 'See full forecast' }));
    expect(screen.getByRole('table', { name: 'Days of stock left per medicine and facility' })).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Board/ }));
    fireEvent.click(screen.getByRole('button', { name: 'See all orders' }));
    expect(screen.getByRole('table', { name: 'Purchase recommendations' })).toBeTruthy();
  });

  it('a transfer can be approved from the transfers table', () => {
    render(<Dashboard />);
    fireEvent.mouseDown(screen.getByRole('tab', { name: /Transfers/ }));
    const table = screen.getByRole('table', { name: 'Transfer proposals awaiting approval' });
    fireEvent.click(
      must(within(table).getAllByRole('button', { name: /^Approve \d+ units/ })[0], 'table approve'),
    );
    expect(within(table).getAllByText('Approved')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toContain('Transfer approved');
  });

  it('a demand surge from the scenario popover re-plans and is compared with the baseline', () => {
    render(<Dashboard />);
    fireEvent.click(screen.getByRole('button', { name: /Scenario/ }));
    const surge = screen.getByRole('slider', { name: 'Demand surge' });
    for (let i = 0; i < 8; i++) fireEvent.keyDown(surge, { key: 'ArrowRight' });
    expect(surge.getAttribute('aria-valuetext')).toBe('1.8×');
    expect(screen.getAllByText(/vs baseline/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Reset to baseline' }));
    expect(screen.queryAllByText(/vs baseline/)).toHaveLength(0);
  });

  it('export downloads the plan without any network request', () => {
    const create = vi.fn(() => 'blob:plan');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    render(<Dashboard />);
    fireEvent.click(screen.getByRole('button', { name: /Export/ }));
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith('blob:plan');
  });

  it('has no axe WCAG 2.2 AA violations on the board and on each table view', async () => {
    const { container } = render(<Dashboard />);
    expect(await axeViolations(container)).toEqual([]);
    for (const view of ['Forecast', 'Transfers', 'Expiry', 'Procurement']) {
      fireEvent.click(
        within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', {
          name: new RegExp(view),
        }),
      );
      expect(await axeViolations(container)).toEqual([]);
    }
  });
});

describe('dashboard helpers', () => {
  it('matches search text case-insensitively, and an empty search matches everything', () => {
    expect(matches('INSU', 'Insulin (human) 10 ml')).toBe(true);
    expect(matches('', 'anything')).toBe(true);
    expect(matches('zinc', 'Insulin', 'Facility A')).toBe(false);
  });
  it('computes the change from the first week of demand to the last', () => {
    expect(weekOverWeek([...Array<number>(7).fill(10), ...Array<number>(7).fill(15)])).toBeCloseTo(50);
    expect(weekOverWeek([0, 0, 0])).toBe(0);
  });
});
