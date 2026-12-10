/* CDF-LGMIS workflow engine: lifecycle actions, control gates, notifications,
   hash-chained ledger and AI integrity rules. Pure JavaScript, no DOM, so it runs in the
   browser (web, mobile, USSD simulator) and in Node for automated tests. */
(function (root) {
  var CDF = root.CDF = root.CDF || {};
  var sha = root.sha256 || (typeof require !== 'undefined' ? require('./sha256.js') : null);
  CDF.hash = function (x) { return sha(typeof x === 'string' ? x : canon(x)); };
  function canon(o) {
    if (o === null || typeof o !== 'object') return JSON.stringify(o);
    if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
    return '{' + Object.keys(o).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(o[k]); }).join(',') + '}';
  }
  CDF.canon = canon;
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
  function addDays(s, n) { var d = new Date(s.slice(0, 10) + 'T09:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function days(a, b) { return Math.round((new Date(b.slice(0, 10) + 'T00:00:00') - new Date(a.slice(0, 10) + 'T00:00:00')) / 864e5); }
  function dist(aLat, aLng, bLat, bLng) { var R = 6371000, t = Math.PI / 180, dLa = (bLat - aLat) * t, dLo = (bLng - aLng) * t; var x = Math.sin(dLa / 2) ** 2 + Math.cos(aLat * t) * Math.cos(bLat * t) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  function vals(o) { return Object.keys(o || {}).map(function (k) { return o[k]; }); }
  function mwk(n) { return 'MWK ' + Math.round(n || 0).toLocaleString('en-US'); }

  var E = CDF.E = { st: null, clock: null, dirty: [], blocks: [], listeners: [], seq: {} };
  E.cfg = function () { return (root.CDF_CONFIG && root.CDF_CONFIG.rules) || {}; };
  E.today = function () { return E.clock || iso(new Date()); };
  E.ts = function () { var d = new Date(); return E.clock ? E.clock + 'T' + pad(9 + (E._tick = ((E._tick || 0) + 1) % 8), 2) + ':' + pad((E._tick * 7) % 60, 2) + ':00' : iso(d) + 'T' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2) + ':' + pad(d.getSeconds(), 2); };
  E.util = { pad: pad, iso: iso, addDays: addDays, days: days, dist: dist, vals: vals, mwk: mwk };
  E.load = function (state) { E.st = state; E.dirty = []; E.blocks = []; E._flags = null; };
  E.put = function (coll, rec) { E.st[coll][rec.id] = rec; E.dirty.push([coll, rec.id]); E._flags = null; return rec; };
  E.nextId = function (prefix, w) { var k = prefix; var n = 0; var re = new RegExp('^' + prefix.replace(/[-]/g, '\\-') + '(\\d+)$'); if (E.seq[k] === undefined) { Object.keys(E.st).forEach(function (c) { if (Array.isArray(E.st[c]) || typeof E.st[c] !== 'object') return; Object.keys(E.st[c]).forEach(function (id) { var m = id.match(re); if (m) n = Math.max(n, +m[1]); }); }); E.seq[k] = n; } E.seq[k] += 1; return prefix + pad(E.seq[k], w || 5); };
  E.council = function (cid) { return E.st.councils[cid]; };
  E.cons = function (id) { return E.st.constituencies[id]; };
  E.proj = function (id) { return E.st.projects[id]; };

  /* ---------------- Ledger (hash chain, mirrors Hyperledger anchoring) ---------------- */
  E.blockHash = function (b) { return sha([b.i, b.ts, b.type, b.rt, b.rid, b.dh, b.ph].join('|')); };
  E.views = {
    Project: function (p) { return { id: p.id, title: p.title, constituencyId: p.constituencyId, designId: p.designId, costEstimate: p.costEstimate, lat: p.lat, lng: p.lng }; },
    ProcurementCase: function (c) { return { id: c.id, projectId: c.projectId, method: c.method, winnerId: c.winnerId || null, amount: c.awardAmount || null }; },
    Contract: function (c) { return { id: c.id, projectId: c.projectId, supplierId: c.supplierId, value: c.value, start: c.start, end: c.end }; },
    Release: function (r) { return { id: r.id, projectId: r.projectId, amount: r.amount, kind: r.kind }; },
    Inspection: function (x) { return { id: x.id, contractId: x.contractId, date: x.date, lat: x.lat, lng: x.lng, progress: x.progress, photoHash: x.photoHash }; },
    Certificate: function (c) { return { id: c.id, contractId: c.contractId, amount: c.amount, cumulativePct: c.cumulativePct }; },
    Payment: function (p) { return { id: p.id, ref: p.certificateId || p.releaseId || null, amount: p.amount, supplierId: p.supplierId, bankAccount: p.bankAccount, bankRef: p.bankRef || null }; },
    Document: function (d) { var v = { id: d.id, title: d.title, sha256: d.sha256 }; if (d.pageHashes && d.pageHashes.length > 1) v.pages = d.pageHashes; if (d.version > 1) v.version = d.version; return v; },
    Need: function (n) { return { id: n.id, constituencyId: n.constituencyId, sector: n.sector, description: n.description }; },
    Grievance: function (g) { return { id: g.id, category: g.category, text: g.text }; },
    FlagReview: function (f) { return { id: f.id, outcome: f.outcome }; },
    // national development indicators and data exchanges with NRB, UBR, DoDMA and NPC: only
    // non-personal metadata is fingerprinted, never an ID number or a household record
    IndicatorValue: function (v) { return { id: v.id, indicatorId: v.indicatorId, councilId: v.councilId, period: v.period, value: v.value }; },
    Exchange: function (x) { return { id: x.id, partner: x.partner, op: x.op, direction: x.direction, fields: x.fields, count: x.count, payloadHash: x.payloadHash }; }
  };
  var COLL = { Project: 'projects', ProcurementCase: 'cases', Contract: 'contracts', Release: 'releases', Inspection: 'inspections', Certificate: 'certificates', Payment: 'payments', Document: 'documents', Need: 'needs', Grievance: 'grievances', FlagReview: 'flagReviews', IndicatorValue: 'indValues', Exchange: 'exchanges' };
  E.COLL = COLL;
  E.anchor = function (eventType, rt, rec, actorRole) {
    var L = E.st.ledger, prev = L.length ? L[L.length - 1].h : '0'.repeat(64);
    var b = { i: L.length, ts: E.ts(), type: eventType, rt: rt, rid: rec.id, dh: CDF.hash(E.views[rt](rec)), ph: prev, actor: actorRole || 'system' };
    b.h = E.blockHash(b); L.push(b); E.blocks.push(b); return b;
  };
  E.verifyChain = function () {
    var L = E.st.ledger, bad = [];
    for (var i = 0; i < L.length; i++) { var b = L[i]; if (b.h !== E.blockHash(b) || (i > 0 && b.ph !== L[i - 1].h) || b.i !== i) bad.push(i); }
    return { ok: bad.length === 0, blocks: L.length, bad: bad };
  };
  E.historyOf = function (rt, id) { return E.st.ledger.filter(function (b) { return b.rt === rt && b.rid === id; }); };
  E.verifyRecord = function (rt, id) {
    var rec = E.st[COLL[rt]][id]; var hist = E.historyOf(rt, id);
    if (!rec) return { ok: false, reason: 'Record not found', hist: hist };
    if (!hist.length) return { ok: null, reason: 'Not yet anchored on the ledger', hist: hist };
    var last = hist[hist.length - 1], now = CDF.hash(E.views[rt](rec));
    return { ok: now === last.dh, reason: now === last.dh ? 'Record matches its ledger fingerprint' : 'MISMATCH: the record was changed after it was anchored', current: now, anchored: last.dh, block: last, hist: hist };
  };

  /* ---------------- Notifications and audit ---------------- */
  E.notify = function (channel, to, text, ref) { if (E.noNotify) return; var id = E.nextId('N', 6); E.put('notifications', { id: id, ts: E.ts(), channel: channel, to: to, text: text, ref: ref || '' }); };
  E.audit = function (user, action, ref, detail) { var id = E.nextId('A', 6); E.put('audit', { id: id, ts: E.ts(), user: user ? user.id : 'system', role: user ? user.role : 'system', action: action, ref: ref, detail: detail || '' }); };
  E.communityPhones = function (p) { var n = p && p.needId && E.st.needs[p.needId]; return n && n.phone ? n.phone : 'ward subscribers ' + (p ? p.constituencyId : ''); };

  /* ---------------- Helpers on the project graph ---------------- */
  E.appraisalOf = function (pid) { return vals(E.st.appraisals).filter(function (a) { return a.projectId === pid; })[0]; };
  E.caseOf = function (pid) { return vals(E.st.cases).filter(function (c) { return c.projectId === pid && c.status !== 'Cancelled'; })[0]; };
  E.contractOf = function (pid) { return vals(E.st.contracts).filter(function (c) { return c.projectId === pid; })[0]; };
  E.bidsOf = function (cid) { return vals(E.st.bids).filter(function (b) { return b.caseId === cid; }); };
  E.inspOf = function (kid) { return vals(E.st.inspections).filter(function (x) { return x.contractId === kid; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }); };
  E.certsOf = function (kid) { return vals(E.st.certificates).filter(function (x) { return x.contractId === kid; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; }); };
  E.paysOf = function (kid) { return vals(E.st.payments).filter(function (x) { return x.contractId === kid; }); };
  E.relOf = function (pid) { return vals(E.st.releases).filter(function (x) { return x.projectId === pid; }); };
  E.paidOn = function (kid) { return E.paysOf(kid).filter(function (p) { return p.status === 'Paid'; }).reduce(function (s, p) { return s + p.amount; }, 0); };
  E.lastInsp = function (kid) { var a = E.inspOf(kid); return a[a.length - 1]; };
  E.method = function (amount) { var t = E.cfg().thresholds || []; for (var i = 0; i < t.length; i++) if (amount <= t[i].max) return t[i].method; return 'Open national competitive bidding'; };
  E.committed = function (consId, exceptId) { return vals(E.st.projects).filter(function (p) { return p.constituencyId === consId && p.status !== 'Cancelled' && p.id !== exceptId; }).reduce(function (s, p) { return s + (p.costEstimate || 0); }, 0); };
  E.inScope = function (user, rec) {
    if (!user) return true; var s = user.scope; if (!s || s === '*') return true;
    var cid = rec.councilId || (rec.constituencyId && E.cons(rec.constituencyId) && E.cons(rec.constituencyId).councilId) || (rec.projectId && E.proj(rec.projectId) && E.proj(rec.projectId).councilId);
    if (user.role === 'contractor') { return rec.supplierId === s || rec.status === 'Advertised' || (rec.projectId && E.contractOf(rec.projectId) && E.contractOf(rec.projectId).supplierId === s); }
    if (s.length === 1) { var c = E.council(cid); return c && c.regionId === s; }
    return cid === s;
  };

  /* ---------------- Council sections and sectors (EDMS filing) ---------------- */
  E.SECTIONS = ['Administration', 'Finance', 'Planning and Development', 'Public Works', 'Education', 'Health', 'Agriculture', 'Water and Environment', 'Community Development and Social Welfare', 'Human Resources', 'Procurement (PDU)', 'Lands and Physical Planning', 'Internal Audit', 'Trade and Markets'];
  E.SECTORS = ['Education', 'Health', 'Water', 'Roads and bridges', 'Agriculture', 'Markets', 'Youth and sports', 'Governance and administration', 'Finance and revenue', 'Land and housing', 'Social protection'];
  var CLASS_SECTION = { 'Contract': 'Procurement (PDU)', 'Bill of quantities': 'Public Works', 'Works certificate': 'Public Works', 'Financial record': 'Finance', 'Council minutes': 'Administration', 'Human resources file': 'Human Resources', 'Land record': 'Lands and Physical Planning', 'CDF project file': 'Planning and Development', 'Correspondence': 'Administration' };
  var CLASS_SECTOR = { 'Financial record': 'Finance and revenue', 'Council minutes': 'Governance and administration', 'Human resources file': 'Governance and administration', 'Land record': 'Land and housing', 'Correspondence': 'Governance and administration' };
  E.docSection = function (d) { return d.section || CLASS_SECTION[d.recordClass] || 'Administration'; };
  E.docSector = function (d) { var p = d.projectId && E.st.projects[d.projectId]; return d.sector || (p && p.sector) || CLASS_SECTOR[d.recordClass] || 'Governance and administration'; };
  E.docPages = function (d) { return d.pages || (d.pageHashes && d.pageHashes.length) || 1; };

  /* ---------------- Actions ----------------
     Each action: on (object type), roles, when(obj) -> true | 'reason', fields(obj), run(obj, f, user) -> message */
  var A = E.actions = {};
  function req(cond, msg) { if (!cond) throw new Error(msg); }
  A['need.submit'] = { label: 'Submit a community need', on: 'none', roles: ['citizen', 'vdc', 'pos', 'cdfc', 'admin', 'system'],
    fields: function () { return [{ k: 'constituencyId', l: 'Constituency', t: 'constituency' }, { k: 'sector', l: 'Sector', t: 'select', o: ['Education', 'Health', 'Water', 'Roads and bridges', 'Agriculture', 'Markets', 'Youth and sports'] }, { k: 'description', l: 'What is needed', t: 'text' }, { k: 'beneficiaries', l: 'People who benefit', t: 'number', d: 800 }, { k: 'phone', l: 'Phone for SMS updates', t: 'text', d: '+265 99 000 0000' }, { k: 'lat', l: 'Latitude', t: 'number' }, { k: 'lng', l: 'Longitude', t: 'number' }]; },
    run: function (_, f, u) {
      req(f.constituencyId && E.cons(f.constituencyId), 'Choose a valid constituency'); req(f.description && f.description.length > 5, 'Describe the need');
      var c = E.cons(f.constituencyId), id = E.nextId('NEED-', 5);
      var n = E.put('needs', { id: id, constituencyId: c.id, councilId: c.councilId, sector: f.sector || 'Education', description: f.description, beneficiaries: +f.beneficiaries || 0, phone: f.phone || '', lat: +f.lat || c.lat, lng: +f.lng || c.lng, channel: f.channel || (u && u.role === 'pos' ? 'Point of Service' : u && u.role === 'citizen' ? 'Mobile app' : 'Web'), status: 'Submitted', rank: null, submittedOn: E.today(), by: u ? u.id : 'system' });
      E.anchor('NEED_SUBMITTED', 'Need', n, u && u.role);
      if (n.phone) E.notify('sms', n.phone, 'CDF: your request ' + id + ' was received for ' + c.name + '. Reply STOP to opt out.', id);
      return 'Need ' + id + ' submitted';
    } };
  A['need.rank'] = { label: 'Rank need with VDC/ADC minutes', on: 'need', roles: ['vdc', 'cdfc', 'admin', 'system'], when: function (n) { return n.status === 'Submitted' || 'Already ranked'; },
    fields: function () { return [{ k: 'rank', l: 'Priority rank (1 = highest)', t: 'number', d: 1 }, { k: 'minutes', l: 'Meeting minutes reference', t: 'text', d: 'VDC minutes ' + E.today() }]; },
    run: function (n, f) { n.status = 'Ranked'; n.rank = +f.rank || 1; n.minutes = f.minutes; E.put('needs', n); return 'Need ranked ' + n.rank; } };
  A['need.convert'] = { label: 'Create project proposal (CDF Committee)', on: 'need', roles: ['cdfc', 'admin', 'system'], when: function (n) { return n.status === 'Ranked' || 'Need must be ranked first'; },
    fields: function (n) { var ds = vals(E.st.designs).filter(function (d) { return d.sector === n.sector; }); return [{ k: 'title', l: 'Project title', t: 'text', d: n.description }, { k: 'designId', l: 'Standard design', t: 'select', o: (ds.length ? ds : vals(E.st.designs)).map(function (d) { return [d.id, d.name + ' (' + mwk(d.unitCost) + ')']; }) }, { k: 'qty', l: 'Quantity (units or km)', t: 'number', d: 1 }]; },
    run: function (n, f, u) {
      var d = E.st.designs[f.designId] || vals(E.st.designs)[0], qty = Math.max(1, +f.qty || 1), cost = d.unitCost * qty, c = E.cons(n.constituencyId);
      var room = c.ceilingProjects - E.committed(c.id);
      req(cost <= room, 'Blocked by ceiling control: ' + mwk(cost) + ' exceeds remaining project ceiling of ' + mwk(room) + ' for ' + c.name);
      var yr = E.today().slice(0, 4), id = E.nextId('CDF-' + c.councilId + '-' + yr + '-', 4);
      var p = E.put('projects', { id: id, title: f.title || n.description, sector: d.sector, designId: d.id, qty: qty, costEstimate: cost, constituencyId: c.id, councilId: c.councilId, regionId: E.council(c.councilId).regionId, lat: n.lat, lng: n.lng, needId: n.id, status: 'Proposed', proposedOn: E.today(), funder: 'CDF', history: [{ d: E.today(), s: 'Proposed' }] });
      n.status = 'Converted'; n.projectId = id; E.put('needs', n);
      return 'Project ' + id + ' proposed within ceiling';
    } };
  /* Direct project proposal: used when a CDF Committee captures a proposal from a paper form
     or the web form. It still needs the community ranking minutes, records the need behind the
     project, and passes the same ceiling control as need.convert; appraisal and Gate A follow. */
  A['project.propose'] = { label: 'Capture a project proposal (CDF Committee)', on: 'none', roles: ['cdfc', 'admin', 'system'],
    fields: function () { return [{ k: 'constituencyId', l: 'Constituency', t: 'constituency' }, { k: 'title', l: 'Project title', t: 'text' }, { k: 'designId', l: 'Standard design', t: 'select', o: vals(E.st.designs).map(function (d) { return [d.id, d.name + ' (' + mwk(d.unitCost) + ')']; }) }, { k: 'qty', l: 'Quantity (units or km)', t: 'number', d: 1 }, { k: 'minutes', l: 'VDC/ADC ranking minutes reference', t: 'text' }, { k: 'rank', l: 'Community priority rank', t: 'number', d: 1 }, { k: 'beneficiaries', l: 'People who benefit', t: 'number', d: 800 }, { k: 'lat', l: 'Latitude', t: 'number' }, { k: 'lng', l: 'Longitude', t: 'number' }]; },
    run: function (_, f, u) {
      var c = E.cons(f.constituencyId); req(c, 'Choose a valid constituency'); req(f.title && String(f.title).length > 5, 'Give the project a title');
      req(f.minutes && String(f.minutes).length > 3, 'The VDC/ADC ranking minutes reference is required');
      var d = E.st.designs[f.designId]; req(d, 'Choose a standard design');
      var qty = Math.max(1, +f.qty || 1), cost = d.unitCost * qty, room = c.ceilingProjects - E.committed(c.id);
      req(cost <= room, 'Blocked by ceiling control: ' + mwk(cost) + ' exceeds remaining project ceiling of ' + mwk(room) + ' for ' + c.name);
      var lat = +f.lat || c.lat, lng = +f.lng || c.lng, nid = E.nextId('NEED-', 5);
      var n = E.put('needs', { id: nid, constituencyId: c.id, councilId: c.councilId, sector: d.sector, description: f.title, beneficiaries: +f.beneficiaries || 0, phone: '', lat: lat, lng: lng, channel: f.channel || 'Web form', status: 'Converted', rank: +f.rank || 1, minutes: f.minutes, submittedOn: E.today(), by: u ? u.id : 'system' });
      E.anchor('NEED_SUBMITTED', 'Need', n, u && u.role);
      var id = E.nextId('CDF-' + c.councilId + '-' + E.today().slice(0, 4) + '-', 4);
      E.put('projects', { id: id, title: f.title, sector: d.sector, designId: d.id, qty: qty, costEstimate: cost, constituencyId: c.id, councilId: c.councilId, regionId: E.council(c.councilId).regionId, lat: lat, lng: lng, needId: nid, status: 'Proposed', proposedOn: E.today(), funder: 'CDF', source: f.channel || 'Web form', history: [{ d: E.today(), s: 'Proposed' }] });
      n.projectId = id; E.put('needs', n);
      return 'Project ' + id + ' proposed within ceiling';
    } };
  A['project.startAppraisal'] = { label: 'Start technical appraisal', on: 'project', roles: ['dpd', 'admin', 'system'], when: function (p) { return p.status === 'Proposed' || p.status === 'Returned' || 'Not awaiting appraisal'; },
    fields: function () { return []; },
    run: function (p) { setStatus(p, 'Under appraisal'); var a = E.appraisalOf(p.id); if (!a) { a = { id: E.nextId('APR-', 5), projectId: p.id, checklist: {}, ess: null, boqTotal: null, status: 'Open' }; } a.status = 'Open'; E.put('appraisals', a); return 'Appraisal opened'; } };
  A['project.appraise'] = { label: 'Complete appraisal (checklist, ESS, BoQ)', on: 'project', roles: ['dpd', 'engineer', 'admin', 'system'], when: function (p) { return p.status === 'Under appraisal' || 'Appraisal not open'; },
    fields: function (p) { var d = E.st.designs[p.designId]; return [{ k: 'site', l: 'Site visited and land available', t: 'check', d: true }, { k: 'ddp', l: 'In District Development Plan', t: 'check', d: true }, { k: 'design', l: 'Standard design applies', t: 'check', d: true }, { k: 'om', l: 'Operation and maintenance plan agreed', t: 'check', d: true }, { k: 'ess', l: 'Environmental and social category', t: 'select', o: ['C', 'B', 'A'] }, { k: 'boqTotal', l: 'BoQ total (library estimate ' + mwk(d.unitCost * p.qty) + ')', t: 'number', d: d.unitCost * p.qty }]; },
    run: function (p, f) {
      var miss = ['site', 'ddp', 'design', 'om'].filter(function (k) { return !f[k]; });
      req(!miss.length, 'Checklist incomplete: ' + miss.join(', '));
      var a = E.appraisalOf(p.id); a.checklist = { site: true, ddp: true, design: true, om: true }; a.ess = f.ess || 'C'; a.boqTotal = +f.boqTotal || p.costEstimate; a.status = 'Complete'; a.completedOn = E.today(); E.put('appraisals', a);
      p.costEstimate = a.boqTotal; setStatus(p, 'Appraised'); return 'Appraisal complete; submitted for approval';
    } };
  A['project.approve'] = { label: 'Approve project (Gate A, e-signature)', on: 'project', roles: ['co', 'admin', 'system'], gate: 'A', when: function (p) { return p.status === 'Appraised' || 'Needs a completed appraisal'; },
    fields: function () { return [{ k: 'sign', l: 'I sign this approval electronically', t: 'check', d: true }]; },
    run: function (p, f, u) {
      req(f.sign, 'Signature required'); var c = E.cons(p.constituencyId);
      req(E.committed(c.id, p.id) + p.costEstimate <= c.ceilingProjects, 'Blocked by ceiling control after appraisal');
      setStatus(p, 'Approved'); p.approvedOn = E.today(); p.qr = 'verify#' + p.id; E.put('projects', p);
      E.anchor('PROJECT_APPROVED', 'Project', p, u && u.role);
      var w = E.nextId('WS-', 5); E.put('workspaces', { id: w, scope: 'project', ref: p.id, title: p.title, councilId: p.councilId, members: ['u-eng', 'u-pmc', 'u-dpd'], created: E.today() });
      E.notify('sms', E.communityPhones(p), 'CDF: project ' + p.id + ' "' + p.title + '" was approved. Track it by dialling ' + ((root.CDF_CONFIG || {}).ussdCode || '*384#') + '.', p.id);
      return 'Approved and anchored on the ledger';
    } };
  A['project.return'] = { label: 'Return for correction', on: 'project', roles: ['co', 'admin'], when: function (p) { return p.status === 'Appraised' || 'Only appraised projects can be returned'; },
    fields: function () { return [{ k: 'reason', l: 'Reason', t: 'text', d: 'Revise BoQ' }]; }, run: function (p, f) { setStatus(p, 'Returned'); p.returnReason = f.reason; E.put('projects', p); return 'Returned'; } };
  A['project.openProcurement'] = { label: 'Open procurement case', on: 'project', roles: ['pdu', 'admin', 'system'], when: function (p) { return p.status === 'Approved' || 'Project must be approved (Gate A)'; },
    fields: function (p) { return [{ k: 'closing', l: 'Bid closing date', t: 'date', d: addDays(E.today(), 21) }, { k: 'info', l: 'Method set by threshold: ' + E.method(p.costEstimate), t: 'info' }]; },
    run: function (p, f) {
      var id = E.nextId('PC-', 5); E.put('cases', { id: id, projectId: p.id, councilId: p.councilId, method: E.method(p.costEstimate), estimate: p.costEstimate, opened: E.today(), closing: f.closing || addDays(E.today(), 21), status: 'Advertised', coi: [] });
      setStatus(p, 'In procurement'); return 'Procurement case ' + id + ' advertised (' + E.method(p.costEstimate) + ')';
    } };
  A['case.bid'] = { label: 'Submit bid', on: 'case', roles: ['contractor', 'pdu', 'admin', 'system'], when: function (c) { return c.status === 'Advertised' || 'Bidding closed'; },
    fields: function (c, u) { return [{ k: 'supplierId', l: 'Bidder', t: u && u.role === 'contractor' ? 'hidden' : 'supplier', d: u && u.role === 'contractor' ? u.scope : '' }, { k: 'amount', l: 'Bid amount (estimate ' + mwk(c.estimate) + ')', t: 'number', d: Math.round(c.estimate * 0.97) }]; },
    run: function (c, f, u) {
      var sid = (u && u.role === 'contractor') ? u.scope : f.supplierId; var s = E.st.suppliers[sid]; req(s, 'Choose a registered supplier'); req(s.verified && !s.debarred, 'Supplier not verified or debarred');
      req(!E.bidsOf(c.id).some(function (b) { return b.supplierId === sid; }), 'This supplier has already bid');
      var id = E.nextId('BID-', 6); E.put('bids', { id: id, caseId: c.id, supplierId: sid, amount: +f.amount, sealedHash: CDF.hash(sid + '|' + f.amount + '|' + E.ts()), submitted: E.today() });
      return 'Sealed bid ' + id + ' received';
    } };
  A['case.simBids'] = { label: 'Add simulated bids (demo)', on: 'case', roles: ['pdu', 'admin'], when: function (c) { return c.status === 'Advertised' || 'Bidding closed'; }, fields: function () { return []; },
    run: function (c) { var ss = vals(E.st.suppliers).filter(function (s) { return !E.bidsOf(c.id).some(function (b) { return b.supplierId === s.id; }); }); for (var i = 0; i < 3 && ss.length; i++) { var s = ss.splice(Math.floor(Math.random() * ss.length), 1)[0]; E.put('bids', { id: E.nextId('BID-', 6), caseId: c.id, supplierId: s.id, amount: Math.round(c.estimate * (0.9 + Math.random() * 0.2)), sealedHash: CDF.hash(s.id + c.id + i), submitted: E.today() }); } return '3 simulated bids added'; } };
  A['case.open'] = { label: 'Open bids (time-locked register)', on: 'case', roles: ['pdu', 'admin', 'system'], when: function (c) { return (c.status === 'Advertised' && E.bidsOf(c.id).length >= 1) || 'Needs at least one bid and status Advertised'; },
    fields: function () { return []; },
    run: function (c, f, u) { c.status = 'Bids opened'; c.openedOn = E.today(); c.register = E.bidsOf(c.id).map(function (b) { return [b.supplierId, b.amount]; }); E.put('cases', c); E.anchor('BIDS_OPENED', 'ProcurementCase', c, u && u.role); return E.bidsOf(c.id).length + ' bids opened and register anchored'; } };
  A['case.evaluate'] = { label: 'Evaluate bids (IPDC)', on: 'case', roles: ['ipdc', 'admin', 'system'], when: function (c) { return c.status === 'Bids opened' || 'Bids not opened'; },
    fields: function (c) { var b = E.bidsOf(c.id).sort(function (x, y) { return x.amount - y.amount; }); return [{ k: 'coi', l: 'I declare no conflict of interest with any bidder', t: 'check', d: true }, { k: 'winnerId', l: 'Lowest evaluated responsive bidder', t: 'select', o: b.map(function (x) { return [x.supplierId, E.st.suppliers[x.supplierId].name + ' ' + mwk(x.amount)]; }) }]; },
    run: function (c, f, u) { req(f.coi, 'Conflict of interest declaration is mandatory before evaluation'); var b = E.bidsOf(c.id).filter(function (x) { return x.supplierId === f.winnerId; })[0] || E.bidsOf(c.id).sort(function (x, y) { return x.amount - y.amount; })[0];
      c.coi.push({ user: u ? u.id : 'system', personId: u ? u.personId : null, date: E.today() }); c.winnerId = b.supplierId; c.awardAmount = b.amount; c.status = 'Evaluated'; c.evaluatedOn = E.today(); E.put('cases', c); return 'Recommended ' + E.st.suppliers[b.supplierId].name; } };
  A['case.award'] = { label: 'Approve award', on: 'case', roles: ['ipdc', 'admin', 'system'], when: function (c) { return c.status === 'Evaluated' || 'Not evaluated'; },
    fields: function (c) { var need = c.awardAmount > (E.cfg().ppdaNoObjectionAbove || 5e8); return need ? [{ k: 'noObjection', l: 'PPDA no-objection reference (required above threshold)', t: 'text', d: 'PPDA/NOB/' + E.today().slice(0, 4) + '/' + Math.floor(Math.random() * 900 + 100) }] : []; },
    run: function (c, f, u) {
      if (c.awardAmount > (E.cfg().ppdaNoObjectionAbove || 5e8)) req(f.noObjection, 'PPDA no-objection is required above the threshold');
      c.noObjection = c.awardAmount > (E.cfg().ppdaNoObjectionAbove || 5e8) ? f.noObjection : null; c.status = 'Awarded'; c.awardedOn = E.today(); E.put('cases', c); E.anchor('AWARD_APPROVED', 'ProcurementCase', c, u && u.role);
      var p = E.proj(c.projectId), id = E.nextId('CT-', 5);
      E.put('contracts', { id: id, projectId: p.id, caseId: c.id, councilId: p.councilId, supplierId: c.winnerId, value: c.awardAmount, start: addDays(E.today(), 7), end: addDays(E.today(), 7 + 180), status: 'Draft', variations: [] });
      E.notify('sms', E.st.suppliers[c.winnerId].phone, 'CDF: award approved for ' + p.id + ' value ' + mwk(c.awardAmount) + '. Contract ' + id + ' ready for signing.', p.id);
      return 'Award approved; contract ' + id + ' drafted';
    } };
  A['contract.sign'] = { label: 'Sign contract and request advance', on: 'contract', roles: ['co', 'admin', 'system'], when: function (k) { return k.status === 'Draft' || 'Already signed'; },
    fields: function (k) { return [{ k: 'sign', l: 'Sign for the council', t: 'check', d: true }, { k: 'advPct', l: 'Advance % (cap ' + Math.round((E.cfg().advanceCapPct || 0.2) * 100) + '%)', t: 'number', d: 20 }]; },
    run: function (k, f, u) {
      req(f.sign, 'Signature required'); var pct = Math.min(+f.advPct || 0, (E.cfg().advanceCapPct || 0.2) * 100);
      k.status = 'Active'; k.signedOn = E.today(); k.advancePct = pct; E.put('contracts', k); E.anchor('CONTRACT_SIGNED', 'Contract', k, u && u.role);
      var p = E.proj(k.projectId); setStatus(p, 'Contracted');
      if (pct > 0) E.put('releases', { id: E.nextId('REL-', 5), projectId: p.id, contractId: k.id, councilId: p.councilId, kind: 'Advance', amount: Math.round(k.value * pct / 100), requested: E.today(), status: 'Requested', evidence: [k.caseId, k.id] });
      return 'Contract signed; advance release requested from NLGFC';
    } };
  A['release.approve'] = { label: 'Approve release (NLGFC)', on: 'release', roles: ['nlgfc', 'admin', 'system'], gate: 'B', when: function (r) { return r.status === 'Requested' || 'Not pending'; },
    fields: function (r) { return [{ k: 'info', l: 'Evidence: ' + (r.evidence || []).join(', '), t: 'info' }]; },
    run: function (r, f, u) {
      var k = E.st.contracts[r.contractId]; req(k && k.status === 'Active', 'Gate B: contract must be signed before any release');
      if (r.kind === 'Certificate') { var c = E.st.certificates[r.certificateId]; req(c && c.status === 'Approved', 'Gate C: release needs an approved works certificate'); }
      r.status = 'Released'; r.releasedOn = E.today(); E.put('releases', r); E.anchor('FUNDS_RELEASED', 'Release', r, u && u.role);
      var p = E.proj(r.projectId);
      if (r.kind === 'Advance') { var s = E.st.suppliers[k.supplierId]; var pay = E.put('payments', { id: E.nextId('PV-', 6), contractId: k.id, projectId: p.id, councilId: p.councilId, releaseId: r.id, kind: 'Advance', supplierId: s.id, bankAccount: s.bankAccount, invoiceNo: 'ADV-' + k.id, amount: r.amount, created: E.today(), status: 'Paid', paidOn: E.today(), bankRef: 'IFMIS-' + CDF.hash(r.id).slice(0, 10).toUpperCase() }); E.anchor('PAYMENT_CONFIRMED', 'Payment', pay, 'finance'); setStatus(p, 'In progress'); }
      return r.kind + ' release of ' + mwk(r.amount) + ' approved';
    } };
  A['inspection.submit'] = { label: 'Record site inspection (GPS + photo)', on: 'contract', roles: ['engineer', 'pmc', 'regional', 'admin', 'system'], when: function (k) { return k.status === 'Active' || 'Contract not active'; },
    fields: function (k) { var p = E.proj(k.projectId), li = E.lastInsp(k.id); return [{ k: 'progress', l: 'Physical progress %', t: 'number', d: Math.min(100, (li ? li.progress : 0) + 25) }, { k: 'lat', l: 'GPS latitude', t: 'number', d: +(p.lat + 0.0004).toFixed(6) }, { k: 'lng', l: 'GPS longitude', t: 'number', d: +(p.lng + 0.0003).toFixed(6) }, { k: 'photo', l: 'Site photo', t: 'file' }, { k: 'notes', l: 'Notes', t: 'text', d: 'Works on schedule' }]; },
    run: function (k, f, u) {
      var p = E.proj(k.projectId), prog = Math.max(0, Math.min(100, +f.progress || 0));
      var x = E.put('inspections', { id: E.nextId('INS-', 6), contractId: k.id, projectId: p.id, councilId: p.councilId, date: E.today(), by: u ? u.id : 'system', role: u ? u.role : 'system', progress: prog, lat: +f.lat || p.lat, lng: +f.lng || p.lng, photoHash: f.photoHash || CDF.hash('photo|' + k.id + '|' + E.today() + '|' + prog), photoName: f.photoName || 'site.jpg', notes: f.notes || '' });
      x.distance = Math.round(dist(p.lat, p.lng, x.lat, x.lng)); E.put('inspections', x);
      E.anchor('INSPECTION_SUBMITTED', 'Inspection', x, u && u.role);
      return 'Inspection saved (' + prog + '%, ' + x.distance + ' m from site)' + (x.distance > (E.cfg().geofenceMetres || 200) ? ' - outside geofence, flagged' : '');
    } };
  A['certificate.raise'] = { label: 'Raise works certificate (engineer)', on: 'contract', roles: ['engineer', 'admin', 'system'], when: function (k) { if (k.status !== 'Active') return 'Contract not active'; var li = E.lastInsp(k.id); if (!li) return 'Gate C: no inspection recorded'; if (days(li.date, E.today()) > (E.cfg().inspectionWindowDays || 14)) return 'Gate C: last inspection older than ' + (E.cfg().inspectionWindowDays || 14) + ' days'; if (E.certsOf(k.id).some(function (c) { return c.status !== 'Paid' && c.status !== 'Rejected'; })) return 'A certificate is already in process'; return true; },
    fields: function (k) { var li = E.lastInsp(k.id); return [{ k: 'cumulativePct', l: 'Cumulative % certified (latest inspection ' + li.progress + '%)', t: 'number', d: li.progress }]; },
    run: function (k, f) {
      var pct = Math.max(0, Math.min(100, +f.cumulativePct || 0)), gross = Math.round(k.value * pct / 100), paid = E.paidOn(k.id), pending = E.certsOf(k.id).filter(function (c) { return c.status === 'Approved'; }).reduce(function (s, c) { return s + c.amount; }, 0);
      var amt = gross - paid - pending; req(amt > 0, 'Nothing to certify: value already paid or certified');
      var c = E.put('certificates', { id: E.nextId('WC-', 6), contractId: k.id, projectId: k.projectId, councilId: k.councilId, cumulativePct: pct, amount: amt, inspectionId: E.lastInsp(k.id).id, raised: E.today(), status: 'Engineer signed', signatures: ['engineer'] });
      return 'Certificate ' + c.id + ' for ' + mwk(amt) + ' raised';
    } };
  A['certificate.pmcSign'] = { label: 'Sign certificate (PMC)', on: 'certificate', roles: ['pmc', 'admin', 'system'], when: function (c) { return c.status === 'Engineer signed' || 'Not awaiting PMC'; }, fields: function () { return [{ k: 'ok', l: 'Community confirms the works exist and match', t: 'check', d: true }]; },
    run: function (c, f) { req(f.ok, 'Community confirmation required'); c.status = 'PMC signed'; c.signatures.push('pmc'); E.put('certificates', c); return 'PMC signed'; } };
  A['certificate.approve'] = { label: 'Approve certificate (Director of Public Works)', on: 'certificate', roles: ['dpw', 'admin', 'system'], when: function (c) { return c.status === 'PMC signed' || 'Needs engineer and PMC signatures'; }, fields: function () { return []; },
    run: function (c, f, u) { c.status = 'Approved'; c.approvedOn = E.today(); c.signatures.push('dpw'); E.put('certificates', c); E.anchor('CERTIFICATE_APPROVED', 'Certificate', c, u && u.role);
      var k = E.st.contracts[c.contractId]; E.put('releases', { id: E.nextId('REL-', 5), projectId: c.projectId, contractId: k.id, certificateId: c.id, councilId: c.councilId, kind: 'Certificate', amount: c.amount, requested: E.today(), status: 'Requested', evidence: [c.id, c.inspectionId] });
      return 'Certificate approved; release requested from NLGFC'; } };
  A['payment.create'] = { label: 'Create payment voucher (3-way match)', on: 'certificate', roles: ['finance', 'admin', 'system'], gate: 'C', when: function (c) { if (c.status !== 'Approved') return 'Gate C: no payment without an approved certificate'; var r = E.relOf(c.projectId).filter(function (x) { return x.certificateId === c.id; })[0]; if (!r || r.status !== 'Released') return 'Waiting for NLGFC release against this certificate'; if (vals(E.st.payments).some(function (p) { return p.certificateId === c.id && p.status !== 'Failed'; })) return 'Voucher already exists'; return true; },
    fields: function (c) { return [{ k: 'invoiceNo', l: 'Contractor invoice number', t: 'text', d: 'INV-' + c.id.slice(3) }, { k: 'invoiceAmount', l: 'Invoice amount (certificate ' + mwk(c.amount) + ')', t: 'number', d: c.amount }]; },
    run: function (c, f) {
      var tol = E.cfg().threeWayTolerance || 0.005, inv = +f.invoiceAmount;
      req(Math.abs(inv - c.amount) <= c.amount * tol, 'Three-way match failed: invoice ' + mwk(inv) + ' vs certificate ' + mwk(c.amount));
      var k = E.st.contracts[c.contractId], s = E.st.suppliers[k.supplierId];
      var p = E.put('payments', { id: E.nextId('PV-', 6), contractId: k.id, projectId: c.projectId, councilId: c.councilId, certificateId: c.id, kind: 'Interim', supplierId: s.id, bankAccount: s.bankAccount, invoiceNo: f.invoiceNo, amount: c.amount, created: E.today(), status: 'Draft' });
      return 'Voucher ' + p.id + ' created; three-way match passed';
    } };
  A['payment.preaudit'] = { label: 'Pre-audit voucher (Internal Audit)', on: 'payment', roles: ['auditor', 'admin', 'system'], when: function (p) { return p.status === 'Draft' || 'Not awaiting pre-audit'; }, fields: function (p) { var fl = E.flags().filter(function (x) { return x.refs.indexOf(p.id) >= 0 || x.refs.indexOf(p.projectId) >= 0; }); return [{ k: 'info', l: fl.length ? fl.length + ' open AI flag(s) on this voucher or project: review before passing' : 'No AI flags on this voucher', t: 'info' }, { k: 'ok', l: 'Passed pre-audit', t: 'check', d: true }]; },
    run: function (p, f) { req(f.ok, 'Pre-audit not passed'); p.status = 'Pre-audited'; E.put('payments', p); return 'Pre-audited'; } };
  A['payment.approve'] = { label: 'Approve payment (Controlling Officer)', on: 'payment', roles: ['co', 'admin', 'system'], when: function (p) { return p.status === 'Pre-audited' || 'Needs pre-audit'; }, fields: function () { return [{ k: 'sign', l: 'Approve and send to IFMIS', t: 'check', d: true }]; },
    run: function (p, f, u) { req(f.sign, 'Signature required'); p.status = 'Sent to IFMIS'; p.sentOn = E.today(); E.put('payments', p); return 'Sent to IFMIS (simulated)'; } };
  A['payment.confirm'] = { label: 'Record IFMIS / bank confirmation', on: 'payment', roles: ['finance', 'admin', 'system'], when: function (p) { return p.status === 'Sent to IFMIS' || 'Not sent'; }, fields: function () { return []; },
    run: function (p, f, u) { p.status = 'Paid'; p.paidOn = E.today(); p.bankRef = 'IFMIS-' + CDF.hash(p.id + p.amount).slice(0, 10).toUpperCase(); E.put('payments', p); E.anchor('PAYMENT_CONFIRMED', 'Payment', p, u && u.role);
      var c = E.st.certificates[p.certificateId]; if (c) { c.status = 'Paid'; E.put('certificates', c); }
      var pr = E.proj(p.projectId); E.notify('sms', E.communityPhones(pr), 'CDF: payment of ' + mwk(p.amount) + ' made for ' + pr.id + ' after certified works. Dial ' + ((root.CDF_CONFIG || {}).ussdCode || '') + ' to comment.', pr.id);
      E.notify('sms', E.st.suppliers[p.supplierId].phone, 'CDF: ' + mwk(p.amount) + ' paid to your account, ref ' + p.bankRef, pr.id);
      return 'Paid, ref ' + p.bankRef; } };
  A['project.complete'] = { label: 'Complete and hand over (Gate D)', on: 'project', roles: ['engineer', 'dpw', 'admin', 'system'], gate: 'D', when: function (p) { if (p.status !== 'In progress') return 'Project not in progress'; var k = E.contractOf(p.id); var li = k && E.lastInsp(k.id); return (li && li.progress >= 100) || 'Gate D: needs an inspection showing 100%'; },
    fields: function () { return [{ k: 'socialAudit', l: 'Community social audit score (1-5)', t: 'number', d: 4 }, { k: 'handover', l: 'Handover certificate signed by community', t: 'check', d: true }]; },
    run: function (p, f, u) { req(f.handover, 'Handover certificate required'); setStatus(p, 'Completed'); p.completedOn = E.today(); p.socialAudit = +f.socialAudit || 3; var k = E.contractOf(p.id); k.status = 'Completed'; E.put('contracts', k); E.put('projects', p); E.anchor('PROJECT_COMPLETED', 'Project', p, u && u.role); E.notify('sms', E.communityPhones(p), 'CDF: ' + p.title + ' is complete. Rate it by dialling ' + ((root.CDF_CONFIG || {}).ussdCode || '') + '.', p.id); return 'Completed and handed over'; } };
  A['grievance.create'] = { label: 'Log a grievance', on: 'none', roles: ['citizen', 'pos', 'vdc', 'pmc', 'contractor', 'admin', 'system', 'dpd'],
    fields: function () { return [{ k: 'constituencyId', l: 'Constituency', t: 'constituency' }, { k: 'projectId', l: 'Project number (optional)', t: 'text' }, { k: 'category', l: 'Category', t: 'select', o: ['Poor workmanship', 'Stalled works', 'Payment issue', 'Corruption or fraud', 'Exclusion or unfairness', 'Safety', 'Other'] }, { k: 'text', l: 'Describe the problem', t: 'text' }, { k: 'anonymous', l: 'Report anonymously', t: 'check' }, { k: 'phone', l: 'Phone for reply (not stored if anonymous)', t: 'text' }]; },
    run: function (_, f, u) { req(f.text && f.text.length > 3, 'Describe the problem'); var c = E.cons(f.constituencyId) || (f.projectId && E.proj(f.projectId) && E.cons(E.proj(f.projectId).constituencyId)); req(c, 'Choose a constituency or valid project');
      var cat = f.category || 'Other', id = E.nextId('GRV-', 5), sla = cat === 'Safety' ? 2 : 14;
      var g = E.put('grievances', { id: id, constituencyId: c.id, councilId: c.councilId, projectId: (f.projectId && E.proj(f.projectId)) ? f.projectId : '', category: cat, text: f.text, anonymous: !!f.anonymous, phone: f.anonymous ? '' : (f.phone || ''), channel: f.channel || (u && u.role === 'pos' ? 'Point of Service' : 'Web'), received: E.today(), due: addDays(E.today(), sla), status: 'Received', routedTo: cat === 'Corruption or fraud' ? 'Internal Audit and ACB focal point' : 'Council secretariat', responses: [] });
      E.anchor('GRIEVANCE_RECEIVED', 'Grievance', g, u && u.role);
      if (g.phone) E.notify('sms', g.phone, 'CDF: complaint ' + id + ' received. Reply due by ' + g.due + '.', id);
      return 'Grievance ' + id + ' logged; routed to ' + g.routedTo; } };
  A['grievance.respond'] = { label: 'Respond to grievance', on: 'grievance', roles: ['dpd', 'co', 'auditor', 'acb', 'admin', 'system'], when: function (g) { return g.status !== 'Closed' || 'Closed'; }, fields: function () { return [{ k: 'text', l: 'Response', t: 'text', d: 'Site visit scheduled; contractor instructed to correct the works.' }, { k: 'close', l: 'Close the case', t: 'check' }]; },
    run: function (g, f, u) { g.responses.push({ d: E.today(), by: u ? u.title || u.role : 'system', text: f.text }); g.status = f.close ? 'Closed' : 'Responded'; if (f.close) g.closedOn = E.today(); E.put('grievances', g); if (g.phone) E.notify('sms', g.phone, 'CDF ' + g.id + ': ' + f.text, g.id); return 'Response recorded'; } };
  A['flag.review'] = { label: 'Review AI flag', on: 'flag', roles: ['auditor', 'regional', 'nao', 'acb', 'molg', 'admin'], fields: function () { return [{ k: 'outcome', l: 'Outcome', t: 'select', o: ['Closed: no issue', 'Closed: corrected', 'Referred to ACB', 'Under review'] }, { k: 'note', l: 'Evidence note', t: 'text', d: 'Checked documents and site photos' }]; },
    run: function (fl, f, u) { var r = E.put('flagReviews', { id: fl.key, outcome: f.outcome, note: f.note, by: u ? u.id : 'system', date: E.today() }); E.anchor('FLAG_REVIEWED', 'FlagReview', r, u && u.role); return 'Flag ' + f.outcome; } };
  A['doc.upload'] = { label: 'Capture document to EDMS', on: 'none', roles: ['records', 'dpd', 'engineer', 'pdu', 'finance', 'pos', 'co', 'admin', 'system', 'vdc', 'pmc'],
    fields: function () { return [{ k: 'title', l: 'Title', t: 'text' }, { k: 'recordClass', l: 'Record class', t: 'select', o: ['CDF project file', 'Contract', 'Bill of quantities', 'Works certificate', 'Council minutes', 'Correspondence', 'Land record', 'Human resources file', 'Financial record'] }, { k: 'section', l: 'Council section', t: 'select', o: E.SECTIONS }, { k: 'sector', l: 'Sector', t: 'select', o: E.SECTORS }, { k: 'fileRef', l: 'Paper file reference (optional)', t: 'text' }, { k: 'projectId', l: 'Project number (optional)', t: 'text' }, { k: 'file', l: 'File (scan, photo or PDF)', t: 'file' }]; },
    run: function (_, f, u) { req(f.title, 'Title required'); if (f.section) req(E.SECTIONS.indexOf(f.section) >= 0, 'Unknown council section'); if (f.sector) req(E.SECTORS.indexOf(f.sector) >= 0, 'Unknown sector'); var id = E.nextId('DOC-', 6), rc = f.recordClass || 'Correspondence';
      var retention = { 'Contract': 15, 'Works certificate': 10, 'Bill of quantities': 10, 'Financial record': 10, 'Land record': 99, 'Human resources file': 50, 'Council minutes': 99 }[rc] || 7;
      var d = E.put('documents', { id: id, title: f.title, recordClass: rc, projectId: f.projectId || '', councilId: (f.projectId && E.proj(f.projectId)) ? E.proj(f.projectId).councilId : (u && u.scope && u.scope.length === 3 ? u.scope : ''), fileName: f.fileName || 'scan.pdf', size: f.size || 0, sha256: f.sha256 || CDF.hash(f.title + E.ts()), ocrText: f.ocrText || '', version: 1, status: 'Draft', captured: E.today(), by: u ? u.id : 'system', retentionYears: retention, thumb: f.thumb || '', section: f.section || CLASS_SECTION[rc] || 'Administration', sector: f.sector || '', fileRef: f.fileRef || '', pages: Math.max(1, +f.pages || 1), pageHashes: f.pageHashes || [], channel: f.channel || '' });
      return 'Document ' + d.id + ' captured (fingerprint ' + d.sha256.slice(0, 12) + '...)'; } };
  A['doc.finalise'] = { label: 'Finalise record and anchor fingerprint', on: 'document', roles: ['records', 'admin', 'system', 'co'], when: function (d) { return d.status === 'Draft' || 'Already final'; }, fields: function () { return []; },
    run: function (d, f, u) { d.status = 'Final'; d.finalisedOn = E.today(); E.put('documents', d); E.anchor('DOCUMENT_FINALISED', 'Document', d, u && u.role); return 'Record final; fingerprint anchored'; } };
  /* Update a digitised record: add scanned pages, or replace it with a newer version. Every update is
     anchored, and earlier versions stay listed with their fingerprints. */
  A['doc.update'] = { label: 'Update record (add pages or new version)', on: 'document', roles: ['records', 'dpd', 'engineer', 'pdu', 'finance', 'pos', 'co', 'admin', 'system', 'vdc', 'pmc'], when: function (d) { return d.status !== 'Disposed' || 'Record disposed'; },
    fields: function () { return [{ k: 'mode', l: 'Update', t: 'select', o: ['Add pages', 'New version'] }, { k: 'file', l: 'Scan or photo', t: 'file' }, { k: 'note', l: 'Note', t: 'text', d: 'Scanned at the council registry' }]; },
    run: function (d, f, u) {
      req(f.sha256, 'Attach the scan or photo'); var mode = f.mode === 'New version' ? 'New version' : 'Add pages';
      var hashes = f.pageHashes && f.pageHashes.length ? f.pageHashes : [f.sha256];
      d.history = d.history || []; d.history.push({ d: E.today(), by: u ? u.id : 'system', mode: mode, version: d.version || 1, sha256: d.sha256, pages: E.docPages(d), note: f.note || '' });
      if (!d.pageHashes || !d.pageHashes.length) d.pageHashes = [d.sha256];
      if (mode === 'New version') { d.version = (d.version || 1) + 1; d.sha256 = hashes[0]; d.pageHashes = hashes.slice(); d.pages = hashes.length; d.fileName = f.fileName || d.fileName; if (f.thumb) d.thumb = f.thumb; d.ocrText = (f.ocrText || '').slice(0, 4000); }
      else { d.pageHashes = d.pageHashes.concat(hashes); d.pages = d.pageHashes.length; d.ocrText = ((d.ocrText || '') + '\n' + (f.ocrText || '')).slice(0, 8000); }
      d.updated = E.today(); E.put('documents', d); E.anchor('DOCUMENT_UPDATED', 'Document', d, u && u.role);
      return mode === 'New version' ? 'Record ' + d.id + ' is now version ' + d.version : hashes.length + ' page' + (hashes.length > 1 ? 's' : '') + ' added to ' + d.id + ' (' + d.pages + ' pages)';
    } };
  A['ws.post'] = { label: 'Post to workspace', on: 'workspace', roles: ['*'], fields: function () { return [{ k: 'text', l: 'Message', t: 'text' }, { k: 'kind', l: 'Type', t: 'select', o: ['Discussion', 'Decision', 'Task', 'Expert review', 'Meeting'] }]; },
    run: function (w, f, u) { req(f.text, 'Message required'); var id = E.nextId('POST-', 6); E.put('posts', { id: id, ws: w.id, by: u ? u.id : 'system', kind: f.kind || 'Discussion', text: f.text, ts: E.ts() }); if (f.kind === 'Decision') { var d = E.put('documents', { id: E.nextId('DOC-', 6), title: 'Decision: ' + f.text.slice(0, 60), recordClass: 'CDF project file', projectId: w.ref || '', councilId: w.councilId || '', fileName: 'decision.txt', size: f.text.length, sha256: CDF.hash(f.text), version: 1, status: 'Final', captured: E.today(), finalisedOn: E.today(), by: u ? u.id : 'system', retentionYears: 10 }); E.anchor('DOCUMENT_FINALISED', 'Document', d, u && u.role); } return 'Posted'; } };
  A['ws.invite'] = { label: 'Invite expert, scholar or contractor', on: 'workspace', roles: ['dpd', 'engineer', 'co', 'molg', 'admin', 'cdfc'], fields: function () { return [{ k: 'userId', l: 'Invite', t: 'select', o: [['u-exp', 'Expert / scholar (university)'], ['u-sup', 'Contractor (Nyika Builders)'], ['u-reg', 'Regional verification officer'], ['u-nao', 'NAO auditor (read-only)']] }]; },
    run: function (w, f) { if (w.members.indexOf(f.userId) < 0) w.members.push(f.userId); E.put('workspaces', w); return 'Invited'; } };
  A['ws.create'] = { label: 'Create community workspace', on: 'none', roles: ['vdc', 'cdfc', 'dpd', 'molg', 'admin'], fields: function () { return [{ k: 'constituencyId', l: 'Constituency', t: 'constituency' }, { k: 'title', l: 'Workspace name', t: 'text', d: 'Community development forum' }]; },
    run: function (_, f, u) { var c = E.cons(f.constituencyId); req(c, 'Choose a constituency'); var id = E.nextId('WS-', 5); E.put('workspaces', { id: id, scope: 'community', ref: c.id, title: f.title + ' - ' + c.name, councilId: c.councilId, members: [u ? u.id : 'u-vdc', 'u-cdfc'], created: E.today() }); return 'Workspace ' + id + ' created'; } };
  A['admin.tamper'] = { label: 'Simulate tampering (demo)', on: 'contract', roles: ['admin'], fields: function () { return [{ k: 'info', l: 'Raises the contract value by 10% directly in the database, bypassing workflow, to show the ledger detecting it', t: 'info' }]; },
    run: function (k) { k.value = Math.round(k.value * 1.1); E.put('contracts', k); return 'Contract value changed outside the workflow. Open Verify to see the mismatch.'; } };

  function setStatus(p, s) { p.status = s; p.history = p.history || []; p.history.push({ d: E.today(), s: s }); E.put('projects', p); }
  E.getObj = function (on, id) { var m = { project: 'projects', need: 'needs', case: 'cases', contract: 'contracts', certificate: 'certificates', payment: 'payments', release: 'releases', grievance: 'grievances', document: 'documents', workspace: 'workspaces', indvalue: 'indValues', beneficiary: 'beneficiaries', dsa: 'dsas', disaster: 'disasters', council: 'councils' }; if (on === 'flag') return E.flags().filter(function (f) { return f.key === id; })[0]; return m[on] && E.st[m[on]] ? E.st[m[on]][id] : null; };
  E.can = function (key, obj, user) {
    var a = A[key]; if (!a) return 'Unknown action';
    if (user && a.roles.indexOf('*') < 0 && a.roles.indexOf(user.role) < 0) return 'Your role (' + user.role + ') cannot do this';
    if (user && obj && !E.inScope(user, obj) && ['admin', 'molg', 'nlgfc', 'nao', 'acb', 'expert'].indexOf(user.role) < 0) return 'Outside your area';
    if (a.when && obj) { var w = a.when(obj, user); if (w !== true) return w; }
    return true;
  };
  E.available = function (on, obj, user) { return Object.keys(A).filter(function (k) { return A[k].on === on; }).map(function (k) { return { key: k, label: A[k].label, gate: A[k].gate, ok: E.can(k, obj, user) }; }); };
  E.perform = function (key, objId, f, user) {
    var a = A[key]; var obj = a.on === 'none' ? null : E.getObj(a.on, objId);
    if (a.on !== 'none' && !obj) return { ok: false, msg: 'Record not found' };
    var c = E.can(key, obj, user); if (c !== true) return { ok: false, msg: c };
    var snap = E.fast ? null : JSON.stringify(E.st), d0 = E.dirty.length, b0 = E.blocks.length;
    try { var msg = a.run(obj, f || {}, user); if (!E.noAudit) E.audit(user, key, objId || '', msg); E._flags = null; E.emit({ key: key, objId: objId, f: f, user: user ? user.id : null, ts: E.ts() }); return { ok: true, msg: msg }; }
    catch (e) { if (!snap) return { ok: false, msg: e.message }; var restored = JSON.parse(snap); Object.keys(restored).forEach(function (k) { E.st[k] = restored[k]; }); E.dirty.length = d0; E.blocks.length = b0; E._flags = null; return { ok: false, msg: e.message }; }
  };
  E.on = function (fn) { E.listeners.push(fn); };
  E.emit = function (ev) { E.listeners.forEach(function (fn) { try { fn(ev); } catch (e) { } }); };
  E.takeDirty = function () { var seen = {}, out = []; E.dirty.forEach(function (d) { var k = d[0] + '/' + d[1]; if (!seen[k]) { seen[k] = 1; out.push({ coll: d[0], id: d[1], rec: E.st[d[0]][d[1]] }); } }); E.dirty = []; var b = E.blocks; E.blocks = []; return { records: out, blocks: b }; };

  /* ---------------- AI integrity engine ---------------- */
  E.flags = function () {
    if (E._flags) return E._flags;
    var st = E.st, cfg = E.cfg(), out = [], P = vals(st.projects).filter(function (p) { return p.status !== 'Cancelled'; });
    function add(rule, sev, title, refs, why, councilId) { var key = rule + ':' + refs.join('+'); var rv = st.flagReviews[key]; out.push({ key: key, rule: rule, sev: sev, title: title, refs: refs, why: why, councilId: councilId, review: rv || null, open: !rv || rv.outcome === 'Under review' }); }
    // R1 duplicates (CDF vs CDF, CDF vs PSIP)
    var rad = cfg.duplicateRadiusMetres || 500, grid = {};
    P.forEach(function (p) { var g = Math.round(p.lat * 50) + ':' + Math.round(p.lng * 50); (grid[g] = grid[g] || []).push(p); });
    P.forEach(function (p) { var g0 = Math.round(p.lat * 50), g1 = Math.round(p.lng * 50); for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) (grid[(g0 + a) + ':' + (g1 + b)] || []).forEach(function (q) { if (q.id > p.id && q.sector === p.sector && q.designId === p.designId) { var dd = dist(p.lat, p.lng, q.lat, q.lng); if (dd < rad) add('R1', 'high', 'Possible duplicate project', [p.id, q.id], 'Same design ' + (st.designs[p.designId] || {}).name + ' within ' + Math.round(dd) + ' m', p.councilId); } }); });
    vals(st.psip).forEach(function (s) { P.forEach(function (p) { if (p.councilId === s.councilId && p.sector === s.sector) { var dd = dist(p.lat, p.lng, s.lat, s.lng); if (dd < rad) add('R1', 'medium', 'CDF project overlaps a PSIP project', [p.id, s.id], s.title + ' (' + s.funder + ') within ' + Math.round(dd) + ' m', p.councilId); } }); });
    // R2 BoQ outlier
    vals(st.appraisals).forEach(function (a) { var p = st.projects[a.projectId]; if (!p || !a.boqTotal) return; var lib = (st.designs[p.designId] || {}).unitCost * (p.qty || 1); if (lib && a.boqTotal > lib * (1 + (cfg.boqOutlierPct || 0.25))) add('R2', 'high', 'BoQ above unit-cost library', [p.id], 'BoQ ' + mwk(a.boqTotal) + ' is ' + Math.round((a.boqTotal / lib - 1) * 100) + '% above library ' + mwk(lib), p.councilId); });
    // R3 split tender
    var bySup = {}; vals(st.contracts).forEach(function (k) { (bySup[k.supplierId + '|' + k.councilId] = bySup[k.supplierId + '|' + k.councilId] || []).push(k); });
    Object.keys(bySup).forEach(function (key) { var ks = bySup[key].filter(function (k) { return k.value <= ((cfg.thresholds || [])[0] || { max: 5e7 }).max; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; }); for (var i = 0; i + (cfg.splitTenderCount || 3) - 1 < ks.length; i++) { var j = i + (cfg.splitTenderCount || 3) - 1; if (days(ks[i].start, ks[j].start) <= (cfg.splitTenderWindowDays || 90)) { add('R3', 'medium', 'Possible split tender', ks.slice(i, j + 1).map(function (k) { return k.id; }), st.suppliers[ks[i].supplierId].name + ' won ' + (j - i + 1) + ' contracts below the RFQ threshold within ' + (cfg.splitTenderWindowDays || 90) + ' days', ks[i].councilId); break; } } });
    // R4 bidder links and R13 evaluator conflict
    vals(st.cases).forEach(function (c) { var bs = E.bidsOf(c.id); for (var i = 0; i < bs.length; i++) for (var j = i + 1; j < bs.length; j++) { var a = st.suppliers[bs[i].supplierId], b = st.suppliers[bs[j].supplierId]; var why = []; if (a.directors.some(function (d) { return b.directors.indexOf(d) >= 0; })) why.push('shared director'); if (a.phone === b.phone) why.push('same phone'); if (a.address === b.address) why.push('same address'); if (why.length) add('R4', 'high', 'Linked bidders in one tender', [c.id, a.id, b.id], a.name + ' and ' + b.name + ': ' + why.join(', '), c.councilId); }
      if (c.winnerId) (c.coi || []).forEach(function (x) { if (x.personId && st.suppliers[c.winnerId].directors.indexOf(x.personId) >= 0) add('R13', 'high', 'Evaluator is a director of the winning bidder', [c.id, c.winnerId], 'Conflict of interest despite declaration', c.councilId); }); });
    // R5 bank account change, R9 duplicate invoice, R8 progress vs payment
    var inv = {};
    vals(st.payments).forEach(function (p) { var s = st.suppliers[p.supplierId]; if (s && s.bankChangedOn && p.created && days(s.bankChangedOn, p.created) >= 0 && days(s.bankChangedOn, p.created) <= (cfg.bankChangeCoolOffDays || 30)) add('R5', 'high', 'Payment to recently changed bank account', [p.id, s.id], 'Account changed on ' + s.bankChangedOn, p.councilId);
      if (p.kind !== 'Advance') { var k2 = p.supplierId + '|' + p.invoiceNo; if (inv[k2]) add('R9', 'high', 'Duplicate invoice number', [inv[k2], p.id], 'Invoice ' + p.invoiceNo + ' used twice', p.councilId); else inv[k2] = p.id; } });
    vals(st.certificates).forEach(function (c) { var x = st.inspections[c.inspectionId]; if (x && c.cumulativePct > x.progress + (cfg.progressPaymentGapPct || 15)) add('R8', 'high', 'Certified progress above inspected progress', [c.id, c.projectId], 'Certified ' + c.cumulativePct + '% vs inspected ' + x.progress + '%', c.councilId); });
    // R6 geofence, R7 reused photo
    var ph = {}; vals(st.inspections).forEach(function (x) { if (x.distance > (cfg.geofenceMetres || 200)) add('R6', 'medium', 'Inspection outside project geofence', [x.id, x.projectId], x.distance + ' m from project location', x.councilId); if (ph[x.photoHash] && ph[x.photoHash].projectId !== x.projectId) add('R7', 'high', 'Same photo used for different projects', [ph[x.photoHash].id, x.id], 'Identical image fingerprint', x.councilId); else ph[x.photoHash] = x; });
    // R10 duplicate beneficiaries
    var nid = {}; vals(st.beneficiaries).forEach(function (b) { if (nid[b.nidHash]) add('R10', 'high', 'Bursary beneficiary listed twice', [nid[b.nidHash].id, b.id], 'Same national ID in ' + nid[b.nidHash].councilId + ' and ' + b.councilId, b.councilId); else nid[b.nidHash] = b; });
    // R15 project in a DoDMA high-risk hazard zone without resilience measures
    vals(st.hazards).forEach(function (z) { if (z.level !== 'High') return; P.forEach(function (p) { if (p.councilId === z.councilId && !p.resilience && ['Approved', 'In procurement', 'Contracted', 'In progress'].indexOf(p.status) >= 0 && dist(p.lat, p.lng, z.lat, z.lng) < z.radiusM) add('R15', 'medium', 'Project in a DoDMA high-risk hazard zone', [p.id, z.id], z.hazard + ' zone (' + z.source + '); no resilience measures recorded', p.councilId); }); });
    // R16 bursary paid although the national ID failed NRB verification
    vals(st.beneficiaries).forEach(function (b) { if (b.nrb && (b.nrb.result === 'No match' || b.nrb.result === 'Deceased') && b.status === 'Paid') add('R16', 'high', 'Bursary paid on an ID that failed NRB verification', [b.id], 'NRB result: ' + b.nrb.result + ' (checked ' + b.nrb.checkedOn + ')', b.councilId); });
    // R17 indicator value jumps sharply against the previous year (data quality)
    vals(st.indValues).forEach(function (v) { if (!v.prev || !v.value || ['Reported', 'Validated', 'Approved'].indexOf(v.status) < 0) return; var ch = Math.abs(v.value - v.prev) / Math.max(Math.abs(v.prev), 1e-9); if (ch > (cfg.indicatorJumpPct || 0.5)) add('R17', 'medium', 'Indicator value changed sharply', [v.id], v.indicatorId + ' ' + v.period + ': ' + v.prev + ' to ' + v.value + ' (' + Math.round(ch * 100) + '%); check the evidence', v.councilId); });
    // R12 stalled
    vals(st.contracts).forEach(function (k) { if (k.status !== 'Active') return; var li = E.lastInsp(k.id); var last = li ? li.date : k.signedOn; if (last && days(last, E.today()) > 90) add('R12', 'medium', 'Project stalled: no inspection for 90+ days', [k.projectId, k.id], 'Last activity ' + last, k.councilId); });
    // R14 statistical anomaly: cost per unit z-score within design
    var byD = {}; P.forEach(function (p) { if (p.qty) (byD[p.designId] = byD[p.designId] || []).push(p.costEstimate / p.qty); });
    Object.keys(byD).forEach(function (d) { var a = byD[d]; if (a.length < 8) return; var m = a.reduce(function (s, x) { return s + x; }, 0) / a.length, sd = Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / a.length) || 1; P.forEach(function (p) { if (p.designId === d && p.qty) { var z = (p.costEstimate / p.qty - m) / sd; if (z > 2.5) add('R14', 'medium', 'Statistical cost anomaly', [p.id], 'Unit cost z-score ' + z.toFixed(1) + ' among ' + a.length + ' similar projects', p.councilId); } }); });
    E._flags = out; return out;
  };
  E.RULES = { R1: 'Duplicate or overlapping project', R2: 'BoQ above library', R3: 'Split tender', R4: 'Linked bidders', R5: 'Recent bank account change', R6: 'Outside geofence', R7: 'Reused photo', R8: 'Certified above inspected', R9: 'Duplicate invoice', R10: 'Duplicate beneficiary', R12: 'Stalled project', R13: 'Evaluator conflict', R14: 'Statistical cost anomaly', R15: 'Hazard zone without resilience', R16: 'Bursary on failed NRB check', R17: 'Indicator jump' };
  E.riskOf = function (pid) { return E.flags().filter(function (f) { return f.open && f.refs.some(function (r) { return r === pid || (E.st.contracts[r] && E.st.contracts[r].projectId === pid) || (E.st.payments[r] && E.st.payments[r].projectId === pid) || (E.st.certificates[r] && E.st.certificates[r].projectId === pid) || (E.st.inspections[r] && E.st.inspections[r].projectId === pid) || (E.st.cases[r] && E.st.cases[r].projectId === pid); }); }).reduce(function (s, f) { return s + (f.sev === 'high' ? 40 : 20); }, 0); };

  /* ---------------- Inbox: what is waiting for this user ---------------- */
  E.inbox = function (user) {
    var items = [], st = E.st;
    function chk(on, coll) { vals(st[coll]).forEach(function (o) { E.available(on, o, user).forEach(function (a) { if (a.ok === true && ['case.simBids', 'admin.tamper', 'inspection.submit', 'project.return', 'case.bid', 'ws.post', 'ws.invite', 'grievance.respond', 'doc.update', 'indicator.return', 'project.resilience', 'dodma.reportDamage', 'beneficiary.verify', 'ubr.lookup', 'project.feature'].indexOf(a.key) < 0) items.push({ on: on, id: o.id, key: a.key, label: a.label, gate: a.gate, since: o.requested || o.raised || o.created || o.proposedOn || o.submittedOn || o.received || o.opened || o.captured || '' }); }); }); }
    chk('need', 'needs'); chk('project', 'projects'); chk('case', 'cases'); chk('contract', 'contracts'); chk('release', 'releases'); chk('certificate', 'certificates'); chk('payment', 'payments'); chk('document', 'documents'); if (st.indValues) chk('indvalue', 'indValues');
    if (['dpd', 'co', 'auditor', 'acb', 'admin'].indexOf(user.role) >= 0) vals(st.grievances).forEach(function (g) { if (g.status !== 'Closed' && E.inScope(user, g) && (user.role !== 'acb' || g.category === 'Corruption or fraud')) items.push({ on: 'grievance', id: g.id, key: 'grievance.respond', label: 'Respond: ' + g.category, since: g.received }); });
    items.forEach(function (i) { i.age = i.since ? days(i.since, E.today()) : 0; i.late = i.age > (E.cfg().approvalSlaDays || 5); });
    return items.sort(function (a, b) { return b.age - a.age; });
  };
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
