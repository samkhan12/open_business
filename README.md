<p align="center">
  <img src="./docs/atelier-motion.svg" alt="Idrisian Bros — generations of tailoring, cloth and craft in Lucknow" width="100%" />
</p>

<p align="center">
  <a href="https://my.idrisian-brothers.workers.dev/"><strong>Visit the live website ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="public/about-history.html">Read the Idrisi family story</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/samkhan12/open_business/actions/workflows/ci.yml">
    <img src="https://github.com/samkhan12/open_business/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" />
  </a>
</p>

<p align="center"><em>A family of tailors, generation after generation — since 1960.</em></p>

---

## Welcome to Idrisian Bros

Idrisian Bros is a family cloth house and bespoke tailoring business in Lucknow. The website brings the shop’s fabric selection, custom garment requests, saved fit records, and home or shop measurement visits into one place.

The Idrisi family has practiced tailoring for generations. In 1960, that tradition became Idrisian Bros. The business is led today by **Mr. Meraj Ahmad**, who carries the family’s focus on honest cloth, careful measurement, and a precise fit into new ways of serving customers.

This repository contains the customer website, its local development server, and the Cloudflare Worker backend used by the live site.

<details>
<summary><strong>Explore this guide</strong></summary>

- [The business](#the-business)
- [What the website does](#what-the-website-does)
- [How a request travels through the system](#how-a-request-travels-through-the-system)
- [Technology stack](#technology-stack)
- [Run it locally](#run-it-locally)
- [Secrets and integrations](#secrets-and-integrations)
- [Database and migrations](#database-and-migrations)
- [CI, preview, and production release](#ci-preview-and-production-release)
- [Useful commands](#useful-commands)
- [Repository map](#repository-map)

</details>

## The business

| | Details |
|---|---|
| **Business** | Idrisian Bros — cloth house and custom tailoring |
| **Family tradition** | Hereditary Idrisi tailors; the shop has served customers since 1960 |
| **Business leadership** | Mr. Meraj Ahmad |
| **Shop** | Krishna Complex, Dandaiya Bazaar, Lucknow, Uttar Pradesh 226024, India |
| **Hours** | Daily except Wednesday, 9:00 AM–10:00 PM |
| **Phone / WhatsApp** | [+91 88535 84405](tel:+918853584405) |
| **Orders and appointments** | [khansamuel678@gmail.com](mailto:khansamuel678@gmail.com) |
| **Live website** | [my.idrisian-brothers.workers.dev](https://my.idrisian-brothers.workers.dev/) |

The shop serves men, women, and children, from suiting and shirting to festive and traditional garments. Pieces are made to the customer’s measurements, with home measurement visits available in Lucknow.

## What the website does

<details open>
<summary><strong>For customers</strong></summary>

- Browse cloth, fabric samples, garment categories, and tailoring style references.
- Configure a custom tailoring request and choose shop cloth or customer-supplied cloth.
- Use saved fit information when available, or request a measurement visit at home or at the Lucknow shop.
- Choose a visit date, time slot, and location details in the booking flow.
- Keep order and appointment requests together in the customer-facing experience.
- Use the AI assistant for product questions and guided requests when its API key is configured.
- Browse in English, Hindi, Urdu, or Arabic.
- Find the shop with an OpenStreetMap-powered map.

</details>

<details>
<summary><strong>For the shop team</strong></summary>

- Review cloth and tailoring orders in the owner-only Centre Desk.
- Review home and shop measurement appointment requests.
- Maintain saved measurement profiles and manage request status.
- Export or follow up on saved requests through the available owner tools.
- Receive booking and order email notifications when the email provider is configured.

</details>

> **A note about checkout:** the site collects tailoring and appointment requests. Confirmed prices, fabric availability, and next steps are handled with Idrisian Bros directly.

## How a request travels through the system

```mermaid
flowchart LR
    C[Customer] --> W[Website]
    W -->|Browse, configure, book| API[Cloudflare Worker API]
    API -->|Orders and appointments| D1[(Cloudflare D1)]
    API -->|Profiles, owner auth, sessions| KV[(Cloudflare KV)]
    API -. optional .-> AI[Gemini AI]
    API -. optional .-> MAIL[Resend email]
    D1 --> DESK[Owner-only Centre Desk]
    KV --> DESK
    DESK -->|Review and update requests| API
```

The production site is served from Cloudflare Worker Assets. API requests go to the Worker. Orders and appointments are stored in D1; measurement profiles and owner/session data use the `ATELIER` KV binding. Gemini and Resend are optional integrations enabled through server-side secrets.

### Customer-to-shop flow

1. A customer explores cloth or a garment and chooses tailoring options.
2. They send a custom order request or book a home/shop measurement visit.
3. The browser sends the request to the Worker API; customer records are stored in the configured data bindings.
4. If email settings are configured, the Worker sends a notification through Resend.
5. The shop team reviews and updates requests in the owner-only Centre Desk.

## Technology stack

| Area | Technology |
|---|---|
| Customer interface | React 19, TypeScript, Vite 8 |
| Styling and motion | Tailwind CSS 4, Motion, Lucide icons |
| Local application server | Node.js, Express, `tsx` |
| Production API | Cloudflare Workers with `nodejs_compat` |
| Static website hosting | Cloudflare Worker Assets, built into `dist/` |
| Customer request database | Cloudflare D1 (SQLite), with versioned SQL migrations |
| Profiles and owner/session data | Cloudflare KV |
| Maps | Leaflet and OpenStreetMap |
| Optional AI assistant | Google Gemini API |
| Optional email notifications | Resend HTTP API |
| Browser automation | Selenium WebDriver with headless Chrome |
| CI | GitHub Actions |

## Run it locally

### Requirements

- Node.js 22 or newer
- npm
- Google Chrome for the Selenium UI check

### Start the development site

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The local development server runs the React/Vite website with the Express API in `server.ts`.

### Build and verify locally

```bash
npm run lint
npm run build
node --check worker/index.js
node --check worker/assistant.js
npx wrangler d1 migrations apply idrisian-atelier --local
npm run test:ui
```

The Selenium smoke test starts the local app, checks that the home page loads, and follows **Book Visit** to the appointment section. Selenium Manager locates or downloads the compatible ChromeDriver when needed.

### Run the Cloudflare Worker locally

Build the website first, then run Wrangler’s local Worker runtime:

```bash
npm run build
npx wrangler dev
```

Wrangler uses the bindings in `wrangler.jsonc`. Local Worker data is separate from the production D1 and KV resources.

## Secrets and integrations

Never commit real credentials. Configure production values in Cloudflare Workers **Settings → Variables and Secrets**, or with `wrangler secret put`. The `.env.example` file is a reference for variable names, not a place for real values.

| Variable or secret | Purpose | Required? |
|---|---|---|
| `OWNER_PASSCODE` | Protects owner-only Centre Desk access | Strongly recommended |
| `ORDER_TO` | Business inbox for order and appointment notifications | Recommended |
| `RESEND_API_KEY` | Enables Worker email delivery through Resend | Optional; needed for automated email |
| `MAIL_FROM` | Verified sender address for Resend | Optional; configure a verified sender |
| `GEMINI_API_KEY` | Enables the AI assistant | Optional |
| `GEMINI_MODEL` | Selects the Gemini model when configured | Optional |

Set a Worker secret with Wrangler, for example:

```bash
npx wrangler secret put OWNER_PASSCODE
```

The app can save and display requests without the optional AI or email integrations. Those integrations need their own provider credentials and may have usage limits or charges outside this repository.

## Database and migrations

The production Worker uses the `ATELIER_DB` binding for the `idrisian-atelier` D1 database. The tracked migrations create:

- `orders` — order reference, customer details, status, timestamps, and request payload.
- `appointments` — appointment reference, customer details, status, timestamps, and booking payload.
- `atelier_meta` — migration and data bookkeeping.

### Data access

Order and appointment requests can contain names, phone numbers, addresses, measurements, and garment choices. The app stores those submitted records in the production data bindings so the shop can respond and manage their status. Owner-only tools use authenticated Worker endpoints to view or manage saved records and profiles. Keep production credentials and real customer information out of commits, screenshots, and test fixtures.

When enabled, the AI assistant sends its request to Google Gemini, and email notifications send request details through Resend. Configure those integrations only if their provider terms and data handling suit the business.

Migration files live in [`migrations/`](./migrations/). CI applies them to a local D1 database to check that the SQL is valid. To inspect migration state in Cloudflare or apply reviewed pending production migrations, use an authenticated Wrangler session:

```bash
npx wrangler d1 migrations list idrisian-atelier --remote
npx wrangler d1 migrations apply idrisian-atelier --remote
```

> **Current release detail:** Git-based Worker deployments are automatic after a merge to `main`; production D1 migrations are **not** currently part of that automatic deploy. Review and apply pending database migrations separately before deploying code that depends on them. The current schema migrations are `0001_create_ledger_tables.sql` and `0002_add_record_update_revisions.sql`.

## CI, preview, and production release

The process is designed to use the repository’s free public-repository GitHub Actions runner and the existing Cloudflare Workers Git integration.

```mermaid
flowchart TD
    BR[Feature branch] --> PR[Open pull request to main]
    PR --> CI[GitHub Actions: type-check, build, syntax, local D1, Selenium]
    PR --> CF[Cloudflare preview build]
    CI --> PASS{Required checks pass?}
    CF --> PASS
    PASS -->|Yes| MERGE[Merge pull request]
    PASS -->|No| FIX[Fix and push update]
    FIX --> PR
    MERGE --> DEPLOY[Cloudflare builds and deploys main]
    DEPLOY --> LIVE[Live Idrisian Bros website]
```

### What runs on every pull request and `main` push

The workflow is [`ci.yml`](./.github/workflows/ci.yml). Its `verify` job:

1. Installs the exact dependency tree from `package-lock.json`.
2. Type-checks the app with `npm run lint`.
3. Builds the production website with `npm run build`.
4. Checks Worker JavaScript syntax.
5. Applies SQL migrations to a local D1 database.
6. Installs Chrome and runs the Selenium UI smoke test.

The protected `main` branch requires a pull request and a passing `verify` check. Cloudflare also builds a preview for pull requests. After merge, the existing Workers Git integration deploys `main` to production. Check **GitHub → Actions → CI** for job logs and **Cloudflare Dashboard → Workers & Pages → my → Deployments** for Worker build and deployment history.

### Full change-to-release sequence

1. Create a feature branch from the latest `main`.
2. Make the change and run the relevant local checks from [Run it locally](#run-it-locally).
3. Push the feature branch and open a pull request targeting `main`.
4. Wait for the GitHub `verify` job and Cloudflare preview build to pass. Fix any failed check and push again; both checks rerun on the updated commit.
5. For schema changes, review pending D1 migrations and apply them to production with the manual commands above, coordinating backwards-compatible changes with the code release.
6. Merge the pull request. The Cloudflare Workers Git integration builds and deploys the new `main` commit.
7. Confirm the post-merge `CI` run in GitHub Actions and the production deployment status in the Cloudflare dashboard. Then check the live website.

Example Git commands:

```bash
git switch main
git pull --ff-only
git switch -c feature/describe-your-change
# edit files, then run checks
git add .
git commit -m "Describe your change"
git push -u origin feature/describe-your-change
```

Open a pull request from that branch to `main` in GitHub. Direct pushes to `main` are blocked by the repository ruleset.

## Useful commands

| Command | Purpose |
|---|---|
| `npm ci` | Install locked dependencies |
| `npm run dev` | Start local website and Express API |
| `npm run lint` | Type-check the application |
| `npm run build` | Build static assets to `dist/` |
| `npm run test:ui` | Run the Selenium Chrome smoke test |
| `npx wrangler dev` | Run the Worker locally using Wrangler |
| `npx wrangler d1 migrations list idrisian-atelier --local` | Check local D1 migration state |
| `npx wrangler d1 migrations list idrisian-atelier --remote` | Check production D1 migration state |
| `npx wrangler d1 migrations apply idrisian-atelier --remote` | Apply reviewed pending production migrations |

## Repository map

```text
.
├── .github/workflows/ci.yml       # Pull request and main CI workflow
├── docs/atelier-motion.svg        # Self-contained animated README banner
├── migrations/                    # Versioned Cloudflare D1 schema changes
├── public/                        # Static site files and public assets
├── src/                           # React website, components, data and translations
├── tests/ui-smoke.mjs             # Selenium browser smoke test
├── worker/index.js                # Cloudflare Worker API and D1/KV access
├── worker/assistant.js            # Optional Gemini assistant and guided actions
├── server.ts                      # Local Express/Vite development server
├── wrangler.jsonc                 # Worker assets and Cloudflare bindings
└── package.json                   # Development, build and CI commands
```

## Get in touch

For cloth, tailoring, or measurement visit requests, contact the shop directly:

- **Phone / WhatsApp:** [+91 88535 84405](tel:+918853584405)
- **Email:** [khansamuel678@gmail.com](mailto:khansamuel678@gmail.com)
- **Visit:** Krishna Complex, Dandaiya Bazaar, Lucknow, Uttar Pradesh 226024
- **Website:** [my.idrisian-brothers.workers.dev](https://my.idrisian-brothers.workers.dev/)

<p align="center"><em>Made for the cloth, the craft, and the person wearing it.</em></p>
