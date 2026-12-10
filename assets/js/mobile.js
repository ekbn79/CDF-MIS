/* CDF-LGMIS mobile field app (installable PWA). Same engine, rules and store as the web
   system; screens are tuned for phones: large targets, camera capture, GPS, offline use. */
(function () {
  var CDF = window.CDF, E = CDF.E, UI = CDF.UI, U = E.util, esc = UI.esc, $ = UI.$, $$ = UI.$$;
  var M = { user: null, tab: 'home' };
  var FIELD = ['u-eng', 'u-pmc', 'u-vdc', 'u-citizen', 'u-pos', 'u-rec', 'u-sup', 'u-reg'];
  var TILES = {
    engineer: [['inspect', 'Inspect a site', 'GPS, photo, progress'], ['cert', 'Raise a certificate', 'after a recent inspection'], ['doc', 'Capture a document', 'camera scan to EDMS'], ['track', 'Track a project', 'status and payments']],
    regional: [['inspect', 'Verification visit', 'GPS, photo, progress'], ['track', 'Track a project', ''], ['grv', 'Report a problem', '']],
    pmc: [['tasks', 'Certificates to sign', 'community confirmation'], ['inspect', 'Community monitoring visit', 'GPS and photo'], ['grv', 'Report a problem', ''], ['track', 'Track a project', '']],
    vdc: [['need', 'Submit a community need', 'with location'], ['tasks', 'Rank needs', 'with meeting minutes'], ['ws', 'Community workspace', 'discuss with experts'], ['track', 'Track a project', '']],
    citizen: [['need', 'Suggest a project', ''], ['grv', 'Report a problem', 'anonymous if you prefer'], ['track', 'Track a project', ''], ['sms', 'My messages', 'SMS sent to my number']],
    pos: [['need', 'Register a walk-in need', ''], ['grv', 'Register a complaint', ''], ['doc', 'Scan a document', ''], ['pay', 'Check a payment', 'by bank reference'], ['track', 'Track a project', '']],
    records: [['doc', 'Capture a document', 'camera scan to EDMS'], ['tasks', 'Finalise records', ''], ['track', 'Track a project', '']],
    contractor: [['jobs', 'My contracts', 'progress and payments'], ['tenders', 'Open tenders', 'submit a bid'], ['grv', 'Report a problem', '']]
  };

  function boot() {
    $('#app').innerHTML = '<div class="loading"><div><div class="spin"></div><p id="ldmsg">Starting...</p></div></div>';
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

  function render() {
    var net = navigator.onLine === false ? 'Offline' : 'Online', q = CDF.Store.queued();
    var head = '<header class="topbar"><span class="brand">CDF Field</span><span class="pill">' + net + (CDF.Store.mode === 'server' ? ', server' : ', on device') + (q ? ', ' + q + ' to sync' : '') + '</span><span class="sp"></span>' + (M.user ? '<button id="out">' + esc(M.user.name.split(' ')[0]) + ' &#x21C4;</button>' : '') + '</header>';
    var body = M.user ? screen() : login();
    var nav = M.user ? '<nav class="mnav">' + [['home', 'Home'], ['tasks', 'Tasks'], ['track', 'Track'], ['me', 'Sync']].map(function (t) { var n = t[0] === 'tasks' ? E.inbox(M.user).length : 0; return '<button data-tab="' + t[0] + '" class="' + (M.tab === t[0] ? 'on' : '') + '">' + t[1] + (n ? ' <span class="cnt">' + n + '</span>' : '') + '</button>'; }).join('') + '</nav>' : '';
    document.body.innerHTML = head + '<main class="mmain">' + body + '</main>' + nav + '<div id="toasts" aria-live="polite"></div>';
    var o = $('#out'); if (o) o.onclick = function () { setUser(null); };
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { M.tab = b.getAttribute('data-tab'); render(); }; });
    $$('[data-u]').forEach(function (b) { b.onclick = function () { setUser(b.getAttribute('data-u')); }; });
    $$('[data-act]').forEach(function (b) { b.onclick = function () { UI.openAction(b.getAttribute('data-act'), b.getAttribute('data-id') || null, u(), render, b.getAttribute('data-preset') ? JSON.parse(b.getAttribute('data-preset')) : null); }; });
    $$('[data-go]').forEach(function (b) { b.onclick = function () { M.tab = b.getAttribute('data-go'); M.arg = b.getAttribute('data-arg') || null; render(); }; });
    if (M.bind) { var f = M.bind; M.bind = null; f(); }
  }
  function login() {
    return '<h1>Sign in</h1><p class="mut">Field roles for the Karonga pilot. Simulated data; no password in the prototype.</p><div class="roles">' + FIELD.map(function (id) { var x = E.st.users[id]; return '<button class="role" data-u="' + id + '"><b>' + esc(x.title) + '</b><small>' + esc(x.name) + '</small></button>'; }).join('') + '</div><p style="margin-top:1rem"><a href="index.html">Open the full web system</a> &middot; <a href="ussd.html">USSD simulator</a></p>';
  }
  function card(h) { return '<div class="card" style="margin-bottom:.7rem">' + h + '</div>'; }
  function screen() {
    var t = M.tab, user = M.user;
    if (t === 'home') { var tiles = TILES[user.role] || TILES.citizen; return '<h2>Hello, ' + esc(user.name.split(' ')[0]) + '</h2><p class="mut">' + esc(user.title) + '</p><div class="tiles">' + tiles.map(function (x) { return '<button class="tile" data-go="' + x[0] + '"><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></button>'; }).join('') + '</div>'; }
    if (t === 'tasks') { var it = E.inbox(user); return '<h2>Tasks (' + it.length + ')</h2>' + (it.map(function (i) { var o = E.getObj(i.on, i.id) || {}; var pr = o.projectId && E.st.projects[o.projectId]; return card('<b>' + esc(i.label) + '</b><br><small>' + esc(i.id) + (pr ? ' &middot; ' + esc(pr.title) : o.description ? ' &middot; ' + esc(o.description) : o.title ? ' &middot; ' + esc(o.title) : '') + ' &middot; ' + i.age + ' days</small><div style="margin-top:.5rem"><button class="btn primary" data-act="' + i.key + '" data-id="' + esc(i.id) + '">Open</button></div>'); }).join('') || '<p class="mut">Nothing waiting.</p>'); }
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
    if (t === 'me') { var i = CDF.Store.info(); return '<h2>Sync and device</h2>' + card('<dl class="kv"><dt>Data mode</dt><dd>' + esc(i.mode === 'server' ? 'Server' : 'On this device') + '</dd><dt>Network</dt><dd>' + (navigator.onLine === false ? 'Offline' : 'Online') + '</dd><dt>Waiting to sync</dt><dd>' + i.queued + '</dd><dt>Ledger</dt><dd>' + E.st.ledger.length + ' blocks</dd></dl>') + '<p class="mut">Install: in your browser menu choose Add to Home screen. The app then opens without a network; in server mode, work done offline is queued and sent when the phone is back online.</p><button class="btn" id="syncNow">Sync now</button>' + bindLater(function () { $('#syncNow').onclick = function () { CDF.Store.refresh().then(function () { UI.toast('Up to date'); render(); }, function () { UI.toast('Server not reachable; still offline', false); }); }; }); }
    return '';
  }
  function projCard(p) { var k = E.contractOf(p.id), li = k && E.lastInsp(k.id); return card('<b>' + esc(p.title) + '</b> ' + UI.badge(p.status) + '<br><small>' + p.id + ' &middot; ' + esc(E.st.constituencies[p.constituencyId].name) + '</small><br>Budget ' + UI.mwk(p.costEstimate) + (k ? '<br>Paid ' + UI.mwk(E.paidOn(k.id)) + (li ? ', progress ' + li.progress + '%' : '') : '') + '<div style="margin-top:.5rem"><button class="btn small" data-act="grievance.create" data-preset=\'' + esc(JSON.stringify({ projectId: p.id, constituencyId: p.constituencyId })) + '\'>Report a problem</button> <a class="btn small" href="index.html#/verify/Project/' + p.id + '">Verify</a></div>'); }
  function bindLater(fn) { M.bind = fn; return ''; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
