# National development indicators and the NRB, UBR and DoDMA links

This note describes what the prototype simulates and the interface each production link needs. Facts about the partner systems were checked in December 2026 against public sources (listed at the end); confirm technical details with each institution before building.

## 1. What the partner systems are today

| Partner | System | What it exposes (public sources) | Status |
| --- | --- | --- | --- |
| National Registration Bureau (NRB), Ministry of Homeland Security | National Registration and Identification System (NRIS) | Identity Verification and Authentication service: online face and fingerprint verification through the NRB verification gateway, and offline checks of the digitally signed QR code on the ID card. Digital ID wallet on Hyperledger Indy. | About 12.5 million people aged 16+ enrolled (2025). Banks (RBM directive) and Airtel and TNM (MACRA directive) integrating; 5 institutions piloting online biometric verification (2025). No public API documentation: access is by agreement with NRB. |
| Ministry of Finance and Economic Affairs (social protection), with district councils | Unified Beneficiary Registry (UBR), upgraded as the Malawi Social Registry (MSR) | Household social registry used to target programmes; new platform has a real-time NRB verification module. | Over 4 million household records (75%) linked to the national ID by September 2025. Data sharing by agreement. |
| Department of Disaster Management Affairs (DoDMA), OPC | Disaster Risk Management Information System (DRMIS) | Offline field reporting by civil protection committees, central consolidation, dashboards used at the Emergency Operations Centre; standardised reporting for partner interoperability. | In use in 13 councils; used for cyclones Jude and Chido (2025); predictive analytics planned. |
| National Planning Commission (NPC) | MIP-1 dashboard and indicator data warehouse | MIP-1 and SDG progress tracking; indicator definitions in the MIP-1 Indicator Handbook. | Reporting through data clinics and Pillar and Enabler Coordination Groups. No public API. |

Malawi has no national interoperability layer in production yet; the e-Government Department and UNDP IDT4M are developing data exchange standards (2025). The design therefore puts all links behind the CDF-LGMIS integration layer so that it can move onto a national exchange (X-Road style) when one exists.

## 2. One gate for every exchange

`CDF.National.exchange(partner, operation, payload, options)` in `assets/js/national.js`:

1. Finds the data sharing agreement (DSA) for the partner; refuses if none, suspended or expired.
2. Refuses an operation the DSA does not list (purpose limitation) and any field outside the operation's whitelist (data minimisation).
3. Logs the exchange (who, when, partner, operation, direction, purpose, fields, count, consent reference) in `exchanges`.
4. Anchors a `DATA_EXCHANGE` block on the ledger with a fingerprint of the metadata and of the payload (ID numbers withheld before hashing).

Data Protection Act 2024 points built in: lawful basis and purposes named in each DSA; notice and consent reference recorded for every identity check; NRB returns match or no match and the MIS keeps only an NRB token or salted hash, never the ID number, photo or fingerprints; UBR shares a poverty band or council totals, never household rosters; DSAs carry retention and DPIA references; an agreement can be suspended at once (for example after a breach, which must be notified to MACRA within 72 hours).

## 3. Operations (production contracts to agree)

| DSA | Operation | Direction | Fields | Used by |
| --- | --- | --- | --- | --- |
| DSA-NRB | verify | out | nid, name, dateOfBirth, purpose, consentRef | Records officer, Finance, DPD, Point of Service |
| DSA-NRB | verifyToken | out | token, name, purpose, consentRef | Bursary batch checks |
| DSA-NRB | result | in | match, lifeStatus, token, txnRef | |
| DSA-UBR | household.lookup | in | povertyBand, programmes, nidLinked | Bursary targeting |
| DSA-UBR | stats.pull | in | households, ultraPoorPct, nidLinkedPct | Council planning, indicator LG-SP-01 |
| DSA-UBR | enrolment.push | out | token, programme, amount, period, councilId | Avoid double benefits |
| DSA-UBR | update.referral | out | hhId, changeType, councilId | Point of Service, social welfare |
| DSA-DODMA | events.pull | in | eventId, hazard, councils, householdsAffected, damage, location, status | Recovery planning, LG-DRM-01 |
| DSA-DODMA | hazards.pull | in | zoneId, hazard, location, radius, level | Appraisal, AI rule R15, LG-DRM-02 |
| DSA-DODMA | damage.push | out | assetId, assetType, location, damageLevel, estimatedCost, councilId, eventId | Works engineer |
| DSA-DODMA | assets.push | out | assetId, assetType, location, status, value, councilId | Exposure mapping |
| DSA-NPC | indicators.push | out | indicatorCode, period, level, value, completeness | MoLGUC |
| DSA-NPC | milestones.pull | in | indicatorCode, year, value | National milestones |

Production transport: REST over mutual TLS with signed requests (or the national exchange when available), idempotency keys, retries with back-off through the message queue, and offline QR verification at Points of Service where there is no network.

## 4. National development indicators

16 indicators: 7 with MIP-1 Indicator Handbook codes (1.2.1.1, 3.2.1.4, 3.3.1.1, 5.1.1.2, 5.1.1.3, 5.3.1.4, 8.1.2.1), 2 SDG indicators (6.1.1, 7.1.1), 6 proposed local government indicators (LG-CDF-01 to 03, LG-SP-01, LG-DRM-01 and 02) and GNI per capita as a national milestone. Sources: System (calculated live from CDF-LGMIS), Council (reported), NRB, UBR, DoDMA, NPC. Targets marked "to confirm" must be agreed with NPC and MoLGUC.

Council workflow: Draft, Reported (M&E officer), Validated (DPD), Approved (Controlling Officer, anchored), Accepted (MoLGUC), then published to NPC. Rule R17 flags a value that moves more than 50% against last year. Roll-up: average weighted by constituencies, or sum for counts and hectares. Rating: progress against a straight line from the baseline to the 2030 target (on track at 90% of the expected change, slow at 50%).

## 5. Sources

- UNDP Malawi, IDT4M digital systems catalogue (April 2026) and quarterly progress report July to September 2025.
- Biometric Update, "Malawi nears full scale digital ID rollout" (May 2025).
- UNDP, "Tapping into digital for more effective disaster risk management in Malawi" (2022).
- NPC, MIP-1 Annual Progress Report 2023/24 and MIP-1 Indicator Handbook.
- Data Protection Act 2024 (MACRA is the Data Protection Authority).
