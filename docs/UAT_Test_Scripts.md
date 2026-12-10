# CDF-LGMIS prototype: UAT plan and test scripts

## 1. Purpose and scope
User acceptance testing (UAT) confirms that the prototype supports the CDF and local governance workflow from community to national level and back, as set out in the Prototype Design Specifications. It covers the web system, the mobile field app, the USSD channel and server mode. All data is simulated.

## 2. Test environment
| Item | Value |
| --- | --- |
| UAT site (local mode) | The published UAT link, GitHub Pages, or any copy opened from a web server |
| UAT server (server mode) | Apache/XAMPP, Linux server or Docker install (docs/INSTALL.md) |
| Browsers | Current Chrome, Edge, Firefox, Safari; Android Chrome for the mobile app |
| Test data | Simulated: 35 councils, 229 constituencies, about 410 projects at every stage, 70 suppliers, PSIP, revenue, 16 development indicators, simulated NRB, UBR and DoDMA systems, deliberate red-flag cases |
| Sign-in | Choose a demo role on the sign-in page (no passwords in the prototype) |

## 3. Roles taking part
Community: citizen, VDC secretary, PMC chairperson, Point of Service operator. Council: CDF Committee chair, Director of Planning and Development, Works engineer, Procurement officer, IPDC chair, Director of Public Works, Finance officer, Monitoring and evaluation officer, Internal auditor, Controlling Officer, Records officer. Regional verification officer. National: NLGFC, MoLGUC, NAO, ACB. Partners: contractor, expert or scholar. System administrator.

## 4. Entry and exit criteria
Entry: site reachable; automated tests pass (`node tests/run-tests.js`); testers briefed. Exit: every script executed; no open Critical or High defects; Medium defects have an agreed fix date; sign-off by the MoLGUC business owner, NLGFC and a pilot council.

## 5. Defect severity
| Severity | Meaning | Example |
| --- | --- | --- |
| Critical | A control can be bypassed or data is lost or wrong | Payment possible without an approved certificate |
| High | A main workflow cannot be completed | Cannot approve a project |
| Medium | Workaround exists or a figure is unclear | Dashboard total needs explanation |
| Low | Wording, layout, cosmetic | Label too long on a phone |

## 6. How to record results
Use the UAT test scripts page in the web system to mark each script Pass, Fail or Blocked with notes, then Export results CSV. Attach screenshots for every Fail.

## 7. Automated checks (run by the development team before UAT)
- `node tests/run-tests.js`: simulation, SoP gates, all AI rules, ledger, USSD, data capture, national indicators and the NRB, UBR and DoDMA links (160 checks).
- `node tests/e2e.js <site>`: opens every page for several roles on desktop and phone, the mobile app and the USSD simulator, and fails on any script error.
- `tests/api-test.sh <server>`: server mode API, concurrency, forged-block rejection, USSD gateway, database protection.
- In the web system: UAT test scripts > Run automated self-test (31 checks on a copy of the data).

## 8. Test scripts

### UAT-01 Submit a community need

| Module | Sign in as | Channel |
| --- | --- | --- |
| Community needs | Citizen (or Point of Service operator) | Web or mobile |

**Steps**

1. Open My approvals or Projects and choose Submit a community need.
2. Pick a Karonga constituency, sector Water, describe the need, enter a phone number.
3. Confirm.

**Expected result:** A NEED number is shown, an SMS acknowledgement appears in SMS and alerts, and a NEED_SUBMITTED block appears on the ledger.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-02 Rank a need with meeting minutes

| Module | Sign in as | Channel |
| --- | --- | --- |
| Community needs | VDC secretary | Web |

**Steps**

1. Open My approvals.
2. Act on Rank need with VDC/ADC minutes for the need from UAT-01.
3. Enter rank 1 and the minutes reference.

**Expected result:** The need status becomes Ranked and it appears in the CDF Committee chair inbox.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-03 Create a proposal within the ceiling

| Module | Sign in as | Channel |
| --- | --- | --- |
| Planning | CDF Committee chair | Web |

**Steps**

1. Act on Create project proposal for the ranked need.
2. Choose a standard design and quantity 1.
3. Repeat with a quantity large enough to exceed MWK 3 billion.

**Expected result:** The first proposal is created with a CDF project number; the second is blocked by the ceiling control with the remaining amount shown.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-04 Technical appraisal with checklist

