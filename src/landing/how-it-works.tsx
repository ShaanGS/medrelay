const STEPS = [
  {
    title: 'Read the network',
    body: 'Stock by batch, 28 days of consumption, expiry dates, distances and supplier lead times for every facility.',
  },
  {
    title: 'Forecast every medicine',
    body: 'Days of cover and a stockout date for each medicine at each facility, ranked against the lead time.',
  },
  {
    title: 'Plan the fix',
    body: 'Transfers from facilities with surplus first, then purchase orders for whatever is left.',
  },
  {
    title: 'Approve and dispatch',
    body: 'A pharmacist reviews each proposal with its reason and approves it. A dispatch note is ready at once.',
  },
] as const;

/** The decision pipeline in four steps. */
export function HowItWorks(): React.JSX.Element {
  return (
    <section id="how" aria-labelledby="how-h" className="mx-auto max-w-6xl scroll-mt-28 px-5 pt-28">
      <h2 id="how-h" className="max-w-2xl text-4xl font-semibold tracking-[-0.035em] md:text-5xl">
        <span className="text-soft">How it decides.</span> Four steps, every time the data changes.
      </h2>
      <ol className="mt-12 grid gap-4 md:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.title} className="grid content-start gap-3 rounded-2xl border bg-card p-6 shadow-xs">
            <span
              className="grid size-8 place-items-center rounded-full bg-secondary text-sm font-semibold tabular-nums"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <h3 className="text-lg font-semibold tracking-tight">{s.title}</h3>
            <p className="text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
