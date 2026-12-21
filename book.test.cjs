/* اختبار محرّك الكتاب (بلا متصفح): node book.test.cjs */
global.Classify = require('./www/classify.js');
const K = require('./www/book-core.js');
const S = require('./www/book-style.js');
let ok = 0, bad = 0;
const T = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FAIL ') + name + (cond ? '' : ' ' + (info || ''))); cond ? ok++ : bad++; };

const st = JSON.parse(require('fs').readFileSync(__dirname + '/tests/book-sample.json', 'utf8'));
const m = K.collect(st);
T('أبواب بعدد القوائم غير الفارغة', m.chapters.length === 5 && m.chapters.map(c => c.name).join() === 'فوائد,قواعد,أصول,إضاءات,تعبير الرؤى', m.chapters.map(c => c.name).join());
T('ترقيم متسلسل للمواد', m.entries.length === 14 && m.entries.every((e, i) => e.no === i + 1));
T('الأقدم أولًا داخل الفصل', m.chapters[0].groups[0].entries[0].text === 'عدد سور القرآن 114');
T('كل مادة تبقى في بابها دون فصول بحسب الألفاظ (لا تخرج مادة من قائمتها لذكر كلمة من موضوع آخر)', m.chapters.every(c => c.groups.length === 1) && !K.render(m, { title: 'ت' }).includes('class="fasl"') && m.chapters[0].groups[0].entries.length === 5, m.chapters.map(c => c.groups.length).join());

const empty = K.collect({ cats: st.cats, notes: [], topics: {} });
T('نموذج فارغ بلا أبواب', empty.chapters.length === 0 && empty.entries.length === 0);

const html = K.render(m, { title: 'عنوان تجريبي', author: 'فلان' });
T('كل المواد في الكتاب', (html.match(/class="entry"/g) || []).length === 14);
T('لكل مادة هدف رابط واحد على أول عنصر فيها', m.entries.every(e => (html.match(new RegExp(' id="' + e.id + '"', 'g')) || []).length === 1));
const allHrefs = Array.from(html.matchAll(/href="#([^"]+)"/g)).map(x => x[1]);
const allIds = new Set(Array.from(html.matchAll(/ id="([^"]+)"/g)).map(x => x[1]));
T('كل رابط داخلي له هدف موجود', allHrefs.length > 14 && allHrefs.every(h => allIds.has(h)), allHrefs.filter(h => !allIds.has(h)).join());
T('غلاف وصفحة عنوان وتقديم وفهرس وخاتمة', ['id="cover"', 'id="titlepage"', 'id="preface"', 'id="toc"', 'id="colophon"', 'id="backcover"'].every(x => html.includes(x)));
T('رابط فهرس لكل باب', m.chapters.every(c => html.includes('href="#' + c.id + '"')));
T('عنوان الكتاب والمؤلف يظهران', html.includes('عنوان تجريبي') && html.includes('فلان'));
const text = html.replace(/<[^>]+>/g, ' ');
T('أرقام الكتاب هندية لا لاتينية', !/[0-9]/.test(text), (text.match(/.{10}[0-9].{10}/) || [''])[0]);
T('الهامش «في الأصل» للبنود المكمَّلة', html.includes('في الأصل:'));
T('الآية تُميَّز بقوسيها', html.includes('<span class="v">'));
T('طبعة رسمية: لا فواصل ولا دوائر ولا نجوم ولا معيّنات زخرفية بين المواد أو في الإطارات', !/class="(?:sep|cn |sp)|\u06DE|<i class=/.test(html) && !/\.cn \{|\.sep \{|\.sp \{/.test(S.css()), (html.match(/class="(?:sep|cn |sp)|\u06DE|<i class=/) || [''])[0]);

// عدّ صحيح نحويًّا
const GEN = K.GENERIC;
T('العدد والمعدود', K.countText(1, GEN) === 'مادة واحدة' && K.countText(2, GEN) === 'مادتان' && K.countText(3, GEN) === '٣ مواد' && K.countText(10, GEN) === '١٠ مواد' && K.countText(11, GEN) === '١١ مادة');

