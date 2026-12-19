/* اختبار الواجهة: NODE_PATH=$(npm root -g) node tests/ui.test.cjs */
const { chromium } = require('playwright'); const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../www/index.html');
let ok = 0, bad = 0; const check = (name, cond) => { console.log((cond ? 'OK   ' : 'FAIL ') + name); cond ? ok++ : bad++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage();
  // نسخة وهمية من إضافة التحديث الأصلية (على الجهاز تنفّذها Java)
  await ctx.addInitScript(() => {
    window.__calls = []; window.__remote = { versionCode: 9, versionName: '1.0.9', notes: 'ميزة جديدة', sha256: 'abc', newer: true, api: 2 };
    const updater = {
      info: async () => ({ versionCode: 5, versionName: '1.0.5', canInstall: true }),
      check: async (a) => { window.__calls.push(['check', a.repo]); return window.__remote; },
      install: async (a) => { window.__calls.push(['install', a.repo, a.sha256]); },
      progress: async () => ({ state: 'downloading', done: 50, total: 100, error: '' }) };
    window.__ota = { newer: false, compatible: true, version: 100, needsApi: 1, sha256: 'f'.repeat(64) };
    const ota = {
      status: async () => ({ api: 1, apkVersion: 5, activeVersion: 0, stagedVersion: 0 }),
      ready: async () => { window.__calls.push(['ota.ready']); },
      check: async (a) => { window.__calls.push(['ota.check', a.repo]); return window.__ota; },
      download: async (a) => { window.__calls.push(['ota.download', a.version, a.sha256]); return { staged: a.version }; },
      apply: async () => { window.__calls.push(['ota.apply']); } };
    window.Capacitor = { isNativePlatform: () => true, registerPlugin: (n) => n === 'Ota' ? ota : n === 'Printer' ? { print: async () => {} } : updater };
  });
  await ctx.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.MDW_CONFIG = { updateRepo: '' };" }));
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL);
  const stateOf = () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('mdw-store-v2')); return (s.blogs.find((b) => b.id === s.active) || s.blogs[0]).state; });
  const names = () => p.$$eval('#cats .drawer-label', (a) => a.map((x) => x.textContent));
  check('أربع قوائم افتراضية', JSON.stringify(await names()) === JSON.stringify(['فوائد', 'قواعد', 'أصول', 'إضاءات']));
  check('لا زر «المزيد»', (await p.$$('#menu, .menu-toggle')).length === 0);
  const add = async (t) => { await p.fill('#note', t); await p.click('#plus'); await p.waitForTimeout(80); return p.textContent('#toast'); };
  check('عدد السور ← فوائد', (await add('عدد سور القرآن 114')).includes('فوائد'));
  check('لفظ يوم 365 ← إضاءات', (await add('القرآن ذكرت فيه لفظ يوم بالمفرد 365 مرة')).includes('إضاءات'));
  check('قاعدة', (await add('القاعدة: كل ما أوجب الحد فهو كبيرة')).includes('قواعد'));
  check('أصل', (await add('الأصل في العبادات التوقيف')).includes('أصول'));
  check('الحقل يفرغ بعد الإضافة', (await p.inputValue('#note')) === '');
  const cnts = await p.$$eval('#cats .cat-btn', (a) => a.map((b) => (b.querySelector('.cnt') || {}).textContent || ''));
  check('العدادات 1 لكل قائمة', cnts.join(',') === '1,1,1,1');
  // فتح قائمة
  await p.click('#cats button:nth-child(1)'); await p.waitForTimeout(250);
  check('صفحة فوائد فيها المعلومة', (await p.$$eval('.panel .note p', (a) => a.map((x) => x.textContent))).join('|') === 'عدد سور القرآن 114');
  await p.screenshot({ path: path.resolve(__dirname, '../shots/panel.png') });
  await p.goBack(); await p.waitForTimeout(250);
  check('زر الرجوع يغلق الصفحة', (await p.$$('.panel')).length === 0);
  // نص طويل: كل معلومة إلى قائمتها مع تراجع، والعناوين تُحذف
  const before = await p.$$eval('#cats .cnt', (a) => a.map((x) => Number(x.textContent)));
  await p.fill('#note', 'عدد أجزاء القرآن 30 جزءا\nالقاعدة: اليقين لا يزول بالشك\nالأصل في الأشياء الإباحة\nورد لفظ الرحمة في القرآن 114 مرة'); await p.click('#plus'); await p.waitForTimeout(200);
  const after = await p.$$eval('#cats .cnt', (a) => a.map((x) => Number(x.textContent)));
  check('النص المتعدد قُسّم إلى 4 معلومات', after.reduce((x, y) => x + y, 0) - before.reduce((x, y) => x + y, 0) === 4 && (await p.textContent('#toast')).includes('4 معلومات'));
  await p.screenshot({ path: path.resolve(__dirname, '../shots/split.png') });
  await p.click('#toast .toast-act'); await p.waitForTimeout(200);
  check('التراجع يعيد الحال والنص', (await p.$$eval('#cats .cnt', (a) => a.map((x) => Number(x.textContent)))).join() === before.join() && (await p.inputValue('#note')).includes('الأصل في الأشياء الإباحة'));
  await p.fill('#note', 'قواعد:\nلا ضرر ولا ضرار'); await p.click('#plus'); await p.waitForTimeout(200);
  await p.click('#cats button:nth-child(2)'); await p.waitForTimeout(250);
  const qn = await p.$$eval('.panel .note p', (a) => a.map((x) => x.textContent));
  check('عنوان «قواعد:» يوجّه المعلومة ولا يُحفظ', qn[0] === 'لا ضرر ولا ضرار' && !qn.some((x) => x.includes('قواعد:')));
  await p.goBack(); await p.waitForTimeout(250);
  await p.click('#cats button:nth-child(2)'); await p.waitForTimeout(250);
  await p.click('.note-tools button:last-child'); await p.waitForTimeout(150); await p.click('.dlg .go'); await p.waitForTimeout(250);
  await p.goBack(); await p.waitForTimeout(250);
  // مربّعات بعناوين (مثال الرؤى)
  const b0 = await p.$$eval('#cats .cnt', (a) => a.reduce((x, y) => x + Number(y.textContent), 0));
  await p.fill('#note', 'أنواع الرؤى:\n\n1- محمود ظاهرًا محمود باطنًا\n2- محمود ظاهرًا مذموم باطنًا\n\nأصول تعبير الرؤى:\n\nالرؤيا الصادقة تعرض على العالم بها'); await p.click('#plus'); await p.waitForTimeout(200);
  check('مربّعان بعنوانيهما', (await p.$$eval('#cats .cnt', (a) => a.reduce((x, y) => x + Number(y.textContent), 0))) === b0 + 2 && (await p.textContent('#toast')).includes('2 معلومات'));
  await p.click('#cats button:nth-child(3)'); await p.waitForTimeout(250);
  check('المربّع تحت أصول بعنوانه', (await p.$$eval('.panel .note-title', (a) => a.map((x) => x.textContent))).includes('أصول تعبير الرؤى'));
  await p.screenshot({ path: path.resolve(__dirname, '../shots/blocks.png') });
  await p.goBack(); await p.waitForTimeout(250);
  await p.click("#toast .toast-act");
  await p.fill('#note', '');
  // تكميل المعنى (مثال طرق استقراء المنامات) والنص الأصلي
  await p.fill('#note', 'طرق استقراء المنامات:\n\n1- قاعدة الإشتقاق\n2- قاعدة التشبيه\n\nأنواع الرؤى:\n\n1- محمود ظاهرًا محمود باطنًا'); await p.click('#plus'); await p.waitForTimeout(200);
  const st = (await stateOf()).notes.filter((n) => n.head === 'طرق استقراء المنامات')[0];
  check('البند يُكمَّل ويُحفظ الأصل', st && st.text.startsWith('1- يؤخذ بقاعدة الإشتقاق') && st.raw.startsWith('1- قاعدة الإشتقاق'));
  const li = (await stateOf()).cats.findIndex((c) => c.id === st.cat) + 1;
  await p.click('#cats button:nth-child(' + li + ')'); await p.waitForTimeout(250);
  await p.click('.note-orig'); await p.waitForTimeout(100);
  check('زر النص الأصلي يعرض ما كُتب', (await p.$$eval('.panel .note p', (a) => a.map((x) => x.textContent))).some((x) => x.startsWith('1- قاعدة الإشتقاق')));
  await p.screenshot({ path: path.resolve(__dirname, '../shots/complete.png') });
  await p.goBack(); await p.waitForTimeout(250);
  await p.click('#toast .toast-act').catch(() => {}); await p.fill('#note', '');
  // الكتاب: غلاف وأبواب وفهارس، واسم بليغ تلقائي
  await p.click('#book'); await p.waitForFunction(() => document.querySelectorAll('.book-host .pagedjs_page').length > 5, null, { timeout: 20000 });
  await p.waitForTimeout(400);
  const bkInfo = await p.evaluate(() => ({ pages: document.querySelectorAll('.book-host .pagedjs_page').length, title: document.querySelector('.cover-title') && document.querySelector('.cover-title').textContent, veil: document.querySelector('.book-veil').hidden, bar: document.querySelector('.book-ttl').textContent, toc: !!document.querySelector('#toc'), chapters: document.querySelectorAll('.chap-title').length }));
  check('الكتاب يُخرَج إلى صفحات', bkInfo.pages > 8 && bkInfo.veil && bkInfo.toc && bkInfo.chapters >= 4);
  check('اسم بليغ تلقائي لا «كتابي»', bkInfo.title && bkInfo.title !== 'كتابي' && / في /.test(bkInfo.title) && bkInfo.bar.includes(bkInfo.title));
  await p.screenshot({ path: path.resolve(__dirname, '../shots/book-view.png') });
  await p.click('button[aria-label="تصميم الكتاب"]'); await p.waitForTimeout(200);
  check('اقتراحات أسماء في الإعدادات', (await p.$$('.dlg .sugg-chip')).length === 4);
  const firstSugg = await p.textContent('.dlg .sugg-chip'); await p.click('.dlg .sugg-chip:nth-of-type(2)');
  await p.click('.dlg .theme-chip:nth-child(2)'); await p.click('.dlg .go'); await p.waitForFunction(() => document.querySelector('.book-veil').hidden, null, { timeout: 20000 }); await p.waitForTimeout(400);
  check('الاسم والتصميم يُطبَّقان', await p.evaluate(() => { const t = document.querySelector('.cover-title').textContent; return t.length > 8 && getComputedStyle(document.documentElement).getPropertyValue('--bk-accent').trim() === '#1d4d3b'; }));
  await p.goBack(); await p.waitForTimeout(300);
  check('إغلاق الكتاب ينظّف الصفحة', (await p.$$('.pagedjs_page')).length === 0);
  // مدوّنات متعددة: لكل مدوّنة قوائمها وكتابها
  await p.click('#blog'); await p.waitForTimeout(150);
  await p.fill('.blog-add input', 'تعبير الرؤى'); await p.click('.blog-add .go'); await p.waitForTimeout(300);
  check('مدوّنة جديدة بقوائم فارغة', (await p.textContent('#blog-name')) === 'تعبير الرؤى' && (await p.$$('#cats .cnt')).length === 0 && (await names()).length === 4);
  await p.click('#book'); await p.waitForTimeout(300);
  check('كتاب المدوّنة الفارغة لا يُصنع', (await p.$$('.book-back')).length === 0);
  await p.fill('#note', 'أنواع الرؤى:\n\n1- محمود ظاهرًا محمود باطنًا\n2- محمود ظاهرًا مذموم باطنًا'); await p.click('#plus'); await p.waitForTimeout(250);
  await p.fill('#note', 'الرؤيا الصادقة جزء من ستة وأربعين جزءا من النبوة'); await p.click('#plus'); await p.waitForTimeout(250);
  await p.click('#book'); await p.waitForFunction(() => document.querySelectorAll('.book-host .pagedjs_page').length > 4, null, { timeout: 20000 }); await p.waitForTimeout(300);
  check('كتاب المدوّنة الجديدة باسم يناسب مادتها (الرؤى)', /الرؤى|الرؤيا|الأحلام|التعبير|الرؤي/.test(await p.evaluate(() => document.querySelector('.cover-title').textContent)));
  await p.goBack(); await p.waitForTimeout(300);
  await p.click('#blog'); await p.waitForTimeout(150); await p.click('.blog-row:first-of-type .blog-pick'); await p.waitForTimeout(250);
  check('الرجوع إلى المدوّنة الأولى بمعلوماتها', (await p.textContent('#blog-name')) === 'مدونتي' && (await p.$$('#cats .cnt')).length > 0);
  await p.click('#blog'); await p.waitForTimeout(150); await p.click('.blog-row:nth-of-type(2) button[aria-label="حذف المدونة"]'); await p.waitForTimeout(150);
  check('حذف المدوّنة يطلب تأكيدًا برسالة', (await p.locator('.dlg').last().textContent()).includes('لا يمكن التراجع'));
  await p.locator('.dlg').last().locator('.drawer-item').click(); await p.waitForTimeout(250);
  check('الإلغاء لا يحذف المدوّنة', (await p.$$('.blog-row')).length === 2);
  await p.goBack().catch(() => {}); await p.waitForTimeout(200);
  // مكتبتي: جميع الكتب
  await p.click('#library'); await p.waitForTimeout(300);
  const cards = await p.$$eval('.lib-card', (a) => a.map((x) => ({ name: x.querySelector('.lib-name').textContent, title: x.querySelector('.lt').textContent, cur: x.getAttribute('aria-current') })));
  check('المكتبة تعرض كتاب كل مدوّنة', cards.length === 2 && cards[0].name === 'مدونتي' && cards[1].name === 'تعبير الرؤى' && cards.every((c) => c.title.length > 6) && cards[0].cur === 'true');
  await p.screenshot({ path: path.resolve(__dirname, '../shots/library.png') });
  await p.click('.lib-card:nth-child(2)'); await p.waitForFunction(() => document.querySelectorAll('.book-host .pagedjs_page').length > 4, null, { timeout: 20000 }); await p.waitForTimeout(300);
  check('الضغط على كتاب يفتحه ويبدّل المدوّنة', (await p.textContent('#blog-name')) === 'تعبير الرؤى' && (await p.evaluate(() => document.querySelector('.cover-title').textContent)) === cards[1].title);
  await p.goBack(); await p.waitForTimeout(300);
  check('الرجوع من الكتاب إلى المكتبة', (await p.$$('.lib-back')).length === 1 && (await p.$$('.book-back')).length === 0);
  await p.goBack(); await p.waitForTimeout(300);
  await p.click('#blog'); await p.waitForTimeout(150); await p.click('.blog-row:first-of-type .blog-pick'); await p.waitForTimeout(250);
  // تحديث الواجهة مباشرةً: فحص صامت ← تنزيل ← تطبيق، والتأكيد عند الفتح
  check('الواجهة تؤكّد نجاح تشغيلها للتراجع التلقائي', (await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.ready').length)) >= 1);
  await p.evaluate(() => { localStorage.setItem('mdw-update-repo', 'ali/mudawwana'); localStorage.removeItem('mdw-ota-last'); });
  await p.addInitScript(() => { window.__newer = true; });
  await p.reload(); await p.evaluate(() => { window.__ota.newer = true; });
  await p.evaluate(() => { localStorage.removeItem('mdw-ota-last'); });
  await p.reload(); await p.evaluate(() => { window.__ota.newer = true; });
  await p.waitForTimeout(100);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForFunction(() => window.__calls.some((c) => c[0] === 'ota.check'), null, { timeout: 8000 }).catch(() => {});
  const oc = await p.evaluate(() => window.__calls.filter((c) => c[0].startsWith('ota.')).map((c) => c.join(':')));
  check('فحص صامت للحزمة بمستودع المستخدم', oc.some((x) => x === 'ota.check:ali/mudawwana'));
  await p.evaluate(() => { window.__ota.newer = true; localStorage.removeItem('mdw-ota-last'); });
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(500);
  const dl = await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.download'));
  check('تنزيل صامت ببصمة الحزمة', dl.length >= 1 && dl[0][1] === 100 && dl[0][2] === 'f'.repeat(64));
  check('إشعار «تطبيق الآن» بعد التنزيل', (await p.textContent('#toast')).includes('نُزِّل تحديث جديد') && (await p.$$('#toast .toast-act')).length === 1);
  const ap0 = await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.apply').length);
  await p.click('#toast .toast-act'); await p.waitForTimeout(200);
  check('«تطبيق الآن» يفعّل الحزمة', (await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.apply').length)) === ap0 + 1);
  // عند العودة للتطبيق وهو فارغ من الكتابة تُفعَّل الحزمة وحدها
  await p.evaluate(() => { window.__calls.length = 0; });
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(200);
  check('تفعيل تلقائي عند العودة إن لم يكن يكتب', (await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.apply').length)) === 1);
  await p.fill('#note', 'نص قيد الكتابة'); await p.evaluate(() => { window.__calls.length = 0; });
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(200);
  check('لا تفعيل أثناء الكتابة (لا يضيع نصه)', (await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.apply').length)) === 0);
  await p.fill('#note', '');
  // قائمة جديدة
  await p.click('#add-cat'); await p.fill('.dlg input', 'تجويد'); await p.press('.dlg input', 'Enter'); await p.waitForTimeout(250);
  check('قائمة جديدة', (await names()).includes('تجويد') && (await p.$$('.dlg')).length === 0);
  // اختيار يدوي
  await p.fill('#note', 'أحكام النون الساكنة أربعة'); await p.click('#pick'); await p.waitForTimeout(150);
  await p.screenshot({ path: path.resolve(__dirname, '../shots/picker.png') });
  await p.click('.dlg .drawer-item:has-text("تجويد")'); await p.waitForTimeout(250);
  check('القائمة المنبثقة تُغلق ويظهر الاسم', (await p.$$('.dlg')).length === 0 && (await p.textContent('#pick-label')) === 'تجويد');
  check('الإضافة إلى المختارة', (await (async () => { await p.click('#plus'); await p.waitForTimeout(80); return p.textContent('#toast'); })()).includes('تجويد') && (await p.textContent('#pick-label')) === 'اختر');
  // نقل وحذف
  await p.click('#cats button:nth-child(5)'); await p.waitForTimeout(250);
  check('المعلومة في تجويد', (await p.$$('.panel .note')).length === 1);
  await p.click('.note-tools button:first-child'); await p.waitForTimeout(150);
  await p.click('.dlg .drawer-item:has-text("قواعد")'); await p.waitForTimeout(250);
  check('نُقلت', (await p.$$('.panel .note')).length === 0);
  // تغيير الاسم من داخل القائمة
  await p.click('.panel-head button[aria-label="تغيير اسم القائمة"]'); await p.waitForTimeout(150);
  check('حوار الاسم معبّأ بالاسم الحالي', (await p.inputValue('.dlg input')) === 'تجويد');
  await p.fill('.dlg input', 'قواعد'); await p.press('.dlg input', 'Enter'); await p.waitForTimeout(250);
  check('اسم مكرر يُرفض ويبقى الاسم', (await p.textContent('.panel-head h2')) === 'تجويد' && (await p.textContent('#toast')).includes('مستخدم'));
  await p.click('.panel-head button[aria-label="تغيير اسم القائمة"]'); await p.waitForTimeout(150);
  await p.fill('.dlg input', 'علوم التجويد'); await p.press('.dlg input', 'Enter'); await p.waitForTimeout(250);
  check('تغيّر العنوان داخل القائمة والقائمة الرئيسية', (await p.textContent('.panel-head h2')) === 'علوم التجويد' && (await names()).includes('علوم التجويد') && !(await names()).includes('تجويد'));
  // الحذف يطلب التأكيد دائمًا، والإلغاء لا يحذف
  await p.click('.panel-head button[aria-label="حذف القائمة"]'); await p.waitForTimeout(150);
  check('تأكيد حذف القائمة برسالة واضحة', (await p.textContent('.dlg')).includes('علوم التجويد') && (await p.textContent('.dlg')).includes('لا يمكن التراجع'));
  await p.click('.dlg .drawer-item'); await p.waitForTimeout(250);
  check('الإلغاء لا يحذف القائمة', (await p.$$('.dlg')).length === 0 && (await p.$$('.panel')).length === 1 && (await names()).includes('علوم التجويد'));
  // حذف القائمة
  await p.click('.panel-head button[aria-label="حذف القائمة"]'); await p.waitForTimeout(150); await p.click('.dlg .go'); await p.waitForTimeout(400);
  check('حُذفت القائمة وأُغلقت الصفحة', !(await names()).includes('علوم التجويد') && (await p.$$('.panel')).length === 0 && (await p.$$('.dlg')).length === 0);
  // حفظ بعد إعادة التحميل
  await p.reload(); await p.click('#cats button:nth-child(4)'); await p.waitForTimeout(250);
  check('الحفظ بعد إعادة التحميل', (await p.$$eval('.panel .note p', (a) => a.map((x) => x.textContent))).join('|').includes('365'));
  await p.goBack(); await p.waitForTimeout(200);
  // التحديث من داخل التطبيق
  check('أيقونة التحديث مخفية افتراضيًا', !(await p.isVisible('#update')));
  for (let i = 0; i < 5; i++) await p.click('.hero h1');
  await p.waitForTimeout(250);
  check('حوار التحديث يعرض الإصدار الحالي', (await p.textContent('.dlg')).includes('1.0.5'));
  await p.fill('.dlg input', 'خطأ'); await p.click('.dlg .go'); await p.waitForTimeout(100);
  check('اسم مستودع غير صالح يُرفض', (await p.textContent('.dlg')).includes('owner/repo') && (await p.evaluate(() => window.__calls.filter((c) => c[0] === 'check').length)) === 0);
  await p.fill('.dlg input', 'ali/mudawwana'); await p.click('.dlg .go'); await p.waitForTimeout(250);
  check('الفحص يجد إصدارًا أحدث', (await p.textContent('.dlg')).includes('1.0.9') && (await p.textContent('.dlg .go')) === 'تحديث الآن' && (await p.isVisible('#update')));
  await p.screenshot({ path: path.resolve(__dirname, '../shots/update.png') });
  await p.click('.dlg .go'); await p.waitForTimeout(600);
  check('التثبيت يُستدعى بالمستودع والبصمة', JSON.stringify(await p.evaluate(() => window.__calls.filter((c) => c[0] === 'install'))) === JSON.stringify([['install', 'ali/mudawwana', 'abc']]) && (await p.textContent('.dlg')).includes('تثبيت'));
  await p.goBack(); await p.waitForTimeout(250);
  check('المستودع محفوظ', (await p.evaluate(() => localStorage.getItem('mdw-update-repo'))) === 'ali/mudawwana');
  await p.reload(); await p.evaluate(() => { window.__remote = { versionCode: 5, versionName: '1.0.5', newer: false }; });
  for (let i = 0; i < 5; i++) await p.click('.hero h1'); await p.waitForTimeout(200); await p.click('.dlg .go'); await p.waitForTimeout(250);
  check('لا تحديث: أنت على أحدث إصدار', (await p.textContent('.dlg')).includes('أحدث إصدار'));
  await p.goBack(); await p.waitForTimeout(200);
  // نسخة احتياطية واستعادة
  await p.click('#backup'); await p.waitForTimeout(150);
  await p.screenshot({ path: path.resolve(__dirname, '../shots/backup.png') });
  await p.click('.dlg .go'); await p.waitForTimeout(250);
  const bk = await p.evaluate(() => navigator.clipboard.readText());
  check('النسخة الاحتياطية تُنسخ وتحوي المعلومات', bk.includes('mudawwana') && bk.includes('365') && !bk.includes('"tpl"'));
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(150);
  check('بعد المسح لا عدادات', (await p.$$('#cats .cnt')).length === 0);
  await p.click('#backup'); await p.waitForTimeout(150);
  await p.fill('.dlg textarea', 'ليست نسخة'); await p.click('.dlg .drawer-item'); await p.waitForTimeout(100);
  check('نص غير صالح يُرفض', (await p.textContent('#toast')).includes('ليس نسخة') && (await p.$$('.dlg')).length === 1);
  await p.fill('.dlg textarea', bk); await p.click('.dlg .drawer-item'); await p.waitForTimeout(300);
  check('الاستعادة ترجع المعلومات', (await p.$$eval('#cats .cnt', (a) => a.map((x) => x.textContent))).join(',') === '1,2,1,1' && (await p.$$('.dlg')).length === 0);
  await p.click('#backup'); await p.waitForTimeout(150); await p.fill('.dlg textarea', bk); await p.click('.dlg .drawer-item'); await p.waitForTimeout(300);
  check('الاستعادة مرتين لا تكرر', (await p.$$eval('#cats .cnt', (a) => a.map((x) => x.textContent))).join(',') === '1,2,1,1');
  // بيانات تالفة لا تُمسح بصمت
  await p.evaluate(() => localStorage.setItem('mdw-store-v2', '{تالف')); await p.reload(); await p.waitForTimeout(150);
  check('بيانات تالفة: القوائم الأربع تعمل', (await names()).length === 4 && (await p.evaluate(() => localStorage.getItem('mdw-store-v2-corrupt'))) === '{تالف');
  // الوضع
  const t0 = await p.getAttribute('html', 'data-theme'); await p.click('#theme'); check('تبديل الوضع', (await p.getAttribute('html', 'data-theme')) !== t0);
  await p.screenshot({ path: path.resolve(__dirname, '../shots/main-light.png') });
  check('بلا أخطاء في الصفحة', errs.length === 0); if (errs.length) console.log(errs);
  console.log(ok + ' نجح، ' + bad + ' فشل'); await b.close(); process.exit(bad ? 1 : 0);
})();
