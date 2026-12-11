import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { askMedRelay, type AskResult } from './ask-context';
import type { Plan } from './use-plan';

/** Questions a district officer asks most; one tap sends them. */
const SUGGESTIONS = [
  'What should I do first today?',
  'Draft the dispatch note for the transfers.',
  'Why is Facility A at risk?',
  'Which medicines can no facility spare?',
] as const;

function Answer({
  result,
  busy,
}: {
  readonly result: AskResult | null;
  readonly busy: boolean;
}): React.JSX.Element {
  return (
    <div role="status" aria-live="polite" className="min-h-24 rounded-xl border bg-secondary/50 p-4 text-sm">
      {busy ? <p className="text-muted-foreground">Reading the plan…</p> : null}
      {!busy && result ? (
        <>
          <Badge variant={result.source === 'ai' ? 'violet' : 'blue'} className="mb-2">
            {result.source === 'ai' ? 'AI answer, grounded in this plan' : 'Answer from the MedRelay engine'}
          </Badge>
          <p className="whitespace-pre-wrap">{result.text}</p>
        </>
      ) : null}
      {!busy && !result ? (
        <p className="text-muted-foreground">Ask about risks, transfers or orders in this plan.</p>
      ) : null}
    </div>
  );
}

/** Title, purpose line and close button. */
function PanelHeader({ onClose }: { readonly onClose: () => void }): React.JSX.Element {
  return (
    <>
      <div className="flex items-center gap-2">
        <span
          className="grid size-8 place-items-center rounded-lg bg-fill-violet text-white"
          aria-hidden="true"
        >
          <Sparkles className="size-4" />
        </span>
        <h2 className="text-lg font-semibold tracking-tight">Ask MedRelay</h2>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto"
          onClick={onClose}
          aria-label="Close Ask MedRelay"
        >
          <X />
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        A planning assistant that answers from the live plan. It recommends; people decide.
      </p>
    </>
  );
}

/** One-tap starter questions. */
function Suggestions({ onAsk }: { readonly onAsk: (q: string) => void }): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-2">
      {SUGGESTIONS.map((s) => (
        <Button
          key={s}
          variant="outline"
          size="sm"
          onClick={() => {
            onAsk(s);
          }}
        >
          {s}
        </Button>
      ))}
    </div>
  );
}

/** A side panel where planners ask questions in plain language; answers come only from the current plan. */
export function AskPanel({
  plan,
  onClose,
}: {
  readonly plan: Plan;
  readonly onClose: () => void;
}): React.JSX.Element {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<AskResult | null>(null);
  const [busy, setBusy] = useState(false);

  const ask = (q: string): void => {
    const text = q.trim();
    if (!text || busy) return;
    setQuestion(text);
    setBusy(true);
    void askMedRelay(text, plan).then((r) => {
      setResult(r);
      setBusy(false);
    });
  };

  return (
    <aside
      aria-label="Ask MedRelay"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col gap-4 overflow-y-auto border-l bg-card p-5 shadow-2xl"
    >
      <PanelHeader onClose={onClose} />
      <Suggestions onAsk={ask} />
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <Input
          aria-label="Your question"
          placeholder="Ask about this plan…"
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
          }}
        />
        <Button type="submit" disabled={busy}>
          Ask
        </Button>
      </form>
      <Answer result={result} busy={busy} />
    </aside>
  );
}
