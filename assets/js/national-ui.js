/* Web pages for the national development indicators and the NRB, UBR and DoDMA links.
   Registered into the web app by app.js (CDF.NationalPages), using its page helpers. */
(function (root) {
  var CDF = root.CDF;
  CDF.NationalPages = function (h) {
    var E = CDF.E, UI = CDF.UI, U = E.util, N = CDF.National, esc = UI.esc, $ = UI.$, App = h.App;
    var table = h.table, td = h.td, kpi = h.kpi;
    var P = N.PERIODS, K = N.CURRENT;
    function user() { return App.user; }
    function srcBadge(d) { var c = { MIS: 'ok', Council: 'info', NRB: 'warn', UBR: 'warn', DoDMA: 'warn', NPC: 'info' }[d.source] || ''; return UI.badge(d.source === 'MIS' ? 'System' : d.source, c); }
    function rate(d, v, k) { var r = N.rating(d, v, k); return r.cls ? UI.badge(r.label, r.cls) : '<span class="mut">' + esc(r.label) + '</span>'; }
    function btns(on, o) { var u = user(); return E.available(on, o, u).filter(function (a) { return a.ok === true && E.actions[a.key].roles.indexOf(u.role) >= 0; }).map(function (a) { return '<button class="btn small primary" data-act="' + a.key + '" data-id="' + esc(o.id) + '">' + esc(a.label) + '</button>'; }).join(' '); }
    function topBtn(key, label, cls) { var u = user(), a = E.actions[key]; if (!a || a.roles.indexOf(u.role) < 0) return ''; return '<button class="btn ' + (cls || '') + '" data-act="' + key + '">' + esc(label || a.label) + '</button>'; }
    function levelOf(p) { var u = user(), lv = p[1], id = p[2]; if (lv !== 'region' && lv !== 'council') { if (u.scope && E.st.councils[u.scope]) return ['council', u.scope]; if (u.scope && u.scope.length === 1 && E.st.regions[u.scope]) return ['region', u.scope]; return ['national', '']; } if (lv === 'council' && !E.st.councils[id]) return ['national', '']; if (lv === 'region' && !E.st.regions[id]) return ['national', '']; return [lv, id]; }
    var simNote = '<p class="mut" style="font-size:.82rem">Council values, events and registry results are simulated. National baselines quoted as sources come from the MIP-1 Annual Progress Report 2023/24 and the UNDP IDT4M 2025 report; targets marked "to confirm" must be agreed with NPC and MoLGUC.</p>';

    var pages = {};
    /* ------------------------------------------------------------ indicators */
    pages.indicators = function (p) {
      N.ensure();
      if (p[1] === 'ind') return detail(p[2], p[3]);
      if (p[1] === 'report') return desk(p[2]);
      var lv = levelOf(p), level = lv[0], id = lv[1];
      var rows = N.CATALOGUE.filter(function (d) { return level === 'national' || !d.nationalOnly; }), on = 0, rated = 0;
      var council = N.CATALOGUE.filter(function (d) { return d.source === 'Council'; }), exp = 0, got = 0;
      council.forEach(function (d) { var a = N.agg(d, level, id, K); exp += a.expected; got += a.reported; });
      var pend = U.vals(E.st.indValues).filter(function (v) { return v.period === P[K] && ['Draft', 'Reported', 'Validated', 'Approved', 'Returned'].indexOf(v.status) >= 0 && (level === 'national' || (level === 'council' ? v.councilId === id : (E.st.councils[v.councilId] || {}).regionId === id)); });
      var body = N.THEMES.map(function (th) {
        var ds = rows.filter(function (d) { return d.theme === th; }); if (!ds.length) return '';
        return '<div class="card" style="margin-top:.9rem"><h3>' + esc(th) + '</h3>' + table(['Code', 'Indicator', 'Source'].concat(P.map(function (x, k) { return k === K ? x + ' (to date)' : x; })).concat(['Target 2030', 'Status']), ds.map(function (d) {
          var v = P.map(function (_, k) { return N.agg(d, level, id, k); }), cur = v[K].v !== null ? v[K] : v[K - 1], ck = v[K].v !== null ? K : K - 1;
          var r = N.rating(d, cur.v, ck); if (r.cls) { rated++; if (r.cls === 'ok') on++; }
          var href = '#/indicators/ind/' + d.id + (level === 'council' ? '/' + id : '');
          return '<tr class="click" data-href="' + href + '">' + td('<span class="mono">' + esc(d.code) + '</span>') + td('<a href="' + href + '">' + esc(d.name) + '</a>') + td(srcBadge(d)) +
            v.map(function (x, k) { return td(N.fmt(d, x.v) + (k === K && !d.nationalOnly && x.expected > 1 ? '<br><small class="mut">' + x.reported + '/' + x.expected + ' councils</small>' : ''), 1); }).join('') +
            td(d.target === null || d.target === undefined ? '-' : N.fmt(d, d.target) + (d.tconfirm ? '<br><small class="mut">to confirm</small>' : ''), 1) + td(rate(d, cur.v, ck)) + '</tr>';
        })) + '</div>';
      }).join('');
      return '<h1>National development indicators <small class="mut" style="font-size:.8rem">' + esc(h.title(level, id)) + '</small></h1>' +
        '<div class="note">Indicators the Ministry of Local Government, Unity and Culture tracks for Malawi 2063 and its first 10-year implementation plan (MIP-1), from community to council to national level. Codes follow the NPC MIP-1 Indicator Handbook where one exists; LG codes are proposed local government indicators. System indicators are calculated live from CDF-LGMIS data and the NRB, UBR and DoDMA links; council indicators go through M&amp;E officer, DPD and Controlling Officer before MoLGUC accepts them and publishes national figures to the NPC MIP-1 dashboard.</div>' +
        h.levelPicker(level, id, 'indicators') +
        '<div class="toolbar"><a class="btn" href="#/indicators/report' + (level === 'council' ? '/' + id : '') + '">Council reporting desk</a>' + topBtn('indicator.report') + topBtn('indicator.publish', null, 'primary') + topBtn('ubr.pullStats') + topBtn('dodma.sync') + '</div>' +
        '<div class="kpis">' + kpi(rows.length, 'Indicators tracked', N.CATALOGUE.filter(function (d) { return N.isLive(d); }).length + ' calculated live by the system') + kpi(on + ' of ' + rated, 'On track or improving', 'against a straight line to the 2030 target', on < rated / 2 ? 'warn' : 'ok') +
        kpi(exp ? Math.round(got / exp * 100) + '%' : '-', 'Council reporting complete', got + ' of ' + exp + ' council values approved for ' + P[K], got < exp * 0.8 ? 'warn' : 'ok') + kpi(pend.length, 'Values in the approval chain', 'draft, reported, validated or awaiting MoLGUC') + '</div>' + body + simNote;
    };

    function detail(iid, cid) {
      var d = N.byId[iid]; if (!d) return '<div class="alert warn">Unknown indicator.</div>';
      var u = user(), level = cid && E.st.councils[cid] ? 'council' : 'national';
      var nat = P.map(function (_, k) { return N.agg(d, 'national', null, k).v; });
      var series = [{ l: 'National', v: nat.map(function (x) { return x || 0; }), cls: 's5' }];
      if (level === 'council') series.push({ l: E.st.councils[cid].name, v: P.map(function (_, k) { return N.value(d, cid, k).v || 0; }), cls: 's3' });
      if (d.target) series.push({ l: 'Target path', v: P.map(function (_, k) { var b = d.base ? d.base.v : nat[0] || 0, y0 = d.base ? d.base.y : N.yearOf(0); return b + (d.target - b) * Math.max(0, Math.min(1, (N.yearOf(k) - y0) / (2030 - y0))); }), cls: 's4' });
      var hh = '<div class="toolbar"><a class="btn small" href="#/indicators">&larr; All indicators</a>' + (level === 'council' ? '<a class="btn small" href="#/indicators/ind/' + d.id + '">National view</a>' : '') + '</div>' +
        '<h1><span class="mono">' + esc(d.code) + '</span> ' + esc(d.name) + '</h1>' +
        '<div class="grid g2"><div class="card"><h3>Definition</h3><dl class="kv"><dt>Unit</dt><dd>' + esc(d.unit) + (d.dir === 'down' ? ' (lower is better)' : '') + '</dd><dt>MIP-1 alignment</dt><dd>' + esc(d.mip) + '</dd><dt>Source</dt><dd>' + srcBadge(d) + ' ' + esc(d.from) + '</dd><dt>Frequency</dt><dd>' + esc(d.freq) + '</dd><dt>Roll-up</dt><dd>' + (d.agg === 'sum' ? 'Sum of council values' : d.agg === 'avg' ? 'Average weighted by constituencies' : 'National only') + '</dd>' +
        '<dt>Baseline</dt><dd>' + (d.base ? N.fmt(d, d.base.v) + ' (' + d.base.y + ')' : 'First reported year in the system') + (d.latest ? '; latest published ' + N.fmt(d, d.latest.v) + ' (' + d.latest.y + ')' : '') + '</dd><dt>Target 2030</dt><dd>' + (d.target === null || d.target === undefined ? 'Not set' : N.fmt(d, d.target)) + (d.tconfirm ? ' (to confirm with NPC)' : '') + '</dd><dt>Reference</dt><dd>' + esc(d.ref) + '</dd></dl></div>' +
        '<div class="card"><h3>Trend</h3>' + UI.line(series, P, { label: d.name + ' trend' }) + '</div></div>';
      if (d.nationalOnly) return hh + simNote;
      if (level === 'national') {
        var rows = N.councilRows(d, K).map(function (r) { if (r.v === null && !N.isLive(d)) { var pv = N.value(d, r.c.id, K - 1); r.last = pv.v; } return r; }).sort(function (a, b) { return (b.v === null ? -1e18 : b.v) - (a.v === null ? -1e18 : a.v); });
        hh += '<div class="grid g2" style="margin-top:.9rem"><div class="card"><h3>Councils, ' + P[K] + '</h3>' + UI.bars(rows.filter(function (r) { return r.v !== null; }).slice(0, 36).map(function (r) { return { l: r.c.name.replace(' Council', ''), v: r.v, href: '#/indicators/ind/' + d.id + '/' + r.c.id }; })) + '</div>' +
          '<div class="card"><h3>Reporting status</h3>' + table(['Council', 'Value', 'Last year', 'Status'], rows.map(function (r) { return '<tr class="click" data-href="#/indicators/ind/' + d.id + '/' + r.c.id + '">' + td('<a href="#/indicators/ind/' + d.id + '/' + r.c.id + '">' + esc(r.c.name) + '</a>') + td(N.fmt(d, r.v), 1) + td(N.fmt(d, N.value(d, r.c.id, K - 1).v), 1) + td(UI.badge(r.status, r.status === 'Live' || r.status === 'Accepted' ? 'ok' : r.status === 'Not reported' ? 'bad' : r.status === 'Returned' ? 'warn' : 'info')) + '</tr>'; }), { h: '26rem' }) + '</div></div>';
        return hh + simNote;
      }
      // council view: the value in the approval chain and, for system indicators, constituencies
      var x = N.value(d, cid, K);
      hh += '<div class="card" style="margin-top:.9rem"><h3>' + esc(E.st.councils[cid].name) + ', ' + P[K] + '</h3><div class="kpis">' + kpi(N.fmt(d, x.v), 'Value', x.live ? 'calculated live' : (x.rec && x.rec.evidence ? esc(x.rec.evidence) : '')) + kpi(N.fmt(d, N.value(d, cid, K - 1).v), P[K - 1]) + kpi(x.status, 'Status') + '</div>';
      if (x.rec) hh += '<p>' + btns('indvalue', x.rec) + '</p>' + table(['Date', 'Step', 'By', 'Note'], (x.rec.history || []).map(function (s) { return '<tr>' + td(UI.date(s.d)) + td(UI.badge(s.s)) + td(esc(s.by || '')) + td(esc(s.note || '')) + '</tr>'; }));
      else if (d.source === 'Council') hh += '<p class="mut">Not reported yet. ' + topBtn('indicator.report', 'Report this indicator', 'small primary') + '</p>';
      hh += '</div>';
      if (N.isLive(d)) {
        var cs = U.vals(E.st.constituencies).filter(function (c) { return c.councilId === cid; }), cv = cs.map(function (c) { return { c: c, v: N.live(d.id, cid, c.id) }; });
        if (cv.some(function (r) { return r.v !== null; })) hh += '<div class="card" style="margin-top:.9rem"><h3>By constituency (community level)</h3>' + UI.bars(cv.map(function (r) { return { l: r.c.name, v: r.v === null ? 0 : Math.round(r.v * 10) / 10 }; })) + '</div>';
      }
      return hh + simNote;
    }

    function desk(cidIn) {
      var u = user(), cid = cidIn && E.st.councils[cidIn] ? cidIn : (E.st.councils[u.scope] ? u.scope : null);
      var head = '<div class="toolbar"><a class="btn small" href="#/indicators">&larr; Indicators</a>' + topBtn('indicator.report', null, 'primary') + topBtn('indicator.publish') + '</div><h1>Council reporting desk, ' + P[K] + '</h1>' +
        '<p class="mut">Council-reported indicators move from Draft (compiled from VDC, ADC and sector returns) to Reported (M&amp;E officer), Validated (DPD), Approved (Controlling Officer, anchored on the ledger) and Accepted (MoLGUC). The AI engine flags a value that jumps more than 50% against last year (rule R17).</p>';
      var CI = N.CATALOGUE.filter(function (d) { return d.source === 'Council'; });
      if (!cid) {
        var cs = U.vals(E.st.councils).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
        var waiting = U.vals(E.st.indValues).filter(function (v) { return v.period === P[K] && v.status === 'Approved'; });
        return head + (waiting.length ? '<div class="card"><h3>Approved by councils, awaiting MoLGUC (' + waiting.length + ')</h3>' + table(['Value', 'Council', 'Indicator', 'Value', 'Last year', ''], waiting.slice(0, 120).map(function (v) { var d = N.byId[v.indicatorId]; return '<tr>' + td(UI.refLink(v.id)) + td(esc(E.st.councils[v.councilId].name)) + td(esc(d.code + ' ' + d.name)) + td(N.fmt(d, v.value), 1) + td(N.fmt(d, v.prev), 1) + td(btns('indvalue', v)) + '</tr>'; }), { h: '22rem' }) + '</div>' : '') +
          '<div class="card" style="margin-top:.9rem"><h3>Reporting matrix</h3>' + table(['Council'].concat(CI.map(function (d) { return d.code.replace('MIP-1 ', ''); })), cs.map(function (c) { return '<tr class="click" data-href="#/indicators/report/' + c.id + '">' + td('<a href="#/indicators/report/' + c.id + '">' + esc(c.name) + '</a>') + CI.map(function (d) { if (d.districtOnly && c.type !== 'District') return td('<span class="mut">n/a</span>'); var s = N.value(d, c.id, K).status; return td(UI.badge(s === 'Not reported' ? 'Missing' : s, s === 'Accepted' ? 'ok' : s === 'Not reported' ? 'bad' : s === 'Returned' ? 'warn' : 'info')); }).join('') + '</tr>'; }), { h: '30rem' }) + '</div>' + simNote;
      }
      return head + '<h2>' + esc(E.st.councils[cid].name) + '</h2>' + table(['Code', 'Indicator', 'Value', 'Last year', 'Evidence', 'Status', ''], CI.filter(function (d) { return !d.districtOnly || E.st.councils[cid].type === 'District'; }).map(function (d) {
        var x = N.value(d, cid, K), r = x.rec;
        return '<tr>' + td('<span class="mono">' + esc(d.code) + '</span>') + td('<a href="#/indicators/ind/' + d.id + '/' + cid + '">' + esc(d.name) + '</a>') + td(N.fmt(d, x.v), 1) + td(N.fmt(d, N.value(d, cid, K - 1).v), 1) + td(esc(r ? r.evidence || '' : '')) + td(UI.badge(x.status, x.status === 'Accepted' ? 'ok' : x.status === 'Not reported' ? 'bad' : 'info')) + td(r ? btns('indvalue', r) : '') + '</tr>';
      })) + simNote;
    }

    /* ------------------------------------------------------------ integrations */
    pages.integrations = function (p) {
      N.ensure(); var u = user(), tab = p[1] || '';
      var tabs = [['', 'Overview'], ['nrb', 'NRB identity'], ['ubr', 'UBR social registry'], ['dodma', 'DoDMA disasters'], ['dsa', 'Agreements and log']];
      var head = '<h1>NRB, UBR and DoDMA links</h1><div class="toolbar">' + tabs.map(function (t) { return '<a class="btn small ' + (t[0] === tab ? 'primary' : '') + '" href="#/integrations' + (t[0] ? '/' + t[0] : '') + '">' + t[1] + '</a>'; }).join('') + '</div>';
      var X = U.vals(E.st.exchanges).sort(function (a, b) { return a.id < b.id ? 1 : -1; });
      function lastX(pt) { var x = X.filter(function (e) { return e.partner === pt; })[0]; return x ? UI.date(x.ts) + ' (' + esc(x.op) + ')' : 'none yet'; }
      function dsaOf(pt) { return U.vals(E.st.dsas).filter(function (d) { return d.partner === pt; })[0]; }
      function xTable(list) { return table(['Exchange', 'Time', 'Partner', 'Operation', 'Direction', 'Purpose', 'Fields', '#Count', 'Status'], list.slice(0, 150).map(function (x) { return '<tr>' + td(x.id) + td(esc(x.ts.replace('T', ' '))) + td(esc(x.partner)) + td('<span class="mono">' + esc(x.op) + '</span>') + td(x.direction === 'out' ? 'Sent' : 'Received') + td(esc(x.purpose)) + td('<small>' + esc(x.fields.join(', ')) + '</small>') + td(x.count, 1) + td(UI.badge(x.status)) + '</tr>'; }), { h: '24rem' }); }
      function partnerCard(key) {
        var pt = N.PARTNERS[key], d = dsaOf(key);
        return '<div class="card"><h3>' + esc(pt.name) + '</h3><p><b>' + esc(pt.system) + '</b><br><small class="mut">' + esc(pt.owner) + '</small></p><ul>' + pt.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul><p><b>Link with CDF-LGMIS:</b> ' + esc(pt.link) + '</p>' +
          '<p>Agreement ' + (d ? esc(d.id) + ' ' + UI.badge(d.status, d.status === 'Active' ? 'ok' : 'bad') : UI.badge('None', 'bad')) + ' &middot; last exchange ' + lastX(key) + '</p>' + (key !== 'NPC' ? '<a class="btn small" href="#/integrations/' + key.toLowerCase() + '">Open</a>' : '') + '</div>';
      }
      if (!tab) return head + '<div class="note">Direct, two-way data sharing with national systems through the integration layer. Each link runs under a data sharing agreement that names the purpose, the fields allowed each way and the retention period, as the Data Protection Act 2024 requires; the gateway refuses anything outside it, and every exchange is logged and fingerprinted on the ledger (metadata only). The partner systems are simulated in this prototype.</div>' +
        '<div class="kpis">' + kpi(X.length, 'Exchanges logged', X.filter(function (x) { return x.direction === 'out'; }).length + ' sent, ' + X.filter(function (x) { return x.direction === 'in'; }).length + ' received') + kpi(U.vals(E.st.dsas).filter(function (d) { return d.status === 'Active'; }).length + ' of ' + Object.keys(E.st.dsas).length, 'Agreements active') +
        kpi(U.vals(E.st.beneficiaries).filter(function (b) { return b.nrb && b.nrb.result === 'Pending'; }).length, 'Bursaries awaiting NRB check') + kpi(U.vals(E.st.disasters).filter(function (d) { return d.status === 'Response'; }).length, 'DoDMA events in response') + '</div>' +
        '<div class="grid g2">' + ['NRB', 'UBR', 'DODMA', 'NPC'].map(partnerCard).join('') + '</div>' +
        '<div class="card" style="margin-top:.9rem"><h3>Data protection controls</h3><ul><li><b>Lawful basis and purpose:</b> each agreement names the legal basis and the purposes; an exchange for another purpose is refused.</li><li><b>Minimisation:</b> NRB answers match or no match; the MIS keeps a token or salted hash, never the ID number, photo or fingerprints. UBR shares a poverty band or council totals, never the household roster.</li><li><b>Notice and consent:</b> the consent or notice reference is recorded with each identity check.</li><li><b>Accountability:</b> every exchange is logged with who, what, why and how many, and its fingerprint is anchored on the ledger. An agreement can be suspended at once (for example after a breach, which must be notified to MACRA within 72 hours).</li><li><b>Security:</b> production links use mutual TLS, signed requests and the national interoperability layer; keys stay in a hardware security module.</li></ul></div>' + simNote;

      if (tab === 'nrb') {
        var B = U.vals(E.st.beneficiaries).filter(function (b) { return E.inScope(u, b) || u.scope === '*'; }), cnt = {}; B.forEach(function (b) { var r = (b.nrb || {}).result || 'Pending'; cnt[r] = (cnt[r] || 0) + 1; });
        return head + '<p class="mut">Identity checks for CDF bursaries (and later loans, system users and Point of Service). The MIS sends a token or the ID number with the name; NRB answers match, no match or deceased. Offline, Points of Service check the signed QR code on the ID card.</p>' +
          '<div class="toolbar">' + topBtn('nrb.batch', null, 'primary') + topBtn('nrb.verify') + '</div>' +
          '<div class="kpis">' + ['Match', 'Pending', 'No match', 'Deceased'].map(function (k) { return kpi(cnt[k] || 0, k, '', k === 'Match' ? 'ok' : k === 'Pending' ? 'warn' : 'bad'); }).join('') + '</div>' +
          (E.actions['nrb.verify'].roles.indexOf(u.role) >= 0 ? '<div class="note">Simulated NRB test IDs for Verify a national ID: ' + N.testIds(3).map(function (t) { return '<span class="mono">' + esc(t.nid) + '</span> ' + esc(t.name) + ' (born ' + t.dob + ')'; }).join('; ') + '.</div>' : '') +
          table(['Beneficiary', 'Council', 'School', 'Amount', 'Bursary status', 'NRB result', 'Checked', 'UBR band', ''], B.sort(function (a, b) { var o = { 'No match': 0, Deceased: 0, Pending: 1 }; return ((o[(a.nrb || {}).result] === undefined ? 2 : o[(a.nrb || {}).result]) - (o[(b.nrb || {}).result] === undefined ? 2 : o[(b.nrb || {}).result])) || (a.id < b.id ? -1 : 1); }).map(function (b) { var r = (b.nrb || {}).result || 'Pending'; return '<tr>' + td(b.id) + td(esc(b.councilId)) + td(esc(b.school)) + td(UI.short(b.amount), 1) + td(UI.badge(b.status)) + td(UI.badge(r, r === 'Match' ? 'ok' : r === 'Pending' ? 'warn' : 'bad')) + td(b.nrb && b.nrb.checkedOn ? UI.date(b.nrb.checkedOn) : '') + td(b.ubr ? esc(b.ubr.band) : '') + td(btns('beneficiary', b)) + '</tr>'; }), { h: '30rem' }) + simNote;
      }
      if (tab === 'ubr') {
        var S = U.vals(E.st.partnerStats).filter(function (s) { return s.partner === 'UBR'; }), R = U.vals(E.st.referrals).sort(function (a, b) { return a.id < b.id ? 1 : -1; });
        return head + '<p class="mut">The Unified Beneficiary Registry (now the Malawi Social Registry) is the household register for social protection. The link brings council totals and a household poverty band for bursary targeting into the MIS, and sends CDF bursary awards and household update referrals back.</p>' +
          '<div class="toolbar">' + topBtn('ubr.pullStats', null, 'primary') + topBtn('ubr.pushEnrolments') + topBtn('ubr.refer') + '</div>' +
          '<div class="card"><h3>Council figures from UBR</h3>' + table(['Council', '#Households', '%Ultra poor', '%Linked to national ID', 'As of'], S.sort(function (a, b) { return a.councilId < b.councilId ? -1 : 1; }).map(function (s) { return '<tr>' + td(esc((E.st.councils[s.councilId] || {}).name || s.councilId)) + td(s.households.toLocaleString('en-US'), 1) + td(s.ultraPoorPct + '%', 1) + td(s.nidLinkedPct + '%', 1) + td(UI.date(s.asOf)) + '</tr>'; }), { h: '22rem' }) + '</div>' +
          '<div class="card" style="margin-top:.9rem"><h3>Household update referrals (' + R.length + ')</h3>' + (R.length ? table(['Referral', 'Household', 'Change', 'Council', 'Sent', 'Status'], R.map(function (r) { return '<tr>' + td(r.id) + td('<span class="mono">' + esc(r.hhId) + '</span>') + td(esc(r.changeType)) + td(esc(r.councilId)) + td(UI.date(r.on)) + td(UI.badge(r.status, 'info')) + '</tr>'; })) : '<p class="mut">None yet. A Point of Service operator can refer a change a citizen reports.</p>') + '</div>' + simNote;
      }
      if (tab === 'dodma') {
        var D = U.vals(E.st.disasters).sort(function (a, b) { return a.start < b.start ? 1 : -1; }), Z = U.vals(E.st.hazards);
        var inZone = U.vals(E.st.projects).filter(function (q) { return q.status !== 'Cancelled' && N.hazardHits(q).length; }), dmg = U.vals(E.st.projects).filter(function (q) { return q.damage; });
        return head + '<p class="mut">DoDMA\'s Disaster Risk Management Information System (DRMIS) shares disaster events, affected households and hazard zones; CDF-LGMIS sends its asset register and damage to CDF infrastructure. Hazard zones feed appraisal (AI rule R15) and the resilience indicators.</p>' +
          '<div class="toolbar">' + topBtn('dodma.sync', null, 'primary') + topBtn('dodma.shareAssets') + '</div>' +
          '<div class="grid g2"><div class="card"><h3>Map: events, hazard zones and CDF projects in zones</h3>' + UI.map(D.map(function (e) { return { lat: e.lat, lng: e.lng, t: e.id + ' ' + e.hazard + ' (' + e.status + ')', cls: 'bad', r: 6 }; }).concat(Z.map(function (z) { return { lat: z.lat, lng: z.lng, t: z.id + ' ' + z.level + ' ' + z.hazard + ': ' + z.name, cls: 'warn', r: 4 }; })).concat(inZone.map(function (q) { return { lat: q.lat, lng: q.lng, t: q.id + ' ' + q.title + (q.resilience ? ' (resilience measures recorded)' : ' (no resilience measures)'), href: '#/project/' + q.id, cls: q.resilience ? '' : 'info', r: 2.6 }; })), { w: 320, label: 'Map of DoDMA events and hazard zones' }) + '<p class="mut" style="font-size:.8rem">Red: disaster events. Amber: hazard zones. Blue: CDF projects in a zone without resilience measures; green: with measures.</p></div>' +
          '<div class="card"><h3>Disaster events (' + D.length + ')</h3>' + table(['Event', 'Hazard', 'Started', 'Councils and households', 'Damage', 'Status'], D.map(function (e) { return '<tr>' + td(esc(e.id)) + td(esc(e.hazard)) + td(UI.date(e.start)) + td(Object.keys(e.councils).map(function (c) { return esc(c) + ' ' + e.councils[c].toLocaleString('en-US'); }).join('<br>')) + td('<small>' + e.damage.schools + ' schools, ' + e.damage.healthFacilities + ' health, ' + e.damage.roadsKm + ' km roads</small>') + td(UI.badge(e.status, e.status === 'Response' ? 'bad' : e.status === 'Recovery' ? 'warn' : 'ok')) + '</tr>'; })) + '</div></div>' +
          '<div class="card" style="margin-top:.9rem"><h3>CDF projects in hazard zones (' + inZone.length + ')</h3>' + table(['Project', 'Council', 'Status', 'Zone', 'Resilience measures', ''], inZone.slice(0, 120).map(function (q) { return '<tr>' + td(UI.link('project', q.id)) + td(esc(q.councilId)) + td(UI.badge(q.status)) + td(N.hazardHits(q).map(function (z) { return esc(z.level + ' ' + z.hazard); }).join(', ')) + td(q.resilience ? esc(q.resilience) : UI.badge('None recorded', 'warn')) + td(E.available('project', q, u).filter(function (a) { return a.ok === true && (a.key === 'project.resilience' || a.key === 'dodma.reportDamage') && E.actions[a.key].roles.indexOf(u.role) >= 0; }).map(function (a) { return '<button class="btn small" data-act="' + a.key + '" data-id="' + q.id + '">' + esc(a.label) + '</button>'; }).join(' ')) + '</tr>'; }), { h: '22rem' }) + '</div>' +
          (dmg.length ? '<div class="card" style="margin-top:.9rem"><h3>Damage reported to DoDMA</h3>' + table(['Project', 'Event', 'Damage', 'Repair MWK', 'Reported'], dmg.map(function (q) { return '<tr>' + td(UI.link('project', q.id)) + td(esc(q.damage.eventId)) + td(esc(q.damage.level)) + td(UI.short(q.damage.cost), 1) + td(UI.date(q.damage.on)) + '</tr>'; })) + '</div>' : '') + simNote;
      }
      // agreements and log
      return head + '<div class="card"><h3>Data sharing agreements</h3>' + U.vals(E.st.dsas).map(function (d) {
        return '<div style="border-top:1px solid var(--line);padding:.6rem 0"><b>' + esc(d.id) + '</b> ' + UI.badge(d.status, d.status === 'Active' ? 'ok' : 'bad') + ' ' + esc(d.title) + ' ' + btns('dsa', d) + '<dl class="kv"><dt>Legal basis</dt><dd>' + esc(d.legalBasis) + '</dd><dt>Purposes</dt><dd>' + esc(d.purposes.join('; ')) + '</dd><dt>Operations and fields</dt><dd>' + Object.keys(d.ops).map(function (o) { return '<span class="mono">' + esc(o) + '</span> (' + (d.ops[o].dir === 'out' ? 'sent' : 'received') + '): ' + esc(d.ops[o].fields.join(', ')); }).join('<br>') + '</dd><dt>Retention</dt><dd>' + esc(d.retention) + '</dd><dt>DPIA</dt><dd>' + esc(d.dpia) + '</dd><dt>Term</dt><dd>' + UI.date(d.signedOn) + ' to ' + UI.date(d.expires) + '</dd></dl></div>';
      }).join('') + '</div><div class="card" style="margin-top:.9rem"><h3>Exchange log (' + X.length + ')</h3>' + (X.length ? xTable(X) : '<p class="mut">No exchanges yet in this session. Run an NRB check, a UBR pull or a DoDMA sync.</p>') + '<p class="mut" style="font-size:.82rem">Each row is fingerprinted on the ledger as a DATA_EXCHANGE block (record type Exchange); verify any of them on the Ledger page.</p></div>' + simNote;
    };
    /* ------------------------------------------------------------ public portal blocks */
    // Only accepted or system-calculated aggregates are shown to the public: no values still in review.
    function pubVal(d) { var a = N.agg(d, 'national', null, K); if (a.v !== null && !(d.agg === 'sum' && d.source === 'Council' && a.reported < a.expected)) return { v: a.v, k: K, a: a }; var b = N.agg(d, 'national', null, K - 1); return { v: b.v, k: K - 1, a: b }; }
    pages._publicIndicators = function () {
      N.ensure();
      var tiles = N.CATALOGUE.map(function (d) {
        var x = pubVal(d), r = N.rating(d, x.v, x.k);
        return '<a class="kpi" href="#/public/ind/' + d.id + '" style="text-decoration:none;color:inherit"><div class="l"><span class="mono">' + esc(d.code) + '</span></div><div class="v">' + N.fmt(d, x.v) + '</div><div class="l">' + esc(d.name) + '</div><div class="s">' + (r.cls ? UI.badge(r.label, r.cls) : '<span class="mut">' + esc(r.label) + '</span>') + ' <span class="mut">' + P[x.k] + (d.target ? ', target ' + N.fmt(d, d.target) : '') + '</span></div></a>';
      });
      return '<h2 style="margin-top:1.4rem">National development indicators</h2><p class="mut">Ministry of Local Government, Unity and Culture: how councils contribute to Malawi 2063 and MIP-1. National figures only include values the Ministry has accepted or that the system calculates from verified records. Select an indicator to see each council.</p><div class="kpis">' + tiles.join('') + '</div>';
    };
    pages._publicFeatured = function () {
      N.ensure(); var F = N.featured();
      if (!F.length) return '';
      return '<h2 style="margin-top:1.4rem">Projects of interest</h2><p class="mut">Projects the Ministry and councils highlight for public follow-up. Every figure can be checked against the trust ledger.</p><div class="grid g3">' + F.slice(0, 9).map(function (x) {
        var k = E.contractOf(x.id), li = k && E.lastInsp(k.id), paid = k ? E.paidOn(k.id) : 0, prog = x.status === 'Completed' ? 100 : li ? li.progress : 0;
        return '<div class="card"><small class="mut">' + esc(x.featured) + '</small><h3 style="margin:.3rem 0">' + esc(x.title) + '</h3><p style="margin:.2rem 0">' + esc(E.st.constituencies[x.constituencyId].name) + ', ' + esc(E.st.councils[x.councilId].name) + '<br>' + UI.badge(x.status) + ' ' + esc(x.sector) + '</p>' +
          UI.stack([{ l: 'Progress', v: prog, cls: 's5' }, { l: 'Remaining', v: 100 - prog, cls: 's1' }], 100) + '<p style="margin:.4rem 0;font-size:.88rem">Progress ' + prog + '%' + (li ? ' (inspected ' + UI.date(li.date) + ')' : '') + '<br>Budget ' + UI.mk(x.costEstimate) + (k ? ', paid ' + UI.mk(paid) + ' to ' + esc(E.st.suppliers[k.supplierId].name) : '') + '</p>' +
          '<a class="btn small" href="#/verify/Project/' + x.id + '">Verify</a> <button class="btn small" data-act="grievance.create" data-preset=\'' + esc(JSON.stringify({ constituencyId: x.constituencyId })) + '\'>Report a problem</button></div>';
      }).join('') + '</div>';
    };
    pages._publicIndicator = function (iid) {
      var d = N.byId[iid]; if (!d) return '<div class="alert warn">Unknown indicator.</div>';
      var nat = P.map(function (_, k) { var a = N.agg(d, 'national', null, k); return a.v; });
      var x = pubVal(d), h2 = '<div class="toolbar"><a class="btn small" href="#/public">&larr; Local Government and CDF Public Portal</a></div><h1><span class="mono">' + esc(d.code) + '</span> ' + esc(d.name) + '</h1>' +
        '<div class="grid g2"><div class="card"><dl class="kv"><dt>National value</dt><dd><b>' + N.fmt(d, x.v) + '</b> (' + P[x.k] + ')</dd><dt>Target 2030</dt><dd>' + (d.target ? N.fmt(d, d.target) + (d.tconfirm ? ' (to be confirmed)' : '') : 'Not set') + '</dd><dt>Status</dt><dd>' + UI.badge(N.rating(d, x.v, x.k).label, N.rating(d, x.v, x.k).cls || 'info') + '</dd><dt>MIP-1 alignment</dt><dd>' + esc(d.mip) + '</dd><dt>Source</dt><dd>' + esc(d.from) + '</dd></dl></div>' +
        '<div class="card"><h3>Trend</h3>' + UI.line([{ l: 'National', v: nat.map(function (v) { return v || 0; }), cls: 's5' }], P, { label: d.name }) + '</div></div>';
      if (d.nationalOnly) return h2;
      var rows = N.councilRows(d, x.k).filter(function (r) { return r.v !== null && N.COUNTS.indexOf(r.status) >= 0; }).sort(function (a, b) { return b.v - a.v; });
      return h2 + '<div class="card" style="margin-top:.9rem"><h3>Councils, ' + P[x.k] + ' (' + rows.length + ' reported)</h3>' + UI.bars(rows.map(function (r) { return { l: r.c.name.replace(' Council', ''), v: r.v }; })) + '</div><p class="mut" style="font-size:.82rem">Simulated data for testing.</p>';
    };
    return pages;
  };
})(typeof window !== 'undefined' ? window : globalThis);
