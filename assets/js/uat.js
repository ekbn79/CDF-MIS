/* UAT test scripts (shown on the UAT page and exported to docs/UAT_Test_Scripts.md) and an
   automated self-test that runs the full SoP lifecycle on a copy of the data. */
(function (root) {
  var CDF = root.CDF, E = CDF.E;
  var UAT = CDF.UAT = {};
  UAT.cases = [
    { id: 'UAT-01', module: 'Community needs', role: 'Citizen (or Point of Service operator)', channel: 'Web or mobile', title: 'Submit a community need', steps: ['Open My approvals or Projects and choose Submit a community need.', 'Pick a Karonga constituency, sector Water, describe the need, enter a phone number.', 'Confirm.'], expected: 'A NEED number is shown, an SMS acknowledgement appears in SMS and alerts, and a NEED_SUBMITTED block appears on the ledger.' },
    { id: 'UAT-02', module: 'Community needs', role: 'VDC secretary', title: 'Rank a need with meeting minutes', steps: ['Open My approvals.', 'Act on Rank need with VDC/ADC minutes for the need from UAT-01.', 'Enter rank 1 and the minutes reference.'], expected: 'The need status becomes Ranked and it appears in the CDF Committee chair inbox.' },
    { id: 'UAT-03', module: 'Planning', role: 'CDF Committee chair', title: 'Create a proposal within the ceiling', steps: ['Act on Create project proposal for the ranked need.', 'Choose a standard design and quantity 1.', 'Repeat with a quantity large enough to exceed MWK 3 billion.'], expected: 'The first proposal is created with a CDF project number; the second is blocked by the ceiling control with the remaining amount shown.' },
    { id: 'UAT-04', module: 'Appraisal', role: 'Director of Planning and Development, then Works engineer', title: 'Technical appraisal with checklist', steps: ['As DPD, start appraisal on the new project.', 'Complete the appraisal but untick Site visited.', 'Complete it again with every box ticked.'], expected: 'The incomplete checklist is refused with the missing items named; the complete one sets the status to Appraised.' },
    { id: 'UAT-05', module: 'Control gates', role: 'Procurement officer (PDU)', title: 'Gate A blocks procurement before approval', steps: ['Open an Appraised project.', 'Expand Blocked steps for your role.'], expected: 'Open procurement case is listed as blocked: Project must be approved (Gate A).' },
    { id: 'UAT-06', module: 'Approval', role: 'Controlling Officer (DC)', title: 'Approve a project with e-signature', steps: ['Open My approvals and act on Approve project.', 'Sign and confirm.'], expected: 'Status Approved, a project workspace is created, an SMS goes to the community, and PROJECT_APPROVED is anchored.' },
    { id: 'UAT-07', module: 'Procurement', role: 'PDU, then Contractor, then IPDC chair', title: 'Tender, sealed bids, opening and award', steps: ['As PDU, open a procurement case; note the method set by the threshold.', 'As Contractor, submit a bid from Procurement.', 'As PDU, add simulated bids and open bids.', 'As IPDC, evaluate without ticking the conflict-of-interest declaration, then with it, and approve the award.'], expected: 'Bids show as sealed until opening; evaluation is refused without the declaration; award drafts a contract and texts the winner.' },
    { id: 'UAT-08', module: 'Control gates', role: 'NLGFC desk officer', title: 'Gate B: release needs a signed contract', steps: ['As Controlling Officer, sign the draft contract with a 30% advance.', 'As NLGFC, approve the advance release.'], expected: 'The advance is capped at 20%; on release an advance payment is recorded and the project moves to In progress.' },
    { id: 'UAT-09', module: 'Site supervision', role: 'Works engineer', channel: 'Mobile app', title: 'Inspection with GPS and photo', steps: ['In the mobile app choose Inspect a site and select the contract.', 'Take or attach a photo, use GPS or the default coordinates, enter progress 40%.', 'Repeat with coordinates 2 km away.'], expected: 'Both inspections are saved with a photo fingerprint; the second shows the distance and raises an R6 geofence flag.' },
    { id: 'UAT-10', module: 'Control gates', role: 'Works engineer, PMC chairperson, Director of Public Works', title: 'Gate C: certificate needs a recent inspection and three signatures', steps: ['Raise a works certificate for 40%.', 'As PMC, sign with the community confirmation.', 'As DPW, approve.'], expected: 'Certificate moves Engineer signed, PMC signed, Approved; a certificate release request is sent to NLGFC.' },
    { id: 'UAT-11', module: 'Payments', role: 'Finance officer, Internal auditor, Controlling Officer', title: 'Three-way match, pre-audit and payment', steps: ['After NLGFC releases, create a voucher with an invoice 5% above the certificate.', 'Create it again with the exact amount.', 'Pre-audit, approve and record the IFMIS confirmation.'], expected: 'The mismatched invoice is refused; the matched voucher is paid with a bank reference, and SMS go to the community and contractor.' },
    { id: 'UAT-12', module: 'Completion', role: 'Works engineer', title: 'Gate D: completion needs 100% and handover', steps: ['Try Complete and hand over on a project with less than 100% inspected.', 'Record a 100% inspection, then complete with the handover box ticked.'], expected: 'The first attempt is blocked; the second sets Completed and anchors PROJECT_COMPLETED.' },
    { id: 'UAT-13', module: 'AI integrity', role: 'Internal auditor', title: 'Triage AI red flags', steps: ['Open AI red flags.', 'Open the R4 linked-bidders and R13 evaluator-conflict flags and follow the record links.', 'Review one flag as Referred to ACB.'], expected: 'Each flag states the evidence; the reviewed flag shows its outcome and a FLAG_REVIEWED block is written.' },
    { id: 'UAT-14', module: 'Ledger', role: 'System administrator, then NAO auditor', title: 'Tamper detection', steps: ['As administrator, open a project with a contract and run the tamper demo.', 'As NAO auditor, open Ledger and verify, choose Verify one record, type Contract and the contract number.'], expected: 'The record shows MISMATCH between its current and anchored fingerprints; the chain itself still verifies.' },
    { id: 'UAT-15', module: 'EDMS', role: 'Records officer', channel: 'Web or mobile', title: 'Capture, finalise and verify a document', steps: ['Capture a document with a small file attached.', 'Finalise it.', 'Use Verify a document with the same file, then with a different file.'], expected: 'The same file is confirmed authentic with its ledger block; the different file is reported as not in the register.' },
    { id: 'UAT-16', module: 'Collaboration', role: 'Director of Planning and Development, then Expert / scholar', title: 'Project workspace with an expert', steps: ['Open a project workspace and invite the Expert / scholar.', 'As the expert, post an Expert review.', 'As DPD, post a Decision.'], expected: 'Posts appear with names and times; the Decision is saved as a final EDMS record.' },
    { id: 'UAT-17', module: 'Grievances', role: 'Citizen', channel: 'USSD simulator', title: 'Anonymous fraud report by USSD', steps: ['Open the USSD simulator and dial the code.', 'Choose Report a problem, pick a constituency and Corruption or fraud, and type the details.', 'Sign in to the web as ACB investigator and open Grievances.'], expected: 'The USSD reply gives a GRV number; the case is visible to the ACB investigator and routed to Internal Audit and ACB.' },
    { id: 'UAT-18', module: 'USSD', role: 'Citizen', channel: 'USSD simulator', title: 'Track a project and check a payment', steps: ['Dial the code, choose Track a project and enter a project number from the Projects page.', 'Choose Verify a payment and enter a bank reference from a paid voucher.'], expected: 'The status, budget, paid amount and progress are shown; the payment is confirmed with its amount.' },
    { id: 'UAT-19', module: 'Dashboards', role: 'MoLGUC manager', title: 'National, regional and council drill-down', steps: ['Open Dashboard at national level.', 'Choose Northern Region, then select Karonga on the council table.', 'Open a red project from the council table.'], expected: 'Figures change with the level; councils with open flags are highlighted; the drill-down reaches the project and its flags.' },
    { id: 'UAT-20', module: 'PSIP and revenue', role: 'Director of Planning and Development', title: 'Council finances and PSIP overlap', steps: ['Open PSIP and council revenue.', 'Open Karonga.'], expected: 'Monthly own-source revenue against target, transfers and PSIP projects are shown, with any CDF overlap flagged.' },
    { id: 'UAT-21', module: 'Public portal', role: 'None (public)', title: 'Public transparency and verification', steps: ['From the sign-in page open the Public portal.', 'Search for Karonga and choose Verify on a project.'], expected: 'Budget, contractor, paid amount, progress and a ledger match are shown without signing in.' },
    { id: 'UAT-22', module: 'Mobile', role: 'Works engineer', channel: 'Mobile app', title: 'Install and work offline', steps: ['Open the mobile app on a phone and add it to the home screen.', 'Turn on flight mode and record an inspection.', 'Turn flight mode off.'], expected: 'The app opens offline; in local mode the record is kept on the device; in server mode it is queued and synced when back online.' },
    { id: 'UAT-23', module: 'Access control', role: 'Contractor', title: 'Role and scope restrictions', steps: ['Sign in as Contractor and open Projects and Procurement.', 'Open a project that belongs to another contractor.'], expected: 'The contractor sees only open tenders and their own contracts and cannot approve or pay anything.' },
    { id: 'UAT-24', module: 'Server mode', role: 'System administrator', channel: 'Apache or Docker install', title: 'Server persistence and server-side ledger check', steps: ['Install on XAMPP or Docker using docs/INSTALL.md.', 'Approve a project in one browser and reload in another.', 'Open Ledger and choose Verify on the server.'], expected: 'The change is visible in both browsers and the PHP server confirms the chain.' },
    { id: 'UAT-25', module: 'Data capture', role: 'VDC secretary', channel: 'Web', title: 'Capture a community need with a web form', steps: ['Open Data capture and choose Fill in on CDF-F01 Community need.', 'Leave What is needed empty and save.', 'Fill every required field and save.'], expected: 'The first save is refused and the missing field is marked; the second creates a need with channel Web form, an SMS to the phone given and a NEED_SUBMITTED ledger block.' },
    { id: 'UAT-26', module: 'Data capture', role: 'VDC secretary (then Works engineer)', channel: 'Web or mobile app', title: 'Scan a filled paper form', steps: ['Open Data capture, choose Print blank on CDF-F01 and fill the printed form by hand in capital letters (or use the filled sample in the scan dialog).', 'Choose Scan paper and photograph the page.', 'Check the review form: each field shows read, check or missing; correct anything marked and confirm.', 'As Works engineer, scan a CDF-F03 site inspection form for an active Karonga contract.'], expected: 'The form code is detected, fields are filled from the page, nothing is saved before confirmation, and after confirmation the record is created and the scanned page is filed in the EDMS as Paper form evidence with its fingerprint and OCR text.' },
    { id: 'UAT-27', module: 'Data capture', role: 'Works engineer', channel: 'Mobile app', title: 'Scan offline and read later', steps: ['Open the mobile app once online, then choose Scan / forms and Prepare scanning for offline use.', 'Turn on flight mode, scan a paper form and save it.', 'Repeat on a device where OCR was never prepared: choose Save scan and read later; then go online and choose Read now under Scans waiting.'], expected: 'With OCR prepared the form is read without a network. Without OCR the scan is kept on the device and is read and reviewed later.' },
    { id: 'UAT-28', module: 'Data capture', role: 'VDC secretary', channel: 'Web', title: 'Import needs from CSV', steps: ['Open Import CSV on CDF-F01 and download the template.', 'Add three rows, one with an unknown constituency.', 'Import the file.'], expected: 'Two rows are saved with channel CSV import and the bad row is listed with its row number and reason.' },
    { id: 'UAT-29', module: 'EDMS', role: 'Records officer', channel: 'Mobile app', title: 'Digitise records by section and sector', steps: ['In the mobile app choose Scan / forms, then Digitise council records.', 'Choose section Education and sector Education, and photograph three pages of a paper file.', 'Give the record a title and paper file reference and confirm.', 'On an existing record choose Add pages, then New version.', 'In the web EDMS filter by section and sector and open Records by council section and sector.'], expected: 'The record is filed under Education / Education with 3 pages; adding pages and a new version re-anchors it, the ledger still matches, earlier versions stay in its history, and the matrix counts records and pages per section and sector.' },
    { id: 'UAT-30', module: 'Data capture', role: 'Citizen, then CDF Committee chair', channel: 'Web', title: 'Controls apply to captured data', steps: ['As Citizen open Data capture: only the need and complaint forms are offered.', 'As CDF Committee chair capture a CDF-F07 project proposal without the ranking minutes reference, then with a cost above the ceiling.', 'As Finance officer scan a CDF-F05 invoice for a certificate that NLGFC has not released.'], expected: 'Each attempt is refused with the reason: missing minutes, ceiling control, Gate C. A valid proposal is created as Proposed and waits for appraisal.' }
  ];
  var KEY = 'cdf-lgmis.uat';
  function ls() { try { return root.localStorage; } catch (e) { return null; } }
  var mem = {};
  UAT.results = function () { var l = ls(); try { return l ? JSON.parse(l.getItem(KEY) || '{}') : mem; } catch (e) { return mem; } };
  UAT.save = function (id, patch) { var r = UAT.results(); r[id] = Object.assign(r[id] || {}, patch, { d: new Date().toISOString().slice(0, 16).replace('T', ' ') }); var l = ls(); try { if (l) l.setItem(KEY, JSON.stringify(r)); else mem = r; } catch (e) { mem = r; } };

  /* Automated self-test: runs on a deep copy and restores the live data afterwards. */
  UAT.selfTest = function () {
    var live = E.st, seq = E.seq, lines = [];
    function t(ok, msg) { lines.push([!!ok, msg]); }
    try {
      E.load(JSON.parse(JSON.stringify(live))); E.seq = {};
      var st = E.st, U = E.util, adm = function (role) { return { id: 'test-' + role, role: role, scope: 'KAR', title: 'Test ' + role, personId: null }; };
      var r = E.perform('need.submit', null, { constituencyId: 'KAR-01', sector: 'Water', description: 'Self-test borehole for Uliwa', beneficiaries: 900, phone: '+265 990000001' }, adm('citizen'));
      t(r.ok, 'Need submitted: ' + r.msg); var nid = r.msg.match(/NEED-\d+/)[0];
      t(!E.perform('need.convert', nid, { designId: 'D-BORE', qty: 1 }, adm('cdfc')).ok, 'Proposal blocked until the need is ranked');
      E.perform('need.rank', nid, { rank: 1, minutes: 'test' }, adm('vdc'));
      t(!E.perform('need.convert', nid, { designId: 'D-ROAD', qty: 60 }, adm('cdfc')).ok, 'Ceiling control blocks a MWK 4.8 bn proposal');
      r = E.perform('need.convert', nid, { title: 'Self-test borehole', designId: 'D-BORE', qty: 1 }, adm('cdfc')); t(r.ok, 'Proposal within ceiling created');
      var pid = st.needs[nid].projectId;
      t(!E.perform('project.openProcurement', pid, {}, adm('pdu')).ok, 'Gate A: procurement blocked before approval');
      t(!E.perform('project.approve', pid, { sign: true }, adm('dpd')).ok, 'Role check: DPD cannot approve');
      E.perform('project.startAppraisal', pid, {}, adm('dpd'));
      t(!E.perform('project.appraise', pid, { site: false, ddp: true, design: true, om: true }, adm('engineer')).ok, 'Incomplete appraisal checklist refused');
      t(E.perform('project.appraise', pid, { site: 1, ddp: 1, design: 1, om: 1, ess: 'C', boqTotal: 12000000 }, adm('engineer')).ok, 'Appraisal complete');
      t(E.perform('project.approve', pid, { sign: true }, adm('co')).ok, 'Controlling Officer approves (Gate A passed)');
      t(E.perform('project.openProcurement', pid, {}, adm('pdu')).ok, 'Procurement case opened');
      var cs = E.caseOf(pid);
      t(cs.method === 'Request for quotations', 'Threshold sets method: ' + cs.method);
      ['SUP030', 'SUP031', 'SUP032'].forEach(function (s, i) { E.perform('case.bid', cs.id, { supplierId: s, amount: 11000000 + i * 300000 }, adm('pdu')); });
      t(!E.perform('case.bid', cs.id, { supplierId: 'SUP030', amount: 1 }, adm('pdu')).ok, 'Second bid from the same supplier refused');
      E.perform('case.open', cs.id, {}, adm('pdu'));
      t(!E.perform('case.evaluate', cs.id, { coi: false }, adm('ipdc')).ok, 'Evaluation refused without conflict-of-interest declaration');
      E.perform('case.evaluate', cs.id, { coi: true, winnerId: 'SUP030' }, adm('ipdc'));
      t(E.perform('case.award', cs.id, {}, adm('ipdc')).ok, 'Award approved and contract drafted');
      var k = E.contractOf(pid), adv = null;
      t(!E.perform('inspection.submit', k.id, { progress: 10 }, adm('engineer')).ok, 'Inspection refused on an unsigned contract');
      E.perform('contract.sign', k.id, { sign: true, advPct: 35 }, adm('co'));
      adv = E.relOf(pid).filter(function (x) { return x.kind === 'Advance'; })[0];
      t(adv && adv.amount === Math.round(k.value * 0.2), 'Advance capped at 20% of contract value');
      t(E.perform('release.approve', adv.id, {}, adm('nlgfc')).ok, 'Gate B: advance released after signature');
      t(!E.perform('certificate.raise', k.id, { cumulativePct: 50 }, adm('engineer')).ok, 'Gate C: certificate refused without an inspection');
      E.perform('inspection.submit', k.id, { progress: 50, lat: E.proj(pid).lat, lng: E.proj(pid).lng }, adm('engineer'));
      E.perform('inspection.submit', k.id, { progress: 50, lat: E.proj(pid).lat + 0.02, lng: E.proj(pid).lng }, adm('engineer'));
      t(E.perform('certificate.raise', k.id, { cumulativePct: 50 }, adm('engineer')).ok, 'Certificate raised after inspection');
      var c = E.certsOf(k.id)[0];
      t(!E.perform('certificate.approve', c.id, {}, adm('dpw')).ok, 'DPW cannot approve before the PMC signs');
      E.perform('certificate.pmcSign', c.id, { ok: true }, adm('pmc')); E.perform('certificate.approve', c.id, {}, adm('dpw'));
      t(!E.perform('payment.create', c.id, { invoiceAmount: c.amount }, adm('finance')).ok, 'Payment refused before the NLGFC release');
      var rel = E.relOf(pid).filter(function (x) { return x.certificateId === c.id; })[0]; E.perform('release.approve', rel.id, {}, adm('nlgfc'));
      t(!E.perform('payment.create', c.id, { invoiceNo: 'T1', invoiceAmount: Math.round(c.amount * 1.05) }, adm('finance')).ok, 'Three-way match refuses a 5% higher invoice');
      t(E.perform('payment.create', c.id, { invoiceNo: 'T1', invoiceAmount: c.amount }, adm('finance')).ok, 'Three-way match passes');
      var pv = E.paysOf(k.id).filter(function (x) { return x.certificateId === c.id; })[0];
      E.perform('payment.preaudit', pv.id, { ok: true }, adm('auditor')); E.perform('payment.approve', pv.id, { sign: true }, adm('co'));
      t(E.perform('payment.confirm', pv.id, {}, adm('finance')).ok && st.payments[pv.id].status === 'Paid', 'Payment confirmed with bank reference');
      t(!E.perform('project.complete', pid, { handover: true }, adm('engineer')).ok, 'Gate D: completion refused at 50%');
      E.perform('inspection.submit', k.id, { progress: 100, lat: E.proj(pid).lat, lng: E.proj(pid).lng }, adm('engineer'));
      t(E.perform('project.complete', pid, { handover: true, socialAudit: 5 }, adm('engineer')).ok, 'Project completed at 100% with handover');
      t(E.flags().some(function (f) { return f.rule === 'R6' && f.refs.indexOf(pid) >= 0; }), 'AI rule R6 flags an inspection 2 km from site');
      t(E.verifyChain().ok, 'Ledger chain verifies (' + st.ledger.length + ' blocks)');
      t(E.verifyRecord('Contract', k.id).ok === true, 'Contract matches its anchored fingerprint');
      st.contracts[k.id].value += 1;
      t(E.verifyRecord('Contract', k.id).ok === false, 'Tampering with the contract value is detected');
      var b = st.ledger[5]; b.dh = b.dh.replace(/^./, b.dh[0] === 'a' ? 'b' : 'a');
      t(!E.verifyChain().ok, 'Tampering with a ledger block breaks the chain');
    } catch (e) { t(false, 'Unexpected error: ' + e.message); }
    finally { E.load(live); E.seq = seq; }
    var passed = lines.filter(function (l) { return l[0]; }).length;
    return { passed: passed, failed: lines.length - passed, lines: lines };
  };
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
