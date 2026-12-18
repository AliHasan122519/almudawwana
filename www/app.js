(function () {
  'use strict';
  var KEY = 'mdw-data-v1';
  var C = window.Classify;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- الحالة ---------- */
  function fresh() { return { cats: C.DEFAULTS.map(function (d) { return { id: d.id, name: d.name, builtin: true, kw: {} }; }), notes: [], topics: {} }; }
  var state;
  var raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
  try { state = JSON.parse(raw || 'null'); } catch (e) { state = null; if (raw) { try { localStorage.setItem(KEY + '-corrupt', raw); } catch (e2) { /* لا مساحة */ } } }
  if (!state || !Array.isArray(state.cats) || !state.cats.length) state = fresh();
  if (!Array.isArray(state.notes)) state.notes = [];
  if (!state.topics || typeof state.topics !== 'object') state.topics = {};
  state.notes.forEach(function (n) { delete n.tpl; });   // ذاكرة مؤقتة قديمة كانت تُحفظ مع كل معلومة
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { toast('تعذّر الحفظ: التخزين ممتلئ أو محجوب'); return false; } }
  function cat(id) { for (var i = 0; i < state.cats.length; i++) if (state.cats[i].id === id) return state.cats[i]; return null; }
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };

  /* ---------- أدوات الواجهة ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var SVG = {
    chevron: '<path d="m15 18-6-6 6-6"/>', back: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>', move: '<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>', edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'
  };
  function icon(name, size) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('width', size || 20); s.setAttribute('height', size || 20); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = SVG[name]; return s; }
  function btn(cls, label, ic) { var b = el('button', cls); b.type = 'button'; if (label) b.setAttribute('aria-label', label); if (ic) b.appendChild(icon(ic)); return b; }

  /* ---------- الطبقات (حوار أو صفحة) مع زر الرجوع في الجهاز ---------- */
  var layers = [], layer = $('layer');
  history.replaceState({ l: 0 }, '');
  function pushLayer(node) { layers.push(node); layer.appendChild(node); history.pushState({ l: layers.length }, ''); }
  function closeTop(n) { history.go(-(n || 1)); }
  window.addEventListener('popstate', function () {
    var d = (history.state && history.state.l) || 0;
    while (layers.length > d) { var n = layers.pop(); if (n.parentNode) n.parentNode.removeChild(n); if (n._after) n._after(); }
  });

  function dialog() { var back = el('div', 'dlg-back'), box = el('div', 'dlg'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); back.appendChild(box); back.addEventListener('click', function (e) { if (e.target === back) closeTop(); }); return { back: back, box: box }; }

  /* القائمة المنبثقة لاختيار فئة */
  function picker(current, onPick, exclude) {
    var d = dialog();
    state.cats.forEach(function (c) {
      if (c.id === exclude) return;
      var b = el('button', 'drawer-item'); b.type = 'button'; b.appendChild(el('span', 'drawer-label', c.name));
      if (c.id === current) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', function () { closeTop(); onPick(c.id); });
      d.box.appendChild(b);
    });
    pushLayer(d.back);
  }

  /* حوار نصّي (اسم قائمة جديدة) */
  function nameDialog(existing, onRenamed) {
    var d = dialog(), input = el('input'); input.type = 'text'; if (existing) input.value = existing.name; input.dir = 'rtl'; input.setAttribute('aria-label', 'اسم القائمة'); input.setAttribute('enterkeyhint', 'done'); input.autocomplete = 'off';
    var ok = el('button', 'go'); ok.type = 'button'; ok.textContent = existing ? 'حفظ' : 'إضافة';
    function submit() {
      var name = input.value.trim(); input.blur(); if (!name) return;
      var n = C.norm(name); var dup = state.cats.filter(function (c) { return c !== existing && C.norm(c.name) === n; })[0];
      closeTop();
      if (existing) {
        if (dup) { toast('هذا الاسم مستخدم لقائمة أخرى'); return; }
        if (name !== existing.name) { existing.name = name; if (save()) toast('تم تغيير الاسم'); renderCats(); if (chosen === existing.id) setChosen(chosen); if (onRenamed) onRenamed(); }
        return;
      }
      if (dup) return;
      state.cats.push({ id: 'c' + uid(), name: name, builtin: false, kw: {} }); save(); renderCats();
    }
    ok.addEventListener('click', submit);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } });
    d.box.appendChild(input); d.box.appendChild(ok); pushLayer(d.back); setTimeout(function () { input.focus(); if (existing) input.select(); }, 60);
  }

  function confirmDialog(label, onYes, message) {
    var d = dialog(), yes = el('button', 'go danger', label), no = el('button', 'drawer-item'); yes.type = 'button'; no.type = 'button'; no.appendChild(el('span', 'drawer-label', 'إلغاء'));
    yes.addEventListener('click', function () { closeTop(); onYes(); }); no.addEventListener('click', function () { closeTop(); });
    if (message) d.box.appendChild(el('p', 'dlg-note strong', message));
    d.box.appendChild(yes); d.box.appendChild(no); pushLayer(d.back);
  }

  var toastT;
  /* رسالة قصيرة؛ ومع act = {label, fn} يظهر فيها زر (مثل «تراجع») */
  function toast(msg, act) {
    var t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT);
    if (act) { var b = el('button', 'toast-act', act.label); b.type = 'button'; b.addEventListener('click', function () { t.hidden = true; clearTimeout(toastT); act.fn(); }); t.appendChild(b); }
    toastT = setTimeout(function () { t.hidden = true; }, act ? 7000 : 2600);
  }

  /* ---------- الشاشة الرئيسية ---------- */
  function renderCats() {
    var box = $('cats'); box.textContent = '';
    state.cats.forEach(function (c) {
      var b = el('button', 'drawer-item cat-btn'); b.type = 'button'; b.appendChild(el('span', 'drawer-label', c.name)); var cn = state.notes.filter(function (n) { return n.cat === c.id; }).length; if (cn > 0) { var bd = el('span', 'cnt', String(cn)); bd.setAttribute('aria-label', cn + ''); b.appendChild(bd); } b.appendChild(icon('chevron'));
      b.addEventListener('click', function () { openCat(c.id); });
      box.appendChild(b);
    });
  }

  var chosen = null;
  function setChosen(id) { chosen = id; var c = id && cat(id); $('pick-label').textContent = c ? c.name : 'اختر'; $('pick').dataset.set = c ? '1' : ''; }
  $('pick').addEventListener('click', function () { picker(chosen, setChosen); });
  $('add-cat').addEventListener('click', function () { nameDialog(); });

  var note = $('note');
  function grow() { note.style.height = 'auto'; note.style.height = Math.min(note.scrollHeight + 2, 192) + 'px'; }
  note.addEventListener('input', grow);
  note.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); note.blur(); } });

  $('composer').addEventListener('submit', function (e) {
    e.preventDefault();
    var text = note.value.trim(); if (!text) { note.focus(); return; }
    // نص طويل بمعلومات متعددة أو فيه عناوين (ولم يختر المستخدم قائمة): كل معلومة إلى قائمتها والعناوين تُحذف
    if (!(chosen && cat(chosen))) { var parts = C.parse(text, state.cats); if (parts.length > 1 || (parts[0] && (parts[0].text !== text || parts[0].hint || parts[0].head))) { addMany(text, parts); return; } }
    var r = C.classify(text, state.cats, { topics: state.topics, notes: state.notes });
    var target = chosen && cat(chosen) ? chosen : r.cat;
    if (chosen) C.learn(cat(chosen), text, chosen !== r.cat ? cat(r.cat) : null);
    state.topics = r.allTopics;
    state.notes.unshift({ id: uid(), cat: target, text: text, ts: Date.now(), topic: r.topic || null });
    renderCats(); if (save()) toast('أُضيفت إلى ' + cat(target).name);
    note.value = ''; grow(); note.blur(); setChosen(null);
  });


  /* إضافة نص طويل: يُقسَّم إلى معلومات (بلا العناوين)، وتُصنَّف كل معلومة وحدها (أو بحسب عنوانها)، مع «تراجع» */
  function addMany(text, parts) {
    var prevTopics = JSON.parse(JSON.stringify(state.topics)), made = [], counts = {}, ts = Date.now();
    parts.forEach(function (part, i) {
      var full = part.head ? part.head + '\n' + part.text : part.text;
      var r = C.classify(full, state.cats, { topics: state.topics, notes: made.concat(state.notes) });
      state.topics = r.allTopics;
      var to = part.hint && cat(part.hint) ? part.hint : r.cat;
      var nn = { id: uid(), cat: to, text: part.text, ts: ts + (parts.length - i), topic: r.topic || null }; if (part.head) nn.head = part.head; if (part.raw) nn.raw = part.raw; made.push(nn);
      counts[to] = (counts[to] || 0) + 1;
    });
    state.notes = made.concat(state.notes);
    var ok = save(); renderCats();
    note.value = ''; grow(); note.blur(); setChosen(null);
    var summary = Object.keys(counts).map(function (id) { return cat(id).name + ' ' + counts[id]; }).join('، ');
    var msg = parts.length > 1 ? 'قُسّم النص إلى ' + parts.length + ' معلومات: ' + summary : 'أُضيفت إلى ' + summary.replace(/ 1$/, '');
    if (ok) toast(msg, { label: 'تراجع', fn: function () {
      var ids = {}; made.forEach(function (m) { ids[m.id] = 1; });
      state.notes = state.notes.filter(function (n) { return !ids[n.id]; }); state.topics = prevTopics; save(); renderCats();
      note.value = text; grow(); note.focus();
    } });
  }

  /* ---------- صفحة قائمة ---------- */
  function openCat(id) {
    var c = cat(id); if (!c) return;
    var back = el('div', 'panel-back'), panel = el('div', 'panel'); back.appendChild(panel);
    var head = el('div', 'panel-head'), bk = btn('back', 'رجوع', 'back'); bk.addEventListener('click', function () { closeTop(); });
    var title = el('h2', null, c.name); head.appendChild(bk); head.appendChild(title);
    var ren = btn('icon-btn', 'تغيير اسم القائمة', 'edit'); ren.addEventListener('click', function () { nameDialog(c, function () { title.textContent = c.name; }); }); head.appendChild(ren);
    if (!c.builtin) { var del = btn('icon-btn', 'حذف القائمة', 'trash'); del.addEventListener('click', function () { confirmDialog('حذف القائمة', function () { state.notes = state.notes.filter(function (n) { return n.cat !== id; }); state.cats = state.cats.filter(function (x) { return x.id !== id; }); if (chosen === id) setChosen(null); save(); closeTop(); renderCats(); }, 'سيُحذف «' + c.name + '» مع كل ما فيه (' + state.notes.filter(function (n) { return n.cat === id; }).length + ' معلومة). لا يمكن التراجع.'); }); head.appendChild(del); }
    panel.appendChild(head);
    var list = el('div', 'notes'); panel.appendChild(list);
    function paint() {
      list.textContent = '';
      state.notes.filter(function (n) { return n.cat === id; }).forEach(function (n) {
        var card = el('article', 'note'); if (n.head) card.appendChild(el('strong', 'note-title', n.head));
        var body = el('p', null, n.text); card.appendChild(body);
        if (n.raw) { var tg = el('button', 'note-orig', 'النص الأصلي'), showRaw = false; tg.type = 'button'; tg.addEventListener('click', function () { showRaw = !showRaw; body.textContent = showRaw ? n.raw : n.text; tg.textContent = showRaw ? 'النص المكمَّل' : 'النص الأصلي'; }); card.appendChild(tg); }
        var tools = el('div', 'note-tools');
        var mv = btn('icon-btn', 'نقل', 'move'); mv.addEventListener('click', function () { picker(null, function (to) { var t = cat(to); if (!t) return; C.learn(t, (n.head ? n.head + ' ' : '') + n.text, cat(n.cat)); n.cat = to; save(); paint(); renderCats(); }, id); });
        var rm = btn('icon-btn', 'حذف', 'trash'); rm.addEventListener('click', function () { confirmDialog('حذف', function () { state.notes = state.notes.filter(function (x) { return x !== n; }); save(); paint(); renderCats(); }, 'هل تريد حذف هذه المعلومة؟'); });
        tools.appendChild(mv); tools.appendChild(rm); card.appendChild(tools); list.appendChild(card);
      });
    }
    paint(); back.addEventListener('click', function (e) { if (e.target === back) closeTop(); });
    pushLayer(back);
  }

  /* ---------- نسخة احتياطية: نسخ إلى الحافظة / استعادة بلصق النص ---------- */
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, no) {
      var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(a); a.select();
      var done = false; try { done = document.execCommand('copy'); } catch (e) { done = false; } document.body.removeChild(a); done ? ok() : no(new Error('copy'));
    });
  }
  function exportData() { return JSON.stringify({ app: 'mudawwana', v: 1, cats: state.cats, notes: state.notes, topics: state.topics }); }
  /* يدمج النسخة في الموجود دون حذف شيء: القوائم بالمعرّف أو الاسم، والمعلومات بالمعرّف. يعيد عدد المعلومات المضافة أو -1 إن لم تصلح النسخة */
  function importData(text) {
    var o; try { o = JSON.parse(text); } catch (e) { return -1; }
    if (!o || o.app !== 'mudawwana' || !Array.isArray(o.cats) || !Array.isArray(o.notes)) return -1;
    var map = {};
    o.cats.forEach(function (c) {
      if (!c || typeof c.id !== 'string' || typeof c.name !== 'string' || !c.name.trim()) return;
      var have = cat(c.id) || state.cats.filter(function (x) { return C.norm(x.name) === C.norm(c.name); })[0];
      if (!have) { have = { id: c.id, name: c.name.trim(), builtin: false, kw: {} }; Object.keys(c.kw && typeof c.kw === 'object' ? c.kw : {}).forEach(function (k) { var v = Number(c.kw[k]); if (v > 0 && v <= 3) have.kw[k] = v; }); state.cats.push(have); }
      map[c.id] = have.id;
    });
    var ids = {}; state.notes.forEach(function (n) { ids[n.id] = 1; });
    var added = 0;
    o.notes.forEach(function (n) {
      if (!n || typeof n.text !== 'string' || !n.text.trim() || typeof n.id !== 'string' || ids[n.id]) return;
      var to = map[n.cat] || (cat(n.cat) ? n.cat : 'fawaid');
      var nn = { id: n.id, cat: to, text: n.text, ts: Number(n.ts) || 0, topic: typeof n.topic === 'string' ? n.topic : null }; if (typeof n.head === 'string' && n.head) nn.head = n.head; if (typeof n.raw === 'string' && n.raw) nn.raw = n.raw; state.notes.push(nn); ids[n.id] = 1; added++;
    });
    state.notes.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    if (o.topics && typeof o.topics === 'object') Object.keys(o.topics).forEach(function (k) { var v = Number(o.topics[k]); if (v > 0 && v > (state.topics[k] || 0)) state.topics[k] = v; });
    return added;
  }
  function backupDialog() {
    var d = dialog(), cp = el('button', 'go'), ta = el('textarea'), rs = el('button', 'drawer-item');
    cp.type = 'button'; cp.textContent = 'نسخ نسخة احتياطية'; rs.type = 'button'; rs.appendChild(el('span', 'drawer-label', 'استعادة من النص الملصوق'));
    ta.setAttribute('aria-label', 'الصق النسخة الاحتياطية هنا'); ta.placeholder = 'الصق النسخة الاحتياطية هنا'; ta.rows = 3; ta.dir = 'ltr'; ta.spellcheck = false;
    cp.addEventListener('click', function () { copyText(exportData()).then(function () { closeTop(); toast('نُسخت النسخة الاحتياطية، الصقها في ملاحظات أو رسالة لنفسك'); }, function () { toast('تعذّر النسخ'); }); });
    rs.addEventListener('click', function () {
      var n = importData(ta.value.trim());
      if (n < 0) { toast('النص ليس نسخة احتياطية صالحة'); return; }
      closeTop(); renderCats(); if (save()) toast(n ? 'استُعيدت ' + n + ' معلومة' : 'لا جديد في هذه النسخة');
    });
    d.box.appendChild(cp); d.box.appendChild(ta); d.box.appendChild(rs); pushLayer(d.back);
  }
  $('backup').addEventListener('click', backupDialog);

  /* ---------- التحديث من داخل التطبيق (أندرويد): يقرأ أحدث إصدار من GitHub ويثبّته ---------- */
  var CFG = window.MDW_CONFIG || {};
  var Upd = null; try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) Upd = window.Capacitor.registerPlugin('Updater'); } catch (e) { Upd = null; }
  var REPO_RE = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
  var found = null;   // وصف الإصدار الأحدث إن وُجد
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function repoNow() { var r = CFG.updateRepo || lsGet('mdw-update-repo') || ''; return REPO_RE.test(r) ? r : ''; }
  function markUpdate() { $('update').hidden = !found; $('update').classList.toggle('has-update', !!found); }
  function errText(e) {
    var m = String((e && (e.message || e.errorMessage)) || e || '');
    if (/HTTP_404/.test(m)) return 'لم يُعثر على إصدار منشور في هذا المستودع (تأكد أنه عام وأن البناء اكتمل)';
    if (/BAD_HASH|INCOMPLETE/.test(m)) return 'الملف المنزَّل تالف، أعد المحاولة';
    if (/NOT_NEWER/.test(m)) return 'أنت على أحدث إصدار';
    if (/BAD_APK/.test(m)) return 'الملف المنزَّل ليس نسخة من هذا التطبيق';
    if (/BAD_REPO/.test(m)) return 'اسم المستودع غير صالح، اكتبه هكذا: owner/repo';
    if (/BUSY/.test(m)) return 'التنزيل جارٍ';
    return 'تعذّر الاتصال، تأكد من الإنترنت';
  }
  function checkUpdate(repo) {
    return Upd.check({ repo: repo }).then(function (r) { found = r && r.newer ? r : null; markUpdate(); lsSet('mdw-upd-last', String(Date.now())); return r; });
  }
  function updateDialog() {
    var d = dialog(), timer = null;
    d.back._after = function () { clearInterval(timer); };
    pushLayer(d.back);
    function paint(msg, info) {
      var box = d.box; box.textContent = '';
      if (!Upd) { box.appendChild(el('p', 'dlg-note', 'التحديث من داخل التطبيق متاح في تطبيق أندرويد فقط.')); return; }
      if (info) box.appendChild(el('p', 'dlg-note', 'الإصدار الحالي: ' + info.versionName));
      var status = el('p', 'dlg-note strong', msg || ''); box.appendChild(status);
      if (found && found.notes) box.appendChild(el('p', 'dlg-note', found.notes));
      var input = null;
      if (!CFG.updateRepo) {
        input = el('input'); input.type = 'text'; input.dir = 'ltr'; input.placeholder = 'owner/repo'; input.value = repoNow(); input.autocomplete = 'off'; input.setAttribute('aria-label', 'مستودع GitHub');
        input.setAttribute('autocapitalize', 'none'); input.spellcheck = false; box.appendChild(input);
      }
      var go = el('button', 'go'); go.type = 'button'; go.textContent = found ? 'تحديث الآن' : 'تحقق من التحديث'; box.appendChild(go);
      function repoVal() { var r = input ? input.value.trim() : repoNow(); if (!REPO_RE.test(r)) { status.textContent = 'اكتب اسم المستودع هكذا: owner/repo'; return ''; } if (input) lsSet('mdw-update-repo', r); return r; }
      go.addEventListener('click', function () {
        var repo = repoVal(); if (!repo) return;
        go.disabled = true;
        if (!found) {
          status.textContent = 'جارٍ التحقق…';
          checkUpdate(repo).then(function (r) { paint(r.newer ? 'يتوفر إصدار جديد: ' + (r.versionName || r.versionCode) : 'أنت على أحدث إصدار', info); }, function (e) { go.disabled = false; status.textContent = errText(e); });
          return;
        }
        status.textContent = 'جارٍ التنزيل… 0%';
        timer = setInterval(function () { Upd.progress().then(function (p) { if (p.state === 'downloading' && p.total > 0) status.textContent = 'جارٍ التنزيل… ' + Math.floor(100 * p.done / p.total) + '%'; }, function () {}); }, 400);
        Upd.install({ repo: repo, sha256: found.sha256 || '' }).then(function () { clearInterval(timer); status.textContent = 'اضغط «تثبيت» في نافذة أندرويد لإكمال التحديث'; go.disabled = false; }, function (e) {
          clearInterval(timer); go.disabled = false;
          status.textContent = /NEEDS_PERMISSION/.test(String(e && (e.message || e.errorMessage) || e)) ? 'فعّل «السماح بالتثبيت من هذا المصدر» ثم ارجع واضغط تحديث الآن' : errText(e);
        });
      });
    }
    paint(found ? 'يتوفر إصدار جديد: ' + (found.versionName || found.versionCode) : '', null);
    if (Upd) Upd.info().then(function (i) { paint(found ? 'يتوفر إصدار جديد: ' + (found.versionName || found.versionCode) : '', i); }, function () {});
  }
  $('update').addEventListener('click', updateDialog);
  /* الأيقونة مخفية ما لم يوجد تحديث؛ وللفحص اليدوي أو إدخال المستودع: اضغط عنوان «المدونة» خمس مرات متتالية */
  (function () { var taps = 0, last = 0; document.querySelector('.hero h1').addEventListener('click', function () { var now = Date.now(); taps = now - last < 900 ? taps + 1 : 1; last = now; if (taps >= 5) { taps = 0; if (!layers.length) updateDialog(); } }); })();
  /* فحص صامت عند الفتح (مرة كل 6 ساعات على الأكثر) */
  if (Upd && repoNow() && Date.now() - (Number(lsGet('mdw-upd-last')) || 0) > 6 * 3600 * 1000) {
    setTimeout(function () { checkUpdate(repoNow()).then(function (r) { if (r.newer) toast('يتوفر تحديث جديد، اضغط زر التحديث'); }, function () {}); }, 2500);
  }

  /* ---------- الوضع الداكن/الفاتح ---------- */
  var root = document.documentElement, sun = $('ic-sun'), moon = $('ic-moon');
  function paintTheme() { var d = root.getAttribute('data-theme') === 'dark'; sun.style.display = d ? '' : 'none'; moon.style.display = d ? 'none' : ''; var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', d ? '#041412' : '#f3efe3'); }
  $('theme').addEventListener('click', function () { var n = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; root.setAttribute('data-theme', n); try { localStorage.setItem('mdw-theme', n); } catch (e) { /* ignore */ } paintTheme(); });
  paintTheme(); renderCats(); grow();
})();