| Module | Sign in as | Channel |
| --- | --- | --- |
| Appraisal | Director of Planning and Development, then Works engineer | Web |

**Steps**

1. As DPD, start appraisal on the new project.
2. Complete the appraisal but untick Site visited.
3. Complete it again with every box ticked.

**Expected result:** The incomplete checklist is refused with the missing items named; the complete one sets the status to Appraised.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-05 Gate A blocks procurement before approval

| Module | Sign in as | Channel |
| --- | --- | --- |
| Control gates | Procurement officer (PDU) | Web |

**Steps**

1. Open an Appraised project.
2. Expand Blocked steps for your role.

**Expected result:** Open procurement case is listed as blocked: Project must be approved (Gate A).

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-06 Approve a project with e-signature

| Module | Sign in as | Channel |
| --- | --- | --- |
| Approval | Controlling Officer (DC) | Web |

**Steps**

1. Open My approvals and act on Approve project.
2. Sign and confirm.

**Expected result:** Status Approved, a project workspace is created, an SMS goes to the community, and PROJECT_APPROVED is anchored.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-07 Tender, sealed bids, opening and award

| Module | Sign in as | Channel |
| --- | --- | --- |
| Procurement | PDU, then Contractor, then IPDC chair | Web |

**Steps**

1. As PDU, open a procurement case; note the method set by the threshold.
2. As Contractor, submit a bid from Procurement.
3. As PDU, add simulated bids and open bids.
4. As IPDC, evaluate without ticking the conflict-of-interest declaration, then with it, and approve the award.

**Expected result:** Bids show as sealed until opening; evaluation is refused without the declaration; award drafts a contract and texts the winner.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-08 Gate B: release needs a signed contract

| Module | Sign in as | Channel |
| --- | --- | --- |
| Control gates | NLGFC desk officer | Web |

**Steps**

1. As Controlling Officer, sign the draft contract with a 30% advance.
2. As NLGFC, approve the advance release.

**Expected result:** The advance is capped at 20%; on release an advance payment is recorded and the project moves to In progress.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-09 Inspection with GPS and photo

| Module | Sign in as | Channel |
| --- | --- | --- |
| Site supervision | Works engineer | Mobile app |

**Steps**

1. In the mobile app choose Inspect a site and select the contract.
2. Take or attach a photo, use GPS or the default coordinates, enter progress 40%.
3. Repeat with coordinates 2 km away.

**Expected result:** Both inspections are saved with a photo fingerprint; the second shows the distance and raises an R6 geofence flag.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-10 Gate C: certificate needs a recent inspection and three signatures

| Module | Sign in as | Channel |
| --- | --- | --- |
| Control gates | Works engineer, PMC chairperson, Director of Public Works | Web |

**Steps**

1. Raise a works certificate for 40%.
2. As PMC, sign with the community confirmation.
3. As DPW, approve.

**Expected result:** Certificate moves Engineer signed, PMC signed, Approved; a certificate release request is sent to NLGFC.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-11 Three-way match, pre-audit and payment

| Module | Sign in as | Channel |
| --- | --- | --- |
| Payments | Finance officer, Internal auditor, Controlling Officer | Web |

**Steps**

1. After NLGFC releases, create a voucher with an invoice 5% above the certificate.
2. Create it again with the exact amount.
3. Pre-audit, approve and record the IFMIS confirmation.

**Expected result:** The mismatched invoice is refused; the matched voucher is paid with a bank reference, and SMS go to the community and contractor.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-12 Gate D: completion needs 100% and handover

| Module | Sign in as | Channel |
| --- | --- | --- |
| Completion | Works engineer | Web |

**Steps**

1. Try Complete and hand over on a project with less than 100% inspected.
2. Record a 100% inspection, then complete with the handover box ticked.

**Expected result:** The first attempt is blocked; the second sets Completed and anchors PROJECT_COMPLETED.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-13 Triage AI red flags

| Module | Sign in as | Channel |
| --- | --- | --- |
| AI integrity | Internal auditor | Web |

**Steps**

1. Open AI red flags.
2. Open the R4 linked-bidders and R13 evaluator-conflict flags and follow the record links.
3. Review one flag as Referred to ACB.

**Expected result:** Each flag states the evidence; the reviewed flag shows its outcome and a FLAG_REVIEWED block is written.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-14 Tamper detection

