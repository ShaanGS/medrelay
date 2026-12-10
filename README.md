# MedRelay

[![CI](https://github.com/ShaanGS/medrelay/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ShaanGS/medrelay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

MedRelay is a medicine supply intelligence platform for a network of healthcare facilities. It predicts which essential medicines will run out where and when, finds stock that will expire unused at another facility, and proposes a transfer between them before a patient is turned away. Anything a transfer can't cover becomes a purchase order. Every recommendation comes with a plain-language reason, and nothing moves until an authorised pharmacist approves it.

**Chosen challenge: The Last-Mile Healthcare Crisis: Preventing Essential Medicine Stockouts Before They Happen.**

> **Two pages, one build.** `/` is the product landing page; `/app/` is the dashboard. Both run entirely in the browser on the simulated three-facility network from the challenge's own example: no sign-up, no keys, no backend. **Run it:** `npm ci && npm run dev`, then open http://localhost:5173 and http://localhost:5173/app/.

## The problem

A patient needs an essential medicine and the pharmacy has none. Eighteen kilometres away, another facility holds a batch of the same medicine that will expire on its shelf before anyone uses it. Neither facility can see the other's stock, so the medicine exists but goes unused. The shortage comes from poor visibility, prediction and allocation, not from a lack of supply.

## The solution

1. **See the risk early.** Each medicine at each facility gets a forecast: days of stock left, the predicted stockout date and a risk level measured against the supplier's lead time.
2. **Catch waste.** Batches are walked first-expiry-first-out (FEFO) to count the units that will still be on the shelf on their expiry date.
3. **Match surplus to shortage.** Donors keep their own safety stock. The facility with the least cover is served first, from the donor that would otherwise waste the most, then the nearest, and only in amounts the receiver can use before the expiry date, after transit time.
4. **Order the rest.** Purchase orders cover what transfers can't, sized by an order-up-to policy, each with an "order by" date.
5. **Explain and approve.** Every critical or high risk is explained: why it may run out, who is affected, and which action lowers the risk. A pharmacist approves each transfer, one at a time or all at once.
6. **Ask "what if".** A scenario panel for demand surge, transport distance limit and delivery speed re-runs the whole plan instantly, with every headline number compared against the baseline.

## Problem statement alignment

The challenge: _"Build an AI-powered medicine supply intelligence platform that predicts medicine shortages, identifies potential surplus inventory and intelligently recommends stock redistribution between healthcare facilities."_

| The problem statement asks for | What MedRelay does | Where it lives |
| --- | --- | --- |
| "predicts medicine shortages" | Exponential smoothing plus a least-squares trend, simulated day by day into days of cover and a stockout date | [forecast.ts](src/domain/forecast.ts) |
| "identifies potential surplus inventory" | Surplus = stock above the donor's own lead time + 14 days of demand | [redistribution.ts](src/domain/redistribution.ts) `surplusUnits` |
| "intelligently recommends stock redistribution between healthcare facilities" | Greedy matching: most urgent receiver first, the donor that would waste the most first, then the nearest | [redistribution.ts](src/domain/redistribution.ts) `proposeTransfers` |
| "digital inventory records, historical consumption data, medicine expiry information and simulated supply-chain data" | Batches with expiry dates, 28 days of daily consumption, inter-facility distances and supplier lead times | [sample.ts](src/data/sample.ts), [types.ts](src/domain/types.ts) |
| "prevent medicine shortages before they happen rather than reacting after stock runs out" | Risk is judged against the supplier lead time, so a medicine is flagged while an order or transfer can still arrive | [forecast.ts](src/domain/forecast.ts) `classifyRisk` |
| **1. Predictive Stockout Intelligence**: "predict which medicines are likely to run out and when" | Days of cover, a stockout date and a risk tag for every medicine × facility, on the board and in the forecast table | [forecast.ts](src/domain/forecast.ts), [plan-board.tsx](src/app/plan-board.tsx), [plan-tables.tsx](src/app/plan-tables.tsx) |
| **2. Medicine Expiry Intelligence**: "recommend inventory actions to minimise avoidable wastage" | FEFO walk per batch: `redistribute`, `use-first` or `expired`, plus units at risk and how many transfers rescue | [expiry.ts](src/domain/expiry.ts) |
| **3. Smart Resource Redistribution**: "considering expiry dates and transportation constraints" | Each transfer must be usable before expiry after transit; a maximum distance and a delivery speed are enforced | [redistribution.ts](src/domain/redistribution.ts) |
| **4. Intelligent Procurement Planning**: "consumption trends, available stock, expected demand and replenishment lead times" | Order-up-to = demand × (lead time + 30-day review + safety days), after incoming and outgoing transfers; "order by" = last day an order still lands | [procurement.ts](src/domain/procurement.ts) |
| **5. AI Decision Intelligence**: "why a shortage may occur, which facilities are affected and which supply-chain action could reduce the risk" | A generated explanation per risk, with the recommended action, sorted by severity | [explain.ts](src/domain/explain.ts) |
| "generates a transfer proposal for authorised personnel" | Every transfer has an Approve control; nothing is dispatched automatically; the plan exports as JSON for logistics | [plan-board.tsx](src/app/plan-board.tsx), [export-plan.ts](src/app/export-plan.ts) |
| "demonstrate the intelligence and decision-making workflow using simulated data" | Deterministic simulated network built on the challenge's exact unit counts | [sample.ts](src/data/sample.ts) |

### The challenge's own example, reproduced

The simulated network uses the challenge's table exactly (Medicine X: 5 / 100 / 20 units, Y: 80 / 10 / 15, Z: 20 / 15 / 120). MedRelay finds:

- **Facility A runs out of Medicine X in 4.1 days** (critical: shorter than the 7-day supplier lead time).
- **Facility B has sufficient Medicine X** (81 days of cover).
- **31 units of Facility B's batch X-B-01 will expire before being used.**
- **Proposal:** transfer 21 units of batch X-B-01 from B to A (18 km, 1 day), giving A 18 more days of cover and rescuing 21 units that would otherwise expire.

Each figure is asserted by [engine.test.ts](tests/engine.test.ts), and the landing page tells this story with the engine's live numbers ([example.tsx](src/landing/example.tsx), checked in [landing.test.tsx](tests/landing.test.tsx)).

## Challenge expectations

| The instructions expect | How MedRelay meets it |
| --- | --- |
| A smart, dynamic assistant | Re-plans the whole network instantly when demand, distance limit or delivery speed changes, shows what changed against the baseline, and explains each recommendation ([use-plan.ts](src/app/use-plan.ts), [explain.ts](src/domain/explain.ts)) |
| Logical decision making based on user context | Every decision uses that facility's own consumption, batches, expiry dates, distances and lead times (see [Approach and logic](#approach-and-logic)) |
| Practical and real-world usability | Human approval for every transfer, order-by dates, FEFO dispensing, safety stock kept at donors, search, export, and a layout that works on a phone |
| Clean and maintainable code | Pure domain functions under a thin React layer, strict type-checked lint with enforced complexity limits, and 76 tests with 99.5% line coverage (see [Code quality](#code-quality)) |

## Approach and logic

MedRelay decides from each facility's own context: its consumption history, its batches and their expiry dates, its distance to other facilities and the medicine's supplier lead time. It does not follow a script. The pipeline runs per medicine: forecast → expiry risk → redistribution → procurement → explanation ([analyze.ts](src/domain/analyze.ts)).

| When… | MedRelay decides to… | Decided in |
| --- | --- | --- |
| Days of cover ≤ the supplier lead time | Mark it **critical**: a purchase order alone arrives too late | [forecast.ts](src/domain/forecast.ts) `classifyRisk` |
| Days of cover ≤ lead time + 7 (`HIGH_RISK_MARGIN_DAYS`) | Mark it **high** and look for a transfer | [forecast.ts](src/domain/forecast.ts) `classifyRisk` |
| Consumption is trending up | Shorten the predicted cover, simulating rising use day by day | [forecast.ts](src/domain/forecast.ts) `daysUntilEmpty` |
| A batch won't be used up before it expires (FEFO) | Flag `redistribute` with the exact units at risk | [expiry.ts](src/domain/expiry.ts) `expiryRisks` |
| A batch expires within 30 days but will be used | Flag `use-first` | [expiry.ts](src/domain/expiry.ts) `pickAction` |
| Several donors could help | Prefer the donor that would waste the most, then the nearest | [redistribution.ts](src/domain/redistribution.ts) |
| A donor would drop below lead time + 14 days of its own demand | Send nothing more from it | [redistribution.ts](src/domain/redistribution.ts) `surplusUnits` |
| The receiver can't use a batch before it expires (after transit) | Cap the quantity at what it can use, or skip the batch | [redistribution.ts](src/domain/redistribution.ts) |
| A donor is beyond the distance limit | Exclude it | [redistribution.ts](src/domain/redistribution.ts) |
| Stock after transfers is still below the reorder point | Recommend a purchase with an order-by date; essential medicines get 10 safety days, others 5 | [procurement.ts](src/domain/procurement.ts) |
| No facility has surplus (Medicine W in the demo) | Fall back to purchase orders and say so | [analyze.ts](src/domain/analyze.ts), [explain.ts](src/domain/explain.ts) |
| A demand surge is simulated | Re-run everything with scaled demand and compare with the baseline | [use-plan.ts](src/app/use-plan.ts) |

Every rule is a pure function with unit tests ([units.test.ts](tests/units.test.ts), [rules.test.ts](tests/rules.test.ts)). Whole-network decisions are tested end to end ([engine.test.ts](tests/engine.test.ts)).

## Where the AI is, and what it is not allowed to do

| Layer | Intelligence | Responsibility |
| --- | --- | --- |
| Demand forecasting | Exponential smoothing (α = 0.3) + least-squares trend over 28 days | Predict daily demand and its direction |
| Stockout prediction | Day-by-day simulation of stock against the trended forecast | Days of cover, stockout date, risk level |
| Expiry intelligence | FEFO consumption model per batch | Units that will expire unused |
| Redistribution | Constrained greedy matching (safety stock, expiry, distance, transit) | Transfer proposals |
| Procurement | Order-up-to inventory policy with lead time, review period and safety stock | Purchase quantities and order-by dates |
| Decision intelligence | Explanation generator over the model's own numbers | Why, who, and which action |

What it may not do:

- **It never moves stock.** Transfers are proposals for authorised personnel to approve ([plan-board.tsx](src/app/plan-board.tsx), [plan-tables.tsx](src/app/plan-tables.tsx)).
- **It never invents numbers.** Every figure in an explanation comes from the forecast, batches and transfers it just computed ([explain.ts](src/domain/explain.ts)), so the same inputs always give the same answer.
- **It never strips a donor.** Donors always keep their lead time + 14 days of their own demand ([redistribution.ts](src/domain/redistribution.ts)).
- **It never sends stock that would expire in transit or unused.** The quantity is capped at what the receiver can consume before expiry ([redistribution.ts](src/domain/redistribution.ts)).

## Features

**Landing page** (`/`): pill navigation, the promise, a live product preview rendered from the real engine, six capability cards, the four-step decision pipeline, and the challenge's example told with the engine's own numbers.

**Dashboard** (`/app/`):

- Sidebar with views and live counts (pending transfers, expiring batches, purchase orders) and facility shortcuts showing each site's at-risk count.
- Top bar: breadcrumb, medicine and facility search, plan export (JSON, no network request) and **Approve all transfers**.
- Three headline cards: stockouts predicted (with a dot-matrix of network demand), network demand (bar sparkline, change against four weeks ago) and expiring stock rescued (progress bar). Each shows its change against the baseline when a scenario is applied.
- **Board** with four columns: stockout risks, transfers (each with an Approve control), expiring stock and purchase orders.
- Detail views: stockout forecast matrix, transfer proposals, expiry watch and purchase orders, as tables.
- **Scenario** panel: demand surge (0.5×–2.5×), maximum transfer distance and delivery speed, with reset to baseline.

## Setup and run

Requires Node 20 or newer.

```bash
npm ci
npm run dev        # landing: http://localhost:5173  dashboard: http://localhost:5173/app/
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build of both pages into `dist/` |
| `npm test` | All tests |
| `npm run test:coverage` | Tests with coverage thresholds |
| `npm run lint` | ESLint (type-checked strict rules, zero warnings) |
| `npm run typecheck` | `tsc` in strict mode |
| `npm run format:check` | Prettier |
| `npm run verify` | All of the above, in CI order |

**Deploy:** any static host. [vercel.json](vercel.json) sets the security headers and caching on Vercel. For Google Cloud Run, `gcloud run deploy medrelay --source . --region asia-south1 --allow-unauthenticated` builds the [Dockerfile](Dockerfile), which serves `dist/` with unprivileged nginx on port 8080 and the same headers ([nginx.conf](nginx.conf), [security-headers.conf](security-headers.conf)).

## How it works

```
 src/data/sample.ts ──► src/domain/analyze.ts  (pure TypeScript, no React)
                          │ per medicine
     forecast.ts · expiry.ts · redistribution.ts · procurement.ts · explain.ts
                          │
                 rollup.ts (risk mix, facility totals, network demand)
                          │
       src/app/use-plan.ts (settings, approvals, search → one Plan object)
             │                                  │
   src/app/*  dashboard (/app/)        src/landing/*  landing page (/)
             └──── src/components/ui/* (shadcn/ui on Radix) ────┘
```

| Path | Responsibility |
| --- | --- |
| [src/domain/](src/domain) | The engine: types, dates, forecast, expiry, redistribution, procurement, explanations, rollups. Pure functions, no DOM, no React |
| [src/data/sample.ts](src/data/sample.ts) | Deterministic simulated network on the challenge's unit counts |
| [src/app/use-plan.ts](src/app/use-plan.ts) | Dashboard state and the pure `buildPlan`, shared with the landing preview and the tests |
| [src/app/dashboard.tsx](src/app/dashboard.tsx) | Dashboard layout: shell, headline cards, tabs, approval notice |
| [src/app/sidebar.tsx](src/app/sidebar.tsx), [topbar.tsx](src/app/topbar.tsx) | Navigation, search, export, approve all |
| [src/app/stat-cards.tsx](src/app/stat-cards.tsx) | Headline cards with sparklines and baseline deltas |
| [src/app/plan-board.tsx](src/app/plan-board.tsx), [board-card.tsx](src/app/board-card.tsx) | The four-column board and its card |
| [src/app/plan-tables.tsx](src/app/plan-tables.tsx) | Forecast, transfers, expiry and purchase-order tables |
| [src/app/scenario.tsx](src/app/scenario.tsx) | Scenario popover with the what-if sliders |
| [src/app/export-plan.ts](src/app/export-plan.ts) | Plan export as JSON |
| [src/landing/](src/landing) | Landing page sections |
| [src/components/](src/components) | Logo, risk tag, sparklines; `ui/` holds the shadcn/ui primitives |
| [src/lib/](src/lib) | `cn` class helper and display formatting |
| [tests/](tests) | Engine, rules, rollups, dashboard and landing (React Testing Library + axe), contrast |

## Technologies

| Languages | UI | Build | Testing | Quality | Deploy |
| --- | --- | --- | --- | --- | --- |
| TypeScript 5 (strict), TSX, CSS | React 19, shadcn/ui (Radix UI), Tailwind CSS 4, lucide icons, Inter (self-hosted) | Vite 6, two-page build | Vitest 3, React Testing Library, jsdom, axe-core, V8 coverage | ESLint 9 + typescript-eslint (strict, type-checked) + react-hooks, Prettier 3 | Static: Vercel or Docker + unprivileged nginx (Cloud Run) |

## Code quality

- **The engine has no UI code at all.** [src/domain](src/domain) is pure TypeScript; React only renders a `Plan` built by [`buildPlan`](src/app/use-plan.ts). The landing page's preview and the tests use the same builder.
- **TypeScript `strict`** plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals` and `noUnusedParameters` ([tsconfig.json](tsconfig.json)).
- **Zero** `any`, non-null `!`, unchecked `as` casts, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `TODO` or `FIXME` in `src/` and `tests/`.
- **typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`** (type-aware) and the React hooks rules, with `--max-warnings 0` ([eslint.config.js](eslint.config.js)). Prettier is pinned. Both run first in CI.
- **Enforced limits:** cyclomatic complexity ≤ 10, nesting depth ≤ 3, ≤ 60 lines per function and explicit return types on every function of ours. The shadcn/ui primitives in `src/components/ui` are kept as published (only return-type annotations are relaxed there), so they stay easy to update.
- **Small, single-purpose files.** Every board column, table and card is its own component. The largest file of ours is 247 lines ([plan-board.tsx](src/app/plan-board.tsx): four small column components).
- **Written once:** shared rules (`isAtRisk`, `byExpiry`, `onHand`, `sumQuantity`, `makeNames`) live in [inventory.ts](src/domain/inventory.ts); display formatting in [format.ts](src/lib/format.ts). Every exported function has a JSDoc comment, and decision constants sit next to a comment explaining the reason.
- **Fails loudly on bad data:** malformed dates throw a `RangeError` ([dates.ts](src/domain/dates.ts)). Expired batches never count as stock. A donor batch is never promised to two receivers.
- **Deterministic:** no `Math.random` and no `Date.now()` in the engine, so the same input always gives the same output.

## Security

- **No XSS surface.** React escapes every value it renders; the code never uses `dangerouslySetInnerHTML`, `innerHTML`, `eval` or inline scripts.
- **Strict Content-Security-Policy** (`default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'none'`), plus `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP and HSTS ([vercel.json](vercel.json), [security-headers.conf](security-headers.conf)). The Inter font is self-hosted, so nothing loads from a third party.
- **No secrets, accounts or patient data.** The app makes no network requests after loading; export builds the file locally.
- **Audited dependencies.** The runtime dependencies are React, Radix UI, lucide, class-variance-authority, clsx, tailwind-merge and the Inter font. `npm audit --omit=dev --audit-level=high` runs in CI and reports 0 vulnerabilities.
- **Least-privilege CI** (`permissions: contents: read`). The container runs as a non-root user (`nginx-unprivileged`) with `server_tokens off`.
- **Human in the loop:** no transfer happens without explicit approval.

See [SECURITY.md](SECURITY.md) for the threat model and known limitations.

## Accessibility

- **axe-core WCAG 2.2 AA + best-practice scans** of the landing page and of the dashboard's board and all four table views, with zero violations ([dashboard.test.tsx](tests/dashboard.test.tsx), [landing.test.tsx](tests/landing.test.tsx)).
- **Colour contrast checked numerically** for every text/background pair in the design tokens (≥ 4.5:1; the soft grey is used only for large headline text and checked at ≥ 3:1), and the focus ring at ≥ 3:1 ([contrast.test.ts](tests/contrast.test.ts)).
- Radix UI primitives give the tabs, popover and sliders full keyboard support and ARIA roles. Sliders announce formatted values (`aria-valuetext`, e.g. "1.8×").
- After an approval, focus moves to the confirmation (`role="status"`), because the button that was pressed is gone.
- `lang="en"`, a skip link, landmarks with labels, table captions and `scope="col"` headers. The landing page's product preview is `inert` and `aria-hidden`, with a text description beside it.
- No font size under 12 px and no pixel font sizes (tested). Every control is at least 24 × 24 px. `prefers-reduced-motion` turns off transitions and smooth scrolling. Responsive down to phone width.

## Efficiency

- **Build output** (`npm run build`): page entries of 5.2 KB (landing) and 6.0 KB (dashboard) gzipped, shared app code 21.2 KB, React 69.4 KB and Radix UI 33.6 KB gzipped. CSS is 7.6 KB gzipped. CI fails if all JavaScript together passes 160 KB gzipped (it is 134 KB).
- **Framework code is split into its own chunks** (`react`, `radix`), so an app update doesn't invalidate the cached framework. Content-hashed assets are cached `public, max-age=31536000, immutable`; HTML revalidates on every load.
- **The plan is recomputed only when a scenario setting changes** (`useMemo` in [use-plan.ts](src/app/use-plan.ts)); approvals and search reuse it.
- Small, bounded algorithms: the forecast is O(history), FEFO is O(batches · log batches), and matching is O(facilities² + batches) per medicine.
- The font loads per Unicode range, so browsers fetch only the Latin subset they need.

## Testing

**76 automated tests run on every push** (`npm test`):

| Suite | Tests | What it proves |
| --- | --- | --- |
| [engine.test.ts](tests/engine.test.ts) | 12 | The challenge's example end to end with exact figures (4.1 days, 31 at risk, 21 sent); donor safety stock kept; transfers usable before expiry; distance limit; surge; explanations |
| [units.test.ts](tests/units.test.ts) | 12 | Every pure rule: smoothing, trend, cover, risk bands, FEFO actions, surplus, shortfall, transit, order-up-to |
| [rules.test.ts](tests/rules.test.ts) | 10 | Strict dates; expired stock excluded; no batch promised twice; id-safe names; every explanation branch |
| [rollup.test.ts](tests/rollup.test.ts) | 7 | Risk mix covers every pair; transfers balance in and out; facility totals; date, route and unit formatting |
| [dashboard.test.tsx](tests/dashboard.test.tsx) | 12 | Board and headline numbers; approve one (announced, focus moved) and approve all; search; sidebar, tabs and column links; scenario slider and reset; export without network; axe on every view |
| [landing.test.tsx](tests/landing.test.tsx) | 7 | Promise and calls to action; six capabilities; the example with the engine's numbers; inert preview; axe |
| [contrast.test.ts](tests/contrast.test.ts) | 16 | Every text/background token pair, soft grey for large text, focus ring, type scale |

**Coverage** (`npm run test:coverage`, vendored shadcn primitives and entry files excluded): 99.5% of statements and lines, 97.6% of functions, 92.3% of branches. CI fails below 95 / 95 / 85.

CI ([ci.yml](.github/workflows/ci.yml)) runs format, lint, types, tests with coverage, the production build, the dependency audit and the bundle budget.

## Assumptions

- Facilities can share stock data. MedRelay would connect to their inventory systems, and the demo uses a deterministic simulated network.
- Daily consumption is a fair proxy for demand. Unmet demand during a past stockout is not modelled.
- Distances between facilities are known, and delivery speed is a single km/day figure the user can change.
- Supplier lead times are known per medicine. Essential medicines get a larger safety stock.
- Dispensing follows first-expiry-first-out, as pharmacy practice requires.
- A pharmacist or store officer approves every transfer and order. MedRelay recommends, and people decide.
- Cold-chain and regulatory transfer rules are outside the demo's scope.

## License

[MIT](LICENSE).
