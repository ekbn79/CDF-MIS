/* Data capture screens shared by the web system and the mobile field app:
   - web forms built from the form templates in forms.js,
   - printable paper forms,
   - scan-to-capture: photograph a filled paper form, read it with OCR, review and confirm,
   - an offline queue of scans waiting to be read,
   - CSV import with a per-row result.
   OCR runs on the device with the bundled Tesseract.js (assets/vendor/tesseract), or on the
   server in server mode when the server has the tesseract command. No third-party service. */
(function (root) {
  var CDF = root.CDF, E = CDF.E, UI = CDF.UI, F = CDF.Forms, U = E.util, esc = UI.esc, $ = UI.$, $$ = UI.$$;
  function cfg() { return (root.CDF_CONFIG && root.CDF_CONFIG.ocr) || {}; }

  /* ================= OCR ================= */
  var OCR = CDF.OCR = { samples: {}, worker: null, loading: null, status: 'not loaded', lastEngine: '' };
  function abs(p) { try { return new URL(p, root.location.href).href; } catch (e) { return p; } }
  function loadScript(src) { return new Promise(function (ok, no) { if (root.Tesseract) return ok(); var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('OCR engine files not reachable')); }; document.head.appendChild(s); }); }
  OCR.progress = null;
  /* Load the on-device engine once; later scans reuse the worker. Also used by Prepare for offline. */
  OCR.ready = function () {
    if (OCR.worker) return Promise.resolve(OCR.worker);
    if (OCR.loading) return OCR.loading;
    var base = abs((cfg().vendorPath || 'assets/vendor/tesseract/').replace(/\/?$/, '/'));
    OCR.status = 'loading';
    OCR.loading = loadScript(base + 'tesseract.min.js').then(function () {
      return root.Tesseract.createWorker(cfg().languages || 'eng', 1, { workerPath: base + 'worker.min.js', corePath: base + 'core', langPath: base + 'lang', gzip: true, logger: function (m) { if (OCR.progress) OCR.progress(m); } });
    }).then(function (w) { OCR.worker = w; OCR.status = 'ready'; OCR.loading = null; try { localStorage.setItem('cdf.ocr.ready', '1'); } catch (e) { } return w; },
      function (e) { OCR.loading = null; OCR.status = 'unavailable'; throw e; });
    return OCR.loading;
  };
  function viaServer(dataURL) {
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest(); x.open('POST', ((root.CDF_CONFIG || {}).apiBase || 'api/index.php') + '?r=ocr'); x.setRequestHeader('Content-Type', 'application/json'); x.timeout = 90000;
      x.onload = function () { var j = {}; try { j = JSON.parse(x.responseText); } catch (e) { } if (x.status < 300 && j.text !== undefined) ok({ text: j.text, engine: j.engine || 'Server OCR' }); else no(new Error(j.error || 'Server OCR not available')); };
      x.onerror = x.ontimeout = function () { no(new Error('Server not reachable')); }; x.send(JSON.stringify({ image: dataURL }));
    });
  }
  /* Read the text on an image (data URL). Order: server (server mode, if it has OCR), then the
     on-device engine, then the demo registry for generated sample forms. config ocr.engine can be
     "auto", "device", "server" or "simulate". */
  OCR.recognize = function (dataURL, sha) {
    var mode = cfg().engine || 'auto', sim = function () { var t = OCR.samples[sha]; return t ? Promise.resolve({ text: t, engine: 'Simulated OCR (demo sample)' }) : Promise.reject(new Error('OCR is not available on this device right now')); };
    if (mode === 'simulate') return sim();
    var device = function () { return OCR.ready().then(function (w) { return w.recognize(dataURL); }).then(function (r) { return { text: r.data.text, confidence: Math.round(r.data.confidence), engine: 'Tesseract on this device' }; }); };
    var chain = (mode === 'server' || (mode === 'auto' && CDF.Store.mode === 'server' && cfg().server !== false)) ? viaServer(dataURL).catch(function (e) { if (mode === 'server') throw e; return device(); }) : device();
    if (mode === 'auto') chain = chain.catch(function (e) { return sim().catch(function () { throw e; }); });
    return chain.then(function (r) { OCR.lastEngine = r.engine; return r; });
  };

  /* ================= images ================= */
  function loadImg(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('Not an image')); }; i.src = src; }); }
  function fileToDataURL(file) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(file); }); }
  /* Scale a photo for OCR and storage: at most maxW pixels wide, greyscale JPEG. */
  function prepare(dataURL, maxW) {
    return loadImg(dataURL).then(function (img) {
      var s = Math.min(1, (maxW || 1800) / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.filter = 'grayscale(1) contrast(1.15)'; g.drawImage(img, 0, 0, c.width, c.height);
      var t = document.createElement('canvas'), ts = 96 / Math.max(c.width, c.height); t.width = Math.round(c.width * ts); t.height = Math.round(c.height * ts); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      return { image: c.toDataURL('image/jpeg', 0.8), thumb: t.toDataURL('image/jpeg', 0.6) };
    });
  }
  /* Draw a filled demo form as a photo-like image, so testers can try scanning without paper. */
  OCR.sampleImage = function (code, user) {
    var lines = F.paperLines(code, F.sample(code, user)), c = document.createElement('canvas'); c.width = 1400; c.height = 140 + lines.length * 74;
    var g = c.getContext('2d'); g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#111';
    lines.forEach(function (l, i) { g.font = (i < 2 ? 'bold ' : '') + '34px Arial, Helvetica, sans-serif'; g.fillText(l, 60, 90 + i * 74); });
    g.strokeStyle = '#888'; g.lineWidth = 1; for (var i = 3; i < lines.length + 1; i++) { g.beginPath(); g.moveTo(60, 104 + i * 74 - 74); g.lineTo(1340, 104 + i * 74 - 74); g.stroke(); }
    var url = c.toDataURL('image/jpeg', 0.9), sha = root.sha256(url); OCR.samples[sha] = lines.join('\n');
    return { dataURL: url, sha256: sha, name: code + '-sample.jpg', size: Math.round(url.length * 0.75) };
  };

  /* ================= scan queue (offline) ================= */
  var QK = 'cdf-lgmis.scans', Cap = CDF.Capture = {};
  Cap.queue = function () { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch (e) { return []; } };
  function saveQueue(q) { try { localStorage.setItem(QK, JSON.stringify(q)); return true; } catch (e) { UI.toast('Device storage is full: read or delete waiting scans', false); return false; } }
  Cap.enqueue = function (scan, user) { var q = Cap.queue(); if (q.some(function (x) { return x.sha256 === scan.sha256; })) return; q.push({ id: 'SCAN-' + Date.now().toString(36).toUpperCase(), at: new Date().toISOString(), code: scan.code || '', user: user ? user.id : '', name: scan.name, sha256: scan.sha256, size: scan.size, image: scan.image, thumb: scan.thumb }); saveQueue(q); };
  Cap.dequeue = function (id) { saveQueue(Cap.queue().filter(function (x) { return x.id !== id; })); };

  /* ================= web form ================= */
  function refOptions(fd, user) {
    var st = E.st, out = [];
    if (fd.ref === 'project') out = U.vals(st.projects).filter(function (p) { return E.inScope(user, p); }).slice(-400).map(function (p) { return [p.id, p.title]; });
    if (fd.ref === 'activeContract') out = U.vals(st.contracts).filter(function (k) { return k.status === 'Active' && E.inScope(user, k); }).map(function (k) { return [k.projectId, k.id + ' ' + (st.projects[k.projectId] || {}).title]; });
    if (fd.ref === 'approvedCertificate') out = U.vals(st.certificates).filter(function (c) { return c.status === 'Approved' && E.inScope(user, c); }).map(function (c) { return [c.id, c.projectId + ' ' + UI.mwk(c.amount)]; });
    return out;
  }
  function inputHTML(fd, v, issue, user, st) {
    var id = 'cf_' + fd.k, req = fd.req ? ' <span class="req" title="required">*</span>' : '', cls = issue ? ' bad' : st === 'ok' ? ' good' : '';
    var lab = '<label for="' + id + '">' + esc(fd.l) + req + (st === 'ok' ? ' <span class="badge ok">read</span>' : issue ? ' <span class="badge ' + (issue === 'required' ? 'bad' : 'warn') + '">' + esc(issue === 'required' ? 'missing' : 'check') + '</span>' : '') + '</label>';
    var h, val = v === undefined || v === null ? '' : v;
    if (fd.t === 'yesno') return '<div class="field' + cls + '"><label class="check"><input type="checkbox" name="' + fd.k + '"' + (val === true ? ' checked' : '') + '> ' + esc(fd.l) + '</label></div>';
    if (fd.t === 'constituency') h = '<select id="' + id + '" name="' + fd.k + '"><option value="">Choose...</option>' + UI.consOptions(val || UI.defaultCons(user), user) + '</select>';
    else if (fd.t === 'choice') h = '<select id="' + id + '" name="' + fd.k + '"><option value="">Choose...</option>' + fd.o.map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    else if (fd.t === 'design') h = '<select id="' + id + '" name="' + fd.k + '"><option value="">Choose...</option>' + U.vals(E.st.designs).map(function (d) { return '<option value="' + d.id + '"' + (d.id === val ? ' selected' : '') + '>' + esc(d.name + ' (' + UI.mwk(d.unitCost) + ')') + '</option>'; }).join('') + '</select>';
    else if (fd.t === 'text' && fd.lines > 1) h = '<textarea id="' + id + '" name="' + fd.k + '" rows="' + (fd.lines + 1) + '">' + esc(val) + '</textarea>';
    else if (fd.t === 'ref') { var o = refOptions(fd, user); h = '<input id="' + id + '" name="' + fd.k + '" value="' + esc(val) + '" list="' + id + '_l" autocomplete="off"><datalist id="' + id + '_l">' + o.slice(0, 300).map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>'; }).join('') + '</datalist>'; }
    else h = '<input id="' + id + '" name="' + fd.k + '" value="' + esc(val) + '"' + (fd.t === 'number' || fd.t === 'money' ? ' inputmode="decimal"' : fd.t === 'phone' ? ' inputmode="tel"' : '') + '>';
    return '<div class="field' + cls + '">' + lab + h + (issue && issue !== 'required' ? '<small class="hint warn-t">' + esc(issue) + '</small>' : fd.hint ? '<small class="hint">' + esc(fd.hint) + '</small>' : '') + '</div>';
  }
  /* Open a capture form. opts: {values, status, issues, scan, after, channel} */
  Cap.openForm = function (code, user, opts) {
    opts = opts || {}; var tpl = F.byCode(code), vals = opts.values || {}, issues = opts.issues || {}, status = opts.status || {};
    var a = E.actions[tpl.action]; if (user && a.roles.indexOf(user.role) < 0 && a.roles.indexOf('*') < 0) { UI.toast('Your role (' + user.role + ') cannot capture this form', false); return; }
    var scan = opts.scan, geo = tpl.fields.some(function (x) { return x.k === 'lat'; });
    var head = scan ? '<div class="scanhead"><img src="' + (scan.thumb || scan.image) + '" alt="Scanned form" data-zoom><div><b>Read by ' + esc(scan.engine || 'OCR') + '</b><br><small>' + (scan.score !== undefined ? scan.score + '% of written fields read cleanly. ' : '') + (opts.intro ? esc(opts.intro) + ' ' : '') + 'Check every field against the paper, correct anything marked, then confirm. The scanned page is kept in the EDMS as evidence.</small></div></div>' : '<p class="mut">' + esc(tpl.code) + ' &middot; for ' + esc(tpl.who) + '. Fields marked * are required. The same rules apply as on paper and mobile.</p>';
    var m = UI.modal(tpl.code + ' ' + tpl.title + (scan ? ': review scan' : ''), head + '<form id="capform">' + tpl.fields.map(function (fd) { return inputHTML(fd, vals[fd.k], issues[fd.k], user, status[fd.k]); }).join('') + (geo ? '<button type="button" class="btn small" data-gps>Use my GPS location</button>' : '') +
      (scan && scan.text ? '<details class="ocrtext"><summary>Text read from the page</summary><pre>' + esc(scan.text) + '</pre></details>' : '') +
      '<div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">' + (scan ? 'Confirm and save' : 'Save') + '</button></div></form>');
    var z = m.querySelector('[data-zoom]'); if (z) z.onclick = function () { var w = root.open(); if (w) w.document.write('<img src="' + scan.image + '" style="max-width:100%">'); };
    var gb = m.querySelector('[data-gps]'); if (gb) gb.onclick = function () { UI.gps(function (p) { if (!p) { UI.toast('Location not available here; type the coordinates', false); return; } m.querySelector('[name=lat]').value = p.lat.toFixed(6); m.querySelector('[name=lng]').value = p.lng.toFixed(6); UI.toast('GPS fix added'); }); };
    m.querySelector('form').onsubmit = function (e) {
      e.preventDefault(); var btn = m.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Saving...';
      var raw = {}; $$('input,select,textarea', e.target).forEach(function (el) { if (el.name) raw[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
      var extra = scan && tpl.action === 'doc.upload' ? { sha256: scan.sha256, fileName: scan.name, size: scan.size, thumb: scan.thumb, ocrText: (scan.text || '').slice(0, 4000), pageHashes: scan.pageHashes || [scan.sha256], pages: (scan.pageHashes || [1]).length } : null;
      F.submit(code, raw, user, CDF.Store.run, { channel: opts.channel || (scan ? 'Scanned paper form' : (user && user.channel === 'Mobile app' ? 'Mobile app' : 'Web form')), extra: extra }).then(function (r) {
        if (!r.ok) { UI.toast(r.msg, false); btn.disabled = false; btn.textContent = scan ? 'Confirm and save' : 'Save'; if (r.issues) Object.keys(r.issues).forEach(function (k) { var el = m.querySelector('[name="' + k + '"]'); if (el) { el.closest('.field').classList.add('bad'); } }); return; }
        var done = function (msg) { UI.toast(msg, true); UI.closeModal(); if (scan && scan.queueId) Cap.dequeue(scan.queueId); if (opts.after) opts.after(r); };
        if (scan && tpl.action !== 'doc.upload' && E.can('doc.upload', null, user) === true) {
          CDF.Store.run('doc.upload', null, { title: 'Paper form ' + tpl.code + ' ' + tpl.title + ': ' + (r.msg.match(/[A-Z]+-[A-Z0-9-]*\d+/) || [r.objId || ''])[0], recordClass: tpl.recordClass, projectId: r.projectId || '', sha256: scan.sha256, fileName: scan.name, size: scan.size, thumb: scan.thumb, ocrText: (scan.text || '').slice(0, 4000), channel: 'Scanned paper form' }, user)
            .then(function (d) { done(r.msg + (d.ok ? '. Paper form filed as ' + (d.msg.match(/DOC-\d+/) || [''])[0] : '')); });
        } else done(r.msg);
      });
    };
    return m;
  };

  /* ================= scan dialog ================= */
  Cap.scan = function (user, opts) {
    if (typeof opts === 'function') opts = { after: opts }; opts = opts || {}; var forms = F.forUser(user);
    var m = UI.modal('Scan a paper form', '<p class="mut">Lay the form flat in good light and photograph the whole page. The app reads the form number and every numbered field, then shows them for you to check before anything is saved.</p>' +
      '<div class="field"><label for="scForm">Form</label><select id="scForm"><option value="">Detect from the page</option>' + forms.map(function (t) { return '<option value="' + t.code + '"' + (t.code === opts.code ? ' selected' : '') + '>' + esc(t.code + ' ' + t.title) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="scFile">Photo or scan of the page</label><input id="scFile" type="file" accept="image/*" capture="environment"></div>' +
      '<p><button type="button" class="btn small" id="scSample">No paper form? Use a filled sample (demo)</button></p><div id="scOut"></div>');
    var out = m.querySelector('#scOut');
    var go = function (scan) {
      var code = m.querySelector('#scForm').value || '';
      out.innerHTML = '<div class="scanhead"><img src="' + scan.thumb + '" alt=""><div><b>Reading the form...</b><br><small id="scProg">Starting the OCR engine</small><div class="prog"><span id="scBar"></span></div></div></div>';
      OCR.progress = function (p) { var el = $('#scProg'), b = $('#scBar'); if (el) el.textContent = (p.status || '') + (p.progress ? ' ' + Math.round(p.progress * 100) + '%' : ''); if (b) b.style.width = Math.round((p.progress || 0) * 100) + '%'; };
      Cap.readScan(scan, code, user, opts, function (err) {
        out.innerHTML = '<div class="alert warn"><b>The form could not be read now.</b> ' + esc(err.message) + '</div><div class="form-actions"><button class="btn" id="scType">Type it in from the photo</button><button class="btn primary" id="scSave">Save scan and read later</button></div>';
        m.querySelector('#scSave').onclick = function () { scan.code = code; Cap.enqueue(scan, user); UI.closeModal(); UI.toast('Scan saved on this device. Open Scans waiting to read it when the OCR engine is available.'); if (opts.after) opts.after(); };
        m.querySelector('#scType').onclick = function () { if (!code) { UI.toast('Choose the form first', false); return; } Cap.openForm(code, user, { scan: scan, after: opts.after }); };
      });
    };
    m.querySelector('#scFile').onchange = function (e) {
      var file = e.target.files && e.target.files[0]; if (!file) return;
      Promise.all([UI.fileInfo(file), fileToDataURL(file).then(function (u) { return prepare(u); })]).then(function (x) { go({ name: file.name, size: file.size, sha256: x[0].sha256, image: x[1].image, thumb: x[1].thumb }); }).catch(function (er) { UI.toast(er.message, false); });
    };
    m.querySelector('#scSample').onclick = function () {
      var code = m.querySelector('#scForm').value || (forms[0] && forms[0].code); if (!code) return; m.querySelector('#scForm').value = code;
      var s = OCR.sampleImage(code, user); prepare(s.dataURL).then(function (p) { go({ name: s.name, size: s.size, sha256: s.sha256, image: s.dataURL, thumb: p.thumb, sample: true }); });
    };
    return m;
  };
  /* OCR + parse + open the review form. onFail(err) when no OCR engine could read it. */
  Cap.readScan = function (scan, code, user, opts, onFail) {
    opts = opts || {};
    return OCR.recognize(scan.image, scan.sha256).then(function (r) {
      var p = F.read(r.text, code || null);
      if (!p.code) { onFail(new Error(p.error)); return; }
      if (!F.forUser(user).some(function (t) { return t.code === p.code; })) { onFail(new Error('This page is form ' + p.code + ', which your role cannot capture.')); return; }
      scan.text = r.text; scan.engine = r.engine; scan.score = p.score; scan.code = p.code;
      var values = {}; F.byCode(p.code).fields.forEach(function (fd) { values[fd.k] = p.vals[fd.k] !== undefined ? p.vals[fd.k] : p.raw[fd.k]; });
      Cap.openForm(p.code, user, { values: values, issues: p.issues, status: p.status, scan: scan, after: opts.after });
    }, onFail);
  };

  /* ================= paper forms ================= */
  Cap.paperHTML = function (code, values) {
    var tpl = F.byCode(code); values = values || {};
    var rows = tpl.fields.map(function (fd, i) {
      var v = values[fd.k] === undefined ? '' : String(values[fd.k]);
      var lab = '<span class="lab">' + (i + 1) + '. ' + esc(fd.l) + (fd.req ? ' *' : '') + (fd.hint ? ' <i>(' + esc(fd.hint) + ')</i>' : '') + ':</span>';
      if (fd.t === 'choice' || fd.t === 'yesno') { var o = fd.t === 'yesno' ? ['Yes', 'No'] : fd.o; return '<div class="row">' + lab + '<span class="opts">' + o.map(function (x) { return '<span>[' + (v && (v === x || (fd.t === 'yesno' && v.charAt(0).toLowerCase() === x.charAt(0).toLowerCase())) ? 'X' : '&nbsp;&nbsp;') + '] ' + esc(x) + '</span>'; }).join(' ') + '</span></div>'; }
      var parts = [v], n = fd.lines || 1;
      if (n > 1 && v.length > 30) { var w = v.split(' '), per = Math.ceil(w.length / n); parts = []; for (var j = 0; j < n; j++) parts.push(w.slice(j * per, (j + 1) * per).join(' ')); }
      return '<div class="row">' + lab + '<span class="ans">' + esc(parts[0]) + '</span></div>' + parts.slice(1).concat(new Array(Math.max(0, n - parts.length)).fill('')).map(function (x) { return '<div class="row"><span class="ans">' + esc(x) + '</span></div>'; }).join('');
    }).join('');
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(tpl.code + ' ' + tpl.title) + '</title><style>@page{size:A4;margin:14mm}body{font:14pt Arial,Helvetica,sans-serif;color:#000;margin:0;background:#fff}h1{font-size:17pt;margin:0}h2{font-size:16pt;margin:.2em 0 .5em}.top{border-bottom:3px solid #000;padding-bottom:6px;margin-bottom:8px}.code{float:right;font:bold 20pt Arial;border:3px solid #000;padding:2px 10px}.ins{font-size:10.5pt;margin:0 0 10px}.row{display:flex;align-items:baseline;gap:8px;min-height:40px;margin:0 0 6px;page-break-inside:avoid}.lab{font-weight:bold;white-space:nowrap}.lab i{font-weight:normal;font-size:10pt}.ans{flex:1;border-bottom:1.5px solid #666;min-height:30px;font:bold 16pt "Courier New",monospace;padding-left:6px}.opts span{display:inline-block;margin:0 10px 0 0;white-space:nowrap}.opts{display:flex;flex-wrap:wrap}.foot{margin-top:16px;border-top:1px solid #000;padding-top:6px;font-size:10.5pt}</style></head><body>' +
      '<div class="top"><span class="code">FORM ' + esc(tpl.code) + '</span><h1>GOVERNMENT OF MALAWI - CDF-LGMIS</h1><h2>' + esc(tpl.title.toUpperCase()) + '</h2></div>' +
      '<p class="ins">Write in CAPITAL LETTERS on the line after each label, one answer per numbered line. Mark one box with an X. Fields marked * are required. Then photograph the whole page with the CDF Field app or hand it to a Point of Service operator.</p>' + rows +
      '<div class="foot">Name and signature: ______________________ Date: ____________<br>Office use: captured by ______________ record number ______________</div></body></html>';
  };
  Cap.print = function (code) {
    var html = Cap.paperHTML(code), f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    f.onload = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { UI.download(code + '.html', html, 'text/html'); } setTimeout(function () { f.remove(); }, 60000); };
    f.srcdoc = html;
  };

  /* ================= CSV import ================= */
  Cap.importDialog = function (code, user, after) {
    var tpl = F.byCode(code);
    var m = UI.modal('Import ' + tpl.code + ' ' + tpl.title + ' from CSV', '<p class="mut">The first row holds column names: the field keys from the CSV template, or the labels on the form. Each row is checked by the same rules as a web form; rows that fail are listed and nothing else is skipped.</p><div class="field"><label for="csvF">CSV file</label><input id="csvF" type="file" accept=".csv,text/csv"></div><div class="field"><label for="csvT">Or paste CSV text</label><textarea id="csvT" rows="5" style="font-family:monospace"></textarea></div><div class="form-actions"><button class="btn" id="csvTpl">Download template</button><button class="btn primary" id="csvGo">Import</button></div><div id="csvOut"></div>');
    m.querySelector('#csvTpl').onclick = function () { UI.download(tpl.code + '-template.csv', UI.csv(F.csvTemplate(code, user))); };
    m.querySelector('#csvF').onchange = function (e) { var f = e.target.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { m.querySelector('#csvT').value = r.result; }; r.readAsText(f); };
    m.querySelector('#csvGo').onclick = function () {
      var out = m.querySelector('#csvOut'), b = m.querySelector('#csvGo'); b.disabled = true; out.innerHTML = '<p class="mut">Importing...</p>';
      F.importCSV(code, m.querySelector('#csvT').value, user, CDF.Store.run, function (x) { out.innerHTML = '<p class="mut">Row ' + x.row + ': ' + esc(x.msg) + '</p>'; }).then(function (res) {
        b.disabled = false;
        out.innerHTML = res.error ? '<div class="alert warn">' + esc(res.error) + '</div>' : '<div class="alert ' + (res.failed ? 'warn' : 'ok') + '">' + res.done + ' rows saved, ' + res.failed + ' rows need correction' + (res.unknown && res.unknown.length ? '. Ignored columns: ' + esc(res.unknown.join(', ')) : '') + '</div><table><thead><tr><th>Row</th><th>Result</th></tr></thead><tbody>' + res.results.map(function (x) { return '<tr><td>' + x.row + '</td><td>' + UI.badge(x.ok ? 'Saved' : 'Rejected') + ' ' + esc(x.msg) + '</td></tr>'; }).join('') + '</tbody></table>';
        out.insertAdjacentHTML('beforeend', '<div class="form-actions"><button class="btn primary" id="csvDone">Done</button></div>');
        out.querySelector('#csvDone').onclick = function () { UI.closeModal(); if (res.done && after) after(); };
      });
    };
  };

  /* ================= page content (web page and mobile screen) ================= */
  Cap.ocrStatus = function () {
    var mode = cfg().engine || 'auto', ready = OCR.worker || (function () { try { return localStorage.getItem('cdf.ocr.ready') === '1'; } catch (e) { return false; } })();
    if (mode === 'simulate') return 'Simulated OCR (demo samples only)';
    return (CDF.Store.mode === 'server' && mode !== 'device' ? 'Server OCR when available, otherwise ' : '') + 'Tesseract on this device' + (ready ? ' (ready, works offline)' : ' (loads on first scan, about 6 MB)');
  };
  Cap.queueHTML = function (user) {
    var q = Cap.queue().filter(function (x) { return !user || !x.user || x.user === user.id; });
    if (!q.length) return '<p class="mut">No scans waiting.</p>';
    return q.map(function (x) { return '<div class="scanq"><img src="' + x.thumb + '" alt=""><div><b>' + esc(x.code || 'Form not chosen') + '</b><br><small>' + esc(x.name) + ' &middot; ' + esc(x.at.slice(0, 16).replace('T', ' ')) + '</small><div class="toolbar"><button class="btn small primary" data-scanread="' + x.id + '">Read now</button><button class="btn small" data-scandel="' + x.id + '">Delete</button></div></div></div>'; }).join('');
  };
  Cap.bindQueue = function (rootEl, user, after) {
    $$('[data-scanread]', rootEl).forEach(function (b) { b.onclick = function () { var x = Cap.queue().filter(function (s) { return s.id === b.getAttribute('data-scanread'); })[0]; if (!x) return; b.disabled = true; b.textContent = 'Reading...'; x.queueId = x.id; Cap.readScan(x, x.code, user, { after: after }, function (e) { b.disabled = false; b.textContent = 'Read now'; UI.toast(e.message, false); }); }; });
    $$('[data-scandel]', rootEl).forEach(function (b) { b.onclick = function () { Cap.dequeue(b.getAttribute('data-scandel')); if (after) after(); }; });
  };
  /* Bind the capture buttons inside an element: data-capform, data-capscan, data-capprint, data-capcsv, data-capprep */
  Cap.bind = function (rootEl, user, after) {
    $$('[data-capform]', rootEl).forEach(function (b) { b.onclick = function () { Cap.openForm(b.getAttribute('data-capform'), user, { after: after }); }; });
    $$('[data-capscan]', rootEl).forEach(function (b) { b.onclick = function () { Cap.scan(user, { code: b.getAttribute('data-capscan'), after: after }); }; });
    $$('[data-caprec]', rootEl).forEach(function (b) { b.onclick = function () { Cap.records(user, after); }; });
    $$('[data-capprint]', rootEl).forEach(function (b) { b.onclick = function () { Cap.print(b.getAttribute('data-capprint')); }; });
    $$('[data-capcsv]', rootEl).forEach(function (b) { b.onclick = function () { Cap.importDialog(b.getAttribute('data-capcsv'), user, after); }; });
    $$('[data-capprep]', rootEl).forEach(function (b) { b.onclick = function () { b.disabled = true; b.textContent = 'Loading OCR engine...'; OCR.ready().then(function () { UI.toast('OCR engine ready; scanning now works offline on this device'); if (after) after(); }, function (e) { b.disabled = false; b.textContent = 'Prepare scanning for offline use'; UI.toast(e.message, false); }); }; });
    Cap.bindQueue(rootEl, user, after);
  };

  /* ================= digitise records by council section and sector ================= */
  var RK = 'cdf.edms.place';
  function place() { try { return JSON.parse(localStorage.getItem(RK) || '{}'); } catch (e) { return {}; } }
  /* Read several page photos: fingerprints, previews and OCR text (OCR failure keeps the scan, text left empty). */
  Cap.readPages = function (files, onStep) {
    var out = { hashes: [], text: '', thumb: '', name: files[0] ? files[0].name : 'scan.jpg', size: 0, ocr: '' };
    return Array.prototype.reduce.call(files, function (p, file, i) {
      return p.then(function () {
        if (onStep) onStep('Page ' + (i + 1) + ' of ' + files.length + ': fingerprint');
        return Promise.all([UI.fileInfo(file), fileToDataURL(file).then(function (u) { return /^data:image\//.test(u) ? prepare(u) : null; })]).then(function (x) {
          out.hashes.push(x[0].sha256); out.size += file.size; if (!out.thumb && x[1]) out.thumb = x[1].thumb;
          if (!x[1]) { out.text += x[0].text && !/OCR queued/.test(x[0].text) ? x[0].text + '\n' : ''; return; }
          if (onStep) onStep('Page ' + (i + 1) + ' of ' + files.length + ': reading text');
          return OCR.recognize(x[1].image, x[0].sha256).then(function (r) { out.text += r.text + '\n'; out.ocr = r.engine; }, function () { out.ocr = out.ocr || 'not read yet (OCR not available)'; });
        });
      });
    }, Promise.resolve()).then(function () { return out; });
  };
  function titleGuess(text) { var l = String(text || '').split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 8 && /[a-z]{3}/i.test(x) && !/government of malawi/i.test(x); })[0]; return l ? l.slice(0, 90) : ''; }
  Cap.recordsHTML = function (user, sec, sct, q) {
    var D = U.vals(E.st.documents).filter(function (d) { return E.inScope(user, d) || !d.councilId; }).filter(function (d) { return (!sec || E.docSection(d) === sec) && (!sct || E.docSector(d) === sct) && (!q || (d.id + ' ' + d.title + ' ' + (d.fileRef || '') + ' ' + (d.ocrText || '')).toLowerCase().indexOf(q.toLowerCase()) >= 0); }).sort(function (a, b) { return (a.updated || a.captured) < (b.updated || b.captured) ? 1 : -1; });
    var can = E.actions['doc.update'].roles.indexOf(user.role) >= 0;
    return '<p class="mut">' + D.length + ' records in ' + esc(sec || 'all sections') + ' / ' + esc(sct || 'all sectors') + '</p>' + (D.slice(0, 30).map(function (d) { return '<div class="scanq">' + (d.thumb ? '<img src="' + d.thumb + '" alt="">' : '<span class="thumb"></span>') + '<div style="flex:1;min-width:0"><b>' + esc(d.title) + '</b><br><small>' + esc(d.id) + (d.fileRef ? ' &middot; file ' + esc(d.fileRef) : '') + ' &middot; ' + E.docPages(d) + ' page' + (E.docPages(d) > 1 ? 's' : '') + (d.version > 1 ? ' &middot; v' + d.version : '') + ' &middot; ' + esc(d.status) + '</small>' + (can ? '<div class="toolbar"><button class="btn small" data-recupd="' + d.id + '" data-mode="Add pages">Add pages</button><button class="btn small" data-recupd="' + d.id + '" data-mode="New version">New version</button></div>' : '') + '</div></div>'; }).join('') || '<p class="mut">No records here yet.</p>');
  };
  /* The digitisation sheet: pick section and sector, then scan a new record or update one. */
  Cap.records = function (user, after) {
    var P = place(), sec = P.section || '', sct = P.sector || '', q = '';
    var can = E.can('doc.upload', null, user) === true;
    var m = UI.modal('Digitise records', '<p class="mut">Choose the council section and sector you are working on. New scans and updates are filed there, fingerprinted and anchored; text read from each page makes the record searchable.</p>' +
      '<div class="field"><label for="rcSec">Council section</label><select id="rcSec"><option value="">All sections</option>' + E.SECTIONS.map(function (x) { return '<option' + (x === sec ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="rcSct">Sector</label><select id="rcSct"><option value="">All sectors</option>' + E.SECTORS.map(function (x) { return '<option' + (x === sct ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>' +
      (can ? '<div class="field"><label for="rcNew">Scan a new record (one photo per page; several allowed)</label><input id="rcNew" type="file" accept="image/*,application/pdf" capture="environment" multiple></div>' : '<p class="note">Your role can view records here but not capture them.</p>') +
      '<input id="rcQ" placeholder="Search title, file reference or text" style="width:100%;margin:.3rem 0"><div id="rcStat"></div><div id="rcList"></div>');
    var list = function () { $('#rcList', m).innerHTML = Cap.recordsHTML(user, sec, sct, q); bindList(); };
    var stat = function (t) { $('#rcStat', m).innerHTML = t ? '<p class="note">' + esc(t) + '</p>' : ''; };
    var save = function () { try { localStorage.setItem(RK, JSON.stringify({ section: sec, sector: sct })); } catch (e) { } };
    $('#rcSec', m).onchange = function (e) { sec = e.target.value; save(); list(); };
    $('#rcSct', m).onchange = function (e) { sct = e.target.value; save(); list(); };
    $('#rcQ', m).oninput = function (e) { q = e.target.value; list(); };
    var nw = $('#rcNew', m); if (nw) nw.onchange = function (e) {
      var files = e.target.files; if (!files || !files.length) return;
      if (!sec || !sct) { UI.toast('Choose the section and sector first', false); e.target.value = ''; return; }
      Cap.readPages(files, stat).then(function (r) {
        var scan = { sha256: r.hashes[0], name: r.name, size: r.size, thumb: r.thumb, image: r.thumb, text: r.text, engine: r.ocr || 'OCR', pageHashes: r.hashes };
        Cap.openForm('CDF-F06', user, { values: { title: titleGuess(r.text), section: sec, sector: sct, recordClass: sec === 'Finance' ? 'Financial record' : sec === 'Human Resources' ? 'Human resources file' : sec === 'Lands and Physical Planning' ? 'Land record' : 'Correspondence' }, scan: scan, after: function (res) { if (after) after(res); }, intro: r.hashes.length + ' page' + (r.hashes.length > 1 ? 's' : '') + ' scanned. Give the record a title and class; section and sector are pre-filled.' });
      });
    };
    function bindList() {
      $$('[data-recupd]', m).forEach(function (b) { b.onclick = function () {
        var id = b.getAttribute('data-recupd'), mode = b.getAttribute('data-mode'), inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.multiple = true; inp.setAttribute('capture', 'environment');
        inp.onchange = function () { if (!inp.files.length) return; Cap.readPages(inp.files, stat).then(function (r) {
          CDF.Store.run('doc.update', id, { mode: mode, sha256: r.hashes[0], pageHashes: r.hashes, fileName: r.name, thumb: r.thumb, ocrText: r.text, note: 'Scanned with the mobile app (' + (sec || E.docSection(E.st.documents[id])) + ')' }, user).then(function (res) { stat(''); UI.toast(res.msg, res.ok); list(); if (res.ok && after) after(res); });
        }); };
        inp.click();
      }; });
    }
    list(); return m;
  };

  /* Capture hub as a sheet: the forms this role may capture, scans waiting and OCR status.
     Used by the mobile app (CDF.Capture.form(user, after)). */
  Cap.hubHTML = function (user, compact) {
    var forms = F.forUser(user), q = Cap.queue().filter(function (x) { return !x.user || x.user === user.id; }).length;
    return (E.can('doc.upload', null, user) === true || E.actions['doc.update'].roles.indexOf(user.role) >= 0 ? '<div class="capform"><div><b>Digitise council records</b><br><small>by section and sector: new records, extra pages, new versions</small></div><div class="toolbar"><button class="btn small primary" data-caprec>Open</button></div></div>' : '') + (forms.length ? forms.map(function (t) { return '<div class="capform"><div><b>' + esc(t.title) + '</b><br><small>' + esc(t.code) + (compact ? '' : ' &middot; ' + esc(t.who)) + '</small></div><div class="toolbar"><button class="btn small primary" data-capscan="' + t.code + '">Scan paper</button><button class="btn small" data-capform="' + t.code + '">Fill in</button>' + (compact ? '' : '<button class="btn small" data-capprint="' + t.code + '">Print blank</button><button class="btn small" data-capcsv="' + t.code + '">Import CSV</button>') + '</div></div>'; }).join('') : '<p class="mut">Your role has no capture forms.</p>') +
      '<h4 style="margin:1rem 0 .3rem">Scans waiting (' + q + ')</h4>' + Cap.queueHTML(user) +
      '<p class="mut" style="margin-top:.8rem">OCR: ' + esc(Cap.ocrStatus()) + '</p>' + (OCR.worker ? '' : '<button class="btn small" data-capprep>Prepare scanning for offline use</button>');
  };
  Cap.form = function (user, after) {
    var m = UI.modal('Capture data', '<p class="mut">Scan a filled paper form or fill the form on screen. Saved data goes through the same checks either way.</p><div id="capHub">' + Cap.hubHTML(user, true) + '</div>');
    var refresh = function () { var h = $('#capHub'); if (h) { h.innerHTML = Cap.hubHTML(user, true); Cap.bind(h, user, wrap); } };
    var wrap = function (r) { if (after) after(r); };
    Cap.bind(m, user, function (r) { refresh(); wrap(r); });
    return m;
  };
  /* Until the mobile app shows its own capture buttons (it sets CDF.Capture.hostUI = true), add a
     floating button on the mobile page for the signed-in field user. */
  function fab() {
    if (Cap.hostUI || !document.body || !document.body.classList.contains('mobile') || $('#capFab')) return;
    var id = null; try { id = localStorage.getItem('cdf.mobile.user'); } catch (e) { }
    if (!id || !E.st || !E.st.users || !E.st.users[id] || !$('.mnav')) return;
    var b = document.createElement('button'); b.id = 'capFab'; b.className = 'capfab'; b.type = 'button'; b.innerHTML = '&#128247; Scan / forms'; b.setAttribute('aria-label', 'Scan a paper form or fill a form');
    b.onclick = function () { var u = Object.assign({ channel: 'Mobile app' }, E.st.users[id]); Cap.form(u, function () { if (CDF.Store) CDF.Store.emit('external'); }); };
    document.body.appendChild(b);
  }
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
    var start = function () { new MutationObserver(function () { fab(); }).observe(document.body, { childList: true }); fab(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
