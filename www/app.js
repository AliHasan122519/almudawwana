(function () {
  'use strict';
  var KEY = 'mdw-data-v1', SKEY = 'mdw-store-v2';
  var C = window.Classify;
  var $ = function (id) { return document.getElementById(id); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };

  /* ---------- الحالة: مدوّنات متعددة، لكل مدوّنة قوائمها ومعلوماتها وإعدادات كتابها ---------- */
  /* المدوّنة الجديدة فارغة تمامًا: لا قوائم ولا كتاب. القوائم تُنشأ وحدها عند كتابة أول معلومة بحسب نوعها وموضوعها. */
  function fresh() { return { cats: [], notes: [], topics: {} }; }
  function sane(st) {
    if (!st || !Array.isArray(st.cats)) st = fresh();
    if (!Array.isArray(st.notes)) st.notes = [];
    if (!st.topics || typeof st.topics !== 'object') st.topics = {};
    st.notes.forEach(function (n) { delete n.tpl; });   // ذاكرة مؤقتة قديمة كانت تُحفظ مع كل معلومة
    return st;
  }
  function normBook(b) {
    b = b && typeof b === 'object' ? b : {};
    var th = window.BookStyle && window.BookStyle.THEMES[b.theme] ? b.theme : (window.BookStyle ? window.BookStyle.DEFAULT_THEME : 'amiriyya');
    return { title: typeof b.title === 'string' && b.title.trim() !== 'كتابي' ? b.title : '', author: typeof b.author === 'string' ? b.author : '', theme: th, seed: Number(b.seed) > 0 ? Math.floor(Number(b.seed)) : 0 };
  }
  function newBlog(name, st, book) { return { id: 'b' + uid(), name: name || 'مدونتي', state: sane(st), book: normBook(book) }; }
  function lsRaw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsBackup(k, raw) { if (raw) { try { localStorage.setItem(k + '-corrupt', raw); } catch (e) { /* لا مساحة */ } } }
  var store = null, raw2 = lsRaw(SKEY);
  try { store = JSON.parse(raw2 || 'null'); } catch (e) { store = null; lsBackup(SKEY, raw2); }
  if (!store || !Array.isArray(store.blogs) || !store.blogs.length) {
    // أول تشغيل بعد التحديث: ما كان محفوظًا (مدوّنة واحدة) يصير «مدونتي»
    var legacy = null, raw1 = lsRaw(KEY); try { legacy = JSON.parse(raw1 || 'null'); } catch (e) { legacy = null; lsBackup(KEY, raw1); }
    var oldBook = null; try { oldBook = JSON.parse(lsRaw('mdw-book') || 'null'); } catch (e) { oldBook = null; }
    if (oldBook && oldBook.title === 'كتابي') oldBook.title = '';
    var b0 = newBlog('مدونتي', legacy, oldBook);
    store = { active: b0.id, blogs: [b0] };
  }
  store.blogs = store.blogs.filter(function (b) { return b && typeof b === 'object'; }).map(function (b) {
    return { id: typeof b.id === 'string' && b.id ? b.id : 'b' + uid(), name: typeof b.name === 'string' && b.name.trim() ? b.name.trim() : 'مدونتي', state: sane(b.state), book: normBook(b.book) };
  });
  if (!store.blogs.length) store.blogs = [newBlog('مدونتي')];
  var blog = store.blogs.filter(function (b) { return b.id === store.active; })[0] || store.blogs[0];
  store.active = blog.id;
  var state = blog.state, bookSet = blog.book;
  function save() { try { localStorage.setItem(SKEY, JSON.stringify(store)); return true; } catch (e) { toast('تعذّر الحفظ: التخزين ممتلئ أو محجوب'); return false; } }
  function catIn(st, id) { for (var i = 0; i < st.cats.length; i++) if (st.cats[i].id === id) return st.cats[i]; return null; }
  function cat(id) { return catIn(state, id); }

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
    if (!state.cats.length) d.box.appendChild(el('p', 'dlg-note', 'لا توجد قوائم بعد. اكتب أي معلومة في الحقل فيُنشئ التطبيق القائمة المناسبة تلقائيًا.'));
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
    if (window.__paintBook) window.__paintBook();
    var box = $('cats'); box.textContent = '';
    if (!state.cats.length) { box.appendChild(el('p', 'empty-hint', 'مدونة فارغة. اكتب أي معلومة في الحقل أعلاه، فيصنّفها التطبيق وينشئ لها القوائم المناسبة ويرتّبها ويفهرسها.')); return; }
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
    var text = C.clean(note.value).trim(); if (!text) { note.focus(); return; }
    // نص طويل بمعلومات متعددة أو فيه عناوين (ولم يختر المستخدم قائمة): كل معلومة إلى قائمتها والعناوين تُحذف
    if (!(chosen && cat(chosen))) { var parts = C.parse(text, state.cats); if (parts.length > 1 || (parts[0] && (parts[0].text !== text || parts[0].hint || parts[0].head))) { addMany(text, parts); return; } }
    var r = C.classify(text, state.cats, { topics: state.topics, notes: state.notes });
    var created1 = [];
    var target = chosen && cat(chosen) ? chosen : routeList(text, null, '', r, created1);
    if (chosen) C.learn(cat(chosen), text, chosen !== r.cat ? cat(r.cat) : null);
    state.topics = r.allTopics;
    state.notes.unshift({ id: uid(), cat: target, text: text, ts: Date.now(), topic: r.topic || null });
    renderCats(); if (save()) toast('أُضيفت إلى ' + cat(target).name + (created1.length ? ' · أُنشئت قائمة «' + created1.map(function (c) { return c.name; }).join('، ') + '»' : ''));
    note.value = ''; grow(); note.blur(); setChosen(null);
  });


  /* نوع النص (مثال/تعريف/شروط/أنواع/أدلة/أسئلة): قائمته الموجودة، وإلا تُنشأ قائمة جديدة (وتُسجَّل في created) */
  function kindList(kd, created) {
    var id = C.kindCatId(kd, state.cats); if (id) return id;
    var c = { id: 'c' + uid(), name: kd.name, builtin: false, kw: {}, auto: true }; state.cats.push(c); created.push(c); return c.id;
  }

  /* القائمة الأصلية (فوائد/قواعد/أصول/إضاءات) تُنشأ عند أول حاجة إليها فقط */
  function builtinList(id, created) {
    if (cat(id)) return id;
    var d = C.DEFAULTS.filter(function (x) { return x.id === id; })[0]; if (!d) return id;
    var c = { id: d.id, name: d.name, builtin: true, kw: {}, auto: true }; state.cats.push(c); created.push(c); return c.id;
  }
  /* أي قائمة لهذا النص؟ عنوان التوجيه، ثم نوع النص (مثال، تعريف، هامش، تنبيه…)، ثم إشارة القوائم الأصلية وقوائم المستخدم، ثم موضوع النص، وإلا «فوائد».
     ولا تُنشأ قائمة إلا لنص يحتاجها (والمدوّنة تبدأ فارغة). */
  function routeList(text, hint, head, r, created, kh) {
    if (hint && cat(hint)) return hint;
    if (hint && C.DEFAULTS.some(function (d) { return d.id === hint; })) return builtinList(hint, created);   // «قواعد:» توجّه إلى قائمة «قواعد» وتُنشأ عند الحاجة
    if (kh) return kindList(kh, created);
    var kd = C.detectKind(head || text, !!head); if (kd) return kindList(kd, created);
    if (C.genreName && C.genreName(text)) { var gl = subjectList(text, created); if (gl) return gl; }   // شكل النص (شعر/آية/حديث) يسبق إشارات القوائم الأصلية
    if (r.fit) return builtinList(r.cat, created);
    if (head && C.headList) { var hl = C.headList(head, state.cats); if (hl) {   // عنوان مربّع «طرق استقراء…»: قائمته باسم نوعه (طرق)
      if (hl.id) return hl.id; var hc = { id: 'c' + uid(), name: hl.name, builtin: false, kw: {}, auto: true }; state.cats.push(hc); created.push(hc); return hc.id; } }
    return subjectList(head ? head + '\n' + text : text, created) || builtinList('fawaid', created);
  }

  /* لا قائمة تناسب النص: قائمة بموضوعه (الموجودة إن وُجدت وإلا تُنشأ) */
  function subjectList(text, created) {
    var sg = C.suggestList(text, state.cats); if (!sg) return null;
    if (sg.id) return sg.id;
    var c = { id: 'c' + uid(), name: sg.name, builtin: false, kw: {}, auto: true }; state.cats.push(c); created.push(c); return c.id;
  }

  /* إضافة نص طويل: يُقسَّم إلى معلومات (بلا العناوين)، وتُصنَّف كل معلومة وحدها (أو بحسب عنوانها)، مع «تراجع» */
  function addMany(text, parts) {
    var prevTopics = JSON.parse(JSON.stringify(state.topics)), made = [], counts = {}, ts = Date.now(), created = [];
    parts.forEach(function (part, i) {
      var full = part.head ? part.head + '\n' + part.text : part.text;
      var r = C.classify(full, state.cats, { topics: state.topics, notes: made.concat(state.notes) });
      state.topics = r.allTopics;
      var to = routeList(part.text, part.hint, part.head, r, created, part.kh);
      var nn = { id: uid(), cat: to, text: part.text, ts: ts + i, topic: r.topic || null }; if (part.head) nn.head = part.head; if (part.raw) nn.raw = part.raw; made.push(nn);
      counts[to] = (counts[to] || 0) + 1;
    });
    state.notes = made.concat(state.notes);
    var ok = save(); renderCats();
    note.value = ''; grow(); note.blur(); setChosen(null);
    var summary = Object.keys(counts).map(function (id) { return cat(id).name + ' ' + counts[id]; }).join('، ');
    var msg = parts.length > 1 ? 'قُسّم النص إلى ' + parts.length + ' معلومات: ' + summary : 'أُضيفت إلى ' + summary.replace(/ 1$/, '');
    if (created.length) msg += ' · أُنشئت ' + (created.length > 1 ? 'قوائم: ' : 'قائمة ') + created.map(function (c) { return '«' + c.name + '»'; }).join('، ');
    if (ok) toast(msg, { label: 'تراجع', fn: function () {
      var ids = {}; made.forEach(function (m) { ids[m.id] = 1; });
      state.notes = state.notes.filter(function (n) { return !ids[n.id]; }); state.topics = prevTopics;
      state.cats = state.cats.filter(function (c) { return created.indexOf(c) < 0 || state.notes.some(function (n) { return n.cat === c.id; }); });   // القوائم التي أنشأتها هذه الإضافة تُحذف عند التراجع
      save(); renderCats();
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
  function exportData() {
    return JSON.stringify({ app: 'mudawwana', v: 2, active: blog.id, blogs: store.blogs.map(function (b) { return { id: b.id, name: b.name, cats: b.state.cats, notes: b.state.notes, topics: b.state.topics, book: b.book }; }) });
  }
  /* يدمج مدوّنة محفوظة (قوائم ومعلومات) في st دون حذف شيء: القوائم بالمعرّف أو الاسم، والمعلومات بالمعرّف. يعيد عدد المعلومات المضافة */
  function mergeInto(st, o) {
    var map = {};
    o.cats.forEach(function (c) {
      if (!c || typeof c.id !== 'string' || typeof c.name !== 'string' || !c.name.trim()) return;
      var have = catIn(st, c.id) || st.cats.filter(function (x) { return C.norm(x.name) === C.norm(c.name); })[0];
      if (!have) { have = { id: c.id, name: c.name.trim(), builtin: false, kw: {} }; Object.keys(c.kw && typeof c.kw === 'object' ? c.kw : {}).forEach(function (k) { var v = Number(c.kw[k]); if (v > 0 && v <= 3) have.kw[k] = v; }); st.cats.push(have); }
      map[c.id] = have.id;
    });
    var ids = {}; st.notes.forEach(function (n) { ids[n.id] = 1; });
    var added = 0;
    o.notes.forEach(function (n) {
      if (!n || typeof n.text !== 'string' || !n.text.trim() || typeof n.id !== 'string' || ids[n.id]) return;
      var to = map[n.cat] || (catIn(st, n.cat) ? n.cat : null);
      if (!to) { to = 'fawaid'; if (!catIn(st, to)) st.cats.push({ id: 'fawaid', name: 'فوائد', builtin: true, kw: {} }); }
      var nn = { id: n.id, cat: to, text: n.text, ts: Number(n.ts) || 0, topic: typeof n.topic === 'string' ? n.topic : null };
      if (typeof n.head === 'string' && n.head) nn.head = n.head; if (typeof n.raw === 'string' && n.raw) nn.raw = n.raw;
      st.notes.push(nn); ids[n.id] = 1; added++;
    });
    st.notes.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    if (o.topics && typeof o.topics === 'object') Object.keys(o.topics).forEach(function (k) { var v = Number(o.topics[k]); if (v > 0 && v > (st.topics[k] || 0)) st.topics[k] = v; });
    return added;
  }
  /* نسخة قديمة (مدوّنة واحدة) تُدمج في المدوّنة الحالية؛ ونسخة جديدة (عدة مدوّنات) تُدمج كل مدوّنة في ما يطابقها بالمعرّف أو الاسم أو تُنشأ جديدة. يعيد عدد المعلومات المضافة أو -1 */
  function importData(text) {
    var o; try { o = JSON.parse(text); } catch (e) { return -1; }
    if (!o || o.app !== 'mudawwana') return -1;
    if (Array.isArray(o.blogs)) {
      var total = 0, ok = false;
      o.blogs.forEach(function (ib) {
        if (!ib || !Array.isArray(ib.cats) || !Array.isArray(ib.notes)) return;
        ok = true;
        var nm = typeof ib.name === 'string' && ib.name.trim() ? ib.name.trim() : 'مدونة مستعادة';
        var target = store.blogs.filter(function (b) { return b.id === ib.id; })[0] || store.blogs.filter(function (b) { return C.norm(b.name) === C.norm(nm); })[0];
        if (!target) { target = newBlog(nm, null, ib.book); store.blogs.push(target); }
        total += mergeInto(target.state, ib);
      });
      return ok ? total : -1;
    }
    if (!Array.isArray(o.cats) || !Array.isArray(o.notes)) return -1;
    return mergeInto(state, o);
  }
  function backupDialog() {
    var d = dialog(), cp = el('button', 'go'), ta = el('textarea'), rs = el('button', 'drawer-item');
    cp.type = 'button'; cp.textContent = 'نسخ نسخة احتياطية'; rs.type = 'button'; rs.appendChild(el('span', 'drawer-label', 'استعادة من النص الملصوق'));
    ta.setAttribute('aria-label', 'الصق النسخة الاحتياطية هنا'); ta.placeholder = 'الصق النسخة الاحتياطية هنا'; ta.rows = 3; ta.dir = 'ltr'; ta.spellcheck = false;
    cp.addEventListener('click', function () { copyText(exportData()).then(function () { closeTop(); toast('نُسخت النسخة الاحتياطية، الصقها في ملاحظات أو رسالة لنفسك'); }, function () { toast('تعذّر النسخ'); }); });
    rs.addEventListener('click', function () {
      var n = importData(ta.value.trim());
      if (n < 0) { toast('النص ليس نسخة احتياطية صالحة'); return; }
      closeTop(); renderCats(); paintBlog(); if (save()) toast(n ? 'استُعيدت ' + n + ' معلومة' : 'لا جديد في هذه النسخة');
    });
    d.box.appendChild(cp); d.box.appendChild(ta); d.box.appendChild(rs); pushLayer(d.back);
  }
  $('backup').addEventListener('click', backupDialog);

  /* ---------- التحديث من داخل التطبيق (أندرويد): يقرأ أحدث إصدار من GitHub ويثبّته ---------- */
  var CFG = window.MDW_CONFIG || {};
  var Upd = null; try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) Upd = window.Capacitor.registerPlugin('Updater'); } catch (e) { Upd = null; }
  var REPO_RE = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
  var found = null;   // وصف إصدار APK الأحدث إن وُجد وكان لازمًا
  var otaApi = 0, otaStaged = false, pending = null;   // مستوى الواجهات الأصلية في هذا الـ APK؛ وهل نُزِّلت حزمة واجهة جاهزة
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function repoNow() { var r = CFG.updateRepo || lsGet('mdw-update-repo') || ''; return REPO_RE.test(r) ? r : ''; }
  function markUpdate() { $('update').hidden = !found; $('update').classList.toggle('has-update', !!found); paintUpdBanner(); }
  /* بعد «تجاهل»: يبقى شريط صغير «في تحديث جديد» بزر «حدّث الآن»؛ ولا يظهر شيء ما لم يوجد تحديث */
  function paintUpdBanner() {
    var b = $('upd-banner'); b.hidden = !pending; b.classList.remove('busy');
    if (!pending) return;
    $('upd-msg').textContent = 'في تحديث جديد'; $('upd-go').hidden = false; $('upd-go').textContent = 'حدّث الآن';
  }
  $('upd-go').addEventListener('click', function () { if (pending) updatePopup(pending, true); else updateDialog(); });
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
    return Upd.check({ repo: repo }).then(function (r) { found = r && r.newer && (!otaApi || (r.api || 1) > otaApi) ? r : null; markUpdate(); lsSet('mdw-upd-last', String(Date.now())); return r; });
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
      var go = el('button', 'go'); go.type = 'button'; go.textContent = otaStaged ? 'تطبيق التحديث الآن' : found ? 'تحديث الآن' : 'تحقق من التحديث'; box.appendChild(go);
      function repoVal() { var r = input ? input.value.trim() : repoNow(); if (!REPO_RE.test(r)) { status.textContent = 'اكتب اسم المستودع هكذا: owner/repo'; return ''; } if (input) lsSet('mdw-update-repo', r); return r; }
      go.addEventListener('click', function () {
        var repo = repoVal(); if (!repo) return;
        if (otaStaged) { otaApply(); return; }
        go.disabled = true;
        if (!found) {
          status.textContent = 'جارٍ التحقق…';
          Promise.all([otaCheck().catch(function () { return undefined; }), checkUpdate(repo).catch(function (e) { return { err: e }; })]).then(function (rs) {
            var r = rs[1];
            if (r && r.err && !otaStaged && !rs[0]) { go.disabled = false; status.textContent = errText(r.err); return; }
            paint(otaStaged ? 'نُزِّل تحديث جديد وهو جاهز للتطبيق' : found ? 'يتوفر إصدار جديد: ' + (found.versionName || found.versionCode) : 'أنت على أحدث إصدار', info);
          });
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
    var msg0 = function () { return otaStaged ? 'نُزِّل تحديث جديد وهو جاهز للتطبيق' : found ? 'يتوفر إصدار جديد: ' + (found.versionName || found.versionCode) : ''; };
    paint(msg0(), null);
    if (Upd) Upd.info().then(function (i) { paint(msg0(), i); }, function () {});
  }
  $('update').addEventListener('click', updateDialog);
  /* الأيقونة مخفية ما لم يوجد تحديث؛ وللفحص اليدوي أو إدخال المستودع: اضغط عنوان «المدونة» خمس مرات متتالية */
  (function () { var taps = 0, last = 0; document.querySelector('.hero h1').addEventListener('click', function () { var now = Date.now(); taps = now - last < 900 ? taps + 1 : 1; last = now; if (taps >= 5) { taps = 0; if (!layers.length) { if (repoNow()) manualCheck(); else updateDialog(); } } }); })();

  /* ---------- نافذة التحديث ----------
     أول ما يدخل المستخدم التطبيق يُفحص مستودع التحديثات؛ فإن وُجد تحديث ظهرت نافذة منبثقة: «حدّث الآن» أو «تجاهل».
     «حدّث الآن»: تنزيل ببصمة sha256 ثم تفعيل فوري (تحديث الواجهة بلا تثبيت)، أو تنزيل APK وفتح المثبّت إن تغيّر كود أندرويد.
     «تجاهل»: تُغلق النافذة ويبقى شريط صغير «في تحديث جديد». ولا يظهر شيء ما لم يوجد تحديث. وإن لم تعمل الحزمة الجديدة رجع التطبيق وحده للنسخة السابقة. */
  var Ota = null; try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) Ota = window.Capacitor.registerPlugin('Ota'); } catch (e) { Ota = null; }
  function otaCheck() { return Promise.resolve(undefined); }   // (حوار APK القديم لم يعد يفحص الواجهة؛ النافذة تتولى ذلك)
  function otaApply() { /* لا شيء: التفعيل من النافذة */ }
  var statusReady = Ota ? Ota.status().then(function (st) { otaApi = st.api || 0; }, function () {}) : Promise.resolve();
  var popOpen = false, ignoredKey = '';
  var diag = { ota: 'لم يُفحص بعد', apk: 'لم يُفحص بعد' };
  function errMsg(e) { return String((e && (e.message || e.errorMessage)) || e || 'خطأ غير معروف'); }
  function findUpdates() {
    var repo = repoNow(); if (!repo) { diag.ota = diag.apk = 'مستودع التحديثات غير مضبوط'; return Promise.resolve(null); }
    var pO = Ota ? Ota.check({ repo: repo }).then(function (r) {
      lsSet('mdw-ota-last', String(Date.now()));
      diag.ota = !r ? 'لا جواب' : r.newer ? (r.compatible ? 'يوجد تحديث للواجهة (' + r.version + ')' : 'يحتاج نسخة تطبيق أحدث') : 'لا جديد';
      return r && r.newer && r.compatible ? r : null;
    }, function (e) { diag.ota = 'تعذّر الفحص: ' + errMsg(e); return null; }) : (diag.ota = 'إضافة التحديث غير موجودة في هذه النسخة (ثبّت أحدث APK)', Promise.resolve(null));
    var pA = Upd ? checkUpdate(repo).then(function (r) { diag.apk = found ? 'يوجد إصدار تطبيق جديد' : r && r.newer ? 'لا حاجة (التحديث يصل للواجهة مباشرة)' : 'لا جديد'; return found; }, function (e) { diag.apk = 'تعذّر الفحص: ' + errMsg(e); return null; }) : (diag.apk = 'غير متاح خارج التطبيق', Promise.resolve(null));
    return Promise.all([pO, pA]).then(function (x) { return x[0] ? { kind: 'ota', info: x[0], repo: repo } : x[1] ? { kind: 'apk', info: x[1], repo: repo } : null; });
  }
  function updatePopup(u, autostart) {
    if (popOpen) return; popOpen = true;
    var d = dialog(), box = d.box, timer = null, installing = false;
    d.back._after = function () { popOpen = false; clearInterval(timer); if (!installing) { pending = u; paintUpdBanner(); } };
    pushLayer(d.back);
    function show(text, spin, buttons) {
      box.textContent = '';
      if (spin) box.appendChild(el('span', 'book-spin pop-spin'));
      box.appendChild(el('p', 'dlg-note strong', text));
      (buttons || []).forEach(function (b) { box.appendChild(b); });
    }
    function close() { closeTop(); }
    function fail(msg) { installing = false; var ok = el('button', 'go'); ok.type = 'button'; ok.textContent = 'إغلاق'; ok.addEventListener('click', close); show(msg || 'تعذّر التحديث، حاول لاحقًا', false, [ok]); }
    function install() {
      installing = true; pending = null; paintUpdBanner();
      if (u.kind === 'ota') {
        show('جارٍ تنزيل التحديث…', true);
        Ota.download({ repo: u.repo, version: u.info.version, needsApi: u.info.needsApi, sha256: u.info.sha256 }).then(function () {
          show('جارٍ التحديث…', true); return Ota.apply();
        }).catch(function () { pending = u; fail('تعذّر تنزيل التحديث، تأكد من الإنترنت وحاول لاحقًا'); });
      } else {
        show('جارٍ التنزيل… 0%', true);
        timer = setInterval(function () { Upd.progress().then(function (p) { if (p.state === 'downloading' && p.total > 0) show('جارٍ التنزيل… ' + Math.floor(100 * p.done / p.total) + '%', true); }, function () {}); }, 500);
        Upd.install({ repo: u.repo, sha256: u.info.sha256 || '' }).then(function () {
          clearInterval(timer); var ok = el('button', 'go'); ok.type = 'button'; ok.textContent = 'حسنًا'; ok.addEventListener('click', close);
          show('اضغط «تثبيت» في نافذة أندرويد لإكمال التحديث', false, [ok]);
        }, function (e) {
          clearInterval(timer); pending = u;
          fail(/NEEDS_PERMISSION/.test(String(e && (e.message || e.errorMessage) || e)) ? 'فعّل «السماح بالتثبيت من هذا المصدر» ثم افتح التحديث مرة أخرى' : errText(e));
        });
      }
    }
    if (autostart) { install(); return; }
    var go = el('button', 'go'), no = el('button', 'drawer-item');
    go.type = 'button'; go.textContent = 'حدّث الآن'; go.addEventListener('click', install);
    no.type = 'button'; no.appendChild(el('span', 'drawer-label', 'تجاهل')); no.addEventListener('click', close);
    show('يوجد تحديث جديد للتطبيق', false, [go, no]);
  }
  function offerUpdate() {
    if (popOpen || layers.length) return;
    findUpdates().then(function (u) {
      if (!u || popOpen || layers.length) return;
      var key = u.kind + (u.info.version || u.info.versionCode);
      if (key === ignoredKey) { pending = u; paintUpdBanner(); return; }
      ignoredKey = key; updatePopup(u, false);
    });
  }
  /* فحص ذاتي للتصنيف على هذا الجهاز: نص قصير بعلامات اتجاه خفية كالتي يضيفها اللصق من الجوال، يجب أن يُفهَم كما هو (مربّعان بعنواني نوعين، ثم مثلان تحت «:الأمثال») */
  function classifyCheck() {
    try {
      var t = ['انواع الرؤى:', '1- محمود ظاهرًا محمود باطنًا', '2- مذموم ظاهرًا مذموم باطنًا', '', 'طرق استقراء المنامات:', '1- قاعدة الاشتقاق', '2- قاعدة التشبيه', '', ':الأمثال', 'اتفق القط والفار على خراب الدار', 'التجارة شطارة والصلاة نور'].map(function (l) { return l ? '\u200F' + l.replace(/ /g, '\u00A0') + '\u200E' : l; }).join('\r\n');
      var r = C.parse(t, []), kinds = r.map(function (x) { return x.head ? 'م' : x.kh && x.kh.name === 'أمثال' ? 'ث' : '؟'; }).join('');
      var k1 = C.detectKind(r[0] && r[0].head, true), k2 = C.detectKind(r[1] && r[1].head, true);
      return kinds === 'ممثث' && k1 && k1.name === 'أنواع وأقسام' && k2 && k2.name === 'طرق ومناهج' ? 'سليم' : 'خلل (' + kinds + ')';
    } catch (e) { return 'خلل: ' + e.message; }
  }
  /* حالة التحديث (خمس نقرات على عنوان «المدونة»): الإصدار والمستودع ونتيجة كل فحص، وسبب أي تعذّر حرفيًا */
  function manualCheck() {
    var d = dialog(), box = d.box, info = {}; pushLayer(d.back);
    function row(k, v) { var p = el('p', 'dlg-note'); p.textContent = k + ': ' + v; p.style.textAlign = 'start'; p.style.overflowWrap = 'anywhere'; box.appendChild(p); }
    function paint(u) {
      box.textContent = ''; box.appendChild(el('p', 'dlg-note strong', 'حالة التحديث'));
      row('الإصدار', info.ver || '—'); row('الواجهة المحدَّثة', info.active ? info.active : 'لا (النسخة المضمَّنة)'); row('مستوى الإضافة', info.api || '—'); row('المستودع', repoNow() || 'غير مضبوط');
      row('فحص الواجهة', diag.ota); row('فحص التطبيق', diag.apk); row('فحص التصنيف', classifyCheck());
      if (u) { var go = el('button', 'go'); go.type = 'button'; go.textContent = 'حدّث الآن'; go.addEventListener('click', function () { updatePopup(u, true); }); box.appendChild(go); }
      var re = el('button', 'drawer-item'); re.type = 'button'; re.appendChild(el('span', 'drawer-label', 'تحقق الآن'));
      re.addEventListener('click', function () { box.textContent = ''; box.appendChild(el('p', 'dlg-note strong', 'جارٍ التحقق…')); statusReady.then(findUpdates).then(paint); });
      var cl = el('button', 'drawer-item'); cl.type = 'button'; cl.appendChild(el('span', 'drawer-label', 'إغلاق')); cl.addEventListener('click', function () { closeTop(); });
      box.appendChild(re); box.appendChild(cl);
    }
    box.appendChild(el('p', 'dlg-note strong', 'جارٍ التحقق…'));
    Promise.all([Upd ? Upd.info().catch(function () { return {}; }) : {}, Ota ? Ota.status().catch(function () { return {}; }) : {}]).then(function (x) {
      info = { ver: x[0].versionName, active: x[1].activeVersion, api: x[1].api };
      return statusReady.then(findUpdates);
    }).then(paint);
  }
  /* أول ما يدخل التطبيق، ثم كلما عاد إليه بعد مدة */
  if (repoNow() && (Ota || Upd)) {
    setTimeout(function () { statusReady.then(offerUpdate); }, 700);
    var lastOffer = Date.now();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && Date.now() - lastOffer > 10 * 60 * 1000) { lastOffer = Date.now(); offerUpdate(); }
    });
  }

  /* ---------- المدوّنات: لكل مدوّنة قوائمها ومعلوماتها وكتابها ---------- */
  function paintBlog() { $('blog-name').textContent = blog.name; $('blog').setAttribute('aria-label', 'المدونة الحالية: ' + blog.name + '، اضغط للتبديل'); }
  function switchBlog(id) {
    var b = store.blogs.filter(function (x) { return x.id === id; })[0]; if (!b) return;
    blog = b; store.active = b.id; state = b.state; bookSet = b.book; setChosen(null); save(); renderCats(); paintBlog();
  }
  /* يفرّغ المدوّنة الحالية من قوائمها ومعلوماتها وموضوعاتها وعنوان كتابها، ويعرض «تراجع» يعيد كل شيء */
  function clearBlogContent() {
    var snap = JSON.stringify({ state: state, book: bookSet });
    state.cats = []; state.notes = []; state.topics = {};
    blog.book = normBook({ author: bookSet.author, theme: bookSet.theme }); bookSet = blog.book;
    setChosen(null); save(); renderCats();
    toast('حُذف كل محتوى «' + blog.name + '»', { label: 'تراجع', fn: function () {
      var o = JSON.parse(snap), st = sane(o.state);
      state.cats = st.cats; state.notes = st.notes; state.topics = st.topics;
      blog.book = normBook(o.book); bookSet = blog.book; save(); renderCats();
    } });
  }
  function blogsDialog() {
    var d = dialog(); pushLayer(d.back);
    function nameTaken(name, except) { var n = C.norm(name); return store.blogs.some(function (b) { return b !== except && C.norm(b.name) === n; }); }
    function paint() {
      var box = d.box; box.textContent = '';
      box.appendChild(el('p', 'dlg-note strong', 'المدوّنات'));
      store.blogs.forEach(function (b) {
        var row = el('div', 'blog-row');
        var pick = el('button', 'drawer-item blog-pick'); pick.type = 'button'; if (b === blog) pick.setAttribute('aria-current', 'true');
        pick.appendChild(el('span', 'drawer-label', b.name)); pick.appendChild(el('span', 'cnt', String(b.state.notes.length)));
        pick.addEventListener('click', function () { closeTop(); switchBlog(b.id); });
        var ren = btn('icon-btn', 'تغيير اسم المدونة', 'edit'), del = btn('icon-btn', 'حذف المدونة', 'trash');
        ren.addEventListener('click', function () {
          row.textContent = '';
          var inp = el('input'); inp.type = 'text'; inp.value = b.name; inp.maxLength = 40; inp.setAttribute('aria-label', 'اسم المدونة');
          var ok = el('button', 'go'); ok.type = 'button'; ok.textContent = 'حفظ';
          function submit() {
            var nm = inp.value.trim(); if (!nm) return;
            if (nameTaken(nm, b)) { toast('هذا الاسم مستخدم لمدونة أخرى'); return; }
            b.name = nm; save(); paintBlog(); paint();
          }
          ok.addEventListener('click', submit); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } });
          row.appendChild(inp); row.appendChild(ok); inp.focus(); inp.select();
        });
        del.disabled = store.blogs.length < 2; if (del.disabled) del.setAttribute('aria-disabled', 'true');
        del.addEventListener('click', function () {
          confirmDialog('حذف المدونة', function () {
            store.blogs.splice(store.blogs.indexOf(b), 1);
            if (b === blog) switchBlog(store.blogs[0].id); else save();
            paint();
          }, 'سيُحذف «' + b.name + '» بكل قوائمه ومعلوماته (' + b.state.notes.length + ' معلومة) وكتابه. لا يمكن التراجع.');
        });
        row.appendChild(pick); row.appendChild(ren); row.appendChild(del); box.appendChild(row);
      });
      var add = el('div', 'blog-add'), inp = el('input'), ok = el('button', 'go');
      inp.type = 'text'; inp.placeholder = 'اسم مدونة جديدة'; inp.maxLength = 40; inp.setAttribute('aria-label', 'اسم مدونة جديدة');
      ok.type = 'button'; ok.textContent = 'إنشاء';
      function create() {
        var nm = inp.value.trim(); if (!nm) { inp.focus(); return; }
        if (nameTaken(nm)) { toast('هذا الاسم مستخدم لمدونة أخرى'); return; }
        var nb = newBlog(nm); store.blogs.push(nb); closeTop(); switchBlog(nb.id); toast('أُنشئت المدونة «' + nm + '»');
      }
      ok.addEventListener('click', create); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); create(); } });
      add.appendChild(inp); add.appendChild(ok); box.appendChild(add);
      /* تفريغ محتوى المدوّنة الحالية كله والبدء من جديد (تبقى المدوّنة باسمها وبمؤلف كتابها وتصميمه) */
      var clr = el('button', 'drawer-item blog-clear'); clr.type = 'button';
      clr.appendChild(el('span', 'drawer-label', 'حذف كل محتوى «' + blog.name + '» والبدء من جديد'));
      clr.disabled = !state.notes.length && !state.cats.length; if (clr.disabled) clr.setAttribute('aria-disabled', 'true');
      clr.addEventListener('click', function () {
        confirmDialog('حذف كل المحتوى', function () { closeTop(); clearBlogContent(); }, 'ستُحذف كل قوائم «' + blog.name + '» وكل معلوماتها (' + state.notes.length + ' معلومة) وموضوعاتها وعنوان كتابها، وتبقى المدوّنة فارغة لتبدأ من جديد.');
      });
      box.appendChild(clr);
    }
    paint();
  }
  $('blog').addEventListener('click', blogsDialog);

  /* ---------- كتابي: كل ما دُوِّن في كتاب مصمَّم (غلاف، فهرس، أبواب، هوامش، فهارس) يُعرض ويُحمَّل PDF ---------- */
  SVG.book = '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z"/><path d="M20 17v4H6.5A2.5 2.5 0 0 1 4 19.5"/>';
  SVG.download = '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>'; SVG.plus = '<path d="M12 5v14M5 12h14"/>'; SVG.minus = '<path d="M5 12h14"/>';
  SVG.sliders = '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>';
  var BKEY = 'mdw-book', BS = window.BookStyle, BV = window.BookView, Printer = null;
  try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) Printer = window.Capacitor.registerPlugin('Printer'); } catch (e) { Printer = null; }
  function saveBookSet() { save(); }
  function bookCfg() { return { title: bookSet.title, author: bookSet.author, theme: bookSet.theme, seed: bookSet.seed, blogName: blog.name }; }

  function bookSettingsDialog(onApply) {
    var d = dialog(), tIn = el('input'), aIn = el('input'), chips = el('div', 'theme-chips'), go = el('button', 'go'), pick = bookSet.theme;
    var seed = bookSet.seed, model = window.BookCore.collect(state), box = el('div', 'sugg'), more = el('button', 'drawer-item');
    function sugg() { return window.BookCore.suggestTitles(model, blog.name, seed); }
    tIn.type = 'text'; tIn.value = bookSet.title || sugg()[0].title; tIn.placeholder = 'اسم الكتاب'; tIn.setAttribute('aria-label', 'اسم الكتاب'); tIn.maxLength = 80;
    aIn.type = 'text'; aIn.value = bookSet.author; aIn.placeholder = 'اسم المؤلف (اختياري)'; aIn.setAttribute('aria-label', 'اسم المؤلف'); aIn.maxLength = 60;
    function paintSugg() {
      box.textContent = ''; box.appendChild(el('small', 'sugg-h', 'أسماء بليغة تناسب كتابك (اضغط لاختيار اسم):'));
      sugg().slice(0, 4).forEach(function (x) {
        var b = el('button', 'sugg-chip', x.title); b.type = 'button'; b.addEventListener('click', function () { tIn.value = x.title; });
        box.appendChild(b);
      });
    }
    more.type = 'button'; more.appendChild(el('span', 'drawer-label', 'اقتراحات أخرى')); more.addEventListener('click', function () { seed += 4; paintSugg(); });
    paintSugg();
    Object.keys(BS.THEMES).forEach(function (id) {
      var t = BS.THEMES[id], b = el('button', 'theme-chip'); b.type = 'button'; b.setAttribute('aria-pressed', id === pick ? 'true' : 'false');
      var sw = el('span', 'sw'); t.sw.forEach(function (c) { var i = el('i'); i.style.background = c; sw.appendChild(i); });
      var tx = el('span', 'tx'); tx.appendChild(el('b', null, t.name)); tx.appendChild(el('small', null, t.note));
      b.appendChild(sw); b.appendChild(tx);
      b.addEventListener('click', function () { pick = id; Array.prototype.forEach.call(chips.children, function (x) { x.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', 'true'); });
      chips.appendChild(b);
    });
    go.type = 'button'; go.textContent = 'تطبيق';
    go.addEventListener('click', function () {
      var v = tIn.value.trim();
      bookSet.seed = seed;
      bookSet.title = v || sugg()[0].title;      // لا يبقى الاسم فارغًا ولا «كتابي»: إن مُسح عاد الاسم البليغ المقترح
      bookSet.author = aIn.value.trim(); bookSet.theme = pick; saveBookSet(); closeTop(); onApply();
    });
    function lab(t) { return el('small', 'fld-l', t); }
    d.box.appendChild(el('p', 'dlg-note strong', 'اسم الكتاب والمؤلف والتصميم')); d.box.appendChild(lab('اسم الكتاب (اكتب اسمك أو اختر من الأسماء البليغة)')); d.box.appendChild(tIn); d.box.appendChild(box); d.box.appendChild(more); d.box.appendChild(lab('اسم المؤلف (يظهر على الغلاف وصفحة العنوان)')); d.box.appendChild(aIn); d.box.appendChild(lab('التصميم')); d.box.appendChild(chips); d.box.appendChild(go); pushLayer(d.back);
  }

  function openBook() {
    if (!BV || !window.PagedModule) { toast('تعذّر تحميل أداة إخراج الكتاب'); return; }
    if (!state.notes.length) { toast('دوّن معلومة أولًا ليتكوّن الكتاب'); return; }
    var back = el('div', 'book-back'), bar = el('div', 'book-bar'), host = el('div', 'book-host'), veil = el('div', 'book-veil');
    var zoom = 1, cur = null, lastTitle = 'الكتاب';
    function setZoom(z) { zoom = Math.max(0.3, Math.min(2.4, z)); host.style.zoom = zoom; }
    var bk = btn('back', 'رجوع', 'back'); bk.addEventListener('click', function () { closeTop(); });
    var ttl = el('span', 'book-ttl', bookSet.title || ''), sp = el('span', 'book-sp');
    var bset = btn('icon-btn', 'اسم الكتاب والمؤلف والتصميم', 'sliders'), bren = btn('icon-btn', 'تغيير اسم الكتاب', 'edit'), bz1 = btn('icon-btn', 'تصغير', 'minus'), bz2 = btn('icon-btn', 'تكبير', 'plus');
    var bpdf = el('button', 'book-pdf'); bpdf.type = 'button'; bpdf.setAttribute('aria-label', 'تحميل PDF'); bpdf.appendChild(icon('download', 18)); bpdf.appendChild(el('span', null, 'PDF'));
    [bk, ttl, bren, sp, bz1, bz2, bset, bpdf].forEach(function (x) { bar.appendChild(x); });
    back.appendChild(bar); back.appendChild(host); back.appendChild(veil);
    function build() {
      veil.hidden = false; veil.textContent = ''; veil.appendChild(el('span', 'book-spin')); veil.appendChild(el('p', null, 'جارٍ إخراج الكتاب…'));
      host.style.zoom = 1; if (bookSet.title) ttl.textContent = bookSet.title;
      var token = cur = {};
      BV.mount(host, state, bookCfg()).then(function (r) {
        if (cur !== token) return;
        veil.hidden = true; setZoom(BV.fitZoom(back.clientWidth || window.innerWidth)); host.scrollTop = 0;
        lastTitle = r.title; if (!bookSet.title) { bookSet.title = r.title; saveBookSet(); }   // الاسم البليغ يُثبَّت للكتاب فورًا ويبقى حتى يغيّره المستخدم
        ttl.textContent = r.title + ' · ' + String(r.pages).replace(/[0-9]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.charAt(c); }) + ' صفحة';
      }, function (e) { if (cur !== token) return; veil.textContent = ''; veil.appendChild(el('p', null, 'تعذّر إخراج الكتاب: ' + (e && e.message ? e.message : ''))); });
    }
    bz1.addEventListener('click', function () { setZoom(zoom - 0.15); }); bz2.addEventListener('click', function () { setZoom(zoom + 0.15); });
    bset.addEventListener('click', function () { bookSettingsDialog(build); });
    bren.addEventListener('click', function () { bookSettingsDialog(build); });
    bpdf.addEventListener('click', function () {
      document.body.classList.add('bk-printing');
      var done = function () { document.body.classList.remove('bk-printing'); };
      if (Printer) { Printer.print({ name: lastTitle }).then(done, function () { done(); toast('تعذّر فتح نافذة الطباعة'); }); toast('اختر «حفظ بصيغة PDF» من نافذة الطباعة'); }
      else { setTimeout(function () { try { window.print(); } catch (e) { /* ignore */ } done(); }, 50); }
    });
    host.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null; if (!a) return; e.preventDefault();
      var t = host.querySelector('[id="' + a.getAttribute('href').slice(1) + '"]'); if (t) t.scrollIntoView({ block: 'start' });
    });
    back._after = function () { cur = null; BV.destroy(); document.body.classList.remove('bk-open'); };
    document.body.classList.add('bk-open'); pushLayer(back); build();
  }
  $('book').addEventListener('click', openBook);

  /* ---------- مكتبتي: جميع الكتب (كتاب لكل مدوّنة) ---------- */
  SVG.shelf = '<path d="M4 20V5M9 20V5M4 5h5M4 17h5"/><path d="m13 20 3-14.5 4.6 1L17.6 21Z"/>';
  function openLibrary() {
    var BC = window.BookCore; if (!BC || !BS) return;
    var back = el('div', 'lib-back'), bar = el('div', 'book-bar'), grid = el('div', 'lib-grid');
    var bk = btn('back', 'رجوع', 'back'); bk.addEventListener('click', function () { closeTop(); });
    var n = store.blogs.length;
    bar.appendChild(bk); bar.appendChild(el('span', 'book-ttl', 'مكتبتي · ' + String(n).replace(/[0-9]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.charAt(c); }) + (n === 1 ? ' كتاب' : n === 2 ? ' كتابان' : n <= 10 ? ' كتب' : ' كتابًا')));
    store.blogs.forEach(function (b) {
      var model = BC.collect(b.state), has = model.entries.length > 0, v = BS.theme(b.book.theme).v;
      var title = has ? (b.book.title || BC.suggestTitles(model, b.name, b.book.seed)[0].title) : 'لا كتاب بعد';
      var card = el('button', 'lib-card'); card.type = 'button'; if (b === blog) card.setAttribute('aria-current', 'true');
      var cover = el('div', 'lib-cover' + (has ? '' : ' empty')); cover.style.setProperty('--cl', v.cloth); cover.style.setProperty('--st', v.stamp);
      var lt = el('div', 'lt', title); lt.style.fontFamily = v.coverfont + ', serif'; cover.appendChild(lt);
      cover.appendChild(el('div', 'la', b.book.author || ''));
      card.appendChild(cover); card.appendChild(el('span', 'lib-name', b.name));
      card.appendChild(el('span', 'lib-meta', has ? model.chapters.slice(0, 3).map(function (c) { return c.name; }).join(' · ') + (model.chapters.length > 3 ? ' …' : '') : 'دوّن معلومة ليتكوّن كتابها'));
      card.setAttribute('aria-label', b.name + ': ' + title);
      card.addEventListener('click', function () {
        if (b !== blog) switchBlog(b.id);
        if (has) openBook(); else { closeTop(); toast('دوّن معلومة في «' + b.name + '» ليتكوّن كتابها'); }
      });
      grid.appendChild(card);
    });
    back.appendChild(bar); back.appendChild(grid); pushLayer(back);
  }
  $('library').addEventListener('click', openLibrary);

  window.__paintBook = paintBookBtn; paintBookBtn(); paintBlog();
  function paintBookBtn() { /* أزرار الكتاب والمكتبة في الصف العلوي: أيقونات ثابتة بلا نص */ }

  /* ---------- الوضع الداكن/الفاتح ---------- */
  var root = document.documentElement, sun = $('ic-sun'), moon = $('ic-moon');
  function paintTheme() { var d = root.getAttribute('data-theme') === 'dark'; sun.style.display = d ? '' : 'none'; moon.style.display = d ? 'none' : ''; var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', d ? '#041412' : '#f3efe3'); }
  $('theme').addEventListener('click', function () { var n = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; root.setAttribute('data-theme', n); try { localStorage.setItem('mdw-theme', n); } catch (e) { /* ignore */ } paintTheme(); });
  paintTheme(); renderCats(); grow(); paintUpdBanner();
  if (Ota) Ota.ready().catch(function () {});   // تأكيد أن الواجهة اشتغلت، وإلا رجع التطبيق إلى النسخة السابقة عند التشغيل القادم
})();
