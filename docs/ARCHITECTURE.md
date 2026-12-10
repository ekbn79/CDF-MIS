# Prototype architecture

## 1. Components

```
 Browsers and phones                        Server (optional)
 +---------------------------+              +-------------------------------+
 | index.html  web system    |  JSON/HTTPS  | api/index.php  state, sync,   |
 | mobile.html PWA (offline) | <----------> |   verify, stats, reset        |
 | ussd.html   USSD simulator|              | api/ussd.php  USSD gateway    |
 |  engine.js (rules, gates, |              | SQLite: records, ledger, meta |
 |   AI, ledger) + store.js  |              +-------------------------------+
 +---------------------------+                       ^  USSD aggregator (Airtel, TNM)
```

### Data capture

`forms.js` defines seven capture forms (CDF-F01 community need, F02 complaint, F03 site inspection and progress, F04 works certificate request, F05 contractor invoice, F06 document registration, F07 project proposal). Each maps to one engine action, so a web form, a scanned paper form, a CSV row, the mobile app and USSD all pass the same gates and AI rules. `forms.js` also prints the paper form text, parses OCR text back into fields (fuzzy label matching, number and code clean-up, tick boxes), and imports CSV. `capture.js` holds the screens: web forms, printable A4 forms, the scan dialog and review form, the offline scan queue, CSV import and the EDMS digitisation sheet (pick council section and sector, scan new multi-page records, add pages or a new version). OCR runs on the device with the bundled Tesseract.js (`assets/vendor/tesseract`) or on the server (`?r=ocr`). The scanned page is filed in the EDMS with its fingerprint as evidence for the record it created.

The workflow engine (`engine.js`) is plain JavaScript with no screen code. The same file runs in the web system, the mobile app, the USSD simulator and the Node tests, so every channel applies identical rules. The PHP server stores records and the ledger, refuses stale or forged writes, and runs the USSD menu for real phones.

### National indicators and partner links

`national.js` (engine level, no screen code) holds the indicator catalogue, roll-up and rating, the indicator reporting actions, the simulated NRB, UBR and DoDMA back ends and `N.exchange`, the single gate every partner call passes. `national-ui.js` draws the Development indicators and NRB, UBR and DoDMA links pages. The seed data for both is plain records added by `CDF.build` with no ledger blocks, so the web, mobile and USSD pages keep one shared base ledger. See `docs/INTEGRATIONS.md` for the interface contracts.

## 2. Data model (collections)

| Collection | Key fields | Notes |
| --- | --- | --- |
| councils, constituencies, wards | ids such as KAR, KAR-01 | 35 councils, 229 constituencies, ceilings per CDF component |
| needs | NEED-00001 | channel, beneficiaries, GPS, VDC rank and minutes |
| projects | CDF-KAR-2026-0001 | design, quantity, cost, status history, QR verify link |
| appraisals | APR- | checklist, environmental and social category, BoQ |
| cases, bids | PC-, BID- | method by threshold, sealed-bid hash, register, conflict-of-interest declarations, no-objection |
| contracts | CT- | supplier, value, dates, advance % |
| releases | REL- | Advance or Certificate, evidence references |
| inspections | INS- | GPS, distance to site, photo SHA-256, progress |
| certificates | WC- | cumulative %, amount, signatures (engineer, PMC, DPW) |
| payments | PV- | three-way match, pre-audit, IFMIS reference |
| documents | DOC- | record class, retention, SHA-256, OCR text, status |
| workspaces, posts | WS-, POST- | project or community scope, members, decisions |
| grievances | GRV- | channel, category, anonymity, SLA, routing, responses |
| psip, revenue, transfers | per council | simulated national budget and council finance feeds |
| beneficiaries | BUR- | bursary list with hashed national ID |
| indicators, indValues | IND-01, IV-06-KAR-2627 | indicator catalogue; council value per period with status history, evidence and last year's value |
| dsas, exchanges | DSA-NRB, EXG-000001 | data sharing agreements (legal basis, purposes, fields each way, retention, DPIA); log of every exchange (metadata only) |
| partnerStats, disasters, hazards, referrals | UBR-KAR, DRMIS-..., HZ-KAR-01, REF- | UBR council totals, DoDMA events and hazard zones, household update referrals to UBR |
| flagReviews | rule key | outcome of human review of an AI flag |
| notifications, audit | N, A | SMS outbox; audit trail of every action |
| ledger | block index | i, ts, type, record type and id, data hash, previous hash, actor, block hash |