// الأسماء البليغة
const a = K.suggestTitles(m, '', 0), b = K.suggestTitles(m, '', 0);
T('اقتراحات كثيرة ومتمايزة وثابتة', a.length >= 8 && new Set(a.map(x => x.title)).size === a.length && JSON.stringify(a) === JSON.stringify(b));
T('تتغير البداية مع seed', K.suggestTitles(m, '', 1)[0].title === a[1].title);
T('العنوان الفرعي من أسماء الأبواب', a[0].sub === 'وفيه فوائد وقواعد وأصول وإضاءات وتعبير الرؤى', a[0].sub);
const named = K.suggestTitles(m, 'مدونة الفقه', 0);
T('اسم المدوّنة يدخل في الاسم (بلا كلمة مدونة)', named.some(x => / في الفقه$/.test(x.title)) && !named.some(x => /مدونة/.test(x.title)), named[0].title);

// مجالات متنوعة غير مرتبطة بمثال بعينه
function mk(texts) { return K.collect({ cats: [{ id: 'fawaid', name: 'فوائد', builtin: true, kw: {} }], notes: texts.map((t, i) => ({ id: 'n' + i, cat: 'fawaid', text: t, ts: 1700000000000 + i, topic: null })), topics: {} }); }
const dream = K.suggestTitles(mk(['الرؤيا الصادقة بشرى', 'من رأى في منامه نورا', 'تعبير الأحلام يختلف باختلاف الرائي']), '', 0)[0].title;
T('كتاب في الرؤى باسم يناسبه', /الرؤ|الأحلام|التعبير/.test(dream), dream);
const dhikr = K.suggestTitles(mk(['من فوائد الاستغفار تفريج الهم', 'الدعاء سلاح المؤمن', 'ذكر الله يطمئن القلوب']), '', 0)[0].title;
T('كتاب في الأذكار باسم يناسبه', /الأذكار|الأدعية|الذاكرين|الدعاء/.test(dhikr), dhikr);
const tech = K.suggestTitles(mk(['البرمجة تحتاج صبرا', 'تطبيق الجوال يحتاج اختبارا', 'قاعدة البيانات يجب أن تُنسخ']), '', 0)[0].title;
T('كتاب في التقنية باسم يناسبه', /التقنية|البرمجة|الصنعة|الحاسوب|الرقمية/.test(tech), tech);
const odd = K.suggestTitles(mk(['الحديقة جميلة', 'الورد يحتاج ماء', 'الشجرة تحتاج تقليما']), '', 0)[0].title;
T('مجال مجهول: اسم صحيح البنية', / في /.test(odd) && odd.length > 8, odd);

// التصاميم
T('خمس طبعات أولها السوداء الرئيسية بألوان رسمية هادئة وخطوط', Object.keys(S.THEMES).length === 5 && Object.keys(S.THEMES)[0] === 'sawda' && S.DEFAULT_THEME === 'sawda' && Object.keys(S.THEMES).every(id => S.THEMES[id].v.accent && S.THEMES[id].v.body && S.THEMES[id].sw.length === 3));
T('متغيرات وقواعد الطباعة', S.rootVars('khadra').includes('--bk-accent:#1d4d3b') && S.css().includes('@page body') && S.rootVars('غير موجود').includes('--bk-cloth:#101010') && S.rootVars('amiriyya').includes('--bk-cloth:#101010'));


// المقدّمة والخاتمة: بليغتان، مختلفتان من كتاب إلى آخر، ثابتتان للكتاب نفسه
{
  const sec = (h, cls) => (h.match(new RegExp('<section class="' + cls + '[^>]*>[\\s\\S]*?</section>')) || [''])[0].replace(/<[^>]+>/g, ' ');
  const a1 = K.render(m, { title: 'البدر المنير في تعبير الرؤيا', author: 'فلان', nbName: 'الرؤى' });
  const a2 = K.render(m, { title: 'الدرر المنثورة في الفقه', author: 'فلان', nbName: 'الفقه' });
  const a3 = K.render(m, { title: 'البدر المنير في تعبير الرؤيا', author: 'فلان', nbName: 'الرؤى' });
  const p1 = sec(a1, 'front preface'), p2 = sec(a2, 'front preface'), c1 = sec(a1, 'colophon'), c2 = sec(a2, 'colophon');
  T('مقدّمة مطوّلة بصيغة الحمد والصلاة وأما بعد', p1.includes('الحمد لله') && /أما بعد|وبعد/.test(p1) && p1.split(/\s+/).length > 110, p1.slice(0, 80));
  T('مقدّمة كل كتاب تختلف عن غيره', p1 !== p2 && c1 !== c2, '');
  T('ثباتها للكتاب نفسه', sec(a1, 'front preface') === sec(a3, 'front preface') && sec(a1, 'colophon') === sec(a3, 'colophon'), '');
  T('اسم الكتاب يرد في المقدّمة والخاتمة', p1.includes('البدر المنير في تعبير الرؤيا') && (c1.includes('البدر المنير في تعبير الرؤيا') || c1.includes('وكان الفراغ منه')), '');
  T('خاتمة فيها «وكان الفراغ منه» ودعاء', c1.includes('وكان الفراغ منه') && /الحمد لله|اللهم|ربَّنا|سبحانك|صلّى الله/.test(c1), c1.slice(0, 120));
  const seen = new Set(); for (let i = 0; i < 40; i++) seen.add(sec(K.render(m, { title: 'كتاب رقم ' + i, nbName: 'م' + i }), 'front preface'));
  T('تنوّع كبير في المقدّمات (40 كتابًا بنصوص متعددة)', seen.size >= 30, seen.size);
}

