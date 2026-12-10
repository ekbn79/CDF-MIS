/* Automated tests (Node 18+, no dependencies): node tests/run-tests.js
   Covers simulation, SoP gates, AI rules, ledger, USSD menus and data capture
   (web forms, scanned paper forms parsed from OCR text, CSV import), national development
   indicators and the NRB, UBR and DoDMA links. */
global.window = globalThis;
const path = require('path'), js = f => require(path.join(__dirname, '..', 'assets', 'js', f + '.js'));
['config', 'sha256', 'seed', 'engine', 'simulate', 'national', 'uat', 'ussd', 'forms'].forEach(js);
const E = CDF.E; let pass = 0, fail = 0;
function t(ok, msg) { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); }
(async () => {
  const crypto = require('crypto');
  t(sha256('abc') === crypto.createHash('sha256').update('abc').digest('hex'), 'SHA-256 matches Node crypto');
  t(sha256('Chichewa: Zikomo kwambiri, ŵ') === crypto.createHash('sha256').update('Chichewa: Zikomo kwambiri, ŵ').digest('hex'), 'SHA-256 handles UTF-8');
  let t0 = Date.now(); const A = CDF.build('2026-12-09'); const ms = Date.now() - t0;
  const B = CDF.build('2026-12-09');
  t(JSON.stringify(A.projects) === JSON.stringify(B.projects) && A.ledger.length === B.ledger.length, 'Simulation is deterministic for a seed date (' + ms + ' ms)');
  E.load(A); E.seq = {};
  t(Object.keys(A.councils).length === 35, '35 councils');
  t(Object.keys(A.constituencies).length === 229, '229 constituencies');
  t(Object.keys(A.projects).length > 300, Object.keys(A.projects).length + ' simulated projects');
  t(E.verifyChain().ok, 'Simulated ledger verifies (' + A.ledger.length + ' blocks)');
  const rules = {}; E.flags().forEach(f => rules[f.rule] = 1);
  ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R12', 'R13', 'R14', 'R15', 'R16', 'R17'].forEach(r => t(rules[r], 'AI rule ' + r + ' (' + E.RULES[r] + ') fires on the injected case'));
  const gateA = Object.values(A.projects).filter(p => ['In procurement', 'Contracted', 'In progress', 'Completed'].includes(p.status)).every(p => p.approvedOn);
  t(gateA, 'Every project past Gate A has an approval date');
  const gateC = Object.values(A.payments).filter(p => p.kind === 'Interim' && p.status === 'Paid').every(p => A.certificates[p.certificateId] && A.certificates[p.certificateId].signatures.length === 3);
  t(gateC, 'Every interim payment rests on a certificate with engineer, PMC and DPW signatures');
  const ceil = {}; Object.values(A.projects).forEach(p => ceil[p.constituencyId] = (ceil[p.constituencyId] || 0) + p.costEstimate);
  t(Object.values(ceil).every(v => v <= 3e9), 'No constituency exceeds its MWK 3 bn projects ceiling');
  ['u-vdc', 'u-cdfc', 'u-dpd', 'u-eng', 'u-pmc', 'u-pdu', 'u-ipdc', 'u-dpw', 'u-fin', 'u-ia', 'u-co', 'u-nlgfc', 'u-rec'].forEach(id => t(E.inbox(A.users[id]).length > 0, 'Demo user ' + id + ' has work waiting (' + E.inbox(A.users[id]).length + ')'));
  const st = CDF.UAT.selfTest(); st.lines.forEach(l => t(l[0], 'Self-test: ' + l[1]));
  t(E.verifyChain().ok && E.st === A, 'Self-test left live data untouched');
  const run = (k, id, f, u) => Promise.resolve(E.perform(k, id, f, u)), ph = '+265991000111';
  const r1 = await CDF.USSD.handle('', ph, run); t(/^CON CDF Malawi/.test(r1), 'USSD main menu');
  const pid = Object.keys(A.projects)[0]; t(/Status:/.test(await CDF.USSD.handle('1*' + pid, ph, run)), 'USSD track a project');
  const r3 = await CDF.USSD.handle('2*2*KAR*1*4*Asked for a bribe*1', ph, run); t(/^END Complaint GRV-\d+/.test(r3) && /ACB/.test(r3), 'USSD anonymous fraud report routed to ACB');
  const g = Object.values(E.st.grievances).pop(); t(g.anonymous && g.phone === '' && E.verifyRecord('Grievance', g.id).ok, 'Anonymous report stores no phone and is anchored');
  const ref = Object.values(A.payments).find(p => p.bankRef).bankRef; t(/MATCH/.test(await CDF.USSD.handle('5*' + ref, ph, run)), 'USSD payment verification matches ledger');

  // ---------- data capture: web forms, scanned paper forms (OCR text), CSV import ----------
  const F = CDF.Forms, U = id => A.users[id];
  const who = { 'need.submit': 'u-vdc', 'grievance.create': 'u-citizen', 'inspection.submit': 'u-eng', 'certificate.raise': 'u-eng', 'payment.create': 'u-fin', 'doc.upload': 'u-rec', 'project.propose': 'u-cdfc' };
  t(F.templates.length === 7 && F.templates.every(x => E.actions[x.action]), '7 capture forms, each mapped to an engine action');
  t(F.forUser(U('u-citizen')).map(x => x.code).join() === 'CDF-F01,CDF-F02' && F.forUser(U('u-nao')).length === 0, 'Forms offered follow the role (citizen 2, NAO auditor none)');
  // make sure a Karonga certificate is released, so the invoice form has something to pay
  const kc = Object.values(A.certificates).find(c => c.status === 'Approved' && c.councilId === 'KAR' && E.relOf(c.projectId).some(r => r.certificateId === c.id && r.status === 'Requested'));
  if (kc) E.perform('release.approve', E.relOf(kc.projectId).find(r => r.certificateId === kc.id).id, {}, U('u-nlgfc'));
  for (const tp of F.templates) {
    const user = U(who[tp.action]), text = F.paperLines(tp.code, F.sample(tp.code, user)).join('\n'), r = F.read(text);
    const blocks = A.ledger.length, res = await F.submit(r.code, r.raw, user, run, { channel: 'Scanned paper form' });
    t(r.code === tp.code && r.score === 100 && res.ok, 'Scan ' + tp.code + ' ' + tp.title + ': form detected, every field read, saved (' + res.msg + ')');
  }
  const noisy = 'GOVERNMENT 0F MALAWI - CDF-LGMIS\nFORM CDF-FO1 COMMUNITY NEED\n1. Constituencv: Karonga Centrai\n2, Sector; [ ] Education [x] Water [ ] Health\n3. What is needed: Borehole for\nKaporo market\n4. People who benefit: 1,2O0\n5. Phone for SMS updates: +265 99 l23 4567\nName and signature: ________';
  const nr = F.read(noisy);
  t(nr.code === 'CDF-F01' && nr.vals.constituencyId === 'KAR-05' && nr.vals.sector === 'Water' && nr.vals.beneficiaries === 1200 && nr.vals.description === 'Borehole for Kaporo market' && nr.vals.phone === '+265991234567', 'OCR noise corrected: misspelt labels, O for 0, l for 1, ticked box, two-line answer');
  t(nr.vals.constituencyId === 'KAR-05' && F.read('FORM CDF-F01\n1. Constituency: Karonga North East\n2. Sector: Health\n3. What is needed: Clinic').vals.constituencyId === 'KAR-06', 'Longest constituency name wins (Karonga North East, not Karonga North)');
  const miss = F.read('FORM CDF-F02\n1. Constituency: Karonga South\n3. Category: Corruption or fraud');
  t(miss.status.text === 'missing' && miss.status.category === 'ok' && miss.score === 67, 'Unwritten required field is reported as missing and lowers the read score');
  // real Tesseract output of a printed form photographed at a slight angle (regression fixture)
  const real = 'GOVERNMENT OF MALAWI - CDF-LGMIS FORM CDF-F01\n\nCOMMUNITY NEED\n\nWrite in CAPITAL LETTERS on the line after each label, one answer per numbered line. Mark one box with an X.\n\nL. Constituency * mer cose eg kuonga conv: KATONGA East -_\n\n[ ] Education [ ] Health [X] Water [ ] Roads and bridges [ ] Agriculture [ ] Markets\n2. Sector *: [ ] Youth and sports\nBorehole for Mwenitete primary school and the\n\n3.Whatisneeded*: nearby village ~~ =" EE —\n4. People who benefit: 1200\n5. Phone for SMS updates: +265 99 123 4567 - 00\n6. GPS latitude: cBeoes®d oo\n7. GPS longitude: 33.86297 —\nNameandsignawre: ___ pae';
  const rr = F.read(real);
  t(rr.vals.constituencyId === 'KAR-03' && rr.vals.sector === 'Water' && rr.vals.phone === '+265991234567' && rr.vals.lng === 33.86297 && rr.vals.description === 'nearby village', 'Real OCR fixture: garbled label, wrapped tick boxes, trailing underline noise cleaned');
  t(rr.status.lat === 'check' && rr.issues.lat, 'Unreadable GPS value is flagged for checking, not guessed');
  t(F.read('FORM CDF-F03\n1. Project or contract number: CDF -KAR-2026-0048 _\n2. Physical progress percent: 4O\n3. GPS latitude: ~9-73598\n4. GPS longitude: 33.78124').vals.lat === -9.73598, 'Latitude dash and dropped minus sign corrected for Malawi');
  const unk = F.read('Some random photo text\nwith no form code'); t(!unk.code && /Form code not found/.test(unk.error), 'Page without a form code asks the user to choose the form');
  const bad = await F.submit('CDF-F03', { ref: 'CDF-KAR-2026-9999', progress: '50' }, U('u-eng'), run);
  t(!bad.ok && /No contract found/.test(bad.msg), 'Scanned record number that does not exist is rejected');
  const pct = await F.submit('CDF-F03', { ref: Object.values(A.contracts).find(k => k.status === 'Active' && k.councilId === 'KAR').id, progress: '140' }, U('u-eng'), run);
  t(!pct.ok && /above 100/.test(pct.msg), 'Progress above 100% is rejected before the engine runs');
  const gate = await F.submit('CDF-F05', { ref: Object.values(A.certificates).find(c => c.status === 'Engineer signed' && c.councilId === 'KAR').id, invoiceNo: 'INV-X', invoiceAmount: '1000' }, U('u-fin'), run);
  t(!gate.ok, 'Gate C still applies to a scanned invoice (' + gate.msg + ')');
  const role = await F.submit('CDF-F07', F.sample('CDF-F07', U('u-citizen')), U('u-citizen'), run);
  t(!role.ok && /cannot do this/.test(role.msg), 'Role control applies to forms (citizen cannot capture a project proposal)');
  const nomin = await F.submit('CDF-F07', Object.assign(F.sample('CDF-F07', U('u-cdfc')), { minutes: '' }), U('u-cdfc'), run);
  t(!nomin.ok && /Ranking minutes reference/.test(nomin.msg), 'Project proposal form needs the community ranking minutes');
  const big = await F.submit('CDF-F07', Object.assign(F.sample('CDF-F07', U('u-cdfc')), { designId: 'D-CULV', qty: 40 }), U('u-cdfc'), run);
  t(!big.ok && /ceiling control/.test(big.msg), 'Ceiling control blocks an oversized proposal from a form');
  const prop = Object.values(A.projects).filter(p => p.source === 'Scanned paper form').pop();
  t(prop && prop.status === 'Proposed' && A.needs[prop.needId] && A.needs[prop.needId].minutes && E.verifyRecord('Need', prop.needId).ok, 'Captured proposal links to its anchored need and minutes, then waits for appraisal');
  const csv = 'constituencyId,sector,description,beneficiaries,phone\nKaronga North,Water,"Borehole at Iponga, near the school",700,+265 99 555 0001\nKaronga South,Health,Under-five shelter at Lupembe,450,\nNowhere,Roads,x,1,\n';
  const n0 = Object.keys(A.needs).length, imp = await F.importCSV('CDF-F01', csv, U('u-vdc'), run);
  t(imp.done === 2 && imp.failed === 1 && Object.keys(A.needs).length === n0 + 2 && imp.results[2].row === 4, 'CSV import: 2 rows saved, bad row 4 reported with a reason');
  t(Object.values(A.needs).some(n => n.description === 'Borehole at Iponga, near the school' && n.channel === 'CSV import'), 'CSV quoted commas kept; rows tagged with the CSV import channel');
  const byLabel = await F.importCSV('CDF-F02', 'Constituency,Category,Describe the problem,Report anonymously\nKaronga West,Safety,Open trench next to the school,Yes\n', U('u-citizen'), run);
  t(byLabel.done === 1 && Object.values(A.grievances).pop().anonymous === true, 'CSV headers can be the printed labels; Yes maps to anonymous');
  t(F.csvTemplate('CDF-F03', U('u-eng'))[0].join() === 'ref,progress,lat,lng,notes', 'CSV template lists the form fields');
  // ---------- EDMS: digitise and update records by council section and sector ----------
  const rec = U('u-rec');
  t(Object.values(A.documents).every(d => E.SECTIONS.includes(E.docSection(d)) && E.SECTORS.includes(E.docSector(d))), 'Every existing record falls in a council section and sector');
  const up = E.perform('doc.upload', null, { title: 'Teachers house register 2019', recordClass: 'Correspondence', section: 'Education', sector: 'Education', fileRef: 'KDC/EDU/3/12', sha256: sha256('p1'), pageHashes: [sha256('p1'), sha256('p2')], pages: 2 }, rec);
  const doc = Object.values(A.documents).pop();
  t(up.ok && doc.section === 'Education' && doc.sector === 'Education' && E.docPages(doc) === 2 && doc.fileRef === 'KDC/EDU/3/12', 'New record filed under its section and sector with 2 pages and a paper file reference');
  t(!E.perform('doc.upload', null, { title: 'X record', section: 'Department of Magic' }, rec).ok, 'Unknown council section is rejected');
  const did = doc.id, D = () => A.documents[did]; // a rejected action restores a copy of the data, so read the record afresh
  E.perform('doc.finalise', did, {}, rec);
  const add = E.perform('doc.update', did, { mode: 'Add pages', sha256: sha256('p3'), pageHashes: [sha256('p3')], ocrText: 'page three' }, rec);
  t(add.ok && E.docPages(D()) === 3 && E.verifyRecord('Document', did).ok && E.historyOf('Document', did).length === 2, 'Adding a page updates the record and re-anchors it (ledger still matches)');
  const nv = E.perform('doc.update', did, { mode: 'New version', sha256: sha256('v2'), pageHashes: [sha256('v2')] }, rec);
  t(nv.ok && D().version === 2 && D().sha256 === sha256('v2') && D().history.length === 2 && D().history[1].sha256 === sha256('p1') && E.verifyRecord('Document', did).ok, 'New version keeps the earlier fingerprints in the history and verifies');
  t(!E.perform('doc.update', did, { mode: 'Add pages' }, rec).ok && E.can('doc.update', D(), U('u-nao')) !== true, 'Update needs a scan, and oversight roles cannot change records');
  const f06 = F.read(F.paperLines('CDF-F06', { title: 'Borehole maintenance log', recordClass: 'CDF project file', section: 'Water and Environment', sector: 'Water' }).join('\n'));
  t(f06.vals.section === 'Water and Environment' && f06.vals.sector === 'Water', 'Document form reads section and sector');
  t(E.inbox(rec).every(i => i.key !== 'doc.update'), 'Record updates do not flood the approvals inbox');
  t(E.verifyChain().ok, 'Ledger still verifies after all captured records');
  // ---------- national development indicators ----------
  const N = CDF.National, I = id => N.byId[id];
  t(N.CATALOGUE.length === 16 && Object.keys(A.indicators).length === 16, '16 national development indicators in the catalogue');
  t(N.CATALOGUE.filter(d => /^MIP-1 \d/.test(d.code)).length === 7, '7 indicators carry MIP-1 Indicator Handbook codes');
  const B0 = CDF.build('2026-12-09'); E.load(A);
  t(B0.ledger.length === B.ledger.length, 'Indicator and partner seeding adds no ledger blocks (web, mobile and USSD share one base ledger)');
  const w = Object.values(A.councils).filter(c => c.regionId === 'N').reduce((s, c) => s + N.weight(c.id), 0);
  const natW = N.agg('IND-03', 'national', null, 1), sumNorth = N.agg('IND-04', 'region', 'N', 1), north = Object.values(A.councils).filter(c => c.regionId === 'N' && c.type === 'District').map(c => N.value('IND-04', c.id, 1).v).filter(v => v !== null).reduce((s, v) => s + v, 0);
  t(natW.reported === 35 && natW.v > 80 && natW.v < 100 && sumNorth.v === north && w === 36, 'Roll-up: weighted average nationally, sum for hectares by region');
  t(N.value('IND-10', 'KAR', 2).live && N.live('IND-10', 'KAR', 'KAR-01') !== undefined, 'System indicators are calculated live, down to constituency level');
  t(N.rating(I('IND-13'), 100, 2).label === 'On track' && N.rating(I('IND-13'), 10, 2).label === 'Off track', 'On-track rating against the straight line to the 2030 target');
  const me = U('u-me'), dpd = U('u-dpd'), co = U('u-co'), molg = U('u-molg');
  const kv = A.indValues['IV-06-KAR-2627'];
  t(kv.status === 'Draft' && E.inbox(me).some(i => i.id === kv.id), 'Karonga M&E officer has draft indicators in the inbox');
  t(!E.perform('indicator.validate', kv.id, { ok: true }, dpd).ok, 'DPD cannot validate a value the M&E officer has not reported');
  t(!E.perform('indicator.submit', kv.id, { value: 140 }, me).ok, 'A percentage above 100 is refused');
  t(E.perform('indicator.submit', kv.id, { value: 78, evidence: 'ADC functionality assessment Q2' }, me).ok && A.indValues[kv.id].status === 'Reported', 'M&E officer reports the value with evidence');
  t(!E.perform('indicator.approve', kv.id, { sign: true }, co).ok, 'Controlling Officer cannot approve before DPD validation');
  t(!E.perform('indicator.validate', kv.id, {}, dpd).ok && E.perform('indicator.validate', kv.id, { ok: true }, dpd).ok, 'DPD must confirm the evidence check to validate');
  const b1 = A.ledger.length;
  t(E.perform('indicator.approve', kv.id, { sign: true }, co).ok && A.ledger.length === b1 + 1 && E.verifyRecord('IndicatorValue', kv.id).ok, 'Approval anchors the value on the ledger');
  t(!E.perform('indicator.accept', kv.id, {}, U('u-dpd')).ok && E.perform('indicator.accept', kv.id, {}, molg).ok && A.indValues[kv.id].status === 'Accepted', 'Only MoLGUC accepts the value into national figures');
  const zv = A.indValues['IV-06-ZOD-2627']; t(!E.perform('indicator.submit', zv.id, { value: 1 }, me).ok, 'Karonga M&E officer cannot touch a Zomba value');
  t(E.flags().some(f => f.rule === 'R17' && f.refs[0] === 'IV-01-DED-2627'), 'R17 flags the Dedza water figure that fell from about 90% to 39%');
  t(E.perform('indicator.return', 'IV-01-DED-2627', { reason: 'Typing error: check the report' }, molg).ok && !E.flags().some(f => f.rule === 'R17' && f.refs[0] === 'IV-01-DED-2627'), 'Returning the value clears the flag until it is reported again');
  t(E.perform('indicator.report', null, { indicatorId: 'IND-02', value: 9.5, evidence: 'ESCOM connections register' }, me).ok && A.indValues['IV-02-KAR-2627'].status === 'Reported', 'Report a council indicator from the reporting desk');
  const pub = E.perform('indicator.publish', null, {}, molg); const px = Object.values(A.exchanges).pop();
  t(pub.ok && px.partner === 'NPC' && px.count === 15 && E.verifyRecord('Exchange', px.id).ok, 'MoLGUC publishes 15 national aggregates to the NPC MIP-1 dashboard (anchored)');
  t(!E.perform('indicator.publish', null, {}, dpd).ok, 'A council cannot publish national figures');

  // ---------- NRB, UBR and DoDMA links under data sharing agreements ----------
  const rec2 = U('u-rec'), pend = Object.values(A.beneficiaries).filter(b => b.councilId === 'KAR' && b.nrb.result === 'Pending');
  t(pend.length > 0 && E.flags().some(f => f.rule === 'R16' && f.refs[0] === 'BUR-00013'), 'Pending NRB checks exist and R16 flags a paid bursary that failed NRB');
  const tid = N.testIds(1)[0];
  t(!E.perform('nrb.verify', null, { nid: tid.nid, name: tid.name, purpose: 'Bursary eligibility' }, rec2).ok, 'NRB check refused without recorded notice and consent');
  const nv1 = E.perform('nrb.verify', null, { nid: tid.nid, name: tid.name, dob: tid.dob, purpose: 'Bursary eligibility', consentRef: 'C-1', consent: true }, rec2);
  const nv2 = E.perform('nrb.verify', null, { nid: tid.nid, name: 'Someone Else', purpose: 'Bursary eligibility', consentRef: 'C-2', consent: true }, rec2);
  t(/Match/.test(nv1.msg) && /No match/.test(nv2.msg), 'NRB answers match for the right person and no match for a wrong name');
  t(!JSON.stringify(A).includes(tid.nid), 'The national ID number is not stored anywhere in the MIS');
  const bt = E.perform('nrb.batch', null, { councilId: 'KAR' }, rec2);
  t(bt.ok && Object.values(A.beneficiaries).filter(b => b.councilId === 'KAR' && b.nrb.result === 'Pending').length === 0, 'Batch check clears the Karonga queue (' + bt.msg + ')');
  t(!E.perform('nrb.batch', null, { councilId: 'ZOD' }, rec2).ok, 'Karonga records officer cannot run checks for Zomba');
  E.perform('beneficiary.verify', 'BUR-00052', { consentRef: 'Bursary form' }, U('u-admin')); const dead = A.beneficiaries['BUR-00052'];
  t(dead.nrb.result === 'Deceased' && dead.status === 'On hold', 'A bursary for a deceased ID holder is put on hold');
  t(N.live('IND-12', 'KAR') > 90, 'Bursary NRB-verified indicator updates live (' + Math.round(N.live('IND-12', 'KAR')) + '%)');
  const okB = Object.values(A.beneficiaries).find(b => b.councilId === 'KAR' && b.nrb.result === 'Match');
  t(E.perform('ubr.lookup', okB.id, {}, dpd).ok && A.beneficiaries[okB.id].ubr.band && !E.perform('ubr.lookup', 'BUR-00013', {}, dpd).ok, 'UBR poverty band only for an NRB-verified beneficiary');
  const s0 = A.partnerStats['UBR-KAR'].asOf;
  t(E.perform('ubr.pullStats', null, {}, dpd).ok && A.partnerStats['UBR-KAR'].asOf !== s0 && A.partnerStats['UBR-DED'].asOf !== A.partnerStats['UBR-KAR'].asOf, 'Council pulls its own UBR totals only');
  const pe = E.perform('ubr.pushEnrolments', null, { councilId: 'KAR' }, U('u-fin')); const ex = Object.values(A.exchanges).pop();
  t(pe.ok && ex.op === 'enrolment.push' && ex.fields.indexOf('name') < 0, 'Bursary awards go to the UBR programme register by token, without names (' + pe.msg + ')');
  t(!E.perform('ubr.refer', null, { hhId: 'not-a-number', changeType: 'Disability' }, U('u-pos')).ok && E.perform('ubr.refer', null, { hhId: 'HH-KAR-004512', changeType: 'Disability', note: 'Visited PoS' }, U('u-pos')).ok, 'Point of Service refers a household update to UBR');
  t(Object.values(A.exchanges).pop().fields.indexOf('note') < 0, 'The free-text note stays in the council and is not sent to UBR');
  let refused = ''; try { N.exchange('UBR', 'roster.pull', { members: [] }, { user: dpd }); } catch (e) { refused = e.message; }
  t(/not covered/.test(refused), 'Operation outside the agreement is refused (purpose limitation)');
  refused = ''; try { N.exchange('UBR', 'household.lookup', { povertyBand: 'x', members: [] }, { user: dpd }); } catch (e) { refused = e.message; }
  t(/not allowed/.test(refused), 'Extra field outside the agreement is refused (data minimisation)');
  t(E.perform('dsa.toggle', 'DSA-NRB', { reason: 'Breach under investigation; MACRA notified' }, U('u-admin')).ok && !E.perform('nrb.verify', null, { nid: tid.nid, name: tid.name, consent: true, consentRef: 'C-3' }, rec2).ok, 'Suspending the NRB agreement blocks every NRB exchange');
  E.perform('dsa.toggle', 'DSA-NRB', { reason: 'Reinstated after review' }, U('u-admin'));
  t(!E.perform('dsa.toggle', 'DSA-UBR', { reason: 'x' }, dpd).ok, 'Only the administrator or MoLGUC can suspend an agreement');
  const d0 = Object.keys(A.disasters).length, sy = E.perform('dodma.sync', null, {}, dpd);
  t(sy.ok && Object.keys(A.disasters).length === d0 + 2 && /Karonga|KAR/.test(sy.msg) && Object.values(A.notifications).some(n => /DoDMA DRMIS-SIM-2026-041/.test(n.text)), 'DoDMA sync brings 2 new events and alerts the affected councils');
  t(/No new/.test(E.perform('dodma.sync', null, {}, dpd).msg), 'A second sync brings nothing new');
  const hz = E.flags().find(f => f.rule === 'R15'), hp = hz && hz.refs[0];
  t(hz && hp.startsWith('CDF-KAR'), 'R15 flags a Karonga project in a high-risk flood zone');
  const r15 = N.live('IND-15', 'KAR');
  t(E.perform('project.resilience', hp, { measures: 'Raised plinth and larger culverts' }, U('u-eng')).ok && !E.flags().some(f => f.rule === 'R15' && f.refs[0] === hp), 'Recording resilience measures clears R15');
  t(N.live('IND-15', 'KAR') > r15, 'Resilience indicator for Karonga rises (' + Math.round(r15) + '% to ' + Math.round(N.live('IND-15', 'KAR')) + '%)');
  const dm = E.perform('dodma.reportDamage', hp, { eventId: 'DRMIS-SIM-2026-041', damageLevel: 'Partial', estimatedCost: 9000000 }, U('u-eng'));
  t(dm.ok && A.projects[hp].damage.level === 'Partial' && Object.values(A.exchanges).pop().op === 'damage.push', 'Engineer reports flood damage on a CDF project to DoDMA');
  t(E.perform('dodma.shareAssets', null, { councilId: 'KAR' }, dpd).ok, 'Council shares its CDF asset register with DoDMA');
  t(N.live('IND-14', 'KAR') === 3200 + 1450, 'Disaster households indicator adds DoDMA events in the fiscal year');
  const f0 = N.featured().length, fp = Object.values(A.projects).find(p => p.status === 'In progress' && !p.featured);
  t(f0 >= 4 && E.perform('project.feature', fp.id, { reason: 'Flagship school' }, molg).ok && N.featured().length === f0 + 1 && !E.perform('project.feature', fp.id, { reason: 'x' }, U('u-citizen')).ok, 'Projects of interest: seeded on the public portal; MoLGUC can add one, citizens cannot');
  t(E.perform('project.feature', fp.id, { reason: '' }, molg).ok && N.featured().length === f0, 'Removing a project of interest takes it off the portal');
  t(Object.values(A.exchanges).every(x => E.verifyRecord('Exchange', x.id).ok) && E.verifyChain().ok, 'Every exchange matches its ledger fingerprint and the chain verifies');
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
