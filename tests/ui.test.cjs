/* اختبار الواجهة: NODE_PATH=$(npm root -g) node tests/ui.test.cjs */
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
/* يُخدَّم مجلد www عبر خادم محلي بدل file:// فيستقرّ التخزين المحلي بين إعادة التحميل (مصدر http ثابت) */
const ROOT = path.resolve(__dirname, '../www'); let URL = '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
let ok = 0, bad = 0; const check = (name, cond) => { console.log((cond ? 'OK   ' : 'FAIL ') + name); cond ? ok++ : bad++; };
(async () => {
  await new Promise((res) => server.listen(0, '127.0.0.1', res)); URL = 'http://127.0.0.1:' + server.address().port + '/index.html';
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage();
  // نسخة وهمية من إضافة التحديث الأصلية (على الجهاز تنفّذها Java)
  await ctx.addInitScript(() => {
    window.__calls = []; window.__remote = { versionCode: 9, versionName: '1.0.9', notes: 'ميزة جديدة', sha256: 'abc', newer: true, api: 2 };
    const MODE = localStorage.getItem('t-mode');
    const updater = {
      info: async () => ({ versionCode: 5, versionName: '1.0.5', canInstall: true }),
      check: async (a) => { window.__calls.push(['check', a.repo]); return window.__remote; },
      install: async (a) => { window.__calls.push(['install', a.repo, a.sha256]); },
      progress: async () => ({ state: 'downloading', done: 50, total: 100, error: '' }) };
    window.__gate = new Promise((r) => { window.__open = r; });
    window.__ota = { activeVersion: 0, newer: false, compatible: true, version: 100, needsApi: 1, sha256: 'f'.repeat(64) };
    const ota = {
      status: async () => ({ api: 1, apkVersion: 5, activeVersion: window.__ota.activeVersion, stagedVersion: 0 }),
      ready: async () => { window.__calls.push(['ota.ready']); },
      check: async (a) => { window.__calls.push(['ota.check', a.repo]); return window.__ota; },
      download: async (a) => { window.__calls.push(['ota.download', a.version, a.sha256]); await window.__gate; return { staged: a.version }; },
      apply: async () => { window.__calls.push(['ota.apply']); } };
    window.__remote.newer = MODE === 'apk'; window.__ota.newer = MODE === 'ota';   // افتراضيًا: لا تحديث
    window.Capacitor = { isNativePlatform: () => true, registerPlugin: (n) => n === 'Ota' ? ota : n === 'Printer' ? { print: async () => {} } : updater };
  });
  await ctx.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.MDW_CONFIG = { updateRepo: '' };" }));
  // يفتح التطبيق من جديد بعد ضبط قيم التخزين (فيرجع الصفحة نظيفة مهما كان وضع سجلّ التنقل)
  const reopen = async (kv) => {
    kv = kv || {};
    for (let k = 0; k < 4; k++) {       // يتأكد أن القيم ثبتت بعد إعادة التحميل (يعالج تذبذب التخزين في المتصفح الآلي)
      await p.goto(URL);
      await p.evaluate((o) => { for (const key of Object.keys(o)) o[key] === null ? localStorage.removeItem(key) : localStorage.setItem(key, o[key]); }, kv);
      await p.waitForTimeout(250); await p.reload(); await p.waitForTimeout(150);
      if (await p.evaluate((o) => Object.keys(o).every((key) => localStorage.getItem(key) === o[key]), kv)) return;
    }
  };
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL);
  const stateOf = () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('mdw-store-v2')); return (s.blogs.find((b) => b.id === s.active) || s.blogs[0]).state; });
  const names = () => p.$$eval('#cats .drawer-label', (a) => a.map((x) => x.textContent));
  check('أول تشغيل: مدوّنة فارغة تمامًا بلا قوائم ولا كتاب', (await names()).length === 0 && (await p.isVisible('.empty-hint')) && (await p.textContent('#blog-name')) === 'مدونتي');
  await p.click('#book'); await p.waitForTimeout(250);
  check('لا كتاب قبل أول معلومة', (await p.$$('.book-back')).length === 0 && (await p.textContent('#toast')).includes('دوّن'));
  // تهيئة مدوّنة بالقوائم الأربع القديمة لتبقى بقية الاختبارات على حالها
  await p.evaluate(() => localStorage.setItem('mdw-store-v2', JSON.stringify({ active: 'b1', blogs: [{ id: 'b1', name: 'مدونتي', state: { cats: [['fawaid', 'فوائد'], ['qawaid', 'قواعد'], ['usul', 'أصول'], ['idaat', 'إضاءات']].map((x) => ({ id: x[0], name: x[1], builtin: true, kw: {} })), notes: [], topics: {} }, book: {} }] })));
  await p.reload(); await p.waitForTimeout(200);
  check('القوائم الأربع المهيّأة', JSON.stringify(await names()) === JSON.stringify(['فوائد', 'قواعد', 'أصول', 'إضاءات']));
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
  // زرّا الكتاب والمكتبة في الصف العلوي كباقي الأزرار
  check('زرّا الكتاب والمكتبة في الصف العلوي', await p.evaluate(() => ['theme', 'add-cat', 'backup', 'book', 'library'].every((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.top < 70 && r.width > 30 && r.width < 60; })) && (await p.$$('.book-row, .book-btn')).length === 0);
  // الكتاب: غلاف وأبواب وفهارس، واسم بليغ تلقائي
  await p.click('#book'); await p.waitForFunction(() => document.querySelectorAll('.book-host .pagedjs_page').length > 5, null, { timeout: 20000 });
  await p.waitForTimeout(400);
  const bkInfo = await p.evaluate(() => ({ pages: document.querySelectorAll('.book-host .pagedjs_page').length, title: document.querySelector('.cover-title') && document.querySelector('.cover-title').textContent, veil: document.querySelector('.book-veil').hidden, bar: document.querySelector('.book-ttl').textContent, toc: !!document.querySelector('#toc'), chapters: document.querySelectorAll('.chap-title').length }));
  check('الكتاب يُخرَج إلى صفحات', bkInfo.pages > 8 && bkInfo.veil && bkInfo.toc && bkInfo.chapters >= 4);
  check('اسم بليغ تلقائي لا «كتابي»', bkInfo.title && bkInfo.title !== 'كتابي' && / في /.test(bkInfo.title) && bkInfo.bar.includes(bkInfo.title));
  check('الكتاب الافتراضي أسود: غلاف وعناوين', await p.evaluate(() => { const cs = getComputedStyle(document.querySelector('.cover')); return getComputedStyle(document.documentElement).getPropertyValue('--bk-cloth').trim() === '#101010' && cs.backgroundColor === 'rgb(16, 16, 16)' && getComputedStyle(document.documentElement).getPropertyValue('--bk-accent').trim() === '#151515'; }));
  await p.screenshot({ path: path.resolve(__dirname, '../shots/book-view.png') });
  check('الاسم البليغ ظاهر في الشريط ومحفوظ للكتاب فورًا (لا «كتابي»)', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('mdw-store-v2')); const b = s.blogs.find((x) => x.id === s.active).book; return b.title && !/^كتابي/.test(b.title) && document.querySelector('.book-ttl').textContent.startsWith(b.title); }));
  await p.click('button[aria-label="تغيير اسم الكتاب"]'); await p.waitForTimeout(200);
  check('زر تغيير الاسم يفتح الإعدادات بحقلَي الاسم والمؤلف', (await p.textContent('.dlg')).includes('اسم الكتاب') && (await p.textContent('.dlg')).includes('اسم المؤلف'));
  await p.fill('.dlg input[aria-label="اسم الكتاب"]', 'كنز الفوائد الخاص'); await p.fill('.dlg input[aria-label="اسم المؤلف"]', 'سعد الأحمدي'); await p.click('.dlg .go');
  await p.waitForFunction(() => document.querySelector('.book-veil').hidden, null, { timeout: 20000 }); await p.waitForTimeout(500);
  check('الاسم المكتوب والمؤلف يظهران على الغلاف وصفحة العنوان', await p.evaluate(() => document.querySelector('.cover-title').textContent === 'كنز الفوائد الخاص' && document.querySelector('.cover-by').textContent.includes('سعد الأحمدي') && document.querySelector('.tp-by').textContent.includes('سعد الأحمدي')));
  await p.click('button[aria-label="اسم الكتاب والمؤلف والتصميم"]'); await p.waitForTimeout(200);
  await p.fill('.dlg input[aria-label="اسم الكتاب"]', ''); await p.click('.dlg .go');
  await p.waitForFunction(() => document.querySelector('.book-veil').hidden, null, { timeout: 20000 }); await p.waitForTimeout(500);
  check('مسح الاسم يعيد اسمًا بليغًا لا فارغًا ولا «كتابي»', await p.evaluate(() => { const t = document.querySelector('.cover-title').textContent; return t.length > 8 && !/^كتابي/.test(t); }));
  await p.click('button[aria-label="اسم الكتاب والمؤلف والتصميم"]'); await p.waitForTimeout(200);
  check('اقتراحات أسماء في الإعدادات', (await p.$$('.dlg .sugg-chip')).length === 4);
  const firstSugg = await p.textContent('.dlg .sugg-chip'); await p.click('.dlg .sugg-chip:nth-of-type(2)');
  await p.click('.dlg .theme-chip:nth-child(3)'); await p.click('.dlg .go'); await p.waitForFunction(() => document.querySelector('.book-veil').hidden, null, { timeout: 20000 }); await p.waitForTimeout(400);
  check('الاسم والتصميم يُطبَّقان', await p.evaluate(() => { const t = document.querySelector('.cover-title').textContent; return t.length > 8 && getComputedStyle(document.documentElement).getPropertyValue('--bk-accent').trim() === '#1d4d3b'; }));
  await p.goBack(); await p.waitForTimeout(300);
  check('إغلاق الكتاب ينظّف الصفحة', (await p.$$('.pagedjs_page')).length === 0);
  // مدوّنات متعددة: لكل مدوّنة قوائمها وكتابها
  await p.click('#blog'); await p.waitForTimeout(150);
  await p.fill('.blog-add input', 'تعبير الرؤى'); await p.click('.blog-add .go'); await p.waitForTimeout(300);
  check('مدوّنة جديدة بقوائم فارغة', (await p.textContent('#blog-name')) === 'تعبير الرؤى' && (await p.$$('#cats .cnt')).length === 0 && (await names()).length === 0 && (await p.isVisible('.empty-hint')));
  await p.click('#book'); await p.waitForTimeout(300);
  check('كتاب المدوّنة الفارغة لا يُصنع', (await p.$$('.book-back')).length === 0);
  await p.fill('#note', 'أنواع الرؤى:\n\n1- محمود ظاهرًا محمود باطنًا\n2- محمود ظاهرًا مذموم باطنًا'); await p.click('#plus'); await p.waitForTimeout(250);
  await p.fill('#note', 'الرؤيا الصادقة جزء من ستة وأربعين جزءا من النبوة'); await p.click('#plus'); await p.waitForTimeout(250);
  check('القوائم تُنشأ وحدها بحسب النص: «أنواع» و«تعبير الرؤى»', (await names()).includes('أنواع وأقسام') && (await names()).includes('تعبير الرؤى') && (await names()).length === 2);
  await p.fill('#note', 'القاعدة: كل رؤيا تُفسَّر بحال الرائي'); await p.click('#plus'); await p.waitForTimeout(250);
  await p.fill('#note', 'هامش: هذا تعليق على المسألة السابقة'); await p.click('#plus'); await p.waitForTimeout(250);
  await p.fill('#note', 'تنبيه: لا تجزم بالتعبير'); await p.click('#plus'); await p.waitForTimeout(250);
  const nm2 = await names();
  check('قائمة لكل نوع: قواعد، هوامش، تنبيهات (بلا تقييد بالأربع الأصلية)', nm2.includes('قواعد') && nm2.includes('هوامش وتعليقات') && nm2.includes('تنبيهات') && !nm2.includes('أصول') && !nm2.includes('إضاءات') && nm2.length === 5);
  await p.click('#book'); await p.waitForFunction(() => document.querySelectorAll('.book-host .pagedjs_page').length > 4, null, { timeout: 20000 }); await p.waitForTimeout(300);
  check('كتاب المدوّنة الجديدة باسم يناسب مادتها (الرؤى)', /الرؤى|الرؤيا|الأحلام|التعبير|الرؤي/.test(await p.evaluate(() => document.querySelector('.cover-title').textContent)));
  await p.goBack(); await p.waitForTimeout(300);
  // حذف كل محتوى المدوّنة الحالية والبدء من جديد: بتأكيد، والإلغاء لا يحذف، و«تراجع» يعيد كل شيء
  const nBefore = (await names()).length;
  await p.click('#blog'); await p.waitForTimeout(150);
  check('زر حذف كل المحتوى موجود ومفعّل', (await p.$$('.blog-clear:not([disabled])')).length === 1);
  await p.click('.blog-clear'); await p.waitForTimeout(150);
  check('يطلب تأكيدًا برسالة فيها عدد المعلومات', (await p.textContent('.dlg-note.strong >> nth=-1')).includes('معلومة'));
  await p.click('.dlg .drawer-item >> nth=-1'); await p.waitForTimeout(150);
  check('الإلغاء لا يحذف شيئًا', (await names()).length === nBefore && nBefore > 0);
  await p.click('.blog-clear'); await p.waitForTimeout(150); await p.click('.dlg .go.danger'); await p.waitForTimeout(300);
  check('بعد التأكيد: المدوّنة فارغة تمامًا ويبقى اسمها', (await names()).length === 0 && (await p.$$('#cats .cnt')).length === 0 && (await p.textContent('#blog-name')) === 'تعبير الرؤى');
  check('يظهر «حُذف كل محتوى» مع تراجع', (await p.textContent('#toast')).includes('حُذف كل محتوى'));
  await p.click('#toast .toast-act'); await p.waitForTimeout(300);
  check('«تراجع» يعيد كل القوائم والمعلومات', (await names()).length === nBefore);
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
  await p.click('#blog'); await p.waitForTimeout(150); await p.click('.blog-row:first-of-type .blog-pick'); await p.waitForTimeout(600);
  // نافذة التحديث: أول ما يدخل التطبيق «حدّث الآن» أو «تجاهل»، ولا شيء إن لم يوجد تحديث
  check('الواجهة تؤكّد نجاح تشغيلها للتراجع التلقائي', (await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.ready').length)) >= 1);
  await reopen({ 'mdw-update-repo': 'ali/mudawwana', 't-mode': 'none' }); await p.waitForTimeout(1500);
  check('لا نافذة ولا شريط حين لا يوجد تحديث', (await p.$$('.dlg')).length === 0 && !(await p.isVisible('#upd-banner')));
  await reopen({ 't-mode': 'ota' }); await p.waitForSelector('.dlg .go', { timeout: 6000 }).catch(() => {});
  check('أول الدخول: «يوجد تحديث جديد» بزرّي «حدّث الآن» و«تجاهل»', (await p.textContent('.dlg')).includes('يوجد تحديث جديد') && (await p.textContent('.dlg .go')) === 'حدّث الآن' && (await p.textContent('.dlg .drawer-item')).includes('تجاهل'));
  await p.screenshot({ path: path.resolve(__dirname, '../shots/upd-popup.png') });
  await p.click('.dlg .drawer-item'); await p.waitForTimeout(700);
  check('تجاهل: تُغلق النافذة ولا تنزيل، ويبقى شريط صغير', (await p.$$('.dlg')).length === 0 && !(await p.evaluate(() => window.__calls.some((c) => c[0] === 'ota.download'))) && (await p.isVisible('#upd-banner')) && (await p.textContent('#upd-msg')) === 'في تحديث جديد');
  await p.click('#upd-go'); await p.waitForTimeout(250);
  check('الشريط يبدأ التحديث: «جارٍ تنزيل التحديث…» ثم التنزيل ببصمة الحزمة', (await p.textContent('.dlg')).includes('جارٍ تنزيل التحديث') && (await p.$$('.dlg .go')).length === 0 && (await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.download' && c[1] === 100 && c[2] === 'f'.repeat(64)).length)) === 1);
  await p.evaluate(() => window.__open()); await p.waitForTimeout(300);
  check('بعد التنزيل: «جارٍ التحديث…» ويُستدعى التفعيل', (await p.textContent('.dlg')).includes('جارٍ التحديث') && (await p.evaluate(() => window.__calls.filter((c) => c[0] === 'ota.apply').length)) === 1);
  await reopen({ 'mdw-update-repo': null, 't-mode': null }); await p.waitForTimeout(1000);
  // قائمة جديدة تُنشأ تلقائيًا عند الحاجة (مثال) ولا تُنشأ بلا نص، وتُعاد للاستعمال، ويحذفها التراجع
  const cats0 = (await names()).length;
  await p.fill('#note', 'مثال: إذا اجتمع الحلال والحرام غلب الحرام'); await p.click('#plus'); await p.waitForTimeout(250);
  check('«مثال:» ينشئ قائمة «أمثلة» ويضع المعلومة فيها', (await names()).length === cats0 + 1 && (await names()).includes('أمثلة') && (await p.textContent('#toast')).includes('أمثلة'));
  await p.fill('#note', 'ومن الأمثلة أيضًا: الضرر يزال'); await p.click('#plus'); await p.waitForTimeout(250);
  check('المثال الثاني يذهب إلى القائمة نفسها بلا تكرار', (await names()).filter((x) => x === 'أمثلة').length === 1 && (await names()).length === cats0 + 1);
  await p.fill('#note', 'عدد أجزاء القرآن 30 جزءا'); await p.click('#plus'); await p.waitForTimeout(250);
  check('نص عادي لا ينشئ قائمة جديدة', (await names()).length === cats0 + 1);
  await p.fill('#note', 'الزنبق جميل في الربيع وله رائحة زكية يحبها كل من يمرّ بجانبه صباحا'); await p.click('#plus'); await p.waitForTimeout(250);
  check('نص لا تناسبه قائمة: تُنشأ قائمة بموضوعه ويُصنَّف تحتها', (await names()).includes('الزنبق') && (await names()).length === cats0 + 2 && (await p.textContent('#toast')).includes('الزنبق'));
  await p.fill('#note', 'الزنبق يحتاج ماء وشمسا'); await p.click('#plus'); await p.waitForTimeout(250);
  check('نص آخر عن الموضوع نفسه يذهب إلى القائمة نفسها', (await names()).filter((x) => x === 'الزنبق').length === 1 && (await names()).length === cats0 + 2);
  await p.fill('#note', 'تعريف الصبر: حبس النفس على الطاعة\nشروط الصلاة تسعة'); await p.click('#plus'); await p.waitForTimeout(300);
  check('نص طويل بنوعين: تُنشأ القائمتان اللازمتان فقط', (await names()).includes('تعريفات') && (await names()).includes('شروط') && (await names()).length === cats0 + 4 && (await p.textContent('#toast')).includes('أُنشئت قوائم'));
  await p.click('#toast .toast-act'); await p.waitForTimeout(250);
  check('التراجع يحذف القوائم التي أنشأتها تلك الإضافة', !(await names()).includes('تعريفات') && !(await names()).includes('شروط') && (await names()).includes('أمثلة'));
  await p.fill('#note', 'الحكم:\n- من صبر ظفر\n- القناعة كنز لا يفنى'); await p.click('#plus'); await p.waitForTimeout(300);
  check('عنوان «الحكم:» ينشئ قائمة «حكم» وتدخل فيها كل حكمة', (await names()).includes('حكم') && (await names()).length === cats0 + 3 && (await p.textContent('#toast')).includes('حكم'));
  await p.click('#toast .toast-act'); await p.waitForTimeout(250);
  check('التراجع يحذف قائمة «حكم»', !(await names()).includes('حكم') && (await names()).length === cats0 + 2);
  await p.fill('#note', 'أمثال:\nالصيف ضيعت اللبن\nمن جد وجد'); await p.click('#plus'); await p.waitForTimeout(300);
  check('عنوان «أمثال:» ينشئ قائمة «أمثال»', (await names()).includes('أمثال') && (await names()).length === cats0 + 3);
  await p.click('#toast .toast-act'); await p.waitForTimeout(250);
  check('التراجع يحذف قائمة «أمثال»', !(await names()).includes('أمثال') && (await names()).length === cats0 + 2);
  await p.fill('#note', 'أمثال\nاتفق القط والفار على خراب الدار\nمن جد وجد\nالعلم في الصغر كالنقش على الحجر'); await p.click('#plus'); await p.waitForTimeout(300);
  check('كلمة «أمثال» وتحتها أمثال: قائمة «أمثال» وحدها فيها الثلاثة، ولا قائمة باسم «اتفق»', (await names()).includes('أمثال') && !(await names()).includes('اتفق') && (await names()).length === cats0 + 3 && (await p.textContent('#toast')).includes('3'));
  await p.click('#toast .toast-act'); await p.waitForTimeout(250);
  check('التراجع يعيد الحال', !(await names()).includes('أمثال') && (await names()).length === cats0 + 2);
  await p.fill('#note', 'أمثال\nالتجارة شطارة والربح مع الصبر والأمانة\nمن أدار أمره بحكمة كسب الإدارة والتجارة\nاتفق القط والفار على خراب الدار'); await p.click('#plus'); await p.waitForTimeout(300);
  check('أمثال تذكر التجارة والإدارة تبقى كلها في «أمثال»: لا قائمة «التجارة والإدارة» ولا غيرها', (await names()).includes('أمثال') && !(await names()).some((x) => /التجارة|الإدارة|الاقتصاد/.test(x)) && (await names()).length === cats0 + 3);
  await p.click('#toast .toast-act'); await p.waitForTimeout(250);
  await p.fill('#note', 'مثل: التجارة شطارة والربح مع الصبر والأمانة'); await p.click('#plus'); await p.waitForTimeout(300);
  check('«مثل:» في سطر واحد عن التجارة يبقى في «أمثال» لا في قائمة التجارة', (await names()).includes('أمثال') && !(await names()).some((x) => /التجارة|الإدارة|الاقتصاد/.test(x)) && (await names()).length === cats0 + 3);
  await p.fill('#note', 'حكم:\nمن أدار ماله بعقل نما والتجارة رزق\nالإدارة الحسنة نصف النجاح في التجارة'); await p.click('#plus'); await p.waitForTimeout(300);
  check('حِكم تذكر التجارة تبقى في «حكم»', (await names()).includes('حكم') && !(await names()).some((x) => /التجارة|الإدارة|الاقتصاد/.test(x)));
  await p.click('#toast .toast-act'); await p.waitForTimeout(250);
  // نظّف: احذف قائمة «أمثال» التي أنشأها السطر الواحد
  await p.click('#cats button:last-child'); await p.waitForTimeout(250);
  await p.click('.panel-head button[aria-label="حذف القائمة"]'); await p.waitForTimeout(150); await p.click('.dlg .go'); await p.waitForTimeout(400);
  check('نُظّفت القوائم التجريبية', (await names()).length === cats0 + 2);
  await p.fill('#note', '');
  // نظّف القائمة التجريبية كي لا تتأثر بقية الاختبارات
  for (let k = 0; k < 2; k++) {
    await p.click('#cats button:last-child'); await p.waitForTimeout(250);
    await p.click('.panel-head button[aria-label="حذف القائمة"]'); await p.waitForTimeout(150); await p.click('.dlg .go'); await p.waitForTimeout(400);
  }
  await p.click('#cats button:nth-child(1)'); await p.waitForTimeout(250);
  await p.click('.note-tools button:last-child'); await p.waitForTimeout(150); await p.click('.dlg .go'); await p.waitForTimeout(250);
  await p.goBack(); await p.waitForTimeout(250);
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
  await p.reload(); await p.click('#cats button:nth-child(4)'); await p.waitForTimeout(600);
  check('الحفظ بعد إعادة التحميل', (await p.$$eval('.panel .note p', (a) => a.map((x) => x.textContent))).join('|').includes('365'));
  await p.goBack(); await p.waitForTimeout(200);
  // التحديث من داخل التطبيق
  await reopen({ 't-mode': 'apk' }); await p.waitForTimeout(300);
  check('أيقونة التحديث مخفية افتراضيًا', !(await p.isVisible('#update')));
  await p.evaluate(() => { const h = document.querySelector('.hero h1'); for (let i = 0; i < 5; i++) h.click(); });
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
  await p.evaluate(() => { const h = document.querySelector('.hero h1'); for (let i = 0; i < 5; i++) h.click(); }); await p.waitForTimeout(1200);
  check('خمس نقرات: شاشة «حالة التحديث» بنتيجة كل فحص', ((await p.$$('.dlg')).length ? await p.textContent('.dlg') : '').includes('حالة التحديث') && ((await p.textContent('.dlg')).includes('فحص الواجهة: لا جديد')) && (await p.textContent('.dlg')).includes('ali/mudawwana') && (await p.textContent('.dlg')).includes('1.0.5'));
  check('شاشة الحالة تعرض «فحص التصنيف: سليم» (فحص ذاتي بنص بأسلوب لصق الجوال)', (await p.textContent('.dlg')).includes('فحص التصنيف: سليم'));
  await p.goBack(); await p.waitForTimeout(300);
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
  await p.fill('.dlg textarea', bk); await p.click('.dlg .drawer-item'); await p.waitForTimeout(700);
  check('الاستعادة ترجع المعلومات', (await p.$$eval('#cats .cnt', (a) => a.map((x) => x.textContent))).join(',') === '1,2,1,1' && (await p.$$('.dlg')).length === 0);
  await p.click('#backup'); await p.waitForTimeout(150); await p.fill('.dlg textarea', bk); await p.click('.dlg .drawer-item'); await p.waitForTimeout(700);
  check('الاستعادة مرتين لا تكرر', (await p.$$eval('#cats .cnt', (a) => a.map((x) => x.textContent))).join(',') === '1,2,1,1');
  // بيانات تالفة لا تُمسح بصمت
  await p.evaluate(() => localStorage.setItem('mdw-store-v2', '{تالف')); await p.reload(); await p.waitForTimeout(150);
  check('بيانات تالفة: يبدأ بمدوّنة فارغة وتبقى نسخة من التالف', (await names()).length === 0 && (await p.evaluate(() => localStorage.getItem('mdw-store-v2-corrupt'))) === '{تالف');
  // الوضع
  const t0 = await p.getAttribute('html', 'data-theme'); await p.click('#theme'); check('تبديل الوضع', (await p.getAttribute('html', 'data-theme')) !== t0);
  await p.screenshot({ path: path.resolve(__dirname, '../shots/main-light.png') });
  check('بلا أخطاء في الصفحة', errs.length === 0); if (errs.length) console.log(errs);
  console.log(ok + ' نجح، ' + bad + ' فشل'); await b.close(); server.close(); process.exit(bad ? 1 : 0);
})();