| Module | Sign in as | Channel |
| --- | --- | --- |
| Ledger | System administrator, then NAO auditor | Web |

**Steps**

1. As administrator, open a project with a contract and run the tamper demo.
2. As NAO auditor, open Ledger and verify, choose Verify one record, type Contract and the contract number.

**Expected result:** The record shows MISMATCH between its current and anchored fingerprints; the chain itself still verifies.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-15 Capture, finalise and verify a document

| Module | Sign in as | Channel |
| --- | --- | --- |
| EDMS | Records officer | Web or mobile |

**Steps**

1. Capture a document with a small file attached.
2. Finalise it.
3. Use Verify a document with the same file, then with a different file.

**Expected result:** The same file is confirmed authentic with its ledger block; the different file is reported as not in the register.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-16 Project workspace with an expert

| Module | Sign in as | Channel |
| --- | --- | --- |
| Collaboration | Director of Planning and Development, then Expert / scholar | Web |

**Steps**

1. Open a project workspace and invite the Expert / scholar.
2. As the expert, post an Expert review.
3. As DPD, post a Decision.

**Expected result:** Posts appear with names and times; the Decision is saved as a final EDMS record.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-17 Anonymous fraud report by USSD

| Module | Sign in as | Channel |
| --- | --- | --- |
| Grievances | Citizen | USSD simulator |

**Steps**

1. Open the USSD simulator and dial the code.
2. Choose Report a problem, pick a constituency and Corruption or fraud, and type the details.
3. Sign in to the web as ACB investigator and open Grievances.

**Expected result:** The USSD reply gives a GRV number; the case is visible to the ACB investigator and routed to Internal Audit and ACB.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-18 Track a project and check a payment

| Module | Sign in as | Channel |
| --- | --- | --- |
| USSD | Citizen | USSD simulator |

**Steps**

1. Dial the code, choose Track a project and enter a project number from the Projects page.
2. Choose Verify a payment and enter a bank reference from a paid voucher.

**Expected result:** The status, budget, paid amount and progress are shown; the payment is confirmed with its amount.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-19 National, regional and council drill-down

| Module | Sign in as | Channel |
| --- | --- | --- |
| Dashboards | MoLGUC manager | Web |

**Steps**

1. Open Dashboard at national level.
2. Choose Northern Region, then select Karonga on the council table.
3. Open a red project from the council table.

**Expected result:** Figures change with the level; councils with open flags are highlighted; the drill-down reaches the project and its flags.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-20 Council finances and PSIP overlap

| Module | Sign in as | Channel |
| --- | --- | --- |
| PSIP and revenue | Director of Planning and Development | Web |

**Steps**

1. Open PSIP and council revenue.
2. Open Karonga.

**Expected result:** Monthly own-source revenue against target, transfers and PSIP projects are shown, with any CDF overlap flagged.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-21 Public transparency and verification

| Module | Sign in as | Channel |
| --- | --- | --- |
| Public portal | None (public) | Web |

**Steps**

1. From the sign-in page open the Local Government and CDF Public Portal.
2. Search for Karonga and choose Verify on a project.

**Expected result:** Budget, contractor, paid amount, progress and a ledger match are shown without signing in.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-22 Install and work offline

| Module | Sign in as | Channel |
| --- | --- | --- |
| Mobile | Works engineer | Mobile app |

**Steps**

1. Open the mobile app on a phone and add it to the home screen.
2. Turn on flight mode and record an inspection.
3. Turn flight mode off.

**Expected result:** The app opens offline; in local mode the record is kept on the device; in server mode it is queued and synced when back online.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-23 Role and scope restrictions

| Module | Sign in as | Channel |
| --- | --- | --- |
| Access control | Contractor | Web |

**Steps**

1. Sign in as Contractor and open Projects and Procurement.
2. Open a project that belongs to another contractor.

**Expected result:** The contractor sees only open tenders and their own contracts and cannot approve or pay anything.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-24 Server persistence and server-side ledger check

| Module | Sign in as | Channel |
| --- | --- | --- |
| Server mode | System administrator | Apache or Docker install |

**Steps**

1. Install on XAMPP or Docker using docs/INSTALL.md.
2. Approve a project in one browser and reload in another.
3. Open Ledger and choose Verify on the server.

**Expected result:** The change is visible in both browsers and the PHP server confirms the chain.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-25 Capture a community need with a web form

