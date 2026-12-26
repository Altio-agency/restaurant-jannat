# Testing

## Commands

| Command | What it runs | When |
|---|---|---|
| `npm run check` | TypeScript, ESLint, Prettier, menu data check, unit tests, API tests | Before every commit |
| `npm run test:api` | Admin API tests (vitest + supertest, `server/test/`, throwaway SQLite database) | While coding the API |
| `npm run test` | Unit tests only (vitest, `tests/unit/`) | While coding |
| `npm run test:e2e` | Production build, then browser tests (Playwright + axe, `tests/e2e/`) on desktop (1440 px) and phone (Pixel 7). Starts the API with its own throwaway database (`tests/e2e/api-server.ts`) | Before a release |
| `npm run audit:prod` | `npm audit` on runtime dependencies (high and critical) | Before a release |
| `npm run check:release` | Fails while placeholder content remains (social links, address, legal [placeholders], site URL) | Before a release |
| `npm run check:all` | `check` + `test:e2e` + `audit:prod` | Before a release |

The browser tests use the Google Chrome installed on the machine. On a machine
without Chrome, run `npx playwright install chromium` and remove `channel: "chrome"`
from `playwright.config.ts`.

## What is covered

- **Unit (35 tests):** menu validation (bad prices, outside or script image URLs,
  unknown tones, broken JSON), the committed seed menu (268 dishes), search,
  price helpers, WhatsApp booking and order messages, image width selection.
- **End to end:** home page (one H1, skip link, navigation, category links),
  click-to-load map, booking form opens WhatsApp with the right text and refuses
  an empty name, menu tabs (mouse and arrow keys, address changes), search,
  dish sheet and its order link, dish photos load, 404 status.
- **Accessibility:** axe (WCAG 2.1 A/AA) on 7 pages, desktop and phone; no
  serious or critical issue allowed.
- **Responsive:** no sideways scroll at 320, 375 and 430 px; form text 16 px or more.
- **SEO:** title ≤ 60 characters, description ≤ 155, canonical, one H1,
  structured data, robots, sitemap, share image.
- **Security headers:** CSP, HSTS, nosniff, referrer policy, no `X-Powered-By`.
- **Admin API (48 tests):** same answer for unknown email and wrong password,
  lockout after 5 failures, two-step code required and never accepted twice,
  first-login setup scope, logout and password change end sessions, access
  sweep of every admin route (401 without session, 403 for staff on owner
  routes), CSRF token and Origin required, text bodies refused, 100 KB body
  cap with no stack trace, sign-in burst gives 429 never 5xx, forged
  `X-Forwarded-For` does not dodge the limit, internal token, menu rules
  (centimes, hidden categories, sold out, bad prices and image URLs refused),
  uploads (real image re-encoded to WebP widths, fake image refused, too
  small refused), accounts and settings.
- **Admin end to end (desktop):** admin closed without a session, generic
  login error, owner two-step login and dashboard (axe), price change and
  sold-out shown on the public menu at once, settings shown in the footer,
  activity log, staff forced to finish setup, sign-in rate limit through the
  website.

## Last run — 2026-12-04

| Suite | Result |
|---|---|
| `npm run check` | Pass |
| Unit tests | 35 / 35 pass |
| API tests | 48 / 48 pass |
| End to end (desktop + phone, public + admin) | 66 pass, 8 skipped (admin tests run on desktop only, by design) |
| `npm run audit:prod` | **Fails**: `cross-spawn` (critical) and `effect` (high) inside the Prisma CLI tooling; not used when the site or API serve requests. Fix needs a decision (see report). |

## Not verified

- Lighthouse scores (performance, LCP, CLS, JS size): not run.
- Line coverage (target 80 % on critical paths): needs `@vitest/coverage-v8`, not installed.
- Real devices (iOS Safari, Android, Firefox) and right-to-left layout (Arabic is phase G).
- Keyboard-only walkthrough by a person; screen reader check.
- Rate limits per visitor behind the real nginx (needs the production server); locally all visitors share one limit.
- Upload limits on very large files (40 MB, 80 megapixels): enforced in code, not load-tested.
