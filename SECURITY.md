# Security

MedRelay is a static, client-side decision-support dashboard. It holds no accounts, secrets or patient data, and it makes no network requests after the page loads.

## Threat model

| Threat                                   | Control                                                                                                                | Where                                                         |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Cross-site scripting through data values | Every value is rendered with `textContent`. The code never uses `innerHTML`, `eval` or inline handlers.                | [src/ui/dom.ts](src/ui/dom.ts)                                |
| Injected or third-party scripts          | CSP `default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'`, and no third-party scripts            | [vercel.json](vercel.json), [nginx.conf](nginx.conf)          |
| Clickjacking                             | `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`                                                               | [vercel.json](vercel.json), [nginx.conf](nginx.conf)          |
| MIME sniffing                            | `X-Content-Type-Options: nosniff`                                                                                      | [vercel.json](vercel.json), [nginx.conf](nginx.conf)          |
| Downgrade / man-in-the-middle            | `Strict-Transport-Security` (HSTS)                                                                                     | [vercel.json](vercel.json), [nginx.conf](nginx.conf)          |
| Referrer and device-API leakage          | `Referrer-Policy: strict-origin-when-cross-origin` and `Permissions-Policy` turning off camera, microphone and geolocation | [vercel.json](vercel.json)                                 |
| Vulnerable runtime dependencies          | No runtime dependencies. `npm audit --omit=dev --audit-level=high` runs in CI.                                         | [package.json](package.json), [ci.yml](.github/workflows/ci.yml) |
| Over-privileged CI                       | Workflow token limited to `contents: read`                                                                             | [ci.yml](.github/workflows/ci.yml)                            |
| Server fingerprinting                    | `server_tokens off` in nginx                                                                                           | [nginx.conf](nginx.conf)                                      |
| Automated action on bad advice           | Transfers are proposals only. Each one needs explicit human approval.                                                  | [src/ui/render.ts](src/ui/render.ts)                          |

## Known limitations

- Approvals live only in the browser session. A production deployment needs authenticated users, role checks and an audit log on a server.
- Data is simulated. Real inventory feeds need authenticated, validated ingestion before reaching the engine.
- Development-only tooling (Vitest) carries moderate advisories. These never reach the shipped bundle, which has no dependencies.

## Reporting

Please open a private security advisory on this repository.
