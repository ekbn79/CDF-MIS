# Configuration reference

## assets/js/config.js (all front ends)

| Key | Default | Meaning |
| --- | --- | --- |
| mode | auto | `auto` uses the PHP API if `?r=health` answers within 2.5 s. Otherwise it uses local mode. `local` and `server` force a mode. A URL can override it with `?mode=`. |
| apiBase | api/index.php | API address. It can be a full URL on another server (then set CDF_ALLOW_ORIGIN there). |
| ussdCode | *384*2026# | Code shown in messages and the simulator |
| fiscalYear | 2026/27 | Label on dashboards |
| pilotCouncils | KAR, DED, ZOD | Councils simulated in more depth |
| ocr.engine | auto | Scan-to-capture OCR. `auto`: server OCR in server mode if the server has it, otherwise on the device. `device`, `server`, or `simulate` (demo samples only, for automated tests). |
| ocr.languages | eng | Tesseract models in `ocr.vendorPath`/lang, for example `eng+nya` once a Chichewa model is added |
| ocr.vendorPath | assets/vendor/tesseract/ | Bundled Tesseract.js files (about 6 MB downloaded on first scan, then cached for offline use) |
| ocr.server | true | Set false to always read forms on the device |

### Control rules (`rules`)

| Key | Default | Used by |
| --- | --- | --- |
| geofenceMetres | 200 | R6. Inspections further than this from the site are flagged. |
| inspectionWindowDays | 14 | Gate C. A certificate needs an inspection this recent. |
| threeWayTolerance | 0.005 | Gate C. The invoice must match the certificate within 0.5%. |
| approvalSlaDays | 5 | Inbox items older than this are marked late |
| bankChangeCoolOffDays | 30 | R5. Payments soon after a bank-account change are flagged. |
| boqOutlierPct | 0.25 | R2. BoQ more than 25% above the unit-cost library |
| progressPaymentGapPct | 15 | R8. Certified % more than 15 points above inspected % |
| duplicateRadiusMetres | 500 | R1. Same design within this distance |
| splitTenderWindowDays, splitTenderCount | 90, 3 | R3. Three or more small contracts to one firm in 90 days |
| advanceCapPct | 0.20 | Maximum advance on contract signature |
| ppdaNoObjectionAbove | 500,000,000 | Award above this needs a PPDA no-objection reference |
| thresholds | 50 m RFQ; 500 m restricted NCB; above that open NCB | Procurement method by estimated value (illustrative, confirm against current PPDA regulations) |

The ceilings per constituency (MWK 3 bn projects, 0.5 bn bursaries, 0.75 bn loans, 0.25 bn sports, 0.5 bn management) are set in `seed.js`. They are illustrative.

## .env (server mode)

| Key | Meaning |
| --- | --- |
| CDF_NAME | Name returned by the health check and shown in the app |
| CDF_DB_PATH | SQLite file (default `data/cdf-lgmis.sqlite`) |
| CDF_ADMIN_TOKEN | Required for Administration > Reset on the server |
| CDF_ALLOW_ORIGIN | CORS origin allowed to call the API (only when the pages are hosted elsewhere) |
| CDF_OCR | `on` (default) or `off`. With `on`, `?r=ocr` reads scanned forms using the tesseract command |
| CDF_OCR_CMD, CDF_OCR_LANG | Command (default `tesseract`) and languages (default `eng`). The Docker image installs tesseract-ocr. |

## API

| Route | Method | Purpose |
| --- | --- | --- |
| `api/index.php?r=health` | GET | Health and version |
| `api/index.php?r=ocr` | POST | `{image: data URL}` returns `{text}`; 501 when OCR is not installed (the app then reads on the device) |
| `?r=state` | GET | All records and the ledger |
| `?r=sync` | POST | `{version, records:[{coll,id,rec}], blocks:[...]}`. Returns 409 if the version is stale and 409 or 422 for a bad block. |
| `?r=init_done` | POST | Marks the database as initialised after the first upload |
| `?r=verify` | GET | Server-side chain verification |
| `?r=stats` | GET | Record counts |
| `?r=reset` | POST | `{token}`. Wipes the database. |
| `api/ussd.php` | POST | USSD callback: `sessionId, serviceCode, phoneNumber, text`. Returns `CON` or `END` text. |