| Module | Sign in as | Channel |
| --- | --- | --- |
| Data capture | VDC secretary | Web |

**Steps**

1. Open Data capture and choose Fill in on CDF-F01 Community need.
2. Leave What is needed empty and save.
3. Fill every required field and save.

**Expected result:** The first save is refused and the missing field is marked; the second creates a need with channel Web form, an SMS to the phone given and a NEED_SUBMITTED ledger block.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-26 Scan a filled paper form

| Module | Sign in as | Channel |
| --- | --- | --- |
| Data capture | VDC secretary (then Works engineer) | Web or mobile app |

**Steps**

1. Open Data capture, choose Print blank on CDF-F01 and fill the printed form by hand in capital letters (or use the filled sample in the scan dialog).
2. Choose Scan paper and photograph the page.
3. Check the review form: each field shows read, check or missing; correct anything marked and confirm.
4. As Works engineer, scan a CDF-F03 site inspection form for an active Karonga contract.

**Expected result:** The form code is detected, fields are filled from the page, nothing is saved before confirmation, and after confirmation the record is created and the scanned page is filed in the EDMS as Paper form evidence with its fingerprint and OCR text.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-27 Scan offline and read later

| Module | Sign in as | Channel |
| --- | --- | --- |
| Data capture | Works engineer | Mobile app |

**Steps**

1. Open the mobile app once online, then choose Scan / forms and Prepare scanning for offline use.
2. Turn on flight mode, scan a paper form and save it.
3. Repeat on a device where OCR was never prepared: choose Save scan and read later; then go online and choose Read now under Scans waiting.

**Expected result:** With OCR prepared the form is read without a network. Without OCR the scan is kept on the device and is read and reviewed later.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-28 Import needs from CSV

| Module | Sign in as | Channel |
| --- | --- | --- |
| Data capture | VDC secretary | Web |

**Steps**

1. Open Import CSV on CDF-F01 and download the template.
2. Add three rows, one with an unknown constituency.
3. Import the file.

**Expected result:** Two rows are saved with channel CSV import and the bad row is listed with its row number and reason.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-29 Digitise records by section and sector

| Module | Sign in as | Channel |
| --- | --- | --- |
| EDMS | Records officer | Mobile app |

**Steps**

1. In the mobile app choose Scan / forms, then Digitise council records.
2. Choose section Education and sector Education, and photograph three pages of a paper file.
3. Give the record a title and paper file reference and confirm.
4. On an existing record choose Add pages, then New version.
5. In the web EDMS filter by section and sector and open Records by council section and sector.

**Expected result:** The record is filed under Education / Education with 3 pages; adding pages and a new version re-anchors it, the ledger still matches, earlier versions stay in its history, and the matrix counts records and pages per section and sector.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-30 Controls apply to captured data

| Module | Sign in as | Channel |
| --- | --- | --- |
| Data capture | Citizen, then CDF Committee chair | Web |

**Steps**

1. As Citizen open Data capture: only the need and complaint forms are offered.
2. As CDF Committee chair capture a CDF-F07 project proposal without the ranking minutes reference, then with a cost above the ceiling.
3. As Finance officer scan a CDF-F05 invoice for a certificate that NLGFC has not released.

**Expected result:** Each attempt is refused with the reason: missing minutes, ceiling control, Gate C. A valid proposal is created as Proposed and waits for appraisal.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-31 National indicator dashboard and drill-down

| Module | Sign in as | Channel |
| --- | --- | --- |
| Development indicators | MoLGUC manager | Web |

**Steps**

1. Open Development indicators.
2. Switch between National, Southern Region and Karonga.
3. Open MIP-1 5.1.1.2 Functional ADCs and VDCs, then choose a council in the league table.
4. Open LG-CDF-01 for Karonga and look at the constituency chart.

**Expected result:** Each indicator shows its MIP-1 or SDG code, source, three years, the 2030 target and an on-track rating; council values roll up to region and nation; system indicators show constituency values.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-32 Report, validate, approve and accept a council indicator

| Module | Sign in as | Channel |
| --- | --- | --- |
| Development indicators | M&E officer, DPD, Controlling Officer, then MoLGUC manager | Web |

**Steps**

1. As M&E officer open My approvals and act on a Draft indicator; try 140%, then enter 78 with evidence.
2. As DPD validate it (tick the evidence check).
3. As Controlling Officer approve it.
4. As MoLGUC accept it from the reporting desk.

