/* CDF-LGMIS web system (single-page app). Pages are plain functions that return HTML;
   every button that changes data calls an engine action through CDF.Store.run, so the
   same SoP gates, AI rules and ledger apply as on mobile and USSD. */
(function () {
  var CDF = window.CDF, E = CDF.E, UI = CDF.UI, U = E.util, esc = UI.esc, $ = UI.$, $$ = UI.$$;
  var App = CDF.App = { user: null };
  var LEVELS = [
    ['Community', ['u-citizen', 'u-vdc', 'u-pmc', 'u-pos']],
    ['Council (Karonga pilot)', ['u-cdfc', 'u-dpd', 'u-eng', 'u-pdu', 'u-ipdc', 'u-dpw', 'u-fin', 'u-ia', 'u-co', 'u-rec', 'u-me']],
    ['Regional', ['u-reg']],
    ['National and oversight', ['u-nlgfc', 'u-molg', 'u-nao', 'u-acb']],
    ['Partners', ['u-sup', 'u-exp']],
    ['System', ['u-admin']]
  ];
  var ROLE_HINT = { citizen: 'Submit needs, report problems, track projects', vdc: 'Rank community needs with minutes', pmc: 'Sign certificates for the community', pos: 'Serve walk-in citizens at a CDC or trading centre', cdfc: 'Turn ranked needs into project proposals', dpd: 'Appraise projects, respond to grievances', engineer: 'Inspect sites, raise works certificates', pdu: 'Run procurement cases', ipdc: 'Evaluate bids and approve awards', dpw: 'Approve works certificates', finance: 'Vouchers and IFMIS confirmation', auditor: 'Pre-audit vouchers, triage AI flags', co: 'Approve projects and payments (DC)', records: 'Capture and finalise records in the EDMS', me: 'Report council development indicators', regional: 'Verify projects across the Northern Region', nlgfc: 'Release funds against evidence', molg: 'National oversight and policy', nao: 'Audit any record on the ledger', acb: 'Fraud referrals and grievances', contractor: 'Bid, see contracts and payments', expert: 'Advise in project and community workspaces', admin: 'Users, settings, data reset, tamper demo' };
  var NAV = [
    ['Overview', [['dash', 'Dashboard', '*'], ['inbox', 'My approvals', '*'], ['capture', 'Data capture', '*'], ['projects', 'Projects', '*'], ['map', 'Map', '*']]],
    ['Workflow', [['procurement', 'Procurement', 'pdu ipdc contractor co admin auditor molg nao acb regional dpd'], ['payments', 'Releases and payments', 'finance co auditor nlgfc admin molg nao dpd contractor'], ['grievances', 'Grievances', '*']]],
    ['National development', [['indicators', 'Development indicators', '*'], ['integrations', 'NRB, UBR and DoDMA links', 'dpd co molg admin records finance me engineer pos nao auditor nlgfc regional acb']]],
    ['Records and collaboration', [['edms', 'Documents (EDMS)', '*'], ['ws', 'Workspaces', '*'], ['psip', 'PSIP and council revenue', '*']]],
    ['Integrity', [['flags', 'AI red flags', 'auditor regional nao acb molg admin co nlgfc dpd'], ['ledger', 'Ledger and verify', '*'], ['sms', 'SMS and alerts', '*']]],
    ['Programme', [['learn', 'Lessons exchange', '*'], ['uat', 'UAT test scripts', '*'], ['admin', 'Administration', 'admin molg']]]
  ];
  var STAGES = ['Need', 'Proposed', 'Under appraisal', 'Appraised', 'Approved', 'In procurement', 'Contracted', 'In progress', 'Completed'];
  var GATE_AT = { Approved: 'A', Contracted: 'B', 'In progress': 'C', Completed: 'D' };

  /* ------------------------------------------------------------ boot */
  function boot() {
    var main = $('#app'); main.innerHTML = '<div class="loading"><div><div class="spin"></div><p id="ldmsg">Starting CDF-LGMIS...</p></div></div>';
    CDF.Store.init(function (m) { var l = $('#ldmsg'); if (l) l.textContent = m; }).then(function () {
      try { var id = sessionStorage.getItem('cdf.user'); if (id && E.st.users[id]) App.user = E.st.users[id]; } catch (e) { }
      CDF.Store.on(function (what) { if (what !== 'change' || !$('#modal')) route(); });
      window.addEventListener('hashchange', route); route();
    });
  }
  function setUser(id) { App.user = id ? E.st.users[id] : null; try { id ? sessionStorage.setItem('cdf.user', id) : sessionStorage.removeItem('cdf.user'); } catch (e) { } }
  App.setUser = setUser;

  /* ------------------------------------------------------------ router */
  function route() {
    var h = (location.hash || '#/').slice(2), parts = h.split('/').map(decodeURIComponent), page = parts[0] || '';
    if (page === 'public' || page === 'verify') return shell(null, pages.public(parts), 'public');
    if (!App.user) return login();
    var fn = pages[page] || pages.dash, allowed = true;
    NAV.forEach(function (g) { g[1].forEach(function (n) { if (n[0] === page && n[2] !== '*' && n[2].split(' ').indexOf(App.user.role) < 0) allowed = false; }); });
    if (!allowed) return shell(App.user, '<div class="alert warn">This page is not available to the ' + esc(App.user.title) + ' role. Role-based access is enforced on every page and action.</div>', page);
    var html; try { html = fn(parts); } catch (e) { console.error(e); html = '<div class="alert bad">This page failed to load: ' + esc(e.message) + '</div>'; }
    shell(App.user, html, page || 'dash');
  }
  App.route = route;
  function go(h) { if (location.hash === h) route(); else location.hash = h; }

  function shell(user, html, page) {
    var info = CDF.Store.info(), modeTxt = info.mode === 'server' ? 'Server' + (CDF.Store.online ? '' : ' (offline)') : 'Local demo data';
    var ib = user ? E.inbox(user).length : 0;
    var nav = user ? NAV.map(function (g) { var items = g[1].filter(function (n) { return n[2] === '*' || n[2].split(' ').indexOf(user.role) >= 0; }); if (!items.length) return ''; return '<div class="grp">' + esc(g[0]) + '</div>' + items.map(function (n) { return '<a href="#/' + n[0] + '" class="' + (page === n[0] || (page === 'project' && n[0] === 'projects') ? 'on' : '') + '">' + esc(n[1]) + (n[0] === 'inbox' && ib ? '<span class="cnt">' + ib + '</span>' : '') + '</a>'; }).join(''); }).join('') + '<div class="grp">Other channels</div><a href="mobile.html">Mobile app</a><a href="ussd.html">USSD simulator</a><a href="#/public">Public portal</a>' : '';
    document.body.innerHTML = (info.error ? '<div class="banner">' + esc(info.error) + '</div>' : '') +
      '<header class="topbar">' + (user ? '<button class="menu-btn" id="menuBtn" aria-label="Menu">&#9776;</button>' : '') + '<span class="brand"><img src="assets/img/coat-of-arms.jpg" alt="Coat of arms of Malawi" class="arms">CDF-LGMIS<small>Prototype for UAT, simulated data</small></span><span class="pill" title="Data mode">' + esc(modeTxt) + (info.queued ? ', ' + info.queued + ' queued' : '') + '</span><span class="sp"></span>' +
      (user ? '<span class="who"><b>' + esc(user.name) + '</b>' + esc(user.title) + ' &middot; ' + esc(scopeName(user)) + '</span><button id="switchUser">Switch user</button>' : '<a class="tb" href="#/">Sign in</a>') + '</header>' +
      (user ? '<div class="layout"><nav class="side" id="side" aria-label="Main">' + nav + '</nav><main class="main" id="main">' + html + '</main></div>' : '<main class="main" style="max-width:1150px;margin:auto">' + html + '</main>') + '<div id="toasts" aria-live="polite"></div>';
    var mb = $('#menuBtn'); if (mb) mb.onclick = function () { $('#side').classList.toggle('open'); };
    var su = $('#switchUser'); if (su) su.onclick = function () { setUser(null); go('#/'); };
    bind(document.body); window.scrollTo(0, 0);
    if (App.after) { var a = App.after; App.after = null; a(); }
  }
  function scopeName(u) { var s = u.scope; if (s === '*') return 'National'; if (s.length === 1) return E.st.regions[s].name; if (E.st.councils[s]) return E.st.councils[s].name; if (E.st.suppliers[s]) return E.st.suppliers[s].name; return s; }
  function bind(root) {
    $$('[data-act]', root).forEach(function (b) { b.onclick = function (e) { e.preventDefault(); UI.openAction(b.getAttribute('data-act'), b.getAttribute('data-id') || null, App.user || publicUser(), function () { route(); }, b.getAttribute('data-preset') ? JSON.parse(b.getAttribute('data-preset')) : null); }; });
    $$('tr[data-href]', root).forEach(function (r) { r.onclick = function (e) { if (e.target.closest('a,button')) return; go(r.getAttribute('data-href')); }; });
    $$('[data-filter]', root).forEach(function (el) { el.oninput = el.onchange = function () { var q = {}; $$('[data-filter]', root).forEach(function (x) { q[x.getAttribute('data-filter')] = x.value; }); App.q = q; var t = $('#results'); if (t && App.renderResults) { t.innerHTML = App.renderResults(q); bind(t); } }; });
  }
  function publicUser() { return { id: 'public', role: 'citizen', scope: '*', title: 'Member of the public', name: 'Public', channel: 'Web portal' }; }

  /* ------------------------------------------------------------ login */
  function login() {
    var h = '<div class="login"><div class="hero"><div class="portal-head"><img src="assets/img/coat-of-arms.jpg" alt="Coat of arms of Malawi"><h1>CDF and Local Governance MIS</h1></div><p>Working prototype for user acceptance testing. Every person, company, project and amount is simulated. Choose a role to sign in; each role sees its own approvals, and the workflow will block any step the Standard Operating Procedures do not allow.</p></div>' +
      '<div class="grid g3" style="margin-bottom:1rem"><a class="card" href="#/public" style="text-decoration:none;color:inherit"><h3>Local Government and CDF Public Portal</h3><small>No sign-in. Track any project, verify a record against the ledger, report a problem.</small></a><a class="card" href="mobile.html" style="text-decoration:none;color:inherit"><h3>Mobile app</h3><small>Field capture for engineers, PMCs, VDCs and citizens. Installable and works offline.</small></a><a class="card" href="ussd.html" style="text-decoration:none;color:inherit"><h3>USSD ' + esc((window.CDF_CONFIG || {}).ussdCode || '') + '</h3><small>Basic-phone access: track, report, submit needs, verify payments.</small></a></div>' +
      LEVELS.map(function (l) { return '<div class="lvl">' + esc(l[0]) + '</div><div class="roles">' + l[1].map(function (id) { var u = E.st.users[id]; return '<button class="role" data-user="' + id + '"><b>' + esc(u.title) + '</b><small>' + esc(u.name) + ' &middot; ' + esc(scopeName(u)) + '</small><br><small class="mut">' + esc(ROLE_HINT[u.role] || '') + '</small></button>'; }).join('') + '</div>'; }).join('') +
      '<p class="mut" style="margin-top:1.4rem;font-size:.85rem">Prototype sign-in has no passwords. Production uses the national ID (NRB) with two-factor authentication and role-based access, as set out in the design specification.</p></div>';
    shell(null, h, 'login');
    $$('[data-user]').forEach(function (b) { b.onclick = function () { setUser(b.getAttribute('data-user')); go(App.user.role === 'contractor' ? '#/procurement' : '#/dash'); }; });
  }

  /* ------------------------------------------------------------ data helpers */
  function pred(level, id) { return level === 'council' ? function (r) { return r.councilId === id; } : level === 'region' ? function (r) { var c = E.st.councils[r.councilId]; return c && c.regionId === id; } : function () { return true; }; }
  function defaultLevel(u) { var s = u.scope; if (s === '*' || E.st.suppliers[s]) return ['national', '']; if (s.length === 1) return ['region', s]; return ['council', s]; }
  function sum(a, f) { return a.reduce(function (s, x) { return s + (f ? f(x) : x); }, 0); }
  function stats(p) {
    var st = E.st, today = E.today();
    var cons = U.vals(st.constituencies).filter(p), P = U.vals(st.projects).filter(p);
    var approved = P.filter(function (x) { return ['Approved', 'In procurement', 'Contracted', 'In progress', 'Completed'].indexOf(x.status) >= 0; });
    var G = U.vals(st.grievances).filter(p), Fl = E.flags().filter(function (f) { return f.open && p({ councilId: f.councilId }); });
    var by = {}; P.forEach(function (x) { by[x.status] = (by[x.status] || 0) + 1; });
    var appr = approved.filter(function (x) { return x.approvedOn && x.proposedOn; }).map(function (x) { return U.days(x.proposedOn, x.approvedOn); });
    var cs = U.vals(st.councils).filter(function (c) { return p({ councilId: c.id }); });
    return { cons: cons.length, allocation: cons.length * 5e9, projCeiling: cons.length * 3e9, projects: P, approved: approved, committed: sum(approved, function (x) { return x.costEstimate; }),
      contracted: sum(U.vals(st.contracts).filter(p), function (k) { return k.value; }), released: sum(U.vals(st.releases).filter(p).filter(function (r) { return r.status === 'Released'; }), function (r) { return r.amount; }),
      paid: sum(U.vals(st.payments).filter(p).filter(function (x) { return x.status === 'Paid'; }), function (x) { return x.amount; }), byStatus: by, flags: Fl,
      gOpen: G.filter(function (g) { return g.status !== 'Closed'; }).length, gLate: G.filter(function (g) { return g.status !== 'Closed' && g.due < today; }).length, grievances: G,
      apprDays: appr.length ? Math.round(sum(appr) / appr.length) : 0, completed: by.Completed || 0,
      pages: sum(cs, function (c) { return (c.digitisation || {}).estimatedPages || 0; }), pagesDone: sum(cs, function (c) { return (c.digitisation || {}).pagesDone || 0; }),
      osr: sum(cs, function (c) { var r = st.revenue[c.id]; return r ? sum(Object.keys(r.sources), function (k) { return sum(r.sources[k]); }) : 0; }), osrTarget: sum(cs, function (c) { return (st.revenue[c.id] || {}).annualTarget || 0; }), councils: cs };
  }
  function kpi(v, l, s, cls) { return '<div class="kpi ' + (cls || '') + '"><div class="v">' + v + '</div><div class="l">' + esc(l) + '</div>' + (s ? '<div class="s mut">' + s + '</div>' : '') + '</div>'; }
  function table(head, rows, opt) { opt = opt || {}; return '<div class="tw"' + (opt.h ? ' style="max-height:' + opt.h + '"' : '') + '><table><thead><tr>' + head.map(function (x) { return '<th' + (/^#|MWK|%|Amount|Value|Paid|Cost|Bid|Budget|Spent|Target|Age|Count|Pages/.test(x) ? ' class="n"' : '') + '>' + esc(x.replace(/^#/, '')) + '</th>'; }).join('') + '</tr></thead><tbody>' + (rows.length ? rows.join('') : '<tr><td colspan="' + head.length + '" class="mut">Nothing to show</td></tr>') + '</tbody></table></div>'; }
  function td(v, n) { return '<td' + (n ? ' class="n"' : '') + '>' + v + '</td>'; }
  function statusParts(by) { var cls = { Proposed: 's1', 'Under appraisal': 's1', Appraised: 's2', Returned: 's7', Approved: 's2', 'In procurement': 's3', Contracted: 's4', 'In progress': 's4', Completed: 's5' }; return STAGES.slice(1).concat(['Returned']).filter(function (s) { return by[s]; }).map(function (s) { return { l: s, v: by[s], cls: cls[s] || 's1' }; }); }
  function levelPicker(level, id, base) {
    var regs = U.vals(E.st.regions), cs = U.vals(E.st.councils).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    return '<div class="toolbar"><a class="btn small ' + (level === 'national' ? 'primary' : '') + '" href="#/' + base + '">National</a>' + regs.map(function (r) { return '<a class="btn small ' + (level === 'region' && id === r.id ? 'primary' : '') + '" href="#/' + base + '/region/' + r.id + '">' + esc(r.name.replace(' Region', '')) + '</a>'; }).join('') +
      '<select onchange="location.hash=\'#/' + base + '/council/\'+this.value" aria-label="Council"><option value="">Choose a council...</option>' + cs.map(function (c) { return '<option value="' + c.id + '"' + (level === 'council' && id === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></div>';
  }
  function title(level, id) { return level === 'council' ? E.st.councils[id].name : level === 'region' ? E.st.regions[id].name : 'National'; }

  var pages = {};
  /* ------------------------------------------------------------ dashboard */
  pages.dash = function (p) {
    var level = p[1] || defaultLevel(App.user)[0], id = p[2] || defaultLevel(App.user)[1];
    if (level !== 'national' && !(level === 'council' ? E.st.councils[id] : E.st.regions[id])) { level = 'national'; id = ''; }
    var f = pred(level, id), s = stats(f), today = E.today();
    var h = '<h1>' + esc(title(level, id)) + ' dashboard <small class="mut" style="font-size:.8rem">FY ' + esc((window.CDF_CONFIG || {}).fiscalYear) + ', as at ' + UI.date(today) + '</small></h1>' + levelPicker(level, id, 'dash');
    h += '<div class="kpis">' + kpi(UI.mk(s.allocation), 'CDF allocation (' + s.cons + ' constituencies)', 'MWK 5 bn each, all components') + kpi(UI.mk(s.committed), 'Committed to approved projects', UI.pct(s.committed, s.projCeiling) + ' of the projects component') +
      kpi(UI.mk(s.released), 'Released by NLGFC', 'against signed contracts and certificates') + kpi(UI.mk(s.paid), 'Paid to contractors', UI.pct(s.paid, s.contracted) + ' of contract value') +
      kpi(s.projects.length, 'Projects', s.completed + ' completed, ' + (s.byStatus['In progress'] || 0) + ' in progress') + kpi(s.apprDays + ' days', 'Average need-to-approval time', 'target 30 days', s.apprDays > 30 ? 'warn' : 'ok') +
      kpi(s.flags.length, 'Open AI red flags', sum(s.flags, function (x) { return x.sev === 'high' ? 1 : 0; }) + ' high severity', s.flags.length ? 'bad' : 'ok') + kpi(s.gOpen, 'Open grievances', s.gLate + ' past their reply date', s.gLate ? 'warn' : 'ok') + '</div>';
    var pend = [['Needs awaiting ranking', 'needs', function (x) { return x.status === 'Submitted'; }], ['Proposals awaiting appraisal', 'projects', function (x) { return x.status === 'Proposed' || x.status === 'Under appraisal'; }], ['Awaiting approval (Gate A)', 'projects', function (x) { return x.status === 'Appraised'; }], ['Tenders open or under evaluation', 'cases', function (x) { return ['Advertised', 'Bids opened', 'Evaluated'].indexOf(x.status) >= 0; }], ['Contracts awaiting signature', 'contracts', function (x) { return x.status === 'Draft'; }], ['Certificates awaiting signatures', 'certificates', function (x) { return x.status === 'Engineer signed' || x.status === 'PMC signed'; }], ['Releases awaiting NLGFC', 'releases', function (x) { return x.status === 'Requested'; }], ['Vouchers in process', 'payments', function (x) { return ['Draft', 'Pre-audited', 'Sent to IFMIS'].indexOf(x.status) >= 0; }]]
      .map(function (q) { return { l: q[0], v: U.vals(E.st[q[1]]).filter(f).filter(q[2]).length, cls: 'blu' }; });
    var byRule = {}; s.flags.forEach(function (x) { byRule[x.rule] = (byRule[x.rule] || 0) + 1; });
    var rows = level === 'council' ? U.vals(E.st.constituencies).filter(f).map(function (c) { var P = U.vals(E.st.projects).filter(function (x) { return x.constituencyId === c.id; }); var paid = sum(U.vals(E.st.payments).filter(function (x) { return x.status === 'Paid' && E.st.projects[x.projectId] && E.st.projects[x.projectId].constituencyId === c.id; }), function (x) { return x.amount; }); return { l: c.name, v: paid, ceil: 3e9, n: P.length, id: c.id }; })
      : s.councils.map(function (c) { var cf = pred('council', c.id), cs2 = U.vals(E.st.constituencies).filter(cf).length; return { l: c.name.replace(' Council', ''), v: sum(U.vals(E.st.payments).filter(cf).filter(function (x) { return x.status === 'Paid'; }), function (x) { return x.amount; }), ceil: cs2 * 3e9, n: U.vals(E.st.projects).filter(cf).length, id: c.id, fl: E.flags().filter(function (x) { return x.open && x.councilId === c.id; }).length }; });
    rows.sort(function (a, b) { return b.v / b.ceil - a.v / a.ceil; });
    var pts = level === 'council' ? s.projects.map(function (x) { var r = E.riskOf(x.id); return { lat: x.lat, lng: x.lng, t: x.id + ' ' + x.title + ' (' + x.status + ')', href: '#/project/' + x.id, cls: r >= 40 ? 'bad' : r ? 'warn' : x.status === 'Completed' ? '' : 'info', r: 4 }; })
      : U.vals(E.st.councils).map(function (c) { var n = E.flags().filter(function (x) { return x.open && x.councilId === c.id; }).length, inn = f({ councilId: c.id }); return { lat: c.lat, lng: c.lng, t: c.name + ': ' + n + ' open flags', href: '#/dash/council/' + c.id, cls: !inn ? 'info' : n > 2 ? 'bad' : n ? 'warn' : '', r: inn ? 6 : 3 }; });
    var mapOpt = level === 'council' ? (function () { var c = E.st.councils[id], la = s.projects.map(function (x) { return x.lat; }).concat([c.lat]), ln = s.projects.map(function (x) { return x.lng; }).concat([c.lng]); var pad = 0.08; return { bounds: [Math.min.apply(null, ln) - pad, Math.max.apply(null, ln) + pad, Math.min.apply(null, la) - pad, Math.max.apply(null, la) + pad], w: 300, label: 'Projects in ' + c.name }; })() : { label: 'Councils of Malawi coloured by open AI flags' };
    h += '<div class="grid g2">' +
      '<div class="card"><h3>Project pipeline</h3>' + UI.stack(statusParts(s.byStatus)) + '<h4 style="margin-top:1rem">Waiting at each SoP step</h4>' + UI.bars(pend) + '</div>' +
      '<div class="card"><h3>' + (level === 'council' ? 'Project locations' : 'Councils') + ' <small class="mut">red = open high-risk flags</small></h3>' + UI.map(pts, mapOpt) + '<p class="mut" style="font-size:.78rem;text-align:center">Schematic map. Production uses the national GIS base map.</p></div>' +
      '<div class="card"><h3>' + (level === 'council' ? 'Paid per constituency' : 'Absorption by council') + ' <small class="mut">paid against the projects component; red bar = more than 2 open flags</small></h3>' + UI.bars(rows.slice(0, 18).map(function (r) { return { l: r.l, v: Math.round(r.v / r.ceil * 1000) / 10, href: level === 'council' ? '#/projects/' + r.id : '#/dash/council/' + r.id, cls: r.fl > 2 ? 'bad' : '' }; }), { fmt: function (v) { return v + '%'; } }) + (rows.length > 18 ? '<p class="mut" style="font-size:.8rem">Showing 18 of ' + rows.length + '</p>' : '') + '</div>' +
      '<div class="card"><h3>AI red flags by rule <a class="btn small" href="#/flags">Triage</a></h3>' + (s.flags.length ? UI.bars(Object.keys(byRule).sort().map(function (k) { return { l: k + ' ' + E.RULES[k], v: byRule[k], cls: 'bad' }; })) : '<p class="mut">No open flags in this area.</p>') + '</div>' +
      '<div class="card"><h3>Council own-source revenue <a class="btn small" href="#/psip' + (level === 'council' ? '/' + id : '') + '">PSIP and revenue</a></h3><div class="kpis" style="margin:0">' + kpi(UI.mk(s.osr), 'Collected April to November') + kpi(UI.pct(s.osr, s.osrTarget * 8 / 12), 'Of the pro-rata annual target', '', s.osr < s.osrTarget * 8 / 12 * 0.8 ? 'warn' : 'ok') + '</div></div>' +
      '<div class="card"><h3>Records digitisation (EDMS)</h3>' + UI.stack([{ l: 'Pages digitised', v: s.pagesDone, cls: 's5', t: UI.short(s.pagesDone) }, { l: 'Backlog', v: s.pages - s.pagesDone, cls: 's1', t: UI.short(s.pages - s.pagesDone) }]) + '<p class="mut" style="font-size:.82rem">' + UI.pct(s.pagesDone, s.pages) + ' of an estimated ' + UI.short(s.pages) + ' pages of council and ministry records. <a href="#/edms">Open EDMS</a></p></div>' +
      '</div>';
    if (level !== 'council') h += '<div class="card" style="margin-top:.9rem"><h3>Councils</h3>' + table(['Council', 'Type', '#Projects', 'Paid MWK', '%Absorption', '#Open flags', '#Open grievances'], s.councils.map(function (c) { var r = rows.filter(function (x) { return x.id === c.id; })[0]; return '<tr class="click" data-href="#/dash/council/' + c.id + '">' + td(esc(c.name) + (c.pilot ? ' ' + UI.badge('Pilot', 'info') : '')) + td(c.type) + td(r.n, 1) + td(UI.short(r.v), 1) + td(Math.round(r.v / r.ceil * 100) + '%', 1) + td(r.fl ? UI.badge(r.fl, r.fl > 2 ? 'bad' : 'warn') : '0', 1) + td(U.vals(E.st.grievances).filter(function (g) { return g.councilId === c.id && g.status !== 'Closed'; }).length, 1) + '</tr>'; }), { h: '28rem' }) + '</div>';
    else h += '<div class="card" style="margin-top:.9rem"><h3>Projects in ' + esc(E.st.councils[id].name) + ' <a class="btn small" href="#/projects/' + id + '">All projects</a></h3>' + projTable(s.projects.slice().sort(function (a, b) { return E.riskOf(b.id) - E.riskOf(a.id); }).slice(0, 12)) + '</div>';
    return h;
  };

  /* ------------------------------------------------------------ inbox */
  pages.inbox = function () {
    var items = E.inbox(App.user), late = items.filter(function (i) { return i.late; }).length;
    var desc = function (i) { var o = E.getObj(i.on, i.id) || {}; var pr = o.projectId ? E.st.projects[o.projectId] : (i.on === 'project' ? o : null); return esc(i.on === 'need' ? o.description : i.on === 'grievance' ? o.text : i.on === 'document' ? o.title : pr ? pr.title : '') + (o.amount ? ' <b>' + UI.mwk(o.amount) + '</b>' : ''); };
    return '<h1>My approvals</h1><p class="mut">Everything waiting for you as ' + esc(App.user.title) + '. Items older than ' + ((window.CDF_CONFIG.rules || {}).approvalSlaDays || 5) + ' days break the service standard and are escalated to your supervisor on the dashboard.</p>' +
      (late ? '<div class="alert warn">' + late + ' item(s) are past the service standard.</div>' : '') +
      table(['Action', 'Record', 'About', '#Age (days)', ''], items.map(function (i) { var o = E.getObj(i.on, i.id) || {}; return '<tr>' + td(esc(i.label) + (i.gate ? ' ' + UI.badge('Gate ' + i.gate, 'warn') : '')) + td(UI.refLink(i.id) + (o.projectId ? '<br><small>' + UI.refLink(o.projectId) + '</small>' : '')) + td(desc(i)) + td(i.late ? UI.badge(i.age, 'bad') : i.age, 1) + td('<button class="btn small primary" data-act="' + i.key + '" data-id="' + esc(i.id) + '">Act</button>') + '</tr>'; })) +
      (['citizen', 'pos', 'vdc', 'cdfc', 'admin'].indexOf(App.user.role) >= 0 ? '<div class="toolbar" style="margin-top:1rem"><button class="btn" data-act="need.submit">Submit a community need</button><button class="btn" data-act="grievance.create">Log a grievance</button></div>' : '');
  };

  /* ------------------------------------------------------------ projects */
  function projTable(P) {
    return table(['Project', 'Title', 'Constituency', 'Status', 'Cost MWK', 'Paid MWK', 'Risk'], P.map(function (x) { var k = E.contractOf(x.id), r = E.riskOf(x.id); return '<tr class="click" data-href="#/project/' + x.id + '">' + td('<a href="#/project/' + x.id + '">' + x.id + '</a>') + td(esc(x.title)) + td(esc(E.st.constituencies[x.constituencyId].name)) + td(UI.badge(x.status)) + td(UI.short(x.costEstimate), 1) + td(k ? UI.short(E.paidOn(k.id)) : '-', 1) + td(r ? UI.badge(r >= 40 ? 'High ' + r : 'Watch ' + r, r >= 40 ? 'bad' : 'warn') : UI.badge('Low', 'ok')) + '</tr>'; }));
  }
  pages.capture = function () {
    var u = App.user, Cap = CDF.Capture, forms = CDF.Forms.forUser(u);
    App.after = function () { Cap.bind($('#main'), u, function () { route(); }); };
    return '<h1>Data capture</h1><p class="mut">Four ways to get data in, all checked by the same SoP gates and AI rules and anchored on the same ledger: fill a <b>web form</b>, <b>scan a filled paper form</b> (photo, OCR, then you check and confirm), <b>import a CSV</b> file, or use the mobile app and USSD. Paper forms carry a form code and numbered fields so the scanner can read them; print blank copies for communities and Points of Service.</p>' +
      '<div class="card"><h3>Forms you can capture <small class="mut">' + forms.length + ' of ' + CDF.Forms.templates.length + ' for the ' + esc(u.title) + ' role</small></h3>' +
      (forms.length ? '<div class="tw"><table><thead><tr><th>Form</th><th>Creates</th><th>Who uses it</th><th></th></tr></thead><tbody>' + forms.map(function (t) { return '<tr><td><b>' + esc(t.code) + '</b><br>' + esc(t.title) + '</td><td>' + esc(E.actions[t.action].label) + '</td><td>' + esc(t.who) + '</td><td><div class="toolbar"><button class="btn small primary" data-capform="' + t.code + '">Fill in</button><button class="btn small" data-capscan="' + t.code + '">Scan paper</button><button class="btn small" data-capprint="' + t.code + '">Print blank</button><button class="btn small" data-capcsv="' + t.code + '">Import CSV</button></div></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="mut">This role reviews and approves records; it does not capture new ones. Switch to a community, council or Point of Service role to capture data.</p>') + '</div>' +
      '<div class="grid g2" style="margin-top:1rem"><div class="card"><h3>Scans waiting to be read</h3><p class="mut">Scans taken without a working OCR engine are kept on this device until they are read.</p>' + Cap.queueHTML(u) + '</div>' +
      '<div class="card"><h3>OCR engine</h3><p>' + esc(Cap.ocrStatus()) + '</p><p class="mut">Printed text and neat capital letters read well. Handwriting varies, so every scan opens a review form with each field marked read, check or missing; nothing is saved until a person confirms it. The scanned page is filed in the EDMS with its SHA-256 fingerprint and the text read, as evidence.</p>' + (CDF.OCR.worker ? '' : '<button class="btn small" data-capprep>Prepare scanning for offline use</button>') + '</div></div>';
  };
  pages.projects = function (p) {
    var q = App.q && App.q._page === 'projects' ? App.q : { _page: 'projects', council: p[1] || (App.user.scope.length === 3 ? App.user.scope : ''), status: '', sector: '', text: '' };
    App.q = q;
    App.renderResults = function (q2) {
      q2._page = 'projects'; App.q = q2; var t = (q2.text || '').toLowerCase();
      var P = U.vals(E.st.projects).filter(function (x) { return (!q2.council || x.councilId === q2.council) && (!q2.status || x.status === q2.status) && (!q2.sector || x.sector === q2.sector) && (!t || (x.id + ' ' + x.title).toLowerCase().indexOf(t) >= 0) && (App.user.role !== 'contractor' || E.inScope(App.user, x)); });
      P.sort(function (a, b) { return a.id < b.id ? 1 : -1; });
      return '<p class="mut">' + P.length + ' projects' + (P.length > 300 ? ', showing the first 300' : '') + '</p>' + projTable(P.slice(0, 300));
    };
    var sectors = []; U.vals(E.st.designs).forEach(function (d) { if (sectors.indexOf(d.sector) < 0) sectors.push(d.sector); });
    return '<h1>Projects</h1><div class="toolbar"><input data-filter="text" placeholder="Search number or title" value="' + esc(q.text) + '" aria-label="Search">' +
      '<select data-filter="council" aria-label="Council"><option value="">All councils</option>' + U.vals(E.st.councils).sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (c) { return '<option value="' + c.id + '"' + (q.council === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>' +
      '<select data-filter="status" aria-label="Status"><option value="">All statuses</option>' + STAGES.slice(1).concat(['Returned']).map(function (s) { return '<option' + (q.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<select data-filter="sector" aria-label="Sector"><option value="">All sectors</option>' + sectors.map(function (s) { return '<option' + (q.sector === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select><span class="sp"></span>' +
      (E.can('need.submit', null, App.user) === true ? '<button class="btn primary" data-act="need.submit">New community need</button>' : '') + '<button class="btn" id="csvP">Export CSV</button></div><div id="results">' + App.renderResults(q) + '</div>' + afterBind(function () {
        $('#csvP').onclick = function () { var P = U.vals(E.st.projects); UI.download('cdf-projects.csv', UI.csv([['id', 'title', 'council', 'constituency', 'sector', 'status', 'cost', 'paid', 'risk']].concat(P.map(function (x) { var k = E.contractOf(x.id); return [x.id, x.title, x.councilId, x.constituencyId, x.sector, x.status, x.costEstimate, k ? E.paidOn(k.id) : 0, E.riskOf(x.id)]; }))), 'text/csv'); };
      });
  };
  function afterBind(fn) { App.after = fn; return ''; }

  pages.project = function (p) {
    var pr = E.st.projects[p[1]]; if (!pr) return '<div class="alert bad">Project ' + esc(p[1]) + ' not found.</div>';
    var u = App.user, cs = E.caseOf(pr.id), k = E.contractOf(pr.id), ap = E.appraisalOf(pr.id), need = E.st.needs[pr.needId], c = E.st.constituencies[pr.constituencyId];
    var cur = STAGES.indexOf(pr.status); if (pr.status === 'Returned') cur = 2;
    var tl = '<div class="timeline">' + STAGES.map(function (s, i) { return '<span class="' + (i < cur ? 'done' : i === cur ? 'cur' : '') + (GATE_AT[s] ? ' gate' : '') + '">' + (GATE_AT[s] ? 'Gate ' + GATE_AT[s] + ': ' : '') + esc(s) + '</span>'; }).join('') + '</div>';
    var objs = [['project', pr]]; if (cs) objs.push(['case', cs]); if (k) objs.push(['contract', k]);
    E.relOf(pr.id).forEach(function (r) { objs.push(['release', r]); }); if (k) { E.certsOf(k.id).forEach(function (x) { objs.push(['certificate', x]); }); E.paysOf(k.id).forEach(function (x) { objs.push(['payment', x]); }); }
    var acts = []; objs.forEach(function (o) { E.available(o[0], o[1], u).forEach(function (a) { var role = E.actions[a.key].roles; if (role.indexOf(u.role) < 0 && role.indexOf('*') < 0) return; if (a.key === 'ws.post') return; acts.push({ a: a, id: o[1].id }); }); });
    var ok = acts.filter(function (x) { return x.a.ok === true; }), off = acts.filter(function (x) { return x.a.ok !== true && !/Already|Not pending|Bidding closed|Closed|Not awaiting|Not sent|Not evaluated|Bids not opened|Appraisal not open|Not awaiting appraisal|Only appraised|Already final|Voucher already|Already ranked|Contract not active|Project not in progress|Needs pre-audit|Not evaluated/.test(x.a.ok); });
    var flags = E.flags().filter(function (f) { return f.open && f.refs.some(function (r) { return r === pr.id || (k && r === k.id) || (cs && r === cs.id) || (E.st.payments[r] || E.st.certificates[r] || E.st.inspections[r] || {}).projectId === pr.id; }); });
    var paid = k ? E.paidOn(k.id) : 0, li = k ? E.lastInsp(k.id) : null, ws = U.vals(E.st.workspaces).filter(function (w) { return w.ref === pr.id; })[0];
    var h = '<div class="toolbar"><a class="btn small" href="#/projects">&larr; Projects</a><span class="sp"></span><a class="btn small" href="#/verify/Project/' + pr.id + '">Public verification page</a>' + (ws ? '<a class="btn small" href="#/ws/' + ws.id + '">Project workspace</a>' : '') + '</div>' +
      '<h1>' + esc(pr.title) + ' ' + UI.badge(pr.status) + '</h1><p class="mut">' + pr.id + ' &middot; ' + esc(c.name) + ', ' + esc(E.st.councils[pr.councilId].name) + ' &middot; ' + esc(pr.sector) + '</p>' + tl;
    if (flags.length) h += '<div class="alert bad"><b>' + flags.length + ' open AI red flag(s):</b> ' + flags.map(function (f) { return esc(f.rule + ' ' + f.title + ' (' + f.why + ')'); }).join('; ') + '</div>';
    h += '<div class="card" style="margin-bottom:.9rem"><h3>What you can do</h3>' + (ok.length ? '<div class="actions">' + ok.map(function (x) { return '<button class="btn primary" data-act="' + x.a.key + '" data-id="' + esc(x.id) + '">' + esc(x.a.label) + (x.id !== pr.id ? ' <small>(' + esc(x.id) + ')</small>' : '') + '</button>'; }).join('') + '</div>' : '<p class="mut">Nothing is waiting for your role on this project.</p>') +
      (off.length ? '<details style="margin-top:.6rem"><summary class="act-off">Blocked steps for your role and why (' + off.length + ')</summary><ul class="act-off">' + off.map(function (x) { return '<li>' + esc(x.a.label) + ' (' + esc(x.id) + '): <b>' + esc(x.a.ok) + '</b></li>'; }).join('') + '</ul></details>' : '') +
      (u.role === 'admin' && k ? '<p style="margin-top:.6rem"><button class="btn danger small" data-act="admin.tamper" data-id="' + k.id + '">Tamper demo: change contract value outside the workflow</button></p>' : '') + '</div>';
    if (CDF.National && E.st.hazards) { var hz = CDF.National.hazardHits(pr); if (hz.length) h += '<div class="alert ' + (pr.resilience ? 'ok' : 'warn') + '">Site is in a DoDMA ' + hz.map(function (z) { return z.level.toLowerCase() + '-risk ' + z.hazard.toLowerCase() + ' zone (' + z.id + ')'; }).join(' and ') + '. ' + (pr.resilience ? 'Resilience measures: ' + esc(pr.resilience) : 'No resilience measures recorded yet.') + (pr.damage ? ' Damage reported to DoDMA: ' + esc(pr.damage.level) + ' (' + esc(pr.damage.eventId) + ').' : '') + '</div>'; }
    h += '<div class="grid g2"><div class="card"><h3>Summary</h3><dl class="kv"><dt>Community need</dt><dd>' + (need ? esc(need.description) + ' (' + need.id + ', via ' + esc(need.channel) + ', ' + need.beneficiaries + ' beneficiaries)' : '-') + '</dd><dt>Standard design</dt><dd>' + esc((E.st.designs[pr.designId] || {}).name) + ' x ' + pr.qty + '</dd><dt>Cost estimate</dt><dd>' + UI.mwk(pr.costEstimate) + '</dd><dt>Appraisal</dt><dd>' + (ap ? esc(ap.status) + (ap.ess ? ', E&amp;S category ' + ap.ess : '') + (ap.boqTotal ? ', BoQ ' + UI.mwk(ap.boqTotal) : '') : '-') + '</dd><dt>Contract</dt><dd>' + (k ? k.id + ' with ' + esc(E.st.suppliers[k.supplierId].name) + ', ' + UI.mwk(k.value) + ' (' + esc(k.status) + ')' : '-') + '</dd><dt>Progress</dt><dd>' + (li ? li.progress + '% inspected on ' + UI.date(li.date) : '-') + '</dd><dt>Paid</dt><dd>' + UI.mwk(paid) + (k ? ' (' + UI.pct(paid, k.value) + ' of contract)' : '') + '</dd><dt>Location</dt><dd>' + pr.lat.toFixed(5) + ', ' + pr.lng.toFixed(5) + '</dd></dl></div>' +
      '<div class="card"><h3>Status history</h3>' + table(['Date', 'Status'], (pr.history || []).map(function (x) { return '<tr>' + td(UI.date(x.d)) + td(UI.badge(x.s)) + '</tr>'; }), { h: '16rem' }) + '</div></div>';
    if (cs) { var bids = E.bidsOf(cs.id).sort(function (a, b) { return a.amount - b.amount; }), opened = cs.status !== 'Advertised';
      h += '<div class="card" style="margin-top:.9rem"><h3>Procurement ' + cs.id + ' ' + UI.badge(cs.status) + '</h3><p class="mut">' + esc(cs.method) + ', estimate ' + UI.mwk(cs.estimate) + ', closing ' + UI.date(cs.closing) + (cs.noObjection ? ', PPDA no-objection ' + esc(cs.noObjection) : '') + '</p>' +
        table(['Bidder', 'Bid MWK', 'Sealed-bid fingerprint'], bids.map(function (b) { var s = E.st.suppliers[b.supplierId]; return '<tr>' + td(esc(s.name) + (cs.winnerId === s.id ? ' ' + UI.badge('Winner', 'ok') : '')) + td(opened ? UI.short(b.amount) : '<i>sealed</i>', 1) + td('<span class="mono">' + b.sealedHash.slice(0, 20) + '...</span>') + '</tr>'; })) + '</div>'; }
    if (k) {
      h += '<div class="grid g2" style="margin-top:.9rem"><div class="card"><h3>Site inspections</h3>' + table(['Date', '%Progress', 'Distance', 'Photo fingerprint', 'By'], E.inspOf(k.id).map(function (x) { return '<tr>' + td(UI.date(x.date)) + td(x.progress + '%', 1) + td(x.distance > 200 ? UI.badge(x.distance + ' m', 'bad') : x.distance + ' m') + td('<span class="mono">' + x.photoHash.slice(0, 12) + '</span>') + td(esc(x.role)) + '</tr>'; })) + '</div>' +
        '<div class="card"><h3>Works certificates</h3>' + table(['Certificate', '%Cumulative', 'Amount MWK', 'Status', 'Signed by'], E.certsOf(k.id).map(function (x) { return '<tr>' + td(x.id) + td(x.cumulativePct + '%', 1) + td(UI.short(x.amount), 1) + td(UI.badge(x.status)) + td(esc(x.signatures.join(', '))) + '</tr>'; })) + '</div></div>' +
        '<div class="grid g2" style="margin-top:.9rem"><div class="card"><h3>NLGFC releases</h3>' + table(['Release', 'Kind', 'Amount MWK', 'Status', 'Evidence'], E.relOf(pr.id).map(function (x) { return '<tr>' + td(x.id) + td(x.kind) + td(UI.short(x.amount), 1) + td(UI.badge(x.status)) + td(esc((x.evidence || []).join(', '))) + '</tr>'; })) + '</div>' +
        '<div class="card"><h3>Payments</h3>' + table(['Voucher', 'Kind', 'Amount MWK', 'Status', 'Bank ref'], E.paysOf(k.id).map(function (x) { return '<tr>' + td(x.id) + td(x.kind) + td(UI.short(x.amount), 1) + td(UI.badge(x.status)) + td('<span class="mono">' + esc(x.bankRef || '') + '</span>') + '</tr>'; })) + '</div></div>';
    }
    var docs = U.vals(E.st.documents).filter(function (d) { return d.projectId === pr.id; }), gr = U.vals(E.st.grievances).filter(function (g) { return g.projectId === pr.id; });
    h += '<div class="grid g2" style="margin-top:.9rem"><div class="card"><h3>Documents <button class="btn small" data-act="doc.upload" data-preset=\'' + esc(JSON.stringify({ projectId: pr.id })) + '\'>Capture</button></h3>' + table(['Document', 'Class', 'Status'], docs.map(function (d) { return '<tr>' + td(esc(d.title)) + td(esc(d.recordClass)) + td(UI.badge(d.status)) + '</tr>'; })) + '</div>' +
      '<div class="card"><h3>Grievances <button class="btn small" data-act="grievance.create" data-preset=\'' + esc(JSON.stringify({ projectId: pr.id, constituencyId: pr.constituencyId })) + '\'>Log</button></h3>' + table(['Case', 'Category', 'Status'], gr.map(function (g) { return '<tr>' + td('<a href="#/grievances/' + g.id + '">' + g.id + '</a>') + td(esc(g.category)) + td(UI.badge(g.status)) + '</tr>'; })) + '</div></div>';
    var hist = E.st.ledger.filter(function (b) { return b.rid === pr.id || (k && b.rid === k.id) || (cs && b.rid === cs.id) || (E.st[E.COLL[b.rt]] && E.st[E.COLL[b.rt]][b.rid] && E.st[E.COLL[b.rt]][b.rid].projectId === pr.id) || (need && b.rid === need.id); });
    h += '<div class="card" style="margin-top:.9rem"><h3>Ledger trail (' + hist.length + ' anchored events) <span><button class="btn small" id="verAll">Verify all records</button></span></h3><div id="verOut"></div>' + table(['#Block', 'Time', 'Event', 'Record', 'Actor', 'Block hash'], hist.map(function (b) { return '<tr>' + td(b.i, 1) + td(esc(b.ts.replace('T', ' '))) + td(esc(b.type)) + td(esc(b.rt + ' ' + b.rid)) + td(esc(b.actor)) + td('<span class="mono">' + b.h.slice(0, 16) + '...</span>') + '</tr>'; }), { h: '20rem' }) + '</div>';
    return h + afterBind(function () {
      $('#verAll').onclick = function () { var seen = {}, out = []; hist.forEach(function (b) { var key = b.rt + '/' + b.rid; if (seen[key]) return; seen[key] = 1; var v = E.verifyRecord(b.rt, b.rid); out.push('<li>' + UI.badge(v.ok ? 'Match' : 'MISMATCH', v.ok ? 'ok' : 'bad') + ' ' + esc(b.rt + ' ' + b.rid) + (v.ok ? '' : ': ' + esc(v.reason)) + '</li>'); }); $('#verOut').innerHTML = '<ul style="list-style:none;padding:0">' + out.join('') + '</ul>'; };
    });
  };

  /* ------------------------------------------------------------ map */
  pages.map = function () {
    var P = U.vals(E.st.projects).filter(function (x) { return App.user.role !== 'contractor' || E.inScope(App.user, x); });
    return '<h1>National project map</h1><p class="mut">Every CDF project (dots) and PSIP project (blue). Red and amber show open AI flags. Select a dot to open the project.</p><div class="grid g2"><div class="card">' +
      UI.map(P.map(function (x) { var r = E.riskOf(x.id); return { lat: x.lat, lng: x.lng, t: x.id + ' ' + x.title + ' (' + x.status + ')', href: '#/project/' + x.id, cls: r >= 40 ? 'bad' : r ? 'warn' : '', r: 2.6 }; }).concat(U.vals(E.st.psip).map(function (s) { return { lat: s.lat, lng: s.lng, t: s.id + ' ' + s.title + ' (PSIP)', href: '#/psip/' + s.councilId, cls: 'info', r: 2.6 }; })), { w: 340, label: 'Map of CDF and PSIP projects' }) +
      '</div><div class="card"><h3>Legend and notes</h3><ul><li><b>Green</b>: CDF project with no open flag</li><li><b>Amber / red</b>: watch or high-risk AI flag</li><li><b>Blue</b>: PSIP (national budget) project, used for duplicate checks</li></ul><p class="mut">Coordinates are simulated around each constituency. The production system uses the national geospatial base map and the GPS of every inspection photo.</p></div></div>';
  };

  /* ------------------------------------------------------------ procurement */
  pages.procurement = function () {
    var u = App.user, C = U.vals(E.st.cases).filter(function (c) { return E.inScope(u, c) || ['molg', 'nao', 'acb', 'admin'].indexOf(u.role) >= 0; }).sort(function (a, b) { return a.opened < b.opened ? 1 : -1; });
    var h = '<h1>Procurement</h1><p class="mut">Methods follow the PPDA thresholds set in configuration. Bids stay sealed until opening; the opening register and the award are anchored on the ledger. Evaluators must declare conflicts of interest, which the AI checks against company directors.</p>';
    if (u.role === 'contractor') { var mine = U.vals(E.st.contracts).filter(function (k) { return k.supplierId === u.scope; }); h += '<div class="card" style="margin-bottom:.9rem"><h3>My contracts (' + esc(E.st.suppliers[u.scope].name) + ')</h3>' + table(['Contract', 'Project', 'Value MWK', 'Paid MWK', 'Status'], mine.map(function (k) { return '<tr>' + td(k.id) + td(UI.link('project', k.projectId)) + td(UI.short(k.value), 1) + td(UI.short(E.paidOn(k.id)), 1) + td(UI.badge(k.status)) + '</tr>'; })) + '</div>'; }
    h += '<div class="card"><h3>Procurement cases (' + C.length + ')</h3>' + table(['Case', 'Project', 'Method', 'Estimate MWK', '#Bids', 'Status', 'Winner', ''], C.slice(0, 250).map(function (c) { var acts = E.available('case', c, u).filter(function (a) { return a.ok === true; }); return '<tr>' + td(c.id) + td(UI.link('project', c.projectId)) + td(esc(c.method)) + td(UI.short(c.estimate), 1) + td(E.bidsOf(c.id).length, 1) + td(UI.badge(c.status)) + td(c.winnerId ? esc(E.st.suppliers[c.winnerId].name) : '') + td(acts.map(function (a) { return '<button class="btn small primary" data-act="' + a.key + '" data-id="' + c.id + '">' + esc(a.label) + '</button>'; }).join(' ')) + '</tr>'; })) + '</div>';
    if (u.role !== 'contractor') h += '<div class="card" style="margin-top:.9rem"><h3>Supplier register (simulated)</h3>' + table(['Supplier', 'PPDA reg.', 'Region', 'Directors', 'Phone', 'Bank changed', 'Status'], U.vals(E.st.suppliers).map(function (s) { return '<tr>' + td(esc(s.id + ' ' + s.name)) + td(s.ppdaReg) + td(s.regionId) + td(esc(s.directors.map(function (d) { return E.st.persons[d].name; }).join(', '))) + td(s.phone) + td(UI.date(s.bankChangedOn)) + td(UI.badge(s.debarred ? 'Debarred' : s.verified ? 'Verified' : 'Pending')) + '</tr>'; }), { h: '24rem' }) + '</div>';
    return h;
  };

  /* ------------------------------------------------------------ payments */
  pages.payments = function () {
    var u = App.user, inS = function (r) { return E.inScope(u, r) || ['nlgfc', 'molg', 'nao', 'admin'].indexOf(u.role) >= 0; };
    var R = U.vals(E.st.releases).filter(inS).sort(function (a, b) { return a.requested < b.requested ? 1 : -1; }), P = U.vals(E.st.payments).filter(inS).sort(function (a, b) { return a.created < b.created ? 1 : -1; });
    var btn = function (on, o) { return E.available(on, o, u).filter(function (a) { return a.ok === true; }).map(function (a) { return '<button class="btn small primary" data-act="' + a.key + '" data-id="' + o.id + '">' + esc(a.label) + '</button>'; }).join(' '); };
    return '<h1>Releases and payments</h1><div class="note">Money moves only on evidence: NLGFC releases an advance against a signed contract (Gate B) and later tranches against approved works certificates; Finance pays the contractor only after a three-way match of contract, certificate and invoice (Gate C), pre-audit and Controlling Officer approval. IFMIS and bank confirmations are simulated.</div>' +
      '<div class="kpis">' + kpi(R.filter(function (r) { return r.status === 'Requested'; }).length, 'Release requests waiting') + kpi(UI.mk(sum(R.filter(function (r) { return r.status === 'Released'; }), function (r) { return r.amount; })), 'Released') + kpi(P.filter(function (p) { return p.status !== 'Paid'; }).length, 'Vouchers in process') + kpi(UI.mk(sum(P.filter(function (p) { return p.status === 'Paid'; }), function (p) { return p.amount; })), 'Paid') + '</div>' +
      '<div class="card"><h3>Release requests to NLGFC</h3>' + table(['Release', 'Project', 'Kind', 'Amount MWK', 'Requested', 'Status', 'Evidence', ''], R.slice(0, 200).map(function (r) { return '<tr>' + td(r.id) + td(UI.link('project', r.projectId)) + td(r.kind) + td(UI.short(r.amount), 1) + td(UI.date(r.requested)) + td(UI.badge(r.status)) + td(esc((r.evidence || []).join(', '))) + td(btn('release', r)) + '</tr>'; }), { h: '26rem' }) + '</div>' +
      '<div class="card" style="margin-top:.9rem"><h3>Payment vouchers</h3>' + table(['Voucher', 'Project', 'Payee', 'Invoice', 'Amount MWK', 'Status', 'Bank ref', ''], P.slice(0, 200).map(function (p) { return '<tr>' + td(p.id) + td(UI.link('project', p.projectId)) + td(esc(E.st.suppliers[p.supplierId].name)) + td(esc(p.invoiceNo)) + td(UI.short(p.amount), 1) + td(UI.badge(p.status)) + td('<span class="mono">' + esc(p.bankRef || '') + '</span>') + td(btn('payment', p)) + '</tr>'; }), { h: '26rem' }) + '</div>';
  };

  /* ------------------------------------------------------------ grievances */
  pages.grievances = function (p) {
    var u = App.user, G = U.vals(E.st.grievances).filter(function (g) { return E.inScope(u, g) || ['molg', 'nao', 'acb', 'admin', 'expert'].indexOf(u.role) >= 0 || u.role === 'citizen'; }).sort(function (a, b) { return a.received < b.received ? 1 : -1; });
    if (u.role === 'acb') G = G.filter(function (g) { return g.category === 'Corruption or fraud'; });
    var today = E.today();
    if (p[1]) { var g = E.st.grievances[p[1]]; if (g) App.after = function () { UI.modal('Grievance ' + g.id, '<dl class="kv"><dt>Received</dt><dd>' + UI.date(g.received) + ' via ' + esc(g.channel) + '</dd><dt>Category</dt><dd>' + esc(g.category) + '</dd><dt>Project</dt><dd>' + (g.projectId ? UI.link('project', g.projectId) : '-') + '</dd><dt>Complainant</dt><dd>' + (g.anonymous ? 'Anonymous (identity protected)' : esc(g.phone || '-')) + '</dd><dt>Routed to</dt><dd>' + esc(g.routedTo) + '</dd><dt>Reply due</dt><dd>' + UI.date(g.due) + '</dd><dt>Status</dt><dd>' + UI.badge(g.status) + '</dd></dl><p>' + esc(g.text) + '</p>' + g.responses.map(function (r) { return '<div class="post"><div class="meta">' + UI.date(r.d) + ' &middot; ' + esc(r.by) + '</div>' + esc(r.text) + '</div>'; }).join('') + (E.can('grievance.respond', g, u) === true ? '<button class="btn primary" id="gResp">Respond</button>' : '')); var b = $('#gResp'); if (b) b.onclick = function () { UI.openAction('grievance.respond', g.id, u, route); }; }; }
    return '<h1>Grievances and feedback</h1><p class="mut">Received by USSD, SMS, mobile app, web and Points of Service. Fraud reports go straight to Internal Audit and the ACB focal point, can be anonymous, and are anchored on the ledger so they cannot be quietly deleted.</p>' +
      '<div class="toolbar"><button class="btn primary" data-act="grievance.create">Log a grievance</button></div>' +
      table(['Case', 'Received', 'Channel', 'Category', 'Project', 'Due', 'Status'], G.slice(0, 300).map(function (g) { return '<tr class="click" data-href="#/grievances/' + g.id + '">' + td('<a href="#/grievances/' + g.id + '">' + g.id + '</a>') + td(UI.date(g.received)) + td(esc(g.channel)) + td(esc(g.category)) + td(g.projectId ? UI.link('project', g.projectId) : '') + td(g.status !== 'Closed' && g.due < today ? UI.badge(UI.date(g.due), 'bad') : UI.date(g.due)) + td(UI.badge(g.status)) + '</tr>'; }));
  };

  /* ------------------------------------------------------------ EDMS */
  /* records and pages digitised per council section and sector */
  function edmsMatrix(sc) {
    var D = U.vals(E.st.documents).filter(function (d) { return !sc || d.councilId === sc; }), M = {}, secs = {}, used = {};
    D.forEach(function (d) { var a = E.docSection(d), b = E.docSector(d), k = a + '|' + b; M[k] = M[k] || { n: 0, p: 0 }; M[k].n++; M[k].p += E.docPages(d); secs[a] = 1; used[b] = 1; });
    var S = E.SECTIONS.filter(function (x) { return secs[x]; }), T = E.SECTORS.filter(function (x) { return used[x]; });
    if (!S.length) return '';
    return '<details class="card" style="margin:.6rem 0"><summary><b>Records by council section and sector</b> <small class="mut">records (pages)</small></summary><div class="tw"><table><thead><tr><th>Section</th>' + T.map(function (x) { return '<th class="n">' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' + S.map(function (a) { return '<tr><td>' + esc(a) + '</td>' + T.map(function (b) { var c = M[a + '|' + b]; return '<td class="n">' + (c ? c.n + ' <small class="mut">(' + c.p + ')</small>' : '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details>';
  }
  pages.edms = function () {
    var u = App.user, sc = u.scope.length === 3 ? u.scope : '';
    var q = App.q && App.q._page === 'edms' ? App.q : { _page: 'edms', text: '', cls: '', council: sc, status: '', section: '', sector: '' };
    App.renderResults = function (q2) {
      q2._page = 'edms'; App.q = q2; var t = (q2.text || '').toLowerCase();
      var D = U.vals(E.st.documents).filter(function (d) { return (!q2.council || d.councilId === q2.council) && (!q2.cls || d.recordClass === q2.cls) && (!q2.status || d.status === q2.status) && (!q2.section || E.docSection(d) === q2.section) && (!q2.sector || E.docSector(d) === q2.sector) && (!t || (d.id + ' ' + d.title + ' ' + (d.fileRef || '') + ' ' + (d.ocrText || '')).toLowerCase().indexOf(t) >= 0); }).sort(function (a, b) { return a.captured < b.captured ? 1 : -1; });
      return '<p class="mut">' + D.length + ' records</p>' + table(['', 'Record', 'Title', 'Section / sector', 'Class', 'Council', 'Captured', 'Retention', 'Status', 'Fingerprint', ''], D.slice(0, 250).map(function (d) { return '<tr>' + td(d.thumb ? '<img class="thumb" src="' + d.thumb + '" alt="">' : '<span class="thumb"></span>') + td(d.id) + td(esc(d.title) + (d.projectId ? '<br><small>' + UI.link('project', d.projectId) + '</small>' : '')) + td(esc(E.docSection(d)) + '<br><small>' + esc(E.docSector(d)) + '</small>') + td(esc(d.recordClass) + (E.docPages(d) > 1 || d.version > 1 ? '<br><small>' + E.docPages(d) + ' pages' + (d.version > 1 ? ', v' + d.version : '') + '</small>' : '')) + td(esc(d.councilId)) + td(UI.date(d.captured)) + td(d.retentionYears >= 99 ? 'Permanent' : d.retentionYears + ' yrs') + td(UI.badge(d.status)) + td('<span class="mono">' + d.sha256.slice(0, 12) + '</span>') + td((E.can('doc.finalise', d, u) === true ? '<button class="btn small" data-act="doc.finalise" data-id="' + d.id + '">Finalise</button> ' : '') + (E.can('doc.update', d, u) === true ? '<button class="btn small" data-act="doc.update" data-id="' + d.id + '">Update</button>' : '')) + '</tr>'; }));
    };
    var cs = U.vals(E.st.councils).filter(function (c) { return !sc || c.id === sc; }), pg = sum(cs, function (c) { return c.digitisation.estimatedPages; }), dn = sum(cs, function (c) { return c.digitisation.pagesDone; });
    var classes = ['CDF project file', 'Contract', 'Bill of quantities', 'Works certificate', 'Council minutes', 'Correspondence', 'Land record', 'Human resources file', 'Financial record'];
    return '<h1>Electronic document and records management</h1><p class="mut">Council and ministry records are scanned at registries and Points of Service or captured with the mobile app, classified against the retention schedule, searchable by OCR text, and fingerprinted. Final records have their SHA-256 fingerprint anchored on the ledger, so anyone can later prove a copy is authentic.</p>' +
      '<div class="kpis">' + kpi(UI.pct(dn, pg), 'Digitised (' + (sc ? E.st.councils[sc].name : 'all councils') + ')', UI.short(dn) + ' of ' + UI.short(pg) + ' pages') + kpi(U.vals(E.st.documents).length, 'Records in the EDMS') + kpi(U.vals(E.st.documents).filter(function (d) { return d.status === 'Draft'; }).length, 'Awaiting finalisation') + '</div>' +
      '<div class="toolbar"><input data-filter="text" placeholder="Search title or OCR text" value="' + esc(q.text) + '" aria-label="Search"><select data-filter="cls" aria-label="Record class"><option value="">All classes</option>' + classes.map(function (c) { return '<option' + (q.cls === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select><select data-filter="council" aria-label="Council"><option value="">All councils</option>' + U.vals(E.st.councils).map(function (c) { return '<option value="' + c.id + '"' + (q.council === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select><select data-filter="status" aria-label="Status"><option value="">Any status</option><option>Draft</option><option>Final</option></select><select data-filter="section" aria-label="Council section"><option value="">All sections</option>' + E.SECTIONS.map(function (x) { return '<option' + (q.section === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select><select data-filter="sector" aria-label="Sector"><option value="">All sectors</option>' + E.SECTORS.map(function (x) { return '<option' + (q.sector === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select><span class="sp"></span>' +
      (E.can('doc.upload', null, u) === true ? '<button class="btn primary" data-caprec>Digitise by section and sector</button><button class="btn" data-act="doc.upload">Capture document</button>' : '') + '<button class="btn" id="verDoc">Verify a document</button></div>' + edmsMatrix(sc) + '<div id="results">' + App.renderResults(q) + '</div>' + afterBind(function () {
        CDF.Capture.bind($('#main'), u, function () { route(); });
        $('#verDoc').onclick = function () { var m = UI.modal('Verify a document', '<p>Choose a file. Its SHA-256 fingerprint is computed on this device and compared with the EDMS register and the ledger. Nothing is uploaded.</p><input type="file" id="vf"><div id="vres"></div>'); $('#vf', m).onchange = function (e) { var f = e.target.files[0]; if (!f) return; UI.fileInfo(f).then(function (fi) { var d = U.vals(E.st.documents).filter(function (x) { return x.sha256 === fi.sha256 || (x.pageHashes || []).indexOf(fi.sha256) >= 0 || (x.history || []).some(function (h) { return h.sha256 === fi.sha256; }); })[0]; var v = d ? E.verifyRecord('Document', d.id) : null; $('#vres', m).innerHTML = '<p class="mono">SHA-256 ' + fi.sha256 + '</p>' + (d ? '<div class="alert ok">Authentic: matches ' + esc(d.id + ' ' + d.title) + ' (' + esc(d.status) + ')' + (v && v.ok ? ', fingerprint anchored in ledger block ' + v.block.i : v && v.ok === null ? ', not yet anchored (draft)' : '') + '.</div>' : '<div class="alert bad">No record with this fingerprint. The file is not in the register or has been altered.</div>'); }); }; };
      });
  };

  /* ------------------------------------------------------------ workspaces */
  pages.ws = function (p) {
    var u = App.user;
    var vis = function (w) { return w.members.indexOf(u.id) >= 0 || E.inScope(u, w) || ['molg', 'admin', 'nao'].indexOf(u.role) >= 0; };
    if (p[1]) {
      var w = E.st.workspaces[p[1]]; if (!w) return '<div class="alert bad">Workspace not found</div>';
      var posts = U.vals(E.st.posts).filter(function (x) { return x.ws === w.id; }).sort(function (a, b) { return a.ts < b.ts ? -1 : 1; });
      var name = function (id) { var x = E.st.users[id]; return x ? x.name + ' (' + x.title + ')' : id; };
      return '<div class="toolbar"><a class="btn small" href="#/ws">&larr; Workspaces</a></div><h1>' + esc(w.title) + '</h1><p class="mut">' + (w.scope === 'project' ? 'Project workspace for ' + UI.link('project', w.ref) : 'Community workspace for ' + esc(E.st.constituencies[w.ref].name)) + ' &middot; created ' + UI.date(w.created) + '</p>' +
        '<div class="grid g2"><div class="card"><h3>Discussion</h3>' + (posts.map(function (x) { return '<div class="post ' + esc(x.kind.split(' ')[0]) + '"><div class="meta">' + esc(name(x.by)) + ' &middot; ' + esc(x.ts.replace('T', ' ').slice(0, 16)) + ' &middot; ' + UI.badge(x.kind, x.kind === 'Decision' ? 'ok' : 'info') + '</div>' + esc(x.text) + '</div>'; }).join('') || '<p class="mut">No posts yet.</p>') +
        '<form id="wsf" style="margin-top:.8rem"><div class="field"><label for="wst">Post a message</label><textarea id="wst" name="text" rows="2" required></textarea></div><div class="toolbar"><select name="kind" aria-label="Post type"><option>Discussion</option><option>Decision</option><option>Task</option><option>Expert review</option><option>Meeting</option></select><button class="btn primary">Post</button></div><small class="hint">A Decision post is saved as a final record in the EDMS with its fingerprint.</small></form></div>' +
        '<div class="card"><h3>Members ' + (E.can('ws.invite', w, u) === true ? '<button class="btn small" data-act="ws.invite" data-id="' + w.id + '">Invite</button>' : '') + '</h3><ul>' + w.members.map(function (m) { return '<li>' + esc(name(m)) + '</li>'; }).join('') + '</ul><p class="mut" style="font-size:.85rem">Contractors, experts and scholars join by invitation, see only this workspace and its documents, and every post is time-stamped and kept.</p></div></div>' + afterBind(function () {
          $('#wsf').onsubmit = function (e) { e.preventDefault(); UI.readForm(e.target).then(function (f) { return CDF.Store.run('ws.post', w.id, f, u); }).then(function (r) { UI.toast(r.msg || 'Posted', r.ok); if (r.ok) route(); }); };
        });
    }
    var W = U.vals(E.st.workspaces).filter(vis).sort(function (a, b) { return (b.members.indexOf(u.id) >= 0) - (a.members.indexOf(u.id) >= 0) || (a.created < b.created ? 1 : -1); });
    var pc = function (w) { return U.vals(E.st.posts).filter(function (x) { return x.ws === w.id; }).length; };
    return '<h1>Collaboration workspaces</h1><p class="mut">Each community and each approved project has a workspace where officers, the PMC, contractors, experts and scholars discuss, decide and share documents at community, district and national level.</p><div class="toolbar">' + (E.can('ws.create', null, u) === true ? '<button class="btn primary" data-act="ws.create">New community workspace</button>' : '') + '</div>' +
      table(['Workspace', 'Type', 'Council', '#Members', '#Posts', 'Created'], W.slice(0, 300).map(function (w) { return '<tr class="click" data-href="#/ws/' + w.id + '">' + td('<a href="#/ws/' + w.id + '">' + esc(w.title) + '</a>' + (w.members.indexOf(u.id) >= 0 ? ' ' + UI.badge('Member', 'ok') : '')) + td(w.scope) + td(esc(w.councilId)) + td(w.members.length, 1) + td(pc(w), 1) + td(UI.date(w.created)) + '</tr>'; }));
  };

  /* ------------------------------------------------------------ AI flags */
  pages.flags = function () {
    var u = App.user, F = E.flags().filter(function (f) { return E.inScope(u, { councilId: f.councilId }) || ['molg', 'nao', 'acb', 'admin', 'nlgfc'].indexOf(u.role) >= 0; });
    var open = F.filter(function (f) { return f.open; });
    return '<h1>AI red flags</h1><div class="note">The integrity engine re-runs ' + Object.keys(E.RULES).length + ' rules on every change: duplicate and overlapping projects (including PSIP), BoQ prices against the unit-cost library, split tenders, linked bidders, evaluator conflicts, bank-account changes, GPS geofence, reused photos, certified versus inspected progress, duplicate invoices, duplicate bursary beneficiaries, stalled works and statistical cost outliers. A flag is a prompt for a human check, never an automatic sanction; every review outcome is anchored on the ledger.</div>' +
      '<div class="kpis">' + kpi(open.length, 'Open flags', '', open.length ? 'bad' : 'ok') + kpi(open.filter(function (f) { return f.sev === 'high'; }).length, 'High severity', '', 'bad') + kpi(F.length - open.length, 'Reviewed and closed', '', 'ok') + '</div>' +
      table(['Rule', 'Severity', 'Finding', 'Why', 'Records', 'Council', 'Status', ''], F.sort(function (a, b) { return (b.open - a.open) || (a.sev === 'high' ? -1 : 1); }).map(function (f) { return '<tr>' + td('<b>' + f.rule + '</b> ' + esc(E.RULES[f.rule] || '')) + td(UI.badge(f.sev, f.sev === 'high' ? 'bad' : 'warn')) + td(esc(f.title)) + td(esc(f.why)) + td(f.refs.map(UI.refLink).join(', ')) + td(esc(f.councilId)) + td(f.review ? UI.badge(f.review.outcome) + '<br><small>' + esc(f.review.note || '') + '</small>' : UI.badge('Open', 'bad')) + td(E.can('flag.review', f, u) === true ? '<button class="btn small primary" data-act="flag.review" data-id="' + esc(f.key) + '">Review</button>' : '') + '</tr>'; }));
  };

  /* ------------------------------------------------------------ ledger */
  pages.ledger = function () {
    var L = E.st.ledger, last = L.slice(-12).reverse(), types = {}; L.forEach(function (b) { types[b.type] = (types[b.type] || 0) + 1; });
    var rts = Object.keys(E.views);
    return '<h1>Ledger and verification</h1><div class="note">Every key event (approval, bid opening, award, contract, release, inspection, certificate, payment, final document, grievance, flag review) writes a block that holds the record\'s SHA-256 fingerprint and the hash of the previous block. Changing any record or block breaks the chain. In production the same blocks are written to a permissioned ledger (for example Hyperledger Fabric) with peers at MoLGUC, NLGFC and the National Audit Office; this prototype keeps the chain in the database and the server re-checks every block it receives.</div>' +
      '<div class="toolbar"><button class="btn primary" id="vChain">Verify the whole chain</button>' + (CDF.Store.mode === 'server' ? '<button class="btn" id="vServer">Verify on the server</button>' : '') + '<button class="btn" id="vRec">Verify one record</button></div><div id="vOut"></div>' +
      '<div class="kpis">' + kpi(L.length, 'Blocks') + kpi(Object.keys(types).length, 'Event types') + kpi('<span class="mono" style="font-size:.9rem">' + (L.length ? L[L.length - 1].h.slice(0, 16) : '') + '...</span>', 'Latest block hash') + '</div>' +
      '<div class="card"><h3>Latest blocks</h3><div class="chain">' + last.map(function (b) { return '<div class="blk"><b>#' + b.i + ' ' + esc(b.type) + '</b><br>' + esc(b.rt + ' ' + b.rid) + '<br><span class="mut">' + esc(b.ts.replace('T', ' ')) + '</span><br>hash <span class="mono">' + b.h.slice(0, 14) + '</span><br>prev <span class="mono">' + b.ph.slice(0, 14) + '</span></div>'; }).join('') + '</div></div>' +
      '<div class="card" style="margin-top:.9rem"><h3>Events on the ledger</h3>' + UI.bars(Object.keys(types).sort(function (a, b) { return types[b] - types[a]; }).map(function (t) { return { l: t, v: types[t] }; })) + '</div>' +
      afterBind(function () {
        $('#vChain').onclick = function () { var t = Date.now(), v = E.verifyChain(); $('#vOut').innerHTML = v.ok ? '<div class="alert ok">Chain intact: ' + v.blocks + ' blocks recomputed in ' + (Date.now() - t) + ' ms.</div>' : '<div class="alert bad">Chain broken at block(s) ' + v.bad.slice(0, 10).join(', ') + '.</div>'; };
        var vs = $('#vServer'); if (vs) vs.onclick = function () { CDF.Store.serverVerify().then(function (v) { $('#vOut').innerHTML = '<div class="alert ' + (v.ok ? 'ok' : 'bad') + '">Server (PHP) recomputed ' + v.blocks + ' blocks: ' + (v.ok ? 'chain intact' : 'broken at ' + v.bad.join(', ')) + '.</div>'; }, function (e) { UI.toast(e.message, false); }); };
        $('#vRec').onclick = function () { var m = UI.modal('Verify one record', '<div class="field"><label>Record type</label><select id="vrt">' + rts.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></div><div class="field"><label>Record number</label><input id="vid" placeholder="for example CT-00012"></div><button class="btn primary" id="vgo">Verify</button><div id="vres"></div>'); $('#vgo', m).onclick = function () { $('#vres', m).innerHTML = verifyHTML($('#vrt', m).value, $('#vid', m).value.trim()); }; };
      });
  };
  function verifyHTML(rt, id) {
    var v = E.verifyRecord(rt, id); if (!v.hist.length && v.ok === false) return '<div class="alert bad">' + esc(v.reason) + '</div>';
    return '<div class="alert ' + (v.ok ? 'ok' : v.ok === null ? 'warn' : 'bad') + '"><b>' + esc(v.reason) + '</b></div>' + (v.block ? '<dl class="kv"><dt>Current fingerprint</dt><dd class="mono">' + v.current + '</dd><dt>Anchored fingerprint</dt><dd class="mono">' + v.anchored + '</dd><dt>Block</dt><dd>#' + v.block.i + ' ' + esc(v.block.type) + ' on ' + esc(v.block.ts.replace('T', ' ')) + '</dd><dt>Events</dt><dd>' + v.hist.map(function (b) { return esc(b.type); }).join(', ') + '</dd></dl>' : '');
  }

  /* ------------------------------------------------------------ PSIP and revenue */
  pages.psip = function (p) {
    var cid = p[1] || (App.user.scope.length === 3 ? App.user.scope : '');
    var head = '<h1>PSIP and council finances</h1><p class="mut">Public Sector Investment Programme (PSIP) projects from the national budget, council own-source revenue and fiscal transfers, linked to CDF projects. In production these come from the Ministry of Finance PSIP database and IFMIS through the integration layer; here they are simulated.</p>';
    if (!cid) {
      return head + table(['Council', '#PSIP', 'PSIP budget MWK', 'PSIP spent MWK', 'Revenue Apr-Nov MWK', '%Of target', '#CDF projects'], U.vals(E.st.councils).map(function (c) { var ps = U.vals(E.st.psip).filter(function (x) { return x.councilId === c.id; }), r = E.st.revenue[c.id], col = sum(Object.keys(r.sources), function (k) { return sum(r.sources[k]); }); return '<tr class="click" data-href="#/psip/' + c.id + '">' + td('<a href="#/psip/' + c.id + '">' + esc(c.name) + '</a>') + td(ps.length, 1) + td(UI.short(sum(ps, function (x) { return x.approvedBudget; })), 1) + td(UI.short(sum(ps, function (x) { return x.spentToDate; })), 1) + td(UI.short(col), 1) + td(Math.round(col / (r.annualTarget * 8 / 12) * 100) + '%', 1) + td(U.vals(E.st.projects).filter(function (x) { return x.councilId === c.id; }).length, 1) + '</tr>'; }));
    }
    var c = E.st.councils[cid], r = E.st.revenue[cid], tr = E.st.transfers[cid], ps = U.vals(E.st.psip).filter(function (x) { return x.councilId === cid; });
    var tot = r.months.map(function (m, i) { return sum(Object.keys(r.sources), function (k) { return r.sources[k][i]; }); }), tgt = r.months.map(function () { return Math.round(r.annualTarget / 12); });
    var over = E.flags().filter(function (f) { return f.rule === 'R1' && f.refs.some(function (x) { return /^PSIP/.test(x); }) && f.councilId === cid; });
    return head + '<div class="toolbar"><a class="btn small" href="#/psip">&larr; All councils</a></div><h2>' + esc(c.name) + '</h2>' +
      '<div class="grid g2"><div class="card"><h3>Own-source revenue, monthly</h3>' + UI.line([{ l: 'Collected', v: tot, cls: 's5' }, { l: 'Monthly target', v: tgt, cls: 's4' }], r.months, { label: 'Monthly revenue against target' }) + table(['Source', 'Apr-Nov MWK'], Object.keys(r.sources).map(function (k) { return '<tr>' + td(esc(k)) + td(UI.short(sum(r.sources[k])), 1) + '</tr>'; })) + '</div>' +
      '<div class="card"><h3>Fiscal transfers</h3>' + table(['Fund', 'Budget MWK', 'Released MWK', '%Released'], Object.keys(tr).filter(function (k) { return k !== 'councilId' && k !== 'released'; }).map(function (k) { return '<tr>' + td(esc(k)) + td(UI.short(tr[k]), 1) + td(UI.short(tr.released[k]), 1) + td(Math.round(tr.released[k] / tr[k] * 100) + '%', 1) + '</tr>'; })) + '</div></div>' +
      '<div class="card" style="margin-top:.9rem"><h3>PSIP projects in ' + esc(c.name) + '</h3>' + table(['PSIP', 'Title', 'Sector', 'Funder', 'Budget MWK', 'Spent MWK', 'Status'], ps.map(function (x) { return '<tr>' + td(x.id) + td(esc(x.title)) + td(esc(x.sector)) + td(esc(x.funder)) + td(UI.short(x.approvedBudget), 1) + td(UI.short(x.spentToDate), 1) + td(UI.badge(x.status)) + '</tr>'; })) + (over.length ? '<div class="alert warn">' + over.length + ' CDF project(s) overlap PSIP projects: ' + over.map(function (f) { return f.refs.map(UI.refLink).join(' and '); }).join('; ') + '</div>' : '<p class="mut">No CDF project overlaps a PSIP project here.</p>') + '</div>';
  };

  /* ------------------------------------------------------------ SMS */
  pages.sms = function () {
    var N = U.vals(E.st.notifications).sort(function (a, b) { return a.id < b.id ? 1 : -1; });
    return '<h1>SMS and alerts outbox</h1><p class="mut">Messages the system sends to communities, contractors and officers at each step. In this prototype they are recorded here instead of being sent. Production sends them through an SMS aggregator for Airtel and TNM, with opt-out and delivery receipts.</p>' +
      table(['Time', 'Channel', 'To', 'Message', 'Ref'], N.slice(0, 300).map(function (n) { return '<tr>' + td(esc(n.ts.replace('T', ' ').slice(0, 16))) + td(n.channel.toUpperCase()) + td(esc(n.to)) + td(esc(n.text)) + td(UI.refLink(n.ref)) + '</tr>'; }));
  };

  /* ------------------------------------------------------------ lessons exchange */
  pages.learn = function () {
    var from = [['Kenya', 'NG-CDF', 'Statutory ring-fenced fund, project committees and a public project portal.', 'Ceiling controls and the public portal'], ['Uganda', 'Programme-Based Budgeting and IFMS', 'Releases tied to work plans and quarterly reports.', 'Evidence-based NLGFC releases'], ['Rwanda', 'Irembo e-government platform', 'One citizen front door with mobile money and USSD.', 'USSD and Point of Service channels'], ['India', 'Social audits (Andhra Pradesh, Telangana) and PFMS', 'Community verification of works and direct electronic payment.', 'PMC signature on every certificate, SMS on every payment'], ['Estonia', 'X-Road and KSI blockchain', 'Data exchange layer and integrity proof for government records.', 'Integration layer and ledger anchoring'], ['Georgia', 'Blockchain land registry', 'Fingerprints of titles anchored for public verification.', 'Public verification page'], ['Ukraine', 'ProZorro and DOZORRO', 'Open procurement with risk indicators and civil society monitoring.', 'Procurement red-flag rules']];
    var to = [['Community-to-national CDF chain in one system', 'A single record from VDC need to NAO audit, with gates that cannot be skipped.'], ['Low-bandwidth inclusion', 'USSD, Points of Service at CDCs and trading centres, and offline mobile capture for areas without data coverage.'], ['Integrity on a small budget', 'Rules-first AI and a hash-chained ledger that run on an ordinary server, before expensive machine learning.'], ['Joined-up local finance', 'CDF, PSIP, own-source revenue and transfers on one council dashboard.']];
    return '<h1>Lessons exchange</h1><p class="mut">Where the design learns from other countries, and what Malawi can offer them. The blueprint document has the full comparison.</p><div class="card"><h3>What Malawi learns from others</h3>' + table(['Country', 'Practice', 'What it does', 'Where it appears in this prototype'], from.map(function (r) { return '<tr>' + r.map(function (c) { return td(esc(c)); }).join('') + '</tr>'; })) + '</div><div class="card" style="margin-top:.9rem"><h3>What others can learn from Malawi</h3>' + table(['Contribution', 'Why it matters'], to.map(function (r) { return '<tr>' + td('<b>' + esc(r[0]) + '</b>') + td(esc(r[1])) + '</tr>'; })) + '</div>';
  };

  /* ------------------------------------------------------------ UAT */
  pages.uat = function () {
    var R = CDF.UAT.results(), cases = CDF.UAT.cases, done = cases.filter(function (c) { return R[c.id] && R[c.id].r; }).length;
    return '<h1>UAT test scripts</h1><p class="mut">Run each script with the role shown (use Switch user), then record the result. Results stay in this browser; export them as CSV for the UAT report.</p>' +
      '<div class="kpis">' + kpi(cases.length, 'Scripts') + kpi(done, 'Executed') + kpi(cases.filter(function (c) { return R[c.id] && R[c.id].r === 'Pass'; }).length, 'Passed', '', 'ok') + kpi(cases.filter(function (c) { return R[c.id] && R[c.id].r === 'Fail'; }).length, 'Failed', '', 'bad') + '</div>' +
      '<div class="toolbar"><button class="btn" id="uatCsv">Export results CSV</button><button class="btn" id="uatSelf">Run automated self-test</button></div><div id="selfOut"></div>' +
      cases.map(function (c) { var r = R[c.id] || {}; return '<div class="card" style="margin-bottom:.7rem"><h3>' + c.id + ' ' + esc(c.title) + ' <small class="mut">' + esc(c.module) + '</small></h3><p><b>Sign in as:</b> ' + esc(c.role) + (c.channel ? ' &middot; <b>Channel:</b> ' + esc(c.channel) : '') + '</p><ol>' + c.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol><p><b>Expected:</b> ' + esc(c.expected) + '</p><div class="toolbar"><select data-uat="' + c.id + '" aria-label="Result"><option value="">Not run</option><option' + (r.r === 'Pass' ? ' selected' : '') + '>Pass</option><option' + (r.r === 'Fail' ? ' selected' : '') + '>Fail</option><option' + (r.r === 'Blocked' ? ' selected' : '') + '>Blocked</option></select><input data-uatn="' + c.id + '" placeholder="Notes or defect number" value="' + esc(r.n || '') + '" style="flex:1"></div></div>'; }).join('') +
      afterBind(function () {
        $$('[data-uat]').forEach(function (s) { s.onchange = function () { CDF.UAT.save(s.getAttribute('data-uat'), { r: s.value }); }; });
        $$('[data-uatn]').forEach(function (s) { s.onchange = function () { CDF.UAT.save(s.getAttribute('data-uatn'), { n: s.value }); }; });
        $('#uatCsv').onclick = function () { var R2 = CDF.UAT.results(); UI.download('cdf-uat-results.csv', UI.csv([['id', 'title', 'role', 'result', 'notes', 'tester', 'date']].concat(cases.map(function (c) { var r = R2[c.id] || {}; return [c.id, c.title, c.role, r.r || '', r.n || '', App.user.title, r.d || '']; }))), 'text/csv'); };
        $('#uatSelf').onclick = function () { $('#selfOut').innerHTML = '<p class="mut">Running...</p>'; setTimeout(function () { var res = CDF.UAT.selfTest(); $('#selfOut').innerHTML = '<div class="alert ' + (res.failed ? 'bad' : 'ok') + '">' + res.passed + ' passed, ' + res.failed + ' failed (on a copy of the data; nothing saved)</div><ul>' + res.lines.map(function (l) { return '<li>' + (l[0] ? UI.badge('Pass', 'ok') : UI.badge('Fail', 'bad')) + ' ' + esc(l[1]) + '</li>'; }).join('') + '</ul>'; }, 30); };
      });
  };

  /* ------------------------------------------------------------ admin */
  pages.admin = function () {
    var info = CDF.Store.info(), v = E.verifyChain(), counts = Object.keys(E.st).filter(function (k) { return k !== 'meta'; }).map(function (k) { return [k, Array.isArray(E.st[k]) ? E.st[k].length : Object.keys(E.st[k]).length]; });
    return '<h1>Administration</h1><div class="grid g2"><div class="card"><h3>System</h3><dl class="kv"><dt>Data mode</dt><dd>' + esc(info.mode) + (info.mode === 'server' ? ' (database version ' + info.version + ')' : '') + '</dd><dt>Simulated data seeded</dt><dd>' + esc(info.seedDate) + '</dd>' + (info.changes !== null ? '<dt>Changes saved in this browser</dt><dd>' + info.changes + (info.persistent ? '' : ' (this viewer does not keep browser storage; changes last until reload)') + '</dd>' : '') + '<dt>Offline queue</dt><dd>' + info.queued + '</dd><dt>Ledger</dt><dd>' + (v.ok ? UI.badge('Intact', 'ok') : UI.badge('Broken', 'bad')) + ' ' + v.blocks + ' blocks</dd><dt>Configuration</dt><dd>assets/js/config.js (mode, API, USSD code, rules)</dd></dl>' +
      '<div class="toolbar" style="margin-top:.8rem"><button class="btn danger" id="reset">Reset to fresh simulated data</button><button class="btn" id="exp">Export all data (JSON)</button></div></div>' +
      '<div class="card"><h3>Control rules in force</h3>' + table(['Rule', 'Value'], Object.keys(E.cfg()).filter(function (k) { return k !== 'thresholds'; }).map(function (k) { return '<tr>' + td(esc(k)) + td(esc(E.cfg()[k]), 1) + '</tr>'; }).concat((E.cfg().thresholds || []).map(function (t) { return '<tr>' + td('Procurement up to ' + (t.max > 1e15 ? 'any value' : UI.mwk(t.max))) + td(esc(t.method)) + '</tr>'; }))) + '</div></div>' +
      '<div class="grid g2" style="margin-top:.9rem"><div class="card"><h3>Users and roles (demo)</h3>' + table(['User', 'Role', 'Scope', ''], U.vals(E.st.users).map(function (x) { return '<tr>' + td(esc(x.name) + '<br><small>' + esc(x.title) + '</small>') + td(x.role) + td(esc(x.scope)) + td('<button class="btn small" data-as="' + x.id + '">Sign in as</button>') + '</tr>'; }), { h: '26rem' }) + '</div>' +
      '<div class="card"><h3>Record counts</h3>' + table(['Collection', '#Count'], counts.map(function (c) { return '<tr>' + td(c[0]) + td(c[1], 1) + '</tr>'; }), { h: '26rem' }) + '</div></div>' +
      '<div class="card" style="margin-top:.9rem"><h3>Audit trail (latest 150)</h3>' + table(['Time', 'User', 'Role', 'Action', 'Record', 'Result'], U.vals(E.st.audit).sort(function (a, b) { return a.id < b.id ? 1 : -1; }).slice(0, 150).map(function (a) { return '<tr>' + td(esc(a.ts.replace('T', ' '))) + td(esc(a.user)) + td(esc(a.role)) + td(esc(a.action)) + td(UI.refLink(a.ref)) + td(esc(a.detail)) + '</tr>'; }), { h: '26rem' }) + '</div>' +
      afterBind(function () {
        $('#reset').onclick = function () { UI.confirm('Reset data', CDF.Store.mode === 'server' ? 'This wipes the shared server database for every tester and rebuilds the simulated data.' : 'This discards the test changes kept in this browser and rebuilds the simulated data.', 'Reset', function (tok) { CDF.Store.reset(tok).then(function () { UI.toast('Data reset'); route(); }, function (e) { UI.toast(e.message, false); }); }, CDF.Store.mode === 'server' ? 'Admin token (CDF_ADMIN_TOKEN in .env)' : null); };
        $('#exp').onclick = function () { UI.download('cdf-lgmis-data.json', CDF.Store.exportJSON(), 'application/json'); };
        $$('[data-as]').forEach(function (b) { b.onclick = function () { setUser(b.getAttribute('data-as')); go('#/dash'); }; });
      });
  };

  /* ------------------------------------------------------------ public portal */
  pages.public = function (p) {
    var pu = publicUser();
    if (p[0] === 'verify' && p[1]) {
      var rt = p[1], id = p[2], rec = E.st[E.COLL[rt]] && E.st[E.COLL[rt]][id];
      var pr = rt === 'Project' ? rec : null, k = pr && E.contractOf(pr.id), li = k && E.lastInsp(k.id);
      return '<div class="toolbar"><a class="btn small" href="#/public">&larr; Local Government and CDF Public Portal</a></div><h1>Public verification</h1><div class="card">' + (rec ? '<h3>' + esc(rt + ' ' + id) + '</h3>' + (pr ? '<p><b>' + esc(pr.title) + '</b> ' + UI.badge(pr.status) + '<br>' + esc(E.st.constituencies[pr.constituencyId].name) + ', ' + esc(E.st.councils[pr.councilId].name) + '<br>Approved budget ' + UI.mwk(pr.costEstimate) + (k ? '<br>Contractor ' + esc(E.st.suppliers[k.supplierId].name) + ', contract ' + UI.mwk(k.value) + '<br>Paid so far ' + UI.mwk(E.paidOn(k.id)) + (li ? ', progress ' + li.progress + '% (inspected ' + UI.date(li.date) + ')' : '') : '') + '</p>' : '') + verifyHTML(rt, id) : '<div class="alert bad">No ' + esc(rt) + ' with number ' + esc(id) + '.</div>') + '</div>';
    }
    if (p[1] === 'ind' && pages._publicIndicator) return pages._publicIndicator(p[2]);
    var q = App.pq || '';
    App.renderResults = function (qq) { var t = (qq.text || '').toLowerCase(); App.pq = qq.text; if (t.length < 2) return '<p class="mut">Type at least two letters of a project number, place or constituency.</p>'; var P = U.vals(E.st.projects).filter(function (x) { return (x.id + ' ' + x.title + ' ' + E.st.constituencies[x.constituencyId].name + ' ' + E.st.councils[x.councilId].name).toLowerCase().indexOf(t) >= 0; }).slice(0, 60); return table(['Project', 'Title', 'Constituency', 'Status', 'Budget MWK', 'Paid MWK', ''], P.map(function (x) { var k = E.contractOf(x.id); return '<tr>' + td(x.id) + td(esc(x.title)) + td(esc(E.st.constituencies[x.constituencyId].name)) + td(UI.badge(x.status)) + td(UI.short(x.costEstimate), 1) + td(k ? UI.short(E.paidOn(k.id)) : '-', 1) + td('<a class="btn small" href="#/verify/Project/' + x.id + '">Verify</a>') + '</tr>'; })); };
    var s = stats(function () { return true; });
    return '<div class="portal-head"><img src="assets/img/coat-of-arms.jpg" alt="Coat of arms of Malawi"><div><div class="mut">Government of Malawi &middot; Ministry of Local Government, Unity and Culture</div><h1 style="margin:.1rem 0">Local Government and CDF Public Portal</h1></div></div><div class="alert warn" role="note"><b>Prototype for user acceptance testing.</b> All people, projects, amounts and indicator values are simulated. This is not an official Government of Malawi website.</div><p class="mut">Open information from the Ministry of Local Government, Unity and Culture: national development indicators, projects of interest and every Constituency Development Fund project. Simulated data for testing.</p><div class="kpis">' + kpi(s.projects.length, 'Projects') + kpi(UI.mk(s.paid), 'Paid to contractors') + kpi(s.completed, 'Completed') + kpi(E.verifyChain().ok ? 'Intact' : 'Broken', 'Ledger check', E.st.ledger.length + ' blocks', 'ok') + '</div>' +
      (pages._publicIndicators ? pages._publicIndicators() : '') + (pages._publicFeatured ? pages._publicFeatured() : '') +
      '<h2 style="margin-top:1.4rem">Find any CDF project</h2><div class="toolbar"><input data-filter="text" placeholder="Search a project, place or constituency" value="' + esc(q) + '" style="flex:1" aria-label="Search projects"><button class="btn primary" data-act="grievance.create">Report a problem</button><button class="btn" data-act="need.submit">Suggest a project</button></div><div id="results">' + App.renderResults({ text: q }) + '</div>' +
      '<p class="mut" style="margin-top:1rem">Basic phone? Dial ' + esc((window.CDF_CONFIG || {}).ussdCode) + ' (try the <a href="ussd.html">USSD simulator</a>).</p>';
    void pu;
  };

  /* National development indicators and the NRB, UBR and DoDMA links (national-ui.js) */
  if (CDF.NationalPages) { var np = CDF.NationalPages({ App: App, table: table, td: td, kpi: kpi, levelPicker: levelPicker, title: title, afterBind: afterBind, go: go, sum: sum }); Object.keys(np).forEach(function (k) { pages[k] = np[k]; }); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
