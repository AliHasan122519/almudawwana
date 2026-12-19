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
T('فصول بحسب الموضوع ثم المتفرقات', m.chapters[0].groups.map(g => g.name).join() === 'القرآن الكريم,متفرقات');

const empty = K.collect({ cats: st.cats, notes: [], topics: {} });
T('نموذج فارغ بلا أبواب', empty.chapters.length === 0 && empty.entries.length === 0);

const html = K.render(m, { title: 'عنوان تجريبي', author: 'فلان' });
T('كل المواد في الكتاب', (html.match(/class="entry"/g) || []).length === 14);
T('غلاف وصفحة عنوان وتقديم وفهرس وخاتمة', ['id="cover"', 'id="titlepage"', 'id="preface"', 'id="toc"', 'id="colophon"', 'id="backcover"'].every(x => html.includes(x)));
T('رابط فهرس لكل باب', m.chapters.every(c => html.includes('href="#' + c.id + '"')));
T('عنوان الكتاب والمؤلف يظهران', html.includes('عنوان تجريبي') && html.includes('فلان'));
const text = html.replace(/<[^>]+>/g, ' ');
T('أرقام الكتاب هندية لا لاتينية', !/[0-9]/.test(text), (text.match(/.{10}[0-9].{10}/) || [''])[0]);
T('الهامش «في الأصل» للبنود المكمَّلة', html.includes('في الأصل:'));
T('الآية تُميَّز بقوسيها', html.includes('<span class="v">'));
T('الفاصل بين المواد علامة ۞', html.includes('\u06DE'));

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
T('ثلاث طبعات بألوان وخطوط', Object.keys(S.THEMES).length === 3 && Object.keys(S.THEMES).every(id => S.THEMES[id].v.accent && S.THEMES[id].v.body && S.THEMES[id].sw.length === 3));
T('متغيرات وقواعد الطباعة', S.rootVars('khadra').includes('--bk-accent:#0f5a3f') && S.css().includes('@page body') && S.rootVars('غير موجود').includes('--bk-accent:#9b1c12'));

console.log(ok + ' نجح، ' + bad + ' فشل');
process.exit(bad ? 1 : 0);
