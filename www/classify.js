/* مصنِّف المدونة: يوزّع المعلومة على فئتها ويتعرّف على موضوع المستخدم. يعمل على الجهاز بلا إنترنت.
   يُحمَّل في الصفحة (window.Classify) وفي Node (module.exports) للاختبار. */
(function (root) {
  'use strict';
  var MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  /* ينظّف ما يُلصق من التطبيقات الأخرى: علامات الاتجاه الخفية (RLM/LRM/ALM/RLE/PDF…) والمسافات الغريبة (NBSP) وفواصل الأسطر غير المعتادة (CRLF وU+2028)،
     فهذه تكسر التعرّف على العناوين والأنواع (تظهر الأسطر سليمة بالعين وهي ليست كذلك). */
  var INVIS = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\u061C\uFEFF\u00AD]/g;
  function clean(t) {
    return String(t == null ? '' : t).replace(/\r\n?|[\u2028\u2029\u0085\u000B\u000C]/g, '\n').replace(INVIS, '').replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ');
  }
  function norm(s) {
    return String(s || '').replace(INVIS, '').replace(MARKS, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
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
    var fit = !!(custom && best === custom) || (sc[best] !== undefined && sc[best] > (best === 'fawaid' ? 1 : 0));   // هل وُجدت إشارة حقيقية تناسب إحدى القوائم؟
    return { cat: best, fit: fit, topic: noteTopic, scores: sc, allTopics: all, currentTopic: topic, margin: (sc[best] !== undefined ? sc[best] : cv) - second };
  }

  /* تعلّم: عند اختيار المستخدم فئة (أو نقله مادة إليها) تُحفظ كلمات المعلومة الدالة، وتُنقص من الفئة التي خرجت منها */
  function learn(cat, text, from) {
    cat.kw = cat.kw || {};
    keys(norm(text)).forEach(function (w) { cat.kw[w] = Math.min((cat.kw[w] || 0) + 1, 3); });
    if (from && from.kw) keys(norm(text)).forEach(function (w) { if (from.kw[w]) { from.kw[w] -= 1; if (from.kw[w] <= 0) delete from.kw[w]; } });
  }


  /* ====== تقسيم النص الطويل إلى معلومات (والعناوين) ======
     parse(text, cats) ← [{ text, hint, head }]
     • العنوان سطر ينتهي بنقطتين (5 كلمات فأقل) أو مزخرف (**..** ### === [..]) أو «أولا: ...»، أو كلمة هي اسم قائمة.
     • عنوان يسمّي قائمة فقط («قواعد:» «الفوائد») = توجيه: لا يُحفظ، وما بعده يذهب إلى تلك القائمة (hint) حتى العنوان التالي.
     • عنوان يسمّي موضوعًا («أنواع الرؤى:») = عنوان لمربّع: يُجمع تحته ما يليه من أسطر (حتى سطر فارغ بعد المحتوى أو عنوان آخر)
       في معلومة واحدة {head, text}، وتبقى بنودها (1- 2- …) كما كُتبت.
     • بقية الأسطر: كل سطر معلومة (تُزال علامات القوائم)، والسطر الطويل (> 140 حرفًا) يُقسَّم إلى جمله، والقطع الأقل من 3 كلمات تُضمّ لجارتها.
     • تمهيد طويل ينتهي بنقطتين يُضمّ إلى ما بعده. «القاعدة: كذا» ليست عنوانًا لأن بعد النقطتين معلومة.
     • نص من سطر واحد بلا عناوين يُعاد كما هو. */
  var BULLET = /^\s*(?:[-\u2013\u2014\u2022\u25AA\u25CF*\u25E6]+|\(?[0-9\u0660-\u0669]{1,3}\s*[.)\-\u2013\u2014]|\([\u0621-\u064A]\)|[\u0621-\u064A][.)\-])\s*/;
  var DECO = /^\s*(?:[=*_~\-\u2013\u2014]{2,}|\[|\u3010|\u300A)\s*(.+?)\s*(?:[=*_~\-\u2013\u2014]{2,}|\]|\u3011|\u300B)\s*$/;
  var RULE_LINE = /^[\s=*_~\-\u2013\u2014#.\u2500-\u257F]{3,}$/;
  var ORD = norm('أولا ثانيا ثالثا رابعا خامسا سادسا سابعا ثامنا تاسعا عاشرا').split(' ');
  var ALIAS = { fawaid: 'فوائد فائدة', qawaid: 'قواعد قاعدة ضوابط ضابط', usul: 'أصول أصل أركان', idaat: 'إضاءات إضاءة لفتات لفتة لطائف' };
  Object.keys(ALIAS).forEach(function (k) { ALIAS[k] = norm(ALIAS[k]).split(' '); });
  function bare(w) { return w.replace(/^ال(?=.{2,})/, ''); }
  function wordCount(s) { return s.split(/\s+/).filter(Boolean).length; }
  /* القوائم التي يسمّيها النص (بعد التطبيع): أسماؤها الحالية، ومرادفات الأربع الأصلية */
  function listNames(c) {
    var names = tokens(norm(c.name)).map(bare).filter(function (w) { return w.length >= 3 && !STOP[w]; });
    if (c.builtin && ALIAS[c.id]) names = names.concat(ALIAS[c.id].map(bare));
    return names;
  }
  function listHits(n, cats) {
    var toks = tokens(n).map(bare), hit = [];
    (cats || []).forEach(function (c) { if (listNames(c).some(function (x) { return toks.indexOf(x) >= 0; })) hit.push(c.id); });
    return hit;
  }
  /* عنوان «توجيه»: كلمة أو كلمتان كلهما اسم قائمة أو حشو («قواعد» «من الفوائد»)؛ أما «قواعد أساسية» فعنوان مربّع */
  var FILLER = norm('من في و هذه هذا بعض').split(' ');
  function isRouteHead(h, cats) {
    var toks = tokens(norm(h)).map(bare);
    if (!toks.length || toks.length > 2 || listHits(norm(h), cats).length !== 1) return false;
    var all = []; (cats || []).forEach(function (c) { all = all.concat(listNames(c)); });
    return toks.every(function (w) { return FILLER.indexOf(w) >= 0 || all.indexOf(w) >= 0; });
  }

  function labelKind(h) {
    var toks = tokens(norm(h)); if (!toks.length || toks.length > 3) return null;
    var kd = detectKind(h, true), ok;
    var all = {}; KINDS.forEach(function (k) { k.alias.forEach(function (a) { all[a] = 1; }); });
    var bs = toks.map(function (t) { var b = bare(t.replace(/^\u0648(?=\u0627\u0644)/, '')); return !all[b] && /^\u0648./.test(b) && all[b.slice(1)] ? b.slice(1) : b; });   // «ومناهج» ← «مناهج»
    if (kd) { var k = KINDS.filter(function (x) { return x.id === kd.id; })[0]; ok = bs.every(function (t) { return k.alias.indexOf(t) >= 0 || FILLER.indexOf(t) >= 0 || /^(?:و|من)$/.test(t); }); }
    if (!ok) {                                   // «الأمثال والحكم»: كل كلماته أسماء أنواع أو حشو ← النوع الأول
      if (!bs.every(function (t) { return all[t] || FILLER.indexOf(t) >= 0 || /^(?:و|من)$/.test(t); }) || !bs.some(function (t) { return all[t]; })) return null;
      var first = bs.filter(function (t) { return all[t]; })[0];
      kd = detectKind(first, true); ok = !!kd;
    }
    return ok ? kd : null;
  }

  /* عنوان مربّع من مضاف ومضاف إليه («علامات الرؤيا الصادقة»، «آداب المجالس»): المضاف الأول هو نوع الكلام فتُسمّى به قائمته (علامات، آداب)
     بشرط أن يكون اسمًا نكرة (لا فعلًا ولا أداة ولا معرَّفًا بأل). تُستعمل القائمة الموجودة بالاسم نفسه إن وُجدت. */
  var HEAD_STOP = norm('هل ما ماذا كيف لماذا متى اين من في علي الي عن مع بين هذا هذه ذلك تلك كل بعض غير بدون حول عند ثم او ان انه لا لم لن قد').split(' ');
  function headList(head, cats) {
    var raw = String(head || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').trim(), w = raw.split(/\s+/).filter(Boolean);
    if (w.length < 2 || w.length > 6) return null;
    var f = w[0], nf = norm(f);
    if (/^(?:\u0648|\u0641|\u0628|\u0643|\u0644)?\u0627\u0644/.test(f) || nf.length < 3 || HEAD_STOP.indexOf(nf) >= 0 || GENERIC_WORDS[nf]) return null;
    if (/^[\u0648\u0641]?[\u064A\u062A\u0646][\u0621-\u064A]{3,}$/.test(nf) || /\u0648\u0627$/.test(nf) || /^[\u0623\u0627]?(?:ست|قد)/.test(nf)) return null;   // فعل مضارع أو ماضٍ بصيغة الجمع
    var id = catByTopicName(f, cats); return id ? { id: id } : { name: f };
  }

  /* ====== تكميل المعنى داخل المربّع: كلمات بسيطة فقط ليُفهم البند عند الرجوع إليه، وبلا زيادة من عندنا ======
     ١) بند فرعي تحت سطر ينتهي بنقطتين («3. يأخذ التفسير من:» ثم «1- القرآن الكريم») ← «1- يأخذ التفسير من القرآن الكريم».
     ٢) عنوان ينتهي بحرف جر («يأخذ التفسير من:») ← يُلحق بكل بند ناقص.
     ٣) عنوان طرق/أساليب/وسائل/مناهج («طرق استقراء المنامات») ← «1- قاعدة الاشتقاق» تصير «1- يؤخذ بقاعدة الاشتقاق».
     لا يُمسّ إلا البند «الناقص» (5 كلمات فأقل، بلا فعل ولا أداة نفي)، وتبقى الجمل الكاملة كما كُتبت. */
  var PREP = norm('من في على إلى عن بين مع').split(' ');
  var METHOD = norm('طرق طريقة أساليب أسلوب وسائل وسيلة مناهج منهج أدوات أداة').split(' ').map(bare);
  var FULLW = norm('لا لم لن قد هو هي هذا هذه كان يكون ان ما اذا').split(' ');
  function item(line) {
    var m = /^(\s*(?:\(?([0-9\u0660-\u0669]{1,3})\s*([.)\-\u2013\u2014])|([\u2022\u25AA\u25CF\u25E6*])|(-)(?=\s))\s*)(.*)$/.exec(line);
    if (!m) return { pre: '', kind: '', text: line.trim() };
    return { pre: m[1], kind: m[3] || m[4] || m[5], text: m[6].trim() };
  }
  function isFragment(t) {
    var ws = tokens(norm(t));
    if (!ws.length || ws.length > 5 || /[.!?\u061F]\s*$/.test(t)) return false;
    for (var i = 0; i < ws.length; i++) { var w = ws[i].replace(/^[وف](?=.{3,})/, ''); if (/^[يتن][\u0621-\u064A]{3,}$/.test(w) || FULLW.indexOf(ws[i]) >= 0) return false; }
    return true;
  }
  function withBa(t) { var w = t.split(/\s+/)[0], rest = t.slice(w.length); return (/^ال/.test(w) ? 'بال' + w.slice(2) : 'ب' + w) + rest; }
  function complete(head, body) {
    var hn = tokens(norm(head)), hl = hn.length && PREP.indexOf(hn[hn.length - 1]) >= 0 ? head : null;
    var first = hn[0] === 'من' ? hn[1] : hn[0], method = !!first && METHOD.indexOf(bare(first)) >= 0;
    var out = body.slice(), changed = false, cur = null;
    for (var i = 0; i < out.length; i++) {
      var it = item(out[i]);
      if (/[:\uFF1A]\s*$/.test(it.text)) { cur = { lead: it.text.replace(/[:\uFF1A]\s*$/, '').trim(), kind: it.kind }; continue; }
      if (cur) {
        if (it.kind && it.kind !== cur.kind) { if (isFragment(it.text)) { out[i] = it.pre + cur.lead + ' ' + it.text; changed = true; } continue; }
        cur = null;
      }
      if (!isFragment(it.text)) continue;
      if (hl) { out[i] = it.pre + hl + ' ' + it.text; changed = true; }
      else if (method) { out[i] = it.pre + 'يؤخذ ' + withBa(it.text); changed = true; }
    }
    return { lines: out, changed: changed };
  }
  /* هل السطر عنوان؟ يعيد نصّه بلا زخرفة ولا نقطتين، أو null */
  function asHeading(line, cats) {
    var lead = /^[:\uFF1A]\s*(\S[^:\uFF1A]{0,60})$/.exec(line); if (lead && wordCount(lead[1]) <= 5) return lead[1].trim();   // «:الأمثال» (النقطتان قبل الكلمة سهوًا)
    if (/^#{1,6}\s+\S/.test(line)) return line.replace(/^#{1,6}\s+/, '').trim();
    var m = DECO.exec(line); if (m && wordCount(m[1]) <= 6) return m[1];
    var plain = line.replace(BULLET, '').trim();
    var first = plain.split(/\s+/)[0];
    if (ORD.indexOf(norm(first)) >= 0) {                              // «أولا: الفوائد»
      var rest = plain.slice(first.length).replace(/^[\s:\-\u2013.)\u061B]+/, '').trim();
      if (rest && wordCount(rest) <= 2 && listHits(norm(rest), cats).length) return rest;
      return null;
    }
    var n = norm(plain), colon = /[:\uFF1A]\s*$/.test(plain);
    if (colon && wordCount(n) <= 5 && plain === line.trim()) return plain.replace(/[:\uFF1A]\s*$/, '').trim();   // العنوان لا يبدأ بعلامة قائمة
    if (!colon && tokens(n).length === 1 && listHits(n, cats).length) return plain;
    return null;
  }

  /* ====== أنواع النصوص التي لها قوائم تُنشأ عند الحاجة ======
     إذا بدأ النص (أو عنوان المربّع) بعلامة صريحة لنوع غير الأربعة الأصلية («مثال:» «تعريف:» «شروط…» «أنواع…» «دليل…» «سؤال…»)
     فهو من ذلك النوع: يُوضع في قائمة بهذا الاسم إن وُجدت عند المستخدم، وإلا أُنشئت له قائمة. لا تُنشأ قائمة بلا نص يستحقها. */
  /* أنواع النصوص. لكل نوع: re (علامة صريحة في أول النص) أو lab (اسم النوع إذا جاء بعده نقطتان أو شرطة أو سطر جديد، أو جاء وحده عنوانًا)،
     وsub: وصف بليغ يظهر تحت عنوان الباب في الكتاب. لإضافة نوع زِد عنصرًا هنا فقط. */
  function lite(t) { return String(t || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A'); }
  var KINDS = [
    { id: 'amthila', name: 'أمثلة', alias: 'امثله مثال', sub: 'شواهدُ تُجلّي القاعدة وتقرّب المعنى، فالمثال يُبيّن ما يعجز عنه المقال', re: /^(?:و?من )?(?:ال)?(?:امثله|مثال)(?: |$)|^(?:و?علي سبيل المثال|كمثال|مثلا)(?: |$)/ },
    { id: 'hikam', name: 'حكم', alias: 'حكم حكمه حكيمه', sub: 'كلماتٌ جامعة قلّت ألفاظها وجلّت معانيها، وخلاصاتُ تجاربَ صِيغت في أوجز عبارة', lab: '(?:و?من\\s+)?(?:ال)?(?:حكمه|حكم)(?:\\s+(?:ومقوله|و(?:ال)?امثال|و(?:ال)?اقوال|و(?:ال)?مواعظ))?' },
    { id: 'amthal', name: 'أمثال', alias: 'امثال مثل', sub: 'سوائرُ الكلم ومضارب الأمثال، يُقاس بها الشبيه على شبيهه، وتُضرب في المقامات المتشابهة', re: /^قيل في (?:ال)?مثل(?: |$)/, lab: '(?:و?من\\s+)?(?:ال)?(?:مثل|امثال)(?:\\s+(?:عربي|شعبي|سائر|مشهور))?' },
    { id: 'aqwal', name: 'أقوال', alias: 'اقوال مقوله اقتباس اقتباسات', sub: 'أقوالٌ مأثورة وآراءٌ منقولة، تُنسب إلى قائليها ويُستضاء بها', re: /^(?:ال)?(?:اقوال|مقوله)(?: |$)/, lab: '(?:ال)?(?:اقتباس|اقتباسات|مقتبسات|قول مشهور|قول ماثور)' },
    { id: 'tarif', name: 'تعريفات', alias: 'تعريفات تعريف', sub: 'تحديدٌ للمعاني وضبطٌ للمصطلحات، فالحكم على الشيء فرعٌ عن تصوّره', re: /^(?:ال)?تعريف(?:ات)?(?: |$)|^(?:المراد|يقصد|المقصود|نعني) ب/ },
    { id: 'shurut', name: 'شروط', alias: 'شروط شرط', sub: 'ما يتوقّف عليه الشيء ولا يتمّ دونه، وما إن فُقد انتفى المشروط', re: /^(?:و?من )?(?:ال)?شرو?ط(?: |$)/ },
    { id: 'anwa', name: 'أنواع وأقسام', alias: 'انواع اقسام نوع', sub: 'تفصيلٌ للأصناف وتمييزٌ بين الأقسام، يجمع الشتات ويُفرّق المتشابه', re: /^(?:و?من )?(?:ال)?(?:انواع|اقسام)(?: |$)/ },
    { id: 'adilla', name: 'أدلة', alias: 'ادله دليل', sub: 'براهينُ تُسند إليها الأقوال، وحججٌ تُقام عليها الأحكام', re: /^(?:و?من )?(?:ال)?(?:ادله|دليل)(?: |$)/ },
    { id: 'duaa', name: 'أذكار وأدعية', alias: 'اذكار دعاء ادعيه', sub: 'أدعيةٌ مأثورة وأذكارٌ نافعة، تطمئنّ بها القلوب وتُستنزل بها البركات', re: /^(?:اللهم|ربنا|يا رب|ربي|رب اغفر|رب اجعل|رب هب)(?: |$)/ },
    { id: 'adhkar', name: 'أذكار وأدعية', alias: 'اذكار دعاء ادعيه', sub: 'أدعيةٌ مأثورة وأذكارٌ نافعة، تطمئنّ بها القلوب وتُستنزل بها البركات', re: /^(?:ال)?(?:اذكار|دعاء|ادعيه)(?: |$)/ },
    { id: 'hawamish', name: 'هوامش وتعليقات', alias: 'هوامش هامش حاشيه حواشي تعليق تعليقات', sub: 'حواشٍ وتعليقاتٌ تُستدرك بها الدقائق، وتُقيَّد بها الفوائد على الهوامش', re: /^(?:ال)?(?:هامش|هوامش|حاشيه|حواشي|تعليق|تعليقات)(?: |$)/ },
    { id: 'tanbihat', name: 'تنبيهات', alias: 'تنبيهات تنبيه', sub: 'تنبيهاتٌ تدفع الغلط وتحذّر من الزلل وتُبصّر بمواضع الوهم', re: /^(?:ال)?تنبيه(?:ات)?(?: |$)/ },
    { id: 'masail', name: 'مسائل', alias: 'مسائل مساله', sub: 'مسائلُ مفردة يُبسط فيها القول ويُحرَّر فيها الجواب', re: /^(?:ال)?(?:مساله|مسائل)(?: |$)/ },
    { id: 'ahkam', name: 'أحكام', alias: 'احكام', sub: 'أحكامٌ مبيّنة وضوابطُ محرَّرة، يُرجع إليها عند الحاجة', re: /^(?:ال)?(?:احكام|حكم)(?: |$)/ },
    { id: 'nasaih', name: 'نصائح ووصايا', alias: 'نصائح نصيحه نصايح وصايا وصيه', sub: 'وصايا ناصحة تُهدى إلى القارئ إهداء المحبّ المشفق', re: /^(?:ال)?(?:نصيحه|نصائح|نصايح|وصيه|وصايا)(?: |$)/ },
    { id: 'qasas', name: 'قصص', alias: 'قصص قصه', sub: 'قصصٌ وأخبارٌ فيها للمعتبر عبرة، وللمتأمّل بصيرة', re: /^(?:ال)?(?:قصه|قصص)(?: |$)/ },
    { id: 'asila', name: 'أسئلة وأجوبة', alias: 'اسيله سوال', sub: 'أسئلةٌ وأجوبتها، فالسؤال مفتاح العلم وبابه', re: /^(?:ال)?(?:اسيله|سوال)(?: |$)/ },
    { id: 'turuq', name: 'طرق ومناهج', alias: 'طرق طريقه مناهج منهج اساليب اسلوب وسايل وسيله', sub: 'طرقٌ تُسلك ومناهجُ تُتّبع، يُهتدى بها إلى المقصود ويُستعان بها على الفهم', re: /^(?:ال)?(?:طرق|طريقه|مناهج|منهج|اساليب|اسلوب|وسايل|وسيله)(?: |$)/ },
    { id: 'furuq', name: 'فروق', alias: 'فروق فرق', sub: 'تمييزٌ بين متشابهات تتقارب ألفاظها وتتباعد معانيها', re: /^(?:ال)?فروق(?: |$)|^(?:ال)?فرق بين(?: |$)/ },
    { id: 'dawabit', name: 'ضوابط', alias: 'ضوابط ضابط', sub: 'ضوابطُ تحصر الفروع وتجمع الأطراف المتناثرة', lab: '(?:ال)?(?:ضابط|ضوابط)' },
    { id: 'mustalahat', name: 'مصطلحات', alias: 'مصطلحات مصطلح', sub: 'ألفاظٌ لها في الاصطلاح معانٍ خاصة يُحتاج إلى بيانها', lab: '(?:ال)?(?:مصطلح|مصطلحات)' },
    { id: 'lataif', name: 'لطائف', alias: 'لطائف لطيفه نكت نكته فرائد فريده', sub: 'لطائفُ ودقائق تُستخرج بحسن النظر وصفاء الفهم', lab: '(?:ال)?(?:لطيفه|لطائف|لطايف|نكته|نكت|فريده|فرائد)' },
    { id: 'istinbat', name: 'استنباطات', alias: 'استنباطات استنباط', sub: 'معانٍ مستخرجة من النصوص بدقيق الفهم وحسن الاستدلال', lab: '(?:ال)?(?:استنباط|استنباطات)' },
    { id: 'khulasat', name: 'خلاصات', alias: 'خلاصات خلاصه ملخص ملخصات', sub: 'زبدُ القول وعصارتُه، تُغني القارئ عن طول التفصيل', lab: '(?:ال)?(?:خلاصه|خلاصات|ملخص|ملخصات|زبده)' },
    { id: 'mulahazat', name: 'ملاحظات', alias: 'ملاحظات ملاحظه ملحوظه ملحوظات', sub: 'ملحوظاتٌ تُقيَّد عند النظر وتُرجع إليها عند الحاجة', lab: '(?:ال)?(?:ملاحظه|ملاحظات|ملحوظه|ملحوظات)' },
    { id: 'akhta', name: 'أخطاء شائعة', alias: 'اخطاء شايعه خطا', sub: 'أغلاطٌ سارت بين الناس فيُنبَّه عليها ويُبيَّن وجه الصواب', re: /^(?:من )?(?:ال)?(?:اخطاء|خطا) شاي?ع/ },
    { id: 'duroos', name: 'دروس', alias: 'دروس درس', sub: 'دروسٌ مستفادة تُحفظ للعمل بها والرجوع إليها', lab: '(?:ال)?(?:درس|دروس)' },
    { id: 'ibar', name: 'عبر ومواعظ', alias: 'عبر عبره مواعظ موعظه عظه', sub: 'عِبَرٌ تُبصّر ومواعظُ تُليّن القلوب وتُوقظ الغافلين', lab: '(?:ال)?(?:عبره|عبر|عظه|مواعظ|موعظه)' },
    { id: 'shawahid', name: 'شواهد', alias: 'شواهد شاهد', sub: 'شواهدُ تُسند الكلام وتُقيم عليه البرهان', lab: '(?:ال)?(?:شاهد|شواهد)' },
    { id: 'tajarib', name: 'تجارب', alias: 'تجارب تجربه', sub: 'تجاربُ مرّت فاستُخلصت منها الحكمة، وما أنفع التجربة معلّمًا', lab: '(?:ال)?(?:تجربه|تجارب)' },
    { id: 'khawatir', name: 'خواطر وتأملات', alias: 'خواطر خاطره تاملات تامل وقفات وقفه', sub: 'خواطرُ عرضت وتأملاتٌ لاحت، قُيّدت قبل أن تفرّ', lab: '(?:ال)?(?:خاطره|خواطر|تاملات|تامل|وقفات|وقفه)' },
    { id: 'nawadir', name: 'طرائف ونوادر', alias: 'طرائف طرفه نوادر نادره', sub: 'طرائفُ ونوادرُ تُروّح عن النفس وتُجدّد النشاط', lab: '(?:ال)?(?:طرفه|طرائف|طرايف|نادره|نوادر)' },
    { id: 'fatawa', name: 'فتاوى', alias: 'فتاوي فتوي', sub: 'فتاوى وأجوبةٌ في النوازل، يُرجع إليها عند الحاجة', lab: '(?:ال)?(?:فتوي|فتاوي)' }
  ];
  KINDS.forEach(function (k) {
    k.alias = k.alias.split(' ');
    if (k.lab) { k.sepRe = new RegExp('^\\s*(?:' + k.lab + ')\\s*(?:[:\\uFF1A\\-\\u2013\\u2014\\u060C]|\\n|$)'); k.headRe = new RegExp('^\\s*(?:' + k.lab + ')\\s*$'); }
  });
  /* isHead: النص عنوان كامل (يكفي أن يكون اسم النوع وحده)؛ وإلا يُشترط بعد الاسم نقطتان أو شرطة أو سطر جديد حتى لا تُخطَف الجمل العادية */
  function detectKind(text, isHead) {
    var n = norm(text); if (!n) return null; var lt = lite(text);
    for (var i = 0; i < KINDS.length; i++) {
      var k = KINDS[i];
      if (k.re && k.re.test(n)) return { id: k.id, name: k.name };
      if (k.lab && (isHead ? k.headRe.test(lt.replace(/[\s:\uFF1A\-\u2013\u2014\u060C]+$/, '')) : k.sepRe.test(lt))) return { id: k.id, name: k.name };
    }
    return null;
  }
  /* القائمة الموجودة عند المستخدم لهذا النوع (باسمها أو أحد مرادفاتها)، أو null */
  function kindCatId(kind, cats) {
    if (!kind) return null; var al = null;
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].id === kind.id) al = KINDS[i].alias;
    for (var c = 0; c < (cats || []).length; c++) {
      var toks = tokens(norm(cats[c].name)).map(bare);
      if (toks.some(function (t) { return al.indexOf(t) >= 0; })) return cats[c].id;
    }
    return null;
  }
  /* النوع الذي تُسمّى به قائمة (لوصفها في الكتاب) */
  function kindByName(name) {
    var toks = tokens(norm(name)).map(bare);
    for (var i = 0; i < KINDS.length; i++) if (toks.some(function (t) { return KINDS[i].alias.indexOf(t) >= 0; })) return KINDS[i];
    return null;
  }

  /* ====== قائمة جديدة تتعلق بالنص حين لا تناسبه أي قائمة ======
     لا حصر في المواضيع ولا في الألفاظ. يُستدلّ على موضوع النص بثلاث طبقات:
       ١) شكل النص نفسه (بيت شعر بصدر وعجز أو قافية، آية بين ﴿﴾، حديث بسنده، دعاء) دون الاعتماد على مفردات؛
       ٢) معجم واسع لعشرات المجالات (الشعر، الطب، الطبخ، الاقتصاد، القانون، الفلك، الفن، الزراعة…) يُوزَن بعدد الألفاظ الدالة المختلفة؛
       ٣) ما لا يُعرف: أبرز كلمة في النص (بميزان التكرار والموضع والطول، مع استبعاد الأفعال والألفاظ العامة) تسمّي القائمة.
     وإن وُجدت عند المستخدم قائمة بالموضوع نفسه استُعملت ولم تُكرَّر. */
  function subj(id, name, words) {
    var ws = words.split(' ').filter(Boolean).map(function (w) { return norm(w); }).filter(Boolean);
    var alt = ws.join('|');
    return { id: id, name: name, words: ws, re: new RegExp('(?:^| )(?:وال|فال|بال|كال|لل|ال|و|ف|ب|ل|ك)?(?:' + alt + ')(?:ه|ها|هم|ات|ون|ين|ان|ي|يه)?(?= |$)') };
  }
  var SUBJECTS = [
    subj('dreams', 'تعبير الرؤى', 'روي رويا منام احلام حلم رائي المعبر'),
    subj('worship', 'الصلاة والطهارة', 'صلاه وضوء طهاره سجود ركوع اذان اقامه قبله تيمم غسل نجاسه جماعه'),
    subj('ibadat', 'العبادات', 'صيام صوم زكاه حج عمره رمضان صدقه كفاره فطره'),
    subj('dhikr', 'الأذكار والأدعية', 'ذكر اذكار دعاء ادعيه استغفار تسبيح تهليل تكبير'),
    subj('tazkiya', 'التزكية والرقائق', 'قلب اخلاص زهد توبه خشوع رقائق تزكيه صبر شكر يقين تقوي ورع رجاء خوف'),
    subj('seerah', 'السيرة النبوية', 'سيره غزوه هجره صحابه صحابي خلفاء مولد بعثه شمائل'),
    subj('language', 'اللغة والأدب', 'نحو صرف بلاغه ادب قافيه عروض اعراب مبتدا خبر فاعل مفعول لغه معجم'),
    subj('poetry', 'الشعر والقصائد', 'شعر قصيده قصائد بيت ابيات شاعر شعراء ديوان غزل رثاء هجاء مدح نظم منظومه قوافي بحر'),
    subj('prose', 'الأدب والنثر', 'روايه رواي مقال مقاله خاطره قصه قصيره اسلوب سجع مقامه كاتب نثر'),
    subj('proverbs', 'الأمثال والحكم', 'مثل امثال حكمه حكم مقوله سائر شعار'),
    subj('health', 'الطب والصحة', 'صحه طب مرض علاج دواء عافيه جسم الم وجع طبيب مستشفي عمليه فحص تحليل ضغط سكري قلب علاجات اعراض'),
    subj('food', 'الطبخ والأطعمة', 'طبخ طعام وصفه مقادير طبق خبز لحم ارز سلطه حلوي شاي قهوه تتبيل مطبخ وجبه عجين شوربه'),
    subj('sport', 'الرياضة واللياقة', 'رياضه تمرين لياقه كره مباراه لاعب جري سباحه عضلات تمارين فريق بطوله'),
    subj('tech', 'التقنية والبرمجة', 'برمجه كود تطبيق حاسوب شبكه برنامج بيانات خوارزميه موقع انترنت جوال هاتف خادم سيرفر ذكاء اصطناعي نظام تشغيل متصفح'),
    subj('business', 'التجارة والإدارة', 'تجاره ادارة مشروع ربح استثمار تسويق عميل اعمال شركه موظف مدير مبيعات'),
    subj('economy', 'الاقتصاد والمال', 'اقتصاد مال سوق سهم اسهم بنك ميزانيه تضخم عمله ريال دولار دين قرض فائده راتب ادخار'),
    subj('law', 'القانون والأنظمة', 'قانون نظام لائحه محكمه قاضي دعوي عقد حقوق قضيه محامي تشريع مرافعه'),
    subj('politics', 'السياسة والحكم', 'سياسه حكومه دوله وزير حرب سلام معاهده ملك دستور انتخابات برلمان رئيس حكم'),
    subj('geo', 'الجغرافيا والسفر', 'جغرافيا دوله مدينه سفر رحله جبل بحر نهر خريطه سياحه فندق مطار قاره عاصمه'),
    subj('science', 'العلوم الطبيعية', 'فيزياء كيمياء احياء خليه ذره طاقه جاذبيه معادله تفاعل مختبر عنصر جزيء'),
    subj('space', 'الفلك والكون', 'فلك نجم كوكب مجره قمر شمس كون مجرات مدار كسوف خسوف'),
    subj('math', 'الرياضيات', 'رياضيات جمع طرح ضرب قسمه هندسه جبر مثلث دائره نسبه احتمال مربع متوسط'),
    subj('philosophy', 'الفلسفة والمنطق', 'فلسفه منطق فيلسوف وجود عقل معرفه مغالطه برهان جدل'),
    subj('psychology', 'علم النفس والسلوك', 'نفسي نفسيه سلوك مشاعر قلق اكتئاب ثقه تفكير عادات تحفيز طموح انفعال شخصيه'),
    subj('selfdev', 'التطوير الذاتي والإنتاجية', 'وقت انتاجيه هدف اهداف تنظيم عاده نجاح قياده مهاره تخطيط تركيز'),
    subj('family', 'التربية والأسرة', 'تربيه طفل اطفال ابناء اسره زواج زوج تعليم مدرسه ام اب والد بنات'),
    subj('social', 'العلاقات والأخلاق', 'صداقه صديق علاقه جار صله رحم اخلاق معامله ادب احترام خلق كرم'),
    subj('arts', 'الفنون والتصميم', 'فن رسم لوحه تصميم خط خطاط الوان موسيقي تصوير فيلم مسرح ريشه فنان'),
    subj('architecture', 'العمارة والبناء', 'عماره بناء مبني اسمنت ديكور مخطط مهندس مدني سقف جدار'),
    subj('cars', 'السيارات والمركبات', 'سياره محرك زيت اطار صيانه سرعه ميكانيكي مركبه دراجه'),
    subj('farming', 'الزراعة والنبات', 'زراعه نبات شجره زهره زهور بذره بذور سماد تربه ري حديقه مزرعه حصاد ثمار'),
    subj('animals', 'الحيوان والطبيعة', 'حيوان حيوانات طير طيور فصيله بيئه طبيعه غابه حشره سمك'),
    subj('languages', 'اللغات والترجمة', 'ترجمه انجليزي انجليزيه فرنسي مفردات لهجه نطق'),
    subj('history', 'التاريخ والحضارات', 'حضاره امبراطوريه عصر قرن معركه فتح دوله اموي عباسي اندلس سلطان'),
    subj('media', 'الإعلام والكتابة', 'اعلام صحافه خبر اذاعه جريده قناه مقابله نشر كتاب مكتبه تاليف')
  ];
  var TOPIC_LIST = { quran: 'القرآن الكريم', hadith: 'الحديث الشريف', fiqh: 'الفقه', lugha: 'اللغة العربية', aqeeda: 'العقيدة', tarikh: 'التاريخ والسِّيَر' };
  function nameTokens(name) { return tokens(norm(name)).map(bare).filter(function (w) { return w.length >= 3 && !STOP[w]; }); }
  function catByTopicName(name, cats) {
    var want = nameTokens(name); if (!want.length) return null;
    for (var i = 0; i < (cats || []).length; i++) { var have = nameTokens(cats[i].name); if (have.some(function (w) { return want.indexOf(w) >= 0; })) return cats[i].id; }
    return null;
  }

  /* شكل النص: بيت شعر (صدر وعجز في سطر، أو أسطر متقاربة بقافية واحدة)، آية بين ﴿﴾، حديث بإسناده */
  function lastLetter(l) { var n = norm(l).replace(/\s+/g, ''); var c = n.charAt(n.length - 1); return c === 'ه' ? 'ه' : c; }
  function wcount(s) { return String(s).split(/\s+/).filter(Boolean).length; }
  function looksPoetry(text) {
    var lines = String(text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!lines.length || lines.length > 40) return false;
    var cut = 0, i, h;
    lines.forEach(function (l) {
      h = l.split(/\s*(?:\.{2,}|\u2026|\*|\u2014|\u2013|\s-\s|\s{3,}|\u061B)\s*/);
      if (h.length === 2 && wcount(h[0]) >= 2 && wcount(h[1]) >= 2 && wcount(h[0]) <= 9 && wcount(h[1]) <= 9 && Math.abs(h[0].length - h[1].length) / Math.max(h[0].length, h[1].length) < 0.35) cut++;
    });
    if (cut >= 1 && cut >= lines.length * 0.6) return true;                                   // بيت واحد أو أكثر بصدر وعجز
    if (lines.length >= 3 && lines.length <= 20) {                                             // أسطر قصيرة متقاربة تنتهي بحرف واحد
      var ends = {}, best = 0, okLen = lines.every(function (l) { var w = wcount(l); return w >= 2 && w <= 10 && !/[.!?؟]$/.test(l); });
      lines.forEach(function (l) { var e = lastLetter(l); ends[e] = (ends[e] || 0) + 1; if (ends[e] > best) best = ends[e]; });
      if (okLen && best >= Math.ceil(lines.length * 0.75)) return true;
    }
    return false;
  }
  function genreName(text) {
    var t = String(text || '');
    if (looksPoetry(t)) return 'الشعر والقصائد';
    var verse = t.match(/\uFD3F[^\uFD3E\uFD3F]{3,}\uFD3E/g);
    if (verse && verse.join('').length >= t.replace(/\s/g, '').length * 0.5) return 'القرآن الكريم';
    if (/^\s*(?:قال (?:رسول الله|النبي)|عن [^\n]{2,60}? رضي الله (?:عنه|عنها|عنهما)|روي عن|حديث[:\s])/.test(t) || /صلى الله عليه وسلم/.test(t) && /^(?:قال|عن)\b/.test(t.trim())) return 'الحديث الشريف';
    return null;
  }

  var GENERIC_WORDS = (function () { var o = {}; norm('شيء شي كلام الناس انسان كثير كثيرا قليل بعض دائما ابدا عندما لذلك هناك حيث اذا كذلك مثل غير جدا اكثر اقل كبير صغير جديد قديم اخر اول ثاني خير شر يوم سنه وقت مرة مره طريقه امر امور حال حالة عمل اعمال كل جميع نفس ذات سبب نتيجه سوف قبل بعد اثناء بين خلال حول عن مع') .split(' ').forEach(function (w) { o[w] = 1; }); return o; })();
  function subjectScore(s, n) {
    var re = new RegExp(s.re.source, 'g'), m, seen = {}, total = 0;
    while ((m = re.exec(n)) !== null) { total++; var w = m[0].trim(); seen[w] = 1; if (re.lastIndex === m.index) re.lastIndex++; }
    return { distinct: Object.keys(seen).length, total: total };
  }
  function suggestList(text, cats) {
    var raw = String(text || ''), n = norm(raw); if (!n) return null;
    var g = genreName(raw);
    if (g) { var gid = catByTopicName(g, cats); return gid ? { id: gid } : { name: g }; }
    if (tokens(n).length < 2) return null;
    var best = null, bd = 0, bt = 0;
    SUBJECTS.forEach(function (s) { var sc = subjectScore(s, n); if (sc.distinct > bd || (sc.distinct === bd && sc.total > bt)) { bd = sc.distinct; bt = sc.total; best = s.name; } });
    var ts = topicScores(n); Object.keys(ts).forEach(function (t) { if (TOPIC_LIST[t] && ts[t] > bd) { bd = ts[t]; bt = ts[t]; best = TOPIC_LIST[t]; } });
    var name = bd >= 1 ? best : null;
    if (!name && tokens(n).length >= 9) {                  // موضوع غير معروف في نص طويل بما يكفي: أبرز اسم فيه بميزان التكرار والموضع والطول (والنص القصير المجهول يذهب إلى «فوائد» فلا تُسمّى قائمة بكلمة عشوائية)
      var toks = raw.replace(/[\u064B-\u065F\u0670\u0640]/g, '').split(/[^\u0621-\u064A]+/).filter(Boolean), freq = {}, firstAt = {};
      toks.forEach(function (t, i) { var ks = keys(norm(t)); if (ks.length) { var k = ks[0]; freq[k] = (freq[k] || 0) + 1; if (firstAt[k] === undefined) firstAt[k] = { i: i, t: t }; } });
      var top = null, ts2 = -1;
      Object.keys(freq).forEach(function (k) {
        if (k.length < 4 || GENERIC_WORDS[k] || /^[يتن][\u0621-\u064A]{3,}$/.test(k) || /\u0648\u0627$/.test(firstAt[k].t)) return;
        if (!/^(?:\u0648|\u0641|\u0628|\u0643|\u0644)?\u0627\u0644/.test(firstAt[k].t) && freq[k] < 2) return;                         // الاسم المعرّف أو المكرَّر فقط، فلا تُسمّى قائمة بفعل مثل «اتفق»
        var sc2 = freq[k] * 2 + (k.length >= 5 ? 1 : 0) + (firstAt[k].i < toks.length / 3 ? 1.5 : 0) - firstAt[k].i * 0.05;
        if (sc2 > ts2) { ts2 = sc2; top = firstAt[k].t; }
      });
      if (top) { name = top.replace(/^(?:وال|فال|بال|كال)(?=.{3,})/, 'ال').replace(/^لل(?=.{3,})/, 'ال').replace(/^(?:و|ف|ب|ك|ل)(?=ال)/, ''); }
    }
    if (!name) return null;
    var id = catByTopicName(name, cats);
    return id ? { id: id } : { name: name };
  }

  function parse(text, cats) {
    var raw = clean(text).trim();
    if (!raw) return [];
    cats = (cats || []).slice();                                   // أسماء القوائم الأربع الأصلية توجّه ولو لم تُنشأ بعد («قواعد:» «أصول:»)
    DEFAULTS.forEach(function (d) { if (!cats.some(function (c) { return c.id === d.id; })) cats.push({ id: d.id, name: d.name, builtin: true, kw: {} }); });
    var L = raw.split('\n').map(function (x) { return x.trim(); });
    var items = [], hint = null, kh = null, dropped = false, lines = 0, i = 0;
    function isSkippable(x) { return !x || RULE_LINE.test(x); }
    while (i < L.length) {
      var line = L[i]; i++;
      if (!line) continue;
      lines++;
      if (RULE_LINE.test(line)) { dropped = true; continue; }
      var h = asHeading(line, cats);
      if (h === null && line.length <= 32) {                                                          // سطر هو اسم نوع وحده («أمثال») ولو بلا نقطتين: توجيه لما بعده
        var lk0 = labelKind(line.replace(BULLET, '').trim());
        if (lk0) { dropped = true; kh = lk0; hint = null; continue; }
      }
      if (h !== null) {
        if (isRouteHead(h, cats)) { dropped = true; hint = listHits(norm(h), cats)[0]; kh = null; continue; }   // توجيه إلى قائمة
        var lk = labelKind(h); if (lk) { dropped = true; kh = lk; hint = null; continue; }                          // توجيه إلى نوع («حكم:» ثم بنود): كل بند في قائمة ذلك النوع
        var j = i; while (j < L.length && isSkippable(L[j])) j++;                                       // عنوان مربّع: يجمع ما يليه
        var body = [];
        while (j < L.length && L[j] && !RULE_LINE.test(L[j]) && asHeading(L[j], cats) === null) { body.push(L[j]); j++; }
        if (body.length) { var cp = complete(h, body); items.push({ t: cp.lines.join('\n'), raw: cp.changed ? body.join('\n') : null, head: h, hint: hint, kh: kh, block: true }); lines += body.length; i = j; continue; }
        dropped = false;                                                                                  // عنوان بلا محتوى: يُعامل كسطر عادي
      }
      line = line.replace(BULLET, '').trim(); if (!line) continue;
      var first = line.split(/\s+/)[0];
      if (ORD.indexOf(norm(first)) >= 0) {
        var rest = line.slice(first.length).replace(/^[\s:\-\u2013.)\u061B]+/, '').trim();
        if (!rest) { dropped = true; continue; }
        line = rest; dropped = true;
      }
      var colon = /[:\uFF1A]\s*$/.test(line);
      var sents = line.length > 140 && !kh && !hint ? line.replace(/([.!?\u061F\u06D4])(\s+)/g, '$1\u0001').split('\u0001').map(function (x) { return x.trim(); }).filter(Boolean) : [line];
      if (sents.length < 2) sents = [line];
      sents.forEach(function (x, k) { items.push({ t: x, hint: hint, kh: kh, lead: colon && k === sents.length - 1 }); });
    }
    var out = [];
    for (var a = 0; a < items.length; a++) {
      var it = items[a];
      if (it.block) { var bo = { text: it.t, hint: it.hint, head: it.head }; if (it.kh) bo.kh = it.kh; if (it.raw) bo.raw = it.raw; out.push(bo); continue; }
      var nx = items[a + 1];
      if (it.lead && nx && !nx.block) { nx.t = it.t + ' ' + nx.t; continue; }
      if (wordCount(it.t) < 3 && !it.kh) {                                    // تحت عنوان نوع (أمثال، حكم…) كل سطر بند مستقل مهما قصر
        var pv = out[out.length - 1];
        if (pv && !pv.head) { pv.text += ' ' + it.t; continue; }
        if (nx && !nx.block) { nx.t = it.t + ' ' + nx.t; continue; }
      }
      var po = { text: it.t, hint: it.hint }; if (it.kh) po.kh = it.kh; out.push(po);
    }
    if (!out.length || (out.length === 1 && !dropped && lines === 1)) return [{ text: raw, hint: null }];
    return out;
  }
  function split(text, cats) { return parse(text, cats).map(function (x) { return x.text; }); }

  var api = { clean: clean, norm: norm, stem: stem, keys: keys, detectKind: detectKind, kindCatId: kindCatId, kindByName: kindByName, headList: headList, KINDS: KINDS, suggestList: suggestList, SUBJECTS: SUBJECTS, looksPoetry: looksPoetry, genreName: genreName, parse: parse, split: split, classify: classify, learn: learn, topicScores: topicScores, topicOf: topicOf, DEFAULTS: DEFAULTS, template: template, TOPICS: TOPICS.map(function (t) { return { id: t.id, name: t.name }; }) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Classify = api;
})(typeof window !== 'undefined' ? window : globalThis);
