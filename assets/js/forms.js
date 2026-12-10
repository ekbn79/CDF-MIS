/* Data capture forms. One set of form templates drives four ways of capturing data:
   - web forms in the web system and the mobile app,
   - printable paper forms (numbered fields and a form code that the scanner reads),
   - scan-to-capture: a photo of a filled paper form is read by OCR and parsed here,
   - CSV import of many rows at once.
   Every route ends in the same engine action, so the SoP gates, AI rules and ledger apply
   whichever way the data came in. No DOM here: the parser and submit path run in Node tests. */
(function (root) {
  var CDF = root.CDF, E = CDF.E, U = E.util;
  var F = CDF.Forms = {};
  var SECTORS = ['Education', 'Health', 'Water', 'Roads and bridges', 'Agriculture', 'Markets', 'Youth and sports'];
  var CATEGORIES = ['Poor workmanship', 'Stalled works', 'Payment issue', 'Corruption or fraud', 'Exclusion or unfairness', 'Safety', 'Other'];
  var RECORD_CLASSES = ['CDF project file', 'Contract', 'Bill of quantities', 'Works certificate', 'Council minutes', 'Correspondence', 'Land record', 'Human resources file', 'Financial record'];

  /* Field types: constituency, choice (o), yesno, number, money, phone, text, ref (record number), design.
     req = required; lines = writing lines on paper; hint = shown on paper and on the web form. */
  F.templates = [
    { code: 'CDF-F01', title: 'Community need', action: 'need.submit', who: 'Citizen, VDC, Point of Service operator', recordClass: 'CDF project file',
      fields: [{ k: 'constituencyId', l: 'Constituency', t: 'constituency', req: true, hint: 'name or code, e.g. Karonga Central' },
        { k: 'sector', l: 'Sector', t: 'choice', o: SECTORS, req: true },
        { k: 'description', l: 'What is needed', t: 'text', req: true, lines: 2 },
        { k: 'beneficiaries', l: 'People who benefit', t: 'number' },
        { k: 'phone', l: 'Phone for SMS updates', t: 'phone' },
        { k: 'lat', l: 'GPS latitude', t: 'number' }, { k: 'lng', l: 'GPS longitude', t: 'number' }] },
    { code: 'CDF-F02', title: 'Complaint or problem report', action: 'grievance.create', who: 'Citizen, Point of Service operator, PMC, VDC', recordClass: 'Correspondence',
      fields: [{ k: 'constituencyId', l: 'Constituency', t: 'constituency', req: true },
        { k: 'projectId', l: 'Project number', t: 'ref', ref: 'project', hint: 'optional' },
        { k: 'category', l: 'Category', t: 'choice', o: CATEGORIES, req: true },
        { k: 'text', l: 'Describe the problem', t: 'text', req: true, lines: 3 },
        { k: 'anonymous', l: 'Report anonymously', t: 'yesno', hint: 'Yes or No' },
        { k: 'phone', l: 'Phone for reply', t: 'phone', hint: 'leave blank if anonymous' }] },
    { code: 'CDF-F03', title: 'Site inspection and progress report', action: 'inspection.submit', who: 'Works engineer, PMC, regional verification officer', recordClass: 'CDF project file',
      fields: [{ k: 'ref', l: 'Project or contract number', t: 'ref', ref: 'activeContract', req: true },
        { k: 'progress', l: 'Physical progress percent', t: 'number', req: true, min: 0, max: 100 },
        { k: 'lat', l: 'GPS latitude', t: 'number' }, { k: 'lng', l: 'GPS longitude', t: 'number' },
        { k: 'notes', l: 'Observations', t: 'text', lines: 2 }] },
    { code: 'CDF-F04', title: 'Works certificate request', action: 'certificate.raise', who: 'Works engineer', recordClass: 'Works certificate',
      fields: [{ k: 'ref', l: 'Project or contract number', t: 'ref', ref: 'activeContract', req: true },
        { k: 'cumulativePct', l: 'Cumulative percent certified', t: 'number', req: true, min: 0, max: 100 }] },
    { code: 'CDF-F05', title: 'Contractor invoice for payment', action: 'payment.create', who: 'Finance officer', recordClass: 'Financial record',
      fields: [{ k: 'ref', l: 'Certificate or project number', t: 'ref', ref: 'approvedCertificate', req: true },
        { k: 'invoiceNo', l: 'Invoice number', t: 'text', req: true },
        { k: 'invoiceAmount', l: 'Invoice amount MWK', t: 'money', req: true }] },
    { code: 'CDF-F06', title: 'Document registration', action: 'doc.upload', who: 'Records officer and any council office', recordClass: 'Correspondence',
      fields: [{ k: 'title', l: 'Document title', t: 'text', req: true },
        { k: 'recordClass', l: 'Record class', t: 'choice', o: RECORD_CLASSES, req: true },
        { k: 'section', l: 'Council section', t: 'choice', o: E.SECTIONS, req: true },
        { k: 'sector', l: 'Sector', t: 'choice', o: E.SECTORS, req: true },
        { k: 'fileRef', l: 'Paper file reference', t: 'text', hint: 'optional, e.g. KDC/EDU/3/12' },
        { k: 'projectId', l: 'Project number', t: 'ref', ref: 'project', hint: 'optional' }] },
    { code: 'CDF-F07', title: 'Project proposal', action: 'project.propose', who: 'CDF Committee', recordClass: 'CDF project file',
      fields: [{ k: 'constituencyId', l: 'Constituency', t: 'constituency', req: true },
        { k: 'title', l: 'Project title', t: 'text', req: true },
        { k: 'designId', l: 'Standard design', t: 'design', req: true, hint: 'e.g. Borehole with hand pump' },
        { k: 'qty', l: 'Quantity units or km', t: 'number' },
        { k: 'minutes', l: 'Ranking minutes reference', t: 'text', req: true },
        { k: 'rank', l: 'Community priority rank', t: 'number' },
        { k: 'beneficiaries', l: 'People who benefit', t: 'number' },
        { k: 'lat', l: 'GPS latitude', t: 'number' }, { k: 'lng', l: 'GPS longitude', t: 'number' }] }
  ];
  F.byCode = function (code) { return F.templates.filter(function (t) { return t.code === code; })[0] || null; };
  /* forms a user may capture: their role must be allowed to run the form's action */
  F.forUser = function (user) { return F.templates.filter(function (t) { var a = E.actions[t.action]; return a && (!user || a.roles.indexOf('*') >= 0 || a.roles.indexOf(user.role) >= 0); }); };

  /* ---------------- fuzzy text helpers (OCR is noisy) ---------------- */
  function norm(s) { return String(s === undefined || s === null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function lev(a, b) {
    if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
    var prev = [], cur = [], i, j; for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) { cur = [i]; for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[b.length];
  }
  function sim1(a, b) { if (!a && !b) return 1; return 1 - lev(a, b) / Math.max(a.length, b.length); }
  function sim(a, b) { a = norm(a); b = norm(b); return Math.max(sim1(a, b), sim1(a.replace(/ /g, ''), b.replace(/ /g, ''))); }
  /* Remove what OCR makes of the empty writing line after an answer: underscores, dashes, "EE", "=" */
  function clean(v) {
    v = String(v || '').replace(/^[\s(\[{|:;.,'"~=_*\u00bb-]+(?=[A-Za-z0-9+])/, '');
    var cut = v.search(/\s[_\u2014\u2013~=]{1,}(\s|$)|_{2,}/); if (cut >= 0) v = v.slice(0, cut);
    var w = v.trim().split(/\s+/); while (w.length > 1 && /^([=_~.,'"|:;\u2014\u2013-]+|[Ee]{2,3}|[Oo]{2,3}|SE|ee+)$/.test(w[w.length - 1])) w.pop();
    return w.join(' ').trim();
  }
  F.clean = clean;
  F.norm = norm; F.sim = sim;
  function best(text, options, getLabel, min) {
    var t = norm(text), top = null, score = 0; if (!t) return null;
    options.forEach(function (o) {
      var l = norm(getLabel(o)), s = sim(t, l);
      if (l && (t === l)) s = 2; else if (l.length > 3 && (' ' + t + ' ').indexOf(' ' + l + ' ') >= 0) s = Math.max(s, 1 + l.length / 1000);
      if (s > score) { score = s; top = o; }
    });
    return score >= (min || 0.72) ? top : null;
  }

  /* ---------------- value normalisation by field type ---------------- */
  function digitsFix(s) { return String(s).replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/[Ss](?=\d)/g, '5'); }
  F.normalizeValue = function (fd, raw) {
    var v = raw === undefined || raw === null ? '' : String(raw).replace(/_{2,}|\.{3,}/g, ' ').replace(/\s+/g, ' ').trim();
    if (fd.t === 'yesno') { if (typeof raw === 'boolean') return { v: raw }; var mk = v.match(/[\[(]\s*[xX✓✔]\s*[\])]\s*(yes|no|inde|ayi)/i); if (mk) return { v: /^(yes|inde)$/i.test(mk[1]) }; return { v: /^(\[?\s*[x✓✔]\s*\]?\s*)?(y|yes|true|1|inde|ee)\b/i.test(v) || /^\[\s*[x✓✔]\s*\]$/i.test(v) }; }
    if (!v) return { v: '', empty: true };
    if (fd.t === 'number' || fd.t === 'money') {
      v = v.replace(/^[~\u2014\u2013]\s*/, '-').replace(/^(-?\d+)-(\d{3,})$/, '$1.$2');
      var s = digitsFix(v.replace(/mwk|mk|k(?=\s*\d)|%|percent/ig, '')).replace(/,(?=\d{3}\b)/g, '').replace(/\s(?=\d{3}\b)/g, '').replace(/[^0-9.\-]/g, '');
      var n = parseFloat(s); if (isNaN(n)) return { v: '', bad: 'not a number: ' + v };
      if (fd.k === 'lat' && n >= 9 && n <= 17.2) n = -n; /* Malawi is south of the equator: OCR often drops the minus */
      if (fd.k === 'lat' && (n < -17.2 || n > -9)) return { v: n, bad: 'latitude is outside Malawi' };
      if (fd.k === 'lng' && (n < 32.6 || n > 36)) return { v: n, bad: 'longitude is outside Malawi' };
      if (fd.min !== undefined && n < fd.min) return { v: n, bad: 'below ' + fd.min };
      if (fd.max !== undefined && n > fd.max) return { v: n, bad: 'above ' + fd.max };
      return { v: n };
    }
    if (fd.t === 'phone') { var p = digitsFix(v).replace(/[^0-9+]/g, ''); if (/^\+?265/.test(p)) p = '+265' + p.replace(/^\+?265/, '').slice(0, 9); else if (/^0\d{9}/.test(p)) p = p.slice(0, 10); return p.length >= 9 ? { v: p } : { v: p, bad: 'phone number looks too short' }; }
    if (fd.t === 'choice') {
      var marked = v.match(/[\[(]\s*[xX✓✔]\s*[\])]\s*([A-Za-z][A-Za-z ]+?)(?=\s*[\[(]|$)/);
      if (marked) v = marked[1]; else if (/[\[(]\s*[\])|1]/.test(v)) return { v: '', empty: true };
      var o = best(v, fd.o, function (x) { return x; }, 0.7); return o ? { v: o } : { v: v, bad: 'not one of the listed choices' };
    }
    if (fd.t === 'constituency') {
      var id = digitsFix(v.toUpperCase().replace(/\s+/g, '')).replace(/^([A-Z]{3})-?(\d{2})$/, '$1-$2');
      if (E.st.constituencies[id]) return { v: id };
      var c = best(v, U.vals(E.st.constituencies), function (x) { return x.name; }, 0.8); return c ? { v: c.id } : { v: v, bad: 'constituency not recognised' };
    }
    if (fd.t === 'design') {
      var did = v.toUpperCase().replace(/\s+/g, ''); if (E.st.designs[did]) return { v: did };
      var d = best(v, U.vals(E.st.designs), function (x) { return x.name; }, 0.7); return d ? { v: d.id } : { v: v, bad: 'standard design not recognised' };
    }
    if (fd.t === 'ref') {
      var r = v.toUpperCase().replace(/[–—_ ]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
      r = r.split('-').map(function (part, i) { return i === 0 ? part : (/\d/.test(part) ? digitsFix(part) : part); }).join('-');
      var rm = r.match(/CDF-[A-Z]{3}-\d{4}-\d{4}|\b[A-Z]{2,4}-\d{4,6}\b/); if (rm) r = rm[0]; else if (!/\d/.test(r)) return { v: '', empty: true };
      return { v: r };
    }
    return { v: v };
  };

  /* Find the record a form refers to. Returns {objId} or {error}. */
  F.resolve = function (tpl, vals) {
    var a = E.actions[tpl.action]; if (a.on === 'none') return { objId: null };
    var ref = vals.ref; if (!ref) return { error: 'Write the project or record number' };
    if (a.on === 'contract') {
      var k = E.st.contracts[ref] || (E.st.projects[ref] && E.contractOf(ref));
      if (!k) return { error: 'No contract found for ' + ref };
      return { objId: k.id, projectId: k.projectId };
    }
    if (a.on === 'certificate') {
      var c = E.st.certificates[ref];
      if (!c && E.st.projects[ref]) c = U.vals(E.st.certificates).filter(function (x) { return x.projectId === ref && x.status === 'Approved'; })[0];
      if (!c) return { error: 'No approved works certificate found for ' + ref };
      return { objId: c.id, projectId: c.projectId };
    }
    return { error: 'This form cannot be linked to a record' };
  };

  /* Normalise every field. Returns {vals, issues:{k:msg}, missing:[k]} */
  F.normalize = function (tpl, raw) {
    var out = { vals: {}, issues: {}, missing: [] };
    tpl.fields.forEach(function (fd) {
      var r = F.normalizeValue(fd, raw[fd.k]);
      if (r.empty || r.v === '' ) { if (fd.req) { out.missing.push(fd.k); out.issues[fd.k] = 'required'; } return; }
      out.vals[fd.k] = r.v; if (r.bad) out.issues[fd.k] = r.bad;
    });
    if (out.vals.projectId && !E.st.projects[out.vals.projectId]) out.issues.projectId = 'project number not found';
    return out;
  };

  /* Run a captured form through the engine. run(key, id, f, user) returns a Promise of {ok,msg}
     (CDF.Store.run in the browser). opts.channel tags the record (Web form, Scanned paper form, CSV import). */
  F.submit = function (code, raw, user, run, opts) {
    opts = opts || {}; var tpl = F.byCode(code); if (!tpl) return Promise.resolve({ ok: false, msg: 'Unknown form ' + code });
    var n = F.normalize(tpl, raw || {}), keys = Object.keys(n.issues);
    if (keys.length) return Promise.resolve({ ok: false, msg: 'Check ' + keys.map(function (k) { return labelOf(tpl, k) + ' (' + n.issues[k] + ')'; }).join('; '), issues: n.issues });
    var res = F.resolve(tpl, n.vals); if (res.error) return Promise.resolve({ ok: false, msg: res.error, issues: { ref: res.error } });
    var f = {}; Object.keys(n.vals).forEach(function (k) { if (k !== 'ref') f[k] = n.vals[k]; });
    if (opts.channel) f.channel = opts.channel;
    if (opts.extra) Object.keys(opts.extra).forEach(function (k) { f[k] = opts.extra[k]; });
    run = run || (CDF.Store && CDF.Store.run);
    return Promise.resolve(run(tpl.action, res.objId, f, user)).then(function (r) { r = r || {}; r.objId = res.objId; r.projectId = res.projectId || f.projectId || ((r.msg || '').match(/CDF-[A-Z]{3}-\d{4}-\d{4}/) || [])[0] || ''; return r; });
  };
  function labelOf(tpl, k) { var fd = tpl.fields.filter(function (x) { return x.k === k; })[0]; return fd ? fd.l : k; }

  /* ---------------- paper form text and parsing ---------------- */
  F.paperLines = function (code, values) {
    var tpl = F.byCode(code); values = values || {};
    var lines = ['GOVERNMENT OF MALAWI - CDF-LGMIS', 'FORM ' + tpl.code + ' ' + tpl.title.toUpperCase()];
    tpl.fields.forEach(function (fd, i) {
      var v = values[fd.k]; if (fd.t === 'yesno' && v !== undefined && v !== '') v = v === true || /^y/i.test(v) ? 'Yes' : 'No';
      lines.push((i + 1) + '. ' + fd.l + ': ' + (v === undefined || v === '' ? '' : v));
    });
    return lines;
  };
  F.detect = function (text) {
    var m = String(text || '').match(/CDF\s*[-– ]?\s*F\s*[-– ]?\s*([0O]?\d)\b/i);
    if (m) { var c = 'CDF-F0' + digitsFix(m[1]).slice(-1); if (F.byCode(c)) return c; }
    var t = best(String(text || '').split('\n').slice(0, 6).join(' '), F.templates, function (x) { return x.title; }, 0.99);
    return t ? t.code : null;
  };
  /* Parse OCR text of a paper form into raw field values.
     Returns {code, raw:{k:text}, found:[k], unmatched:[lines]} */
  F.parse = function (text, code) {
    code = code || F.detect(text); var tpl = F.byCode(code);
    if (!tpl) return { code: null, raw: {}, found: [], unmatched: [], error: 'Form code not found. Choose the form type and read again.' };
    var raw = {}, found = [], unmatched = [], last = null;
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var L = line.replace(/[|]/g, ' ').trim(); if (!L) return;
      if (/government of malawi|^form\s+cdf|cdf\s*-?\s*lgmis|write in capital|office use|signature|^date of capture/i.test(L)) { last = null; return; }
      var num = null, m = L.match(/^\s*([0-9lLI|]{1,2})\s*[.,)\]:-]\s*(.*)$/); if (m) { num = +digitsFix(m[1]) || null; L = m[2]; }
      var key = L, val = '', ci = L.search(/[:;]/);
      if (ci >= 0) { key = L.slice(0, ci); val = L.slice(ci + 1); }
      key = key.replace(/\([^)]*\)?|\*/g, ' ');
      var fd = null, sc = 0;
      tpl.fields.forEach(function (x, i) {
        var s = Math.max(sim(key, x.l), sim(norm(key).split(' ').slice(0, norm(x.l).split(' ').length).join(' '), x.l) - 0.05);
        if (ci < 0) { var w = norm(L).split(' '), lw = norm(x.l).split(' ').length; s = sim(w.slice(0, lw).join(' '), x.l); }
        if (num === i + 1) s += 0.25;
        if (s > sc) { sc = s; fd = x; }
      });
      if (fd && sc >= 0.72) {
        if (ci < 0) val = norm(L).split(' ').length > norm(fd.l).split(' ').length ? L.split(/\s+/).slice(norm(fd.l).split(' ').length).join(' ') : '';
        raw[fd.k] = clean(val); if (found.indexOf(fd.k) < 0) found.push(fd.k); last = fd;
      } else if (/[\[(]\s*[xX\u2713\u2714]\s*[\])]/.test(L)) unmatched.push(line);
      else if (last && !raw[last.k] && clean(line)) { raw[last.k] = clean(line); }
      else if (last && last.t === 'text' && last.lines > 1 && clean(line)) { raw[last.k] = (raw[last.k] ? raw[last.k] + ' ' : '') + clean(line); }
      else unmatched.push(line);
    });
    /* a choice whose options wrapped onto another line: take the box marked there */
    tpl.fields.forEach(function (fd) {
      if (fd.t !== 'choice' || /[\[(]\s*[xX\u2713\u2714]\s*[\])]/.test(raw[fd.k] || '')) return;
      unmatched.forEach(function (l) { var mm = l.match(/[\[(]\s*[xX\u2713\u2714]\s*[\])]\s*([A-Za-z][A-Za-z ]+?)(?=\s*[\[(]|$)/); if (mm && best(mm[1], fd.o, function (x) { return x; }, 0.8)) { raw[fd.k] = '[X] ' + mm[1]; if (found.indexOf(fd.k) < 0) found.push(fd.k); } });
    });
    return { code: tpl.code, raw: raw, found: found, unmatched: unmatched };
  };
  /* Read a scanned form: parse + normalise. Each field gets a status: ok, check or missing. */
  F.read = function (text, code) {
    var p = F.parse(text, code); if (!p.code) return p;
    var tpl = F.byCode(p.code), n = F.normalize(tpl, p.raw), status = {};
    tpl.fields.forEach(function (fd) { status[fd.k] = n.issues[fd.k] ? (n.issues[fd.k] === 'required' ? 'missing' : 'check') : (p.raw[fd.k] ? 'ok' : 'blank'); });
    if (tpl.fields.some(function (x) { return x.k === 'ref'; }) && n.vals.ref) { var r = F.resolve(tpl, n.vals); if (r.error) { status.ref = 'check'; n.issues.ref = r.error; } }
    p.vals = n.vals; p.issues = n.issues; p.status = status;
    var used = tpl.fields.filter(function (fd) { return status[fd.k] !== 'blank'; });
    p.score = used.length ? Math.round(used.filter(function (fd) { return status[fd.k] === 'ok'; }).length / used.length * 100) : 0;
    return p;
  };

  /* Realistic filled values for a demonstration form, taken from the simulated data. */
  F.sample = function (code, user) {
    var st = E.st, scope = user && user.scope && user.scope.length === 3 ? user.scope : 'KAR';
    var cons = U.vals(st.constituencies).filter(function (c) { return c.councilId === scope; }); var c = cons[2] || cons[0] || U.vals(st.constituencies)[0];
    var K = U.vals(st.contracts).filter(function (k) { return k.status === 'Active' && k.councilId === c.councilId; }).sort(function (a, b) { return a.id < b.id ? 1 : -1; });
    var k = K.filter(function (x) { var li = E.lastInsp(x.id); return !li || li.progress < 100; })[0] || K[0];
    var pr = k ? st.projects[k.projectId] : U.vals(st.projects)[0], li = k && E.lastInsp(k.id);
    if (code === 'CDF-F01') return { constituencyId: c.name, sector: 'Water', description: 'Borehole for Mwenitete primary school and the nearby village', beneficiaries: 1200, phone: '+265 99 123 4567', lat: c.lat.toFixed(5), lng: c.lng.toFixed(5) };
    if (code === 'CDF-F02') return { constituencyId: c.name, projectId: pr ? pr.id : '', category: 'Stalled works', text: 'No workers on site for three weeks and cement left in the rain', anonymous: 'No', phone: '+265 88 765 4321' };
    if (code === 'CDF-F03') return { ref: pr ? pr.id : '', progress: Math.min(100, (li ? li.progress : 0) + 20), lat: pr ? (pr.lat + 0.0004).toFixed(5) : '', lng: pr ? (pr.lng + 0.0003).toFixed(5) : '', notes: 'Walls up to ring beam, roofing timber on site' };
    if (code === 'CDF-F04') return { ref: k ? k.id : '', cumulativePct: li ? li.progress : 40 };
    if (code === 'CDF-F05') { var cs = U.vals(st.certificates).filter(function (x) { return x.status === 'Approved' && x.councilId === c.councilId; }), cert = cs.filter(function (x) { return E.can('payment.create', x, null) === true; })[0] || cs[0]; return { ref: cert ? cert.id : '', invoiceNo: cert ? 'INV-' + cert.id.slice(3) : 'INV-0001', invoiceAmount: cert ? cert.amount.toLocaleString('en-US') : '' }; }
    if (code === 'CDF-F06') return { title: 'Minutes of the ' + c.name + ' ADC meeting', recordClass: 'Council minutes', section: 'Administration', sector: 'Governance and administration', fileRef: 'KDC/ADM/4/17', projectId: '' };
    if (code === 'CDF-F07') return { constituencyId: c.name, title: 'Borehole at Chilumba trading centre', designId: 'Borehole with hand pump', qty: 2, minutes: 'ADC minutes ' + E.today(), rank: 1, beneficiaries: 900, lat: c.lat.toFixed(5), lng: c.lng.toFixed(5) };
    return {};
  };

  /* ---------------- CSV ---------------- */
  F.csvParse = function (text) {
    var rows = [], row = [], cell = '', q = false, s = String(text || '').replace(/^﻿/, '');
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
      if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(function (c) { return c.trim() !== ''; })) rows.push(row); row = []; }
      else cell += ch;
    }
    row.push(cell); if (row.some(function (c) { return c.trim() !== ''; })) rows.push(row);
    return rows;
  };
  F.csvTemplate = function (code, user) {
    var tpl = F.byCode(code), s = F.sample(code, user);
    return [tpl.fields.map(function (fd) { return fd.k; }), tpl.fields.map(function (fd) { return s[fd.k] === undefined ? '' : s[fd.k]; })];
  };
  /* Map CSV headers (field keys or labels) to fields. Returns {map:[k|null], unknown:[header]} */
  F.csvHeaders = function (tpl, head) {
    var unknown = [], map = head.map(function (h) { var fd = tpl.fields.filter(function (x) { return norm(x.k) === norm(h); })[0] || best(h, tpl.fields, function (x) { return x.l; }, 0.8); if (!fd) unknown.push(h); return fd ? fd.k : null; });
    return { map: map, unknown: unknown };
  };
  /* Import rows one by one. Returns a Promise of {done, failed, results:[{row, ok, msg}]} */
  F.importCSV = function (code, text, user, run, onRow) {
    var tpl = F.byCode(code), rows = F.csvParse(text);
    if (!tpl) return Promise.resolve({ done: 0, failed: 0, results: [], error: 'Unknown form' });
    if (rows.length < 2) return Promise.resolve({ done: 0, failed: 0, results: [], error: 'The file needs a header row and at least one data row' });
    var h = F.csvHeaders(tpl, rows[0]), results = [], done = 0, failed = 0;
    if (h.map.filter(Boolean).length === 0) return Promise.resolve({ done: 0, failed: 0, results: [], error: 'No column matches this form. Download the CSV template for the headers.' });
    return rows.slice(1).reduce(function (p, r, i) {
      return p.then(function () {
        var raw = {}; h.map.forEach(function (k, j) { if (k) raw[k] = r[j]; });
        return F.submit(code, raw, user, run, { channel: 'CSV import' }).then(function (res) { res.ok ? done++ : failed++; var x = { row: i + 2, ok: !!res.ok, msg: res.msg }; results.push(x); if (onRow) onRow(x); });
      });
    }, Promise.resolve()).then(function () { return { done: done, failed: failed, results: results, unknown: h.unknown }; });
  };
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
