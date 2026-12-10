/* Shared UI helpers for the web system, the mobile app and the USSD simulator:
   formatting, action forms built from the engine's field definitions, toasts, simple
   SVG charts and a schematic map of Malawi. No external libraries, so it works offline. */
(function (root) {
  var CDF = root.CDF, E = CDF.E, U = E.util;
  var UI = CDF.UI = {};
  UI.esc = function (s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var esc = UI.esc;
  UI.$ = function (sel, el) { return (el || document).querySelector(sel); };
  UI.$$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  UI.mwk = function (n) { return 'MWK ' + Math.round(n || 0).toLocaleString('en-US'); };
  UI.short = function (n) { n = n || 0; var a = Math.abs(n); return a >= 1e12 ? (n / 1e12).toFixed(2) + ' tn' : a >= 1e9 ? (n / 1e9).toFixed(1) + ' bn' : a >= 1e6 ? (n / 1e6).toFixed(1) + ' m' : a >= 1e3 ? (n / 1e3).toFixed(0) + ' k' : String(Math.round(n)); };
  UI.mk = function (n) { return 'MK ' + UI.short(n); };
  UI.pct = function (a, b) { return b ? Math.round(a / b * 100) + '%' : '0%'; };
  UI.date = function (s) { if (!s) return ''; var d = new Date(s.slice(0, 10) + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  UI.statusClass = function (s) { s = (s || '').toLowerCase(); return /paid|complete|final|released|closed|awarded|approved|active/.test(s) ? 'ok' : /reject|fail|cancel|mismatch|high/.test(s) ? 'bad' : /return|stalled|medium|review|overdue/.test(s) ? 'warn' : 'info'; };
  UI.badge = function (s, cls) { return '<span class="badge ' + (cls || UI.statusClass(s)) + '">' + esc(s) + '</span>'; };
  UI.link = function (on, id, text) { var r = { project: '#/project/', workspace: '#/ws/', council: '#/dash/council/' }[on]; return r ? '<a href="' + r + encodeURIComponent(id) + '">' + esc(text || id) + '</a>' : esc(text || id); };
  UI.refLink = function (id) {
    if (!id) return ''; var st = E.st;
    if (st.projects[id]) return UI.link('project', id);
    var colls = ['contracts', 'payments', 'certificates', 'inspections', 'cases', 'releases'];
    for (var i = 0; i < colls.length; i++) { var r = st[colls[i]][id]; if (r && r.projectId) return '<a href="#/project/' + encodeURIComponent(r.projectId) + '" title="Opens project ' + esc(r.projectId) + '">' + esc(id) + '</a>'; }
    if (st.suppliers[id]) return '<span title="' + esc(st.suppliers[id].name) + '">' + esc(id) + '</span>';
    if (st.psip[id]) return '<a href="#/psip/' + st.psip[id].councilId + '">' + esc(id) + '</a>';
    if (st.indValues && st.indValues[id]) return '<a href="#/indicators/ind/' + st.indValues[id].indicatorId + '/' + st.indValues[id].councilId + '">' + esc(id) + '</a>';
    if (st.hazards && st.hazards[id]) return '<a href="#/integrations/dodma">' + esc(id) + '</a>';
    if (st.beneficiaries && st.beneficiaries[id]) return '<a href="#/integrations/nrb">' + esc(id) + '</a>';
    if (st.grievances[id]) return '<a href="#/grievances/' + id + '">' + esc(id) + '</a>';
    return esc(id);
  };

  /* ---------- toast ---------- */
  UI.toast = function (msg, ok) {
    var t = document.createElement('div'); t.className = 'toast ' + (ok === false ? 'bad' : 'ok'); t.setAttribute('role', 'status'); t.textContent = msg;
    (UI.$('#toasts') || document.body).appendChild(t); setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, ok === false ? 6500 : 3800);
  };

  /* ---------- modal ---------- */
  UI.modal = function (title, html, opts) {
    UI.closeModal(); opts = opts || {};
    var m = document.createElement('div'); m.className = 'modal-back'; m.id = 'modal';
    m.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="modal-h"><h3>' + esc(title) + '</h3><button class="icon-btn" data-close aria-label="Close">&times;</button></div><div class="modal-b">' + html + '</div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) UI.closeModal(); });
    var f = m.querySelector('input,select,textarea,button.primary'); if (f) f.focus();
    return m;
  };
  UI.closeModal = function () { var m = UI.$('#modal'); if (m) m.remove(); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') UI.closeModal(); });

  /* ---------- forms built from action field definitions ---------- */
  UI.fieldHTML = function (fd, user) {
    var id = 'f_' + fd.k, d = fd.d === undefined ? '' : fd.d, h = '';
    if (fd.t === 'hidden') return '<input type="hidden" name="' + fd.k + '" value="' + esc(d) + '">';
    if (fd.t === 'info') return '<p class="note">' + esc(fd.l) + '</p>';
    if (fd.t === 'check') return '<label class="check"><input type="checkbox" name="' + fd.k + '" ' + (d ? 'checked' : '') + '> ' + esc(fd.l) + '</label>';
    h += '<label for="' + id + '">' + esc(fd.l) + '</label>';
    if (fd.t === 'select') h += '<select id="' + id + '" name="' + fd.k + '">' + fd.o.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (v === d ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>';
    else if (fd.t === 'constituency') { var def = d || UI.defaultCons(user); h += '<select id="' + id + '" name="' + fd.k + '">' + UI.consOptions(def, user) + '</select>'; }
    else if (fd.t === 'supplier') h += '<select id="' + id + '" name="' + fd.k + '">' + U.vals(E.st.suppliers).map(function (s) { return '<option value="' + s.id + '">' + esc(s.id + ' ' + s.name) + '</option>'; }).join('') + '</select>';
    else if (fd.t === 'file') h += '<input id="' + id + '" name="' + fd.k + '" type="file" accept="image/*,application/pdf,.txt,.doc,.docx" capture="environment"><small class="hint">The file stays on this device in the prototype; only its SHA-256 fingerprint, name and a small preview are stored.</small>';
    else if (fd.t === 'text' && fd.k === 'description' || fd.k === 'text') h += '<textarea id="' + id + '" name="' + fd.k + '" rows="3">' + esc(d) + '</textarea>';
    else h += '<input id="' + id + '" name="' + fd.k + '" type="' + (fd.t === 'number' ? 'number' : fd.t === 'date' ? 'date' : 'text') + '" value="' + esc(d) + '"' + (fd.t === 'number' ? ' step="any"' : '') + '>';
    return '<div class="field">' + h + '</div>';
  };
  UI.consOptions = function (def, user) {
    var cs = U.vals(E.st.constituencies); var byC = {};
    cs.forEach(function (c) { (byC[c.councilId] = byC[c.councilId] || []).push(c); });
    var order = Object.keys(byC).sort(function (a, b) { var s = user && user.scope; return (a === s ? -1 : b === s ? 1 : 0) || (E.st.councils[a].name < E.st.councils[b].name ? -1 : 1); });
    return order.map(function (cid) { return '<optgroup label="' + esc(E.st.councils[cid].name) + '">' + byC[cid].map(function (c) { return '<option value="' + c.id + '"' + (c.id === def ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</optgroup>'; }).join('');
  };
  UI.defaultCons = function (user) { var s = user && user.scope; var c = U.vals(E.st.constituencies).filter(function (x) { return x.councilId === s; })[0]; return c ? c.id : 'KAR-01'; };
  UI.readForm = function (form) {
    var f = {}, files = [];
    UI.$$('input,select,textarea', form).forEach(function (el) { if (!el.name) return; if (el.type === 'checkbox') f[el.name] = el.checked; else if (el.type === 'file') { if (el.files && el.files[0]) files.push(el.files[0]); } else f[el.name] = el.value; });
    if (!files.length) return Promise.resolve(f);
    return UI.fileInfo(files[0]).then(function (fi) { f.fileName = fi.name; f.size = fi.size; f.sha256 = fi.sha256; f.photoHash = fi.sha256; f.photoName = fi.name; f.thumb = fi.thumb; f.ocrText = fi.text; return f; });
  };
  /* fingerprint a file (SHA-256 of its bytes), make a small preview and read text if any */
  UI.fileInfo = function (file) {
    return new Promise(function (ok) {
      var r = new FileReader();
      r.onload = function () {
        var bytes = new Uint8Array(r.result), out = { name: file.name, size: file.size, sha256: root.sha256(bytes), thumb: '', text: '' };
        if (/^text\//.test(file.type)) { try { out.text = new TextDecoder().decode(bytes).slice(0, 4000); } catch (e) { } }
        else out.text = 'OCR queued (production: Tesseract or cloud OCR on the EDMS server)';
        if (/^image\//.test(file.type)) {
          var img = new Image(), url = URL.createObjectURL(file);
          img.onload = function () { try { var c = document.createElement('canvas'), s = 96 / Math.max(img.width, img.height); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); out.thumb = c.toDataURL('image/jpeg', 0.6); } catch (e) { } URL.revokeObjectURL(url); ok(out); };
          img.onerror = function () { ok(out); }; img.src = url;
        } else ok(out);
      };
      r.onerror = function () { ok({ name: file.name, size: file.size, sha256: root.sha256(file.name + file.size), thumb: '', text: '' }); };
      r.readAsArrayBuffer(file);
    });
  };
  /* open a form for an action and run it through the store */
  UI.openAction = function (key, objId, user, after, preset) {
    var a = E.actions[key], obj = a.on === 'none' ? null : E.getObj(a.on, objId);
    var can = E.can(key, obj, user); if (can !== true) { UI.toast(can, false); return; }
    var fields = a.fields(obj, user) || [];
    if (preset) fields.forEach(function (fd) { if (preset[fd.k] !== undefined) fd.d = preset[fd.k]; });
    var gate = a.gate ? '<p class="gate">Control gate ' + a.gate + ': ' + esc({ A: 'no procurement before appraisal and approval', B: 'no release before a signed contract', C: 'no payment without an inspected, approved works certificate', D: 'completion needs 100% inspected progress and a handover' }[a.gate]) + '</p>' : '';
    var geo = fields.some(function (x) { return x.k === 'lat'; }) ? '<button type="button" class="btn small" data-gps>Use my GPS location</button>' : '';
    var m = UI.modal(a.label + (objId ? ' - ' + objId : ''), gate + '<form id="actform">' + fields.map(function (fd) { return UI.fieldHTML(fd, user); }).join('') + geo + '<div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Confirm</button></div></form>');
    var gb = m.querySelector('[data-gps]'); if (gb) gb.onclick = function () { UI.gps(function (p) { if (!p) { UI.toast('Location not available here; enter coordinates or keep the defaults', false); return; } m.querySelector('[name=lat]').value = p.lat.toFixed(6); m.querySelector('[name=lng]').value = p.lng.toFixed(6); UI.toast('GPS fix: ' + p.lat.toFixed(5) + ', ' + p.lng.toFixed(5) + ' (accuracy ' + Math.round(p.acc) + ' m)'); }); };
    m.querySelector('form').onsubmit = function (e) {
      e.preventDefault(); var btn = m.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Working...';
      UI.readForm(e.target).then(function (f) { if (a.on === 'none' && !f.channel && user && user.channel) f.channel = user.channel; return CDF.Store.run(key, objId, f, user); }).then(function (r) {
        UI.toast(r.msg, r.ok); if (r.ok) { UI.closeModal(); if (after) after(r); } else { btn.disabled = false; btn.textContent = 'Confirm'; }
      });
    };
  };
  UI.gps = function (cb) { if (!navigator.geolocation) return cb(null); var done = false; setTimeout(function () { if (!done) { done = true; cb(null); } }, 8000); try { navigator.geolocation.getCurrentPosition(function (p) { if (done) return; done = true; cb({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); }, function () { if (!done) { done = true; cb(null); } }, { enableHighAccuracy: true, timeout: 7000 }); } catch (e) { done = true; cb(null); } };
  UI.copy = function (text) { try { navigator.clipboard.writeText(text).then(function () { UI.toast('Copied to clipboard'); }, function () { UI.modal('Copy this text', '<textarea rows="10" style="width:100%">' + esc(text) + '</textarea>'); }); } catch (e) { UI.modal('Copy this text', '<textarea rows="10" style="width:100%">' + esc(text) + '</textarea>'); } };
  /* Exports open a dialog with Download and Copy, because some embedded viewers block downloads. */
  UI.download = function (name, text, type) {
    var big = text.length > 400000;
    var m = UI.modal('Export ' + name, '<p class="mut">' + Math.round(text.length / 1024) + ' KB. If Download does nothing in this viewer, use Copy and paste into a file.</p>' + (big ? '' : '<textarea rows="8" style="width:100%;font-family:monospace;font-size:12px" readonly>' + esc(text) + '</textarea>') + '<div class="form-actions"><button class="btn" id="dlCopy">Copy</button><button class="btn primary" id="dlGo">Download</button></div>');
    m.querySelector('#dlGo').onclick = function () { try { var b = new Blob([text], { type: type || 'text/plain' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800); } catch (e) { UI.toast('Download blocked here; use Copy', false); } };
    m.querySelector('#dlCopy').onclick = function () { try { navigator.clipboard.writeText(text).then(function () { UI.toast('Copied ' + name); }, function () { UI.toast('Copy blocked; select the text and copy it', false); }); } catch (e) { UI.toast('Copy blocked; select the text and copy it', false); } };
  };
  /* In-page confirmation (browser confirm and prompt are blocked in some viewers) */
  UI.confirm = function (title, text, okLabel, cb, withInput) {
    var m = UI.modal(title, '<p>' + esc(text) + '</p>' + (withInput ? '<div class="field"><label for="cfIn">' + esc(withInput) + '</label><input id="cfIn" type="password"></div>' : '') + '<div class="form-actions"><button class="btn" data-close>Cancel</button><button class="btn danger" id="cfOk">' + esc(okLabel) + '</button></div>');
    m.querySelector('#cfOk').onclick = function () { var v = withInput ? m.querySelector('#cfIn').value : true; UI.closeModal(); cb(v); };
  };
  UI.csv = function (rows) { return rows.map(function (r) { return r.map(function (c) { c = String(c === undefined || c === null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n'); };

  /* ---------- charts (SVG and CSS, accessible text included) ---------- */
  UI.bars = function (rows, opt) {
    opt = opt || {}; var max = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1]));
    return '<div class="bars">' + rows.map(function (r) { var w = Math.max(0.5, r.v / max * 100); return '<div class="bar-row"><span class="bar-l" title="' + esc(r.l) + '">' + (r.href ? '<a href="' + r.href + '">' + esc(r.l) + '</a>' : esc(r.l)) + '</span><span class="bar-t"><span class="bar-f ' + (r.cls || '') + '" style="width:' + w.toFixed(1) + '%"></span></span><span class="bar-v">' + esc(opt.fmt ? opt.fmt(r.v) : r.v) + '</span></div>'; }).join('') + '</div>';
  };
  UI.stack = function (parts, total) {
    total = total || parts.reduce(function (s, p) { return s + p.v; }, 0) || 1;
    return '<div class="stack" role="img" aria-label="' + esc(parts.map(function (p) { return p.l + ' ' + p.v; }).join(', ')) + '">' + parts.map(function (p) { return '<span class="seg ' + p.cls + '" style="width:' + (p.v / total * 100).toFixed(2) + '%" title="' + esc(p.l + ': ' + p.v) + '"></span>'; }).join('') + '</div><div class="legend">' + parts.map(function (p) { return '<span><i class="seg ' + p.cls + '"></i>' + esc(p.l) + ' <b>' + esc(p.t || p.v) + '</b></span>'; }).join('') + '</div>';
  };
  UI.line = function (series, labels, opt) {
    opt = opt || {}; var W = 560, H = 190, pl = 54, pb = 24, pt = 10, all = [];
    series.forEach(function (s) { all = all.concat(s.v); }); var max = Math.max.apply(null, all.concat([1])) * 1.1;
    var x = function (i) { return pl + i * (W - pl - 12) / Math.max(1, labels.length - 1); }, y = function (v) { return pt + (H - pt - pb) * (1 - v / max); };
    var g = ''; for (var k = 0; k <= 4; k++) { var v = max * k / 4; g += '<line x1="' + pl + '" x2="' + (W - 8) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/><text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" class="ax" text-anchor="end">' + UI.short(v) + '</text>'; }
    labels.forEach(function (l, i) { g += '<text x="' + x(i) + '" y="' + (H - 6) + '" class="ax" text-anchor="middle">' + esc(l) + '</text>'; });
    series.forEach(function (s) { g += '<polyline fill="none" class="ln ' + s.cls + '" points="' + s.v.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ') + '"/>' + s.v.map(function (v, i) { return '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3" class="pt ' + s.cls + '"><title>' + esc(s.l + ' ' + labels[i] + ': ' + UI.mwk(v)) + '</title></circle>'; }).join(''); });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="' + esc(opt.label || 'Line chart') + '">' + g + '</svg><div class="legend">' + series.map(function (s) { return '<span><i class="seg ' + s.cls + '"></i>' + esc(s.l) + '</span>'; }).join('') + '</div>';
  };

  /* ---------- schematic map of Malawi ---------- */
  var OUT = [[33.0, -9.4], [33.4, -9.5], [33.95, -9.55], [34.1, -9.6], [34.5, -10.5], [34.62, -11.5], [34.75, -12.5], [34.9, -13.5], [35.25, -14.3], [35.55, -14.6], [35.85, -14.9], [35.8, -15.6], [35.85, -16.05], [35.3, -16.45], [35.3, -17.1], [35.05, -16.8], [34.6, -16.3], [34.4, -15.9], [34.55, -15.3], [34.45, -14.8], [33.9, -14.45], [33.2, -14.0], [32.7, -13.6], [33.0, -12.6], [33.3, -12.3], [33.25, -11.6], [33.3, -10.9], [33.6, -10.6], [33.3, -10.1], [33.0, -9.6]];
  var LAKE = [[34.05, -9.6], [34.2, -10.5], [34.2, -11.5], [34.3, -12.5], [34.35, -13.3], [34.5, -14.1], [34.65, -14.4], [34.9, -13.6], [34.75, -12.5], [34.62, -11.5], [34.48, -10.5], [34.1, -9.55]];
  UI.map = function (points, opt) {
    opt = opt || {}; var b = opt.bounds || [32.6, 36.0, -17.2, -9.3], W = opt.w || 300, H = Math.round(W * (b[3] - b[2]) / (b[1] - b[0]) * 0.98);
    var px = function (lng) { return (lng - b[0]) / (b[1] - b[0]) * W; }, py = function (lat) { return (b[3] - lat) / (b[3] - b[2]) * H; };
    var poly = function (a, c) { return '<polygon class="' + c + '" points="' + a.map(function (p) { return px(p[0]).toFixed(1) + ',' + py(p[1]).toFixed(1); }).join(' ') + '"/>'; };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="map" role="img" aria-label="' + esc(opt.label || 'Schematic map') + '">' + (opt.bounds ? '' : poly(OUT, 'land') + poly(LAKE, 'lake'));
    points.forEach(function (p) { s += (p.href ? '<a href="' + p.href + '">' : '') + '<circle cx="' + px(p.lng).toFixed(1) + '" cy="' + py(p.lat).toFixed(1) + '" r="' + (p.r || 4) + '" class="dot ' + (p.cls || '') + '"><title>' + esc(p.t) + '</title></circle>' + (p.href ? '</a>' : ''); });
    return s + '</svg>';
  };
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
