/* تنسيق الكتاب على طراز الطبعات الكلاسيكية: غلاف قماشي بختم ذهبي، صفحة عنوان بجدول مزدوج، جداول حول المتن،
   رأس جارٍ باسم الباب، ترقيم بين قوسين، هوامش سفلية، فواصل بين المواد، فهارس، وخاتمة على عادة المخطوطات.
   ثلاث طبعات بألوان وخطوط مختلفة. القياس A5. تُخرَج الصفحات بأداة Paged.js. */
(function (root) {
  'use strict';
  var K = root.BookCore || (typeof require !== 'undefined' ? require('./book-core.js') : null);
  var O = K.ORN;

  /* اللون الرئيسي للكتب الأسود (الطبعة السوداء، وهي الافتراضية)؛ وبقية الطبعات: عنّابي، أخضر زجاجي، كحلي، جلد بنّي؛ مع ذهب عتيق وورق دافئ وحبر فحمي.
     لا ألوان فاقعة ولا برتقالي: العناوين بدرجات داكنة مكتومة. */
  var THEMES = {
    sawda: {
      name: 'الطبعة السوداء', sw: ['#f5f2ea', '#151515', '#101010'], note: 'أسود فاخر بختم ذهبي، اللون الرئيسي للكتب',
      v: { page: '#f5f2ea', ink: '#111111', mute: '#5a5650', accent: '#151515', hi: '#7a1f26', gold: '#9a7b3f', rule: '#cfc8b4', cloth: '#101010', stamp: '#d4b46a', frame: 'thickthin',
        body: '"Amiri"', head: '"Amiri"', titlefont: '"Aref Ruqaa Ink"', sub: '"Gulzar"', kufi: '"Reem Kufi"', coverfont: '"Katibeh"', chapfont: '"Aref Ruqaa Ink"', num: '"Amiri"', marg: '"Noto Naskh Arabic"',
        pfont: '"Scheherazade New"', pink: '#4a362a',
        titlesize: '46pt', chapsize: '48pt', headw: '700', bodysize: '12.7pt', substyle: 'normal' }
    },
    unnabiyya: {
      name: 'الطبعة العنّابية', sw: ['#f4efe3', '#6e1a2c', '#4a1220'], note: 'عنّابي داكن وذهب عتيق، كالطبعات الرسمية',
      v: { page: '#f4efe3', ink: '#1b1714', mute: '#6a5f52', accent: '#6e1a2c', hi: '#6e1a2c', gold: '#9a7b3f', rule: '#cfc3a6', cloth: '#4a1220', stamp: '#d6b66b', frame: 'thickthin',
        body: '"Amiri"', head: '"Amiri"', titlefont: '"Aref Ruqaa Ink"', sub: '"Gulzar"', kufi: '"Reem Kufi"', coverfont: '"Katibeh"', chapfont: '"Aref Ruqaa Ink"', num: '"Amiri"', marg: '"Noto Naskh Arabic"',
        pfont: '"Scheherazade New"', pink: '#4d2a32',
        titlesize: '46pt', chapsize: '48pt', headw: '700', bodysize: '12.7pt', substyle: 'normal' }
    },
    khadra: {
      name: 'الطبعة الخضراء', sw: ['#f4f1e6', '#1d4d3b', '#17372b'], note: 'أخضر زجاجي وذهبي، خط ميرزا وشهرزاد',
      v: { page: '#f4f1e6', ink: '#16201c', mute: '#5f6b64', accent: '#1d4d3b', hi: '#1d4d3b', gold: '#9a7b3f', rule: '#cdc7ac', cloth: '#17372b', stamp: '#d6b66b', frame: 'double',
        body: '"Scheherazade New"', head: '"Mirza"', titlefont: '"Mirza"', sub: '"Amiri"', kufi: '"Reem Kufi"', coverfont: '"Aref Ruqaa Ink"', chapfont: '"Aref Ruqaa Ink"', num: '"Amiri"', marg: '"Noto Naskh Arabic"',
        pfont: '"Scheherazade New"', pink: '#2f4034',
        titlesize: '42pt', chapsize: '46pt', headw: '700', bodysize: '13pt', substyle: 'italic' }
    },
    nilia: {
      name: 'الطبعة الكحلية', sw: ['#f2f0e8', '#1c3566', '#14213d'], note: 'كحلي ملكي وفضي ذهبي، خط الرقعة ونسخ',
      v: { page: '#f2f0e8', ink: '#14192b', mute: '#5b6276', accent: '#1c3566', hi: '#1c3566', gold: '#9a8048', rule: '#cac6b4', cloth: '#14213d', stamp: '#d8c48e', frame: 'single',
        body: '"Noto Naskh Arabic"', head: '"Aref Ruqaa"', titlefont: '"Rakkas"', sub: '"Mirza"', kufi: '"Reem Kufi"', coverfont: '"Rakkas"', chapfont: '"Rakkas"', num: '"Amiri"', marg: '"Noto Naskh Arabic"',
        pfont: '"Scheherazade New"', pink: '#32395a',
        titlesize: '38pt', chapsize: '44pt', headw: '700', bodysize: '12.3pt', substyle: 'normal' }
    },
    jildiyya: {
      name: 'الطبعة الجلدية', sw: ['#f3ede0', '#4a2f1d', '#3a2618'], note: 'جلد بنّي وذهب، حبر فحمي وعناوين بنّية',
      v: { page: '#f3ede0', ink: '#1a1612', mute: '#6a5a4a', accent: '#4a2f1d', hi: '#4a2f1d', gold: '#8f6f3a', rule: '#cdbf9f', cloth: '#3a2618', stamp: '#cfae6a', frame: 'thickthin',
        body: '"Amiri"', head: '"Aref Ruqaa"', titlefont: '"Aref Ruqaa Ink"', sub: '"Gulzar"', kufi: '"Reem Kufi"', coverfont: '"Aref Ruqaa Ink"', chapfont: '"Aref Ruqaa Ink"', num: '"Amiri"', marg: '"Noto Naskh Arabic"',
        pfont: '"Scheherazade New"', pink: '#4f3a28',
        titlesize: '40pt', chapsize: '46pt', headw: '700', bodysize: '12.7pt', substyle: 'normal' }
    }
  };
  var DEFAULT_THEME = 'sawda';
  function theme(id) { return THEMES[id] || THEMES[DEFAULT_THEME]; }
  function palette(id) { var v = theme(id).v; return { gold: v.gold, accent: v.accent }; }

  /* خطوط يجب تحميلها قبل الترقيم كي لا تتغير مقاييس الصفحات */
  function fontSpecs(id) {
    var v = theme(id).v, seen = {}, out = [];
    [v.body, v.head, v.titlefont, v.sub, v.kufi, v.coverfont, v.chapfont, v.num, v.marg, v.pfont, '"Amiri Quran"'].forEach(function (f) {
      [400, 700].forEach(function (w) { var k = w + ' 16px ' + f; if (!seen[k]) { seen[k] = 1; out.push(k); } });
    });
    out.push('italic 400 16px "Amiri"');
    return out;
  }

  /* جدول الصفحة: مستطيل المتن من 15مم إلى 133مم أفقيًا ومن 21مم إلى 189مم رأسيًا في صفحة 148×210 */
  function frameSVG(color, style) {
    function rect(i, w, o) { return '<rect x="' + (15 + i) + '" y="' + (21 + i) + '" width="' + (118 - 2 * i) + '" height="' + (168 - 2 * i) + '" stroke-width="' + w + '"' + (o ? ' stroke-opacity="' + o + '"' : '') + '/>'; }
    var inner = style === 'double' ? rect(0, 0.9) + rect(1.5, 0.3) : style === 'single' ? rect(0, 0.8) + rect(2.2, 0.22, 0.7) : rect(0, 0.3) + rect(1.3, 1.1);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 210" preserveAspectRatio="none" fill="none" stroke="' + color + '">' + inner + '</svg>';
  }
  /* حبيبات ورق خفيفة (ضجيج كسوري بنّي شفاف) كي لا يكون الورق لونًا مسطّحًا */
  function grain() {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .36  0 0 0 0 .25  0 0 0 0 .12  0 0 0 .10 0"/></filter><rect width="200" height="200" filter="url(#n)"/></svg>';
  }
  function linen(c) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="6" height="6"><path d="M0 0H6M0 3H6" stroke="' + c + '" stroke-opacity=".07" stroke-width=".7"/><path d="M0 0V6M3 0V6" stroke="#000" stroke-opacity=".08" stroke-width=".5"/></svg>';
  }

  function rootVars(id) {
    var v = theme(id).v, g = [];
    Object.keys(v).forEach(function (k) { if (k !== 'frame') g.push('--bk-' + k + ':' + v[k]); });
    g.push('--bk-frame:' + O.uri(frameSVG(v.accent, v.frame)));
    g.push('--bk-linen:' + O.uri(linen(v.stamp)));
    g.push('--bk-paper:' + O.uri(grain()) + ', linear-gradient(90deg, rgba(110,75,30,.09), rgba(110,75,30,0) 6%, rgba(110,75,30,0) 94%, rgba(110,75,30,.07))');
    return ':root{' + g.join(';') + '}';
  }

  /* قواعد الطباعة والصفحات. تُمرَّر إلى Paged.js نصًّا */
  function css() {
    var PAGE_BG = 'background: var(--bk-frame) 0 0 / 148mm 210mm no-repeat, var(--bk-paper), var(--bk-page);';
    var HEAD = 'font: 700 11.5pt var(--bk-head); color: var(--bk-accent); width: 100%; text-align: center; vertical-align: bottom; padding-bottom: 8.5mm;';
    var NUM = 'font: 700 11.5pt var(--bk-num); color: var(--bk-accent); vertical-align: top; padding-top: 9.5mm;';
    return [
      '@counter-style abjad { system: fixed; symbols: "أ" "ب" "ج" "د" "هـ" "و" "ز" "ح" "ط" "ي" "ك" "ل" "م" "ن" "س" "ع" "ف" "ص" "ق" "ر" "ش" "ت" "ث" "خ" "ذ" "ض" "ظ" "غ"; suffix: ""; fallback: arabic-indic; }',
      '@page { size: 148mm 210mm; margin: 0; background: var(--bk-page); }',
      '@page cover { margin: 0; background: var(--bk-cloth); }',
      '@page backc { margin: 0; background: var(--bk-cloth); }',
      '@page frame { margin: 0; background: var(--bk-paper), var(--bk-page); }',
      '@page opener { margin: 0; background: var(--bk-paper), var(--bk-page); }',
      '@page front { margin: 27mm 21mm 29mm; ' + PAGE_BG,
      '  @bottom-center { content: "\\2013 " counter(page, abjad) " \\2013"; ' + NUM + ' } }',
      '@page body { margin: 27mm 21mm 29mm; ' + PAGE_BG,
      '  @top-center { content: string(chapname); ' + HEAD + ' }',
      '  @bottom-center { content: "\\2013 " counter(page, arabic-indic) " \\2013"; ' + NUM + ' } }',
      '@page back { margin: 27mm 21mm 29mm; ' + PAGE_BG,
      '  @top-center { content: "فهرس الكلمات الدالة"; ' + HEAD + ' }',
      '  @bottom-center { content: "\\2013 " counter(page, arabic-indic) " \\2013"; ' + NUM + ' } }',
      '@page back:first { @top-center { content: none; } }',

      '* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
      '.pagedjs_page { direction: ltr; font-family: var(--bk-body); color: var(--bk-ink); font-size: var(--bk-bodysize); line-height: 2.05; }',
      '.pagedjs_page p, .pagedjs_page h1, .pagedjs_page h2, .pagedjs_page h3, .pagedjs_page h4, .pagedjs_page ol, .pagedjs_page ul, .pagedjs_page li { margin: 0; padding: 0; }',
      '.pagedjs_page ol, .pagedjs_page ul { list-style: none; }',
      '.pagedjs_page a { color: inherit; text-decoration: none; }',
      '.rule { display: block; width: 34mm; height: 2.4pt; margin: 3.5mm auto; border-top: .9pt solid var(--bk-gold); border-bottom: .45pt solid var(--bk-gold); }',
      '.entry + .entry { margin-top: 7.5mm; }',

      /* الزوايا: معينات صغيرة على رؤوس الجدول */
      '.frame { position: absolute; inset: 11mm; border: 2.4pt solid var(--bk-accent); } .frame::before { content: ""; position: absolute; inset: 1.7mm; border: .6pt solid var(--bk-accent); }',

      /* الغلاف: قماش وختم ذهبي */
      '.cover, .backcover { page: cover; position: relative; width: 148mm; height: 209.6mm; overflow: hidden; color: var(--bk-stamp); background-color: var(--bk-cloth); background-image: var(--bk-linen); break-after: page; }',
      '.backcover { page: backc; break-after: auto; }',
      '.cover-frame { position: absolute; inset: 9mm; border: 2.2pt solid var(--bk-stamp); } .cover-frame::before { content: ""; position: absolute; inset: 2.2mm; border: .6pt solid var(--bk-stamp); }',
      '.cover-in { position: absolute; inset: 22mm 22mm; display: flex; flex-direction: column; justify-content: space-between; text-align: center; }',
      '.cover-bsm { font: 400 15pt/1.8 var(--bk-coverfont); color: var(--bk-stamp); }',
      '.cover-mid { text-align: center; }',
      '.cover-line { width: 62%; height: 0; margin: 0 auto; border-top: 2.2pt solid var(--bk-stamp); position: relative; } .cover-line::after { content: ""; position: absolute; left: 0; right: 0; top: 1.6mm; border-top: .6pt solid var(--bk-stamp); }',
      '.cover-title { margin: 10mm 0 10mm; font: 400 var(--bk-titlesize)/1.45 var(--bk-coverfont); color: var(--bk-stamp); }',
      '.pagedjs_page .cover-title { margin: 9mm 0 9mm; } .pagedjs_page .cover-sub { margin-top: 5mm; }',
      '.cover-title.long { font-size: 33pt; } .cover-title.xlong { font-size: 25pt; line-height: 1.6; }',
      '.cover-sub { margin-top: 6mm; font: 400 12.5pt/2 var(--bk-body); color: var(--bk-stamp); opacity: .95; }',
      '.cover-by { font: 700 15pt/1.9 var(--bk-head); color: var(--bk-stamp); } .cover-by span { display: block; font: 400 10.5pt var(--bk-marg); opacity: .85; }',
      '.cover-date { margin-top: 2mm; font: 400 10.5pt/1.8 var(--bk-marg); color: var(--bk-stamp); opacity: .85; }',

      /* صفحة العنوان والاستهلال والخاتمة */
      '.titlepage, .epigraph, .colophon { page: frame; position: relative; width: 148mm; height: 209.6mm; overflow: hidden; break-after: page; text-align: center; }',
      '.tp-in { position: absolute; inset: 24mm 22mm; display: flex; flex-direction: column; justify-content: space-between; }',
      '.tp-bsm { font: 700 14pt/1.8 var(--bk-head); color: var(--bk-ink); }',
      '.tp-kicker { display: none; }',
      '.tp-title { font: 400 var(--bk-titlesize)/1.5 var(--bk-titlefont); color: var(--bk-accent); } .tp-sub { margin-top: 2mm; font: 400 13pt/2.1 var(--bk-body); color: var(--bk-ink); }',
      '.tp-by span { display: block; font: 400 11pt var(--bk-marg); color: var(--bk-mute); } .tp-by b { font: 700 18pt/1.9 var(--bk-head); color: var(--bk-ink); }',
      '.tp-ed { margin-top: 3mm; font: 700 12pt var(--bk-head); color: var(--bk-accent); } .tp-date { font: 400 11pt var(--bk-marg); color: var(--bk-mute); }',
      '.epigraph { display: flex; align-items: center; justify-content: center; } .ep-mid { width: 100%; padding: 0 22mm; }',
      '.ep-verse { margin: 4mm 0; font: 400 25pt/2.3 "Amiri Quran", var(--bk-body); color: var(--bk-accent); } .ep-verse.long { font-size: 19pt; line-height: 2.2; } .ep-ref { margin-bottom: 4mm; font: 400 11pt var(--bk-marg); color: var(--bk-mute); }',
      '.colophon { display: flex; align-items: center; justify-content: center; } .col-mid { width: 100%; padding: 0 22mm; position: relative; }',
      '.col-t { font: 400 40pt/1.5 var(--bk-titlefont); color: var(--bk-accent); } .col-b { margin-top: 4mm; font: 400 12.4pt/2.3 var(--bk-pfont); color: var(--bk-pink); text-align: justify; text-align-last: center; }',
      '.col-f { margin-top: 12mm; font: 400 9.5pt/1.9 var(--bk-marg); color: var(--bk-mute); }',

      /* المقدمات */
      '.pagedjs_page_content > div, .pagedjs_margin-content { direction: rtl; }',
      '.front { page: front; }',
      '.front-h { font: 700 26pt/1.6 var(--bk-head); color: var(--bk-accent); text-align: center; break-after: avoid; }',
      /* المقدمة والخاتمة بخطٍّ مختلف (النسخ التقليدي) وحبرٍ بنّي داكن يميّزهما عن المتن (الأميري بحبر أسود)، كما في كبار الكتب */
      '.preface { break-after: page; } .preface p { margin-bottom: 2.8mm; text-align: justify; font: 400 12.2pt/2.3 var(--bk-pfont); color: var(--bk-pink); } .pre-first { font: 700 13.4pt/2.25 var(--bk-pfont) !important; color: var(--bk-pink); text-align: start !important; margin-top: 3mm; }',
      '.preface .front-h { color: var(--bk-pink); }',
      '.pre-sub { font: 700 15pt/1.9 var(--bk-head); color: var(--bk-accent); margin: 3mm 0 1mm; }',
      '.pre-list { counter-reset: pl; margin-bottom: 3mm; } .pre-list li { counter-increment: pl; padding-inline-start: 7mm; text-indent: -7mm; margin-bottom: 1.4mm; text-align: justify; }',
      '.pre-list li::before { content: "\\2022"; display: inline-block; width: 7mm; text-indent: 0; font-weight: 700; color: var(--bk-hi); }',
      '.pre-sign { margin-top: 5mm; text-align: end !important; font: 700 14pt/1.9 var(--bk-pfont); color: var(--bk-pink); } .pre-sign span { display: block; font: 400 10.5pt var(--bk-marg); color: var(--bk-mute); }',
      '.toc { break-after: page; } .toc ol { margin-top: 3mm; }',
      '.toc a { display: flex; align-items: baseline; gap: 2mm; }',
      '.toc a::after { content: target-counter(attr(href), page, arabic-indic); font: 700 11pt var(--bk-num); color: var(--bk-accent); min-width: 8mm; text-align: end; }',
      '.toc .dots { flex: 1; border-bottom: 1.2pt dotted var(--bk-ink); transform: translateY(-1.1mm); opacity: .55; }',
      '.toc .t0 { font: 700 13pt/2.4 var(--bk-head); }',
      '.toc .t1 { margin-top: 2mm; font: 700 15pt/2.1 var(--bk-head); color: var(--bk-accent); } .toc .t1 .k { font: 400 12pt var(--bk-body); color: var(--bk-ink); margin-inline-end: 1.4mm; }',
      '.toc .t2 { padding-inline-start: 7mm; font: 700 12pt/2 var(--bk-body); margin-top: .6mm; }',
      '.toc .t3 { padding-inline-start: 7mm; font: 400 10.8pt/1.85 var(--bk-body); } .toc .t3.deep { padding-inline-start: 14mm; } .toc .t3 a::after { font-size: 9.5pt; }',
      '.toc .t1 { break-after: avoid; } .toc .t2 { break-after: avoid; }',

      /* افتتاحية الباب */
      '.chap-open { page: opener; position: relative; width: 148mm; height: 209.6mm; overflow: hidden; break-before: page; break-after: page; }',
      '.chap-in { position: absolute; inset: 0 22mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }',
      '.chap-no { font: 700 15pt var(--bk-head); color: var(--bk-mute); margin-bottom: 8mm; }',
      '.cart { position: relative; margin-bottom: 6mm; min-width: 78mm; padding: 9mm 12mm; border: 2.2pt solid var(--bk-accent); } .cart::before { content: ""; position: absolute; inset: 1.6mm; border: .6pt solid var(--bk-accent); }',
      '.chap-title { position: relative; font: 400 var(--bk-chapsize)/1.45 var(--bk-chapfont); color: var(--bk-accent); string-set: chapname content(text); }',
      '.chap-sub { margin-top: 12mm; font: 400 14.5pt/2.3 var(--bk-sub); font-style: var(--bk-substyle); color: var(--bk-mute); }',

      /* متن الباب */
      '.chap-body { page: body; }',
      '.fasl { text-align: center; margin: 4mm 0 3mm; break-after: avoid; font: 700 17pt/1.9 var(--bk-head); color: var(--bk-accent); string-set: faslname content(text); } .fasl .fk { font-weight: 400; color: var(--bk-ink); }',
      '.entry { margin: 0; }',
      '.ay { color: var(--bk-hi); font-family: "Amiri Quran", var(--bk-body); font-size: 1.04em; }',
      '.rf { direction: rtl; unicode-bidi: isolate; white-space: nowrap; font-size: .86em; color: var(--bk-mute); }',
      '.callout { position: relative; display: block; margin: 4.2mm 0 3mm; padding: 3.4mm 4mm 2.4mm; border: .8pt solid var(--bk-hi); border-inline-start: 1.8mm solid var(--bk-hi); background: rgba(0,0,0,.028); break-inside: avoid; text-align: justify; }',
      '.callout.note { border-color: var(--bk-gold); border-inline-start-color: var(--bk-gold); }',
      '.callout .co-t { position: absolute; top: -3.1mm; inset-inline-start: 5mm; padding: 0 2.4mm; background: var(--bk-page); font: 700 10.5pt/1.4 var(--bk-head); color: var(--bk-hi); } .callout.note .co-t { color: var(--bk-accent); }',
      '.callout .co-b { display: block; font: 400 .97em/2 var(--bk-body); }',
      '.etitle { font: 700 15pt/1.8 var(--bk-head); color: var(--bk-accent); margin-bottom: .6mm; break-after: avoid; }',
      '.ebody p { margin: 0 0 1.4mm; text-align: justify; orphans: 2; widows: 2; }',
      '.ebody .li { padding-inline-start: 7.5mm; text-indent: -7.5mm; text-align: start; } .ebody .li .m { display: inline-block; width: 7.5mm; text-indent: 0; font-weight: 700; color: var(--bk-hi); }',
      '.ebody .li.sub { margin-inline-start: 8mm; } .ebody .li.lead { font-weight: 700; margin-top: 1mm; }',
      '.ebody .v { font: 400 1.07em/2.1 "Amiri Quran", var(--bk-body); color: var(--bk-hi); } .ebody .q { font-style: italic; }',
      '.xref { margin-top: .6mm; font: 400 10pt/1.9 var(--bk-marg); color: var(--bk-mute); } .xref span { color: var(--bk-hi); font-weight: 700; } .xref a { color: var(--bk-hi); }',
      '.meta { margin-top: .4mm; font: 400 8.8pt/1.8 var(--bk-marg); color: var(--bk-mute); text-align: end; }',
      '.fn { float: footnote; font: 400 9.8pt/1.85 var(--bk-marg); color: var(--bk-ink); }',
      '.fn::footnote-call { content: counter(footnote-call, arabic-indic); font: 700 8.5pt var(--bk-num); color: var(--bk-hi); vertical-align: super; line-height: 0; }',
      '.fn::footnote-marker { content: counter(footnote, arabic-indic) " - "; font-weight: 700; color: var(--bk-hi); }',
      '@footnote { margin-top: 3mm; padding-top: 2.2mm; background: linear-gradient(var(--bk-ink), var(--bk-ink)) right top / 34mm .6pt no-repeat; }',

      /* الفهارس */
      '.back-matter { page: back; break-before: page; break-after: page; }',
      '.idx-note { text-align: center; font: 400 10pt var(--bk-marg); color: var(--bk-mute); margin-bottom: 2mm; }',
      '.idx-sub { font: 700 15pt/1.9 var(--bk-head); color: var(--bk-accent); margin: 3mm 0 1mm; break-after: avoid; }',
      '.idx-cols { column-count: 2; column-gap: 8mm; }',
      '.idx-letter { margin: 2mm 0 .5mm; break-after: avoid; border-bottom: .6pt solid var(--bk-gold); } .idx-letter span { font: 700 14pt/1.7 var(--bk-head); color: var(--bk-accent); }',
      '.idx-term { display: flex; align-items: baseline; gap: 1.4mm; font: 400 11pt/1.8 var(--bk-body); } .idx-term b { font-weight: 700; } .idx-term .idx-dots { flex: 1; border-bottom: 1pt dotted var(--bk-ink); transform: translateY(-.9mm); opacity: .5; }',
      '.idx-term i { font: 400 9.5pt var(--bk-marg); font-style: normal; color: var(--bk-accent); max-width: 52%; text-align: end; }',


      /* روابط الفهارس: تظهر كروابط (تحتها خط منقّط) وتعمل داخل ملف PDF نفسه */
      '.idx-term a.il, .idx-term a.nl { color: var(--bk-accent); text-decoration: underline dotted; text-underline-offset: 1.2mm; }',
      '.idx-term a.il b { color: var(--bk-ink); }',
      '.pagedjs_page a.to-toc { display: block; margin-top: 7mm; text-align: center; font: 400 9pt var(--bk-marg); color: var(--bk-mute); letter-spacing: .02em; }',
      '.back-matter a.to-toc { margin: 0 0 1mm; }',
      '.tp-foot a.to-toc { margin-top: 5mm; font-size: 10pt; }',

      /* ما يُرى على الشاشة قبل الطباعة */
      '.pagedjs_pages { display: flex; flex-direction: column; align-items: center; gap: 8mm; padding: 4mm 0; }',
      '.pagedjs_page { box-shadow: 0 1.2mm 5mm rgba(0,0,0,.28); flex: none; }',
      '@media print { .pagedjs_pages { display: block; padding: 0; gap: 0; } .pagedjs_page { box-shadow: none; } }'
    ].join('\n');
  }

  var api = { THEMES: THEMES, DEFAULT_THEME: DEFAULT_THEME, theme: theme, palette: palette, fontSpecs: fontSpecs, rootVars: rootVars, css: css };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BookStyle = api;
})(typeof window !== 'undefined' ? window : globalThis);
