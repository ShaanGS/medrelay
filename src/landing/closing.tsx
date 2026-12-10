import { ArrowRight } from 'lucide-react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';

/** The closing call to action and the footer. */
export function Closing(): React.JSX.Element {
  return (
    <>
      <section aria-labelledby="cta-h" className="mx-auto max-w-6xl px-5 pt-28">
        <div className="grid justify-items-center gap-6 rounded-[2rem] bg-ink px-6 py-16 text-center text-ink-foreground md:py-24">
          <h2 id="cta-h" className="max-w-2xl text-4xl font-semibold tracking-[-0.035em] md:text-5xl">
            See this week’s plan for the whole network.
          </h2>
          <p className="max-w-lg text-lg text-ink-foreground/75">
            Every risk, every transfer and every order, with the reason behind it.
          </p>
          <Button asChild size="pill" className="h-14 bg-card px-8 text-lg text-ink hover:bg-card/90">
            <a href="/app/">
              Open the dashboard <ArrowRight aria-hidden="true" />
            </a>
          </Button>
        </div>
      </section>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-12 text-sm text-muted-foreground">
        <Logo className="text-foreground" />
        <p>
          Simulated data for demonstration. Recommendations support authorised personnel; they never replace
          them.
        </p>
      </footer>
    </>
  );
}
