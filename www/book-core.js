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
  function kindOf(cat) { return KIND[cat.id] || { noun: GENERIC.noun, one: GENERIC.one, du: GENERIC.du, pl: GENERIC.pl, sub: 'ما قُيِّد في هذا الباب مما يتعلّق ' + bi(cat.name) }; }
  /* عدد ومعدود بالنحو الصحيح: واحد، مثنى، من ٣ إلى ١٠ جمع، وما فوق مفرد منصوب */
  function countText(n, k) { return n === 1 ? k.one : n === 2 ? k.du : n <= 10 ? digits(n) + ' ' + k.pl : digits(n) + ' ' + k.noun; }
  var SP = '<i class="sp"></i>';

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
      var kind = kindOf(cat), by = {};
      ns.forEach(function (x) { var t = TOPIC_NAME[x.n.topic] && x.n.topic !== 'other' ? x.n.topic : 'other'; (by[t] = by[t] || []).push(x.n); });
      var no = chapters.length + 1;
      var ch = { id: 'ch' + no, no: no, cat: cat, name: cat.name, noun: kind.noun, sub: kind.sub, groups: [], count: ns.length };
      TOPIC_ORDER.forEach(function (t) {
        if (!by[t]) return;
        var g = { id: ch.id + '-g' + (ch.groups.length + 1), topic: t, name: TOPIC_NAME[t], entries: [] }; g.chapter = ch;
        by[t].forEach(function (note) {
          n++;
          var full = (note.head ? note.head + ' ' : '') + note.text;
          var e = { id: 'e' + n, no: n, note: note, chapter: ch, head: note.head || '', text: note.text, raw: note.raw || '', ts: note.ts || 0, stems: stemsOf(full), full: full };
          g.entries.push(e); entries.push(e);
        });
        ch.groups.push(g);
      });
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
  function inline(s) {
    return digits(esc(s)).replace(/([\uFD3E\uFD3F])([^\uFD3E\uFD3F]{1,400})([\uFD3E\uFD3F])/g, '<span class="v">$1$2$3</span>').replace(/\u00AB([^\u00BB]{1,400})\u00BB/g, '<span class="q">\u00AB$1\u00BB</span>');
  }
  function bodyHTML(text, fnText, numHTML, idAttr) {
    var lines = String(text || '').split('\n'), html = '', lead = null;
    lines.forEach(function (ln, i) {
      var m = /^(\s*(?:\(?([0-9\u0660-\u0669]{1,3})\s*([.)\-\u2013\u2014])|([\u2022\u25AA\u25CF\u25E6*])|(-)(?=\s))\s*)(.*)$/.exec(ln);
      var last = i === lines.length - 1, fn = last && fnText ? '<span class="fn">' + esc(fnText) + '</span>' : '';
      if (!m) { lead = null; html += '<p' + (i === 0 && idAttr ? idAttr : '') + '>' + (i === 0 && numHTML ? numHTML : '') + inline(ln.trim()) + fn + '</p>'; return; }
      var mark = digits(m[2] ? m[2] + m[3] : (m[4] || m[5])), kind = m[3] || m[4] || m[5], txt = m[6].trim(), sub = lead && lead !== kind;
      if (/[:\uFF1A]\s*$/.test(txt)) lead = kind; else if (lead === kind) lead = null;
      html += '<p class="li' + (sub ? ' sub' : '') + (/[:\uFF1A]\s*$/.test(txt) ? ' lead' : '') + '"><span class="m">' + esc(mark) + '</span><span class="t">' + inline(txt) + fn + '</span></p>';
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
  function refLabel(e) { return kindOf(e.chapter.cat).noun + ' ' + digits(e.no); }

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
    var dm = DOMAINS.filter(function (x) { return x.id === best.id; })[0];
    return dm || { id: best.id, d: best.name, re: best.re, t: [] };
  }
  function domainOf(model, name, dm) {
    var nm = String(name || '').trim().replace(/^(?:مدونة|مدونتي|دفتر|دفاتر|كتاب)\s+/, '');
    if (nm && !GENERIC_NAME.test(C.norm(nm))) return nm;
    if (dm) return dm.d;
    var cnt = {}, best = null, bn = 0;
    model.chapters.forEach(function (ch) { ch.groups.forEach(function (g) { if (g.topic !== 'other') cnt[g.topic] = (cnt[g.topic] || 0) + g.entries.length; }); });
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
    var cnt = {}; model.chapters.forEach(function (ch) { ch.groups.forEach(function (g) { if (g.topic !== 'other') cnt[g.topic] = (cnt[g.topic] || 0) + g.entries.length; }); });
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
  var PF_OPEN = [
    'الحمد لله الذي علّم بالقلم، علّم الإنسان ما لم يعلم، وجعل العلم نورًا يهدي إلى الصراط المستقيم، والصلاة والسلام على نبيّه الكريم، وعلى آله وصحبه أولي الفضل العظيم، ومن تبعهم بإحسان إلى يوم الدين.',
    'الحمد لله الذي رفع للعلم بناء، وجعل القلم للمعارف وعاء، وأنزل الكتاب هدىً وشفاء، والصلاة والسلام على من أُوتي الحكمة والبيان في أبلغ الأداء، وعلى آله وأصحابه الأتقياء الأصفياء.',
    'الحمد لله رب العالمين، الذي علّم بالقلم وبيّن للمتعلمين، ورفع أهل العلم درجات في الدنيا والدين، والصلاة والسلام على خاتم النبيين وإمام المرسلين، وعلى آله وصحبه الغرّ الميامين، ومن سار على نهجهم إلى يوم الدين.',
    'الحمد لله الذي أنعم علينا بنعمة الفهم، وهدانا بالكتاب إلى سواء الحكم، وعلّمنا بالقلم ما لم نكن نعلم، والصلاة والسلام على سيد العرب والعجم، وعلى آله وصحبه ذوي الفضل والكرم.',
    'الحمد لله الواحد القهار، العزيز الغفار، مقلّب الليل والنهار، الذي جعل العلم نورًا يبدّد الأستار، والصلاة والسلام على نبيّه المختار، وعلى آله الأطهار وصحبه الأخيار.',
    'الحمد لله الذي أودع في الإنسان نعمة الفكر والعبارة، ويسّر له سبيل العلم والإشارة، وجعل الكتابة حفظًا للمعرفة وإنارة، والصلاة والسلام على من أرسله الله بالنور والبشارة، وعلى آله وصحبه أهل الصدق والطهارة.'
  ];
  var PF_AMMA = [''];
  var PF_WHY = [
    function (d) { return 'أما بعد، فإن الفوائد تتناثر كالدرر، وتمرّ على الخاطر مرور الغيث إذا هطل وانهمر؛ فمن لم يقيّدها ذهبت أدراج الرياح، ومن قيّدها صارت له في الظلمات مصباحًا ونجاحًا. وقد كنتُ أقيّد ما يمرّ بي من ' + d + '، فاجتمعت عندي شوارد وأوابد، فآثرتُ أن أضمّها في كتاب يقرّب البعيد ويحفظ الشارد.'; },
    function (d) { return 'أما بعد، فإن العلم صيدٌ والكتابة قيده، وإن الفهم نبتٌ والتدوين حصيده؛ فمن قيّد فقد حفظ، ومن أهمل فقد ضيّع وفرّط. وقد جمعتُ في هذا الكتاب ما قيّدتُه من ' + d + '، بعد أن كان نثرًا متفرّقًا ونُتفًا مبعثرة، فصار بحمد الله عقدًا منظومًا ونسقًا مرتّبًا.'; },
    function (d) { return 'وبعد، فما أطيبَ العلمَ إذا دُوّن وحُرّر، وما أجملَ الفائدةَ إذا قُيّدت وحُبّر! وإني لما رأيتُ ما اجتمع لديّ من ' + d + ' قد تكاثر وتنوّع، وتفرّق في الأوراق وتوزّع، عزمتُ على جمعه في سفر واحد، يقرّب على الطالب البعيد، ويغني عن التنقيب والتبديد.'; },
    function (d) { return 'أما بعد، فللكلمة جناحان إن لم يُقيَّدا طارت، وللعلم أثرٌ إن لم يُسطَّر ضاع وذهب. وهذه مقيّدات في ' + d + ' جمعتُها على مهل، وهذّبتُها بعد تأمّلٍ وتمهّل، ثم بوّبتُها وفهرستُها، لتكون للقارئ مرجعًا ميسّرًا، وللكاتب تذكرةً ومحفوظًا مقرَّرًا.'; },
    function (d) { return 'وبعد، فإن في النفس إلى الجمع ميلًا، وفي القلب إلى الترتيب سبيلًا؛ وقد اجتمع لديّ من ' + d + ' ما يستحق أن يُنظم في سلك، ويُجعل في صحيفة كالفلك، فاستخرتُ الله وجمعتُ ورتّبتُ، وبوّبتُ وفصّلتُ، حتى صار هذا الكتاب جامعًا لشتاته، مبيّنًا لمقاصده وغاياته.'; },
    function (d) { return 'أما بعد، فهذه فوائد في ' + d + ' جمعتُها كما تُجمع اللآلئ في العقد، وأودعتُها صحيفةً أرجو أن تبقى على مرّ الأزمان والمدد؛ فإن الذكر يخبو بالنسيان، والكتابة تحفظه من الذهاب والهوان، وبها يُستعان على دوام العلم وبقائه، ويُستدرك ما فات من طارفه وتلاده.'; }
  ];
  var PF_NAME = [
    function (t) { return 'وسمّيتُه «' + t + '»، وهو اسمٌ أرجو أن يوافق مسمّاه ويحقّق معناه.'; },
    function (t) { return 'وجعلتُ اسمَه «' + t + '»، سائلًا الله أن يبلّغه قصده ومبتغاه.'; },
    function (t) { return 'وقد أسميتُه «' + t + '»، والله أسأل أن يجعل لي منه أوفر نصيب من اسمه ومعناه.'; },
    function (t) { return 'وعنونتُه بـ«' + t + '»، عنوانًا يدلّ على مضمونه ويُنبئ عن محتواه.'; }
  ];
  var PF_MODEST = [
    'وإني لأعترف بالتقصير والقصور، وأرجو من الله العفو والغفور؛ فمن رأى فيه خللًا فليسدّه مأجورًا، ومن وجد فيه زللًا فليصلحه مشكورًا، وما توفيقي إلا بالله عليه توكلتُ وإليه أنيب.',
    'ولا أدّعي فيه العصمة ولا الاستقصاء، فالكمال لله وحده والبقاء؛ فما كان فيه من صواب فمن الله وفضله، وما كان من خطأ فمن نفسي والشيطان، والله ورسوله منه بريئان.',
    'وهذا جهد المقلّ، وبضاعة من لا يدّعي الكمال ولا الاستقلال؛ فإن أصبتُ فبفضل الله وتوفيقه، وإن أخطأتُ فأستغفره وأتوب، وأرجو من قارئه التنبيه والإصلاح بلا وجَل ولا غضب.',
    'والكمال لله وحده، وحسبي أني بذلتُ الوسع وأتعبتُ الفكر والقلم؛ فما وجدتَ فيه من نقصٍ فسُدَّه، وما رأيتَ من زللٍ فاغفره، وما عثرتَ عليه من خطأ فنبّه عليه شاكرًا مأجورًا.',
    'وهو عمل بشري يعتريه ما يعتري الأعمال من نقص وتقصير، ولا يخلو من هفوة وتقدير؛ فمن وقف على خطأ فلينبّه عليه برفق وتيسير، ومن استفاد منه فليذكرني بدعوة في ظهر الغيب.'
  ];
  var PF_DUA = [
    'والله أسأل أن ينفع به كاتبه وقارئه، وأن يجعله خالصًا لوجهه الكريم، وأن يغفر لنا ما فيه من زلل ونسيان، وأن يتقبّله منا بقبول حسن وإحسان، وصلّى الله على نبيّنا محمد وعلى آله وصحبه وسلّم تسليمًا كثيرًا.',
    'اللهم اجعل هذا العمل خالصًا لوجهك الكريم، نافعًا لعبادك في كل زمان وإقليم، وتقبّله منّي بقبولٍ حسن وفضلٍ عميم، وصلِّ وسلِّم على نبيّك محمد وآله وصحبه أجمعين.',
    'أسأل الله الكريم، رب العرش العظيم، أن يكتب لهذا الكتاب القبول والبركة، وأن يجعله ذخرًا لي يوم لا ينفع مال ولا بنون إلا من أتى الله بقلب سليم، وصلّى الله وسلّم على نبيّنا محمد.',
    'ومن الله وحده أرجو التوفيق والسداد، وأن يجعل هذا الجهد في ميزان الحسنات يوم المعاد، وأن يرزقنا العلم النافع والعمل الصالح والرشاد، وصلّى الله على سيدنا محمد وعلى آله وصحبه وسلّم.',
    'اللهم لك الحمد على ما يسّرت، ولك الشكر على ما أنعمتَ وأعنتَ، فتقبّل هذا القليل، وبارك فيه وفي من ينتفع به، واكتب لي ولقارئه الأجر الجزيل، وصلِّ على نبيّك الكريم وسلّم تسليمًا كثيرًا.',
    'وأرجو من الله العلي القدير، السميع البصير، أن يجعله علمًا ينتفع به صاحبه وقارئه، وأن يرزقنا علمًا نافعًا وعملًا صالحًا وقلبًا خاشعًا وبصيرة نيّرة، وصلّى الله على نبينا محمد وآله وصحبه وسلّم.'
  ];
  var CL_OPEN = [
    function (t, a, b) { return 'وبعدُ، فهذا آخر ما يسّر الله جمعه وترتيبه، وأعان على تقييده وتهذيبه؛ وقد بلغت مواده ' + a + ' في ' + b + '، جمعتُها بعد تأمّلٍ وتحقيق، وسقتُها في أحسن نظامٍ وتنسيق.'; },
    function (t, a, b) { return 'وقد انتهى بحمد الله وتوفيقه ما أردتُ جمعه في «' + t + '»، وجاءت مواده ' + a + ' في ' + b + '، قد رُتّبت ترتيبًا يهدي إلى المقصود، ويدلّ على الموجود.'; },
    function (t, a, b) { return 'وهنا يُطوى السِّفر ويُختم الأثر، وقد اشتمل بفضل الله على ' + a + ' في ' + b + '، رُتّبت وفُهرست ليسهل الرجوع ويقرب المطلوب.'; },
    function (t, a, b) { return 'فهذا ما قدّره الله من جمع هذا الكتاب وترتيبه: ' + a + ' في ' + b + '، أسأل الله أن يجعلها نافعة، وبالقبول جامعة.'; }
  ];
  var CL_ASK = [
    'فما كان فيه من صواب فبتوفيق الله وفضله ومنّته، وما كان فيه من خطأ أو نسيان فمن نفسي وغفلتي، وأستغفر الله منه وأتوب.',
    'وإن وجد القارئ فيه عيبًا فليسدّ الخلل مشكورًا، فالكمال لله وحده، والعصمة لأنبيائه ورسله.',
    'وأرجو ممن انتفع به ألّا ينساني من صالح دعائه، وأن يُصلح ما عثر عليه من زلل، فذلك من تمام النصح وكمال الإخاء.'
  ];
  var CL_DUA = [
    'وآخر دعوانا أن الحمد لله رب العالمين، وصلّى الله على نبيّنا محمد وعلى آله وصحبه أجمعين، وسلّم تسليمًا كثيرًا إلى يوم الدين.',
    'والحمد لله الذي بنعمته تتمّ الصالحات، وبفضله تُنال الدرجات، وصلّى الله على نبيّنا محمد وعلى آله وصحبه وسلّم تسليمًا كثيرًا.',
    'ربَّنا تقبّل منّا إنك أنت السميع العليم، وتب علينا إنك أنت التواب الرحيم، وصلّى الله وسلّم على نبيّنا محمد وآله وصحبه أجمعين.',
    'سبحانك اللهم وبحمدك، أشهد أن لا إله إلا أنت، أستغفرك وأتوب إليك، وصلّى الله على نبيّنا محمد وعلى آله وصحبه وسلّم.'
  ];
  function pickOf(pool, seed, salt) { return pool[hashOf(seed + ':' + salt) % pool.length]; }
  function seedOf(model, title, nbName) { return title + '|' + (nbName || '') + '|' + model.entries.length + '|' + model.chapters.length; }

  /* ---------- تحويل النموذج إلى HTML: طبعة كلاسيكية (غلاف قماشي مذهَّب، صفحة عنوان، جداول، هوامش، فهارس) ---------- */
  var BSM = 'بسم الله الرحمن الرحيم';
  function render(model, set) {
    set = set || {};
    var title = (set.title || '').trim() || 'كتاب', author = (set.author || '').trim();
    var sub = set.sub != null ? set.sub : 'وفيه ' + joinAnd(model.chapters.map(function (c) { return c.name; }));
    var date = hijri(Date.now(), { month: 'long', year: 'numeric' }), st = model.stats;
    var h = [], RULE = '<div class="rule"><i class="sp"></i></div>', SEP = '<div class="sep">\u06DE</div>';
    function corners() { return '<i class="cn tl"></i><i class="cn tr"></i><i class="cn bl"></i><i class="cn br"></i>'; }

    // الغلاف: قماش مذهَّب الحواف
    h.push('<section class="cover" id="cover"><div class="cover-frame">' + corners() + '</div><div class="cover-in">'
      + '<p class="cover-bsm">' + BSM + '</p><div class="cover-mid"><div class="cover-line"></div><h1 class="cover-title">' + esc(title) + '</h1><div class="cover-line"></div>'
      + (sub ? '<p class="cover-sub">' + esc(sub) + '</p>' : '') + '</div>'
      + '<div class="cover-foot">' + (author ? '<p class="cover-by"><span>جمع وترتيب</span>' + esc(author) + '</p>' : '') + '<p class="cover-date">الطبعة الأولى ' + SP + ' ' + esc(date) + '</p></div></div></section>');

    // صفحة العنوان
    h.push('<section class="titlepage" id="titlepage"><div class="frame">' + corners() + '</div><div class="tp-in"><p class="tp-bsm">' + BSM + '</p>'
      + '<div class="tp-mid"><h1 class="tp-title">' + esc(title) + '</h1>' + RULE + (sub ? '<p class="tp-sub">' + esc(sub) + '</p>' : '') + '</div>'
      + '<div class="tp-foot">' + (author ? '<p class="tp-by"><span>جمع وترتيب</span><b>' + esc(author) + '</b></p>' : '') + '<p class="tp-ed">الطبعة الأولى</p><p class="tp-date">' + esc(date) + '</p><a class="to-toc" href="#toc">فهرس الموضوعات</a></div></div></section>');

    // الاستهلال
    h.push('<section class="epigraph" id="epigraph"><div class="ep-mid"><div class="rule"></div><p class="ep-verse">\uFD3E وَقُل رَّبِّ زِدْنِي عِلْمًا \uFD3F</p><p class="ep-ref">سورة طه، الآية ' + digits(114) + '</p><div class="rule"></div></div></section>');

    // المقدّمة: بليغة ومختلفة من كتاب إلى آخر
    var anyRaw = model.entries.some(function (e) { return e.raw; }), multi = model.chapters.some(function (c) { return c.groups.length > 1; });
    var from = st.from ? hijri(st.from) : '', to = st.to ? hijri(st.to) : '', names = model.chapters.map(function (c) { return c.name; });
    var sd = seedOf(model, title, set.nbName), dom = domainOf(model, set.nbName, detectDomain(model));
    var items = ['رُتِّبت المواد في أبواب بحسب القوائم التي دُوِّنت فيها: ' + names.map(function (n) { return '«' + esc(n) + '»'; }).join('، ') + '.'];
    if (multi) items.push('قُسِّم الباب إلى فصول بحسب الموضوع حيثما تنوّعت موضوعاته، ورُتِّبت المواد في كل فصل بحسب تاريخ تدوينها.');
    items.push('رُقِّمت المواد ترقيمًا متسلسلًا في الكتاب كله، وتُشير الإحالات والفهارس إلى هذه الأرقام.');
    if (anyRaw) items.push('ما كُتب مختصرًا وأُكمل معناه بكلمات يسيرة لا تُنشئ معنًى جديدًا، نُبِّه على أصله في الهامش بقولنا «في الأصل».');
    if (model.index.length) items.push('أُلحق بالكتاب فهرسٌ للكلمات الدالة يُرجَع منه إلى المواد المتقاربة.');
    h.push('<section class="front preface"><h2 class="front-h" id="preface">مقدّمة</h2>' + RULE
      + '<p class="pre-first">' + esc(pickOf(PF_OPEN, sd, 'open')) + '</p>'
      + '<p>' + esc(pickOf(PF_WHY, sd, 'why')(dom)) + ' ' + esc(pickOf(PF_NAME, sd, 'name')(title)) + '</p>'
      + '<p>وقد جاء الكتاب في ' + countText(st.chapters, BAB) + ': ' + names.map(function (n) { return '«' + esc(n) + '»'; }).join('، ') + '؛ وبلغت مواده ' + countText(st.entries, GENERIC) + '، تضمّ نحو ' + digits(st.words) + ' كلمة'
      + (from ? '، دُوِّنت في المدة من ' + esc(from) + (to && to !== from ? ' إلى ' + esc(to) : '') : '') + '.</p>'
      + '<h3 class="pre-sub">منهج الترتيب</h3><ol class="pre-list">' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>'
      + '<p>' + esc(pickOf(PF_MODEST, sd, 'modest')) + '</p><p>' + esc(pickOf(PF_DUA, sd, 'dua')) + '</p>'
      + (author ? '<p class="pre-sign">' + esc(author) + '<span>' + esc(date) + '</span></p>' : '') + '</section>');

    // فهرس الموضوعات
    var toc = ['<li class="t0"><a href="#preface"><span class="tt">مقدّمة</span><span class="dots"></span></a></li>'];
    model.chapters.forEach(function (ch) {
      toc.push('<li class="t1"><a href="#' + ch.id + '"><span class="k">الباب ' + ordinal(ch.no) + ':</span><span class="tt">' + esc(ch.name) + '</span><span class="dots"></span></a><span class="cnt">' + countText(ch.count, kindOf(ch.cat)) + '</span></li>');
      if (ch.groups.length > 1) ch.groups.forEach(function (g) { toc.push('<li class="t2"><a href="#' + g.id + '"><span class="tt">فصل في ' + esc(g.name) + '</span><span class="dots"></span></a></li>'); });
    });
    if (model.index.length || model.topics.length) toc.push('<li class="t0"><a href="#idx"><span class="tt">فهرس الكلمات الدالة</span><span class="dots"></span></a></li>');
    toc.push('<li class="t0"><a href="#colophon"><span class="tt">خاتمة الكتاب</span><span class="dots"></span></a></li>');
    h.push('<nav class="front toc"><h2 class="front-h" id="toc">فهرس الموضوعات</h2>' + RULE + '<ol>' + toc.join('') + '</ol></nav>');

    // الأبواب
    model.chapters.forEach(function (ch, ci) {
      var s = '<section class="chapter"><div class="chap-open" id="' + ch.id + '"><div class="frame">' + corners() + '</div><div class="chap-in">'
        + '<p class="chap-no">الباب ' + ordinal(ch.no) + '</p><div class="cart"><h2 class="chap-title">' + esc(ch.name) + '</h2></div>'
        + '<p class="chap-sub">' + esc(ch.sub) + '</p><p class="chap-count">' + countText(ch.count, kindOf(ch.cat)) + '</p><a class="to-toc" href="#toc">الرجوع إلى الفهرس</a></div></div><div class="chap-body">';
      ch.groups.forEach(function (g) {
        s += '<div class="grp">';
        if (ch.groups.length > 1) s += '<h3 class="fasl" id="' + g.id + '"><span class="fk">فصل في</span> <span class="fn-t">' + esc(g.name) + '</span></h3>';
        g.entries.forEach(function (e, gi) {
          var num = '<span class="en">' + digits(e.no) + '</span> ';
          var firstList = /^\s*(?:\(?[0-9\u0660-\u0669]{1,3}\s*[.)\-\u2013\u2014]|[\u2022\u25AA\u25CF\u25E6*]|-\s)/.test(e.text);
          var idA = ' id="' + e.id + '"';
          var body = bodyHTML(e.text, footnoteText(e), (!e.head && !firstList) ? num : '', (!e.head && !firstList) ? idA : '');
          s += '<article class="entry">'
            + (e.head ? '<h4 class="etitle"' + idA + '>' + num + esc(e.head) + '</h4>' : (firstList ? '<p class="enl"' + idA + '>' + num + '</p>' : ''))
            + '<div class="ebody">' + body + '</div>'
            + (e.refs && e.refs.length ? '<p class="xref"><span>انظر أيضًا:</span> ' + e.refs.map(function (r) { return '<a href="#' + r.id + '">' + esc(refLabel(r)) + '</a>'; }).join('، ') + '</p>' : '')
            + (e.ts ? '<p class="meta">دُوِّنت في ' + esc(hijri(e.ts)) + '</p>' : '') + '</article>'
            + (gi < g.entries.length - 1 ? SEP : '');
        });
        s += '</div>';
      });
      h.push(s + '</div></section>');
    });

    // الفهارس
    if (model.index.length || model.topics.length) {
      var ix = '<section class="back-matter index"><h2 class="front-h" id="idx">فهرس الكلمات الدالة</h2>' + RULE
        + '<a class="to-toc" href="#toc">الرجوع إلى الفهرس</a><p class="idx-note">الأرقام المذكورة هي أرقام المواد لا الصفحات، وكل اسم أو رقم رابطٌ ينقلك إلى موضعه.</p>';
      if (model.topics.length) {
        ix += '<h3 class="idx-sub">الموضوعات</h3>' + model.topics.map(function (t) { return '<p class="idx-term"><a class="il" href="#' + t.gid + '"><b>' + esc(t.name) + '</b></a><span class="idx-dots"></span><i>' + nlist(t.nums.slice(0, 14)) + '</i></p>'; }).join('');
      }
      if (model.index.length) {
        ix += '<h3 class="idx-sub">الكلمات</h3><div class="idx-cols">' + model.index.map(function (g) {
          return '<div class="idx-group"><div class="idx-letter"><span>' + (g.letter === 'ا' ? 'أ' : g.letter) + '</span></div>' + g.terms.map(function (t) {
            return '<p class="idx-term"><a class="il" href="#e' + t.nums[0] + '"><b>' + esc(t.term) + '</b></a><span class="idx-dots"></span><i>' + nlist(t.nums.slice(0, 14)) + '</i></p>';
          }).join('') + '</div>';
        }).join('') + '</div>';
      }
      h.push(ix + '</section>');
    }

    // الخاتمة: بليغة ومختلفة، ثم «وكان الفراغ من…» على عادة المخطوطات
    var csd = seedOf(model, title, set.nbName);
    h.push('<section class="colophon"><div class="frame">' + corners() + '</div><div class="col-mid"><p class="col-t" id="colophon">خاتمة الكتاب</p>' + RULE
      + '<p class="col-b">' + esc(pickOf(CL_OPEN, csd, 'clo')(title, countText(st.entries, GENERIC), countText(st.chapters, BAB))) + ' ' + esc(pickOf(CL_ASK, csd, 'ask')) + '</p>'
      + '<p class="col-b">وكان الفراغ منه في ' + esc(date) + '. ' + esc(pickOf(CL_DUA, csd, 'cdua')) + '</p>'
      + '<p class="col-f">نُضِّد بخطوط عربية حرّة (الأميري، الرقعة، الكوفي وغيرها) وأُخرج بأداة Paged.js المفتوحة المصدر.</p></div></section>');
    h.push('<section class="backcover" id="backcover"><div class="cover-frame">' + corners() + '</div></section>');
    return h.join('');
  }

  var api = { suggestTitles: suggestTitles, domainOf: domainOf, countText: countText, GENERIC: GENERIC, digits: digits, esc: esc, hijri: hijri, ordinal: ordinal, collect: collect, render: render, ORN: ORN, KIND: KIND, TOPIC_NAME: TOPIC_NAME, bodyHTML: bodyHTML, footnoteText: footnoteText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BookCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
