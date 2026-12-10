# MedRelay

[![CI](https://github.com/ShaanGS/medrelay/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ShaanGS/medrelay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**[Open the live dashboard](https://medrelay-inky.vercel.app)**

MedRelay is a medicine supply intelligence platform for a network of healthcare facilities. It predicts which essential medicines will run out where and when, finds stock that will expire unused at another facility, and proposes a transfer between them before a patient is turned away. Anything a transfer can't cover becomes a purchase order. Every recommendation comes with a plain-language reason, and nothing moves until an authorised pharmacist approves it.

**Chosen challenge: The Last-Mile Healthcare Crisis: Preventing Essential Medicine Stockouts Before They Happen.**

> **The public link** runs the complete platform on the simulated three-facility network from the challenge's own example. It needs no sign-up, no keys and no backend. **Locally:** `npm ci && npm run dev`.

## The problem

A patient needs an essential medicine and the pharmacy has none. Eighteen kilometres away, another facility holds a batch of the same medicine that will expire on its shelf before anyone uses it. Neither facility can see the other's stock, so the medicine exists but goes unused. The shortage comes from poor visibility, prediction and allocation, not from a lack of supply.

## The solution

1. **See the risk early.** Each medicine at each facility gets a forecast: days of stock left, the predicted stockout date and a risk level measured against the supplier's lead time.
2. **Catch waste.** Batches are walked first-expiry-first-out (FEFO) to count the units that will still be on the shelf on their expiry date.
3. **Match surplus to shortage.** Donors keep their own safety stock. The facility with the least cover is served first, from the donor that would otherwise waste the most, then the nearest, and only in amounts the receiver can use before the expiry date, after transit time.
4. **Order the rest.** Purchase orders cover what transfers can't, sized by an order-up-to policy, each with an "order by" date.
5. **Explain and approve.** Every critical or high risk is explained: why it may run out, who is affected, and which action lowers the risk. A pharmacist approves each transfer.
6. **Ask "what if".** Sliders for a demand surge, the transport distance limit and delivery speed re-run the whole analysis instantly.

## Problem statement alignment

The challenge: _"Build an AI-powered medicine supply intelligence platform that predicts medicine shortages, identifies potential surplus inventory and intelligently recommends stock redistribution between healthcare facilities."_

| The problem statement asks for                                                                             | What MedRelay does                                                                                                                                                | Where it lives                                                                                |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| "predicts medicine shortages"                                                                              | Exponential smoothing plus a least-squares trend, simulated day by day into days of cover and a stockout date                                                     | [forecast.ts](src/domain/forecast.ts)                                                         |
| "identifies potential surplus inventory"                                                                   | Surplus = stock above the donor's own lead time + 14 days of demand                                                                                               | [redistribution.ts](src/domain/redistribution.ts) `surplusUnits`                              |
| "intelligently recommends stock redistribution between healthcare facilities"                              | Greedy matching: most urgent receiver first, the donor that would waste the most first, then the nearest                                                          | [redistribution.ts](src/domain/redistribution.ts) `proposeTransfers`                          |
| "digital inventory records, historical consumption data, medicine expiry information and simulated supply-chain data" | Batches with expiry dates, 28 days of daily consumption, inter-facility distances and supplier lead times                                                | [sample.ts](src/data/sample.ts), [types.ts](src/domain/types.ts)                              |
| "prevent medicine shortages before they happen rather than reacting after stock runs out"                  | Risk is judged against the supplier lead time, so a medicine is flagged while an order or transfer can still arrive                                              | [forecast.ts](src/domain/forecast.ts) `classifyRisk`                                          |
| **1. Predictive Stockout Intelligence**: "predict which medicines are likely to run out and when"          | Days of cover, a stockout date and a risk badge for every medicine × facility                                                                                    | [forecast.ts](src/domain/forecast.ts), forecast table in [tables.ts](src/ui/tables.ts)         |
| **2. Medicine Expiry Intelligence**: "recommend inventory actions to minimise avoidable wastage"           | FEFO walk per batch: `redistribute`, `use-first` or `expired`, plus units at risk                                                                      | [expiry.ts](src/domain/expiry.ts)                                                             |
| **3. Smart Resource Redistribution**: "considering expiry dates and transportation constraints"            | Each transfer must be usable before expiry after transit; a maximum distance and a delivery speed are enforced                                                    | [redistribution.ts](src/domain/redistribution.ts)                                             |
| **4. Intelligent Procurement Planning**: "consumption trends, available stock, expected demand and replenishment lead times" | Order-up-to = demand × (lead time + 30-day review + safety days), after incoming and outgoing transfers; "order by" = last day an order still lands | [procurement.ts](src/domain/procurement.ts)                                                   |
| **5. AI Decision Intelligence**: "why a shortage may occur, which facilities are affected and which supply-chain action could reduce the risk" | A generated explanation per risk, with the recommended action, sorted by severity                                                  | [explain.ts](src/domain/explain.ts)                                                           |
| "generates a transfer proposal for authorised personnel"                                                   | Every transfer has an Approve button; nothing is dispatched automatically                                                                                         | [tables.ts](src/ui/tables.ts), [main.ts](src/main.ts)                                         |
| "demonstrate the intelligence and decision-making workflow using simulated data"                           | Deterministic simulated network built on the challenge's exact unit counts                                                                                        | [sample.ts](src/data/sample.ts)                                                               |

### The challenge's own example, reproduced

The simulated network uses the challenge's table exactly (Medicine X: 5 / 100 / 20 units, Y: 80 / 10 / 15, Z: 20 / 15 / 120). MedRelay finds:

- **Facility A runs out of Medicine X in 4.1 days** (critical: shorter than the 7-day supplier lead time).
- **Facility B has sufficient Medicine X** (81 days of cover).
- **31 units of Facility B's batch X-B-01 will expire before being used.**
- **Proposal:** transfer 21 units of batch X-B-01 from B to A (18 km, 1 day), giving A 18 more days of cover and rescuing 21 units that would otherwise expire.

Each of these is asserted by a test in [engine.test.ts](tests/engine.test.ts).

## Challenge expectations

| The instructions expect                         | How MedRelay meets it                                                                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A smart, dynamic assistant                      | Re-plans the whole network instantly when demand, distance limit or delivery speed changes, and explains each recommendation ([main.ts](src/main.ts), [explain.ts](src/domain/explain.ts)) |
| Logical decision making based on user context   | Every decision uses that facility's own consumption, batches, expiry dates, distances and lead times (see [Approach and logic](#approach-and-logic))     |
| Practical and real-world usability              | Human approval for every transfer, order-by dates, FEFO dispensing, and safety stock kept at donors, all on a page that works on a phone               |
| Clean and maintainable code                     | Pure domain functions, strict type-checked lint with enforced complexity limits, and 62 tests with 99% coverage (see [Code quality](#code-quality))   |

## Approach and logic

MedRelay decides from each facility's own context: its consumption history, its batches and their expiry dates, its distance to other facilities and the medicine's supplier lead time. It does not follow a script. The pipeline runs per medicine: forecast → expiry risk → redistribution → procurement → explanation ([analyze.ts](src/domain/analyze.ts)).

| When…                                                         | MedRelay decides to…                                                                   | Decided in                                                         |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Days of cover ≤ the supplier lead time                          | Mark it **critical**: a purchase order alone arrives too late                          | [forecast.ts](src/domain/forecast.ts) `classifyRisk`               |
| Days of cover ≤ lead time + 7 (`HIGH_RISK_MARGIN_DAYS`)        | Mark it **high** and look for a transfer                                                | [forecast.ts](src/domain/forecast.ts) `classifyRisk`               |
| Consumption is trending up                                     | Shorten the predicted cover, simulating rising use day by day                          | [forecast.ts](src/domain/forecast.ts) `daysUntilEmpty`             |
| A batch won't be used up before it expires (FEFO)              | Flag `redistribute` with the exact units at risk                                       | [expiry.ts](src/domain/expiry.ts) `expiryRisks`                    |
| A batch expires within 30 days but will be used                | Flag `use-first`                                                                        | [expiry.ts](src/domain/expiry.ts) `pickAction`                     |
| Several donors could help                                      | Prefer the donor that would waste the most, then the nearest                            | [redistribution.ts](src/domain/redistribution.ts)                  |
| A donor would drop below lead time + 14 days of its own demand | Send nothing more from it                                                              | [redistribution.ts](src/domain/redistribution.ts) `surplusUnits`   |
| The receiver can't use a batch before it expires (after transit) | Cap the quantity at what it can use, or skip the batch                                 | [redistribution.ts](src/domain/redistribution.ts)                  |
| A donor is beyond the distance limit                           | Exclude it                                                                              | [redistribution.ts](src/domain/redistribution.ts)                  |
| Stock after transfers is still below the reorder point         | Recommend a purchase with an order-by date; essential medicines get 10 safety days, others 5 | [procurement.ts](src/domain/procurement.ts)                   |
| No facility has surplus (Medicine W in the demo)               | Fall back to purchase orders and say so                                                | [analyze.ts](src/domain/analyze.ts), [explain.ts](src/domain/explain.ts) |
| A demand surge is simulated                                    | Re-run everything with scaled demand                                                    | [main.ts](src/main.ts)                                             |

Every rule is a pure function with unit tests ([units.test.ts](tests/units.test.ts), [rules.test.ts](tests/rules.test.ts)). Whole-network decisions are tested end to end ([engine.test.ts](tests/engine.test.ts)).

## Where the AI is, and what it is not allowed to do

| Layer               | Intelligence                                                                  | Responsibility                                          |
| ------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------- |
| Demand forecasting  | Exponential smoothing (α = 0.3) + least-squares trend over 28 days            | Predict daily demand and its direction                  |
| Stockout prediction | Day-by-day simulation of stock against the trended forecast                   | Days of cover, stockout date, risk level                |
| Expiry intelligence | FEFO consumption model per batch                                              | Units that will expire unused                           |
| Redistribution      | Constrained greedy matching (safety stock, expiry, distance, transit)         | Transfer proposals                                      |
| Procurement         | Order-up-to inventory policy with lead time, review period and safety stock   | Purchase quantities and order-by dates                  |
| Decision intelligence | Explanation generator over the model's own numbers                          | Why, who, and which action                              |

What it may not do:

- **It never moves stock.** Transfers are proposals for authorised personnel to approve ([tables.ts](src/ui/tables.ts)).
- **It never invents numbers.** Every figure in an explanation comes from the forecast, batches and transfers it just computed ([explain.ts](src/domain/explain.ts)), so the same inputs always give the same answer.
- **It never strips a donor.** Donors always keep their lead time + 14 days of their own demand ([redistribution.ts](src/domain/redistribution.ts)).
- **It never sends stock that would expire in transit or unused.** The quantity is capped at what the receiver can consume before expiry ([redistribution.ts](src/domain/redistribution.ts)).

## Features

- Product-style dashboard: sidebar navigation with a live count of pending transfers, and a top bar showing the data date.
- Network at a glance: stockouts predicted, transfers proposed, share of expiring stock rescued, purchase orders. Each is compared with the baseline whenever a scenario slider moves.
- Action queue: why each risk exists, who it affects and what to do, most urgent first.
- Stock health: every medicine at every facility split by risk level.
- Facility tiles: risk count, units in and out by transfer, and expiring units per site.
- Stockout forecast matrix (medicine × facility).
- Transfer proposals with batch, expiry, distance, transit days, cover gained, waste avoided and an Approve button.
- Expiry risk table per batch.
- Purchase recommendations with order-by dates.
- What-if sliders: demand surge (0.5×–2.5×), maximum transfer distance, delivery speed.

## Setup and run

Requires Node 20 or newer.

```bash
npm ci
npm run dev        # http://localhost:5173
```

| Command                 | What it does                                          |
| ----------------------- | ----------------------------------------------------- |
| `npm run dev`           | Development server                                    |
| `npm run build`         | Production build into `dist/`                         |
| `npm test`              | All tests                                             |
| `npm run test:coverage` | Tests with coverage thresholds                        |
| `npm run lint`          | ESLint (strict TypeScript rules, zero warnings)       |
| `npm run typecheck`     | `tsc` in strict mode                                  |
| `npm run format:check`  | Prettier                                              |
| `npm run verify`        | All of the above, in CI order                         |

**Deploy to Google Cloud Run (optional; the live link runs on Vercel):** `gcloud run deploy medrelay --source . --region asia-south1 --allow-unauthenticated`. The [Dockerfile](Dockerfile) builds the bundle and serves it with nginx on port 8080, sending the same security headers as [vercel.json](vercel.json) (see [nginx.conf](nginx.conf)).

## How it works

```
 sample.ts (simulated records)          main.ts (what-if settings, approvals)
            │                                       │
            └──────────────► analyze.ts ◄───────────┘
                                │  per medicine
      ┌───────────────┬─────────┼───────────────┬────────────────┐
  forecast.ts     expiry.ts   redistribution.ts  procurement.ts  explain.ts
  (cover, risk)   (FEFO waste) (transfers)       (orders)        (why + action)
                                │
        rollup.ts (risk mix, per-facility totals) → ui/render.ts + ui/tables.ts → ui/dom.ts (textContent only)
```

| Path                                                 | Responsibility                                               |
| ---------------------------------------------------- | ------------------------------------------------------------ |
| [src/domain/types.ts](src/domain/types.ts)           | Read-only domain types                                       |
| [src/domain/dates.ts](src/domain/dates.ts)           | UTC calendar-date arithmetic, strict ISO parsing             |
| [src/domain/inventory.ts](src/domain/inventory.ts)   | Shared rules: usable stock, FEFO order, risk check, names    |
| [src/domain/forecast.ts](src/domain/forecast.ts)     | Demand forecast, days of cover, risk                         |
| [src/domain/expiry.ts](src/domain/expiry.ts)         | FEFO expiry risk                                             |
| [src/domain/redistribution.ts](src/domain/redistribution.ts) | Surplus, shortfall and transfer matching             |
| [src/domain/procurement.ts](src/domain/procurement.ts) | Purchase recommendations                                   |
| [src/domain/explain.ts](src/domain/explain.ts)       | Plain-language explanations                                  |
| [src/domain/analyze.ts](src/domain/analyze.ts)       | Pipeline orchestration                                       |
| [src/data/sample.ts](src/data/sample.ts)             | Deterministic simulated network                              |
| [src/domain/rollup.ts](src/domain/rollup.ts)         | Risk mix and per-facility totals for the overview            |
| [src/ui/dom.ts](src/ui/dom.ts)                       | Safe DOM helpers (textContent only, runtime-checked lookups) |
| [src/ui/parts.ts](src/ui/parts.ts)                   | Shared pieces: status labels, dates, two-line cells          |
| [src/ui/render.ts](src/ui/render.ts)                 | Overview: headline stats, action queue, stock health, facilities |
| [src/ui/tables.ts](src/ui/tables.ts)                 | Data tables: forecast, transfers, expiry, purchase orders    |
| [src/main.ts](src/main.ts)                           | Wiring: controls, approvals, re-render                       |
| [tests/](tests)                                      | Unit, engine, UI + axe, contrast                             |

## Technologies

| Languages             | Build             | Testing                                  | Quality                               | Deploy                                     |
| --------------------- | ----------------- | ---------------------------------------- | ------------------------------------- | ------------------------------------------ |
| TypeScript 5 (strict), HTML, CSS | Vite 6 | Vitest 3, jsdom, axe-core, V8 coverage | ESLint 9 + typescript-eslint (strict), Prettier 3 | Vercel (live link); Docker + nginx image ready for Google Cloud Run |

No runtime dependencies: the shipped bundle is only this repo's code.

## Code quality

- **TypeScript `strict`** plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals` and `noUnusedParameters` ([tsconfig.json](tsconfig.json)).
- **Zero** `any`, non-null `!`, unchecked `as` casts, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `TODO` or `FIXME` in `src/` and `tests/` (check with `grep -rnE ": any|as any|@ts-ignore|eslint-disable|TODO" src tests`).
- **typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`** (type-aware) with `--max-warnings 0`, and Prettier at pinned versions. Both run first in CI ([eslint.config.js](eslint.config.js)).
- **Enforced limits, not just intentions:** cyclomatic complexity ≤ 10, nesting depth ≤ 3, ≤ 60 lines per function, explicit return types on every function, no non-null assertions (`!`) and no unchecked type casts. DOM lookups are checked at runtime with `instanceof` ([dom.ts](src/ui/dom.ts)), and tests use a `must()` helper instead of `!` ([helpers.ts](tests/helpers.ts)).
- **One-way layers:** `domain/` is pure functions with no DOM access. `ui/` only renders. `main.ts` wires them together.
- **Small files and functions:** the largest source file is 184 lines ([redistribution.ts](src/domain/redistribution.ts)), and most of that is JSDoc and types. The matcher is split into named steps (`openLedger`, `candidatesFor`, `takeFromBatch`, `serveReceiver`), each well under the 60-line limit, and rendering into one function per panel.
- **Written once:** shared rules (`isAtRisk`, `byExpiry`, `onHand`, `sumQuantity`, `makeNames`) live in [inventory.ts](src/domain/inventory.ts) and are reused everywhere. Every exported function has a JSDoc comment.
- **Fails loudly on bad data:** malformed dates throw a `RangeError` ([dates.ts](src/domain/dates.ts)). Expired batches never count as stock. A donor batch is never promised to two receivers.
- **Read-only types** for every domain object. Decision constants (`SMOOTHING_ALPHA`, `HIGH_RISK_MARGIN_DAYS`, `WATCH_MARGIN_DAYS`, `BUFFER_DAYS`, `REVIEW_PERIOD_DAYS`, `WATCH_WINDOW_DAYS`, `ESSENTIAL_SAFETY_DAYS`, `TREND_NOISE`) sit next to a comment explaining the reason.
- **Deterministic:** no `Math.random` and no `Date.now()` in the engine, so the same input always gives the same output.

## Security

- **No XSS surface.** All rendering goes through `textContent` ([dom.ts](src/ui/dom.ts)). The code never uses `innerHTML`, `eval` or inline scripts. The only dynamic styling is bar widths set through the CSSOM, which the CSP allows.
- **Strict Content-Security-Policy** (`default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'none'`), plus `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP and HSTS on both hosts ([vercel.json](vercel.json), [nginx.conf](nginx.conf)).
- **No secrets, accounts or patient data.** The app makes no network calls after loading.
- **Zero runtime dependencies.** `npm audit --omit=dev --audit-level=high` runs in CI.
- **Least-privilege CI** (`permissions: contents: read`). The container runs as a non-root user (`nginx-unprivileged`) with `server_tokens off`, and one shared [security-headers.conf](security-headers.conf) is included in every nginx location.
- **Human in the loop:** no transfer happens without explicit approval.

See [SECURITY.md](SECURITY.md) for the threat model and known limitations.

## Accessibility

- **axe-core WCAG 2.2 AA + best-practice scan** of the fully rendered dashboard in CI, with zero violations ([ui.test.ts](tests/ui.test.ts)).
- **Colour contrast checked numerically** (≥ 4.5:1) for every text/background pair ([contrast.test.ts](tests/contrast.test.ts)), because jsdom can't measure contrast.
- Font sizes in `rem` with nothing under 12px (also tested). `lang="en"`, a skip link, landmark sections with headings, table captions and `scope="col"` headers.
- A one-line `role="status"` summary announces changes without re-reading the whole feed on every slider move, and approvals are announced in their own status region. Labelled sliders with `<output>`. Descriptive `aria-label` on each Approve button.
- Focus returns to the confirmation after an approval, and sliders announce formatted values (`aria-valuetext`).
- 44px minimum touch targets, a high-contrast focus ring (≥ 3:1, tested), `prefers-reduced-motion` respected, and a responsive layout down to phone width.

## Efficiency

- **Build output** (`npm run build`): JS 18.5 KB (6.9 KB gzip), CSS 8.9 KB (2.5 KB gzip). CI fails if JS grows past 20 KB.
- **Content-hashed assets** cached `public, max-age=31536000, immutable`. HTML revalidates on every load.
- **No framework, no runtime dependencies, no network calls** after load. The full analysis of 12 medicine-facility pairs re-runs synchronously on each slider move.
- Small, bounded algorithms: the forecast is O(history), FEFO is O(batches · log batches), and matching is O(facilities² + batches) per medicine, with waste per facility worked out once before ranking.

## Testing

**62 automated tests run on every push** (`npm test`):

| Suite                                          | Tests | What it proves                                                                                              |
| ---------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------- |
| [engine.test.ts](tests/engine.test.ts)         | 12    | The challenge's example end to end with exact figures (4.1 days, 31 at risk, 21 sent); donor safety stock kept; transfers usable before expiry; distance limit; surge; explanations |
| [units.test.ts](tests/units.test.ts)           | 12    | Every pure rule: smoothing, trend, cover, risk bands, FEFO actions, surplus, shortfall, transit, order-up-to |
| [ui.test.ts](tests/ui.test.ts)                 | 5     | Dashboard renders all panels and facility tiles; pending-transfer count; baseline comparison after a scenario change; approval works and is announced; sliders re-run the analysis; axe WCAG 2.2 AA |
| [contrast.test.ts](tests/contrast.test.ts)     | 17    | Text contrast ≥ 4.5:1 for every colour pair; focus ring ≥ 3:1; no font under 12px                                                  |
| [rollup.test.ts](tests/rollup.test.ts)         | 6     | Risk mix covers every pair; transfers balance in and out; facility totals; date and name formatting       |
| [rules.test.ts](tests/rules.test.ts)           | 10    | Strict dates; expired stock excluded; no batch promised twice; id-safe names; every explanation branch      |

**Coverage** (`npm run test:coverage`): 99.3% of statements and lines, 100% of functions, 92% of branches. CI fails below 99 / 100 / 90.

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
