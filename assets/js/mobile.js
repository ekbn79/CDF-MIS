/* CDF-LGMIS mobile field app (installable PWA). Same engine, rules and store as the web
   system. Wallet-style interface: a balance card for the user's CDF scope, quick actions,
   a ledger-backed activity feed and a bottom bar with a centre Scan button. */
(function () {
  var CDF = window.CDF, E = CDF.E, UI = CDF.UI, U = E.util, esc = UI.esc, $ = UI.$, $$ = UI.$$;
  var M = { user: null, tab: 'home', hide: false, filter: 'all' };
  try { M.hide = localStorage.getItem('cdf.mobile.hide') === '1'; if (localStorage.getItem('cdf.mobile.theme') === 'light') document.body.classList.add('light'); } catch (e) { }
  var FIELD = ['u-eng', 'u-pmc', 'u-vdc', 'u-citizen', 'u-pos', 'u-rec', 'u-sup', 'u-reg'];
  var TILES = {
    engineer: [['inspect', 'Inspect a site', 'GPS, photo, progress'], ['cert', 'Raise a certificate', 'after a recent inspection'], ['doc', 'Capture a document', 'camera scan to EDMS'], ['track', 'Track a project', 'status and payments']],
    regional: [['inspect', 'Verification visit', 'GPS, photo, progress'], ['track', 'Track a project', ''], ['grv', 'Report a problem', '']],
    pmc: [['tasks', 'Certificates to sign', 'community confirmation'], ['inspect', 'Community monitoring visit', 'GPS and photo'], ['grv', 'Report a problem', ''], ['track', 'Track a project', '']],
    vdc: [['need', 'Submit a community need', 'with location'], ['tasks', 'Rank needs', 'with meeting minutes'], ['ws', 'Community workspace', 'discuss with experts'], ['track', 'Track a project', '']],
    citizen: [['need', 'Suggest a project', ''], ['grv', 'Report a problem', 'anonymous if you prefer'], ['track', 'Track a project', ''], ['sms', 'My messages', 'SMS sent to my number']],
    pos: [['rec', 'Digitise records', 'by council section and sector'], ['need', 'Register a walk-in need', ''], ['grv', 'Register a complaint', ''], ['doc', 'Scan a document', ''], ['pay', 'Check a payment', 'by bank reference'], ['track', 'Track a project', '']],
    records: [['rec', 'Digitise records', 'by council section and sector'], ['doc', 'Capture a document', 'camera scan to EDMS'], ['tasks', 'Finalise records', ''], ['track', 'Track a project', '']],
    contractor: [['jobs', 'My contracts', 'progress and payments'], ['tenders', 'Open tenders', 'submit a bid'], ['grv', 'Report a problem', '']]
  };
  /* simple stroke icons drawn for this app (24x24 viewBox) */
  var IC = {
    scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    home: '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>',
    act: '<path d="M4 7h16M4 12h10M4 17h7"/><circle cx="18" cy="16" r="2.5"/>',
    inbox: '<path d="M4 13l2.5-8h11L20 13v6H4zM4 13h5l1 2h4l1-2h5"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-3.5 3.8-5 7-5s6 1.5 7 5"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M8.5 12l2.5 2.5 4.5-4.5"/>',
    pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
    doc: '<path d="M7 3h7l4 4v14H7zM14 3v4h4M9.5 12h6M9.5 16h6"/>',
    cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5v5M17.5 9.5v5"/>',
    out: '<path d="M7 17L17 7M9 7h8v8"/>',
    inn: '<path d="M17 7L7 17M15 17H7V9"/>',
    hammer: '<path d="M14 6l4 4M5 19l8-8M11 5l3-2 5 5-2 3z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    star: '<path d="M12 4l2.4 5 5.6.6-4.2 3.8 1.2 5.6L12 16.3 7 19l1.2-5.6L4 9.6 9.6 9z"/>',
    sms: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M10 18h4"/>',
    form: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    sync: '<path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 13a8 8 0 0 0 14 4.5l2-2.5M4 4v5h5M20 20v-5h-5"/>',
    cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'
  };
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || IC.cube) + '</svg>'; }
  var TILE_IC = { rec: 'scan', inspect: 'pin', cert: 'doc', doc: 'camera', track: 'search', grv: 'flag', tasks: 'inbox', need: 'star', ws: 'chat', sms: 'sms', pay: 'cash', jobs: 'hammer', tenders: 'doc' };
  /* ledger event types shown as wallet-style transactions: [title, icon, tone, money direction] */
  var EV = {
    NEED_SUBMITTED: ['Community need submitted', 'star', '', ''], PROJECT_APPROVED: ['Project approved', 'check', '', ''], PROJECT_COMPLETED: ['Project completed', 'check', '', ''],
    BIDS_OPENED: ['Bids opened', 'doc', 'out', ''], AWARD_APPROVED: ['Contract award approved', 'check', 'out', ''], CONTRACT_SIGNED: ['Contract signed', 'doc', 'out', ''],
    FUNDS_RELEASED: ['Funds released', 'inn', '', 'in'], INSPECTION_SUBMITTED: ['Site inspection', 'pin', 'out', ''], CERTIFICATE_APPROVED: ['Works certificate approved', 'check', '', ''],
    PAYMENT_CONFIRMED: ['Payment to contractor', 'out', 'out', 'out'], GRIEVANCE_RECEIVED: ['Problem reported', 'flag', 'warn', ''], FLAG_REVIEWED: ['AI flag reviewed', 'shield', 'warn', ''], DOCUMENT_FINALISED: ['Record finalised', 'doc', '', '']
  };
  var FILTERS = [['all', 'All'], ['money', 'Payments'], ['ok', 'Approvals'], ['field', 'Field'], ['flag', 'Reports']];
  function inFilter(b, f) { return f === 'all' || (f === 'money' ? /PAYMENT|FUNDS/.test(b.type) : f === 'ok' ? /APPROVED|SIGNED|COMPLETED|FINALISED/.test(b.type) : f === 'field' ? /INSPECTION|NEED|BIDS/.test(b.type) : /GRIEVANCE|FLAG/.test(b.type)); }
  if (CDF.Capture) CDF.Capture.hostUI = true; CDF.mobileHostUI = true;

  function boot() {
    document.body.innerHTML = '<div class="loading"><div><div class="spin"></div><p id="ldmsg">Starting...</p></div></div>';
    CDF.Store.init(function (m) { var l = $('#ldmsg'); if (l) l.textContent = m; }).then(function () {
      try { var id = localStorage.getItem('cdf.mobile.user'); if (id && E.st.users[id]) M.user = E.st.users[id]; } catch (e) { }
      CDF.Store.on(function () { if (!$('#modal')) render(); });
      window.addEventListener('online', render); window.addEventListener('offline', render);
      render();
    });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') { try { navigator.serviceWorker.register('sw.js').catch(function () { }); } catch (e) { } }
  }
  function setUser(id) { M.user = id ? E.st.users[id] : null; try { id ? localStorage.setItem('cdf.mobile.user', id) : localStorage.removeItem('cdf.mobile.user'); } catch (e) { } M.tab = 'home'; render(); }
  function u() { return Object.assign({ channel: 'Mobile app' }, M.user); }
  function initials(n) { return String(n || '?').split(' ').map(function (x) { return x[0]; }).slice(0, 2).join('').toUpperCase(); }
  function greet() { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
  function money(n) { return M.hide ? '&bull;&bull;&bull;&bull;' : esc(UI.short(n)); }

  /* Scan and web-form capture live in capture.js (separate feature); fall back to the
     built-in document and need forms when it is not loaded. */
  function scan() { if (CDF.Capture && CDF.Capture.scan) return CDF.Capture.scan(u(), render); UI.openAction('doc.upload', null, u(), render); }
  function webForm() { if (CDF.Capture && CDF.Capture.form) return CDF.Capture.form(u(), render); M.tab = 'need'; render(); }
  function capture() { var r = M.user.role; if (r === 'engineer' || r === 'regional' || r === 'pmc') { M.tab = 'inspect'; render(); } else if (r === 'contractor') { M.tab = 'jobs'; render(); } else webForm(); }

  /* the user's CDF "wallet": allocation in scope, funds released and paid out */
  function wallet(user) {
    var st = E.st, r = { label: '', alloc: 0, rel: 0, paid: 0, kind: 'cdf' };
    if (user.role === 'contractor') {
      U.vals(st.contracts).filter(function (k) { return k.supplierId === user.scope; }).forEach(function (k) { r.alloc += k.value || 0; r.paid += E.paidOn(k.id); E.certsOf(k.id).forEach(function (c) { if (c.approvedOn) r.rel += c.amount || 0; }); });
      r.kind = 'contract'; r.label = (st.suppliers[user.scope] || {}).name || 'My contracts'; return r;
    }
    U.vals(st.constituencies).forEach(function (c) { if (E.inScope(user, c)) r.alloc += c.ceilingProjects + c.ceilingBursaries + c.ceilingLoans + c.ceilingSports + c.ceilingManagement; });
    U.vals(st.releases).forEach(function (x) { if (x.status === 'Released' && E.inScope(user, x)) r.rel += x.amount || 0; });
    U.vals(st.payments).forEach(function (x) { if (x.status === 'Paid' && E.inScope(user, x)) r.paid += x.amount || 0; });
    var s = user.scope; r.label = s === '*' ? 'National CDF' : s.length === 1 ? ({ N: 'Northern', C: 'Central', S: 'Southern' }[s] || s) + ' Region CDF' : ((st.councils[s] || {}).name || s).replace(/ Council$/, '') + ' CDF';
    return r;
  }
  /* ledger blocks that belong to the user's scope, newest first */
  function feed(user, n, f) {
    var L = E.st.ledger, out = [];
    for (var i = L.length - 1; i >= 0; i--) {
      var b = L[i], coll = E.COLL[b.rt], rec = coll && E.st[coll][b.rid];
      if (!rec || !EV[b.type] || !inFilter(b, f || 'all')) continue;
      if (!E.inScope(user, rec)) continue;
      out.push({ b: b, rec: rec });
    }
    return out.sort(function (a, c) { return a.b.ts < c.b.ts ? 1 : a.b.ts > c.b.ts ? -1 : c.b.i - a.b.i; }).slice(0, n);
  }
  function txRow(x) {
    var b = x.b, rec = x.rec, ev = EV[b.type], amt = rec.amount || (b.rt === 'Contract' ? rec.value : 0) || (b.rt === 'Project' ? rec.costEstimate : 0);
    var pr = rec.projectId && E.st.projects[rec.projectId], sub = pr ? pr.title : rec.title || rec.description || rec.text || rec.category || b.rid;
    var dir = ev[3], sign = dir === 'out' ? '&minus;' : dir === 'in' ? '+' : '';
    return '<button class="tx" data-blk="' + b.i + '"><span class="ic ' + ev[2] + '">' + ic(ev[1]) + '</span><span class="mid"><b>' + esc(ev[0]) + '</b><small>' + esc(sub) + '</small><small class="hash">#' + esc(b.h.slice(0, 12)) + '</small></span><span class="rt">' +
      (amt ? '<b class="' + (dir === 'in' ? 'pos' : 'neg') + '">' + sign + (M.hide ? '&bull;&bull;&bull;' : 'MK ' + esc(UI.short(amt))) + '</b>' : '<b>&nbsp;</b>') + '<small>' + esc(when(b.ts)) + '</small></span></button>';
  }
  function when(ts) { if (!ts) return ''; var d = (Date.now() - new Date(ts).getTime()) / 864e5; if (d < 1) return 'Today'; if (d < 2) return 'Yesterday'; return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function blockSheet(i) {
    var b = E.st.ledger[+i]; if (!b) return; var ev = EV[b.type] || [b.type], v = E.verifyRecord(b.rt, b.rid), coll = E.COLL[b.rt], rec = E.st[coll][b.rid] || {};
    var amt = rec.amount || rec.value || 0, pr = rec.projectId && E.st.projects[rec.projectId];
    UI.modal(ev[0], '<div class="bsheet">' + (amt ? '<div style="font-size:1.8rem;font-weight:750;text-align:center;margin:.4rem 0">' + esc(UI.mwk(amt)) + '</div>' : '') +
      '<div class="vstat ' + (v.ok === false ? 'bad' : '') + '">' + ic('shield') + '<span>' + esc(v.ok === false ? 'Does not match the ledger' : v.ok ? 'Verified on the ledger' : v.reason) + '</span></div>' +
      '<dl class="kv"><dt>Record</dt><dd>' + esc(b.rt + ' ' + b.rid) + '</dd>' + (pr ? '<dt>Project</dt><dd>' + esc(pr.title) + '</dd>' : '') + '<dt>Block</dt><dd>#' + b.i + '</dd><dt>Time</dt><dd>' + esc(String(b.ts).slice(0, 16).replace('T', ' ')) + '</dd><dt>By</dt><dd>' + esc(b.actor) + '</dd></dl>' +
      '<div class="hrow"><small>Block hash</small><code>' + esc(b.h) + '</code></div><div class="hrow"><small>Previous block</small><code>' + esc(b.ph) + '</code></div><div class="hrow"><small>Record fingerprint (SHA-256)</small><code>' + esc(b.dh) + '</code></div>' +
      (rec.projectId ? '<a class="btn block" href="index.html#/verify/' + esc(b.rt) + '/' + esc(b.rid) + '">Open full verification</a>' : '') + '</div>');
  }

  function render() {
    var off = navigator.onLine === false, q = CDF.Store.queued(), user = M.user, sub = user && ['home', 'act', 'tasks', 'me'].indexOf(M.tab) < 0;
    var head = user ? '<header class="whead">' + (sub ? '<button class="ibtn" data-tab="home" aria-label="Back">' + ic('back') + '</button>' : '<button class="avatar" data-tab="me" aria-label="Profile">' + esc(initials(user.name)) + '</button>') +
      '<div class="hi">' + (sub ? '<b>' + esc(title()) + '</b><small>' + esc(user.title) + '</small>' : '<small>' + esc(greet()) + '</small><b>' + esc(user.name.split(' ')[0]) + '</b>') + '</div><span class="sp"></span>' +
      '<span class="net' + (off ? ' off' : '') + '"><i></i>' + (off ? 'Offline' : 'Online') + (q ? ' &middot; ' + q + ' queued' : '') + '</span>' +
      (sub ? '' : '<button class="ibtn" data-go="track" aria-label="Track a project">' + ic('search') + '</button>') + '</header>' : '';
    var body = user ? screen() : login();
    var nav = user ? '<nav class="wnav"><div class="in">' + navBtn('home', 'Home', 'home') + navBtn('act', 'Activity', 'act') +
      '<button class="fab" id="navScan" aria-label="Scan a form"><span class="c">' + ic('scan') + '</span>Scan</button>' + navBtn('tasks', 'Tasks', 'inbox', E.inbox(user).length) + navBtn('me', 'Me', 'user') + '</div></nav>' : '';
    document.body.innerHTML = head + '<main class="mmain">' + body + '</main>' + nav + '<div id="toasts" aria-live="polite"></div>';
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { M.tab = b.getAttribute('data-tab'); render(); window.scrollTo(0, 0); }; });
    $$('[data-u]').forEach(function (b) { b.onclick = function () { setUser(b.getAttribute('data-u')); }; });
    $$('[data-act]').forEach(function (b) { b.onclick = function () { UI.openAction(b.getAttribute('data-act'), b.getAttribute('data-id') || null, u(), render, b.getAttribute('data-preset') ? JSON.parse(b.getAttribute('data-preset')) : null); }; });
    $$('[data-go]').forEach(function (b) { b.onclick = function () { M.tab = b.getAttribute('data-go'); M.arg = b.getAttribute('data-arg') || null; render(); window.scrollTo(0, 0); }; });
    $$('[data-blk]').forEach(function (b) { b.onclick = function () { blockSheet(b.getAttribute('data-blk')); }; });
    $$('[data-f]').forEach(function (b) { b.onclick = function () { M.filter = b.getAttribute('data-f'); render(); }; });
    $$('[data-scan]').forEach(function (b) { b.onclick = scan; }); var ns = $('#navScan'); if (ns) ns.onclick = scan;
    $$('[data-cap]').forEach(function (b) { b.onclick = capture; }); $$('[data-form]').forEach(function (b) { b.onclick = webForm; });
    var e = $('#eye'); if (e) e.onclick = function () { M.hide = !M.hide; try { localStorage.setItem('cdf.mobile.hide', M.hide ? '1' : '0'); } catch (x) { } render(); };
    var o = $('#out'); if (o) o.onclick = function () { setUser(null); };
    if (M.bind) { var f = M.bind; M.bind = null; f(); }
  }
  function navBtn(t, l, i, n) { return '<button data-tab="' + t + '" class="' + (M.tab === t ? 'on' : '') + '">' + ic(i) + l + (n ? '<span class="cnt">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</button>'; }
  function title() { var all = [].concat.apply([], Object.keys(TILES).map(function (k) { return TILES[k]; })); var t = all.filter(function (x) { return x[0] === M.tab; })[0]; return t ? t[1] : M.tab === 'ledger' ? 'Ledger' : 'CDF Field'; }
  function login() {
    return '<div class="hero"><div class="logo">CDF</div><h1>CDF Field</h1><p class="mut">Track constituency funds, capture field evidence and approve work, with every step anchored on a tamper-evident ledger. Karonga pilot, simulated data, no password in the prototype.</p></div>' +
      '<div class="roles">' + FIELD.map(function (id) { var x = E.st.users[id]; return '<button class="role" data-u="' + id + '"><span class="avatar">' + esc(initials(x.name)) + '</span><span><b>' + esc(x.title) + '</b><small>' + esc(x.name) + '</small></span><span class="chev">' + '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">' + IC.chev + '</svg></span></button>'; }).join('') + '</div>' +
      '<p style="margin-top:1.2rem;text-align:center"><a href="index.html">Open the full web system</a> &middot; <a href="ussd.html">USSD simulator</a></p>';
  }
  function card(h) { return '<div class="card" style="margin-bottom:.7rem">' + h + '</div>'; }
  function home(user) {
    var w = wallet(user), rem = Math.max(0, w.alloc - w.paid), chain = E.verifyChain(), n = E.inbox(user).length, tiles = TILES[user.role] || TILES.citizen;
    var p1 = w.alloc ? Math.min(100, w.paid / w.alloc * 100) : 0, p2 = w.alloc ? Math.min(100 - p1, Math.max(0, w.rel - w.paid) / w.alloc * 100) : 0;
    var bal = '<section class="bal" aria-label="Fund balance"><div class="top"><span>' + esc(w.label) + ' &middot; FY ' + esc((E.st.meta || {}).fiscalYear || '') + '</span><span class="sp"></span><button class="eye" id="eye">' + (M.hide ? 'Show' : 'Hide') + '</button></div>' +
      '<div class="amt"><small>MK</small>' + money(rem) + '</div><div class="sub">' + (w.kind === 'contract' ? 'Still to be paid on my contracts' : 'Available balance (allocation less payments)') + '</div>' +
      '<div class="meter" role="img" aria-label="' + Math.round(p1) + '% paid out"><span class="m1" style="width:' + p1.toFixed(1) + '%"></span><span class="m2" style="width:' + p2.toFixed(1) + '%"></span></div>' +
      '<div class="row"><div>' + (w.kind === 'contract' ? 'Contract value' : 'Allocated') + '<b>' + money(w.alloc) + '</b></div><div>' + (w.kind === 'contract' ? 'Certified' : 'Released') + '<b>' + money(w.rel) + '</b></div><div>Paid out<b>' + money(w.paid) + '</b></div></div>' +
      '<button class="vbadge' + (chain.ok ? '' : ' bad') + '" data-go="ledger">' + ic('shield') + (chain.ok ? 'Ledger verified' : 'Ledger alert') + ' &middot; ' + chain.blocks.toLocaleString('en-US') + ' blocks</button></section>';
    var qas = '<div class="qas"><button class="qa main" data-scan><span class="c">' + ic('scan') + '</span>Scan form</button><button class="qa" data-cap><span class="c">' + ic('camera') + '</span>Capture</button>' +
      '<button class="qa" data-tab="tasks"><span class="c">' + ic('check') + '</span>Approve' + (n ? '<span class="cnt">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</button><button class="qa" data-go="grv"><span class="c">' + ic('flag') + '</span>Report</button></div>';
    var svcs = '<div class="sec"><h3>For you</h3><button data-form>All forms</button></div><div class="svcs">' + tiles.map(function (x) { return '<button class="svc" data-go="' + x[0] + '"><span class="i">' + ic(TILE_IC[x[0]]) + '</span><b>' + esc(x[1]) + '</b><small>' + esc(x[2] || '') + '</small></button>'; }).join('') + '</div>';
    var F = feed(user, 6);
    var act = '<div class="sec"><h3>Recent activity</h3><button data-tab="act">See all</button></div>' + (F.length ? '<div class="txs">' + F.map(txRow).join('') + '</div>' : '<div class="txs"><p class="empty">No ledger activity in your area yet.</p></div>');
    return bal + qas + svcs + act;
  }
  function screen() {
    var t = M.tab, user = M.user;
    if (t === 'home') return home(user);
    if (t === 'act') { var F = feed(user, 60, M.filter); return '<h2>Activity</h2><div class="chips">' + FILTERS.map(function (f) { return '<button class="chip' + (M.filter === f[0] ? ' on' : '') + '" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' + (F.length ? '<div class="txs">' + F.map(txRow).join('') + '</div>' : '<div class="txs"><p class="empty">Nothing here yet.</p></div>'); }
    if (t === 'ledger') { var c = E.verifyChain(), L = feed(user, 30); return '<div class="vstat ' + (c.ok ? '' : 'bad') + '">' + ic('shield') + '<span>' + (c.ok ? 'All ' + c.blocks.toLocaleString('en-US') + ' blocks verify. Each block holds the fingerprint of the one before it, so any edit breaks the chain.' : c.bad.length + ' block(s) fail verification. Internal Audit has been alerted.') + '</span></div><div class="sec"><h3>Latest blocks in your area</h3></div><div class="txs">' + (L.map(txRow).join('') || '<p class="empty">No blocks yet.</p>') + '</div>'; }
    if (t === 'tasks') { var it = E.inbox(user); return '<h2>To approve (' + it.length + ')</h2>' + (it.map(function (i) { var o = E.getObj(i.on, i.id) || {}; var pr = o.projectId && E.st.projects[o.projectId]; return card('<b>' + esc(i.label) + '</b><br><small>' + esc(i.id) + (pr ? ' &middot; ' + esc(pr.title) : o.description ? ' &middot; ' + esc(o.description) : o.title ? ' &middot; ' + esc(o.title) : '') + ' &middot; ' + i.age + ' days</small><div style="margin-top:.5rem"><button class="btn primary" data-act="' + i.key + '" data-id="' + esc(i.id) + '">Review</button></div>'); }).join('') || '<div class="txs"><p class="empty">Nothing waiting. You are all caught up.</p></div>'); }
    if (t === 'rec') return '<h2>Digitise council records</h2><p class="mut">Pick the council section and sector, then photograph every page. Pages are fingerprinted (SHA-256), filed in the EDMS and anchored on the ledger. You can also add pages or a new version to an existing record.</p><button class="btn primary block" id="recGo">' + ic('scan') + ' Start</button>' + bindLater(function () { $('#recGo').onclick = function () { if (CDF.Capture && CDF.Capture.records) CDF.Capture.records(u(), render); else UI.openAction('doc.upload', null, u(), render); }; });
    if (t === 'need') return '<h2>Community need</h2><p class="mut">Your location can be added with GPS inside the form.</p><button class="btn primary" data-act="need.submit">Start</button>';
    if (t === 'grv') return '<h2>Report a problem</h2><p class="mut">Fraud reports go to Internal Audit and the Anti-Corruption Bureau focal point and can be anonymous.</p><button class="btn primary" data-act="grievance.create">Start</button>';
    if (t === 'doc') return '<h2>Capture a document</h2><p class="mut">Use the camera to photograph each page. The app stores the image fingerprint (SHA-256) and a preview; the record is classified and sent to the EDMS.</p><button class="btn primary" data-act="doc.upload">Open camera form</button>';
    if (t === 'inspect' || t === 'cert') {
      var K = U.vals(E.st.contracts).filter(function (k) { return k.status === 'Active' && E.inScope(user, k); }).sort(function (a, b) { return a.id < b.id ? 1 : -1; });
      var key = t === 'inspect' ? 'inspection.submit' : 'certificate.raise';
      return '<h2>' + (t === 'inspect' ? 'Choose a site to inspect' : 'Raise a works certificate') + '</h2>' + K.slice(0, 40).map(function (k) { var p = E.st.projects[k.projectId], li = E.lastInsp(k.id), ok = E.can(key, k, user); return card('<b>' + esc(p.title) + '</b><br><small>' + esc(p.id) + ' &middot; ' + esc(E.st.suppliers[k.supplierId].name) + ' &middot; last inspected ' + (li ? li.progress + '% on ' + UI.date(li.date) : 'never') + '</small><div style="margin-top:.5rem">' + (ok === true ? '<button class="btn primary" data-act="' + key + '" data-id="' + k.id + '">' + (t === 'inspect' ? 'Inspect' : 'Raise certificate') + '</button>' : '<small class="act-off">' + esc(ok) + '</small>') + '</div>'); }).join('');
    }
    if (t === 'track') return '<h2>Track a project</h2><input id="tq" placeholder="Project number, place or constituency" value="' + esc(M.q || '') + '"><div id="tr" style="margin-top:.7rem"></div>' + bindLater(function () { var f = function () { M.q = $('#tq').value; var q = M.q.toLowerCase(); $('#tr').innerHTML = q.length < 2 ? '' : U.vals(E.st.projects).filter(function (p) { return (p.id + ' ' + p.title + ' ' + E.st.constituencies[p.constituencyId].name).toLowerCase().indexOf(q) >= 0; }).slice(0, 20).map(projCard).join('') || '<p class="mut">No match.</p>'; }; $('#tq').oninput = f; f(); });
    if (t === 'pay') return '<h2>Check a payment</h2><input id="pq" placeholder="Bank reference, for example IFMIS-1A2B..."><div id="pr" style="margin-top:.7rem"></div>' + bindLater(function () { $('#pq').oninput = function () { var q = $('#pq').value.trim().toUpperCase(); var p = q.length > 7 && U.vals(E.st.payments).filter(function (x) { return (x.bankRef || '').toUpperCase().indexOf(q) === 0; })[0]; $('#pr').innerHTML = p ? card('<b>' + UI.mwk(p.amount) + '</b> paid on ' + UI.date(p.paidOn) + '<br>to ' + esc(E.st.suppliers[p.supplierId].name) + ' for ' + esc(p.projectId) + '<br>' + (E.verifyRecord('Payment', p.id).ok ? UI.badge('Matches the ledger', 'ok') : UI.badge('Ledger mismatch', 'bad'))) : (q.length > 7 ? '<p class="mut">No payment with that reference.</p>' : ''); }; });
    if (t === 'sms') { var ph = M.phone || '+265 99'; var N = U.vals(E.st.notifications).filter(function (n) { return M.phone && n.to.replace(/\s/g, '') === M.phone.replace(/\s/g, ''); }); return '<h2>My messages</h2><input id="ph" value="' + esc(ph) + '" placeholder="Your phone number"><div style="margin-top:.7rem">' + (N.map(function (n) { return card('<small>' + esc(n.ts.slice(0, 16).replace('T', ' ')) + '</small><br>' + esc(n.text)); }).join('') || '<p class="mut">Enter the number you used when submitting a need or complaint.</p>') + '</div>' + bindLater(function () { $('#ph').onchange = function () { M.phone = $('#ph').value; render(); }; }); }
    if (t === 'ws') { var W = U.vals(E.st.workspaces).filter(function (w) { return w.members.indexOf(user.id) >= 0 || (w.scope === 'community' && E.inScope(user, w)); }); return '<h2>Workspaces</h2>' + W.map(function (w) { var P = U.vals(E.st.posts).filter(function (x) { return x.ws === w.id; }).slice(-3); return card('<b>' + esc(w.title) + '</b>' + P.map(function (x) { return '<div class="post"><div class="meta">' + esc((E.st.users[x.by] || {}).title || x.by) + '</div>' + esc(x.text) + '</div>'; }).join('') + '<button class="btn" data-act="ws.post" data-id="' + w.id + '">Post</button>'); }).join('') || '<p class="mut">No workspace yet.</p>'; }
    if (t === 'jobs') { var J = U.vals(E.st.contracts).filter(function (k) { return k.supplierId === user.scope; }); return '<h2>My contracts</h2>' + J.map(function (k) { var p = E.st.projects[k.projectId]; return card('<b>' + esc(p.title) + '</b><br><small>' + k.id + ' &middot; ' + UI.mwk(k.value) + ' &middot; paid ' + UI.mwk(E.paidOn(k.id)) + '</small><br>' + UI.badge(k.status)); }).join('') || '<p class="mut">No contracts.</p>'; }
    if (t === 'tenders') { var C = U.vals(E.st.cases).filter(function (c) { return c.status === 'Advertised'; }); return '<h2>Open tenders</h2>' + C.map(function (c) { var p = E.st.projects[c.projectId], ok = E.can('case.bid', c, user); return card('<b>' + esc(p.title) + '</b><br><small>' + c.id + ' &middot; ' + esc(c.method) + ' &middot; closes ' + UI.date(c.closing) + '</small><div style="margin-top:.5rem">' + (ok === true ? '<button class="btn primary" data-act="case.bid" data-id="' + c.id + '">Submit sealed bid</button>' : '<small class="act-off">' + esc(ok) + '</small>') + '</div>'); }).join('') || '<p class="mut">No open tenders.</p>'; }
    if (t === 'me') { var i = CDF.Store.info(), cq = CDF.Capture && CDF.Capture.queue ? CDF.Capture.queue().length : 0; return '<div class="card" style="display:flex;gap:.8rem;align-items:center;margin-bottom:.8rem"><span class="avatar">' + esc(initials(user.name)) + '</span><div><b>' + esc(user.name) + '</b><br><small>' + esc(user.title) + '</small></div></div>' +
      card('<dl class="kv"><dt>Data mode</dt><dd>' + esc(i.mode === 'server' ? 'Server' : 'On this device') + '</dd><dt>Network</dt><dd>' + (navigator.onLine === false ? 'Offline' : 'Online') + '</dd><dt>Waiting to sync</dt><dd>' + i.queued + (cq ? ' (+' + cq + ' scans)' : '') + '</dd><dt>Ledger</dt><dd>' + E.st.ledger.length.toLocaleString('en-US') + ' blocks</dd>' + (CDF.Capture && CDF.Capture.ocrStatus ? '<dt>Offline OCR</dt><dd>' + esc(CDF.Capture.ocrStatus()) + '</dd>' : '') + '</dl>') +
      '<p class="mut">Install: in your browser menu choose Add to Home screen. The app then opens without a network; in server mode, work done offline is queued and sent when the phone is back online.</p>' +
      '<button class="btn block primary" id="syncNow">' + ic('sync') + ' Sync now</button><button class="btn block" id="theme">' + ic('sun') + ' ' + (document.body.classList.contains('light') ? 'Dark' : 'Light') + ' theme</button><button class="btn block" id="out">' + ic('swap') + ' Switch user</button>' +
      bindLater(function () { $('#syncNow').onclick = function () { CDF.Store.refresh().then(function () { UI.toast('Up to date'); render(); }, function () { UI.toast('Server not reachable; still offline', false); }); }; $('#theme').onclick = function () { var l = document.body.classList.toggle('light'); try { localStorage.setItem('cdf.mobile.theme', l ? 'light' : 'dark'); } catch (e) { } render(); }; }); }
    return '';
  }
  function projCard(p) { var k = E.contractOf(p.id), li = k && E.lastInsp(k.id); return card('<b>' + esc(p.title) + '</b> ' + UI.badge(p.status) + '<br><small>' + p.id + ' &middot; ' + esc(E.st.constituencies[p.constituencyId].name) + '</small><br>Budget ' + UI.mwk(p.costEstimate) + (k ? '<br>Paid ' + UI.mwk(E.paidOn(k.id)) + (li ? ', progress ' + li.progress + '%' : '') : '') + '<div style="margin-top:.5rem"><button class="btn small" data-act="grievance.create" data-preset=\'' + esc(JSON.stringify({ projectId: p.id, constituencyId: p.constituencyId })) + '\'>Report a problem</button> <a class="btn small" href="index.html#/verify/Project/' + p.id + '">Verify</a></div>'); }
  function bindLater(fn) { M.bind = fn; return ''; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
