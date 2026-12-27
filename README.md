<p align="center">
  <img src="screenshots/dashboard.png" alt="Bigcapital Open Source Financial Overview Dashboard" width="100%" />
</p>

<p align="center">
  <img src="packages/webapp/public/bigcapital.svg" alt="Bigcapital Open Source" width="240" />
</p>

<h1 align="center">Bigcapital Open Source</h1>

<p align="center">
  <strong>Open-source GNU AGPL v3 fork of Bigcapital for self-hosting.</strong>
</p>

<p align="center">
  <a href="https://github.com/manos/bigcapital-opensource/blob/develop/LICENSE">
    <img src="https://img.shields.io/github/license/manos/bigcapital-opensource" alt="AGPL-3.0 License" />
  </a>
  <a href="https://github.com/manos/bigcapital-opensource/commits/develop">
    <img src="https://img.shields.io/github/commit-activity/m/manos/bigcapital-opensource/develop" alt="Commit Activity" />
  </a>
</p>

## Why this fork exists

On December 16, 2026, upstream Bigcapital introduced a proprietary `LICENSE.enterprise` and paywalled self-hosted features behind a paid Enterprise license key (multi-organization Workspaces, Budgeting, Audit Logs, Recurring Journals, Batch Tracking, Landed Costs, and Manual Journal Templates).

