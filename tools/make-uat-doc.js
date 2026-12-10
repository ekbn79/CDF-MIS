/* Regenerates docs/UAT_Test_Scripts.md from assets/js/uat.js: node tools/make-uat-doc.js */
global.window = globalThis;
const fs = require('fs'), path = require('path');
['config', 'sha256', 'seed', 'engine', 'uat'].forEach(f => require(path.join(__dirname, '..', 'assets', 'js', f + '.js')));
const C = CDF.UAT.cases;
let md = `# CDF-LGMIS prototype: UAT plan and test scripts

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
Entry: site reachable; automated tests pass (\`node tests/run-tests.js\`); testers briefed. Exit: every script executed; no open Critical or High defects; Medium defects have an agreed fix date; sign-off by the MoLGUC business owner, NLGFC and a pilot council.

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
- \`node tests/run-tests.js\`: simulation, SoP gates, all AI rules, ledger, USSD, data capture, national indicators and the NRB, UBR and DoDMA links (160 checks).
- \`node tests/e2e.js <site>\`: opens every page for several roles on desktop and phone, the mobile app and the USSD simulator, and fails on any script error.
- \`tests/api-test.sh <server>\`: server mode API, concurrency, forged-block rejection, USSD gateway, database protection.
- In the web system: UAT test scripts > Run automated self-test (31 checks on a copy of the data).

## 8. Test scripts
`;
C.forEach(c => { md += `\n### ${c.id} ${c.title}\n\n| Module | Sign in as | Channel |\n| --- | --- | --- |\n| ${c.module} | ${c.role} | ${c.channel || 'Web'} |\n\n**Steps**\n\n${c.steps.map((s, i) => (i + 1) + '. ' + s).join('\n')}\n\n**Expected result:** ${c.expected}\n\n**Result:** Pass / Fail / Blocked  **Tester:** ________  **Date:** ________  **Defect no.:** ________\n`; });
md += `\n## 9. Sign-off\n\n| Role | Name | Signature | Date |\n| --- | --- | --- | --- |\n| MoLGUC business owner | | | |\n| NLGFC | | | |\n| Pilot council (Controlling Officer) | | | |\n| Internal Audit | | | |\n| Project manager | | | |\n`;
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'UAT_Test_Scripts.md'), md); console.log('docs/UAT_Test_Scripts.md: ' + C.length + ' scripts');
