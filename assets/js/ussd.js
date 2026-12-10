/* USSD menu for basic phones. The same menu runs in two places:
   - here in JavaScript, for the simulator in local mode;
   - in api/ussd.php, the gateway callback for a real USSD aggregator (Africa's Talking style:
     POST sessionId, serviceCode, phoneNumber, text; reply "CON ..." to continue or "END ..."). */
(function (root) {
  var CDF = root.CDF, E = CDF.E, U = E.util;
  var USSD = CDF.USSD = {};
  var CATS = ['Poor workmanship', 'Stalled works', 'Payment issue', 'Corruption or fraud', 'Exclusion or unfairness', 'Safety'];
  var SECTORS = ['Education', 'Health', 'Water', 'Roads and bridges', 'Agriculture', 'Markets', 'Youth and sports'];
  function money(n) { return 'MK' + Math.round(n || 0).toLocaleString('en-US'); }
  function consList(code) { return U.vals(E.st.constituencies).filter(function (c) { return c.councilId === code; }); }
  function consMenu(code) { var L = consList(code); return L.map(function (c, i) { return (i + 1) + '. ' + c.name; }).join('\n'); }
  function project(id) { id = (id || '').trim().toUpperCase(); return E.st.projects[id] || null; }
  /* returns Promise of "CON ..." or "END ..." */
  USSD.handle = function (text, phone, run) {
    var t = (text || '').split('*'), a = t[0] || '', n = text === '' ? 0 : t.length;
    var CON = function (m) { return Promise.resolve('CON ' + m); }, END = function (m) { return Promise.resolve('END ' + m); };
    var user = { id: 'ussd', role: 'citizen', scope: '*', title: 'USSD user', name: phone };
    if (n === 0) return CON('CDF Malawi\n1. Track a project\n2. Report a problem\n3. Suggest a project\n4. Projects in my area\n5. Verify a payment');
    if (a === '1') {
      if (n === 1) return CON('Enter project number\n(e.g. CDF-KAR-2026-0001)');
      var p = project(t[1]); if (!p) return END('Project ' + t[1] + ' not found. Check the number on the project signboard.');
      var k = E.contractOf(p.id), li = k && E.lastInsp(k.id);
      return END(p.id + '\n' + p.title + '\nStatus: ' + p.status + '\nBudget: ' + money(p.costEstimate) + (k ? '\nPaid: ' + money(E.paidOn(k.id)) + (li ? '\nProgress: ' + li.progress + '%' : '') : '') + '\nDial again, option 2, to report a problem.');
    }
    if (a === '2') {
      if (n === 1) return CON('Is it about a project?\n1. Yes, I have the number\n2. No, general issue');
      var off = 0, pid = '', cons = null;
      if (t[1] === '1') { if (n === 2) return CON('Enter project number'); var pp = project(t[2]); if (!pp) return END('Project not found.'); pid = pp.id; cons = E.st.constituencies[pp.constituencyId]; off = 3; }
      else { if (n === 2) return CON('Enter council code\n(e.g. KAR Karonga, DED Dedza, ZOD Zomba)'); var code = t[2].trim().toUpperCase(); if (!E.st.councils[code]) return END('Unknown council code ' + t[2] + '.'); if (n === 3) return CON('Choose constituency\n' + consMenu(code)); cons = consList(code)[+t[3] - 1]; if (!cons) return END('Invalid choice.'); off = 4; }
      if (n === off) return CON('Type of problem\n' + CATS.map(function (c, i) { return (i + 1) + '. ' + c; }).join('\n'));
      var cat = CATS[+t[off] - 1]; if (!cat) return END('Invalid choice.');
      if (n === off + 1) return CON('Describe the problem briefly');
      if (n === off + 2) return CON('Keep your identity hidden?\n1. Yes (anonymous)\n2. No, reply to my phone');
      var anon = t[off + 2] === '1';
      return run('grievance.create', null, { constituencyId: cons.id, projectId: pid, category: cat, text: t[off + 1], anonymous: anon, phone: anon ? '' : phone, channel: 'USSD' }, user).then(function (r) {
        if (!r.ok) return 'END Sorry: ' + r.msg; var g = r.msg.match(/GRV-\d+/)[0], gr = E.st.grievances[g];
        return 'END Complaint ' + g + ' received.\nRouted to ' + gr.routedTo + '.\nReply due by ' + gr.due + '.';
      });
    }
    if (a === '3') {
      if (n === 1) return CON('Enter council code\n(e.g. KAR, DED, ZOD)'); var code3 = t[1].trim().toUpperCase(); if (!E.st.councils[code3]) return END('Unknown council code.');
      if (n === 2) return CON('Choose constituency\n' + consMenu(code3)); var c3 = consList(code3)[+t[2] - 1]; if (!c3) return END('Invalid choice.');
      if (n === 3) return CON('Sector\n' + SECTORS.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n')); var sec = SECTORS[+t[3] - 1]; if (!sec) return END('Invalid choice.');
      if (n === 4) return CON('What is needed and where?');
      return run('need.submit', null, { constituencyId: c3.id, sector: sec, description: t[4], beneficiaries: 0, phone: phone, channel: 'USSD' }, user).then(function (r) { return r.ok ? 'END Request ' + r.msg.match(/NEED-\d+/)[0] + ' received for ' + c3.name + '. Your VDC will rank it at its next meeting. We will SMS you.' : 'END Sorry: ' + r.msg; });
    }
    if (a === '4') {
      if (n === 1) return CON('Enter council code\n(e.g. KAR, DED, ZOD)'); var code4 = t[1].trim().toUpperCase(); if (!E.st.councils[code4]) return END('Unknown council code.');
      if (n === 2) return CON('Choose constituency\n' + consMenu(code4)); var c4 = consList(code4)[+t[2] - 1]; if (!c4) return END('Invalid choice.');
      var P = U.vals(E.st.projects).filter(function (p) { return p.constituencyId === c4.id; }).slice(-5);
      return END(c4.name + ' CDF projects:\n' + (P.map(function (p) { return p.id.slice(-9) + ' ' + p.title.slice(0, 22) + ': ' + p.status; }).join('\n') || 'None yet'));
    }
    if (a === '5') {
      if (n === 1) return CON('Enter payment reference\n(e.g. IFMIS-1A2B3C4D5E)');
      var ref = t[1].trim().toUpperCase(), pv = U.vals(E.st.payments).filter(function (x) { return (x.bankRef || '').toUpperCase() === ref; })[0];
      if (!pv) return END('No payment with reference ' + ref + '.');
      var v = E.verifyRecord('Payment', pv.id);
      return END('Payment ' + ref + '\n' + money(pv.amount) + ' paid ' + pv.paidOn + '\nProject ' + pv.projectId + '\nLedger: ' + (v.ok ? 'MATCH, genuine' : 'MISMATCH, report it'));
    }
    return END('Invalid choice.');
  };
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