function hsl(h) { const n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; return { l, s: d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)) }; }
T('ألوان العناوين والغلاف داكنة هادئة لا فاقعة', Object.values(S.THEMES).every(th => ['accent', 'hi', 'cloth', 'ink'].every(k => { const x = hsl(th.v[k]); return x.l < 0.34 && x.s < 0.62; })), JSON.stringify(Object.keys(S.THEMES).map(id => ['accent', 'cloth'].map(k => hsl(S.THEMES[id].v[k])))));
T('ورق فاتح دافئ بلا تشبّع', Object.values(S.THEMES).every(th => { const x = hsl(th.v.page); return x.l > 0.88 && x.s < 0.5; }));
// الطبعة الرسمية: فهرس عميق بلا أرقام ولا فهرس كلمات
{
  const tocHtml = (html.match(/<nav class="front toc">[\s\S]*?<\/nav>/) || [''])[0];
  T('لا فهرس للكلمات الدالة ولا أرقام مواد', !html.includes('id="idx"') && !html.includes('فهرس الكلمات الدالة') && !html.includes('class="en"') && !/class="nl"/.test(html));
  T('الفهرس عميق: سطر رابط لكل مادة بعنوانها', m.entries.every(e => tocHtml.includes('href="#' + e.id + '"')) && (tocHtml.match(/class="t3/g) || []).length === m.entries.length);
  T('لا أعداد بجوار أسماء الأبواب في الفهرس ولا في افتتاحياتها', !/class="cnt"/.test(tocHtml) && !html.includes('chap-count'));
  const pre = (html.match(/id="preface"[\s\S]*?<\/section>/) || [''])[0].replace(/<[^>]+>/g, ' ');
  T('المقدمة تخاطب القارئ وتشتمل على خطبة وفضل وتسمية ودعاء', /أيها القارئ|يا من بين يديه|فيا أيها القارئ|فإذا قرأتَ|وأوصيك/.test(pre) && pre.includes('أما بعد') || /وبعد/.test(pre));
  const pres = new Set(['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'].map(x => (K.render(m, { title: 'كتاب ' + x, author: '' }).match(/id="preface"[\s\S]*?<\/section>/) || [''])[0]));
  T('المقدمة تختلف من كتاب إلى آخر (٥ نصوص مختلفة على الأقل من ٨)', pres.size >= 5, pres.size);
}

// تدقيق طباعي ومربّعات جانبية
{
  T('تدقيق الترقيم العربي والتنصيص والفراغات', K.tidy('قال ,"الصبر" جميل ;أليس كذلك ?  نعم ( كذا ) ،  ان شاء الله') === 'قال، «الصبر» جميل؛ أليس كذلك؟ نعم (كذا)، إن شاء الله', K.tidy('قال ,"الصبر" جميل ;أليس كذلك ?  نعم ( كذا ) ،  ان شاء الله'));
  T('التدقيق لا يمسّ الإنجليزية ولا الأرقام', K.tidy('version 1.5, ok; fine?') === 'version 1.5, ok; fine?' && K.tidy('3.5 و 2,5') === '3.5 و 2,5', K.tidy('3.5 و 2,5'));
  const bh = K.bodyHTML('تنبيه: لا تقس غير المتشابهين\nنص عادي بعده\nمهم جدا - احفظ هذا الأصل', '', '', ' id="e9"');
  T('سطر «تنبيه:» و«مهم جدا -» يصيران مربّعين جانبيين', (bh.match(/<aside/g) || []).length === 2 && bh.includes('co-t">تنبيه<') && bh.includes('مهم جدًّا') && bh.includes('<aside id="e9" class="callout warn"'), bh.slice(0, 200));
  T('«القاعدة:» و«الأمر مهم:» ليسا مربّعين', !K.bodyHTML('القاعدة: لا ضرر ولا ضرار\nالأمر مهم: جدا', '', '', '').includes('<aside'));
  const m2 = K.collect({ cats: [{ id: 'c1', name: 'تنبيهات', builtin: false, kw: {} }], notes: [{ id: 'n1', cat: 'c1', text: 'تنبيه: انتبه من الغلط', ts: 1 }, { id: 'n2', cat: 'c1', text: 'مهم: احفظه', ts: 2 }], topics: {} });
  const h2 = K.render(m2, { title: 'ت', author: '' });
  T('المقدمة تذكر المربّعات الجانبية حين توجد، والكتاب يحتويها', h2.includes('class="callout') && h2.includes('مربّعاتٍ جانبية'), '');
  T('عنوان الباب يبقى بوصفه البليغ لنوعه (تنبيهات)', h2.includes('تنبيهاتٌ تدفع الغلط'), '');
}

// الشواهد: آيات وأحاديث منصوصة داخل بلاغة المقدمة والخاتمة (اقتباس مدمج)، تُذكر كل واحدة مرة واحدة، ولا أثر لما يدلّ على أنه مولَّد آليًّا
{
  const spansOf = (h) => [...h.matchAll(/<span class="ay">([^<]+)<\/span>/g)].map(x => x[1]).concat([...h.matchAll(/فيما [^<«]{3,40}: (?:<span class="q">)?«([^»]+)»/g)].map(x => x[1]));
  const pre = (html.match(/id="preface"[\s\S]*?<\/section>/) || [''])[0];
  const col = (html.match(/class="colophon"[\s\S]*?<\/section>/) || [''])[0];
  T('المقدمة فيها آية مدمجة وحديث منصوص مع عزوه في سياق الجملة', /<span class="ay">[^<]{8,}<\/span>/.test(pre) && /فيما (?:رواه|اتفق عليه)[^<«]{0,30}: (?:<span class="q">)?«/.test(pre), pre.slice(0, 120));
  T('الخاتمة فيها شاهد منصوص كذلك', /<span class="ay">[^<]{8,}<\/span>|فيما [^<«]{3,40}: (?:<span class="q">)?«/.test(col), col.slice(0, 100));
  T('لا ﴿ ﴾ ولا عزو بين قوسين ولا فقرة استهلال منفصلة بالآية', !/[\uFD3E\uFD3F]/.test(pre + col) && !/\((?:رواه|متفق|[^)]{2,12}: [٠-٩]+)\)/.test(pre + col) && !html.includes('id="epigraph"'), '');
  const all = spansOf(pre).concat(spansOf(col));
  T('كل آية وحديث مرة واحدة فقط في الكتاب', new Set(all).size === all.length, all.filter((x, i) => all.indexOf(x) !== i).join(' | '));
  T('لا ذكر لأداة أو ذكاء اصطناعي ولا تواريخ آلية في الكتاب', !/Paged|ذكاء|اصطناع|مولَّد|دُوِّنت في|مفتوحة المصدر/.test(html), (html.match(/Paged|ذكاء|اصطناع|مولَّد|دُوِّنت في|مفتوحة المصدر/) || [''])[0]);
  const dr = { cats: [{ id: 'c1', name: 'تعبير الرؤى', builtin: false, kw: {} }], notes: [1, 2, 3, 4].map(i => ({ id: 'n' + i, cat: 'c1', text: 'من رأى في منامه رؤيا تعبير ' + i + ' للرؤى والمنامات والأحلام وتفسيرها', ts: i })), topics: {} };
  const hd2 = K.render(K.collect(dr), { title: 'الرؤى', author: '' });
  T('كتاب الرؤى: خطبته بآية الزمر مدمجة (يتوفى الأنفس حين موتها) ولا تتكرر', hd2.includes('يتوفى الأنفس حين موتها') && (hd2.match(/يتوفى الأنفس حين موتها/g) || []).length === 1, '');
}

// التعميم: لكل مجال شواهده، وكتاب بلا مجال معروف يأخذ شواهد العلم والكتابة؛ ولا تكرار داخل أي مجال
{
  const ids = Object.keys(K.SHAHID);
  const spans = (x) => [...(x.open + x.ev + x.dua).matchAll(/\uE000([^\uE001]+)\uE001|«([^»]{8,})»/g)].map(m => m[1] || m[2]);
  const groups = ids.map(id => [id, K.SHAHID[id]]).concat(K.SHAHID_GEN.map((x, i) => ['gen' + i, x]));
  T('شواهد لأكثر من ثلاثين مجالًا', ids.length >= 30, ids.length);
  T('كل مجال فيه شاهد منصوص، وبلا تكرار داخله', groups.every(([id, x]) => { const s = spans(x); return s.length >= 2 && new Set(s).size === s.length; }), groups.filter(([id, x]) => { const s = spans(x); return !(s.length >= 2 && new Set(s).size === s.length); }).map(g => g[0]).join());
  T('كل حديث له راوٍ في سياق الجملة', Object.values(K.HADITH).every(h => /^فيما (?:رواه|اتفق)/.test(h[1])), '');
  const odd = { cats: [{ id: 'c1', name: 'الكراكيب', builtin: false, kw: {} }], notes: [{ id: 'n1', cat: 'c1', text: 'الكراكيب تملأ العلية منذ سنين طويلة ولا أحد يعرف ما فيها من أغراض قديمة', ts: 1 }, { id: 'n2', cat: 'c1', text: 'ورثنا الكراكيب عن الجدّ', ts: 2 }], topics: {} };
  const ho = K.render(K.collect(odd), { title: 'كراكيب', author: '' });
  const po = (ho.match(/id="preface"[\s\S]*?<\/section>/) || [''])[0];
  T('كتاب بموضوع غير معروف: مقدمة وخاتمة بشواهد العلم والكتابة', /<span class="ay">[^<]{8,}<\/span>/.test(po) && !/يتوفى الأنفس|الرؤيا/.test(po), po.slice(0, 80));
}

// المثل الذي يذكر التجارة أو الإدارة يبقى في «أمثال» ولا يُقسَّم الباب بحسب اللفظ
{
  const st2 = { cats: [{ id: 'c1', name: 'أمثال', builtin: false, kw: {} }], notes: [
    { id: 'n1', cat: 'c1', text: 'اتفق القط والفار على خراب الدار', ts: 1, topic: 'lugha' },
    { id: 'n2', cat: 'c1', text: 'التجارة شطارة والربح مع الصبر والأمانة', ts: 2, topic: 'fiqh' },
    { id: 'n3', cat: 'c1', text: 'من أدار الأمر بحكمة كسب الإدارة والتجارة معا', ts: 3, topic: 'hadith' }], topics: {} };
  const mm = K.collect(st2), hh = K.render(mm, { title: 'أمثال العرب', author: '' });
  T('أمثال تذكر التجارة والإدارة تبقى كلها في باب «أمثال» بلا فصول', mm.chapters.length === 1 && mm.chapters[0].name === 'أمثال' && mm.chapters[0].groups.length === 1 && mm.chapters[0].groups[0].entries.length === 3 && !hh.includes('class="fasl"') && !hh.includes('فصل في'), mm.chapters.map(c => c.name).join());
}

// المقدمة العظيمة: طويلة بليغة بفقرات العظمة وبقاء الأثر، والخاتمة بفقرة ختام، وتختلف من كتاب إلى آخر
{
  const prE = (html.match(/id="preface"[\s\S]*?<\/section>/) || [''])[0].replace(/<[^>]+>/g, ' ');
  T('المقدمة عظيمة: أكثر من ٢٨٠ كلمة وفيها فقرتا العظمة وبقاء الأثر', prE.split(/\s+/).filter(Boolean).length > 280 && /الليالي|الأيام|الأعوام|الأنام|الأجيال|الليل والنهار/.test(prE), prE.split(/\s+/).length);
  const col2 = (html.match(/class="colophon"[\s\S]*?<\/section>/) || [''])[0].replace(/<[^>]+>/g, ' ');
  T('الخاتمة فيها فقرة ختام بليغة قبل الدعاء', col2.split(/\s+/).filter(Boolean).length > 90, col2.split(/\s+/).length);
}

console.log(ok + ' نجح، ' + bad + ' فشل');
process.exit(bad ? 1 : 0);
