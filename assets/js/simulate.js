/* Lifecycle simulation: runs fictional CDF projects through the real workflow engine with a
   back-dated clock, so every simulated record passed the same SoP gates a live record would.
   It then injects a small number of deliberate irregularities so the AI rules have something
   to find. Deterministic: the same seed date always gives the same data. */
(function (root) {
  var CDF = root.CDF;
  CDF.simulate = function (S) {
    var E = CDF.E, P = CDF.SEED_PARTS, R = P.rng(77001), U = E.util;
    var pick = function (a) { return a[Math.floor(R() * a.length)]; }, int = function (a, b) { return a + Math.floor(R() * (b - a + 1)); };
    var today = S.meta.seededOn;
    E.load(S); E.seq = {}; E._tick = 0; E.fast = true;
    var pilot = (root.CDF_CONFIG && root.CDF_CONFIG.pilotCouncils) || ['KAR', 'DED', 'ZOD'];
    var users = {}; function u(role) { return users[role] || (users[role] = { id: 'sim-' + role, role: role, scope: '*', title: 'Simulated ' + role }); }
    function act(key, id, f, role) { var r = E.perform(key, id, f || {}, u(role)); if (!r.ok) throw new Error(key + ' ' + id + ': ' + r.msg); return r; }
    function tryAct(key, id, f, role) { return E.perform(key, id, f || {}, u(role)); }
    function at(d) { E.clock = d; }
    var SECT = ['Education', 'Education', 'Health', 'Water', 'Water', 'Roads and bridges', 'Agriculture', 'Markets', 'Youth and sports'];
    var NEEDS = { Education: ['New classroom block at ', 'Teachers\' house at '], Health: ['Health post for ', 'Under-five shelter at '], Water: ['Borehole for ', 'Piped water to '], 'Roads and bridges': ['Culvert bridge near ', 'Feeder road to '], Agriculture: ['Irrigation scheme at '], Markets: ['Market shed at '], 'Youth and sports': ['Sports ground at '] };
    var VILL = ['Chilumba', 'Uliwa', 'Nyungwe', 'Kaporo', 'Lupembe', 'Mlare', 'Iponga', 'Ngara', 'Kasantha', 'Mwenilondo', 'Chitimba', 'Kayelekera', 'Mpata', 'Hara', 'Ifumbo', 'Linga', 'Kapiyira', 'Mtende', 'Chimbiya', 'Bembeke', 'Mayani', 'Golomoti', 'Kasina', 'Mua', 'Thondwe', 'Jali', 'Songani', 'Chingale', 'Domasi', 'Mayaka'];
    var suppliersBy = { N: [], C: [], S: [] }; U.vals(S.suppliers).forEach(function (s) { if (['SUP001', 'SUP002', 'SUP003', 'SUP004', 'SUP005'].indexOf(s.id) < 0) suppliersBy[s.regionId].push(s.id); });
    var made = [];
    U.vals(S.suppliers).forEach(function (s) { s.bankChangedOn = U.addDays(today, -int(700, 1500)); });

    /* run one project from need to a target stage, stopping when the clock would pass today */
    function life(cons, o) {
      o = o || {}; var c = S.councils[cons.councilId], sector = o.sector || pick(SECT), v = pick(VILL);
      var d = o.start || U.addDays(today, -int(40, 480)); at(d);
      var nf = { constituencyId: cons.id, sector: sector, description: (pick(NEEDS[sector]) + v), beneficiaries: int(300, 6000), phone: '+265 99' + int(1000000, 9999999), lat: +(cons.lat + (R() - 0.5) * 0.08).toFixed(5), lng: +(cons.lng + (R() - 0.5) * 0.08).toFixed(5), channel: pick(['Point of Service', 'Mobile app', 'USSD', 'VDC meeting']) };
      if (o.lat) { nf.lat = o.lat; nf.lng = o.lng; }
      var need = E.st.needs[act('need.submit', null, nf, 'vdc').msg.match(/NEED-\d+/)[0]];
      var stop = o.stop != null ? o.stop : 99, step = function (n) { d = U.addDays(d, n); if (d > today) return false; at(d); return true; };
      function done(p) { made.push(p ? p.id : need.id); return p; }
      if (stop <= 0 || !step(int(3, 10))) return done();
      act('need.rank', need.id, { rank: int(1, 5), minutes: 'VDC minutes ' + d }, 'vdc');
      if (stop <= 1 || !step(int(5, 15))) return done();
      var ds = U.vals(S.designs).filter(function (x) { return x.sector === sector; }), des = o.design ? S.designs[o.design] : pick(ds);
      var qty = /per km/.test(des.name) ? int(2, 6) : 1;
      var r = tryAct('need.convert', need.id, { title: des.name + ' - ' + v, designId: des.id, qty: qty }, 'cdfc'); if (!r.ok) return done();
      var p = E.st.projects[need.projectId];
      if (stop <= 2 || !step(int(3, 10))) return done(p);
      act('project.startAppraisal', p.id, {}, 'dpd');
      if (stop <= 3 || !step(int(5, 14))) return done(p);
      var lib = des.unitCost * qty, boq = o.boq || Math.round(lib * (0.92 + R() * 0.14));
      act('project.appraise', p.id, { site: 1, ddp: 1, design: 1, om: 1, ess: pick(['C', 'C', 'B']), boqTotal: boq }, 'engineer');
      if (stop <= 4 || !step(int(2, 8))) return done(p);
      r = tryAct('project.approve', p.id, { sign: 1 }, 'co'); if (!r.ok) return done(p);
      if (stop <= 5 || !step(int(3, 9))) return done(p);
      act('project.openProcurement', p.id, { closing: U.addDays(d, 21) }, 'pdu');
      var cs = E.caseOf(p.id);
      if (stop <= 6 || !step(int(4, 12))) return done(p);
      var pool = (o.bidders || []).slice(), reg = suppliersBy[c.regionId]; while (pool.length < int(3, 5)) { var s = pick(reg); if (pool.indexOf(s) < 0) pool.push(s); }
      pool.forEach(function (sid, i) { var amt = (o.winner === sid) ? Math.round(cs.estimate * 0.9) : Math.round(cs.estimate * (0.88 + R() * 0.13)); act('case.bid', cs.id, { supplierId: sid, amount: amt }, 'pdu'); });
      if (stop <= 7 || !step(int(14, 21))) return done(p);
      act('case.open', cs.id, {}, 'pdu');
      if (!step(int(3, 10))) return done(p);
      var low = E.bidsOf(cs.id).sort(function (a, b) { return a.amount - b.amount; })[0];
      E.perform('case.evaluate', cs.id, { coi: 1, winnerId: o.winner || low.supplierId }, o.evaluator || u('ipdc'));
      if (stop <= 8 || !step(int(3, 8))) return done(p);
      act('case.award', cs.id, { noObjection: 'PPDA/NOB/' + d.slice(0, 4) + '/' + int(100, 999) }, 'ipdc');
      var k = E.contractOf(p.id);
      if (stop <= 9 || !step(int(5, 12))) return done(p);
      act('contract.sign', k.id, { sign: 1, advPct: 20 }, 'co');
      var adv = E.relOf(p.id).filter(function (x) { return x.kind === 'Advance'; })[0];
      if (stop <= 10 || !step(int(5, 15))) return done(p);
      act('release.approve', adv.id, {}, 'nlgfc');
      var prog = 0, cycles = 0;
      while (prog < 100) {
        if (!step(int(20, 45))) return done(p);
        prog = Math.min(100, prog + int(18, 35)); cycles++;
        var insF = { progress: prog, lat: +(p.lat + (R() - 0.5) * 0.002).toFixed(6), lng: +(p.lng + (R() - 0.5) * 0.002).toFixed(6), notes: pick(['Works on schedule', 'Walling complete', 'Roofing in progress', 'Materials on site', 'Minor delays due to rain']) };
        if (o.farInsp && cycles === 1) { insF.lat = +(p.lat + 0.011).toFixed(6); }
        if (o.photo && cycles === 1) insF.photoHash = o.photo;
        act('inspection.submit', k.id, insF, 'engineer');
        if (stop <= 11 && cycles >= (o.cycles || 1)) return done(p);
        var pct = (o.overCert && cycles === 1) ? Math.min(100, prog + 30) : prog;
        r = tryAct('certificate.raise', k.id, { cumulativePct: pct }, 'engineer'); if (!r.ok) continue;
        var cert = E.certsOf(k.id).filter(function (x) { return x.status === 'Engineer signed'; })[0];
        if (stop === 12 && cycles >= (o.cycles || 1)) return done(p);
        if (!step(int(1, 4))) return done(p);
        act('certificate.pmcSign', cert.id, { ok: 1 }, 'pmc');
        if (stop === 13 && cycles >= (o.cycles || 1)) return done(p);
        if (!step(int(1, 5))) return done(p);
        act('certificate.approve', cert.id, {}, 'dpw');
        var rel = E.relOf(p.id).filter(function (x) { return x.certificateId === cert.id; })[0];
        if (stop === 14 && cycles >= (o.cycles || 1)) return done(p);
        if (!step(int(3, 10))) return done(p);
        act('release.approve', rel.id, {}, 'nlgfc');
        if (!step(int(1, 4))) return done(p);
        act('payment.create', cert.id, { invoiceNo: o.invoice && cycles === 1 ? o.invoice : 'INV-' + cert.id.slice(3), invoiceAmount: cert.amount }, 'finance');
        var pv = U.vals(E.st.payments).filter(function (x) { return x.certificateId === cert.id; })[0];
        if (stop === 15 && cycles >= (o.cycles || 1)) return done(p);
        if (!step(int(1, 3))) return done(p);
        act('payment.preaudit', pv.id, { ok: 1 }, 'auditor');
        if (stop === 16 && cycles >= (o.cycles || 1)) return done(p);
        if (!step(int(1, 3))) return done(p);
        act('payment.approve', pv.id, { sign: 1 }, 'co');
        if (!step(int(1, 4))) return done(p);
        act('payment.confirm', pv.id, {}, 'finance');
      }
      if (stop <= 17 || !step(int(5, 20))) return done(p);
      act('project.complete', p.id, { socialAudit: int(3, 5), handover: 1 }, 'engineer');
      return done(p);
    }

    /* 1. National baseline: every constituency gets a few projects at mixed stages */
    U.vals(S.constituencies).forEach(function (cons) {
      var isP = pilot.indexOf(cons.councilId) >= 0, n = isP ? int(4, 6) : (R() < 0.35 ? 2 : 1);
      E.noAudit = !isP; E.noNotify = !isP;
      for (var i = 0; i < n; i++) life(cons);
    });
    E.noAudit = false; E.noNotify = false;

    /* 2. Inbox items for the Karonga demo users (stopped at each approval step) */
    var K = U.vals(S.constituencies).filter(function (c) { return c.councilId === 'KAR'; });
    var recent = function (n) { return U.addDays(today, -n); };
    [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 12], [12, 13], [13, 14], [14, 15], [15, 16]].forEach(function (x, i) {
      var stops = x[1]; life(K[i % K.length], { stop: stops, start: recent(stops < 10 ? 6 + stops * 9 : 60 + stops * 8), cycles: 1 });
    });

    /* 3. Deliberate irregularities for the AI rules (all fictional) */
    var k1 = K[0], k2 = K[1], k3 = K[2];
    // R1 duplicate project: same design within a few hundred metres
    var a = life(k1, { sector: 'Water', design: 'D-BORE', stop: 5, start: recent(70), lat: -9.9301, lng: 33.9302 });
    life(k1, { sector: 'Water', design: 'D-BORE', stop: 3, start: recent(40), lat: -9.9312, lng: 33.9318 });
    // R2 and R14: BoQ far above the unit-cost library
    life(k2, { sector: 'Education', design: 'D-SCH2', stop: 4, start: recent(45), boq: 95000000 * 1.55 });
    // R3 split tender: one firm wins three quotations-level contracts in 90 days
    ['D-BORE', 'D-BORE', 'D-BORE'].forEach(function (dz, i) { life(K[(i + 2) % K.length], { sector: 'Water', design: dz, stop: 11, start: recent(150 - i * 20), winner: 'SUP010', bidders: ['SUP010'] }); });
    // R4 linked bidders and R5 recent bank change: SUP005 wins, SUP001/2/3 bid together
    life(k3, { sector: 'Health', design: 'D-U5SH', stop: 15, start: recent(260), winner: 'SUP005', bidders: ['SUP005', 'SUP001', 'SUP002', 'SUP003'], cycles: 1 });
    var p5 = U.vals(E.st.payments).filter(function (x) { return x.supplierId === 'SUP005'; }).sort(function (x, y) { return x.created < y.created ? 1 : -1; })[0];
    if (p5) S.suppliers.SUP005.bankChangedOn = U.addDays(p5.created, -5);
    // R13 evaluator who is secretly a director of the winner (SUP004)
    var evil = { id: 'sim-ipdc2', role: 'ipdc', scope: '*', personId: S.suppliers.SUP004.directors[0], title: 'Simulated IPDC member' };
    life(K[3], { sector: 'Markets', design: 'D-MKT', stop: 9, start: recent(200), winner: 'SUP004', bidders: ['SUP004'], evaluator: evil });
    // R6 inspection outside geofence and R7 reused photo
    var dup = CDF.hash('SIM-PHOTO-REUSED');
    life(K[4], { sector: 'Education', design: 'D-THSE', stop: 11, start: recent(240), farInsp: true, photo: dup, cycles: 1 });
    life(K[5], { sector: 'Education', design: 'D-THSE', stop: 11, start: recent(235), photo: dup, cycles: 1 });
    // R8 certified progress above inspected progress (Dedza)
    var D = U.vals(S.constituencies).filter(function (c) { return c.councilId === 'DED'; });
    life(D[0], { sector: 'Health', design: 'D-HPST', stop: 13, start: recent(240), overCert: true, cycles: 1 });
    // R9 same invoice number used twice by the same contractor (Zomba)
    var Z = U.vals(S.constituencies).filter(function (c) { return c.councilId === 'ZOD'; });
    life(Z[0], { sector: 'Roads and bridges', design: 'D-CULV', stop: 15, start: recent(300), winner: 'SUP020', bidders: ['SUP020'], invoice: 'INV-2026-0417', cycles: 1 });
    life(Z[1], { sector: 'Roads and bridges', design: 'D-CULV', stop: 15, start: recent(290), winner: 'SUP020', bidders: ['SUP020'], invoice: 'INV-2026-0417', cycles: 1 });
    // R12 stalled: an active contract with no inspection for over 90 days
    life(Z[2], { sector: 'Markets', design: 'D-MKT', stop: 10, start: recent(220) });

    /* 4. Bursaries (CDF bursary component) with one duplicate national ID across councils */
    var schools = ['Karonga CDSS', 'Chilumba CDSS', 'Dedza Secondary', 'Zomba Catholic Secondary', 'Kaporo CDSS', 'Mayani CDSS', 'Domasi CDSS'];
    var bi = 0; pilot.forEach(function (cid) { for (var j = 0; j < 40; j++) { bi++; var id = 'BUR-' + U.pad(bi, 5); S.beneficiaries[id] = { id: id, councilId: cid, name: pick(P.FIRST) + ' ' + pick(P.LAST), school: pick(schools), form: int(1, 4), amount: int(6, 18) * 10000, nidHash: CDF.hash('SIM-STUDENT-' + bi), status: pick(['Paid', 'Paid', 'Approved']) }; } });
    S.beneficiaries['BUR-00095'].nidHash = S.beneficiaries['BUR-00007'].nidHash;

    /* 5. EDMS: council and ministry records being digitised, plus project documents */
    at(recent(30));
    var classes = ['Council minutes', 'Correspondence', 'Land record', 'Human resources file', 'Financial record'];
    U.vals(S.councils).forEach(function (c) {
      var n = pilot.indexOf(c.id) >= 0 ? 14 : 3;
      for (var j = 0; j < n; j++) { at(recent(int(1, 200))); var rc = pick(classes), yr = int(1998, 2026);
        act('doc.upload', null, { title: rc + ' ' + yr + ' - ' + c.name.replace(' Council', '') + ' (' + pick(['box ' + int(1, 90), 'file ' + int(100, 999), 'register ' + int(1, 12)]) + ')', recordClass: rc, fileName: 'scan-' + int(1000, 9999) + '.pdf', size: int(80, 4000) * 1024, ocrText: 'Simulated OCR text for ' + rc.toLowerCase() + ' of ' + c.name + ' ' + yr }, 'records');
        var dl = U.vals(E.st.documents); var doc = dl[dl.length - 1]; doc.councilId = c.id; if (R() < 0.75) act('doc.finalise', doc.id, {}, 'records');
      }
      c.digitisation = { estimatedPages: (pilot.indexOf(c.id) >= 0 ? 1.8e6 : 0.9e6) + int(0, 600000), pagesDone: 0 };
      c.digitisation.pagesDone = Math.round(c.digitisation.estimatedPages * (pilot.indexOf(c.id) >= 0 ? 0.25 + R() * 0.3 : R() * 0.08));
    });
    U.vals(E.st.contracts).filter(function (k) { return pilot.indexOf(k.councilId) >= 0 && k.signedOn; }).forEach(function (k) {
      at(k.signedOn); act('doc.upload', null, { title: 'Signed contract ' + k.id, recordClass: 'Contract', projectId: k.projectId, fileName: k.id + '.pdf', size: int(300, 1200) * 1024, ocrText: 'Contract ' + k.id + ' value ' + k.value }, 'pdu');
      var dl = U.vals(E.st.documents); act('doc.finalise', dl[dl.length - 1].id, {}, 'records');
    });

    /* 6. Collaboration: community and project workspaces with experts and contractors */
    var posts = [['u-eng', 'Discussion', 'Foundation trenches inspected; depth matches the drawing.'], ['u-exp', 'Expert review', 'Suggest rainwater harvesting on the roof; low cost and the BoQ allows it under contingency.'], ['u-sup', 'Discussion', 'Cement delivery delayed by one week because of fuel shortages.'], ['u-pmc', 'Meeting', 'PMC meeting held with 23 community members; minutes uploaded.'], ['u-dpd', 'Decision', 'Contractor to add rainwater harvesting within the contingency line; no variation needed.']];
    U.vals(E.st.workspaces).filter(function (w) { return w.councilId === 'KAR'; }).slice(0, 8).forEach(function (w, i) {
      at(U.addDays(w.created, 10)); if (w.created > recent(12)) return;
      E.perform('ws.invite', w.id, { userId: 'u-exp' }, u('dpd')); E.perform('ws.invite', w.id, { userId: 'u-sup' }, u('dpd'));
      posts.slice(0, 2 + (i % 4)).forEach(function (x, j) { at(U.addDays(w.created, 11 + j * 3)); if (E.today() <= today) E.perform('ws.post', w.id, { text: x[2], kind: x[1] }, S.users[x[0]]); });
    });
    at(recent(60));
    K.slice(0, 3).forEach(function (c) { act('ws.create', null, { constituencyId: c.id, title: 'Community development forum' }, 'cdfc'); });
    var wl = U.vals(E.st.workspaces).filter(function (w) { return w.scope === 'community'; });
    wl.forEach(function (w) { E.perform('ws.invite', w.id, { userId: 'u-exp' }, u('dpd'));
      [['u-vdc', 'Discussion', 'Three VDCs agree that water is the top priority this year.'], ['u-exp', 'Expert review', 'University of Malawi study (2025) shows borehole downtime falls when area mechanics are trained; recommend budgeting for it.'], ['u-cdfc', 'Task', 'Secretariat to compile ranked needs for the CDF Committee meeting.']].forEach(function (x, j) { at(recent(50 - j * 6)); E.perform('ws.post', w.id, { text: x[2], kind: x[1] }, S.users[x[0]]); });
    });

    /* 7. Grievances and citizen feedback */
    var gtext = { 'Poor workmanship': 'Cracks have appeared in the new classroom walls after two months.', 'Stalled works': 'No contractor on site for three months.', 'Payment issue': 'Local workers have not been paid by the contractor.', 'Corruption or fraud': 'Committee member asked for money to include our village.', 'Exclusion or unfairness': 'Our village was left out of the borehole list again.', 'Safety': 'Open trench near the school is dangerous for children.' };
    var allCons = U.vals(S.constituencies);
    for (var g = 0; g < 60; g++) {
      var cn = g < 25 ? K[g % K.length] : pick(allCons), cat = pick(Object.keys(gtext)); at(recent(int(1, 120)));
      var pl = U.vals(E.st.projects).filter(function (p) { return p.constituencyId === cn.id; });
      act('grievance.create', null, { constituencyId: cn.id, projectId: pl.length && R() < 0.7 ? pick(pl).id : '', category: cat, text: gtext[cat], anonymous: cat === 'Corruption or fraud', phone: '+265 99' + int(1000000, 9999999), channel: pick(['USSD', 'Mobile app', 'Point of Service', 'Web', 'SMS']) }, 'pos');
      var gl = U.vals(E.st.grievances), gr = gl[gl.length - 1];
      if (R() < 0.6 && U.addDays(E.today(), 5) <= today) { at(U.addDays(E.today(), int(2, 10)) > today ? today : U.addDays(E.today(), int(2, 10))); act('grievance.respond', gr.id, { text: 'Site visit done; contractor instructed to correct the works.', close: R() < 0.7 }, 'dpd'); }
    }

    E.clock = null; E.fast = false; E.noAudit = false; E.dirty = []; E.blocks = []; E._flags = null;
    S.meta.simulatedProjects = made.length; S.meta.baseLedger = S.ledger.length;
    return S;
  };
  CDF.build = function (seedDate) { var S = CDF.simulate(CDF.seed(seedDate)); if (CDF.National) CDF.National.seed(S); return S; };
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
