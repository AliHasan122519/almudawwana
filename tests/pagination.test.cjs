/* اختبار تقسيم الصفحات: كتاب طويل يجب أن يتوزّع على صفحات دون أن يُقصّ شيء من المحتوى.
   (سبب الاختبار: اتجاه RTL على .pagedjs_page كان يمنع Paged.js من اكتشاف الفائض فيُقصّ ما زاد عن الصفحة الأولى من كل قسم.) */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  let ok = 0, bad = 0; const T = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (c ? '' : ' ' + (i || ''))); c ? ok++ : bad++; };
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 700, height: 1000 } });
  await p.goto('file://' + path.join(__dirname, 'book-harness.html'));
  const state = JSON.parse(fs.readFileSync(path.join(__dirname, 'book-sample.json'), 'utf8'));
  const base = state.notes.slice(); const marks = [];
  for (let i = 0; i < 60; i++) { const m = 'علامة' + 'ءابتثجحخدذرزسشصضطظعغفقكلمنهوي'[i % 28] + 'ءابتثجحخدذ'[Math.floor(i / 28)] + 'ء'; marks.push(m); state.notes.push(Object.assign({}, base[i % base.length], { id: 'x' + i, text: base[i % base.length].text + ' ' + m + ' كلمات إضافية لتطويل النص كثيرا حتى يلتف السطر ويكثر المحتوى ' + i, ts: Date.now() + i })); }
  const r = await p.evaluate(async (st) => {
    await BookView.mount(document.getElementById('host'), st, { theme: 'sawda', title: 'اختبار', author: 'م' });
    const pages = Array.from(document.querySelectorAll('.pagedjs_page'));
    const over = pages.map((pg, i) => { const a = pg.querySelector('.pagedjs_page_content').getBoundingClientRect(); const els = pg.querySelectorAll('.pagedjs_page_content p, .pagedjs_page_content h2, .pagedjs_page_content h3, .pagedjs_page_content h4, .pagedjs_page_content li'); return Array.from(els).some((e) => e.getBoundingClientRect().bottom > a.bottom + 3) ? i + 1 : 0; }).filter(Boolean);
    const all = pages.map((x) => x.textContent).join(' ');
    return { n: pages.length, over, all };
  }, state);
  T('الكتاب الطويل يتوزّع على صفحات كثيرة', r.n > 30, r.n);
  T('لا صفحة يفيض محتواها فيُقصّ', r.over.length === 0, r.over.join());
  T('كل مادة موجودة في صفحة من الصفحات', marks.every((m) => r.all.includes(m)), marks.filter((m) => !r.all.includes(m)).slice(0, 3).join());
  const rt = await p.evaluate(() => getComputedStyle(document.querySelector('.pagedjs_page_content > div')).direction);
  T('اتجاه المحتوى RTL', rt === 'rtl', rt);
  console.log(ok + ' نجح، ' + bad + ' فشل'); await b.close(); process.exit(bad ? 1 : 0);
})();
