# CDF-LGMIS working prototype

A working prototype of the AI-enabled, ledger-anchored Constituency Development Fund (CDF) and Local Governance Management Information System for Malawi. It covers the work from community to national level and back:

- **Web system** (`index.html`): national, regional and council dashboards; an approvals inbox for every role; projects; procurement; NLGFC releases and payments; grievances; electronic document and records management (EDMS); collaboration workspaces; PSIP and council revenue; AI red flags; ledger verification; SMS outbox; lessons exchange; UAT scripts; administration; and a public portal that needs no sign-in.
- **Data capture** (web page Data capture, and Scan / forms in the mobile app): seven web forms for the key records (community need, complaint, site inspection and progress, works certificate request, contractor invoice, document registration, project proposal); printable paper forms; **scan-to-capture**, where a photo of a filled paper form is read by OCR on the device (works offline) and shown for review before saving; CSV import with a template and per-row results; and EDMS **digitisation by council section and sector** (scan new multi-page records, add pages, new versions). CSV export stays on the Projects and UAT pages.
- **Mobile field app** (`mobile.html`): an installable, offline-capable PWA for engineers, PMCs, VDCs, citizens, Point of Service operators, records officers and contractors. It uses the phone's camera and GPS.
- **USSD** (`ussd.html` simulator, `api/ussd.php` gateway): track a project, report a problem (anonymously if wanted), suggest a project, list projects in an area, and verify a payment.

All data is **simulated**. Council names and regions are real. Every person, company, project, amount and reference is fictional.

## Run it in 1 minute

| Where | How | Data |
| --- | --- | --- |
| Any browser | Open the published UAT link, or serve the folder with any web server | Local mode: in the browser |
| Laptop with PHP | `php -S localhost:8080 router.php`, then open http://localhost:8080 | Server mode: SQLite |
| XAMPP, WAMP or MAMP | Copy the folder to `htdocs/cdf-lgmis`, then open http://localhost/cdf-lgmis | Server mode |
| Docker | `docker compose up -d`, then open http://localhost:8080 | Server mode, kept in a volume |
| Linux server | Apache or nginx with PHP 8.1+ and pdo_sqlite (see docs/INSTALL.md) | Server mode |
| GitHub | Push to `main` with Pages set to GitHub Actions | Local mode |

`assets/js/config.js` sets `mode: "auto"`. The app uses the PHP API when it answers and otherwise runs fully in the browser. Add `?mode=local` or `?mode=server` to a URL to force a mode.

## What it demonstrates

- **SoP control gates** that cannot be skipped:
  - Gate A: no procurement before appraisal and approval.
  - Gate B: no release before a signed contract.
  - Gate C: no payment without an inspected, three-signature works certificate, an NLGFC release and a three-way match.
  - Gate D: completion needs a 100% inspection and a handover.
  - Ceiling, threshold, conflict-of-interest, advance cap and role and scope checks apply to every step.
- **AI integrity rules (17)** re-run on every change. They cover:
  - duplicate projects and overlap with PSIP projects
  - BoQ prices above the unit-cost library
  - split tenders and linked bidders
  - evaluator conflicts of interest
  - recent bank-account changes
  - inspections outside the GPS geofence and reused photos
  - certified progress above inspected progress
  - duplicate invoices and duplicate bursary beneficiaries
  - stalled projects
  - statistical cost outliers
  - CDF projects in DoDMA high-risk hazard zones without resilience measures
  - bursaries paid on an ID that failed NRB verification
  - development indicator values that jump sharply against last year
- **Hash-chained ledger:**
  - Each key event stores the record's SHA-256 fingerprint and links to the previous block.
  - Tampering with a record or a block is detected, as the tamper demo shows.
  - In server mode, PHP re-hashes every block before accepting it.
- **Omnichannel:** web, mobile, USSD, Points of Service and SMS alerts all run on one engine. A complaint made by USSD appears on the web dashboard straight away.

- **National development indicators** (Ministry of Local Government, Unity and Culture): 16 indicators aligned to Malawi 2063 / MIP-1 (NPC Indicator Handbook codes where they exist), SDGs and proposed local government codes. System indicators are calculated live from CDF-LGMIS data down to constituency level; council indicators move from Draft to Reported (M&E officer), Validated (DPD), Approved (Controlling Officer, anchored) and Accepted (MoLGUC), roll up to region and nation with an on-track rating, and are published to the NPC MIP-1 dashboard.
- **Links with NRB, UBR and DoDMA** (simulated partner systems): NRB identity verification for bursaries (match or no match, ID number never stored), two-way UBR / Malawi Social Registry link (council totals and poverty band in; bursary awards and household update referrals out) and two-way DoDMA DRMIS link (events and hazard zones in; CDF asset register and damage reports out). Every exchange goes through one gate that enforces the data sharing agreement (purpose, fields each way, active term) under the Data Protection Act 2024 and is fingerprinted on the ledger. See `docs/INTEGRATIONS.md`.

## Folder map

```
index.html, mobile.html, ussd.html   the three front ends
assets/js/config.js                  mode, API address, USSD code, control rules
assets/js/engine.js                  workflow actions, gates, AI rules, ledger (no DOM; also runs in Node)
assets/js/seed.js, simulate.js       simulated national data and lifecycle simulation
assets/js/store.js                   local (browser) and server (PHP) storage behind one interface
assets/js/forms.js                   capture form templates, OCR text parser, CSV import (no DOM)
assets/js/capture.js                 web forms, paper forms, scan and review, scan queue, EDMS digitisation
assets/vendor/tesseract/             bundled on-device OCR engine (Tesseract.js, Apache 2.0)
assets/js/app.js, mobile.js, ussd.js user interfaces; ui.js shared helpers; uat.js UAT scripts and self-test
api/                                 PHP API (index.php), USSD gateway (ussd.php), shared code (bootstrap.php)
config/                              Apache vhost, nginx, php.ini
docs/                                INSTALL, ARCHITECTURE, CONFIGURATION, UAT plan and scripts
tests/                               run-tests.js (Node), e2e.js (Playwright), api-test.sh (curl)
Dockerfile, docker-compose.yml, .github/workflows/pages.yml, .htaccess, router.php, .env.example
```

## Tests

```
node tests/run-tests.js                      # 109 checks, no dependencies
node tests/e2e.js http://localhost:8080/     # browser test (needs Playwright)
tests/api-test.sh http://localhost:8080      # server-mode API test
```

## Important limits of a prototype

- Sign-in has no passwords. Production uses the national ID with two-factor authentication.
- The server API has no user authentication. Protect a UAT server with HTTP basic authentication or a VPN.
- IFMIS, bank, SMS, PSIP and NRB integrations are simulated.
- Scan-to-capture reads printed text and neat capital letters well; handwriting varies, so every scan is reviewed by a person before it is saved. Production adds a handwriting-capable extraction model.
- The bundled OCR engine adds about 11 MB to the repository; a phone downloads about 6 MB of it on the first scan and then works offline.
- The ledger is a hash chain in SQLite. Production writes the same blocks to a permissioned ledger.
- See docs/ARCHITECTURE.md for the path from prototype to production.
