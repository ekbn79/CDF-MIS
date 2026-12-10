/* Data store. Two interchangeable back ends behind one interface:
   - local:  the simulated database is rebuilt in the browser from a fixed seed, and only the
             changes the tester makes are kept in localStorage (shared by web, mobile and USSD
             pages on the same site, so a USSD complaint appears on the web dashboard).
   - server: the PHP API (Apache, XAMPP, Docker or Linux server) keeps every record and the
             hash-chained ledger in SQLite; the server re-checks every new ledger block. */
(function (root) {
  var CDF = root.CDF, E = CDF.E, KEY = 'cdf-lgmis.v1', QKEY = 'cdf-lgmis.queue';
  var S = CDF.Store = { mode: 'local', version: 0, online: true, listeners: [], lastError: '' };
  var ls = (function () { try { var t = '__t'; root.localStorage.setItem(t, t); root.localStorage.removeItem(t); return root.localStorage; } catch (e) { var m = {}; return { getItem: function (k) { return m[k] || null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } }; } })();
  S.persistent = ls !== null && (function () { try { return !!root.localStorage; } catch (e) { return false; } })();
  function cfg() { return root.CDF_CONFIG || {}; }
  function api(r) { return (cfg().apiBase || 'api/index.php') + '?r=' + r; }
  function getJSON(r, ms) {
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest(), done = false; x.open('GET', api(r)); x.timeout = ms || 20000;
      x.onload = function () { done = true; try { var j = JSON.parse(x.responseText); x.status < 300 ? ok(j) : no(Object.assign(new Error(j.error || ('HTTP ' + x.status)), { status: x.status })); } catch (e) { no(new Error('Not the CDF API')); } };
      x.onerror = x.ontimeout = function () { if (!done) no(new Error('Server not reachable')); }; x.send();
    });
  }
  function postJSON(r, body) {
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest(); x.open('POST', api(r)); x.setRequestHeader('Content-Type', 'application/json'); x.timeout = 60000;
      x.onload = function () { var j = {}; try { j = JSON.parse(x.responseText); } catch (e) { } x.status < 300 ? ok(j) : no(Object.assign(new Error(j.error || ('HTTP ' + x.status)), { status: x.status, body: j })); };
      x.onerror = x.ontimeout = function () { no(Object.assign(new Error('Server not reachable'), { status: 0 })); }; x.send(JSON.stringify(body));
    });
  }
  function readLocal() { try { return JSON.parse(ls.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function writeLocal(o) { try { ls.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { S.lastError = 'Browser storage is full: export your data and reset.'; return false; } }
  function iso() { return E.util.iso(new Date()); }

  /* ---------- local mode ---------- */
  function loadLocal() {
    var L = readLocal();
    if (!L || !L.seedDate) { L = { seedDate: iso(), delta: {}, tail: [], base: null }; }
    var st = CDF.build(L.seedDate);
    if (L.base === null || L.base === undefined) L.base = st.ledger.length;
    Object.keys(L.delta).forEach(function (k) { var i = k.indexOf('/'), c = k.slice(0, i), id = k.slice(i + 1); if (!st[c]) st[c] = {}; st[c][id] = L.delta[k]; });
    st.ledger = st.ledger.slice(0, L.base).concat(L.tail || []);
    E.load(st); E.seq = {}; S.local = L; writeLocal(L);
  }
  function saveLocal(d) {
    var L = S.local; d.records.forEach(function (r) { L.delta[r.coll + '/' + r.id] = r.rec; });
    L.tail = E.st.ledger.slice(L.base); writeLocal(L);
  }

  /* ---------- server mode ---------- */
  function fromServer(j) {
    var st = { meta: {}, ledger: j.ledger || [] };
    ['regions', 'councils', 'constituencies', 'wards', 'designs', 'suppliers', 'persons', 'users', 'needs', 'projects', 'appraisals', 'cases', 'bids', 'contracts', 'inspections', 'certificates', 'payments', 'releases', 'documents', 'workspaces', 'posts', 'grievances', 'notifications', 'psip', 'revenue', 'transfers', 'beneficiaries', 'flagReviews', 'audit'].concat(Object.keys(j.records || {}).filter(function (c) { return c[0] !== '_'; })).forEach(function (c) { st[c] = (j.records && j.records[c]) || {}; });
    if (j.records && j.records._meta && j.records._meta.meta) st.meta = j.records._meta.meta;
    E.load(st); E.seq = {}; S.version = j.version;
  }
  function uploadAll(progress) {
    var st = E.st, recs = [];
    Object.keys(st).forEach(function (c) { if (c === 'ledger') return; if (c === 'meta') { recs.push({ coll: '_meta', id: 'meta', rec: st.meta }); return; } Object.keys(st[c]).forEach(function (id) { recs.push({ coll: c, id: id, rec: st[c][id] }); }); });
    var chunks = [], i; for (i = 0; i < recs.length; i += 1500) chunks.push({ records: recs.slice(i, i + 1500), blocks: [] });
    for (i = 0; i < st.ledger.length; i += 1500) chunks.push({ records: [], blocks: st.ledger.slice(i, i + 1500) });
    var n = 0;
    return chunks.reduce(function (p, ch) { return p.then(function () { ch.init = true; return postJSON('sync', ch).then(function () { n++; progress && progress('Uploading simulated data to the server ' + Math.round(n / chunks.length * 100) + '%'); }); }); }, Promise.resolve())
      .then(function () { return postJSON('init_done', {}); }).then(function (j) { S.version = j.version; });
  }
  function loadServer(progress) {
    return getJSON('state', 60000).then(function (j) {
      if (j.initialised) { fromServer(j); return; }
      progress && progress('Server database is empty: generating simulated data');
      var st = CDF.build(iso()); E.load(st); E.seq = {};
      return uploadAll(progress);
    });
  }
  function queue() { try { return JSON.parse(ls.getItem(QKEY) || '[]'); } catch (e) { return []; } }
  function flushQueue() {
    var q = queue(); if (!q.length) return Promise.resolve(0);
    ls.setItem(QKEY, '[]'); var n = 0;
    return q.reduce(function (p, a) { return p.then(function () { return S.run(a.key, a.id, a.f, E.st.users[a.user] || null, true).then(function (r) { if (r.ok) n++; }); }); }, Promise.resolve()).then(function () { return n; });
  }

  /* ---------- public interface ---------- */
  S.init = function (progress) {
    var m = cfg().mode || 'auto';
    if (/[?&]mode=(local|server)/.test(root.location ? root.location.search : '')) m = root.location.search.match(/mode=(local|server)/)[1];
    var useLocal = function () { S.mode = 'local'; progress && progress('Building the simulated national database in your browser'); return new Promise(function (ok) { setTimeout(function () { loadLocal(); ok(); }, 30); }); };
    var start = m === 'local' || (root.location && root.location.protocol === 'file:') ? useLocal()
      : getJSON('health', m === 'server' ? 15000 : 2500).then(function (h) { if (!h || !h.ok) throw new Error('bad health'); S.mode = 'server'; S.server = h; progress && progress('Connected to ' + (h.name || 'server') + ': loading data'); return loadServer(progress).then(flushQueue); })
        .catch(function (e) { if (m === 'server') { S.online = false; S.lastError = 'Server mode is set but the API did not answer: ' + e.message + '. Running on local data until it is back.'; } return useLocal(); });
    return start.then(function () {
      if (root.addEventListener) root.addEventListener('storage', function (ev) { if (S.mode === 'local' && ev.key === KEY) { loadLocal(); S.emit('external'); } });
      if (root.addEventListener) root.addEventListener('online', function () { if (S.mode === 'server') S.refresh().then(flushQueue).then(function () { S.emit('external'); }); });
      return S;
    });
  };
  /* Perform a workflow action and persist it. Returns a Promise of {ok, msg}. */
  S.run = function (key, id, f, user, replay) {
    var r = E.perform(key, id, f, user);
    if (!r.ok) return Promise.resolve(r);
    var d = E.takeDirty();
    if (S.mode === 'local') { saveLocal(d); S.emit('change', r); return Promise.resolve(r); }
    return postJSON('sync', { version: S.version, records: d.records, blocks: d.blocks }).then(function (j) { S.version = j.version; S.online = true; S.emit('change', r); return r; })
      .catch(function (e) {
        if (e.status === 409 && !replay) { return S.refresh().then(function () { return S.run(key, id, f, user, true); }); }
        if (e.status === 0) { var q = queue(); q.push({ key: key, id: id, f: f, user: user ? user.id : null, at: new Date().toISOString() }); ls.setItem(QKEY, JSON.stringify(q)); S.online = false; S.emit('change', r); r.msg += ' (saved offline; will sync when the server is reachable)'; return r; }
        return S.refresh().then(function () { return { ok: false, msg: 'Server rejected the change: ' + e.message }; });
      });
  };
  S.refresh = function () { return S.mode === 'server' ? getJSON('state', 60000).then(fromServer) : Promise.resolve(loadLocal()); };
  S.queued = function () { return queue().length; };
  S.reset = function (token) {
    if (S.mode === 'local') { ls.removeItem(KEY); loadLocal(); S.emit('reset'); return Promise.resolve(); }
    return postJSON('reset', { token: token }).then(function () { return loadServer(); }).then(function () { S.emit('reset'); });
  };
  S.serverVerify = function () { return S.mode === 'server' ? getJSON('verify') : Promise.resolve(null); };
  S.exportJSON = function () { return JSON.stringify({ exported: new Date().toISOString(), mode: S.mode, state: E.st }); };
  S.on = function (fn) { S.listeners.push(fn); };
  S.emit = function (what, r) { S.listeners.forEach(function (fn) { try { fn(what, r); } catch (e) { if (root.console) console.error(e); } }); };
  S.info = function () { return { mode: S.mode, version: S.version, persistent: S.persistent, queued: S.queued(), changes: S.local ? Object.keys(S.local.delta).length : null, seedDate: S.local ? S.local.seedDate : (E.st.meta || {}).seededOn, error: S.lastError }; };
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
