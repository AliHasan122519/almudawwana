/* يولّد PDF للكتاب ويتحقق أن الفهارس والروابط تعمل داخل الملف نفسه (تحتاج pypdf): node tests/pdf-links.test.cjs */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const cp = require('child_process');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 700, height: 1000 } });
  await p.goto('file://' + path.resolve(__dirname, 'book-harness.html'));
  const state = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'book-sample.json'), 'utf8'));
  await p.evaluate(async (st) => { await BookView.mount(document.getElementById('host'), st, { theme: 'amiriyya', title: 'اختبار', author: 'ع' }); }, state);
  const out = path.resolve(__dirname, '../shots/links.pdf'); fs.mkdirSync(path.dirname(out), { recursive: true });
  await p.pdf({ path: out, width: '148mm', height: '210mm', printBackground: true, preferCSSPageSize: true });
  await b.close();
  const exp = { toc: 'فهرس الموضوعات', preface: 'منهج الترتيب', ch1: 'الباب الأول', ch2: 'الباب الثاني', ch3: 'الباب الثالث', ch4: 'الباب الرابع', ch5: 'الباب الخامس', e1: 'عدد سور', e6: 'لا ضرر', e8: 'قواعد أساسية', e13: 'أنواع الرؤى', idx: 'فهرس الكلمات', colophon: 'الكتاب' };
  fs.writeFileSync(path.resolve(__dirname, '../shots/links.json'), JSON.stringify(exp));
  const r = cp.spawnSync('python3', [path.resolve(__dirname, 'pdf_links_check.py'), out, path.resolve(__dirname, '../shots/links.json')], { encoding: 'utf8' });
  console.log(r.stdout.trim() || r.stderr.trim());
  console.log(r.status === 0 ? 'OK   روابط الفهارس تعمل داخل ملف PDF' : 'FAIL روابط PDF');
  process.exit(r.status === 0 ? 0 : 1);
})();
