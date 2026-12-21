/* محرّك الكتاب: يجمع كل ما دُوِّن في التطبيق ويصنع منه كتابًا مرتّبًا (غلاف، صفحة عنوان، تقديم، فهرس، أبواب وفصول،
   هوامش «في الأصل»، إحالات، فهارس، خاتمة). هذا الملف لا يلمس الصفحة: يعيد نص HTML فقط، ولذلك يُختبر في Node.
   التنسيق في book-style.js، والإخراج إلى صفحات (Paged.js) والعرض والطباعة في app.js. */
(function (root) {
  'use strict';
  var C = root.Classify || (typeof require !== 'undefined' ? require('./classify.js') : null);

  /* ---------- أدوات ---------- */
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function digits(n) { return String(n).replace(/[0-9]/g, function (d) { return AR.charAt(d); }); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function hijri(ts, opt) {
    try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', opt || { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ts)); }
    catch (e) { try { return new Intl.DateTimeFormat('ar-EG', opt || { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ts)); } catch (e2) { return ''; } }
  }
  var ORDINALS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون'];
  function ordinal(i) { return i <= ORDINALS.length ? ORDINALS[i - 1] : digits(i); }

  var TOPIC_NAME = { quran: 'القرآن الكريم', hadith: 'الحديث الشريف', aqeeda: 'العقيدة', fiqh: 'الفقه', lugha: 'اللغة العربية', tarikh: 'التاريخ والسِّيَر', other: 'متفرقات' };
  var TOPIC_ORDER = ['quran', 'hadith', 'aqeeda', 'fiqh', 'lugha', 'tarikh', 'other'];
  var KIND = {
    fawaid: { noun: 'فائدة', one: 'فائدة واحدة', du: 'فائدتان', pl: 'فوائد', sub: 'ما استُفيد من العلوم والأخبار، وما يحسُن حفظه وتداوله' },
    qawaid: { noun: 'قاعدة', one: 'قاعدة واحدة', du: 'قاعدتان', pl: 'قواعد', sub: 'ضوابط كلّية تندرج تحتها جزئيات كثيرة' },
    usul: { noun: 'أصل', one: 'أصل واحد', du: 'أصلان', pl: 'أصول', sub: 'أسسٌ يُبنى عليها الفهم، وأركانٌ يقوم عليها العلم' },
    idaat: { noun: 'إضاءة', one: 'إضاءة واحدة', du: 'إضاءتان', pl: 'إضاءات', sub: 'لفتات ولطائف ودقائق تُستخرج بحسن النظر' }
  };
  var GENERIC = { noun: 'مادة', one: 'مادة واحدة', du: 'مادتان', pl: 'مواد', sub: 'ما دُوِّن في هذا الباب' };
  var BAB = { noun: 'بابًا', one: 'بابٌ واحد', du: 'بابان', pl: 'أبواب' };
  function bi(name) { return /^ال/.test(name) ? 'بال' + name.slice(2) : 'ب' + name; }
  function kindOf(cat) {
    if (KIND[cat.id]) return KIND[cat.id];
    var kd = C.kindByName ? C.kindByName(cat.name) : null;
    return { noun: GENERIC.noun, one: GENERIC.one, du: GENERIC.du, pl: GENERIC.pl, sub: kd ? kd.sub : 'ما قُيِّد في هذا الباب مما يتعلّق ' + bi(cat.name) };
  }
  /* عدد ومعدود بالنحو الصحيح: واحد، مثنى، من ٣ إلى ١٠ جمع، وما فوق مفرد منصوب */
  function countText(n, k) { return n === 1 ? k.one : n === 2 ? k.du : n <= 10 ? digits(n) + ' ' + k.pl : digits(n) + ' ' + k.noun; }

  /* ---------- هندسة الزخرفة (SVG) ---------- */
  function polar(cx, cy, n, R, r, rot) {
    var a = [], i, ang, rad;
    for (i = 0; i < 2 * n; i++) { ang = rot + Math.PI * i / n; rad = i % 2 ? r : R; a.push((cx + rad * Math.cos(ang)).toFixed(2) + ',' + (cy + rad * Math.sin(ang)).toFixed(2)); }
    return a.join(' ');
  }
  var TOP = -Math.PI / 2;
  function uri(svg) { return 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")'; }
  function medallion(c1, c2) {
    var s = '<svg class="medal-svg" viewBox="-100 -100 200 200" xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true">';
    s += '<circle r="97" stroke="' + c1 + '" stroke-width="1.6"/><circle r="92.5" stroke="' + c1 + '" stroke-width=".6"/>';
    s += '<polygon points="' + polar(0, 0, 16, 90, 70, TOP) + '" stroke="' + c1 + '" stroke-width="1.1" fill="' + c2 + '" fill-opacity=".12"/>';
    s += '<polygon points="' + polar(0, 0, 8, 68, 44, TOP) + '" stroke="' + c1 + '" stroke-width="1.3"/>';
    s += '<polygon points="' + polar(0, 0, 8, 68, 44, TOP + Math.PI / 8) + '" stroke="' + c1 + '" stroke-width=".9" stroke-opacity=".75"/>';
    s += '<circle r="38" stroke="' + c1 + '" stroke-width="1" fill="' + c2 + '" fill-opacity=".06"/>';
    for (var i = 0; i < 16; i++) { var a = TOP + i * Math.PI / 8; s += '<circle cx="' + (80 * Math.cos(a)).toFixed(1) + '" cy="' + (80 * Math.sin(a)).toFixed(1) + '" r="1.5" fill="' + c1 + '" stroke="none"/>'; }
    s += '<polygon points="' + polar(0, 0, 8, 24, 13, TOP) + '" fill="' + c1 + '" stroke="none"/><circle r="4" fill="' + c2 + '" stroke="none"/>';
    return s + '</svg>';
  }
  function rosette(c1, c2) {      // وردة رقم المادة
    return '<svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><polygon points="' + polar(0, 0, 8, 47, 34, TOP) + '" fill="' + c2 + '" fill-opacity=".14" stroke="' + c1 + '" stroke-width="3"/><circle r="27" fill="none" stroke="' + c1 + '" stroke-width="1.6" stroke-opacity=".7"/></svg>';
  }
  function divider(c) {
    return '<svg class="div-svg" viewBox="0 0 240 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="' + c + '" aria-hidden="true">'
      + '<path d="M4 12H96" stroke-width="1"/><path d="M144 12H236" stroke-width="1"/><path d="M20 8.5H84M156 8.5H220" stroke-width=".5" stroke-opacity=".6"/><path d="M20 15.5H84M156 15.5H220" stroke-width=".5" stroke-opacity=".6"/>'
      + '<polygon points="' + polar(120, 12, 8, 10.5, 6.2, TOP) + '" fill="' + c + '" stroke="none"/><circle cx="104" cy="12" r="2" fill="' + c + '" stroke="none"/><circle cx="136" cy="12" r="2" fill="' + c + '" stroke="none"/></svg>';
  }
  function corner(c) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" fill="none" stroke="' + c + '" stroke-linecap="round"><path d="M3 57V16Q3 3 16 3H57" stroke-width="1.6"/><path d="M9 57V20Q9 9 20 9H57" stroke-width=".7"/>'
      + '<polygon points="' + polar(19, 19, 8, 9, 5.2, TOP) + '" fill="' + c + '" stroke="none"/><circle cx="3" cy="3" r="2.4" fill="' + c + '" stroke="none"/><path d="M30 3Q34 8 39 3M3 30Q8 34 3 39" stroke-width=".9"/></svg>';
  }
  function patternTile(c, op) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="' + c + '" stroke-opacity="' + op + '" stroke-width="1">';
    s += '<polygon points="' + polar(32, 32, 8, 23, 13, TOP) + '"/><polygon points="' + polar(32, 32, 8, 23, 13, TOP + Math.PI / 8) + '" stroke-opacity="' + (op * 0.6) + '"/><circle cx="32" cy="32" r="6"/>';
    [[0, 0], [64, 0], [0, 64], [64, 64]].forEach(function (p) { s += '<polygon points="' + polar(p[0], p[1], 8, 14, 8, TOP) + '"/>'; });
    s += '<path d="M32 9V0M32 55v9M9 32H0M55 32h9" /><path d="M16 16L0 0M48 16L64 0M16 48L0 64M48 48l16 16" stroke-opacity="' + (op * 0.7) + '"/></svg>';
    return s;
  }
  var ORN = { polar: polar, uri: uri, medallion: medallion, rosette: rosette, divider: divider, corner: corner, patternTile: patternTile };

  /* ---------- تحليل الدفتر إلى نموذج الكتاب ---------- */
  function plainLines(t) { return String(t || '').split('\n').map(function (x) { return x.replace(/^\s*(?:[0-9\u0660-\u0669]{1,3}\s*[.)\-\u2013\u2014]|[\u2022\u25AA\u25CF*\-])\s*/, '').trim(); }).filter(Boolean); }
  function stemsOf(text) {
    var out = {}; C.template(C.norm(text)).forEach(function (w) { if (w !== '#' && w.length >= 4) out[w] = 1; });
    return Object.keys(out);
  }
  function collect(state, opt) {
    opt = opt || {};
    var cats = state.cats || [], notes = state.notes || [], chapters = [], entries = [], n = 0;
    cats.forEach(function (cat) {
      var ns = notes.map(function (x, i) { return { n: x, i: i }; }).filter(function (x) { return x.n.cat === cat.id; });
      if (!ns.length) return;
      ns.sort(function (a, b) { return ((a.n.ts || 0) - (b.n.ts || 0)) || (b.i - a.i); });     // الأقدم أولًا؛ وعند التساوي يبقى ترتيب الإدخال
      var kind = kindOf(cat);
      var no = chapters.length + 1;
      var ch = { id: 'ch' + no, no: no, cat: cat, name: cat.name, noun: kind.noun, sub: kind.sub, groups: [], count: ns.length };
      /* كل مادة تبقى في بابها (قائمتها) كما صنّفها صاحبها: لا تُقسَّم الأبواب إلى فصول بحسب ألفاظ تَرِد في المواد، فمثل عن التجارة يبقى في «الأمثال» */
      var g = { id: ch.id + '-g1', topic: 'other', name: '', entries: [] }; g.chapter = ch;
      ns.forEach(function (x) {
        var note = x.n; n++;
        var full = (note.head ? note.head + ' ' : '') + note.text;
        var e = { id: 'e' + n, no: n, note: note, chapter: ch, head: note.head || '', text: note.text, raw: note.raw || '', ts: note.ts || 0, topic: TOPIC_NAME[note.topic] && note.topic !== 'other' ? note.topic : 'other', stems: stemsOf(full), full: full };
        g.entries.push(e); entries.push(e);
      });
      ch.groups.push(g);
      chapters.push(ch);
    });
    // إحالات «انظر أيضًا»: مواد تشترك في ثلاث كلمات دالة فأكثر (وبنسبة تشابه معقولة)
    entries.forEach(function (a) {
      var cand = [];
      entries.forEach(function (b) {
        if (a === b) return;
        var set = {}, shared = 0; a.stems.forEach(function (w) { set[w] = 1; });
        b.stems.forEach(function (w) { if (set[w]) shared++; });
        var dice = 2 * shared / ((a.stems.length + b.stems.length) || 1);
        if (shared >= 3 && dice >= 0.22) cand.push({ e: b, s: shared + dice });
      });
      cand.sort(function (x, y) { return y.s - x.s; });
      a.refs = cand.slice(0, 2).map(function (x) { return x.e; });
    });
    var words = 0, tsMin = 0, tsMax = 0;
    entries.forEach(function (e) { words += String(e.full).split(/\s+/).filter(Boolean).length; if (e.ts) { tsMin = tsMin ? Math.min(tsMin, e.ts) : e.ts; tsMax = Math.max(tsMax, e.ts); } });
    var model = { chapters: chapters, entries: entries, stats: { entries: entries.length, chapters: chapters.length, words: words, from: tsMin, to: tsMax } };
    model.index = buildIndex(entries);
    model.topics = buildTopics(chapters);
    return model;
  }

  /* فهرس الكلمات الدالة: كلمة تتكرر في مادتين فأكثر (ولا في أغلب المواد) */
  var LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split('');
  function buildIndex(entries) {
    var df = {}, disp = {};
    entries.forEach(function (e) {
      var seen = {};
      String(e.full).replace(/[\u064B-\u065F\u0670\u0640]/g, '').split(/[^\u0621-\u064A]+/).forEach(function (tok) {
        if (tok.length < 3) return;
        var ks = C.keys(C.norm(tok)); if (!ks.length) return;
        var s = ks[0]; if (s.length < 3 || seen[s]) return;
        seen[s] = 1; (df[s] = df[s] || { n: [], form: {} }).n.push(e.no);
        var shown = tok.replace(/^(?:وال|فال|بال|كال|لل|ال|و|ف|ب|ل)(?=.{3,})/, '');
        df[s].form[shown] = (df[s].form[shown] || 0) + 1;
      });
    });
    var max = Math.max(2, Math.floor(entries.length * 0.6)), list = [];
    Object.keys(df).forEach(function (s) {
      var d = df[s]; if (d.n.length < 2 || d.n.length > max) return;
      var form = Object.keys(d.form).sort(function (a, b) { return d.form[b] - d.form[a] || a.length - b.length; })[0];
      list.push({ term: form, nums: d.n.slice().sort(function (a, b) { return a - b; }), count: d.n.length });
    });
    list.sort(function (a, b) { return b.count - a.count || (a.term < b.term ? -1 : 1); });
    list = list.slice(0, 160);
    var groups = {};
    list.forEach(function (t) {
      var first = C.norm(t.term).charAt(0); if (LETTERS.indexOf(first) < 0) first = 'ا';
      (groups[first] = groups[first] || []).push(t);
    });
    return LETTERS.filter(function (l) { return groups[l]; }).map(function (l) {
      return { letter: l, terms: groups[l].sort(function (a, b) { return a.term.localeCompare(b.term, 'ar'); }) };
    });
  }
  function buildTopics(chapters) {
    var by = {};
    var first = {};
    chapters.forEach(function (ch) { ch.groups.forEach(function (g) { if (g.topic === 'other') return; if (!first[g.topic]) first[g.topic] = g.id; (by[g.topic] = by[g.topic] || []).push.apply(by[g.topic], g.entries.map(function (e) { return e.no; })); }); });
    Object.keys(first).forEach(function (t) { var g = null; chapters.forEach(function (ch) { ch.groups.forEach(function (x) { if (x.id === first[t]) g = x; }); }); if (g && g.chapter.groups.length < 2) first[t] = g.chapter.id; });
    return TOPIC_ORDER.filter(function (t) { return by[t]; }).map(function (t) { return { name: TOPIC_NAME[t], gid: first[t], nums: by[t].sort(function (a, b) { return a - b; }) }; });
  }

  /* ---------- نص المادة ---------- */
  /* تدقيق طباعي عربي آمن (لا يغيّر المعنى ولا يُحفظ في المدوّنة، بل يُطبَّق عند إخراج الكتاب فقط):
     علامات الترقيم العربية بدل اللاتينية بين الحروف العربية، ولا فراغ قبل علامة الترقيم وفراغ واحد بعدها، وفراغ واحد بين الكلمات،
     وتنصيص «» بدل "" ، وقوسان بلا فراغ داخلهما، وحذف تكرار علامات الترقيم، وتصحيح «إنشاء الله» إلى «إن شاء الله». */
  var ARL = '\u0621-\u063A\u0641-\u0652';
  function tidy(s) {
    var t = C.clean(s).replace(/[ \t]+/g, ' ');
    t = t.replace(new RegExp('([' + ARL + '])\\s*,', 'g'), '$1،').replace(new RegExp('([' + ARL + '])\\s*;', 'g'), '$1؛').replace(new RegExp('([' + ARL + '])\\s*\\?', 'g'), '$1؟');
    t = t.replace(/"([^"\n]{1,300})"/g, '«$1»');
    t = t.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/«\s+/g, '«').replace(/\s+»/g, '»');
    t = t.replace(/\s+([،؛؟!.:])/g, '$1').replace(/([،؛؟])(?=[^\s\d\)»])/g, '$1 ');
    t = t.replace(/،{2,}/g, '،').replace(/؛{2,}/g, '؛').replace(/؟{2,}/g, '؟');
    t = t.replace(/(^|[\s(\u00AB])(?:\u0625|\u0627)\u0646\u0634\u0627\u0621 \u0627\u0644\u0644\u0647/g, '$1\u0625\u0646 \u0634\u0627\u0621 \u0627\u0644\u0644\u0647').replace(/(^|[\s(\u00AB])\u0627\u0646 \u0634\u0627\u0621 \u0627\u0644\u0644\u0647/g, '$1\u0625\u0646 \u0634\u0627\u0621 \u0627\u0644\u0644\u0647');
    return t.replace(/ {2,}/g, ' ');
  }
  /* مربّع جانبي لما هو مهم: سطر يبدأ بـ«مهم:» «تنبيه:» «ملاحظة:» «لا تنسَ:» … يُبرَز في الكتاب في مربّع بخطٍّ جانبي */
  var CALLOUTS = {
    'مهم': ['مهم', 'warn'], 'مهم جدا': ['مهم جدًّا', 'warn'], 'تنبيه مهم': ['تنبيه مهم', 'warn'], 'تنبيه': ['تنبيه', 'warn'], 'انتبه': ['انتبه', 'warn'],
    'لا تنس': ['لا تنسَ', 'warn'], 'تذكير': ['تذكير', 'note'], 'ملاحظه': ['ملاحظة', 'note'], 'ملاحظه مهمه': ['ملاحظة مهمة', 'warn'], 'فايده نفيسه': ['فائدة نفيسة', 'note'],
    'فايده مهمه': ['فائدة مهمة', 'note'], 'لطيفه': ['لطيفة', 'note'], 'خلاصه': ['الخلاصة', 'note'], 'تحذير': ['تحذير', 'warn']
  };
  function calloutOf(line) {
    var m = /^\s*\(?\s*([^:\uFF1A\-\u2013\u2014\n]{2,24}?)\s*\)?\s*[:\uFF1A\-\u2013\u2014]\s*(\S[\s\S]*)$/.exec(String(line || ''));
    if (!m) return null;
    var k = C.norm(m[1]).replace(/\s+/g, ' ').trim();
    k = k.replace(/^ال/, '');
    var d = CALLOUTS[k]; return d ? { label: d[0], cls: d[1], body: m[2].trim() } : null;
  }
  function inline(s) {
    s = tidy(s);
    return digits(esc(s)).replace(/\uE000([^\uE001]*)\uE001/g, '<span class="ay">$1</span>').replace(/([\uFD3E\uFD3F])([^\uFD3E\uFD3F]{1,400})([\uFD3E\uFD3F])/g, '<span class="v">$1$2$3</span>').replace(/\u00AB([^\u00BB]{1,400})\u00BB/g, '<span class="q">\u00AB$1\u00BB</span>').replace(/\(([^()\n]{2,60})\)/g, function (m, t) { return /[\u0621-\u064A]/.test(t) && !/[A-Za-z]/.test(t) ? '<span class="rf">(' + t + ')</span>' : m; });
  }
  function bodyHTML(text, fnText, numHTML, idAttr) {
    var lines = String(text || '').split('\n'), html = '', lead = null;
    lines.forEach(function (ln, i) {
      var m = /^(\s*(?:\(?([0-9\u0660-\u0669]{1,3})\s*([.)\-\u2013\u2014])|([\u2022\u25AA\u25CF\u25E6*])|(-)(?=\s))\s*)(.*)$/.exec(ln);
      var last = i === lines.length - 1, fn = last && fnText ? '<span class="fn">' + esc(fnText) + '</span>' : '';
      var co = !m ? calloutOf(ln) : null;
      if (co) { lead = null; html += '<aside' + (i === 0 && idAttr ? idAttr : '') + ' class="callout ' + co.cls + '"><span class="co-t">' + esc(co.label) + '</span><span class="co-b">' + inline(co.body) + fn + '</span></aside>'; return; }
      if (!m) { lead = null; html += '<p' + (i === 0 && idAttr ? idAttr : '') + '>' + (i === 0 && numHTML ? numHTML : '') + inline(ln.trim()) + fn + '</p>'; return; }
      var mark = digits(m[2] ? m[2] + m[3] : (m[4] || m[5])), kind = m[3] || m[4] || m[5], txt = m[6].trim(), sub = lead && lead !== kind;
      if (/[:\uFF1A]\s*$/.test(txt)) lead = kind; else if (lead === kind) lead = null;
      html += '<p' + (i === 0 && idAttr ? idAttr : '') + ' class="li' + (sub ? ' sub' : '') + (/[:\uFF1A]\s*$/.test(txt) ? ' lead' : '') + '"><span class="m">' + esc(mark) + '</span><span class="t">' + inline(txt) + fn + '</span></p>';
    });
    return html;
  }
  function footnoteText(e) {
    if (!e.raw) return '';
    var s = plainLines(e.raw).reduce(function (a, x, i) { return i ? a + (/[:\uFF1A]$/.test(a) ? ' ' : '، ') + x : x; }, '');
    if (s.length > 230) s = s.slice(0, 230).replace(/\s+\S*$/, '') + '…';
    return 'في الأصل: ' + s;
  }
  function nl(n) { return '<a class="nl" href="#e' + n + '">' + digits(n) + '</a>'; }
  function nlist(a) { return a.map(nl).join('، '); }
  /* عنوان المادة: عنوانها إن كان لها عنوان، وإلا أول كلامها إلى أقرب وقفة (حتى ثماني كلمات) */
  function entryTitle(e, max) {
    if (e.head) return digits(tidy(e.head));
    var t = String(e.text || '').split('\n')[0].replace(/^\s*(?:\(?[0-9\u0660-\u0669]{1,3}\s*[.)\-\u2013\u2014]|[\u2022\u25AA\u25CF\u25E6*]|-\s)\s*/, '').replace(/\s+/g, ' ').trim();
    var lim = max || 8, w = t.split(' '), out = [], i;
    for (i = 0; i < w.length && i < lim; i++) {
      out.push(w[i]);
      if (i >= 2 && /[.\u060C\u061B:\u061F!]$/.test(w[i])) { i++; break; }
    }
    var s = out.join(' ').replace(/[\s.\u060C\u061B:\u061F!\-]+$/, '');
    return digits(tidy(i < w.length ? s + '…' : s));
  }
  function refLabel(e) { return entryTitle(e, 6); }

  /* ---------- الأسماء البليغة ----------
     لكل كتاب اسم مسجوع على عادة عناوين الكتب، يناسب مادته أيًّا كانت. يُستخلص «المجال» من اسم المدوّنة إن كان معبّرًا،
     وإلا من موضوعات المواد وكلماتها (القرآن، الحديث، الفقه، العبادات، الأذكار، التزكية، اللغة، السيرة، الطب، التقنية،
     التجارة، التربية، الرؤى… وما لم يُعرف يُؤخذ من أكثر الكلمات تكرارًا)، ثم تُركَّب الأسماء من أنماط مضبوطة نحويًّا. */
  var TOPIC_DOMAIN = { quran: 'القرآن الكريم', hadith: 'الحديث الشريف', aqeeda: 'العقيدة', fiqh: 'الفقه', lugha: 'اللغة العربية', tarikh: 'التاريخ والسِّيَر' };
  var TOPIC_TITLES = {
    quran: ['الدر النظيم في فوائد القرآن الكريم', 'مفاتح التدبر في آي الذكر الحكيم', 'لطائف الإشارات في كتاب الله', 'نور البصائر في علوم القرآن'],
    hadith: ['الروض الباسم في فوائد الحديث الشريف', 'المصابيح المنيرة في السنة المطهّرة', 'الدرر المضيئة في الأحاديث النبوية', 'سراج الدجى في فقه الحديث'],
    fiqh: ['الدرر البهية في الفقه وأصوله', 'نهاية المطلب في قواعد الفقه', 'الفرائد السنية في مسائل الفقه', 'مفتاح الأحكام في الفقه'],
    lugha: ['الجوهر المكنون في علوم اللغة', 'نزهة الألباب في دقائق العربية', 'الروض الأنيق في لطائف اللغة'],
    aqeeda: ['الأنوار السنية في أصول العقيدة', 'اليواقيت الغوالي في العقيدة', 'مصباح اليقين في أصول الدين'],
    tarikh: ['العقد الفريد في التاريخ والسِّيَر', 'روض الأخبار في التاريخ والآثار', 'الدرر الكامنة في أخبار السالفين']
  };
  /* مجالات تُكتشف من كلمات المواد نفسها (على النص المطبَّع: بلا حركات، ة←ه، ى←ي، همزات←ا) */
  var DOMAINS = [
    { id: 'dreams', t: ['البدر المنير في تعبير الرؤيا', 'منتخب الكلام في تفسير الأحلام', 'الدر النضير في علم التعبير', 'مفتاح الرؤى في أصول التعبير'] },
    { id: 'worship', t: ['نور الخاشعين في أحكام الصلاة', 'مصباح المتطهرين في فقه الطهارة والصلاة', 'زاد المصلين في الصلاة والطهارة'] },
    { id: 'ibadat', t: ['مناهل العابدين في أحكام العبادات', 'الروض المعطار في الصيام والزكاة والحج', 'زاد القاصدين في فقه العبادات'] },
    { id: 'dhikr', t: ['حصن الذاكرين في الأذكار والأدعية', 'مفاتيح الفرج في الدعاء والذكر', 'لطائف الأسحار في الأذكار والأدعية'] },
    { id: 'tazkiya', t: ['مواهب القلوب في التزكية والرقائق', 'سُلَّم السالكين في الرقائق والتزكية', 'جلاء الأفئدة في أحوال القلوب'] },
    { id: 'seerah', t: ['الروض الأنف في السيرة النبوية', 'نفحات السيرة في هدي خير البرية', 'الدرر المضيئة في السيرة والشمائل'] },
    { id: 'language', t: ['نزهة الأدباء في اللغة والأدب', 'الجوهر المكنون في علوم البيان', 'روض الأدب في اللغة والشعر'] },
    { id: 'health', t: ['الدر الشافي في الصحة والعافية', 'نفحات العافية في الطب والصحة', 'منهل الأصحاء في الغذاء والدواء'] },
    { id: 'tech', t: ['مفاتيح الصنعة في التقنية والبرمجة', 'نفائس الصنعة في علوم الحاسوب', 'الدرر الرقمية في التقنية والبرمجة'] },
    { id: 'business', t: ['ميزان الأعمال في التجارة والإدارة', 'فرائد التجارة في الإدارة والأعمال', 'نخبة الأريب في شؤون التجارة'] },
    { id: 'family', t: ['غراس الأجيال في التربية والأسرة', 'مصابيح المربين في تربية الأبناء', 'بساتين الأسرة في التربية والتعليم'] }
  ];
  DOMAINS.forEach(function (dm) { var s = C.SUBJECTS.filter(function (x) { return x.id === dm.id; })[0]; dm.d = s.name; dm.re = s.re; });
  var POOLS = {
    general: ['البدر المنير في {d}', 'منتخب الكلام في {d}', 'الدرر المنثورة في {d}', 'الروض الأنيق في {d}', 'فرائد الفوائد في {d}', 'جواهر الحكم في {d}', 'نزهة الألباب في {d}', 'تحفة الأريب في {d}', 'مصباح الدجى في {d}', 'قلائد العقيان في {d}', 'الجوهر المكنون في {d}', 'الكوكب الدري في {d}', 'إتحاف النبيه في {d}', 'زبدة المقال في {d}', 'مفاتيح الفهوم في {d}', 'الأنوار السنية في {d}'],
    fawaid: ['فرائد الفوائد في {d}', 'الفوائد البهية في {d}', 'الدرر الغوالي في {d}', 'نثر الجواهر في {d}', 'قطف الثمار في {d}'],
    qawaid: ['الدرر الكامنة في قواعد {d}', 'الأسس المتينة في قواعد {d}', 'القواعد الحسان في {d}', 'نظم اللآلئ في ضوابط {d}'],
    usul: ['الأصول المحكمة في {d}', 'الأسس الراسخة في {d}', 'أصول الفهوم في {d}', 'مرتكزات العلم في {d}'],
    idaat: ['الإضاءات الساطعة في {d}', 'لطائف الإشارات في {d}', 'اللمحات المضيئة في {d}', 'مشكاة الأنوار في {d}', 'دقائق النظر في {d}']
  };
  function hashOf(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function joinAnd(a) { return a.map(function (x, i) { return i ? 'و' + x : x; }).join(' '); }
  var GENERIC_NAME = /^(?:مدونتي|المدونه|مدونه|دفتري|كتابي|الدفتر)?$/;
  function detectDomain(model) {
    var total = model.entries.length || 1, best = null, bd = 0, bt = 0, norms = model.entries.map(function (e) { return C.norm(e.full); });
    C.SUBJECTS.forEach(function (s) {
      var n = 0; norms.forEach(function (t) { if (s.re.test(t)) n++; });
      if (n > bd) { bd = n; best = s; }
    });
    if (!best || bd < Math.max(2, Math.ceil(total * 0.25))) return null;
    var dm = DOMAINS.filter(function (x) { return x.id === best.id; })[0], share = bd / total;
    return Object.assign({}, dm || { id: best.id, d: best.name, re: best.re, t: [] }, { share: share });
  }
  function domainOf(model, name, dm) {
    var nm = String(name || '').trim().replace(/^(?:مدونة|مدونتي|دفتر|دفاتر|كتاب)\s+/, '');
    if (nm && !GENERIC_NAME.test(C.norm(nm))) return nm;
    if (dm) return dm.d;
    var cnt = {}, best = null, bn = 0;
    model.entries.forEach(function (e) { if (e.topic !== 'other') cnt[e.topic] = (cnt[e.topic] || 0) + 1; });
    Object.keys(cnt).forEach(function (t) { if (cnt[t] > bn) { bn = cnt[t]; best = t; } });
    if (best && bn >= Math.max(2, model.entries.length * 0.4)) return TOPIC_DOMAIN[best];
    var top = null; (model.index || []).forEach(function (g) { g.terms.forEach(function (t) { if (!top || t.count > top.count) top = t; }); });
    if (top && top.count >= Math.max(3, Math.ceil(model.entries.length * 0.3))) return /^ال/.test(top.term) ? top.term : 'ال' + top.term;
    return 'العلوم والمعارف';
  }
  /* اقتراحات الأسماء: [{ title, sub }] مرتّبة بحسب مناسبتها لمحتوى الكتاب؛ والبداية تتغير مع seed */
  function suggestTitles(model, nbName, seed) {
    var dm = detectDomain(model), d = domainOf(model, nbName, dm);
    var counts = {}; model.chapters.forEach(function (ch) { counts[ch.cat.id] = ch.count; });
    var total = model.entries.length || 1, out = [], seen = {};
    function add(t) { if (!seen[t]) { seen[t] = 1; out.push(t); } }
    var named = String(nbName || '').trim() && !GENERIC_NAME.test(C.norm(nbName));
    if (dm && !named) dm.t.forEach(add);
    var cnt = {}; model.entries.forEach(function (e) { if (e.topic !== 'other') cnt[e.topic] = (cnt[e.topic] || 0) + 1; });
    if (!named) Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).forEach(function (t) { if (cnt[t] >= Math.max(2, total * 0.3) && TOPIC_TITLES[t]) TOPIC_TITLES[t].forEach(add); });
    ['fawaid', 'qawaid', 'usul', 'idaat'].forEach(function (id) { if ((counts[id] || 0) >= total * 0.5 && POOLS[id]) POOLS[id].forEach(function (t) { add(t.replace(/\{d\}/g, d)); }); });
    var gen = POOLS.general, start = hashOf(nbName + '|' + total) % gen.length;
    for (var i = 0; i < gen.length; i++) add(gen[(start + i) % gen.length].replace(/\{d\}/g, d));
    if (dm && named) dm.t.forEach(add);
    var sub = 'وفيه ' + joinAnd(model.chapters.map(function (c) { return c.name; }));
    var k = out.length ? ((seed || 0) % out.length + out.length) % out.length : 0;
    return out.slice(k).concat(out.slice(0, k)).map(function (t) { return { title: t, sub: sub }; });
  }


  /* ---------- مقدّمة وخاتمة بليغتان على طريقة الكتب العربية الكبرى، تختلف من كتاب إلى آخر ----------
     تُركَّب من أنماط مسجوعة متعددة تُختار بمفتاح ثابت من اسم الكتاب والمدوّنة وعدد المواد، فيختلف نص كل كتاب عن غيره، ويثبت لنفس الكتاب. */
  /* المقدمة على طريقة كبار المصنّفين: خطبة، ثم «أما بعد» وسبب التأليف مخاطِبًا القارئ، ثم فضل الموضوع بالتشبيه والقياس، ثم التسمية والمنهج، ثم وصية للقارئ، ثم التواضع والدعاء.
     تُنتقى كل فقرة من مجموعة مسجوعة بمفتاح ثابت من الكتاب، فيثبت نص الكتاب الواحد ويختلف عن غيره. لا ادعاءات من عندنا (مؤلف/مصادر). */
  var PF_OPEN = [
    'الحمد لله الذي علّم بالقلم، علّم الإنسان ما لم يعلم، والصلاة والسلام على من أُوتي جوامع الكلم، وعلى آله وصحبه ومن اهتدى بهديهم إلى يوم الدين.',
    'الحمد لله حمدًا يليق بجلال وجهه وعظيم سلطانه، والصلاة والسلام على نبيّنا محمد خير من بلّغ وبيّن، وعلى آله وأصحابه أجمعين.',
    'الحمد لله الذي جعل العلم نورًا يُهتدى به في الظلمات، ورفع أهله درجات، والصلاة والسلام على المبعوث رحمةً للعالمين، وعلى آله وصحبه الطيبين الطاهرين.',
    'الحمد لله رب العالمين، أنزل الكتاب تبيانًا لكل شيء، وجعل البيان من آياته، والصلاة والسلام على خاتم النبيين وإمام المرسلين.',
    'الحمد لله الذي أنعم علينا بنعمة العقل والبيان، وهدانا للعلم والإيمان، والصلاة والسلام على سيد ولد عدنان، وعلى آله وصحبه ما تعاقب الملوان.',
    'الحمد لله الذي بنعمته تتم الصالحات، وبفضله تُنال الدرجات، والصلاة والسلام على من أرسله الله بالبينات والهدى، وعلى آله وصحبه مصابيح الدجى.',
    'الحمد لله الذي رفع للعلم بناء، وجعل القلم للمعارف وعاء، وأنزل الكتاب هدىً وشفاء، والصلاة والسلام على من أُوتي الحكمة والبيان في أبلغ الأداء، وعلى آله وأصحابه الأتقياء الأصفياء.',
    'الحمد لله رب العالمين الذي علّم بالقلم وبيّن للمتعلمين، ورفع أهل العلم درجات في الدنيا والدين، والصلاة والسلام على خاتم النبيين وإمام المرسلين، وعلى آله وصحبه الغرّ الميامين، ومن سار على نهجهم إلى يوم الدين.',
    'الحمد لله الذي أنعم علينا بنعمة الفهم، وهدانا بالكتاب إلى سواء الحكم، وعلّمنا بالقلم ما لم نكن نعلم، والصلاة والسلام على سيد العرب والعجم، وعلى آله وصحبه ذوي الفضل والكرم.',
    'الحمد لله الواحد القهار، العزيز الغفار، مقلّب الليل والنهار، الذي جعل العلم نورًا يبدّد الأستار، والصلاة والسلام على نبيّه المختار، وعلى آله الأطهار وصحبه الأخيار.',
    'الحمد لله الذي أودع في الإنسان نعمة الفكر والعبارة، ويسّر له سبيل العلم والإشارة، وجعل الكتابة حفظًا للمعرفة وإنارة، والصلاة والسلام على من أرسله الله بالنور والبشارة، وعلى آله وصحبه أهل الصدق والطهارة.',
    'الحمد لله الذي خلق فسوّى، وقدّر فهدى، وعلّم الإنسان البيان فأبدى، والصلاة والسلام على من أنزل عليه الذكر هدى، وعلى آله وصحبه ما سرى ساري الدجى وأضاء الضحى.'
  ];
  var PF_AMMA = [
    'أما بعد، فإن العلم صيدٌ والكتابة قيده، فقيّد صيودك بالحبال الواثقة، وإن الفوائد تتناثر على الخاطر كما تتناثر الدرر، فمن لم يقيّدها فاته جُلُّها وضاع أكثرها.',
    'أما بعد، فإن خير ما صُرفت فيه الأوقات، وأنفع ما قُيّدت به الفوائد والمهمّات، ما كان في تحصيل العلم وحفظه وتقريبه؛ فإنه الباقي إذا فني المال، والصاحب إذا قلّ الرجال.',
    'وبعد، فما أحسن أن يجمع المرء ما تفرّق من علمه ومعارفه، فإن في الجمع حفظًا للشارد وتقريبًا للبعيد؛ وقد قيل قديمًا: من حفظ فرّ، ومن كتب قرّ، وما قُيّد بالقلم استقرّ في الأذهان وبقي على الأزمان.',
    'أما بعد، فاعلم – وفّقك الله – أن الكلمة إذا لم تُقيَّد طارت، وإذا كُتبت وحُفظت بقيت وأثمرت؛ وأن العلم إذا لم يُجمع تبدّد، وإذا نُظم في سلك الترتيب تأكّد وتخلّد.',
    'أما بعد، فإن للعلم أهلًا يعرفون قدره، وللفائدة طُلّابًا يقدّرون وزنها؛ وإنما يعرف الفضلَ ذووه، ولا يُدرك قيمةَ الدرّة إلا من أبصرها في عقدها المنظوم.',
    'وبعد، فإن في النفس إلى الجمع ميلًا، وفي القلب إلى الترتيب سبيلًا، ولكل ذي همّةٍ مقصدٌ ينتهي إليه، وغايةٌ يعتمد عليها؛ وما زال أهل العلم يجمعون ويؤلّفون، ويقيّدون ويصنّفون، حتى بقي لنا من أنوارهم ما نهتدي به.'
  ];
  var PF_WHY = [
    function (d) { return 'فإني ما زلتُ أقيّد ما يمرّ بي من ' + d + '، حتى تراكمت عندي المقيّدات وتفرّقت مواضعها، فرأيتُ أن أضمّها في كتاب واحد يحفظها من الضياع، ويقرّب لك الرجوع إليها.'; },
    function (d) { return 'ولقد كان في النفس أن أجمع ما تفرّق من ' + d + ' في موضع واحد مرتّب، يرجع إليه الطالب فيجد بغيته، وتقرّ به عين الباحث، فاستخرتُ الله وشرعتُ في الجمع والترتيب.'; },
    function (d) { return 'وكثيرًا ما تعرض للمرء فائدة في ' + d + ' ثم لا يجد لها موضعًا يأوي إليه فتذهب، فجعلتُ لها هذا الكتاب مقرًّا ومستودعًا، يأوي إليه كلّ شارد ويحفظ لك كلّ وارد.'; },
    function (d) { return 'فهذه مقيّدات في ' + d + ' جمعتُها على مهل، ثم هذّبتُها ورتّبتُها وصنعتُ لها الفهارس، لتكون للقارئ مرجعًا ميسّرًا، وللكاتب تذكرةً نافعة.'; },
    function (d) { return 'ولما رأيتُ تشتّت ما كتبتُه في ' + d + ' وتباعد أطرافه، عقدتُ العزم على جمعه في سلك واحد، وإخراجه في صورة كتاب تنتفع به أنت ومن بعدك.'; },
    function (d) { return 'وقد اجتمع لديّ من ' + d + ' ما يستحق أن يُجمع ويُرتَّب، فجعلتُه كتابًا على أبواب وفصول وفهارس، ليسهل عليك تناوله، ويقرب منك مأخذه.'; },
    function (d) { return 'فإن الفوائد تمرّ على الخاطر مرور الغيث إذا هطل وانهمر، فمن لم يقيّدها ذهبت أدراج الرياح، ومن قيّدها صارت له في الظلمات مصباحًا ونجاحًا؛ وقد كنتُ أقيّد ما يمرّ بي من ' + d + '، فاجتمعت عندي شوارد وأوابد، فآثرتُ أن أضمّها في كتاب يقرّب البعيد ويحفظ الشارد.'; },
    function (d) { return 'وإن الفهم نبتٌ والتدوين حصيده، فمن قيّد فقد حفظ، ومن أهمل فقد ضيّع وفرّط؛ وقد جمعتُ في هذا الكتاب ما قيّدتُه من ' + d + '، بعد أن كان نثرًا متفرّقًا ونُتفًا مبعثرة، فصار بحمد الله عقدًا منظومًا ونسقًا مرتّبًا.'; },
    function (d) { return 'فما أطيب العلم إذا دُوّن وحُرّر، وما أجمل الفائدة إذا قُيّدت وحُبّر! ولما رأيتُ ما اجتمع لديّ من ' + d + ' قد تكاثر وتنوّع، وتفرّق في الأوراق وتوزّع، عزمتُ على جمعه في سِفر واحد، يقرّب عليك البعيد، ويغنيك عن التنقيب والتبديد.'; },
    function (d) { return 'وللكلمة جناحان إن لم يُقيَّدا طارت، وللعلم أثرٌ إن لم يُسطَّر ضاع وذهب؛ وهذه مقيّدات في ' + d + ' جمعتُها على مهل، ثم بوّبتُها وفهرستُها، لتكون لك مرجعًا ميسّرًا، وتذكرةً ومحفوظًا مقرَّرًا.'; },
    function (d) { return 'فاستخرتُ الله وجمعتُ ورتّبتُ، وبوّبتُ وفصّلتُ، حتى صار ما اجتمع لديّ من ' + d + ' جامعًا لشتاته، مبيّنًا لمقاصده وغاياته، وكأنما كنتُ أنظم لك درًّا في سلك، وأجمع لك زهرًا في روض.'; },
    function (d) { return 'وهذه فوائد في ' + d + ' جمعتُها كما تُجمع اللآلئ في العقد، وأودعتُها صحيفةً أرجو أن تبقى على مرّ الأزمان والمدد؛ فإن الذكر يخبو بالنسيان، والكتابة تحفظه من الذهاب والهوان، وبها يُستعان على دوام العلم وبقائه.'; }
  ];
  var PF_FADL = [
    function (d) { return 'ولا يخفى عليك – وفّقك الله – أن شأن ' + d + ' عظيم، وأن موقعه من العلم كموقع الأساس من البنيان، والجذر من الشجر؛ من أحكمه استقام له ما فوقه، ومن أهمله تداعى عليه ما بناه.'; },
    function (d) { return 'واعلم – أيها القارئ الكريم – أن الكلام في ' + d + ' كالنهر إذا تفرّقت روافده؛ فمن جمعها في مجرى واحد أرواه ماؤه وعمّ نفعه، ومن تركها شتاتًا ذهبت بين الرمال ولم يُنتفع بها.'; },
    function (d) { return 'وإنما مَثَل ما قُيّد في ' + d + ' كمثل اللآلئ المنثورة؛ لا يُعرف قدرها حتى تُنظم في سلك، ولا يُحسن عقدها حتى يُعرف لكل حبّة موضعها من القلادة، فمن أحسن النظم أبرز الحسن، ومن أساءه أضاع الثمن.'; },
    function (d) { return 'وقد تأملتُ في ' + d + ' فرأيتُه كالبحر؛ من وقف على ساحله رأى زبده، ومن غاص في لجّته ظفر بدرّه، والغائص لا يبلغ الدرّ إلا بحبلٍ يشدّه وضوءٍ يهديه، فجعلتُ هذا الكتاب لك حبلًا وضوءًا.'; },
    function (d) { return 'فكم من فائدة في ' + d + ' لاحت كالبرق ثم خبت، وكم من نكتة مرّت كالطيف ثم نأت؛ ولو قُيّدت لبقيت كما يبقى النقش في الحجر، ولو أُهملت لذهبت كما تذهب الكتابة على وجه الماء.'; },
    function (d) { return 'وإن القلب ليسكن إلى ' + d + ' سكونَ الظمآن إلى الماء، والمسافر إلى الظلّ؛ فمن أراد الاستزادة منه فعليه بالجمع والترتيب، فإن الجمع يؤلّف بين الأشباه، والترتيب يدلّ على الوجوه.'; }
  ];
  var PF_FADL_DOM = {
    dreams: 'وإن علم الرؤى من أجلّ ما انصرفت إليه الهمم وأدقّه مسلكًا، وبابه يحتاج إلى فطنةٍ في اللفظ، ونظرٍ في الحال، ومعرفةٍ بالأصول والقرائن، وقياسِ الشبيه على شبيهه كما يُقاس النظير على نظيره.',
    worship: 'والعبادة غاية الخلق وسرّ الوجود، وأحكامها بابٌ جليل لا يستقيم العمل إلا بعلمه، فالعبادة بلا علم كالسير بلا دليل.',
    ibadat: 'والعبادة غاية الخلق وسرّ الوجود، وأحكامها بابٌ جليل لا يستقيم العمل إلا بعلمه، فالعبادة بلا علم كالسير بلا دليل.',
    dhikr: 'والذكر حياة القلوب وغذاء الأرواح، فمن لزمه أنِس به في الوحشة، واستنار به في الظلمة.',
    tazkiya: 'وصلاح القلب أصل صلاح الجسد، فمن عالج قلبه فقد عالج الأصل، ومن اشتغل بالفروع وأهمل الأصل كان كمن يسقي الفرع ويقطع الجذر.',
    seerah: 'وسيرة النبي ﷺ مدرسة الأخلاق ومعين الهدى، فيها كل خُلُق كريم تجلّى في أكمل صورة، وكل سبيل إلى الله تحقّق في أتمّ نموذج.',
    language: 'واللغة العربية وعاء المعاني ولسان الوحي، بها يُفهم الكتاب ويُعرف الخطاب، ومن أتقنها ملك مفاتيح المعاني، ومن جهلها سُدّت عليه الأبواب.',
    health: 'والعافية تاجٌ على رؤوس الأصحاء لا يراه إلا المرضى، وحفظ الصحة أيسر من استردادها، والوقاية خير من العلاج، وفي تدبير الغذاء والعادات سرٌّ عظيم.',
    tech: 'والتقنية لسان العصر وأداته، بها تُختصر المسافات وتُنجز الأعمال، ومن أحكمها ملك ناصية الزمان، ومن جهلها تجاوزه الركب.',
    business: 'والتجارة والإدارة عمارةٌ للأرض ومعاشٌ للناس، أصلها الصدق والأمانة وسرّها حسن التدبير، والمدير الحصيف كالربّان؛ يعرف الريح ويُحسن الشراع.',
    family: 'والأسرة لبنة المجتمع وغراسه، ومن أحسن تربية الصغير حصد في الكبر، فالتربية كالغرس؛ تحتاج إلى صبرٍ وسقي ورعاية حتى يُثمر.'
  };
  var PF_NAME = [
    function (t) { return 'وسمّيتُه «' + t + '»، وهو اسمٌ أرجو أن يوافق مسمّاه ويحقّق معناه.'; },
    function (t) { return 'وجعلتُ اسمَه «' + t + '»، سائلًا الله أن يبلّغه قصده ومبتغاه.'; },
    function (t) { return 'وأسميتُه «' + t + '»، والله أسأل أن يجعل لي منه أوفر نصيب من اسمه ومعناه.'; },
    function (t) { return 'وعنونتُه بـ«' + t + '»، عنوانًا يدلّ على مضمونه ويُنبئ عن محتواه.'; },
    function (t) { return 'وقد وسمتُه باسم «' + t + '».'; },
    function (t) { return 'وإني لأرجو أن يكون له من اسمه «' + t + '» حظٌّ وافر، وأن يوافق الاسمُ المسمّى فلا يختلفان.'; }
  ];
  var PF_ORDER = [
    function (n) { return 'وقد جعلتُه لك أبوابًا: ' + n + '؛ لتهتدي إلى مرادك بأيسر طريق، وتقف على بغيتك بأقرب سبيل.'; },
    function (n) { return 'ورتّبتُه على أبواب: ' + n + '؛ فمن أراد معنًى قصده من بابه، ومن طلب فائدةً أتاها من محرابه.'; },
    function (n) { return 'وجاء في أبواب: ' + n + '؛ وضعتُ كلّ فائدة في مكانها اللائق بها، كما يُوضع الجوهر في موضعه من العقد.'; }
  ];
  /* عظمة الكتاب وغايته، ثم بقاء الأثر: فقرتان إضافيتان مسجوعتان تُنتقى كل منهما بمفتاح الكتاب (لا آيات ولا أحاديث فيهما، فلا تكرار للشواهد) */
  var PF_GREAT = [
    function (d) { return 'وهذا كتابٌ جمعتُ فيه شتات ' + d + '، فجاء كالعِقد الفريد يزدان بدُرّه الناظر، وكالروض الأنيق يفوح عبيرُه للزائر؛ لا يملّ قارئُه من ترداده، ولا يستغني عنه طالبُه إذا أراد مُراده؛ فمن قرأه انتفع، ومن فهمه ارتفع، ومن عمل بما فيه فاز بالمنى والمأرب.'; },
    function (d) { return 'وإني لأرجو أن يكون هذا الكتاب في ' + d + ' كالسراج في الظلام، وكالمنهل العذب في الأيام؛ يهتدي به الحائر، ويطمئنّ إليه الخاطر، ويقصده الباحثُ فلا يرجع إلا بغنيمة، ويقرؤه الطالب فيجد فيه ما يُغنيه عن كثيرٍ من الأوراق والسِّيَر.'; },
    function (d) { return 'وما هذا الكتاب إلا بنيانٌ شُيّدت لبناته حجرًا حجرًا، وسُقيت غراسُه قطرةً قطرة، حتى اشتدّ عودُه وأينعت ثمارُه؛ فمن دخله في ' + d + ' وجد أبوابًا مفتوحة، وفصولًا مرتّبة، ومعاني مصفّاة كالماء الزلال، وفوائد منثورة كالدرر في الرمال.'; },
    function (d) { return 'وقد جعلتُه تذكرةً للناسي، وهداية للحائر، ومرجعًا للباحث، وأنيسًا للجالس؛ يفتح لك من أبواب ' + d + ' ما انغلق، ويبسط لك من المعاني ما ضاق، حتى كأنّ بين دفّتيه مجلسَ عالمٍ ناصح، يجيبك إذا سألت، ويرشدك إذا ضللت.'; },
    function (d) { return 'ولقد بذلتُ في هذا الكتاب من السهر ما يعلمه الله، ومن التقليب والتحرير ما تشهد به الصفحات؛ فنقّحتُ ما أشكل، وقيّدتُ ما أجمل، ورتّبتُ ما تفرّق من ' + d + ' ترتيبَ من يعلم أن الكتاب أمانةٌ في عنقه، وأن القارئ حقٌّ له عليه.'; }
  ];
  var PF_DURA = [
    'فيا من تقلّب هذه الصفحات، تأمّل؛ فإن الليالي تطوي الأعمار وتبقى الآثار، والأيام تُفني الأجساد ويبقى الكلم، وما نفع الناس بقي بعد صاحبه، ورحم الله من كتب فأفاد، وقرأ فاستفاد، ودعا لمن سبقه ومن لحقه بالسداد.',
    'وما أحسن أن يترك المرء أثرًا لا يزول بزوال صاحبه، وعلمًا ينتفع به من بعده، وكلمةً طيبة تُتلى كلما قُرئت، ويُدعى لكاتبها كلما ذُكرت؛ فذلك والله الحياة بعد الحياة.',
    'ولئن فنيتُ أنا وفنيت الأجيال، فإن الكلمة الصادقة لا تفنى بفنائهم، بل يتوارثها الخلَف عن السلف كما يُتوارث الإرث العظيم؛ وأرجو أن تبقى صفحات هذا الكتاب ما تعاقب الليل والنهار، وما دام للعلم طالبٌ وللحق قارئ.',
    'فإذا طُويت الصفحات ولم يبقَ من عمل المرء إلا ما قدّم، فأسأل الله أن يكون هذا العمل في صحيفة كاتبه وقارئه ومن أعان عليه، وأن يبارك فيه ما تعاقبت الأيام وتجددت الأعوام.',
    'ولعل الله أن يجعل لهذه الأوراق من القبول ما لم أكن أرجوه، وأن يكتب لها من البقاء ما يتجاوز عمر كاتبها؛ فإن الكلم الطيب يبقى، والعلم النافع لا يفنى، وما كان لله دام واتصل، وما كان لغير الله انقطع وانفصل؛ وكم من كتابٍ طوته الأيام وبقي أثره في صدور الأنام.'
  ];
  var PF_ADDR = [
    'فإن وجدتَ فيه – أيها القارئ الكريم – ما يسرّك فاحمد الله، ثم ادعُ لكاتبه بظهر الغيب، وإن وقعتَ فيه على ما يسوءك فالتمس له العذر، فالكمال عزيز، والنقص طبع البشر.',
    'وأنت، يا من بين يديه هذه الصحائف، لك غُنمها وعليّ غُرمها؛ فخذ منها ما صفا، ودع منها ما كدر، واعذر في الخطأ، وانصح في الزلل، فالدين النصيحة.',
    'فيا أيها القارئ، هذه بضاعتي بين يديك، فإن راقتك فأمسكها، وإن لم ترقك فأصلحها، وفي كلا الحالين لا تنسَ صاحبها من دعوة صالحة.',
    'فإذا قرأتَ فتأنَّ، وإذا انتفعتَ فاشكر، وإذا عثرتَ فاستر؛ فإن من ستر زلّة أخيه ستره الله.',
    'وأوصيك – أيها القارئ – بما أوصي به نفسي: أن تطلب العلم للعمل لا للجدل، وأن تجعل ما تقرؤه نورًا لا حجّةً عليك، فإن العلم ما نفع، وما عداه عناء.'
  ];
  var PF_MODEST = [
    'وإني لأعترف بالتقصير والقصور، وأرجو من الله العفو والغفور؛ فمن رأى فيه خللًا فليسدّه مأجورًا، ومن وجد فيه زللًا فليصلحه مشكورًا، وما توفيقي إلا بالله عليه توكلتُ وإليه أنيب.',
    'ولا أدّعي فيه العصمة ولا الاستقصاء، فالكمال لله وحده والبقاء؛ فما كان فيه من صواب فمن الله وفضله، وما كان من خطأ فمن نفسي والشيطان.',
    'وهذا جهد المقلّ، وبضاعة من لا يدّعي الكمال ولا الاستقلال؛ فإن أصبتُ فبفضل الله وتوفيقه، وإن أخطأتُ فأستغفره وأتوب، وأرجو من قارئه التنبيه والإصلاح بلا وجَل ولا غضب.',
    'والكمال لله وحده، وحسبي أني بذلتُ الوسع وأتعبتُ الفكر والقلم؛ فما وجدتَ فيه من نقصٍ فسُدَّه، وما رأيتَ من زللٍ فاغفره، وما عثرتَ عليه من خطأ فنبّه عليه شاكرًا مأجورًا.',
    'وهو عمل بشري يعتريه ما يعتري الأعمال من نقص وتقصير، ولا يخلو من هفوة وتقدير؛ فمن وقف على خطأ فلينبّه عليه برفق وتيسير.'
  ];
  var PF_DUA = [
    'والله أسأل أن ينفع به كاتبه وقارئه، وأن يجعله خالصًا لوجهه الكريم، وأن يغفر لنا ما فيه من زلل ونسيان، وأن يتقبّله منا بقبول حسن وإحسان، وصلّى الله على نبيّنا محمد وعلى آله وصحبه وسلّم تسليمًا كثيرًا.',
    'اللهم اجعل هذا العمل خالصًا لوجهك الكريم، نافعًا لعبادك في كل زمان وإقليم، وتقبّله منّي بقبولٍ حسن وفضلٍ عميم، وصلِّ وسلِّم على نبيّك محمد وآله وصحبه أجمعين.',
    'أسأل الله الكريم، رب العرش العظيم، أن يكتب لهذا الكتاب القبول والبركة، وأن يجعله ذخرًا لي يوم القيامة، يوم لا ينفع الإنسان إلا ما قدّم، وصلّى الله وسلّم على نبيّنا محمد.',
    'ومن الله وحده أرجو التوفيق والسداد، وأن يجعل هذا الجهد في ميزان الحسنات يوم المعاد، وأن يرزقنا العلم النافع والعمل الصالح والرشاد، وصلّى الله على سيدنا محمد وعلى آله وصحبه وسلّم.',
    'اللهم لك الحمد على ما يسّرت، ولك الشكر على ما أنعمتَ وأعنتَ، فتقبّل هذا القليل، وبارك فيه وفي من ينتفع به، واكتب لي ولقارئه الأجر الجزيل، وصلِّ على نبيّك الكريم وسلّم تسليمًا كثيرًا.',
    'وأرجو من الله العلي القدير، السميع البصير، أن يجعله علمًا ينتفع به صاحبه وقارئه، وأن يرزقنا علمًا نافعًا وعملًا صالحًا وقلبًا خاشعًا وبصيرة نيّرة، وصلّى الله على نبينا محمد وآله وصحبه وسلّم.'
  ];
  var CL_OPEN = [
    function (t) { return 'وبعدُ، فهذا آخر ما يسّر الله جمعه وترتيبه في «' + t + '»، وقد بذلتُ فيه من الجهد ما وسعته الطاقة؛ فإن بلغتَ آخره – أيها القارئ – فاحمد الله الذي بنعمته تتمّ الصالحات.'; },
    function (t) { return 'وقد انتهى بحمد الله وتوفيقه ما أردتُ جمعه في «' + t + '»، فجاء أبوابًا مرتّبة وفصولًا مهذّبة، ليسهل على الطالب الوصول، وتقرب عليه الأصول.'; },
    function (t) { return 'وهنا تُطوى الصحائف ويُختم السِّفر، وقد جعلتُ لك فيه فهارس تدلّك على مظانّ الفوائد وتقرّب عليك المطلوب، فإن أحسنتَ بها الاستعمال بلغتَ المراد.'; },
    function (t) { return 'فهذا ما قدّره الله من جمع «' + t + '» وترتيبه، أسأل الله أن يجعله نافعًا بين يديك، وأن يكتب لي ولك به أجرًا جزيلًا وثوابًا جميلًا.'; },
    function (t) { return 'ولقد كان في القلب عزمٌ فصار بتوفيق الله واقعًا؛ وهذا «' + t + '» بين يديك، فاقرأه بعين الرضا، وأصلح ما وجدتَ من خلل بلسان النصح لا بلسان اللوم.'; }
  ];
  var CL_ASK = [
    'فما كان فيه من صواب فبتوفيق الله وفضله ومنّته، وما كان فيه من خطأ أو نسيان فمن نفسي وغفلتي، وأستغفر الله منه وأتوب.',
    'وإن وجد القارئ فيه عيبًا فليسدّ الخلل مشكورًا، فالكمال لله وحده، والعصمة لأنبيائه ورسله.',
    'وأرجو ممن انتفع به ألّا ينساني من صالح دعائه، وأن يُصلح ما عثر عليه من زلل، فذلك من تمام النصح وكمال الإخاء.'
  ];
  var CL_END = [
    'وقد جمعتُ هذه الأوراق جمعَ من يعلم أن الكلمة أمانة، وأن الكتاب شاهدٌ لصاحبه أو عليه؛ فما كان فيه من حسنٍ فهو من فضل ربي، وما كان فيه من تقصيرٍ فالعذر فيه أني بشرٌ يُصيب ويُخطئ.',
    'وهكذا طُوي هذا السِّفر بعد طول سهرٍ وتحرير، وتكرار نظرٍ وتنقيح، وما أرجو من وراء ذلك إلا أن يجد فيه الطالب ضالّته، والباحث بغيته، والمتأمّل ما يشرح صدره ويُنير بصيرته.',
    'وإني لأودّع هذه الصفحات وداعَ من أودع فيها شطرًا من عمره، وبذل لها خلاصة فكره، فإن جاءت كما أردت فذلك من فضل الله، وإن قصرت فعذري أني اجتهدتُ، ومن اجتهد فله أجرٌ وإن لم يُصب.',
    'وليس لي من هذا الكتاب إلا أني جمعتُه وهذّبتُه ورتّبتُه، وما العلم إلا من الله وبه؛ فاللهم اجعله خالصًا لوجهك، نافعًا لعبادك، باقيًا ما بقيت الليالي، جاريًا لي ولقارئه أجره إلى يوم نلقاك.'
  ];
  var CL_DUA = [
    'وآخر دعوانا أن الحمد لله رب العالمين، وصلّى الله على نبيّنا محمد وعلى آله وصحبه أجمعين، وسلّم تسليمًا كثيرًا إلى يوم الدين.',
    'والحمد لله الذي بنعمته تتمّ الصالحات، وبفضله تُنال الدرجات، وصلّى الله على نبيّنا محمد وعلى آله وصحبه وسلّم تسليمًا كثيرًا.',
    'اللهم تقبّل منّا هذا العمل واغفر لنا ما فيه من زلل، وصلّى الله وسلّم على نبيّنا محمد وآله وصحبه أجمعين.',
    'سبحانك اللهم وبحمدك، أشهد أن لا إله إلا أنت، أستغفرك وأتوب إليك، وصلّى الله على نبيّنا محمد وعلى آله وصحبه وسلّم.'
  ];

  /* ---------- الشواهد: آياتٌ وأحاديثُ تُنصّ نصًّا حرفيًّا داخل بلاغة الخطبة (اقتباس مدمج)، لا في كتلة منفصلة ولا بعزو بين قوسين؛
     وتُذكر كل آية أو حديث مرة واحدة في الكتاب كله. الآيات بنصّها كما في المصحف (تُراجَع من مصدر موثوق لا من الذاكرة)، والأحاديث من الصحيحين أو المشهور الصحيح مع عزوها في سياق الجملة ---------- */
  var QS = '\uE000', QE = '\uE001';
  function q(t) { return QS + t + QE; }                       // آية مدمجة (تُلوَّن بلون التحبير في الكتاب)
  var HADITH = {
    tariq: ['من سلك طريقًا يلتمس فيه علمًا سهّل الله له به طريقًا إلى الجنة', 'فيما رواه مسلم'],
    thalath: ['إذا مات ابن آدم انقطع عمله إلا من ثلاث: صدقة جارية، أو علم يُنتفع به، أو ولد صالح يدعو له', 'فيما رواه مسلم'],
    ballighu: ['بلّغوا عني ولو آية', 'فيما رواه البخاري'],
    yufaqqih: ['من يُرد الله به خيرًا يفقّهه في الدين', 'فيما اتفق عليه الشيخان'],
    nasiha: ['الدين النصيحة', 'فيما رواه مسلم'],
    niyya: ['إنما الأعمال بالنيات', 'فيما اتفق عليه الشيخان'],
    juz46: ['الرؤيا الصالحة جزء من ستة وأربعين جزءًا من النبوة', 'فيما اتفق عليه الشيخان'],
    mubashirat: ['لم يبق من النبوة إلا المبشرات، قالوا: وما المبشرات؟ قال: الرؤيا الصالحة', 'فيما رواه البخاري'],
    minallah: ['الرؤيا الصالحة من الله، والحلم من الشيطان', 'فيما اتفق عليه الشيخان'],
    dua: ['الدعاء هو العبادة', 'فيما رواه أبو داود والترمذي'],
    mudgha: ['ألا وإن في الجسد مضغة إذا صلحت صلح الجسد كله، وإذا فسدت فسد الجسد كله، ألا وهي القلب', 'فيما اتفق عليه الشيخان'],
    sihha: ['نعمتان مغبون فيهما كثير من الناس: الصحة والفراغ', 'فيما رواه البخاري'],
    tajir: ['التاجر الصدوق الأمين مع النبيين والصديقين والشهداء', 'فيما رواه الترمذي'],
    raa: ['كلكم راع وكلكم مسؤول عن رعيته', 'فيما اتفق عليه الشيخان'],
    bayan: ['إن من البيان لسحرًا', 'فيما رواه البخاري'],
    kalima: ['والكلمة الطيبة صدقة', 'فيما اتفق عليه الشيخان'],
    shir: ['إن من الشعر حكمة', 'فيما رواه البخاري'],
    qawi: ['المؤمن القوي خير وأحب إلى الله من المؤمن الضعيف، وفي كل خير', 'فيما رواه مسلم'],
    hirs: ['احرص على ما ينفعك واستعن بالله ولا تعجز', 'فيما رواه مسلم'],
    jamal: ['إن الله جميل يحب الجمال', 'فيما رواه مسلم'],
    ahsan: ['إن من أحبكم إلي أحسنكم أخلاقًا', 'فيما رواه البخاري']
  };
  function hq(k) { var h = HADITH[k]; return h[1] + ': «' + h[0] + '»'; }      // «فيما رواه مسلم: «…»»
  /* لكل مجال: خطبة بآيته وحديثه، وفقرة شواهد أخرى في فضله، وخاتمة بدعاء أو شاهد؛ وما لا يُعرف له مجال يأخذ شواهد العلم والكتابة */
  var SHAHID = {
    dreams: {
      open: 'الحمد لله الذي جعل الرؤيا الصالحة بشرى للمؤمنين، وجعل في المنام آيةً للمتفكرين، فهو سبحانه ' + q('يتوفى الأنفس حين موتها والتي لم تمت في منامها فيمسك التي قضى عليها الموت ويرسل الأخرى إلى أجل مسمى') + '، والصلاة والسلام على من قال ' + hq('juz46') + '، وعلى آله وصحبه أجمعين.',
      ev: 'وقد جاء ذكر الرؤيا وتعبيرها في الكتاب العزيز، فقال الملك لمن حوله ' + q('أفتوني في رؤياي إن كنتم للرؤيا تعبرون') + '، وقال سبحانه ' + q('لقد صدق الله رسوله الرؤيا بالحق') + '؛ وقال النبي ﷺ ' + hq('mubashirat') + '، وقال ' + hq('minallah') + '؛ فمن هذه الأصول يُعلم أن للرؤيا شأنًا عظيمًا، وأن النظر فيها علمٌ له قواعد وضوابط، يحتاج صاحبه إلى فطنةٍ وورع.',
      dua: 'وأختم بدعاء نبي الله يوسف عليه السلام ' + q('رب قد آتيتني من الملك وعلمتني من تأويل الأحاديث فاطر السماوات والأرض أنت وليي في الدنيا والآخرة توفني مسلما وألحقني بالصالحين') + '؛ فاللهم علّمنا من تأويل الأحاديث، واجعلنا ممن يُحسن العبارة ويتّقي الظنّ والتخمين.'
    },
    worship: {
      open: 'الحمد لله الذي خلق الخلق لعبادته وهداهم إلى طاعته، فقال ' + q('وما خلقت الجن والإنس إلا ليعبدون') + '، والصلاة والسلام على من قال ' + hq('niyya') + '، وعلى آله وصحبه أجمعين.',
      ev: 'والعبادة لا تصحّ إلا بعلمٍ يُهتدى به وإخلاصٍ يُقصد به الله، قال تعالى ' + q('هل يستوي الذين يعلمون والذين لا يعلمون') + '، وقال النبي ﷺ ' + hq('yufaqqih') + '؛ فعلمُ العبادة أصلٌ لصحّتها، وسبيلٌ إلى قبولها.',
      dua: 'وأسأل الله أن يجعل العمل بما فيه خالصًا لوجهه، وقد قال النبي ﷺ ' + hq('dua') + '؛ فاللهم ارزقنا الإخلاص في القول والعمل.'
    },
    dhikr: {
      open: 'الحمد لله الذي جعل ذكره حياة القلوب وأُنس الأرواح، فهو القائل ' + q('ألا بذكر الله تطمئن القلوب') + '، والصلاة والسلام على من قال ' + hq('dua') + '، وعلى آله وصحبه أجمعين.',
      ev: 'والذكر والدعاء أقرب الأبواب إلى الله وأيسرها على العباد، فمن لزم الباب فُتح له، ومن أدمن الطرق دخل؛ وقد حكى الله دعاء الصالحين فقال ' + q('ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار') + '، فكان جامعًا لخير الدارين.',
      dua: 'وأسأل الله أن يتقبّل منا، ' + q('ربنا تقبل منا إنك أنت السميع العليم') + '.'
    },
    tazkiya: {
      open: 'الحمد لله مقلّب القلوب ومصلحها، وهو القائل ' + q('قد أفلح من زكاها') + '، والصلاة والسلام على من قال ' + hq('mudgha') + '، وعلى آله وصحبه أجمعين.',
      ev: 'وصلاح القلب مبدأ كل صلاح، وفساده مبدأ كل فساد؛ فمن عالج قلبه عالج الأصل، ومن اشتغل بالظاهر وأهمل الباطن كان كمن يطلي الجدار وأساسه متصدّع؛ وقد قال سبحانه ' + q('ألا بذكر الله تطمئن القلوب') + '، فجعل الطمأنينة في الذكر لا في كثرة المتاع.',
      dua: 'اللهم يا مقلّب القلوب ثبّت قلوبنا على دينك، وآتِ نفوسنا تقواها وزكّها أنت خير من زكّاها.'
    },
    seerah: {
      open: 'الحمد لله الذي بعث فينا رسولًا منّا يتلو علينا آياته ويزكّينا، فجعله أسوةً للعالمين، فقال ' + q('لقد كان لكم في رسول الله أسوة حسنة') + '، والصلاة والسلام عليه وعلى آله وصحبه أجمعين.',
      ev: 'وسيرة النبي ﷺ أصدق ما يُقتدى به وأجمل ما يُروى؛ وقد قال ﷺ ' + hq('nasiha') + '؛ فمن أحبّ الأسوة فليطلبها في سيرته، ومن أراد الاهتداء فليأخذ من هديه.',
      dua: 'اللهم ارزقنا حبّ نبيّك ﷺ واتّباعه ظاهرًا وباطنًا، واحشرنا في زمرته.'
    },
    language: {
      open: 'الحمد لله الذي أنزل كتابه بلسانٍ عربيٍّ مبين، فقال ' + q('إنا أنزلناه قرآنا عربيا لعلكم تعقلون') + '، والصلاة والسلام على من قال ' + hq('bayan') + '، وعلى آله وصحبه أجمعين.',
      ev: 'والعربية وعاء الوحي ولسان البيان، قال تعالى ' + q('خلق الإنسان علمه البيان') + '، وقال النبي ﷺ ' + hq('kalima') + '؛ فمن أحسن الكلام ملك قلوب السامعين، ومن أتقن اللسان فُتحت له أبواب الفهم.',
      dua: 'اللهم علّمنا ما ينفعنا، وانفعنا بما علّمتنا، وبارك لنا في ألسنتنا وكتاباتنا.'
    },
    health: {
      open: 'الحمد لله الذي خلق فسوّى، وقدّر فهدى، وهو الشافي المعافي، قال خليله ' + q('وإذا مرضت فهو يشفين') + '، والصلاة والسلام على من قال ' + hq('sihha') + '، وعلى آله وصحبه أجمعين.',
      ev: 'والعافية من أجلّ النعم وأغلاها؛ وقد قال النبي ﷺ ' + hq('qawi') + '؛ فمن حفظ صحته حفظ دينه ودنياه، ومن أحسن التدبير في غذائه وراحته أعانه ذلك على الطاعة.',
      dua: 'اللهم إنا نسألك العفو والعافية في الدين والدنيا والآخرة، واجعل علمنا نافعًا لعبادك.'
    },
    tech: {
      open: 'الحمد لله الذي ' + q('علم آدم الأسماء كلها') + '، والصلاة والسلام على من قال ' + hq('tariq') + '، وعلى آله وصحبه أجمعين.',
      ev: 'والعلم بالصنعة والتقنية من عمارة الأرض التي استخلف الله فيها عباده، قال تعالى ' + q('هو أنشأكم من الأرض واستعمركم فيها') + '؛ فمن سلك طريق المعرفة بإتقانٍ وإخلاص كان له أجر النفع وبركة العلم.',
      dua: 'اللهم انفعنا بما علّمتنا، وعلّمنا ما ينفعنا، وزدنا علمًا.'
    },
    business: {
      open: 'الحمد لله الذي شرع لعباده المعاش وضبطه بالحلال، فقد ' + q('أحل الله البيع وحرم الربا') + '، والصلاة والسلام على من قال ' + hq('tajir') + '، وعلى آله وصحبه أجمعين.',
      ev: 'والتجارة عمارة الأرض ومعاش الناس، وأصلها الصدق والأمانة؛ وقد قال النبي ﷺ ' + hq('raa') + '؛ فالتاجر الحصيف يجمع بين حسن التدبير وطهارة الكسب.',
      dua: 'اللهم اكفنا بحلالك عن حرامك، وأغننا بفضلك عمّن سواك.'
    },
    family: {
      open: 'الحمد لله الذي جعل الأسرة سكنًا ومودة ورحمة، وأمر بصيانتها فقال ' + q('قوا أنفسكم وأهليكم نارا') + '، والصلاة والسلام على من قال ' + hq('raa') + '، وعلى آله وصحبه أجمعين.',
      ev: 'والتربية أمانة في الأعناق ومسؤولية بين يدي الله؛ فمن أحسن الغرس أثمر له في الكبر، ومن أهمل السقي ندم حين لا ينفع الندم؛ وقد قال سبحانه على لسان عباد الرحمن ' + q('ربنا هب لنا من أزواجنا وذرياتنا قرة أعين واجعلنا للمتقين إماما') + '.',
      dua: 'اللهم أصلح لنا أهلينا وذرياتنا، واجعلنا هداةً مهتدين.'
    }
  };
  SHAHID.ibadat = SHAHID.worship;
  SHAHID.poetry = {
    open: 'الحمد لله الذي ' + q('خلق الإنسان علمه البيان') + '، والصلاة والسلام على من قال ' + hq('shir') + '، وعلى آله وصحبه أجمعين.',
    ev: 'والشعر ديوان العرب وسجلّ أيامها، وفيه من الحكمة ما يُنتفع به؛ ومن جمع الجميل منه فقد صان للبيان ماء وجهه، وعلّم الناس أن الكلمة الجميلة رسولٌ بين القلوب، وقد قال سبحانه ' + q('وقولوا للناس حسنا') + '.',
    dua: 'اللهم علّمنا من البيان أحسنه، واجعل ألسنتنا بالحق ناطقة وبالخير ساعية.' };
  SHAHID.proverbs = {
    open: 'الحمد لله الذي ضرب الأمثال للناس ليتذكروا، وقال ' + q('وتلك الأمثال نضربها للناس وما يعقلها إلا العالمون') + '، والصلاة والسلام على من قال ' + hq('shir') + '، وعلى آله وصحبه أجمعين.',
    ev: 'والأمثال والحكم سوائر الكلم، تُقرّب البعيد وتُجلّي المعنى، وفي الكتاب العزيز ' + q('ويضرب الله الأمثال للناس لعلهم يتذكرون') + '؛ فمن حفظ الحكمة اتّعظ بتجارب الأولين واستغنى عن تجربة نفسه.',
    dua: 'اللهم ارزقنا الحكمة وفصل الخطاب، وبصّرنا بمواضع الاعتبار.' };
  SHAHID.science = SHAHID.space = SHAHID.animals = SHAHID.farming = SHAHID.geo = {
    open: 'الحمد لله الذي نبّهنا إلى النظر في ملكوته فقال ' + q('إن في خلق السماوات والأرض واختلاف الليل والنهار لآيات لأولي الألباب') + '، والصلاة والسلام على من قال ' + hq('tariq') + '، وعلى آله وصحبه أجمعين.',
    ev: 'والنظر في الكون عبادةٌ وعلم؛ فمن تأمّل في صنعة الله ازداد علمًا وإيمانًا، ' + q('إنما يخشى الله من عباده العلماء') + '، وهكذا كان الخشوع نتيجة المعرفة لا بديلًا عنها.',
    dua: 'اللهم ارزقنا علمًا نافعًا وبصيرةً في آياتك.' };
  SHAHID.law = SHAHID.politics = {
    open: 'الحمد لله العدل الحكَم، أمر عباده فقال ' + q('إن الله يأمركم أن تؤدوا الأمانات إلى أهلها وإذا حكمتم بين الناس أن تحكموا بالعدل') + '، والصلاة والسلام على من قال ' + hq('raa') + '، وعلى آله وصحبه أجمعين.',
    ev: 'والعدل أساس الملك وقوام الأمر؛ فمن ضبط الأنظمة وعرف الحقوق صان الناس من الظلم، وقد قال النبي ﷺ ' + hq('nasiha') + '، والنصح لأولي الأمر والعامة من تمامه.',
    dua: 'اللهم اجعلنا ممن يقيم العدل ويؤدي الأمانة إلى أهلها.' };
  SHAHID.psychology = SHAHID.selfdev = {
    open: 'الحمد لله الذي جعل للإنسان قدرةً على الإصلاح والتغيير، فقال ' + q('إن الله لا يغير ما بقوم حتى يغيروا ما بأنفسهم') + '، والصلاة والسلام على من قال ' + hq('hirs') + '، وعلى آله وصحبه أجمعين.',
    ev: 'وإصلاح النفس أول طريق الإصلاح؛ فمن أخذ بالأسباب واستعان بالله بلغ ما أراد، وقد قال النبي ﷺ ' + hq('qawi') + '؛ فالقوة في العزيمة كالقوة في البدن.',
    dua: 'اللهم أصلح لنا شأننا كله، ولا تكلنا إلى أنفسنا طرفة عين.' };
  SHAHID.social = {
    open: 'الحمد لله الذي جمّل الأخلاق وجعلها زينة المؤمن، والصلاة والسلام على من قال ' + hq('ahsan') + '، وعلى آله وصحبه أجمعين.',
    ev: 'وحسن الخلق أثقل ما في الميزان وأجمل ما يتزيّن به الإنسان؛ والعلاقات تقوم على الصدق وطيب الكلام وإخلاص النصح، وقد قال النبي ﷺ ' + hq('kalima') + '، وقال سبحانه ' + q('وقولوا للناس حسنا') + '.',
    dua: 'اللهم كما حسّنت خَلقنا فحسّن خُلُقنا.' };
  SHAHID.food = {
    open: 'الحمد لله الذي رزق من الطيبات وأباح الحلال، فقال ' + q('كلوا مما في الأرض حلالا طيبا') + '، والصلاة والسلام على من قال ' + hq('sihha') + '، وعلى آله وصحبه أجمعين.',
    ev: 'والطعام نعمةٌ تُشكر وتُحسن؛ فمن اجتمع له طيب الغذاء وحسن التدبير حفظ بدنه، وكان على الطاعة أقوى.',
    dua: 'اللهم بارك لنا فيما رزقتنا، واجعلنا من الشاكرين.' };
  SHAHID.sport = {
    open: 'الحمد لله الذي خلق فسوّى وقدّر فهدى، والصلاة والسلام على من قال ' + hq('qawi') + '، وعلى آله وصحبه أجمعين.',
    ev: 'والقوة في البدن والعزيمة من أسباب النفع والعمل؛ فمن حفظ لياقته وأحسن تدريبه كان أقدر على الطاعة وأنفع للناس، وقد قال النبي ﷺ ' + hq('sihha') + '.',
    dua: 'اللهم متّعنا بأسماعنا وأبصارنا وقوّتنا ما أحييتنا.' };
  SHAHID.arts = SHAHID.architecture = {
    open: 'الحمد لله الجميل الذي ' + q('أحسن كل شيء خلقه') + '، والصلاة والسلام على من قال ' + hq('jamal') + '، وعلى آله وصحبه أجمعين.',
    ev: 'والجمال في الصنعة والتصميم من محاسن الدين وآثار الفطرة؛ فمن أتقن صنعته وحسّن أثره أخذ بحظٍّ من هذا المعنى، وجعل للعين ما تستريح إليه وللقلب ما يطمئن به.',
    dua: 'اللهم زيّنّا بزينة الإيمان، واجعلنا هداةً مهتدين.' };
  SHAHID.history = {
    open: 'الحمد لله الذي قصّ علينا أحسن القصص، فقال ' + q('لقد كان في قصصهم عبرة لأولي الألباب') + '، والصلاة والسلام على من قال ' + hq('tariq') + '، وعلى آله وصحبه أجمعين.',
    ev: 'وفي أخبار الأمم والحضارات عبرةٌ لمن اعتبر؛ فمن قرأ التاريخ بعين الاعتبار اتّعظ بمن مضى وأحسن النظر فيما هو آتٍ، وقد حثّنا ربنا على ذلك فقال ' + q('أفلم يسيروا في الأرض فينظروا كيف كان عاقبة الذين من قبلهم') + '.',
    dua: 'اللهم اجعلنا ممن يستمعون القول فيتبعون أحسنه.' };
  SHAHID.math = {
    open: 'الحمد لله الذي ' + q('جعل الشمس ضياء والقمر نورا وقدره منازل لتعلموا عدد السنين والحساب') + '، والصلاة والسلام على من قال ' + hq('tariq') + '، وعلى آله وصحبه أجمعين.',
    ev: 'والحساب والمنطق من أدوات العقل في فهم الكون؛ فمن أتقن العدّ والقياس ضبط أمره وبلغ الدقة في علمه، وقد قال سبحانه ' + q('وكل شيء عنده بمقدار') + '.',
    dua: 'اللهم زدنا علمًا وفهمًا ودقةً في النظر.' };
  SHAHID.economy = SHAHID.business; SHAHID.cars = SHAHID.tech;
  SHAHID.prose = SHAHID.media = SHAHID.languages = SHAHID.language;
  /* شواهد العلم والكتابة لما لا مجال معروفًا له (تتنوع بمفتاح الكتاب) */
  var SHAHID_GEN = [
    { open: 'الحمد لله الذي ' + q('علم بالقلم علم الإنسان ما لم يعلم') + '، والصلاة والسلام على من قال ' + hq('tariq') + '، وعلى آله وصحبه أجمعين.',
      ev: 'وقد رفع الله شأن العلم وأهله، فقال ' + q('يرفع الله الذين آمنوا منكم والذين أوتوا العلم درجات') + '، وقال سبحانه ' + q('هل يستوي الذين يعلمون والذين لا يعلمون') + '؛ ومن اشتغل بتقييد العلم وجمعه فقد أخذ بنصيبٍ من هذا الفضل.',
      dua: 'وقد قال النبي ﷺ ' + hq('thalath') + '؛ فأرجو أن يكون هذا الكتاب من العلم الذي يُنتفع به، وأن يكتب الله لي ولقارئه ثوابه.' },
    { open: 'الحمد لله رب العالمين، أقسم بالقلم فقال ' + q('ن والقلم وما يسطرون') + '، والصلاة والسلام على من قال ' + hq('ballighu') + '، وعلى آله وصحبه أجمعين.',
      ev: 'والكتابة قيد العلم وحافظته؛ ومن جمع الفوائد في كتاب فقد خدم العلم وأعان على نشره، وقد قال تعالى ' + q('إنما يخشى الله من عباده العلماء') + '، وأمر نبيه فقال ' + q('وقل رب زدني علما') + '.',
      dua: 'ونسأل الله القبول، فنقول ' + q('ربنا تقبل منا إنك أنت السميع العليم') + '، وصلّى الله على نبينا محمد.' },
    { open: 'الحمد لله الذي أمرنا بطلب الزيادة من العلم، فقال لنبيه ' + q('وقل رب زدني علما') + '، والصلاة والسلام على من قال ' + hq('yufaqqih') + '، وعلى آله وصحبه أجمعين.',
      ev: 'وللعلم منزلةٌ لا تدانيها منزلة؛ قال تعالى ' + q('يرفع الله الذين آمنوا منكم والذين أوتوا العلم درجات') + '؛ فمن طلب العلم وقيّده فقد أراد الله به خيرًا بإذنه، ومن جمعه ورتّبه فقد حفظه لمن بعده.',
      dua: 'وقد قال النبي ﷺ ' + hq('nasiha') + '؛ فاللهم اجعل هذا العمل نصحًا لعبادك وعلمًا ينتفع به.' }
  ];
  function shahidOf(dm, seed) {
    var s = dm && dm.share >= 0.4 && SHAHID[dm.id];   // لا تُنسب شواهد مجال إلا لكتاب غلب عليه ذلك المجال
    if (s) return s;
    return SHAHID_GEN[hashOf(seed + ':shahid') % SHAHID_GEN.length];
  }

  function pickOf(pool, seed, salt) { return pool[hashOf(seed + ':' + salt) % pool.length]; }
  function seedOf(model, title, nbName) { return title + '|' + (nbName || '') + '|' + model.entries.length + '|' + model.chapters.length; }

  /* ---------- تحويل النموذج إلى HTML: طبعة كلاسيكية (غلاف قماشي مذهَّب، صفحة عنوان، جداول، هوامش، فهارس) ---------- */
  var BSM = 'بسم الله الرحمن الرحيم';
  function render(model, set) {
    set = set || {};
    var title = (set.title || '').trim() || 'كتاب', author = (set.author || '').trim();
    var sub = set.sub != null ? set.sub : 'وفيه ' + joinAnd(model.chapters.map(function (c) { return c.name; }));
    var date = hijri(Date.now(), { month: 'long', year: 'numeric' }), st = model.stats;
    var h = [], RULE = '<div class="rule"></div>';   // خطّان رفيعان بلا زخارف (الطبعة الرسمية: لا دوائر ولا نجوم ولا معيّنات)
    function corners() { return ''; }

    // الغلاف: قماش مذهَّب الحواف
    h.push('<section class="cover" id="cover"><div class="cover-frame">' + corners() + '</div><div class="cover-in">'
      + '<p class="cover-bsm">' + BSM + '</p><div class="cover-mid"><div class="cover-line"></div><h1 class="cover-title">' + esc(title) + '</h1><div class="cover-line"></div>'
      + (sub ? '<p class="cover-sub">' + esc(sub) + '</p>' : '') + '</div>'
      + '<div class="cover-foot">' + (author ? '<p class="cover-by"><span>جمع وترتيب</span>' + esc(author) + '</p>' : '') + '<p class="cover-date">الطبعة الأولى، ' + esc(date) + '</p></div></div></section>');

    // صفحة العنوان
    h.push('<section class="titlepage" id="titlepage"><div class="frame">' + corners() + '</div><div class="tp-in"><p class="tp-bsm">' + BSM + '</p>'
      + '<div class="tp-mid"><h1 class="tp-title">' + esc(title) + '</h1>' + RULE + (sub ? '<p class="tp-sub">' + esc(sub) + '</p>' : '') + '</div>'
      + '<div class="tp-foot">' + (author ? '<p class="tp-by"><span>جمع وترتيب</span><b>' + esc(author) + '</b></p>' : '') + '<p class="tp-ed">الطبعة الأولى</p><p class="tp-date">' + esc(date) + '</p><a class="to-toc" href="#toc">فهرس الموضوعات</a></div></div></section>');

    var dmo = detectDomain(model), sd = seedOf(model, title, set.nbName), shd = shahidOf(dmo, sd);

    // المقدّمة: بليغة ومختلفة من كتاب إلى آخر
    var anyRaw = model.entries.some(function (e) { return e.raw; }), multi = model.chapters.some(function (c) { return c.groups.length > 1; });
    var from = st.from ? hijri(st.from) : '', to = st.to ? hijri(st.to) : '', names = model.chapters.map(function (c) { return c.name; });
    var dom = domainOf(model, set.nbName, dmo);
    var nm = names.map(function (n) { return '«' + esc(n) + '»'; }).join('، ');
    var meth = [];
    if (multi) meth.push('قسّمتُ كل باب فصولًا بحسب موضوعه حيثما تنوّعت مسائله');
    meth.push('وجعلتُ له فهرسًا مفصّلًا يحيط بالأبواب والفصول والمواد، كل عنوانٍ فيه رابطٌ إلى موضعه');
    if (model.entries.some(function (e) { return String(e.text || '').split('\n').some(function (l) { return calloutOf(l); }); })) meth.push('ونبّهتُ على المهمّ في مربّعاتٍ جانبية يقع عليها البصر قبل غيرها');
    if (anyRaw) meth.push('وما اختصرتُه من العبارات ثم أتممتُ معناه بكلماتٍ يسيرة لا تُنشئ معنًى جديدًا، نبّهتُ على أصله في الهامش بقولي «في الأصل»');
    var methP = meth.length ? meth.slice(0, -1).join('، ') + (meth.length > 1 ? '، ' : '') + meth[meth.length - 1] + '.' : '';
    var fadl = pickOf(PF_FADL, sd, 'fadl')(dom) + (dmo && PF_FADL_DOM[dmo.id] ? ' ' + PF_FADL_DOM[dmo.id] : '');
    h.push('<div class="pgw"><section class="front preface"><h2 class="front-h" id="preface">مقدّمة</h2>' + RULE
      + '<p class="pre-first">' + inline(shd.open) + '</p>'
      + '<p>' + inline(pickOf(PF_AMMA, sd, 'amma') + ' ' + pickOf(PF_WHY, sd, 'why')(dom)) + '</p>'
      + '<p>' + inline(fadl) + '</p>'
      + '<p>' + inline(shd.ev) + '</p>'
      + '<p>' + inline(pickOf(PF_NAME, sd, 'name')(title) + ' ' + pickOf(PF_ORDER, sd, 'order')(nm) + (methP ? ' ' + methP : '')) + '</p>'
      + '<p>' + inline(pickOf(PF_GREAT, sd, 'great')(dom)) + '</p>'
      + '<p>' + inline(pickOf(PF_DURA, sd, 'dura')) + '</p>'
      + '<p>' + inline(pickOf(PF_ADDR, sd, 'addr')) + '</p>'
      + '<p>' + inline(pickOf(PF_MODEST, sd, 'modest')) + '</p><p>' + inline(pickOf(PF_DUA, sd, 'dua')) + '</p>'
      + (author ? '<p class="pre-sign">' + esc(author) + '<span>' + esc(date) + '</span></p>' : '') + '</section></div>');

    // فهرس الموضوعات: عميق (باب ثم فصل ثم مادة بعنوانها)، كل سطر رابط، ولا أعداد ولا أرقام مواد
    var toc = ['<li class="t0"><a href="#preface"><span class="tt">مقدّمة</span><span class="dots"></span></a></li>'];
    model.chapters.forEach(function (ch) {
      toc.push('<li class="t1"><a href="#' + ch.id + '"><span class="k">الباب ' + ordinal(ch.no) + ':</span><span class="tt">' + esc(ch.name) + '</span><span class="dots"></span></a></li>');
      ch.groups.forEach(function (g) {
        if (ch.groups.length > 1) toc.push('<li class="t2"><a href="#' + g.id + '"><span class="tt">فصل في ' + esc(g.name) + '</span><span class="dots"></span></a></li>');
        g.entries.forEach(function (e) { toc.push('<li class="t3' + (ch.groups.length > 1 ? ' deep' : '') + '"><a href="#' + e.id + '"><span class="tt">' + esc(entryTitle(e)) + '</span><span class="dots"></span></a></li>'); });
      });
    });
    toc.push('<li class="t0"><a href="#colophon"><span class="tt">خاتمة الكتاب</span><span class="dots"></span></a></li>');
    h.push('<div class="pgw"><nav class="front toc"><h2 class="front-h" id="toc">فهرس الموضوعات</h2>' + RULE + '<ol>' + toc.join('') + '</ol></nav></div>');

    // الأبواب
    model.chapters.forEach(function (ch, ci) {
      var s = '<section class="chapter"><div class="chap-open" id="' + ch.id + '"><div class="frame">' + corners() + '</div><div class="chap-in">'
        + '<p class="chap-no">الباب ' + ordinal(ch.no) + '</p><div class="cart"><h2 class="chap-title">' + esc(ch.name) + '</h2></div>'
        + '<p class="chap-sub">' + esc(ch.sub) + '</p><a class="to-toc" href="#toc">الرجوع إلى الفهرس</a></div></div><div class="chap-body">';
      ch.groups.forEach(function (g) {
        s += '<div class="grp">';
        if (ch.groups.length > 1) s += '<h3 class="fasl" id="' + g.id + '"><span class="fk">فصل في</span> <span class="fn-t">' + esc(g.name) + '</span></h3>';
        g.entries.forEach(function (e, gi) {
          var idA = ' id="' + e.id + '"';
          var body = bodyHTML(e.text, footnoteText(e), '', e.head ? '' : idA);
          s += '<article class="entry">'
            + (e.head ? '<h4 class="etitle"' + idA + '>' + esc(tidy(e.head)) + '</h4>' : '')
            + '<div class="ebody">' + body + '</div>'
            + (e.refs && e.refs.length ? '<p class="xref"><span>انظر أيضًا:</span> ' + e.refs.map(function (r) { return '<a href="#' + r.id + '">' + esc(refLabel(r)) + '</a>'; }).join('، ') + '</p>' : '')
            + '</article>';
        });
        s += '</div>';
      });
      h.push(s + '</div></section>');
    });

    // الخاتمة: بليغة ومختلفة، ثم «وكان الفراغ من…» على عادة المخطوطات
    var csd = seedOf(model, title, set.nbName);
    h.push('<section class="colophon"><div class="frame">' + corners() + '</div><div class="col-mid"><p class="col-t" id="colophon">خاتمة الكتاب</p>' + RULE
      + '<p class="col-b">' + esc(pickOf(CL_OPEN, csd, 'clo')(title)) + ' ' + esc(pickOf(CL_ASK, csd, 'ask')) + '</p>'
      + '<p class="col-b">' + esc(pickOf(CL_END, csd, 'cend')) + '</p>'
      + '<p class="col-b">' + inline(shd.dua) + '</p>'
      + '<p class="col-b">وكان الفراغ منه في ' + esc(date) + '. ' + esc(pickOf(CL_DUA, csd, 'cdua')) + '</p></div></section>');
    h.push('<section class="backcover" id="backcover"><div class="cover-frame">' + corners() + '</div></section>');
    return h.join('');
  }

  var api = { suggestTitles: suggestTitles, domainOf: domainOf, countText: countText, GENERIC: GENERIC, digits: digits, esc: esc, hijri: hijri, ordinal: ordinal, collect: collect, render: render, ORN: ORN, KIND: KIND, TOPIC_NAME: TOPIC_NAME, SHAHID: SHAHID, SHAHID_GEN: SHAHID_GEN, HADITH: HADITH, bodyHTML: bodyHTML, footnoteText: footnoteText, tidy: tidy, calloutOf: calloutOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BookCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
