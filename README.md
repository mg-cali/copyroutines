# CopyRoutines

CopyRoutines is a Next.js site of plain-language routines you copy into your own AI assistant. A published routine can be read, customized, and copied with no account. Browse by goal or topic, open a routine, adjust the bracketed details, and copy either a setup request or the full task text.

An account is optional. Email magic links save routines and setup status in My Library. The site no longer sells packs or takes payment. Historical purchase rows stay in the database for export, refunds, and accounting. Newsletter signup is parked and returns HTTP 410 without storing an address.

This repository is a showcase copy of the application. It is not a deployment.

## Tech stack

- Next.js 16.5 (App Router) and React 19, TypeScript
- Content in JSON and Markdown, read from `content/`
- Prisma 6 and PostgreSQL for accounts, sessions, library state, and historical purchases
- Resend's HTTP API for login, account, and problem-report email
- Hosted on Vercel when deployed; the database provider named in the privacy page is Neon
- Tests use Node's built-in test runner (`tsx --test`)
- Runtime pin: Node 24.14.0 and npm 11.9.0 (`.node-version`, `package.json` `engines`, `.npmrc` `engine-strict`)

There is no model SDK in the app. The site does not call an AI API. The routines are text the visitor pastes into their own assistant.

## Architecture

```text
content/routines/*.json   routine copy, prompts, setup, limitations
content/packs.json        catalog groups; hidden packs stay unpublished
content/areas.json        area labels
content/guides/*.md       guides; draft: true stays off the site
        │
        ▼
lib/content.ts, lib/guides.ts, lib/discovery.ts
        │
        ▼
app/                    App Router pages and route handlers
  /                     homepage search, starters, daily picks, guides
  /routines, /collections, /guides
  /library, /account    signed-in saved routines and account actions
  /api/auth/*           magic-link request and verify, logout, current user
  /api/library/*        save / setup state
  /api/routine-feedback problem reports
  /api/subscribe        parked; always 410
```

Published visibility is a file concern. `getRoutines()` drops routines whose pack is marked `hidden` unless `SHOW_HIDDEN_PACKS=1`. As of this tree, `content/routines` has 100 JSON files, `google-calendar-pack` is the hidden pack, and the default catalog is the other 90. `content/guides` has 10 Markdown files. A guide marked `draft: true` is left out of the site in every environment.

Magic links are created in `lib/auth.ts`. The raw token is emailed when `RESEND_API_KEY` is set. Without that key, local development shows the link on `/login/sent` only when it points at this app's `/api/auth/verify` path. The server log does not include the link. The database stores a SHA-256 hash. The session cookie is `cr_session`, httpOnly, for up to 30 days. Login tokens expire in 15 minutes. Rate limits use the client IP from `x-vercel-forwarded-for` on Vercel. Elsewhere, `X-Forwarded-For` and `X-Real-IP` are ignored unless `TRUST_PROXY=1`.

`lib/setupLink.ts` serves a public `/r/<slug>` URL. Older `?k=` query values are ignored. Checkout, Stripe webhooks, and Gumroad ping handlers are not in this tree. The Prisma `Purchase` model remains, and `scripts/vercel-build.sh` only runs `prisma generate` and `next build`. It does not push or migrate the schema. The command Vercel is configured to run is different: `npm run build` executes `scripts/build-closure.mjs`, which writes a two-file static site and does not compile the Next.js app.

Optional first-party counts in `lib/analytics.ts` stay off unless `ANALYTICS_ENABLED=1` and `ANALYTICS_OWNER_ID` is set. The owner report is `/owner/analytics`. Problem reports send through Resend only when `RESEND_API_KEY` and `FEEDBACK_TO` are both set (`lib/feedback.ts`).

## Local setup

1. Install Node 24.14.0 and npm 11.9.0. Other versions fail `npm run check:runtime`, and `.npmrc` sets `engine-strict`.
2. Copy the template and edit it:

```sh
cp .env.example .env
```

Set `DATABASE_URL` to a development PostgreSQL database and `APP_URL=http://localhost:3000`. Leave `RESEND_API_KEY` empty unless you want real email.

3. Install, create the schema, and start the app:

```sh
npm install          # postinstall runs prisma generate
npm run db:push      # development database only
npm run dev          # http://localhost:3000
```

Without a Resend key, local development shows the login link on `/login/sent` when that link is this app's own `/api/auth/verify` URL. The link is not written to the server log. Production refuses to send mail when the key is missing. Set `TRUST_PROXY=1` only if a reverse proxy you run sets `X-Forwarded-For` or `X-Real-IP`. On Vercel the app reads `x-vercel-forwarded-for` and does not need that setting.

## Checks and build

```sh
npm test                 # unit tests; they do not connect to a database
npm run test:closure     # static retirement page and vercel.json routes
npm run lint
npm run typecheck
npm run check:runtime    # exact Node 24.14.0 and npm 11.9.0
npm run build            # static closure only: closure-public/index.html and robots.txt
```

To compile the Next.js application itself, run `sh scripts/vercel-build.sh` (or `npx prisma generate && npx next build`). That script is not the Vercel build command.

## How it was built with AI tools

The routine records say so in the files. Published routines that were exercised carry `lastTested` values such as `Tested on Grok Bot with sample data`, and tests in `tests/split.test.ts` and `tests/customize.test.ts` require that wording or `Not yet tested`. Guides describe the same limit: earlier trials used Grok Bot with sample data, and the customized setup request was not live-tested across assistants. `content/guides/grok-bot-routines-usage.md` links to Cursor's Grok Bot routines help.

## License

The source in this repository is under the MIT license, copyright 2026 Moshe Goldstein. See [LICENSE](LICENSE).

Dependencies keep their own licenses. They are not vendored here. Prisma is Apache-2.0. Next.js, React, and the other packages in `package.json` should be checked from their own projects before you treat them as MIT.

Two license notes for this tree:

- Unused Create Next App images were removed from `public/` (`next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg`). They were template artwork. The Next.js wordmark and the Vercel logo are trademarks of their owners and were not referenced by the app.
- The in-app terms at `app/terms/page.tsx` still say routines are for personal or own-business use and are not for resale or redistribution as a product. The MIT license grants rights to this repository, including the routine text in `content/`. Those two statements are not the same. The terms page is product copy from when the site was live. Confirm that MIT is what you want for the prompts before the public copy goes up.
