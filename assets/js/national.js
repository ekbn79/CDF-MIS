/* National development indicators (Ministry of Local Government, Unity and Culture) and the
   data links with the National Registration Bureau (NRB), the Unified Beneficiary Registry
   (UBR, now upgraded as the Malawi Social Registry) and the Department of Disaster Management
   Affairs (DoDMA), plus the push of national figures to the NPC MIP-1 dashboard.
   Pure JavaScript, no DOM: runs in the browser and in Node tests.

   The partner systems are SIMULATED here. Every exchange goes through one gate (N.exchange)
   that applies the Data Protection Act 2024 controls set out in the design: an active data
   sharing agreement, purpose limitation, a field whitelist per operation, no raw national ID
   numbers or household rosters stored, and a ledger fingerprint of the exchange metadata. */
(function (root) {
  var CDF = root.CDF, E = CDF.E, U = E.util, vals = U.vals;
  var N = CDF.National = {};
  var A = E.actions;
  function req(cond, msg) { if (!cond) throw new Error(msg); }
  function r1(x) { return x === null || x === undefined ? null : Math.round(x * 10) / 10; }

  N.PERIODS = ['2024/25', '2025/26', '2026/27'];
  N.CURRENT = 2;
  N.yearOf = function (k) { return 2024.75 + k; };   // mid-point of the fiscal year (April to March)
  N.fyStart = function (k) { return (2024 + k) + '-04-01'; };
  N.fyEnd = function (k) { return (2025 + k) + '-03-31'; };

  /* ---------------- Indicator catalogue ----------------
     code: MIP-1 Indicator Handbook code (NPC) where one exists; SDG code; or a proposed
     MoLGUC local government code (LG-...) to be agreed with NPC. source: who produces the
     value. agg: how council values roll up to region and nation. base/target: national
     figures; tconfirm marks a target or baseline still to be confirmed with NPC. */
  N.CATALOGUE = [
    { id: 'IND-01', code: 'SDG 6.1.1', name: 'Population using safely managed drinking water', theme: 'Services and infrastructure', mip: 'Enabler 6: Economic infrastructure', unit: '%', dir: 'up', agg: 'avg', source: 'Council', from: 'Council water office and NSO surveys', freq: 'Annual', base: { y: 2022, v: 88 }, latest: { y: 2023, v: 93 }, target: 100, tconfirm: true, ref: 'MIP-1 Annual Progress Report 2023/24' },
    { id: 'IND-02', code: 'SDG 7.1.1', name: 'Households with access to electricity', theme: 'Services and infrastructure', mip: 'Enabler 6: Economic infrastructure', unit: '%', dir: 'up', agg: 'avg', source: 'Council', from: 'Council reports, ESCOM and NSO', freq: 'Annual', base: { y: 2018, v: 11 }, latest: { y: 2023, v: 20.6 }, target: 30, tconfirm: true, ref: 'MIP-1 Annual Progress Report 2023/24' },
    { id: 'IND-03', code: 'MIP-1 8.1.2.1', name: 'Net enrolment rate, primary', theme: 'Human capital', mip: 'Enabler 5: Human capital development', unit: '%', dir: 'up', agg: 'avg', source: 'Council', from: 'EMIS annual school census (district education office)', freq: 'Annual', target: 95, tconfirm: true, ref: 'MIP-1 Indicator Handbook' },
    { id: 'IND-04', code: 'MIP-1 1.2.1.1', name: 'Area under irrigation', theme: 'Agriculture', mip: 'Pillar 1: Agricultural productivity and commercialisation', unit: 'ha', dir: 'up', agg: 'sum', source: 'Council', from: 'District agriculture office (APES)', freq: 'Annual', base: { y: 2022, v: 146966 }, latest: { y: 2023, v: 148850 }, target: null, tconfirm: true, districtOnly: true, ref: 'MIP-1 Annual Progress Report 2023/24' },
    { id: 'IND-05', code: 'MIP-1 3.3.1.1', name: 'Own-source revenue as a share of the council budget', theme: 'Local governance', mip: 'Pillar 3: Urbanisation (municipal self-financing)', unit: '%', dir: 'up', agg: 'avg', source: 'MIS', from: 'CDF-LGMIS revenue and transfers (IFMIS)', freq: 'Quarterly', target: 25, tconfirm: true, ref: 'MIP-1 Indicator Handbook' },
    { id: 'IND-06', code: 'MIP-1 5.1.1.2', name: 'Functional local development structures (ADCs and VDCs)', theme: 'Local governance', mip: 'Enabler 2: Effective governance systems', unit: '%', dir: 'up', agg: 'avg', source: 'Council', from: 'Council quarterly reports (community development office)', freq: 'Quarterly', target: 100, tconfirm: true, ref: 'MIP-1 Indicator Handbook' },
    { id: 'IND-07', code: 'MIP-1 5.1.1.3', name: 'Local development structures with a grievance committee', theme: 'Local governance', mip: 'Enabler 2: Effective governance systems', unit: '%', dir: 'up', agg: 'avg', source: 'Council', from: 'Council quarterly reports', freq: 'Annual', target: 100, tconfirm: true, ref: 'MIP-1 Indicator Handbook' },
    { id: 'IND-08', code: 'MIP-1 3.2.1.4', name: 'New infrastructure projects completed on time (CDF)', theme: 'Services and infrastructure', mip: 'Enabler 6: Economic infrastructure', unit: '%', dir: 'up', agg: 'avg', source: 'MIS', from: 'CDF-LGMIS contracts and completion certificates', freq: 'Quarterly', target: 90, tconfirm: true, ref: 'MIP-1 Indicator Handbook' },
    { id: 'IND-09', code: 'MIP-1 5.3.1.4', name: 'Council sectors implementing DDP-aligned activities', theme: 'Local governance', mip: 'Enabler 2: Effective governance systems', unit: '%', dir: 'up', agg: 'avg', source: 'Council', from: 'Council monthly reports (planning office)', freq: 'Quarterly', target: 100, tconfirm: true, ref: 'MIP-1 Indicator Handbook' },
    { id: 'IND-10', code: 'LG-CDF-01', name: 'CDF project funds paid against approved project costs', theme: 'Local governance', mip: 'Enabler 2: Effective governance systems', unit: '%', dir: 'up', agg: 'avg', source: 'MIS', from: 'CDF-LGMIS payments (IFMIS confirmations)', freq: 'Monthly', target: 90, tconfirm: true, ref: 'Proposed MoLGUC indicator' },
    { id: 'IND-11', code: 'LG-CDF-02', name: 'Grievances resolved within 30 days', theme: 'Local governance', mip: 'Enabler 2: Effective governance systems', unit: '%', dir: 'up', agg: 'avg', source: 'MIS', from: 'CDF-LGMIS grievance register', freq: 'Monthly', target: 90, tconfirm: true, ref: 'Proposed MoLGUC indicator' },
    { id: 'IND-12', code: 'LG-CDF-03', name: 'CDF bursary beneficiaries verified with NRB', theme: 'Social protection and identity', mip: 'Enabler 2: Effective governance systems', unit: '%', dir: 'up', agg: 'avg', source: 'NRB', from: 'CDF-LGMIS bursary register, checked through the NRB verification service', freq: 'Monthly', target: 100, ref: 'Proposed MoLGUC indicator' },
    { id: 'IND-13', code: 'LG-SP-01', name: 'Social registry households linked to a national ID', theme: 'Social protection and identity', mip: 'Enabler 5: Human capital development', unit: '%', dir: 'up', agg: 'avg', source: 'UBR', from: 'Unified Beneficiary Registry / Malawi Social Registry (aggregate pull)', freq: 'Quarterly', base: { y: 2025, v: 75 }, target: 100, ref: 'UNDP IDT4M progress report, Jul-Sep 2025 (over 4 million records, 75%)' },
    { id: 'IND-14', code: 'LG-DRM-01', name: 'Households affected by disasters in the year', theme: 'Resilience', mip: 'Enabler 7: Environmental sustainability', unit: 'households', dir: 'down', agg: 'sum', source: 'DoDMA', from: 'DoDMA Disaster Risk Management Information System (DRMIS)', freq: 'Event-based', target: null, ref: 'Proposed MoLGUC indicator' },
    { id: 'IND-15', code: 'LG-DRM-02', name: 'CDF projects in high-risk hazard zones with resilience measures', theme: 'Resilience', mip: 'Enabler 7: Environmental sustainability', unit: '%', dir: 'up', agg: 'avg', source: 'MIS', from: 'CDF-LGMIS appraisals checked against DoDMA hazard zones', freq: 'Quarterly', target: 100, ref: 'Proposed MoLGUC indicator' },
    { id: 'IND-16', code: 'MIP-1 milestone', name: 'Gross national income per capita', theme: 'National milestones', mip: 'MIP-1 milestone (lower middle-income status)', unit: 'USD', dir: 'up', agg: 'national', source: 'NPC', from: 'NPC MIP-1 dashboard (NSO national accounts)', freq: 'Annual', base: { y: 2018, v: 500 }, latest: { y: 2023, v: 623 }, target: 1086, tconfirm: true, nationalOnly: true, ref: 'MIP-1 APR 2023/24 (USD 1,086 cited as the lower middle-income threshold)' }
  ];
  N.byId = {}; N.CATALOGUE.forEach(function (d) { N.byId[d.id] = d; });
  N.THEMES = ['Local governance', 'Services and infrastructure', 'Human capital', 'Agriculture', 'Social protection and identity', 'Resilience', 'National milestones'];

  /* ---------------- Partner systems and data sharing agreements ---------------- */
  N.PARTNERS = {
    NRB: { name: 'National Registration Bureau', system: 'National Registration and Identification System (NRIS)', owner: 'National Registration Bureau, Ministry of Homeland Security',
      facts: ['About 12.5 million citizens aged 16 and over hold a national ID (2025).', 'Identity Verification and Authentication service: online face and fingerprint verification, and offline checks of the digitally signed QR code on the ID card.', 'Banks (RBM directive) and mobile networks (MACRA directive) are integrating with the NRB verification gateway; 5 institutions started piloting online biometric verification in 2025.', 'A digital ID wallet built on Hyperledger Indy is being rolled out.'],
      link: 'Request and response: the MIS asks "does this ID match this name and date of birth?" and receives match, life status and a transaction reference. The MIS keeps only an NRB token (or a salted hash), the result and the date. In the field, Points of Service verify the ID card QR code offline.' },
    UBR: { name: 'Unified Beneficiary Registry', system: 'Unified Beneficiary Registry, upgraded as the Malawi Social Registry', owner: 'Ministry of Finance and Economic Affairs (social protection), with district councils',
      facts: ['Household register used to target social cash transfers, public works and other programmes.', 'Upgraded in 2025 as the Malawi Social Registry with real-time NRB identity verification.', 'Over 4 million household records (75%) linked to the national ID by September 2025.'],
      link: 'Two-way. In: council aggregates (households, poverty bands, ID linkage) and a single household poverty band for bursary targeting. Out: CDF bursary awards to the programme register (by token) and referrals when a household circumstance changes. Rosters and household members are never copied into the MIS.' },
    DODMA: { name: 'Department of Disaster Management Affairs', system: 'Disaster Risk Management Information System (DRMIS)', owner: 'DoDMA, Office of the President and Cabinet',
      facts: ['Digital disaster reporting built with UNDP: offline field entry by civil protection committees, central dashboards.', 'Used in 13 councils and at the national Emergency Operations Centre during cyclones Jude and Chido (2025).', 'Predictive and risk analytics module planned.'],
      link: 'Two-way. In: disaster events, affected households per council and hazard zones. Out: the CDF asset register (location, type, status) for exposure mapping, and damage reports on CDF infrastructure for recovery planning. Only non-personal data moves.' },
    NPC: { name: 'National Planning Commission', system: 'MIP-1 dashboard and indicator data warehouse', owner: 'National Planning Commission',
      facts: ['Tracks MIP-1 and SDG progress; MDAs and local authorities report through data clinics and Pillar and Enabler Coordination Groups.', 'Indicator definitions follow the MIP-1 Indicator Handbook.'],
      link: 'Out: validated national and council aggregates for each reporting period, with reporting completeness. In: national milestones such as GNI per capita.' }
  };

  N.DSA_SEED = [
    { id: 'DSA-NRB', partner: 'NRB', title: 'Identity verification for CDF bursaries, loans, system users and Point of Service', legalBasis: 'National Registration Act 2010 (verification services); Data Protection Act 2024: processing necessary for a task carried out in the public interest, with notice and consent recorded at application', purposes: ['Bursary eligibility', 'Loan eligibility', 'System user onboarding', 'Point of Service identity check'],
      ops: { verify: { dir: 'out', fields: ['nid', 'name', 'dateOfBirth', 'purpose', 'consentRef'] }, verifyToken: { dir: 'out', fields: ['token', 'name', 'purpose', 'consentRef'] }, result: { dir: 'in', fields: ['match', 'lifeStatus', 'token', 'txnRef'] } },
      retention: 'Keep the result, date and NRB transaction reference for 7 years; never store the ID number, photo or fingerprints', dpia: 'DPIA-2026-01 (simulated)', signedOn: '2026-07-01', expires: '2029-06-30', status: 'Active' },
    { id: 'DSA-UBR', partner: 'UBR', title: 'Bursary targeting, benefit coordination and household updates', legalBasis: 'Data Protection Act 2024: public interest task under the National Social Support Policy; household notice given at UBR registration', purposes: ['Bursary targeting', 'Avoid double benefits', 'Household update referral', 'Council planning (aggregates)'],
      ops: { 'household.lookup': { dir: 'in', fields: ['povertyBand', 'programmes', 'nidLinked'] }, 'stats.pull': { dir: 'in', fields: ['households', 'ultraPoorPct', 'nidLinkedPct'] }, 'enrolment.push': { dir: 'out', fields: ['token', 'programme', 'amount', 'period', 'councilId'] }, 'update.referral': { dir: 'out', fields: ['hhId', 'changeType', 'councilId'] } },
      retention: 'Aggregates kept indefinitely; per-household poverty band kept with the bursary file for its life, then deleted', dpia: 'DPIA-2026-02 (simulated)', signedOn: '2026-08-15', expires: '2029-08-14', status: 'Active' },
    { id: 'DSA-DODMA', partner: 'DODMA', title: 'Disaster events, hazard zones and CDF infrastructure exposure', legalBasis: 'Disaster Risk Management Act 2023; non-personal data only', purposes: ['Risk-informed CDF appraisal', 'Recovery planning', 'Exposure mapping'],
      ops: { 'events.pull': { dir: 'in', fields: ['eventId', 'hazard', 'councils', 'householdsAffected', 'damage', 'location', 'status'] }, 'hazards.pull': { dir: 'in', fields: ['zoneId', 'hazard', 'location', 'radius', 'level'] }, 'damage.push': { dir: 'out', fields: ['assetId', 'assetType', 'location', 'damageLevel', 'estimatedCost', 'councilId', 'eventId'] }, 'assets.push': { dir: 'out', fields: ['assetId', 'assetType', 'location', 'status', 'value', 'councilId'] } },
      retention: 'Event and hazard data kept indefinitely (non-personal)', dpia: 'Not required (no personal data); screening note DPS-2026-03', signedOn: '2026-09-01', expires: '2029-08-31', status: 'Active' },
    { id: 'DSA-NPC', partner: 'NPC', title: 'MIP-1 and SDG indicator reporting', legalBasis: 'National Planning Commission Act 2017; aggregates only', purposes: ['MIP-1 progress reporting'],
      ops: { 'indicators.push': { dir: 'out', fields: ['indicatorCode', 'period', 'level', 'value', 'completeness'] }, 'milestones.pull': { dir: 'in', fields: ['indicatorCode', 'year', 'value'] } },
      retention: 'Aggregates kept indefinitely', dpia: 'Not required (aggregates)', signedOn: '2026-07-01', expires: '2030-06-30', status: 'Active' }
  ];

  /* ---------------- The single exchange gate ---------------- */
  N.ensure = function (st) {
    st = st || E.st;
    ['indicators', 'indValues', 'dsas', 'exchanges', 'partnerStats', 'disasters', 'hazards', 'referrals'].forEach(function (c) { if (!st[c]) st[c] = {}; });
    if (!Object.keys(st.indicators).length) N.seed(st);
    return st;
  };
  // ID numbers are withheld before fingerprinting: an 8-character ID could be brute-forced from its hash
  function redact(p) { if (Array.isArray(p)) return p.map(redact); if (!p || typeof p !== 'object') return p; var o = {}; Object.keys(p).forEach(function (k) { o[k] = k === 'nid' ? '[withheld]' : p[k]; }); return o; }
  N.exchange = function (partner, op, payload, o) {
    o = o || {}; N.ensure();
    var dsa = vals(E.st.dsas).filter(function (d) { return d.partner === partner; })[0];
    req(dsa, 'No data sharing agreement with ' + partner + ': exchange refused');
    req(dsa.status === 'Active', 'Data sharing agreement ' + dsa.id + ' is ' + dsa.status + ': exchange refused');
    req(E.today() <= dsa.expires, 'Data sharing agreement ' + dsa.id + ' expired on ' + dsa.expires + ': exchange refused');
    var spec = dsa.ops[op]; req(spec, 'Operation "' + op + '" is not covered by ' + dsa.id + ': exchange refused (purpose limitation)');
    var fields = o.fields || Object.keys(payload || {});
    var extra = fields.filter(function (f) { return spec.fields.indexOf(f) < 0; });
    req(!extra.length, 'Field(s) ' + extra.join(', ') + ' are not allowed by ' + dsa.id + ' for ' + op + ': exchange refused (data minimisation)');
    if (o.purpose) req(dsa.purposes.indexOf(o.purpose) >= 0, 'Purpose "' + o.purpose + '" is not in ' + dsa.id);
    var x = E.put('exchanges', { id: E.nextId('EXG-', 6), ts: E.ts(), partner: partner, dsaId: dsa.id, op: op, direction: spec.dir, purpose: o.purpose || dsa.purposes[0], fields: fields, count: o.count || 1,
      payloadHash: CDF.hash(redact(payload || {})), consentRef: o.consentRef || '', by: o.user ? o.user.id : 'system', councilId: o.councilId || '', status: o.status || 'Completed', note: o.note || '' });
    E.anchor('DATA_EXCHANGE', 'Exchange', x, o.user && o.user.role);
    return x;
  };

  /* ---------------- Simulated partner back ends (outside the MIS database) ---------------- */
  function fakeNid(seed) { var h = CDF.hash('SIM-NID|' + seed).toUpperCase().replace(/[^A-Z0-9]/g, ''); return 'S' + h.slice(0, 7); }
  function fakeDob(seed) { var h = parseInt(CDF.hash('DOB|' + seed).slice(0, 6), 16); return (2006 + h % 5) + '-' + U.pad(1 + h % 12, 2) + '-' + U.pad(1 + h % 28, 2); }
  N.sim = {
    nrbRegistry: function () {
      if (N._nrb && N._nrb.n === Object.keys(E.st.beneficiaries).length) return N._nrb.reg;
      var reg = { byToken: {}, byNid: {} };
      vals(E.st.beneficiaries).forEach(function (b) {
        if (reg.byToken[b.nidHash]) return;
        var p = { nid: fakeNid(b.nidHash), token: b.nidHash, name: b.name, dob: fakeDob(b.nidHash), life: 'Alive' };
        if (b.id === 'BUR-00013') p.name = 'Different Person';
        if (b.id === 'BUR-00052') p.life = 'Deceased';
        reg.byToken[p.token] = p; reg.byNid[p.nid] = p;
      });
      N._nrb = { n: Object.keys(E.st.beneficiaries).length, reg: reg }; return reg;
    },
    nrbMatch: function (p, name, dob) {
      if (!p) return 'No match';
      var same = function (a, b) { return String(a || '').trim().toLowerCase().replace(/\s+/g, ' ') === String(b || '').trim().toLowerCase().replace(/\s+/g, ' '); };
      if (!same(p.name, name) || (dob && dob !== p.dob)) return 'No match';
      return p.life === 'Deceased' ? 'Deceased' : 'Match';
    },
    ubrBand: function (key) { var h = parseInt(CDF.hash('UBR|' + key).slice(0, 4), 16) % 100; return h < 18 ? 'Ultra poor' : h < 45 ? 'Poor' : h < 75 ? 'Moderately poor' : 'Better off'; },
    ubrStats: function (c, k) {
      var h = parseInt(CDF.hash('UBRS|' + c.id).slice(0, 6), 16), cons = vals(E.st.constituencies).filter(function (x) { return x.councilId === c.id; }).length;
      return { households: cons * (7000 + h % 4000), ultraPoorPct: r1(10 + (h % 150) / 10), nidLinkedPct: r1(Math.min(97, 64 + (h % 120) / 10 + k * 6)) };
    },
    dodmaEvents: function (today) {
      var d = function (n) { return U.addDays(today, -n); };
      return [
        { id: 'DRMIS-SIM-2025-014', hazard: 'Floods', start: '2026-02-10', councils: { NSA: 8400, CHK: 6100 }, damage: { schools: 12, healthFacilities: 2, roadsKm: 40 }, status: 'Recovery', lat: -16.6, lng: 35.1, radiusKm: 40 },
        { id: 'DRMIS-SIM-2026-003', hazard: 'Strong winds', start: '2026-03-05', councils: { ZOD: 1200, MAC: 900 }, damage: { schools: 5, healthFacilities: 0, roadsKm: 0 }, status: 'Closed', lat: -15.2, lng: 35.45, radiusKm: 25 },
        { id: 'DRMIS-SIM-2026-021', hazard: 'Floods', start: '2026-04-18', councils: { KAR: 3200 }, damage: { schools: 4, healthFacilities: 1, roadsKm: 12 }, status: 'Recovery', lat: -9.95, lng: 33.92, radiusKm: 15 },
        { id: 'DRMIS-SIM-2026-030', hazard: 'Dry spell', start: '2026-08-02', councils: { SAL: 5000, BAL: 4200 }, damage: { schools: 0, healthFacilities: 0, roadsKm: 0 }, status: 'Response', lat: -14.4, lng: 34.7, radiusKm: 60 },
        { id: 'DRMIS-SIM-2026-041', hazard: 'Floods', start: d(3), councils: { KAR: 1450, RUM: 600 }, damage: { schools: 2, healthFacilities: 0, roadsKm: 6 }, status: 'Response', lat: -9.93, lng: 33.93, radiusKm: 20, fresh: true },
        { id: 'DRMIS-SIM-2026-042', hazard: 'Strong winds', start: d(1), councils: { PHA: 380 }, damage: { schools: 1, healthFacilities: 0, roadsKm: 0 }, status: 'Response', lat: -15.8, lng: 35.65, radiusKm: 10, fresh: true }
      ];
    }
  };
  N.verifyNrb = function (q) { var reg = N.sim.nrbRegistry(), p = q.token ? reg.byToken[q.token] : reg.byNid[String(q.nid || '').trim().toUpperCase()]; return { result: N.sim.nrbMatch(p, q.name, q.dob), token: p ? p.token : null, txnRef: 'NRB-SIM-' + CDF.hash((q.token || q.nid) + E.ts()).slice(0, 8).toUpperCase() }; };
  N.testIds = function (n) { var reg = N.sim.nrbRegistry(); return vals(reg.byNid).slice(0, n || 4).map(function (p) { return { nid: p.nid, name: p.name, dob: p.dob }; }); };

  /* ---------------- Seeding (plain data only: no ledger blocks, no ID sequences) ---------------- */
  N.seed = function (S) {
    var R = CDF.SEED_PARTS.rng(2063), today = S.meta.seededOn;
    ['indicators', 'indValues', 'dsas', 'exchanges', 'partnerStats', 'disasters', 'hazards', 'referrals'].forEach(function (c) { if (!S[c]) S[c] = {}; });
    N.CATALOGUE.forEach(function (d) { var x = {}; Object.keys(d).forEach(function (k) { x[k] = d[k]; }); S.indicators[d.id] = x; });
    N.DSA_SEED.forEach(function (d) { S.dsas[d.id] = JSON.parse(JSON.stringify(d)); });
    var councils = vals(S.councils), pilot = (root.CDF_CONFIG && root.CDF_CONFIG.pilotCouncils) || ['KAR', 'DED', 'ZOD'];
    var prone = { NSA: 1, CHK: 1, PHA: 1, ZOD: 1, MUL: 1, KAR: 1, MAN: 1, SAL: 1, BAL: 1, NKK: 1, MAC: 1 };
    function sim(id, c, k) {
      var city = c.type !== 'District', r = parseInt(CDF.hash('IND|' + id + '|' + c.id).slice(0, 6), 16) / 16777216 + (R() - 0.5) * 0.04;
      switch (id) {
        case 'IND-01': return Math.min(100, (city ? 95 + r * 3 : 83 + r * 10) + k * 1.2);
        case 'IND-02': return (city ? 42 + r * 22 : 5 + r * 11) + k * 1.3;
        case 'IND-03': return Math.min(99, 84 + r * 11 + k * 0.4);
        case 'IND-04': return city ? null : Math.round(1800 + r * 6400 + k * 150);
        case 'IND-05': return (city ? 22 + r * 18 : 3 + r * 9) + k * 0.4;
        case 'IND-06': return Math.min(100, 52 + r * 36 + k * 3);
        case 'IND-07': return Math.min(100, 28 + r * 40 + k * 4);
        case 'IND-08': return 6 + r * 22 + k;
        case 'IND-09': return Math.min(100, 58 + r * 32 + k * 2);
        case 'IND-10': return 45 + r * 30 + k * 2;
        case 'IND-11': return 22 + r * 34 + k * 2;
        case 'IND-13': return Math.min(97, 58 + r * 14 + k * 8);
        case 'IND-14': return Math.round(prone[c.id] ? 800 + R() * 11000 : R() * 1200);
        default: return null;
      }
    }
    function put(d, cid, k, v, status, extra) {
      var id = 'IV-' + d.id.slice(4) + '-' + cid + '-' + N.PERIODS[k].slice(2, 4) + N.PERIODS[k].slice(5);
      var rec = { id: id, indicatorId: d.id, councilId: cid, period: N.PERIODS[k], value: v === null ? null : (d.unit === '%' ? r1(v) : Math.round(v)), status: status, source: d.source, history: [{ d: k < N.CURRENT ? (2025 + k) + '-05-15' : U.addDays(today, -20), s: status }] };
      Object.keys(extra || {}).forEach(function (x) { rec[x] = extra[x]; });
      S.indValues[id] = rec; return rec;
    }
    N.CATALOGUE.forEach(function (d) {
      if (d.nationalOnly) { put(d, 'MW', 0, 619, 'Accepted'); put(d, 'MW', 1, 627, 'Accepted'); return; }
      councils.forEach(function (c) {
        var prev = null;
        for (var k = 0; k < N.CURRENT; k++) {
          var v = sim(d.id, c, k); if (v === null) { R(); continue; }
          prev = put(d, c.id, k, v, 'Accepted', { prev: prev ? prev.value : undefined, evidence: d.source === 'Council' ? 'Annual council report ' + N.PERIODS[k] : 'Snapshot of system data at year end' });
        }
        if (d.source !== 'Council' || !prev) return;
        var cur = sim(d.id, c, N.CURRENT), st;
        if (c.id === 'KAR') st = d.id === 'IND-01' ? 'Reported' : 'Draft';
        else if (c.id === 'DED') st = 'Validated';
        else if (c.id === 'ZOD') st = 'Approved';
        else { var x = R(); st = x < 0.55 ? 'Accepted' : x < 0.8 ? 'Approved' : null; }
        if (!st) return;
        var ev = st === 'Draft' ? 'Compiled from VDC and sector returns; awaiting M&E check' : 'Council quarterly report Q2 ' + N.PERIODS[N.CURRENT];
        put(d, c.id, N.CURRENT, cur, st, { prev: prev.value, evidence: ev, quarter: 'Q2' });
      });
    });
    // data-quality demonstration: a Dedza water figure keyed as 49 instead of 94 (AI rule R17)
    var dq = S.indValues['IV-01-DED-2627']; if (dq) { dq.value = 39; dq.evidence = 'Council quarterly report Q2 2026/27 (typing error to be caught)'; }

    // NRB: past verification results on the bursary register; a few still pending
    var reg = (function () { var keep = E.st; E.st = S; N._nrb = null; var r = N.sim.nrbRegistry(); E.st = keep; N._nrb = null; return r; })();
    vals(S.beneficiaries).forEach(function (b, i) {
      if (b.id === 'BUR-00013') b.status = 'Paid';
      if (i % 9 === 0 || b.id === 'BUR-00052') { b.nrb = { result: 'Pending', checkedOn: null }; if (b.id === 'BUR-00052') b.status = 'Approved'; return; }
      var p = reg.byToken[b.nidHash]; b.nrb = { result: N.sim.nrbMatch(p, b.name, null), checkedOn: U.addDays(today, -40 - (i % 30)), txnRef: 'NRB-SIM-' + CDF.hash(b.id).slice(0, 8).toUpperCase() };
    });
    // UBR aggregates as last pulled 35 days ago
    councils.forEach(function (c) { var keep = E.st; E.st = S; var s = N.sim.ubrStats(c, 1.6); E.st = keep; s.asOf = U.addDays(today, -35); s.councilId = c.id; s.id = 'UBR-' + c.id; s.partner = 'UBR'; S.partnerStats[s.id] = s; });
    // DoDMA: events already received, and hazard zones
    N.sim.dodmaEvents(today).forEach(function (ev) { if (ev.fresh) return; var x = JSON.parse(JSON.stringify(ev)); x.receivedOn = U.addDays(ev.start, 2); S.disasters[x.id] = x; });
    var kp = vals(S.projects).filter(function (p) { return p.councilId === 'KAR' && p.status === 'In progress'; })[0];
    var Z = [['HZ-KAR-01', 'Floods', 'KAR', kp ? kp.lat + 0.002 : -9.93, kp ? kp.lng : 33.93, 1500, 'High', 'North Rukuru river floodplain (simulated)'], ['HZ-KAR-02', 'Floods', 'KAR', -10.05, 34.05, 6000, 'Medium', 'Lakeshore flats (simulated)'],
      ['HZ-NSA-01', 'Floods', 'NSA', -16.92, 35.26, 6000, 'High', 'Lower Shire floodplain (simulated)'], ['HZ-CHK-01', 'Floods', 'CHK', -16.03, 34.80, 6000, 'High', 'Lower Shire floodplain (simulated)'],
      ['HZ-PHA-01', 'Floods and mudslides', 'PHA', -15.80, 35.65, 5000, 'High', 'Mulanje massif foothills (simulated)'], ['HZ-ZOD-01', 'Landslides', 'ZOD', -15.35, 35.30, 3000, 'Medium', 'Zomba plateau slopes (simulated)'],
      ['HZ-MAN-01', 'Floods', 'MAN', -14.48, 35.26, 4000, 'Medium', 'Lake Malawi shoreline (simulated)'], ['HZ-SAL-01', 'Dry spells', 'SAL', -13.78, 34.46, 20000, 'Medium', 'Dry-spell prone zone (simulated)']];
    Z.forEach(function (z) { S.hazards[z[0]] = { id: z[0], hazard: z[1], councilId: z[2], lat: z[3], lng: z[4], radiusM: z[5], level: z[6], name: z[7], source: 'DoDMA DRMIS (simulated)', receivedOn: U.addDays(today, -60) }; });
    // a few CDF projects already carry resilience measures
    vals(S.projects).filter(function (p) { return p.councilId === 'NSA' || p.councilId === 'CHK'; }).forEach(function (p, i) { if (i % 2 === 0) p.resilience = 'Raised plinth and flood-sized culverts'; });
    // projects of interest shown on the public portal (MoLGUC can add or remove)
    var act = vals(S.projects).filter(function (p) { return p.status === 'In progress'; }).sort(function (a, b) { return b.costEstimate - a.costEstimate; });
    var done = vals(S.projects).filter(function (p) { return p.status === 'Completed' && p.completedOn; }).sort(function (a, b) { return a.completedOn < b.completedOn ? 1 : -1; });
    act.slice(0, 2).forEach(function (p) { p.featured = 'Large investment under construction'; });
    done.slice(0, 2).forEach(function (p) { p.featured = 'Recently completed'; });
    if (kp) kp.featured = 'In a flood-risk area: resilience being checked';
    S.meta.national = { seeded: true, partners: Object.keys(N.PARTNERS) };
    return S;
  };

  /* ---------------- Calculation and roll-up ---------------- */
  function inFY(d, k) { return d && d >= N.fyStart(k) && d <= N.fyEnd(k); }
  function ratio(a, b) { return b ? a / b * 100 : null; }
  /* live value for a system-sourced indicator; filt optionally narrows to a constituency */
  N.live = function (id, cid, consId) {
    var st = E.st, k = N.CURRENT, inC = function (r) { return r.councilId === cid && (!consId || r.constituencyId === consId || (r.projectId && st.projects[r.projectId] && st.projects[r.projectId].constituencyId === consId)); };
    switch (id) {
      case 'IND-05': { if (consId) return null; var r = st.revenue[cid], t = st.transfers[cid]; if (!r || !t) return null; var col = Object.keys(r.sources).reduce(function (s, x) { return s + r.sources[x].reduce(function (a, b) { return a + b; }, 0); }, 0), rel = Object.keys(t.released).reduce(function (s, x) { return s + t.released[x]; }, 0); return ratio(col, col + rel); }
      case 'IND-08': { var P = vals(st.projects).filter(function (p) { return inC(p) && p.status === 'Completed'; }); if (!P.length) return null; return ratio(P.filter(function (p) { var kk = E.contractOf(p.id); return kk && p.completedOn && p.completedOn <= kk.end; }).length, P.length); }
      case 'IND-10': { var com = vals(st.projects).filter(function (p) { return inC(p) && ['Approved', 'In procurement', 'Contracted', 'In progress', 'Completed'].indexOf(p.status) >= 0; }).reduce(function (s, p) { return s + (p.costEstimate || 0); }, 0); if (!com) return null; var paid = vals(st.payments).filter(function (p) { return inC(p) && p.status === 'Paid'; }).reduce(function (s, p) { return s + p.amount; }, 0); return ratio(paid, com); }
      case 'IND-11': { var G = vals(st.grievances).filter(function (g) { return inC(g) && (g.status === 'Closed' || U.days(g.received, E.today()) > 30); }); if (!G.length) return null; return ratio(G.filter(function (g) { return g.status === 'Closed' && g.closedOn && U.days(g.received, g.closedOn) <= 30; }).length, G.length); }
      case 'IND-12': { if (consId) return null; var B = vals(st.beneficiaries).filter(function (b) { return b.councilId === cid; }); if (!B.length) return null; return ratio(B.filter(function (b) { return b.nrb && b.nrb.result === 'Match'; }).length, B.length); }
      case 'IND-13': { if (consId) return null; var s = st.partnerStats && st.partnerStats['UBR-' + cid]; return s ? s.nidLinkedPct : null; }
      case 'IND-14': { if (consId) return null; return vals(st.disasters).filter(function (d) { return inFY(d.start, k); }).reduce(function (s, d) { return s + (d.councils[cid] || 0); }, 0); }
      case 'IND-15': { var Z = vals(st.hazards).filter(function (z) { return z.level === 'High' && z.councilId === cid; }); var P2 = vals(st.projects).filter(function (p) { return inC(p) && ['Approved', 'In procurement', 'Contracted', 'In progress', 'Completed'].indexOf(p.status) >= 0 && Z.some(function (z) { return U.dist(p.lat, p.lng, z.lat, z.lng) < z.radiusM; }); }); if (!P2.length) return null; return ratio(P2.filter(function (p) { return p.resilience; }).length, P2.length); }
    }
    return null;
  };
  N.isLive = function (d) { return d.source !== 'Council' && !d.nationalOnly; };
  /* value of indicator d for council cid in period k: {v, status, rec} */
  N.value = function (d, cid, k) {
    if (typeof d === 'string') d = N.byId[d];
    if (k === N.CURRENT && N.isLive(d)) { var lv = N.live(d.id, cid); return { v: lv === null ? null : (d.unit === '%' ? r1(lv) : Math.round(lv)), status: 'Live', live: true }; }
    var rec = vals(E.st.indValues).filter(function (x) { return x.indicatorId === d.id && x.councilId === cid && x.period === N.PERIODS[k]; })[0];
    return rec ? { v: rec.value, status: rec.status, rec: rec } : { v: null, status: 'Not reported' };
  };
  /* roll council values up: level national | region (id) | council (id). counted: only values
     at or past "counts" statuses (Approved/Accepted by default; Live always counts) */
  N.COUNTS = ['Approved', 'Accepted', 'Live'];
  N.weight = function (cid) { return vals(E.st.constituencies).filter(function (c) { return c.councilId === cid; }).length || 1; };
  N.agg = function (d, level, id, k) {
    if (typeof d === 'string') d = N.byId[d];
    if (d.nationalOnly) { var nv = N.value(d, 'MW', Math.min(k, 1)); return { v: k === N.CURRENT ? null : nv.v, reported: 1, expected: 1 }; }
    var cs = vals(E.st.councils).filter(function (c) { return level === 'national' || (level === 'region' && c.regionId === id) || (level === 'council' && c.id === id); });
    if (d.districtOnly) cs = cs.filter(function (c) { return c.type === 'District'; });
    var got = cs.map(function (c) { var x = N.value(d, c.id, k); return { c: c, v: x.v, ok: x.v !== null && N.COUNTS.indexOf(x.status) >= 0 }; }).filter(function (x) { return x.ok; });
    var out = { reported: got.length, expected: cs.length, v: null };
    if (!got.length) return out;
    if (d.agg === 'sum') out.v = got.reduce(function (s, x) { return s + x.v; }, 0);
    else { var w = got.reduce(function (s, x) { return s + N.weight(x.c.id); }, 0); out.v = r1(got.reduce(function (s, x) { return s + x.v * N.weight(x.c.id); }, 0) / w); }
    return out;
  };
  /* on-track rating against a straight line from baseline to the 2030 target */
  N.rating = function (d, v, k) {
    if (v === null || v === undefined) return { cls: '', label: 'No data' };
    if (d.agg === 'sum' && d.source === 'Council') { var cm = N.agg(d, 'national', null, k); if (cm.reported < cm.expected) return { cls: 'warn', label: 'Incomplete (' + cm.reported + '/' + cm.expected + ')' }; }
    var b = d.base, b0 = b ? b.v : null, y0 = b ? b.y : null;
    if (!b) for (var j = 0; j < k && b0 === null; j++) { b0 = N.agg(d, 'national', null, j).v; y0 = N.yearOf(j); }
    if (!b && b0 === null) return { cls: '', label: 'Baseline year' };
    if (d.target === null || d.target === undefined || b0 === null) {
      var p = N.agg(d, 'national', null, Math.max(0, k - 1)).v; if (p === null || k === 0) return { cls: '', label: 'Baseline year' };
      var better = d.dir === 'up' ? v >= p : v <= p; return { cls: better ? 'ok' : 'warn', label: better ? 'Improving' : 'Worsening' };
    }
    var y = N.yearOf(k), exp = b0 + (d.target - b0) * Math.max(0, Math.min(1, (y - y0) / (2030 - y0))), need = exp - b0;
    if (Math.abs(need) < 1e-9) return v >= d.target ? { cls: 'ok', label: 'Target met' } : { cls: 'warn', label: 'Watch' };
    var prog = (v - b0) / need;
    return prog >= 0.9 ? { cls: 'ok', label: 'On track' } : prog >= 0.5 ? { cls: 'warn', label: 'Slow' } : { cls: 'bad', label: 'Off track' };
  };
  N.fmt = function (d, v) { if (v === null || v === undefined) return '-'; return d.unit === '%' ? v.toFixed(1) + '%' : d.unit === 'USD' ? 'USD ' + Math.round(v).toLocaleString('en-US') : Math.round(v).toLocaleString('en-US') + ' ' + d.unit; };
  N.councilRows = function (d, k) { return vals(E.st.councils).filter(function (c) { return !d.districtOnly || c.type === 'District'; }).map(function (c) { var x = N.value(d, c.id, k); return { c: c, v: x.v, status: x.status, rec: x.rec }; }); };
  N.hazardHits = function (p) { return vals(E.st.hazards || {}).filter(function (z) { return z.councilId === p.councilId && U.dist(p.lat, p.lng, z.lat, z.lng) < z.radiusM; }); };
  N.eventsFor = function (cid) { return vals(E.st.disasters || {}).filter(function (d) { return d.councils[cid]; }).sort(function (a, b) { return a.start < b.start ? 1 : -1; }); };

  /* ---------------- Indicator reporting workflow ----------------
     Draft (compiled from VDC and sector returns) -> Reported (M&E officer) -> Validated (DPD)
     -> Approved (Controlling Officer, anchored) -> Accepted (MoLGUC) -> published to NPC. */
  function councilOf(u, f) { var cid = f.councilId || (u && u.scope && E.st.councils[u.scope] ? u.scope : 'KAR'); req(E.st.councils[cid], 'Choose a council'); if (u && u.scope && u.scope !== '*' && u.scope !== cid && ['admin', 'molg'].indexOf(u.role) < 0) throw new Error('Outside your area'); return cid; }
  function step(v, s, u, note) { v.status = s; v.history = v.history || []; v.history.push({ d: E.today(), s: s, by: u ? u.id : 'system', note: note || '' }); E.put('indValues', v); }
  function curPrev(ind, cid) { var x = N.value(ind, cid, N.CURRENT - 1); return x.v; }
  A['indicator.report'] = { label: 'Report a council indicator', on: 'none', roles: ['me', 'dpd', 'admin'],
    fields: function () { return [{ k: 'indicatorId', l: 'Indicator', t: 'select', o: N.CATALOGUE.filter(function (d) { return d.source === 'Council'; }).map(function (d) { return [d.id, d.code + ' ' + d.name + ' (' + d.unit + ')']; }) }, { k: 'value', l: 'Value for ' + N.PERIODS[N.CURRENT], t: 'number' }, { k: 'evidence', l: 'Evidence (report, survey or register)', t: 'text', d: 'Council quarterly report Q2 ' + N.PERIODS[N.CURRENT] }]; },
    run: function (_, f, u) {
      N.ensure(); var d = N.byId[f.indicatorId]; req(d && d.source === 'Council', 'Choose a council-reported indicator');
      var cid = councilOf(u, f); req(f.value !== '' && f.value !== undefined && !isNaN(+f.value), 'Enter a value'); var v = +f.value;
      req(v >= 0 && (d.unit !== '%' || v <= 100), d.unit === '%' ? 'A percentage must be between 0 and 100' : 'Value cannot be negative'); req(f.evidence, 'Evidence reference required');
      var cur = N.value(d, cid, N.CURRENT).rec;
      if (cur) { req(['Draft', 'Returned', 'Reported'].indexOf(cur.status) >= 0, 'Already ' + cur.status + '; ask the DPD to return it first'); cur.value = d.unit === '%' ? r1(v) : Math.round(v); cur.evidence = f.evidence; step(cur, 'Reported', u); return d.code + ' for ' + E.st.councils[cid].name + ' reported (' + N.fmt(d, cur.value) + ')'; }
      var id = 'IV-' + d.id.slice(4) + '-' + cid + '-' + N.PERIODS[N.CURRENT].slice(2, 4) + N.PERIODS[N.CURRENT].slice(5);
      var rec = { id: id, indicatorId: d.id, councilId: cid, period: N.PERIODS[N.CURRENT], value: d.unit === '%' ? r1(v) : Math.round(v), prev: curPrev(d, cid), source: 'Council', evidence: f.evidence, quarter: 'Q2', history: [] };
      step(rec, 'Reported', u); return d.code + ' for ' + E.st.councils[cid].name + ' reported (' + N.fmt(d, rec.value) + ')';
    } };
  A['indicator.submit'] = { label: 'Check and report indicator', on: 'indvalue', roles: ['me', 'admin'], when: function (v) { return ['Draft', 'Returned'].indexOf(v.status) >= 0 || 'Not a draft'; },
    fields: function (v) { var d = N.byId[v.indicatorId]; return [{ k: 'info', l: d.code + ' ' + d.name + '. Last year: ' + N.fmt(d, v.prev) + '.' + (v.returnNote ? ' Returned: ' + v.returnNote : ''), t: 'info' }, { k: 'value', l: 'Value (' + d.unit + ')', t: 'number', d: v.value }, { k: 'evidence', l: 'Evidence', t: 'text', d: v.evidence || '' }]; },
    run: function (v, f, u) { var d = N.byId[v.indicatorId], x = f.value === undefined || f.value === '' ? v.value : +f.value; req(x !== null && !isNaN(x) && x >= 0 && (d.unit !== '%' || x <= 100), 'Enter a valid value'); req(f.evidence || v.evidence, 'Evidence reference required'); v.value = d.unit === '%' ? r1(x) : Math.round(x); v.evidence = f.evidence || v.evidence; step(v, 'Reported', u); return v.id + ' reported to the DPD (' + N.fmt(d, v.value) + ')'; } };
  A['indicator.validate'] = { label: 'Validate indicator (DPD)', on: 'indvalue', roles: ['dpd', 'admin'], when: function (v) { return v.status === 'Reported' || 'Not awaiting validation'; },
    fields: function (v) { var d = N.byId[v.indicatorId]; return [{ k: 'info', l: d.name + ': ' + N.fmt(d, v.value) + ' (last year ' + N.fmt(d, v.prev) + '). Evidence: ' + (v.evidence || '-'), t: 'info' }, { k: 'ok', l: 'I have checked the value against the evidence', t: 'check' }]; },
    run: function (v, f, u) { req(f.ok, 'Confirm that you checked the evidence'); step(v, 'Validated', u); return v.id + ' validated; sent to the Controlling Officer'; } };
  A['indicator.approve'] = { label: 'Approve indicator (Controlling Officer)', on: 'indvalue', roles: ['co', 'admin'], when: function (v) { return v.status === 'Validated' || 'Not validated'; },
    fields: function (v) { var d = N.byId[v.indicatorId]; return [{ k: 'info', l: d.name + ': ' + N.fmt(d, v.value) + ' (last year ' + N.fmt(d, v.prev) + ')', t: 'info' }, { k: 'sign', l: 'Approve and send to MoLGUC', t: 'check', d: true }]; },
    run: function (v, f, u) { req(f.sign, 'Signature required'); step(v, 'Approved', u); E.anchor('INDICATOR_APPROVED', 'IndicatorValue', v, u && u.role); E.notify('alert', 'MoLGUC M&E', 'Indicator ' + v.id + ' approved by ' + E.st.councils[v.councilId].name, v.id); return v.id + ' approved, anchored and sent to MoLGUC'; } };
  A['indicator.accept'] = { label: 'Accept into national figures (MoLGUC)', on: 'indvalue', roles: ['molg', 'admin'], when: function (v) { return v.status === 'Approved' || 'Not approved by the council'; }, fields: function () { return []; },
    run: function (v, f, u) { step(v, 'Accepted', u); E.anchor('INDICATOR_ACCEPTED', 'IndicatorValue', v, u && u.role); return v.id + ' accepted into the national figures'; } };
  A['indicator.return'] = { label: 'Return indicator for correction', on: 'indvalue', roles: ['dpd', 'co', 'molg', 'admin'], when: function (v) { return ['Reported', 'Validated', 'Approved'].indexOf(v.status) >= 0 || 'Nothing to return'; },
    fields: function () { return [{ k: 'reason', l: 'Reason', t: 'text', d: 'Value does not match the evidence; please check' }]; },
    run: function (v, f, u) { req(f.reason, 'Give a reason'); v.returnNote = f.reason; step(v, 'Returned', u, f.reason); E.notify('alert', 'Council M&E officer ' + v.councilId, 'Indicator ' + v.id + ' returned: ' + f.reason, v.id); return v.id + ' returned to the council M&E officer'; } };
  A['indicator.publish'] = { label: 'Publish national figures to the NPC MIP-1 dashboard', on: 'none', roles: ['molg', 'admin'],
    fields: function () { return [{ k: 'info', l: 'Sends the national value and reporting completeness of every council and system indicator for ' + N.PERIODS[N.CURRENT] + ' (aggregates only, no personal data).', t: 'info' }]; },
    run: function (_, f, u) {
      N.ensure(); var rows = N.CATALOGUE.filter(function (d) { return !d.nationalOnly; }).map(function (d) { var a = N.agg(d, 'national', null, N.CURRENT); return { indicatorCode: d.code, period: N.PERIODS[N.CURRENT], level: 'National', value: a.v, completeness: a.reported + '/' + a.expected }; });
      var x = N.exchange('NPC', 'indicators.push', rows, { user: u, count: rows.length, fields: ['indicatorCode', 'period', 'level', 'value', 'completeness'], purpose: 'MIP-1 progress reporting' });
      return rows.length + ' national indicator values published to the NPC MIP-1 dashboard (simulated) as ' + x.id;
    } };

  /* ---------------- NRB: identity verification ---------------- */
  var PURPOSES = ['Bursary eligibility', 'Loan eligibility', 'System user onboarding', 'Point of Service identity check'];
  A['nrb.verify'] = { label: 'Verify a national ID with NRB', on: 'none', roles: ['records', 'finance', 'dpd', 'pos', 'admin'],
    fields: function () { return [{ k: 'nid', l: 'National ID number', t: 'text' }, { k: 'name', l: 'Full name as on the ID', t: 'text' }, { k: 'dob', l: 'Date of birth', t: 'date' }, { k: 'purpose', l: 'Purpose', t: 'select', o: PURPOSES }, { k: 'consentRef', l: 'Consent or notice reference (form number)', t: 'text', d: 'CDF-BUR-CONSENT-' }, { k: 'consent', l: 'The person was told why and agreed to the check', t: 'check' }]; },
    run: function (_, f, u) {
      req(f.consent, 'Record the notice and consent before checking'); req(f.nid && /^[A-Z0-9]{8}$/i.test(String(f.nid).trim()), 'The national ID number has 8 letters and digits'); req(f.name, 'Enter the name as on the ID');
      N.exchange('NRB', 'verify', { nid: f.nid, name: f.name, dateOfBirth: f.dob || '', purpose: f.purpose, consentRef: f.consentRef }, { user: u, purpose: f.purpose || PURPOSES[0], consentRef: f.consentRef, fields: ['nid', 'name', 'dateOfBirth', 'purpose', 'consentRef'] });
      var r = N.verifyNrb({ nid: f.nid, name: f.name, dob: f.dob });
      N.exchange('NRB', 'result', { match: r.result, txnRef: r.txnRef }, { user: u, purpose: f.purpose || PURPOSES[0], fields: ['match', 'txnRef'] });
      return 'NRB result: ' + r.result + ' (' + r.txnRef + '). The ID number was not stored.';
    } };
  function verifyOne(b, u, consentRef) {
    var r = N.verifyNrb({ token: b.nidHash, name: b.name });
    b.nrb = { result: r.result, checkedOn: E.today(), txnRef: r.txnRef, consentRef: consentRef || b.consentRef || 'Bursary application form' };
    if (r.result !== 'Match' && b.status === 'Approved') b.status = 'On hold';
    E.put('beneficiaries', b); return r.result;
  }
  A['beneficiary.verify'] = { label: 'Verify with NRB', on: 'beneficiary', roles: ['records', 'finance', 'dpd', 'admin'], when: function (b) { return !b.nrb || b.nrb.result === 'Pending' || 'Already checked (' + b.nrb.result + ')'; },
    fields: function () { return [{ k: 'consentRef', l: 'Consent reference', t: 'text', d: 'Bursary application form, consent section' }]; },
    run: function (b, f, u) { N.exchange('NRB', 'verifyToken', { token: b.nidHash, name: b.name }, { user: u, purpose: 'Bursary eligibility', consentRef: f.consentRef, councilId: b.councilId, fields: ['token', 'name', 'consentRef'] }); var res = verifyOne(b, u, f.consentRef); N.exchange('NRB', 'result', { match: res }, { user: u, purpose: 'Bursary eligibility', councilId: b.councilId, fields: ['match', 'txnRef'] }); return b.id + ': NRB ' + res + (b.status === 'On hold' ? '; bursary put on hold' : ''); } };
  A['nrb.batch'] = { label: 'Verify all pending bursary beneficiaries with NRB', on: 'none', roles: ['records', 'finance', 'dpd', 'admin'],
    fields: function (_, u) { return [{ k: 'councilId', l: 'Council', t: 'select', o: vals(E.st.councils).filter(function (c) { return !u || u.scope === '*' || u.scope === c.id; }).map(function (c) { return [c.id, c.name]; }) }]; },
    run: function (_, f, u) {
      var cid = councilOf(u, f), B = vals(E.st.beneficiaries).filter(function (b) { return b.councilId === cid && (!b.nrb || b.nrb.result === 'Pending'); }); req(B.length, 'No pending beneficiaries in ' + E.st.councils[cid].name);
      N.exchange('NRB', 'verifyToken', B.map(function (b) { return { token: b.nidHash, name: b.name }; }), { user: u, purpose: 'Bursary eligibility', councilId: cid, count: B.length, fields: ['token', 'name'] });
      var res = {}; B.forEach(function (b) { var r = verifyOne(b, u); res[r] = (res[r] || 0) + 1; });
      N.exchange('NRB', 'result', res, { user: u, purpose: 'Bursary eligibility', councilId: cid, count: B.length, fields: ['match', 'txnRef'] });
      return B.length + ' checked with NRB: ' + Object.keys(res).map(function (k) { return res[k] + ' ' + k; }).join(', ');
    } };

  /* ---------------- UBR / Malawi Social Registry ---------------- */
  A['ubr.lookup'] = { label: 'Get household poverty band from UBR', on: 'beneficiary', roles: ['dpd', 'records', 'admin'], when: function (b) { return (b.nrb && b.nrb.result === 'Match') || 'Verify the ID with NRB first'; }, fields: function () { return []; },
    run: function (b, f, u) { var band = N.sim.ubrBand(b.nidHash); N.exchange('UBR', 'household.lookup', { povertyBand: band }, { user: u, purpose: 'Bursary targeting', councilId: b.councilId, fields: ['povertyBand', 'programmes'] }); b.ubr = { band: band, checkedOn: E.today() }; E.put('beneficiaries', b); return b.id + ': household is ' + band + ' in the social registry'; } };
  A['ubr.pullStats'] = { label: 'Pull council figures from UBR', on: 'none', roles: ['dpd', 'molg', 'admin'], fields: function () { return [{ k: 'info', l: 'Fetches aggregate figures only: households, share ultra poor, share linked to a national ID.', t: 'info' }]; },
    run: function (_, f, u) {
      N.ensure(); var cs = vals(E.st.councils).filter(function (c) { return !u || u.scope === '*' || u.scope === c.id; });
      cs.forEach(function (c) { var s = N.sim.ubrStats(c, 2); s.asOf = E.today(); s.councilId = c.id; s.id = 'UBR-' + c.id; s.partner = 'UBR'; E.put('partnerStats', s); });
      var x = N.exchange('UBR', 'stats.pull', {}, { user: u, purpose: 'Council planning (aggregates)', count: cs.length, fields: ['households', 'ultraPoorPct', 'nidLinkedPct'] });
      return 'UBR figures updated for ' + cs.length + ' council' + (cs.length > 1 ? 's' : '') + ' (' + x.id + ')';
    } };
  A['ubr.pushEnrolments'] = { label: 'Send bursary awards to the UBR programme register', on: 'none', roles: ['dpd', 'finance', 'admin'],
    fields: function (_, u) { return [{ k: 'councilId', l: 'Council', t: 'select', o: vals(E.st.councils).filter(function (c) { return !u || u.scope === '*' || u.scope === c.id; }).map(function (c) { return [c.id, c.name]; }) }]; },
    run: function (_, f, u) {
      var cid = councilOf(u, f), B = vals(E.st.beneficiaries).filter(function (b) { return b.councilId === cid && b.status === 'Paid' && b.nrb && b.nrb.result === 'Match' && !b.ubrPushed; });
      req(B.length, 'No verified, paid awards waiting to be sent');
      N.exchange('UBR', 'enrolment.push', B.map(function (b) { return { token: b.nidHash, programme: 'CDF bursary', amount: b.amount, period: N.PERIODS[N.CURRENT], councilId: cid }; }), { user: u, purpose: 'Avoid double benefits', councilId: cid, count: B.length, fields: ['token', 'programme', 'amount', 'period', 'councilId'] });
      B.forEach(function (b) { b.ubrPushed = E.today(); E.put('beneficiaries', b); });
      return B.length + ' bursary awards sent to the UBR programme register (by token, no names)';
    } };
  A['ubr.refer'] = { label: 'Refer a household update to UBR', on: 'none', roles: ['pos', 'dpd', 'admin'],
    fields: function () { return [{ k: 'hhId', l: 'UBR household number', t: 'text', d: 'HH-KAR-' }, { k: 'changeType', l: 'What changed', t: 'select', o: ['Household size', 'Death in household', 'Disability', 'Relocation', 'Disaster loss'] }, { k: 'note', l: 'Note for the social welfare office (kept in the council, not sent)', t: 'text' }]; },
    run: function (_, f, u) {
      req(/^HH-[A-Z]{3}-\d{3,}$/.test(String(f.hhId || '').trim().toUpperCase()), 'UBR household numbers look like HH-KAR-000123'); var cid = String(f.hhId).trim().toUpperCase().slice(3, 6);
      N.exchange('UBR', 'update.referral', { hhId: f.hhId, changeType: f.changeType, councilId: cid }, { user: u, purpose: 'Household update referral', councilId: cid, fields: ['hhId', 'changeType', 'councilId'], status: 'Awaiting UBR validation' });
      var id = E.nextId('REF-', 5); E.put('referrals', { id: id, hhId: String(f.hhId).trim().toUpperCase(), changeType: f.changeType || 'Household size', note: f.note || '', councilId: cid, on: E.today(), by: u ? u.id : 'system', status: 'Sent to UBR' });
      return 'Referral ' + id + ' sent to UBR for validation by the social welfare office';
    } };

  /* ---------------- DoDMA / DRMIS ---------------- */
  A['dodma.sync'] = { label: 'Get new disaster events and hazard zones from DoDMA', on: 'none', roles: ['dpd', 'molg', 'admin', 'engineer'], fields: function () { return []; },
    run: function (_, f, u) {
      N.ensure(); var fresh = N.sim.dodmaEvents(E.st.meta.seededOn || E.today()).filter(function (e) { return e.start <= E.today() && !E.st.disasters[e.id]; });
      N.exchange('DODMA', 'events.pull', fresh.map(function (e) { return { eventId: e.id, hazard: e.hazard, councils: e.councils, householdsAffected: e.councils, damage: e.damage, location: [e.lat, e.lng], status: e.status }; }), { user: u, purpose: 'Recovery planning', count: fresh.length, fields: ['eventId', 'hazard', 'councils', 'householdsAffected', 'damage', 'location', 'status'] });
      N.exchange('DODMA', 'hazards.pull', {}, { user: u, purpose: 'Risk-informed CDF appraisal', count: Object.keys(E.st.hazards).length, fields: ['zoneId', 'hazard', 'location', 'radius', 'level'] });
      var hit = 0;
      fresh.forEach(function (e) {
        var x = JSON.parse(JSON.stringify(e)); delete x.fresh; x.receivedOn = E.today(); E.put('disasters', x);
        Object.keys(e.councils).forEach(function (cid) {
          var P = vals(E.st.projects).filter(function (p) { return p.councilId === cid && ['Contracted', 'In progress', 'Completed'].indexOf(p.status) >= 0 && U.dist(p.lat, p.lng, e.lat, e.lng) < e.radiusKm * 1000; });
          hit += P.length; E.notify('alert', 'DPD and works engineer ' + cid, 'DoDMA ' + e.id + ' (' + e.hazard + '): ' + e.councils[cid] + ' households affected; ' + P.length + ' CDF project(s) in the area to inspect', e.id);
        });
      });
      return fresh.length ? fresh.length + ' new DoDMA event(s): ' + fresh.map(function (e) { return e.hazard + ' (' + Object.keys(e.councils).join(', ') + ')'; }).join('; ') + '. ' + hit + ' CDF project(s) in affected areas; councils alerted.' : 'No new DoDMA events since the last sync';
    } };
  A['project.resilience'] = { label: 'Record disaster resilience measures', on: 'project', roles: ['engineer', 'dpd', 'admin'], when: function (p) { return ['Cancelled', 'Completed'].indexOf(p.status) < 0 || 'Project closed'; },
    fields: function (p) { var z = N.hazardHits(p); return [{ k: 'info', l: z.length ? 'Site is in: ' + z.map(function (x) { return x.level + ' ' + x.hazard + ' zone ' + x.id; }).join('; ') : 'Site is not in a mapped DoDMA hazard zone', t: 'info' }, { k: 'measures', l: 'Measures in the design and BoQ', t: 'text', d: 'Raised plinth 600 mm, flood-sized culverts, roof tie-downs' }]; },
    run: function (p, f, u) { req(f.measures, 'Describe the measures'); p.resilience = f.measures; p.resilienceOn = E.today(); E.put('projects', p); return 'Resilience measures recorded for ' + p.id; } };
  A['dodma.reportDamage'] = { label: 'Report disaster damage to DoDMA', on: 'project', roles: ['engineer', 'dpd', 'admin'], when: function (p) { return ['In progress', 'Completed', 'Contracted'].indexOf(p.status) >= 0 || 'Only for contracted, ongoing or completed works'; },
    fields: function (p) { var ev = N.eventsFor(p.councilId); return [{ k: 'eventId', l: 'DoDMA event', t: 'select', o: ev.length ? ev.map(function (e) { return [e.id, e.id + ' ' + e.hazard + ' ' + e.start]; }) : [['', 'No event recorded for this council']] }, { k: 'damageLevel', l: 'Damage', t: 'select', o: ['Minor', 'Partial', 'Severe', 'Destroyed'] }, { k: 'estimatedCost', l: 'Estimated repair cost (MWK)', t: 'number', d: Math.round((p.costEstimate || 0) * 0.15) }]; },
    run: function (p, f, u) {
      req(f.eventId, 'Choose the DoDMA event (sync events first)'); req(E.st.disasters[f.eventId], 'Unknown DoDMA event');
      N.exchange('DODMA', 'damage.push', { assetId: p.id, assetType: p.sector, location: [p.lat, p.lng], damageLevel: f.damageLevel, estimatedCost: +f.estimatedCost || 0, councilId: p.councilId, eventId: f.eventId }, { user: u, purpose: 'Recovery planning', councilId: p.councilId });
      p.damage = { eventId: f.eventId, level: f.damageLevel || 'Minor', cost: +f.estimatedCost || 0, on: E.today() }; E.put('projects', p);
      return 'Damage to ' + p.id + ' reported to DoDMA DRMIS (simulated) under ' + f.eventId;
    } };
  A['dodma.shareAssets'] = { label: 'Share the CDF asset register with DoDMA', on: 'none', roles: ['dpd', 'molg', 'admin'],
    fields: function (_, u) { return [{ k: 'councilId', l: 'Council', t: 'select', o: (u && u.scope === '*' ? [['*', 'All councils']] : []).concat(vals(E.st.councils).filter(function (c) { return !u || u.scope === '*' || u.scope === c.id; }).map(function (c) { return [c.id, c.name]; })) }]; },
    run: function (_, f, u) {
      var all = f.councilId === '*' && u && u.scope === '*', cid = all ? '' : councilOf(u, f);
      var P = vals(E.st.projects).filter(function (p) { return (all || p.councilId === cid) && ['Contracted', 'In progress', 'Completed'].indexOf(p.status) >= 0; }); req(P.length, 'No CDF assets to share');
      var x = N.exchange('DODMA', 'assets.push', P.map(function (p) { return { assetId: p.id, assetType: p.sector, location: [p.lat, p.lng], status: p.status, value: p.costEstimate, councilId: p.councilId }; }), { user: u, purpose: 'Exposure mapping', councilId: cid, count: P.length, fields: ['assetId', 'assetType', 'location', 'status', 'value', 'councilId'] });
      return P.length + ' CDF assets shared with DoDMA for exposure mapping (' + x.id + ')';
    } };

  /* ---------------- Projects of interest on the public portal ---------------- */
  A['project.feature'] = { label: 'Show on the public portal as a project of interest', on: 'project', roles: ['molg', 'co', 'admin'], when: function (p) { return p.status !== 'Cancelled' || 'Cancelled'; },
    fields: function (p) { return [{ k: 'reason', l: p.featured ? 'Currently featured: ' + p.featured + '. Leave empty to remove it.' : 'Why the public should follow this project', t: 'text', d: p.featured ? '' : 'Flagship investment for the district' }]; },
    run: function (p, f, u) { if (f.reason) { p.featured = f.reason; p.featuredBy = u ? u.id : 'system'; } else { delete p.featured; } E.put('projects', p); return p.featured ? p.id + ' is now a project of interest on the public portal' : p.id + ' removed from the public portal highlights'; } };
  N.featured = function () { return vals(E.st.projects).filter(function (p) { return p.featured && p.status !== 'Cancelled'; }).sort(function (a, b) { return b.costEstimate - a.costEstimate; }); };

  /* ---------------- Data sharing agreements ---------------- */
  A['dsa.toggle'] = { label: 'Suspend or reinstate agreement', on: 'dsa', roles: ['admin', 'molg'], fields: function (d) { return [{ k: 'reason', l: d.status === 'Active' ? 'Reason for suspension (e.g. breach notified to MACRA)' : 'Reason for reinstating', t: 'text' }]; },
    run: function (d, f, u) { req(f.reason, 'Give a reason'); d.status = d.status === 'Active' ? 'Suspended' : 'Active'; d.log = (d.log || []).concat([{ d: E.today(), by: u ? u.id : 'system', s: d.status, reason: f.reason }]); E.put('dsas', d); return d.id + ' is now ' + d.status + (d.status === 'Suspended' ? ': all exchanges with ' + d.partner + ' are blocked' : ''); } };

  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
