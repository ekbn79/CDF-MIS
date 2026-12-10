/* Automated tests (Node 18+, no dependencies): node tests/run-tests.js
   Covers simulation, SoP gates, AI rules, ledger and USSD menus. */
global.window = globalThis;
const path = require('path'), js = f => require(path.join(__dirname, '..', 'assets', 'js', f + '.js'));
['config', 'sha256', 'seed', 'engine', 'simulate', 'uat', 'ussd'].forEach(js);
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
  ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R12', 'R13', 'R14'].forEach(r => t(rules[r], 'AI rule ' + r + ' (' + E.RULES[r] + ') fires on the injected case'));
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
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