**Expected result:** 140% is refused; each step only works for its role and in order; approval writes an INDICATOR_APPROVED block; the national figure and completeness update after acceptance.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-33 Data-quality flag on an indicator jump

| Module | Sign in as | Channel |
| --- | --- | --- |
| Development indicators | Internal auditor, then MoLGUC manager | Web |

**Steps**

1. Open AI red flags and find R17 for Dedza water (IV-01-DED-2627).
2. As MoLGUC return the value with a reason.

**Expected result:** R17 explains the fall from about 90% to 39%; after the return the flag closes and the council M&E officer is alerted.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-34 Publish national figures to the NPC MIP-1 dashboard

| Module | Sign in as | Channel |
| --- | --- | --- |
| Development indicators | MoLGUC manager | Web |

**Steps**

1. Open Development indicators and choose Publish national figures.
2. Open NRB, UBR and DoDMA links, Agreements and log.

**Expected result:** An NPC indicators.push exchange lists 15 aggregates with completeness and no personal data, and verifies on the ledger.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-35 Verify bursary beneficiaries with NRB

| Module | Sign in as | Channel |
| --- | --- | --- |
| NRB link | Records officer | Web |

**Steps**

1. Open NRB, UBR and DoDMA links, NRB identity.
2. Use Verify a national ID with a test ID from the note; first without ticking consent, then with consent; then with a wrong name.
3. Run Verify all pending bursary beneficiaries for Karonga.

**Expected result:** No check without consent; Match, then No match; the ID number is not kept; pending beneficiaries are checked in one logged exchange and LG-CDF-03 rises.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-36 Two-way social registry link

| Module | Sign in as | Channel |
| --- | --- | --- |
| UBR link | DPD, Finance officer, Point of Service operator | Web |

**Steps**

1. As DPD pull council figures from UBR.
2. On a verified beneficiary choose Get household poverty band; try it on BUR-00013 (failed NRB).
3. As Finance officer send bursary awards to the UBR programme register.
4. As Point of Service operator refer a household update (HH-KAR-004512, Disability).

**Expected result:** Only Karonga totals refresh; the band is refused until NRB verification; awards go by token without names; the referral is logged as awaiting UBR validation and the free-text note is not sent.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-37 Disaster events, hazard zones and damage reports

| Module | Sign in as | Channel |
| --- | --- | --- |
| DoDMA link | DPD, then Works engineer | Web |

**Steps**

1. As DPD choose Get new disaster events from DoDMA.
2. Open the Karonga project flagged R15 (high-risk flood zone) and record resilience measures as Works engineer.
3. Report flood damage on it against DRMIS-SIM-2026-041.
4. Share the CDF asset register with DoDMA.

**Expected result:** Two new events arrive and councils are alerted; R15 clears and LG-DRM-02 rises; the damage and asset exchanges are logged and anchored; LG-DRM-01 adds the new households.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-38 Agreements control every exchange

| Module | Sign in as | Channel |
| --- | --- | --- |
| Data protection | System administrator | Web |

**Steps**

1. Open Agreements and log and read DSA-NRB.
2. Suspend DSA-NRB with a reason, then try an NRB check as Records officer.
3. Reinstate it.

**Expected result:** Each agreement shows legal basis, purposes, fields each way, retention and DPIA; while suspended every NRB exchange is refused; the change is logged.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

### UAT-39 National indicators and projects of interest on the public portal

| Module | Sign in as | Channel |
| --- | --- | --- |
| Public portal | None (public), then MoLGUC manager | Web |

**Steps**

1. Open the Local Government and CDF Public Portal from the sign-in page.
2. Read the national development indicators and open one to see each council.
3. Open Verify on a project of interest.
4. As MoLGUC manager open a project and choose Show on the public portal as a project of interest; reopen the portal.

**Expected result:** The portal shows the Ministry title, national indicator tiles with status (only accepted or system-calculated values), council bars per indicator, and project cards with progress, budget and payments; the newly featured project appears.

**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________

## 9. Sign-off

| Role | Name | Signature | Date |
| --- | --- | --- | --- |
| MoLGUC business owner | | | |
| NLGFC | | | |
| Pilot council (Controlling Officer) | | | |
| Internal Audit | | | |
| Project manager | | | |
