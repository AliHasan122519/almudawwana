/* اختبار التوزيع على نص طويل حقيقي: أنواع، أصول، قواعد، طرق، ثم عنوان «:الأمثال» (نقطتان قبل الكلمة سهوًا) تحته ٢١ مثلًا.
   المطلوب: خمس قوائم بأسماء مناسبة، وكل مثل في «أمثال» مهما ورد فيه من ألفاظ التجارة والصلاة والأسرة وغيرها، وبترتيب الكتابة.
   NODE_PATH=$(npm root -g) node tests/distribution.test.cjs */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const ROOT = path.resolve(__dirname, '../www');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  let ok = 0, bad = 0; const T = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (c ? '' : ' ' + i)); c ? ok++ : bad++; };
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 400, height: 800 } }); const p = await ctx.newPage();
  await ctx.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.MDW_CONFIG = { updateRepo: '' };" }));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await p.waitForTimeout(500);
  await p.fill('#note', fs.readFileSync(path.join(__dirname, 'fixtures/distribution-text.txt'), 'utf8')); await p.click('#plus'); await p.waitForTimeout(700);
  const s = JSON.parse(await p.evaluate(() => localStorage.getItem('mdw-store-v2'))).blogs[0].state;
  const by = (name) => { const c = s.cats.find((x) => x.name === name); return c ? s.notes.filter((n) => n.cat === c.id) : []; };
  T('خمس قوائم بأسماء مناسبة بلا غيرها', s.cats.map((c) => c.name).sort().join('|') === ['أمثال', 'أنواع وأقسام', 'أصول', 'طرق ومناهج', 'قواعد'].sort().join('|'), s.cats.map((c) => c.name).join('|'));
  T('«أنواع الرؤى» مربّع واحد في «أنواع وأقسام» بأربعة بنود', by('أنواع وأقسام').length === 1 && (by('أنواع وأقسام')[0].text.match(/محمود|مذموم/g) || []).length === 8, '');
  T('«أصول تعبير الرؤى» مربّع واحد في «أصول» بعشرة بنود', by('أصول').length === 1 && by('أصول')[0].text.split('\n').length === 10, by('أصول').length);
  T('«قواعد أساسية» في «قواعد» بنصّها كله (٦ قواعد وفروعها)', by('قواعد').length === 1 && /الرؤي تقع فسرت أو لم تفسر/.test(by('قواعد')[0].text) && /القرآن الكريم/.test(by('قواعد')[0].text), '');
  T('«طرق استقراء المنامات» في «طرق ومناهج» بأحد عشر بندًا مكمَّلة («يؤخذ بقاعدة…»)', by('طرق ومناهج').length === 1 && by('طرق ومناهج')[0].text.split('\n').length === 11 && /^1- يؤخذ بقاعدة/.test(by('طرق ومناهج')[0].text), by('طرق ومناهج').map((n) => n.text.slice(0, 40)).join());
  const am = by('أمثال');
  T('كل الأمثال (٢١) في «أمثال» ولو ذكرت التجارة والأسرة والصلاة والشعر', am.length === 21, am.length);
  T('لا مثل خرج من «أمثال»: «الجدران لها أذان» و«شئ بلاش ربحه بين» و«الزوج ابو زوجتين» فيها', ['الجدران لها أذان', 'شئ بلاش ربحه بين', 'الزوج ابو زوجتين عليه الهم والدين', 'فلان من قوة كذبه دخلني البحر وطلعني ناشف'].every((t) => am.some((n) => n.text === t)), '');
  T('كل مثل معلومة مستقلة بنصّه الأصلي دون زيادة', am.every((n) => !n.raw && !n.head && !/\n/.test(n.text)) && am.some((n) => n.text === 'اتفق القط والفار على خراب الدار'), '');
  const asc = am.slice().sort((a, c) => a.ts - c.ts).map((n) => n.text);
  T('ترتيب الكتاب بترتيب الكتابة: أول مثل أولًا وآخره آخرًا', asc[0] === 'اتفق القط والفار على خراب الدار' && asc[asc.length - 1] === 'خلّك على قَرْعَتك لين تنبت لحاها', asc[0] + ' ... ' + asc[asc.length - 1]);
  // اللصق من الجوال: علامات اتجاه خفية في كل سطر + CRLF + مسافات غير منقسمة ← التوزيع نفسه
  const ctx2 = await b.newContext({ viewport: { width: 400, height: 800 } }); const p2 = await ctx2.newPage();
  await ctx2.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.MDW_CONFIG = { updateRepo: '' };" }));
  await p2.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await p2.waitForTimeout(500);
  const phone = fs.readFileSync(path.join(__dirname, 'fixtures/distribution-text.txt'), 'utf8').split('\n').map((l) => l ? '\u200F' + l.replace(/ /g, '\u00A0') + '\u200E' : l).join('\r\n');
  await p2.fill('#note', phone); await p2.click('#plus'); await p2.waitForTimeout(700);
  const s2 = JSON.parse(await p2.evaluate(() => localStorage.getItem('mdw-store-v2'))).blogs[0].state;
  const cnt = (st) => st.cats.map((c) => c.name + ':' + st.notes.filter((n) => n.cat === c.id).length).sort().join('|');
  T('لصق الجوال (علامات اتجاه + CRLF + مسافات غير منقسمة) يوزّع كما اللصق العادي تمامًا', cnt(s2) === cnt(s), cnt(s2));
  T('ولا علامات خفية في المخزَّن', !s2.notes.some((n) => /[\u200B-\u200F\u202A-\u202E\u00A0\r]/.test(n.text + (n.head || ''))), '');
  // شروح الأصول والقواعد والطرق: عنوان لكل قائمة («أصول:» «قواعد:» «طرق ومناهج:») وتحته شروح كل واحد منها في سطر واحد، تذهب إلى قائمتها
  const ctx3 = await b.newContext({ viewport: { width: 400, height: 800 } }); const p3 = await ctx3.newPage();
  await ctx3.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.MDW_CONFIG = { updateRepo: '' };" }));
  await p3.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await p3.waitForTimeout(500);
  await p3.fill('#note', fs.readFileSync(path.join(__dirname, 'fixtures/explanations-text.txt'), 'utf8')); await p3.click('#plus'); await p3.waitForTimeout(700);
  const s3 = JSON.parse(await p3.evaluate(() => localStorage.getItem('mdw-store-v2'))).blogs[0].state;
  T('الشروح: ثلاث قوائم فقط (أصول ١٠، قواعد ١٣، طرق ومناهج ١١) بلا تقطيع ولا قوائم عشوائية', cnt(s3) === ['أصول:10', 'قواعد:13', 'طرق ومناهج:11'].sort().join('|'), cnt(s3));
  T('كل شرح معلومة واحدة كاملة (لا تُقطَّع الأسطر الطويلة تحت العنوان)', s3.notes.every((n) => !/\n/.test(n.text) && n.text.length > 60) && s3.notes.some((n) => n.text.length > 140), '');
  // مرجع بشرح مبسط لكل أصل وقاعدة وطريقة، ولكل منها ثلاثة أمثلة: كل واحد مربّع بعنوانه في قائمته، ومعه تنبيهات
  const ctx4 = await b.newContext({ viewport: { width: 400, height: 800 } }); const p4 = await ctx4.newPage();
  await ctx4.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.MDW_CONFIG = { updateRepo: '' };" }));
  await p4.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await p4.waitForTimeout(500);
  await p4.fill('#note', fs.readFileSync(path.join(__dirname, 'fixtures/reference-text.txt'), 'utf8')); await p4.click('#plus'); await p4.waitForTimeout(900);
  const s4 = JSON.parse(await p4.evaluate(() => localStorage.getItem('mdw-store-v2'))).blogs[0].state;
  T('المرجع: ثلاث قوائم (أصول ١٠، قواعد ١٣، طرق ومناهج ١١) كل معلومة بعنوانها', cnt(s4) === ['أصول:10', 'قواعد:13', 'طرق ومناهج:11'].sort().join('|') && s4.notes.every((n) => n.head), cnt(s4));
  T('لكل معلومة شرح وثلاثة أمثلة مرقّمة (١- ٢- ٣-)', s4.notes.every((n) => { const L = n.text.split('\n'); return /^1-/.test(L[1]) && /^2-/.test(L[2]) && /^3-/.test(L[3]); }), s4.notes.filter((n) => !/^3-/.test(n.text.split('\n')[3] || '')).map((n) => n.head).join());
  T('«المعكوس الخفي» و«المعكوس بالحكم» مشروحتان بأمثلتهما، ولهما تنبيه في المعكوس الخفي', ['قاعدة المعكوس الخفي', 'قاعدة المعكوس بالحكم'].every((h) => s4.notes.some((n) => n.head === h)) && s4.notes.find((n) => n.head === 'قاعدة المعكوس الخفي').text.includes('تنبيه:'), '');
  console.log(ok + ' نجح، ' + bad + ' فشل'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