## 3. Workflow and control gates

```
Need -> Ranked (VDC) -> Proposed (CDFC, ceiling) -> Appraised (DPD, Engineer) -> [A] Approved (CO)
 -> Procurement (PDU, method by threshold) -> Bids sealed -> Opened -> Evaluated (IPDC, COI) -> Awarded (no-objection above threshold)
 -> Contract signed (CO) -> [B] Advance release (NLGFC) -> Inspections (GPS, photo)
 -> Certificate (Engineer, PMC, DPW) -> Certificate release (NLGFC) -> [C] Voucher (3-way match) -> Pre-audit -> CO approval -> IFMIS paid
 -> [D] Completed (100% inspected, handover, social audit score)
```

Each action declares the roles that may perform it, a precondition, and the form fields it needs. `E.perform` checks the role, the scope (council, region or supplier) and the precondition. It runs the action in a snapshot, so a failure rolls everything back, then writes the audit entry and any ledger block.

## 4. Ledger

```
block = { i, ts, type, rt, rid, dh = SHA-256(canonical JSON of the record's key fields), ph = previous block hash, actor }
h     = SHA-256(i | ts | type | rt | rid | dh | ph)
```

Verification works at two levels:
- **Record check:** recompute the record's fingerprint and compare it with its latest block.
- **Chain check:** recompute every block hash and link.

The PHP server uses the same canonical form and accepts a block only if it follows the last block and its hash is correct. This is tested in both languages.

In production, the same block payload is written to a permissioned ledger (for example Hyperledger Fabric) with peers at MoLGUC, NLGFC and NAO. The database remains the system of record, and the ledger proves it has not been changed.

## 5. AI integrity engine

Rules R1 to R17 are listed in `engine.js` (`E.flags`). They are deliberately explainable:
- Each flag carries the evidence ("why") and the linked records.
- A person must review it, and the outcome is anchored on the ledger.
- R14 is a statistical outlier test (z-score of unit cost within a design).

The design specification adds machine-learning models (anomaly detection, document OCR and classification, and project prioritisation) once enough real data exists. They feed the same flag queue.

## 6. Storage modes

| | Local mode | Server mode |
| --- | --- | --- |
| Where data lives | Rebuilt in the browser from a fixed seed. The tester's changes are kept in localStorage. | SQLite on the server |
| Shared between testers | No (shared between the web, mobile and USSD pages in one browser) | Yes |
| Concurrency | n/a | Optimistic. Every write carries the database version, and a stale client reloads and retries automatically. |
| Offline | Always works | Changes are queued on the device and replayed when back online |
| Ledger check | In the browser | In the browser and on the server |

## 7. From prototype to production

| Prototype | Production (per the design specification) |
| --- | --- |
| Demo sign-in | National ID (NRB) and two-factor authentication, single sign-on, attribute-based access |
| SQLite, one table of JSON | PostgreSQL with a normalised schema, read replicas and a document store for the EDMS |
| Hash chain in the database | Permissioned ledger nodes at MoLGUC, NLGFC and NAO |
| Simulated IFMIS, bank, SMS, PSIP, NRB, UBR, DoDMA and NPC | Integration layer (API gateway, message queue) with each system |
| Files fingerprinted on the device | Object storage with OCR, virus scanning and a retention engine |
| Tesseract OCR of printed and block-capital forms, with human review | Add a handwriting-capable extraction model trained on real Malawian forms (English and Chichewa); keep the review step |
| Rules-based AI | Rules plus trained models, with model risk management |
| Single PHP server | Containerised services at the Government data centre, with disaster recovery at a second site |
