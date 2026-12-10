# Security

MedRelay is a static, client-side decision-support app (a landing page and a dashboard). It holds no accounts, secrets or patient data, and it makes no network requests after the page loads.

## Threat model

| Threat | Control | Where |
| --- | --- | --- |
| Cross-site scripting through data values | React escapes every rendered value. The code never uses `dangerouslySetInnerHTML`, `innerHTML`, `eval` or inline handlers in HTML. | [src/app](src/app), [src/landing](src/landing) |
| Injected or third-party scripts and styles | CSP `default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'`. The Inter font is self-hosted; nothing loads from a third party. | [vercel.json](vercel.json), [security-headers.conf](security-headers.conf) |
| Clickjacking | `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'` | [vercel.json](vercel.json), [security-headers.conf](security-headers.conf) |
| MIME sniffing | `X-Content-Type-Options: nosniff` | [vercel.json](vercel.json), [security-headers.conf](security-headers.conf) |
| Downgrade / man-in-the-middle | `Strict-Transport-Security` (HSTS) | [vercel.json](vercel.json), [security-headers.conf](security-headers.conf) |
| Referrer and device-API leakage | `Referrer-Policy: strict-origin-when-cross-origin` and `Permissions-Policy` turning off camera, microphone and geolocation | [vercel.json](vercel.json), [security-headers.conf](security-headers.conf) |
| Vulnerable runtime dependencies | A small, well-known runtime set (React, Radix UI, lucide, class-variance-authority, clsx, tailwind-merge, Inter font). `npm audit --omit=dev --audit-level=high` runs in CI and reports 0 vulnerabilities. | [package.json](package.json), [ci.yml](.github/workflows/ci.yml) |
| Data leaving the browser | Plan export builds the JSON file locally through a temporary object URL; no request is made. | [src/app/export-plan.ts](src/app/export-plan.ts) |
| Over-privileged CI | Workflow token limited to `contents: read` | [ci.yml](.github/workflows/ci.yml) |
| Container compromise and fingerprinting | Unprivileged nginx (non-root) and `server_tokens off` | [Dockerfile](Dockerfile), [nginx.conf](nginx.conf) |
| Automated action on bad advice | Transfers are proposals only. Each one needs explicit human approval. | [src/app/plan-board.tsx](src/app/plan-board.tsx), [src/app/plan-tables.tsx](src/app/plan-tables.tsx) |

## Known limitations

- Approvals live only in the browser session. A production deployment needs authenticated users, role checks and an audit log on a server.
- Data is simulated. Real inventory feeds need authenticated, validated ingestion before reaching the engine.
- Development-only tooling (Vitest) carries moderate advisories. These never reach the shipped bundle.

## Reporting

Please open a private security advisory on this repository.
