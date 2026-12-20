/* عرض الكتاب: يجهّز الخطوط، ثم يخرج الكتاب إلى صفحات A5 بأداة Paged.js، ويدير التكبير والطباعة. */
(function (root) {
  'use strict';
  var BC = root.BookCore, BS = root.BookStyle;
  var PAGE_PX = 148 / 25.4 * 96;          // عرض صفحة A5 بالبكسل

  function themeStyle(id) {
    var s = document.getElementById('bk-vars');
    if (!s) { s = document.createElement('style'); s.id = 'bk-vars'; document.head.appendChild(s); }
    s.textContent = BS.rootVars(id);
  }
  function loadFonts(id) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var sample = 'ابجد هوز حطي كلمن سعفص قرشت ثخذ ضظغ ١٢٣٤٥٦٧٨٩٠ ﴿﴾ «»';
    return Promise.all(BS.fontSpecs(id).map(function (f) { return document.fonts.load(f, sample).catch(function () { return null; }); })).then(function () { return document.fonts.ready; });
  }

  var current = null;      // { previewer, host }

  /* يبني الكتاب داخل host ويعيد وعدًا بـ { pages, model } */
  function mount(host, state, set) {
    destroy();
    set = set || {};
    var model = BC.collect(state);
    if (!model.entries.length) return Promise.reject(new Error('EMPTY'));
    themeStyle(set.theme);
    var sg = BC.suggestTitles(model, set.blogName || set.nbName || '', set.seed || 0)[0] || {};
    var title = (set.title || '').trim() || sg.title || 'كتاب';
    var html = BC.render(model, { title: title, sub: sg.sub, author: set.author, nbName: set.blogName || set.nbName || '' });
    host.textContent = '';
    var src = document.createElement('div'); src.className = 'bk'; src.setAttribute('dir', 'rtl'); src.setAttribute('lang', 'ar'); src.innerHTML = html;
    var t = src.querySelector('.cover-title'); if (t) { var n = t.textContent.length; if (n > 34) t.classList.add('xlong'); else if (n > 15) t.classList.add('long'); }
    var out = document.createElement('div'); out.className = 'bk-out'; out.style.direction = 'ltr'; host.appendChild(out);   // Paged.js لا يقسّم الصفحات إن ورث الحاوية اتجاه RTL فيبقى المحتوى الزائد مقصوصًا؛ فالحاوية LTR واتجاه المحتوى RTL في الأسلوب
    return loadFonts(set.theme).then(function () {
      var previewer = new (root.PagedModule || root.Paged).Previewer();
      current = { previewer: previewer, host: host };
      /* Paged.js يراقب تغيّر مقاس كل صفحة ليعيد الترقيم فيعطب عند التكبير؛ والصفحات ثابتة القياس فنعطّل المراقبة أثناء الإخراج */
      var RO = root.ResizeObserver;
      root.ResizeObserver = function () { this.observe = this.unobserve = this.disconnect = function () {}; };
      var restore = function () { root.ResizeObserver = RO; };
      return previewer.preview(src, [{ 'book.css': BS.css() }], out).then(function (f) { restore(); return f; }, function (e) { restore(); throw e; });
    }).then(function (flow) {
      return { pages: flow.total || out.querySelectorAll('.pagedjs_page').length, model: model, title: title };
    });
  }

  function destroy() {
    if (current) {
      try { if (current.previewer && current.previewer.polisher && current.previewer.polisher.destroy) current.previewer.polisher.destroy(); } catch (e) { /* ignore */ }
      if (current.host) current.host.textContent = '';
    }
    var s = document.querySelectorAll('style[data-pagedjs-inserted-styles]'); for (var i = 0; i < s.length; i++) s[i].parentNode.removeChild(s[i]);
    current = null;
  }

  /* مقياس يناسب عرض الشاشة */
  function fitZoom(width) { return Math.max(0.3, Math.min(1.8, (width - 20) / PAGE_PX)); }

  root.BookView = { mount: mount, destroy: destroy, fitZoom: fitZoom, PAGE_PX: PAGE_PX };
})(window);
