import { generateText } from 'ai';

/** Fast, inexpensive model through Vercel AI Gateway (authenticated by the deployment's OIDC token). */
const MODEL = 'anthropic/claude-haiku-5.5';
/** Caps keep a single request small and cheap; the plan context is a compact JSON summary. */
const MAX_QUESTION_CHARS = 500;
const MAX_CONTEXT_CHARS = 24_000;

const INSTRUCTIONS = [
  'You are MedRelay, a planning assistant for a district medicine-supply officer and pharmacists.',
  'Answer ONLY from the plan JSON you are given. Never invent facilities, medicines, quantities, dates or prices.',
  'If the plan does not contain the answer, say so in one sentence.',
  'You recommend; people decide. Never say a transfer or order has been executed unless the plan marks it approved.',
  'Be concise: at most 8 short lines. Use plain text with simple "-" bullets, no markdown headings or tables.',
  'Quote the exact numbers from the plan (days of cover, units, km, dates).',
].join(' ');

interface AskBody {
  readonly question?: unknown;
  readonly context?: unknown;
}

function bad(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** POST /api/ask: answers a question about the current plan, grounded only in the plan context the page sends. */
export async function POST(request: Request): Promise<Response> {
  let body: AskBody;
  try {
    body = (await request.json()) as AskBody;
  } catch {
    return bad(400, 'Body must be JSON.');
  }
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const context = typeof body.context === 'string' ? body.context : '';
  if (!question || question.length > MAX_QUESTION_CHARS)
    return bad(400, 'Ask a question of up to 500 characters.');
  if (!context || context.length > MAX_CONTEXT_CHARS)
    return bad(400, 'Plan context is missing or too large.');

  try {
    const { text } = await generateText({
      model: MODEL,
      instructions: INSTRUCTIONS,
      prompt: `Plan JSON:\n${context}\n\nQuestion: ${question}`,
      maxOutputTokens: 500,
    });
    return Response.json({ answer: text, model: MODEL });
  } catch (error) {
    console.error('ask failed', error);
    return bad(502, 'The AI assistant is unavailable right now. The plan itself is unaffected.');
  }
}
