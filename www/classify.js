/* مصنِّف المدونة: يوزّع المعلومة على فئتها ويتعرّف على موضوع المستخدم. يعمل على الجهاز بلا إنترنت.
   يُحمَّل في الصفحة (window.Classify) وفي Node (module.exports) للاختبار. */
(function (root) {
  'use strict';
  var MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  function norm(s) {
    return String(s || '').replace(MARKS, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/[^ء-ي0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function tokens(s) { return s ? s.split(' ') : []; }
  function stem(w) { return w.replace(/^(?:وال|فال|بال|كال|لل|ال|و|ف|ب|ل)(?=.{3,})/, ''); }

  var DEFAULTS = [
    { id: 'fawaid', name: 'فوائد' }, { id: 'qawaid', name: 'قواعد' }, { id: 'usul', name: 'أصول' }, { id: 'idaat', name: 'إضاءات' }
  ];

  var NUMBER_WORDS = /(?:^| )(?:واحد|اثنان|اثنين|ثلاث|ثلاثه|اربع|اربعه|خمس|خمسه|ست|سته|سبع|سبعه|ثمان|ثمانيه|تسع|تسعه|عشر|عشره|عشرون|ثلاثون|اربعون|خمسون|ستون|سبعون|ثمانون|تسعون|ميه|مئه|مائه|مئتان|الف|الاف|مليون)(?: |$)/;
  function hasNumber(n) { return /[0-9]/.test(n) || NUMBER_WORDS.test(n); }

  /* ====== الإشارات (على النص بعد التطبيع: بلا حركات، ة←ه، ى←ي، همزات←ا) ====== */
  var W = function (list) { return new RegExp('(?:^| )(?:' + list + ')(?: |$)'); };
  var WG = function (list) { return new RegExp('(?:^| )(?:' + list + ')(?: |$)', 'g'); };

  /* إضاءات: إحصاء لفظي دقيق، ورود/انفراد، فرق دقيق، لطيفة بلاغية */
  var OCCUR = WG('مره|مرات|مرتين|مرتان|موضع|مواضع|موضعا|موضعين|تكرر|تكررت|تكرارا|تكرار|وردت|ورد|يرد|ترد|ذكرت|ذكر|يذكر|تذكر|بالمفرد|بالجمع|بالتثنيه|مشتقاتها|مشتقاتهما|احصاء|احصائيه|احصائيات|نسبته|عدد مرات|مرات ورود|وروده|ورودها');
  var LEXICAL = W('لفظ|لفظه|الفظ|كلمه|كلمات|حرف|حروف|صيغه|صيغ|مادته|مادتها|جذر|الجذر|فعل|الفعل|اسم|الاسم');
  var LAFTA = W('لفته|لفتات|لطيفه|لطائف|ملحظ|ملاحظه دقيقه|دقيقه|دقائق|التفاته|وقفه|اضاءه|اضاءات|لمحه|لمسه|بالتحديد|بالضبط|على وجه الدقه|من الدقه|دقه|اعجاز|اعجازي|سر|اسرار|السر');
  var EXCL = W('الوحيد|الوحيده|وحدها|وحده|لم يرد|لم ترد|لم يذكر|لم تذكر|لم تاتي|لم ياتي|لا يوجد|لا توجد|ليس فيها|ليس فيه|دون غيرها|دون غيره|ما ذكر الا|ذكر مره واحده|وردت مره واحده|ورد مره واحده');
  var DIFF = /(?:^| )(?:الفرق بين|يفرق بين|تفرق بين|الفرق في|الفارق بين)(?: |$)/;
  var BALAGHA = /(?:^| )(?:السر في|سر التعبير|سر اختيار|سر تقديم|سر تاخير|لماذا جاء|لماذا قال|لما قال|تقديم .+ علي|تاخير .+ عن|التعبير ب|عبر ب|عبرت ب|جاء بصيغه|جاء التعبير|اختار لفظ|اختيار لفظ|اختيار كلمه|عدل عن|الالتفات|الحذف في|الذكر في|التنكير في|التعريف في)/;

  /* قواعد: ضوابط عامة تنطبق على كل ما يندرج تحتها */
  var RULE_STRONG = W('قاعده|قواعد|ضابط|ضوابط|قانون|القاعده|الضابط');
  var RULE_COND = /(?:^| )(?:كل|كلما|ما كان|من كان|متي ما|كل من|كل ما|ما من)(?: .+)? (?:فهو|فهي|فيجب|فلا|فيه|فله|فعلي|فانه|فان|فيكون|فتكون|يكون|تكون|فهم|لا يخلو|حرام|حلال|جائز|واجب|يجوز|لا يجوز|يجب|يلزم|ممنوع|لازم|وجب|لزم|حرم|جاز|ثبت|سقط|بطل|زاد|نقص|ازداد|قل|كثر)(?: |$)/;
  var CONSEQ = 'فان|فانه|فانها|فلا|فيجب|فيكون|فتكون|فعلي|فله|فهو|فهي|فيحرم|فيجوز|فيصح|فيبطل|فيسقط|فيلزم|فيستحب|فيكره|فالاصل|فالواجب|فاللازم|فالحكم|فالعبره|فيثبت|فيفسد|فيقدم|فتقدم|فيقدم|فنقدم|فيرجح|فيعمل';
  var RULE_IF = new RegExp('(?:^| )(?:اذا|لو|ان|متي|حيثما|عند)(?: .+)? (?:' + CONSEQ + ')(?: |$)');
  var RULE_CONSEQ = /(?:^| )(?:اذا|لو|متي|حيثما|ان|عند|في حال|في حاله)(?: .+)? (?:وجب|يجب|لزم|يلزم|حرم|يحرم|جاز|يجوز|ثبت|يثبت|سقط|يسقط|بطل|يبطل|فسد|يفسد|صح|يصح|استحب|يستحب|كره|يكره|قدم|يقدم|رجح|يرجح|عمل|يعمل|تقدم|تعين|يتعين|حمل|يحمل)(?: |$)/;
  var RULE_MODAL = W('يجب|يشترط|يلزم|لا يجوز|لا يصح|لا يقبل|لا يستقيم|لا بد|لابد|يحرم|يستحب|يكره|يمتنع|لا يحل|لا ينبغي|ينبغي');
  var RULE_PROV = /^(?:من|كل من|ما|اذا|لو) .+ (?:عوقب(?: \S+)?|حرم|حرمه|فله|فعليه|لم يفلح|ندم|خسر|فاته|ضاع|اتسع|انفرج|فرج|استقام|ساد|بطل|وجب)$/;
  var RULE_SHORT = /^(?:اذا|لو|متي) (?:\S+ ){2,4}\S+$/;
  var RULE_NOT_ONLY = /(?:^| )لا .+ الا(?: |$)/;
  var MAXIMS = new RegExp('(?:^| )(?:الضرر يزال|المشقه تجلب التيسير|الضرورات تبيح|العاده محكمه|اليقين لا يزول|الامور بمقاصدها|لا ضرر ولا ضرار|العبره بعموم اللفظ|العبره بالمعاني|الاصل بقاء|درء المفاسد|ما لا يتم الواجب|الساقط لا يعود|الخراج بالضمان|الغنم بالغرم|لا ينكر تغير|من استعجل شيئا قبل اوانه|اذا اجتمع الحلال والحرام|الحدود تدرا بالشبهات|المطلق يحمل علي المقيد|العام يحمل علي الخاص|الخاص مقدم علي العام|الامر يقتضي الوجوب|النهي يقتضي التحريم|الثابت بالدليل|النص مقدم علي)');

  /* أصول: أسس وأركان ومصادر ومبادئ كبرى */
  var USUL_STRONG = W('الاصل|اصل|الاصول|اصول|اصلي|مبدا|المبدا|مبادي|المبادي|اساس|الاساس|اسس|ركن|اركان|الاركان|الركن|دعائم|ثوابت|الثوابت|مرتكزات|المصدر الاول|المصادر|مصادر|اصل الدين|اصول الدين|اصول الايمان');
  var USUL_PHR = /(?:^| )(?:اركان الاسلام|اركان الايمان|اول واجب|اعظم اصل|مصادر التشريع|مصادر التلقي|الاصول الثلاثه|ثلاثه اصول|اصل الاصول|لا يقوم .+ الا|قامت .+ علي|يقوم .+ علي|مبني علي|مبنيه علي|مبنيا علي|يرجع الي|ترجع الي)(?: |$)/;

  /* فوائد: معلومات عامة وفوائد وتنبيهات */
  var FAIDA_STRONG = W('فائده|فوائد|الفائده|الفوائد|تنبيه|يستفاد|مما يستفاد|عبره|حكمه|معلومه|نصيحه|فضل|يستحب|درس|دروس|هل تعلم|من الجميل|ومن الجميل|يحسن|مهم|مهمه|فائده عزيزه|ملخص|خلاصه');
  var FAIDA_FACT = W('عدد|عددها|عددهم|مجموع|يبلغ|بلغ|سميت|نزلت|نزل|مكيه|مدنيه|مكي|مدني|اطول|اقصر|اكبر|اصغر|اشهر|اول|اخر|ترتيبها|ترتيبه|عاصمه|ولد|توفي|وفاته|ولادته|تقع|يقع');

  var TOPICS = [
    { id: 'quran', name: 'القرآن', re: /(?:^| )(?:القران|قران|قرانيه|قرانيا|سوره|سور|السور|السوره|اي|ايه|ايات|الايات|الايه|مصحف|المصحف|تلاوه|ترتيل|جزء|الجزء|احزاب|حزب|مكي|مدني|مكيه|مدنيه|بسمله|فاتحه|الفاتحه|يس|البقره|ال عمران|النساء|المائده|الانعام|الاعراف|الكهف|مريم|طه|الرحمن|الملك|تفسير|المفسرين|الناسخ|المنسوخ|قراءه|قراءات|التجويد|تجويد)(?: |$)/g },
    { id: 'hadith', name: 'الحديث', re: /(?:^| )(?:حديث|الحديث|احاديث|رواه|اخرجه|الصحيحين|البخاري|مسلم|صحيح|ضعيف|حسن|السنه|اسناد|سند|راو|رواه|الرواه|المتن|الجرح|التعديل|مرسل|موقوف|متواتر)(?: |$)/g },
    { id: 'fiqh', name: 'الفقه', re: /(?:^| )(?:فقه|الفقه|فقهي|الفقهاء|حكم|الحكم|حلال|حرام|واجب|مستحب|مكروه|مباح|صلاه|زكاه|صيام|حج|طهاره|وضوء|نكاح|طلاق|بيع|ربا|معاملات|عبادات|مذهب|المذاهب|الشافعي|المالكي|الحنفي|الحنبلي|اجماع|قياس|استصحاب)(?: |$)/g },
    { id: 'lugha', name: 'اللغة', re: /(?:^| )(?:نحو|النحو|صرف|الصرف|بلاغه|البلاغه|معني|معاني|اعراب|مبتدا|خبر|فاعل|مفعول|فعل|حرف|اشتقاق|جذر|مصدر|استعاره|تشبيه|كنايه|مجاز|عروض|قافيه|شعر|لغه|اللغه|معجم)(?: |$)/g },
    { id: 'aqeeda', name: 'العقيدة', re: /(?:^| )(?:عقيده|العقيده|توحيد|التوحيد|ايمان|الايمان|اسماء الله|الصفات|القدر|القضاء|الملائكه|اليوم الاخر|البرزخ|الرسل|النبوات|الشرك|الكفر|النفاق|الولاء|البراء)(?: |$)/g },
    { id: 'tarikh', name: 'التاريخ', re: /(?:^| )(?:تاريخ|التاريخ|غزوه|غزوات|سريه|هجره|الهجره|خلافه|الخلفاء|الصحابه|التابعين|معركه|فتح|الفتوحات|عام|سنه|هجري|ميلادي|دوله|الدوله|الامويه|العباسيه|الايوبيه)(?: |$)/g }
  ];

  function count(re, s) { var m = s.match(re); return m ? m.length : 0; }

  /* موضوع النص: درجات كل موضوع */
  function topicScores(n) {
    var out = {};
    for (var i = 0; i < TOPICS.length; i++) { var c = count(new RegExp(TOPICS[i].re.source, 'g'), n); if (c) out[TOPICS[i].id] = c; }
    return out;
  }
  /* الموضوع الغالب من مجموع الدرجات المتراكمة (لا يُقرَّر إلا إن تفوّق بوضوح) */
  function topicOf(scores) {
    var best = null, bs = 0, second = 0;
    Object.keys(scores || {}).forEach(function (k) { var v = scores[k]; if (v > bs) { second = bs; bs = v; best = k; } else if (v > second) second = v; });
    return best && bs >= 1 && bs >= second * 1.5 ? best : null;
  }

  /* درجات الفئات الأربع الأصلية. لكل فئة حدّ أدنى معروف، والفوائد هي الأصل عند عدم وجود إشارة أقوى */
  function builtinScores(n, topic) {
    var sc = { fawaid: 1, qawaid: 0, usul: 0, idaat: 0 };
    var num = hasNumber(n), occ = count(OCCUR, n), lex = LEXICAL.test(n), laf = LAFTA.test(n);
    var startsUsl = /^(?:الاصل|اصل|اصول|الاصول|اركان|ركن|مبدا|المبدا)(?: |$)/.test(n);
    // إضاءات
    if (laf) sc.idaat += 3;
    if (occ && num) sc.idaat += 3.5 + (lex ? 1 : 0);
    else if (occ >= 2) sc.idaat += 3;
    else if (occ && lex) sc.idaat += 2.2;
    if (EXCL.test(n)) sc.idaat += 3.5;
    if (DIFF.test(n)) sc.idaat += 3.5;
    if (BALAGHA.test(n)) sc.idaat += 3.5;
    if (topic === 'quran' && num && W('بالمفرد|بالجمع|مشتقاتها|ورد|وردت|ذكر|ذكرت').test(n)) sc.idaat += 1;
    // قواعد
    if (RULE_STRONG.test(n)) sc.qawaid += 4;
    if (RULE_COND.test(n)) sc.qawaid += 3;
    else if (RULE_IF.test(n) || RULE_CONSEQ.test(n)) sc.qawaid += 2.8;
    if (MAXIMS.test(n)) sc.qawaid += 4;
    if (RULE_PROV.test(n)) sc.qawaid += 3;
    else if (RULE_SHORT.test(n) && !num && !occ) sc.qawaid += 2.5;
    if (RULE_NOT_ONLY.test(n)) sc.qawaid += 1.5;
    if (RULE_MODAL.test(n)) sc.qawaid += 1.6;
    // أصول
    if (USUL_STRONG.test(n)) sc.usul += 3.5;
    if (USUL_PHR.test(n)) sc.usul += 3;
    if (startsUsl) { sc.usul += 2.5; sc.qawaid -= 1.5; }
    // فوائد
    if (FAIDA_STRONG.test(n)) sc.fawaid += 3;
    if (FAIDA_FACT.test(n)) sc.fawaid += 1.2;
    if (num && /(?:^| )(?:عدد|مجموع|يبلغ|عددها|عددهم|بلغ)(?: |$)/.test(n) && !occ) sc.fawaid += 2;
    // قاعدة صريحة مع إحصاء: القاعدة أقوى
    if (RULE_STRONG.test(n) && occ) sc.idaat -= 1.5;
    // «أصل» مع «قاعدة» في اسم الباب لا تُنقص الأصول
    if (USUL_STRONG.test(n) && RULE_STRONG.test(n)) sc.usul += 0.5;
    return sc;
  }

  /* قالب النص: الأرقام ← # وبلا كلمات الوقف، ليُقارن بما كتبه المستخدم من قبل */
  function template(n) {
    var set = {}, ts = tokens(n.replace(/[0-9]+/g, '#'));
    ts.forEach(function (w) { var s = w === '#' ? w : stem(w); if (s.length >= 2 && !STOP[s]) set[s] = 1; });
    return Object.keys(set);
  }
  function dice(a, b) { if (!a.length || !b.length) return 0; var m = {}, i, k = 0; for (i = 0; i < a.length; i++) m[a[i]] = 1; for (i = 0; i < b.length; i++) if (m[b[i]]) k++; return 2 * k / (a.length + b.length); }

  /* الكلمات الدالة المحفوظة لكل فئة: من اسمها ومما ينقله المستخدم إليها (تعلّم بسيط) */
  function keys(n) { var set = {}; tokens(n).forEach(function (w) { var s = stem(w); if (s.length >= 3 && !STOP[s]) set[s] = 1; }); return Object.keys(set); }
  var STOP = {}; 'هذا هذه ذلك التي الذي الذين على علي عن من الي الا انه انها كان كانت يكون في وفي ثم قد لقد او ام بين بعد قبل عند كل بعض ما لا لم لن هو هي هم'.split(' ').forEach(function (w) { STOP[w] = 1; });

  /* classify(text, cats, state) ← { cat, topic, scores, ... }
     cats: [{id, name, builtin, kw:{stem:weight}}]   state: { topics:{id:score}, notes:[{cat,text}] } */
  function classify(text, cats, state) {
    var n = norm(text); var st = state || {};
    var tScores = topicScores(n);
    var all = {}; Object.keys(st.topics || {}).forEach(function (k) { all[k] = st.topics[k]; });
    Object.keys(tScores).forEach(function (k) { all[k] = (all[k] || 0) + tScores[k]; });
    var topic = topicOf(all); var noteTopic = topicOf(tScores) || topic;
    var sc = builtinScores(n, topic);
    var ids = ['idaat', 'qawaid', 'usul', 'fawaid'];     // عند التعادل: الأخصّ أولاً
    var ks = keys(n);
    // ما تعلّمه التطبيق من اختيارات المستخدم، وأسماء قوائمه
    var votes = {}; var named = {};
    (cats || []).forEach(function (c) {
      var kw = c.kw || {}; var learned = 0, nm = 0;
      ks.forEach(function (w) { if (kw[w]) learned += kw[w]; });
      keys(norm(c.name)).forEach(function (w) { if (ks.indexOf(w) >= 0) nm += 3; });
      if (c.builtin) { if (learned >= 2 && sc[c.id] !== undefined) sc[c.id] += Math.min(learned, 4) * 0.5; return; }
      votes[c.id] = (nm >= 3 || learned >= 2) ? nm + learned : 0; named[c.id] = nm;
    });
    // أقرب ما كتبه المستخدم من قبل (نفس القالب ← نفس القائمة)
    var tpl = template(n);
    if (tpl.length >= 3 && st.notes && st.notes.length) {
      var best1 = null, bs1 = 0;
      for (var i = 0; i < st.notes.length; i++) { var nt = st.notes[i], tp = nt.tpl; if (!tp) { tp = template(norm(nt.text)); try { Object.defineProperty(nt, 'tpl', { value: tp, enumerable: false, writable: true, configurable: true }); } catch (e) { /* مجمّد */ } } var d = dice(tpl, tp); if (d > bs1) { bs1 = d; best1 = st.notes[i]; } }
      if (best1 && bs1 >= 0.5) { var w = bs1 >= 0.7 ? 4 : bs1 >= 0.6 ? 3 : 2; if (sc[best1.cat] !== undefined) sc[best1.cat] += w; else if (votes[best1.cat] !== undefined) votes[best1.cat] += w + 1; }
    }
    var best = 'fawaid', bv = -1;
    ids.forEach(function (id) { if (sc[id] > bv) { bv = sc[id]; best = id; } });
    var custom = null, cv = 0;
    Object.keys(votes).forEach(function (id) { if (votes[id] > cv) { cv = votes[id]; custom = id; } });
    if (custom && cv + 1 >= bv) best = custom;
    var second = -1; ids.forEach(function (id) { if (id !== best && sc[id] > second) second = sc[id]; });
    return { cat: best, topic: noteTopic, scores: sc, allTopics: all, currentTopic: topic, margin: (sc[best] !== undefined ? sc[best] : cv) - second };
  }

  /* تعلّم: عند اختيار المستخدم فئة (أو نقله مادة إليها) تُحفظ كلمات المعلومة الدالة، وتُنقص من الفئة التي خرجت منها */
  function learn(cat, text, from) {
    cat.kw = cat.kw || {};
    keys(norm(text)).forEach(function (w) { cat.kw[w] = Math.min((cat.kw[w] || 0) + 1, 3); });
    if (from && from.kw) keys(norm(text)).forEach(function (w) { if (from.kw[w]) { from.kw[w] -= 1; if (from.kw[w] <= 0) delete from.kw[w]; } });
  }

  var api = { norm: norm, classify: classify, learn: learn, topicScores: topicScores, topicOf: topicOf, DEFAULTS: DEFAULTS, template: template, TOPICS: TOPICS.map(function (t) { return { id: t.id, name: t.name }; }) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Classify = api;
})(typeof window !== 'undefined' ? window : globalThis);
