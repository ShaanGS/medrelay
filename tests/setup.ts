import { afterEach } from 'vitest';

// Browser APIs jsdom lacks but Radix UI expects. Only installed when a DOM is present.
if (typeof window !== 'undefined') {
  class ResizeObserverStub {
    observe(): void {
      /* no layout in jsdom */
    }
    unobserve(): void {
      /* no layout in jsdom */
    }
    disconnect(): void {
      /* no layout in jsdom */
    }
  }
  window.ResizeObserver = ResizeObserverStub;
  const { cleanup } = await import('@testing-library/react');
  afterEach(() => {
    cleanup();
  });
}