This repository (`manos/bigcapital-opensource`) is forked cleanly from [`787b9109b`](https://github.com/bigcapitalhq/bigcapital/commit/787b9109b) (PR #2004, December 16, 2026), the last pure **GNU AGPL v3** commit before that enterprise paywall landed and restricted functionality people depended on. We maintain the non-enterprise, fully open-source edition with all features unlocked for self-hosting, and selectively cherry-pick upstream pure-AGPL features and bugfixes going forward.

- **AGPL fork base:** `2026-12-16` ([`787b9109b`](https://github.com/bigcapitalhq/bigcapital/commit/787b9109b))
- **Rebased / last upstream sync:** `2026-12-26` ([`b88cc0300`](https://github.com/bigcapitalhq/bigcapital/commit/b88cc0300))

### What this fork includes on top of upstream AGPL

- **All features unlocked under AGPL v3:** Multi-organization Workspaces (create and switch between unlimited organizations under one login), Budgets & Budget vs. Actual, Audit Logs, Recurring Journals, Batch Tracking, Landed Costs, Manual Journal Templates, and WebAuthn passkeys.
- **Financial Overview Dashboard:** Custom cash/accrual overview on the Homepage with Receivables, Payables, Cash Flow trend, monthly Income vs. Expense, Top Expenses breakdown, Bank & Credit Card balances, Financial Snapshot, and a 1-hour Redis cache with manual refresh.
- **Drop-in Webapp Extension Registry:** Add custom routes, sidebar submenus, and Homepage tabs under `packages/webapp/src/extensions/` without modifying core webapp files.
- **Better List UX & Quick Find:** Inline truncated descriptions with hover tooltips on Expenses, Manual Journals, Customers, and Vendors, plus Expenses searchable directly from Quick Find.
- **Local Filesystem Storage by Default:** Stores attachments, documents, item images, and logos on local disk (`/data/attachments`) with HMAC-signed URLs out of the box, with optional S3/R2/Garage support (`STORAGE_PROVIDER=s3` or whenever `S3_BUCKET` is set).
- **Account Registers & Split Transactions:** Open any Chart of Accounts entry as a full register with account-type-aware column labels, inline Edit/Delete returning to the register, and split Money In/Out across multiple category accounts.
- **Duplicate / Clone Transactions:** One-click Duplicate action (and `POST .../:id/duplicate` API) for Sale Invoices, Sale Estimates, Sale Receipts, Bills, Credit Notes, Expenses, and Manual Journals.
- **Taxes on Sale Estimates:** Tax-inclusive and tax-exclusive per-line tax rates on estimates, PDF tax breakdowns, and tax-preserving Estimate-to-Invoice conversion.
- **Self-hosted GHCR Images:** Automated GitHub Actions builds for `ghcr.io/manos/bigcapital-server:latest` (arm64) and `ghcr.io/manos/bigcapital-webapp:latest` (amd64 + arm64).

## What's Bigcapital?

Bigcapital is open-source double-entry accounting and inventory software that keeps business finances organized and generates financial statements, ledgers, and reports for small and medium businesses.

<p align="center">
  <img src="screenshots/accounts-chart.png" width="270" alt="Accounts Chart">
  <img src="screenshots/balance-sheet.png" width="270" alt="Balance Sheet">
  <img src="screenshots/new-invoice.png" width="270" alt="New Invoice">
</p>

## Getting Started

### Self-hosted (Docker)

Bigcapital Open Source is licensed under the [GNU AGPL v3](LICENSE). Pre-built container images are published to GitHub Container Registry on pushes to `develop`:

- Server: `ghcr.io/manos/bigcapital-server:latest`
- Webapp: `ghcr.io/manos/bigcapital-webapp:latest`

See `docker-compose.prod.yml` and `.env.example` in this repository for required environment variables (MariaDB, Redis, JWT secret; attachments default to local disk, with S3/R2/Garage optional).

### Local Development

1. `cp .env.example .env`
2. `docker compose up -d` (MariaDB, Redis, Gotenberg; Garage is optional)
3. `pnpm install`
4. `pnpm run build:server`
5. `pnpm run system:migrate:latest`
6. `pnpm run dev:server` (NestJS on `:3000`)
7. `pnpm run dev:webapp` (Vite on `:4000`, proxies `/api` and `/socket` to `:3000`)

See [CONTRIBUTING.md](CONTRIBUTING.md) for more details.

### Configuration

Optional integrations are documented under [`docs/`](docs/):

- [Google Sign-In](docs/google-auth.md): configure the "Continue with Google" button.
- [Security keys and passkeys](docs/webauthn.md): configure WebAuthn and set up your account.

### Headless Accounting

You can integrate the Bigcapital REST API with external scripts or bookkeeping pipelines to post transactions in double-entry accounting and pull financial reports.

## Contributors

Original Bigcapital contributors ([all-contributors](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/abouolia"><img src="https://avatars.githubusercontent.com/u/2197422?v=4?s=100" width="100px;" alt="Ahmed Bouhuolia"/><br /><sub><b>Ahmed Bouhuolia</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/commits?author=abouolia" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://ameir.net"><img src="https://avatars.githubusercontent.com/u/374330?v=4?s=100" width="100px;" alt="Ameir Abdeldayem"/><br /><sub><b>Ameir Abdeldayem</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Aameir" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/elforjani13"><img src="https://avatars.githubusercontent.com/u/39470382?v=4?s=100" width="100px;" alt="ElforJani13"/><br /><sub><b>ElforJani13</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/commits?author=elforjani13" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://scheibling.se"><img src="https://avatars.githubusercontent.com/u/24367830?v=4?s=100" width="100px;" alt="Lars Scheibling"/><br /><sub><b>Lars Scheibling</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Ascheibling" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/suhaibaffan"><img src="https://avatars.githubusercontent.com/u/18115937?v=4?s=100" width="100px;" alt="Suhaib Affan"/><br /><sub><b>Suhaib Affan</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/commits?author=suhaibaffan" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/KalliopiPliogka"><img src="https://avatars.githubusercontent.com/u/81677549?v=4?s=100" width="100px;" alt="Kalliopi Pliogka"/><br /><sub><b>Kalliopi Pliogka</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3AKalliopiPliogka" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://me.kochie.io"><img src="https://avatars.githubusercontent.com/u/10809884?v=4?s=100" width="100px;" alt="Robert Koch"/><br /><sub><b>Robert Koch</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/commits?author=kochie" title="Code">💻</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="http://cschuijt.nl"><img src="https://avatars.githubusercontent.com/u/5460015?v=4?s=100" width="100px;" alt="Casper Schuijt"/><br /><sub><b>Casper Schuijt</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Acschuijt" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ANasouf"><img src="https://avatars.githubusercontent.com/u/19536487?v=4?s=100" width="100px;" alt="ANasouf"/><br /><sub><b>ANasouf</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/commits?author=ANasouf" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://ragnarlaud.dev"><img src="https://avatars.githubusercontent.com/u/3042904?v=4?s=100" width="100px;" alt="Ragnar Laud"/><br /><sub><b>Ragnar Laud</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Axprnio" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/asenawritescode"><img src="https://avatars.githubusercontent.com/u/67445192?v=4?s=100" width="100px;" alt="Asena"/><br /><sub><b>Asena</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Aasenawritescode" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://snyder.tech"><img src="https://avatars.githubusercontent.com/u/707567?v=4?s=100" width="100px;" alt="Ben Snyder"/><br /><sub><b>Ben Snyder</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/commits?author=benpsnyder" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://vederis.id"><img src="https://avatars.githubusercontent.com/u/13505006?v=4?s=100" width="100px;" alt="Vederis Leunardus"/><br /><sub><b>Vederis Leunardus</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/commits?author=cloudsbird" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://www.pivoten.com"><img src="https://avatars.githubusercontent.com/u/104120598?v=4?s=100" width="100px;" alt="Chris Cantrell"/><br /><sub><b>Chris Cantrell</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Accantrell72" title="Bug reports">🐛</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/oleynikd"><img src="https://avatars.githubusercontent.com/u/3976868?v=4?s=100" width="100px;" alt="Denis"/><br /><sub><b>Denis</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Aoleynikd" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://myself.vercel.app/"><img src="https://avatars.githubusercontent.com/u/42431274?v=4?s=100" width="100px;" alt="Sachin Mittal"/><br /><sub><b>Sachin Mittal</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Amittalsam98" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.camilooviedo.com/"><img src="https://avatars.githubusercontent.com/u/64604272?v=4?s=100" width="100px;" alt="Camilo Oviedo"/><br /><sub><b>Camilo Oviedo</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/commits?author=Champetaman" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://nklmantey.com/"><img src="https://avatars.githubusercontent.com/u/90279429?v=4?s=100" width="100px;" alt="Mantey"/><br /><sub><b>Mantey</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3Anklmantey" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://d.sb/"><img src="https://avatars.githubusercontent.com/u/91933?v=4?s=100" width="100px;" alt="Daniel Lo Nigro"/><br /><sub><b>Daniel Lo Nigro</b></sub></a><br /><a href="https://github.com/bigcapitalhq/bigcapital/issues?q=author%3ADaniel15" title="Bug reports">🐛</a> <a href="https://github.com/bigcapitalhq/bigcapital/commits?author=Daniel15" title="Code">💻</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->
