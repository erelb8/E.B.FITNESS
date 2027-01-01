/* =====================================================================
   E.B FIT — תפריט יומי אוטומטי לפי הדיאטה
   ---------------------------------------------------------------------
   המאמן לוחץ "תפריט אוטומטי" בלשונית התפריט, ומקבל יום שלם מהארוחות
   של הדיאטה שבחר למתאמן (metrics.js · meal-extra.js): ארוחה לכל משבצת,
   קרוב ככל האפשר ליעד הקלוריות והחלבון שלו.

   איך: לכל משבצת יש מאגר ארוחות מתאימות. בודקים צירופים (בדיאטות המאגרים
   קטנים ועוברים על כולם; בתפריט רגיל יש מאות ארוחות, אז בודקים אלפי צירופים
   אקראיים), מקטינים או מגדילים את כל המנות באותו יחס כדי להגיע לקלוריות,
   ובוחרים את הצירוף שבו החלבון, הפחמימה והשומן הכי קרובים ליעד. היחס
   מוגבל ל-0.7–1.5: מעבר לזה זו כבר ארוחה אחרת, לא מנה גדולה יותר.

   קלוריות קודם (31.12.2026). ארבע ארוחות רגילות לא מגיעות ליעד של גבר של
   92 ק״ג (2,900 קק״ל) גם פי 1.5, וכשהניקוד העדיף חלבון מדויק על קלוריות
   שליש מהתפריטים שלו יצאו יותר מ-12% מתחת ליעד. לבחור רק מהארוחות הכי
   גדולות לא פותר את זה: אותן ארוחות כבדות חוזרות כמעט בכל יום. לכן:
   · צירוף שלא מגיע לקלוריות מפסיד תמיד לצירוף שמגיע.
   · כשיום של ארוחות רגילות צריך יותר מפי 1.5, לא מנפחים מנות — מוסיפים
     ארוחה: אחרי אימון, ומעל זה גם לפני אימון (PLANS.more).
   · "החלפה" מביאה קודם ארוחה שאיתה היום עדיין מגיע ליעד, וזוכרת מה כבר
     הראתה, כך שעוברים על כל המאגר ולא קופצים בין שתיים.
   · "הצעה אחרת" לא חוזרת על יום שכבר הוצג.
   · אחרי עיגול הגרמים מכווננים שוב את היחס, כדי שהמספר שהמתאמן רואה יהיה
     הקרוב ביותר ליעד.
   · ארוחה שהספרייה מסמנת כ"ארוחה חופשית" או "פעם בשבוע" (המבורגר עם צ׳יפס,
     פיצה, פלאפל, כבד) לא נכנסת לתפריט היומי לבד.

   · מה שהמתאמן כתב בשאלון על תזונה, מגבלות ורקע רפואי מוצג בראש החלון. התפריט
     לא מסנן לפיו — זו תזכורת למאמן לפני שהוא מוסיף.
   · היעד הוא מה שהמתאמן רואה בדף שלו: גם יעד שהמאמן הקליד ביד, לא רק החישוב.

   אחרי קריאה של בודק שלא כתב את הקוד (31.12.2026):
   · "מגיע ליעד" נמדד על מה שיישמר — אחרי עיגול הגרמים, עד 5% — באותה מדידה
     שלפיה מוצגת ההערה. לפני כן יום של קיטו יצא 6% מעל היעד בלי הערה, ו"אין
     כאן יום שמגיע ליעד" נכתב כשהיה כזה.
   · יום מאוזן: ארוחה אחת של יותר מ-40% מהיום מפסידה ליום שבו הקלוריות מפוזרות.
   · "החלפה" ו"הצעה אחרת" מחליפות רק את תוכן החלון. כשהחלון נפתח מחדש בכל
     לחיצה, הסימון "להחליף את הארוחות שכבר בתפריט" נמחק ו"הוספה" הכפילה את
     התפריט, ובטלפון המסך קפץ לתחתית.
   · הכמויות באות מהספרייה. מנה לא הגיונית שם (דבש 120 ג׳) תגיע למתאמן פי
     1.5 — תקרות המנה נעולות בבדיקה (tests/menu-auto.test.js).

   ואחרי הדוח המלא שלו (גרסה 320):
   · התזכורת מהשאלון: "להרגיש" ו"הרגיש" הם לא רגישות; שורה על אלרגיה או אי-סבילות
     עולה ראשונה; כשיש יותר שורות ממה שמוצג — כתוב כמה. הערת המאמן מקוצרת שורה-שורה.
   · בתפריט רגיל הצירופים נדגמים, ולכן ההערה אומרת "לא נמצא כאן יום שמגיע ליעד"
     ולא "אין כאן". "אין" כתוב רק כשזה ודאי: בדיאטות, שבהן עוברים על כל הצירופים,
     או כשגם המנות שבקצה לא מגיעות ליעד.
   · יום שהמאמן הגיע אליו ב"החלפה" והוא מגיע ליעד נזכר, כמו יום ש"הצעה אחרת" מצאה.
   · שלוש-עשרה ארוחות "לפני/אחרי אימון" שנוצרו מתבנית ולא נאכלות כך (טונה עם בננה)
     לא נבחרות לבד (ODD).

   כל משבצת אפשר להחליף בלחיצה, ושום דבר לא נכנס לתפריט עד "הוספה".
   הגרמים מעוגלים ל-5 — אף אחד לא שוקל 37 גרם אורז.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['menuAuto'] = 'v322';

  /* משבצות לכל דיאטה. pool: מאיזה חלק בספרייה; types: אילו סוגי ארוחה
     מתאימים למשבצת (הראשון קודם); ובצום — גם תבנית לשם, כדי ש"ארוחה
     מרכזית" לא תשב במשבצת של סגירת החלון.
     more: ארוחות שנוספות ליום כשהיעד גבוה מדי למשבצות הרגילות (ראה layout) */
  var PLANS = {
    '':       { pools: [''],        slots: [['בוקר', ['breakfast']], ['צהריים', ['lunch']], ['ערב', ['dinner']], ['ביניים', ['snack']]],
                more: [['אחרי אימון', ['post']], ['לפני אימון', ['pre']]] },
    keto:     { pools: ['keto'],    slots: [['בוקר', ['breakfast']], ['צהריים', ['lunch']], ['ערב', ['dinner']], ['ביניים', ['snack']]] },
    keto_hp:  { pools: ['keto_hp'], slots: [['בוקר', ['breakfast']], ['צהריים', ['lunch']], ['ערב', ['dinner']], ['ביניים', ['snack', 'post']]] },
    keto_cyc: { pools: ['keto'],    slots: [['בוקר', ['breakfast']], ['צהריים', ['lunch']], ['ערב', ['dinner']], ['ביניים', ['snack']]],
                refeed: { pools: ['keto_cyc'], slots: [['בוקר', ['breakfast']], ['צהריים', ['lunch']], ['אחרי אימון', ['post', 'pre']], ['ערב', ['dinner']]] } },
    med:      { pools: ['med'],     slots: [['בוקר', ['breakfast']], ['צהריים', ['lunch']], ['ערב', ['dinner']], ['ביניים', ['snack']]] },
    if16:     { pools: ['if16'],    slots: [['שבירת צום', ['lunch', 'breakfast'], /^שבירת צום/], ['ארוחה מרכזית', ['dinner'], /^ארוחה מרכזית/],
                                        ['סגירת חלון', ['snack', 'dinner'], /^(ארוחת סגירה|סגירת חלון)/]] }
  };

  /* החלון הפתוח: { tid, key, refeed, slots, added: כמה ארוחות נוספו, pools: [[meal...]...],
     pick: [i...], scale, target, reach: יש יום שמגיע ליעד, sure: כשאין — זה ודאי, shown: ימים שכבר הוצגו,
     seen: מה כל משבצת כבר הראתה, replace: "להחליף את הארוחות שכבר בתפריט" מסומן } */
  var ST = null;

  function r5(g) { return Math.max(5, Math.round(g / 5) * 5); }
  /* ארוחות שהספרייה עצמה מסמנת כ"לא לכל יום": ארוחה חופשית, פעם בשבוע, מדי פעם,
     ארוחת שבת, סוף שבוע, צ׳יט. התפריט הוא מה שהמתאמן אוכל כל יום, אז הן לא נכנסות אליו
     לבד — המאמן יכול להוסיף אותן ידנית מהספרייה. הרשימה המלאה נעולה בבדיקה
     (tests/menu-auto.test.js): הערה חדשה שמכניסה או מוציאה ארוחה תיעצר שם. */
  var RARE = /ארוחה חופשית|(פעם|פעמיים) בשבוע|לא ל?כל יום|מי?די פעם|ארוחת שבת|סוף שבוע|צ[׳']יט/;
  /* 48 שורות "לפני/אחרי אימון" בספרייה נוצרו מתבנית של "מזון א עם מזון ב". רובן הגיוניות
     (שייק חלבון עם בננה, טונה עם לחם), וארבע-עשרה לא נאכלות כך: טונה עם בננה, חזה עוף עם
     שיבולת שועל, חמאת בוטנים עם דבש בלי לחם, אורז עם חמאת שקדים, אורז עם יוגורט או עם
     קוטג׳. הן נשארות בספרייה —
     המאמן יכול להוסיף אותן ביד — והתפריט האוטומטי לא בוחר בהן לבד. במתאמן של שש ארוחות
     אחת מהן הופיעה בכ-6% מהימים. הרשימה נעולה בבדיקה, עם השמות.
     daily(m) עונה על השאלה כולה: האם הארוחה יכולה להיכנס לתפריט יומי אוטומטי — כשרה,
     לא "מדי פעם", ולא ברשימה הזאת. */
  var ODD = { lib285: 1, lib302: 1, lib308: 1, lib309: 1, lib321: 1, lib332: 1, lib338: 1, lib345: 1, lib350: 1, lib357: 1, lib362: 1, lib367: 1, lib372: 1, lib378: 1 };
  function daily(m) { return EBLib.kosherOf(m) === 'ok' && !ODD[m.id] && !RARE.test(m.name + ' ' + (m.note || '')); }
  function mealsOf(pool) {
    return EBLib.MEALS.filter(function (m) {
      if (!daily(m)) return false;
      return pool ? m.section === pool : !m.section;
    });
  }
  function totalsOf(list, s) {
    var T = { k: 0, p: 0, c: 0, f: 0 };
    list.forEach(function (m) { var c = EBLib.calc(m.items).total; T.k += c.k * s; T.p += c.p * s; T.c += c.c * s; T.f += c.f * s; });
    return T;
  }
  /* היעד שהתפריט נבנה אליו הוא היעד שהמתאמן רואה בדף שלו: החישוב לפי הגוף,
     ומעליו מה שהמאמן הקליד ביד לכל השבוע (program.targetsOverride) — אותו מיזוג
     שעושה refreshTargets ב-index.html. עד v317 היעד המוקלד לא נכנס, והתפריט
     נבנה למספר אחר ממה שכתוב למתאמן. טווח ("2100-2300") נכנס כאמצע שלו.
     יעד ליום מסוים בשבוע (targetsByDay) לא נכנס: התפריט הוא יום קבוע אחד.
     ביום טעינה הפחמימה והשומן הם של הטעינה; קלוריות וחלבון שהוקלדו נכנסים. */
  function typed(t, k) {
    var v = ((t.program || {}).targetsOverride || {})[k];
    if (window.EBTargets && EBTargets.midVal) return EBTargets.midVal(v);
    v = Number(v); return isFinite(v) && v > 0 ? v : null;
  }
  function target(t, refeed) {
    var m = null; try { m = EBMetrics.compute(t); } catch (e) {}
    var g = m && m.kcal ? { kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fatG } : {};
    var re = !!(refeed && m && m.refeed);
    if (re) { g.carbs = m.refeed.carbs; g.fat = m.refeed.fat; }
    ['kcal', 'protein', 'carbs', 'fat'].forEach(function (k) {
      if (re && (k === 'carbs' || k === 'fat')) return;
      var v = typed(t, k); if (v) g[k] = v;
    });
    return g.kcal ? g : null;   // בלי קלוריות (לא מחושבות ולא מוקלדות) אין לאן לבנות
  }

  /* מאגר לכל משבצת: הארוחות מהסוגים שלה, בסדר הספרייה */
  function poolOf(all, sl) {
    var out = [];
    sl[1].forEach(function (ty) { all.forEach(function (m) {
      if (m.type === ty && out.indexOf(m) < 0 && (!sl[2] || sl[2].test(m.name))) out.push(m); }); });
    return out;
  }
  function allOf(plan) { var all = []; plan.pools.forEach(function (p) { all = all.concat(mealsOf(p)); }); return all; }
  function buildPools(plan) {
    var all = allOf(plan);
    return plan.slots.map(function (sl) { var out = poolOf(all, sl); return out.length ? out : all.slice(); });
  }

  var LO = 0.7, HI = 1.5;   // כמה מותר להקטין או להגדיל מנה
  var ALL = 5000;           // עד כמה צירופים עוברים על כולם
  var TRIES = 6000;         // וכמה צירופים אקראיים בודקים כשיש יותר
  var LAND = 0.05;          // יום "מגיע ליעד" כשמה שיישמר — אחרי עיגול הגרמים — עד 5% ממנו
  var SCAN = 300;           // בתפריט רגיל: כמה מהצירופים הטובים בודקים אחרי עיגול
  var SHARE = 0.4;          // ארוחה אחת לא אמורה להיות יותר מ-40% מהקלוריות של היום (בשלוש ארוחות: חצי)
  /* דיאטות: מאגרים קטנים, עוברים על כל הצירופים. תפריט רגיל: דוגמים */
  function small(pools) { var total = 1; pools.forEach(function (p) { total *= p.length; }); return total <= ALL; }
  /* האם בכלל אפשר להגיע ליעד מהמאגרים האלה. הכי הרבה: הארוחה הגדולה בכל משבצת, במנה
     הכי גדולה, כמו שתישמר (אחרי עיגול הגרמים); הכי מעט: הקטנה בכל משבצת במנה הכי קטנה.
     העיגול עולה עם המנה, ולכן אף יום לא יוצא מהטווח הזה. יעד שמחוץ לו ב-5% — אין יום
     שמגיע אליו, גם בלי לעבור על כל הצירופים. */
  function span(pools) {
    var hi = 0, lo = 0;
    pools.forEach(function (p) {
      var a = -Infinity, b = Infinity;
      p.forEach(function (m) {
        a = Math.max(a, Math.round(EBLib.calc(scaledAt(m, HI)).total.k));
        b = Math.min(b, Math.round(EBLib.calc(scaledAt(m, LO)).total.k));
      });
      hi += a; lo += b;
    });
    return { hi: hi, lo: lo };
  }
  function never(pools, kcal) { var sp = span(pools); return sp.hi < kcal * (1 - LAND) || sp.lo > kcal * (1 + LAND); }
  /* ערכי הארוחה כמו שהיא בספרייה, לפני הגדלה או הקטנה */
  function tot(m) { return EBLib.calc(m.items).total; }
  function clamp(s) { return Math.min(HI, Math.max(LO, s)); }
  function mid(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; }
  /* יום של ארוחות רגילות: הארוחה החציונית בכל משבצת */
  function usual(pools) { return pools.reduce(function (a, p) { return a + mid(p.map(function (m) { return tot(m).k; })); }, 0); }

  /* המשבצות והמאגרים של היום. כשיום של ארוחות רגילות צריך יותר מפי 1.5 כדי
     להגיע ליעד, מוסיפים ארוחה מ-more במקום להגדיל עוד את המנות. הסדר במסך:
     לפי סדר סוגי הארוחות בתפריט (meals.js) — לפני אימון ואז אחרי אימון. */
  function layout(plan, tg) {
    var all = allOf(plan);
    var slots = plan.slots.slice(), pools = buildPools(plan), extra = [];
    (plan.more || []).forEach(function (sl) {
      if (tg.kcal <= usual(pools.concat(extra.map(function (x) { return x.pool; }))) * HI) return;
      var p = poolOf(all, sl);
      if (p.length) extra.push({ slot: sl, pool: p });
    });
    extra.reverse().forEach(function (x) { slots.push(x.slot); pools.push(x.pool); });
    return { slots: slots, pools: pools, added: extra.length };
  }

  function rel(a, g, floor) { return g > 0 ? Math.abs(a - g) / Math.max(g, floor || 0) : 0; }
  /* T: סכום היום לפני הגדלה או הקטנה. big: הארוחה הגדולה ביום, n: מספר הארוחות */
  function score(T, tg, big, n) {
    var s = clamp(tg.kcal / (T.k || 1));
    var kv = Math.abs(T.k * s - tg.kcal) / tg.kcal;
    /* קודם כול להגיע לקלוריות: צירוף שגם אחרי הגדלה או הקטנה נשאר רחוק מהיעד
       מפסיד לצירוף שמגיע אליו, וכשאף צירוף לא מגיע (מאגר קטן, יעד גבוה) מנצח
       הקרוב ביותר — אחוז אחד של קלוריות שוקל כמו 17% של חלבון. בין אלה שמגיעים
       החלק הזה הוא אפס, ומכריעים החלבון, ואחריו פחמימה ושומן במשקל נמוך יותר
       (בקיטו הם מה שמבדיל יום של 25 ג׳ פחמימה מיום של 45).
       ובסוף היום צריך להיות מאוזן: ארוחה אחת שהיא יותר מ-40% מהיום (צהריים של
       1,300 קק״ל ביום של 2,300) מפסידה ליום שבו הקלוריות מפוזרות. */
    var over = big && T.k ? Math.max(0, big / T.k - (n <= 3 ? 0.5 : SHARE)) : 0;
    return { s: s, kv: kv, v: 25 * kv + 1.5 * rel(T.p * s, tg.protein) + 0.8 * rel(T.c * s, tg.carbs, 40) + 0.6 * rel(T.f * s, tg.fat, 30) + 5 * over };
  }
  /* היחס שמביא את הארוחות ליעד — ואז כיוונון קטן סביבו, כי הגרמים מתעגלים ל-5
     והסכום זז. מחזיר את היחס ואת המרחק מהיעד של מה שבאמת יישמר (d, חלק מהיעד):
     הסכום של הקלוריות שכתובות ליד כל ארוחה, כמו שהמתאמן יראה בדף שלו. */
  function fit(ms, kcal) {
    var s0 = clamp(kcal / (totalsOf(ms, 1).k || 1)), bestS = s0, gap = Infinity;
    for (var i = 0; i <= 12; i++) {
      var step = (i % 2 ? 1 : -1) * Math.ceil(i / 2), s = clamp(s0 * (1 + step * 0.01)), k = 0;   // 0, +1%, -1%, +2%...
      ms.forEach(function (m) { k += Math.round(EBLib.calc(scaledAt(m, s)).total.k); });
      if (Math.abs(k - kcal) < gap) { gap = Math.abs(k - kcal); bestS = s; }   // שוויון: נשאר היחס הקרוב יותר ליחס הישר
    }
    return { s: bestS, d: gap / kcal };
  }
  /* הצירוף הטוב ביותר. "מגיע ליעד" נמדד על מה שיישמר: אחרי עיגול הגרמים, עד 5%
     מהיעד — אותה מדידה שלפיה החלון מציג הערה. (עד v317 זה נמדד לפני העיגול, ויום
     של קיטו ב-1,400 קק״ל יצא 6% מעל היעד בלי שום הערה.) עוברים על הצירופים
     מהטוב לפחות טוב ולוקחים את חמשת הראשונים שמגיעים ליעד ועוד לא הוצגו; כשאף
     אחד לא מגיע — הקרובים ביותר. shown: ימים שכבר הוצגו בחלון הזה, ש"הצעה אחרת"
     לא תחזור עליהם. רנדומליות קלה בין הטובים, כדי שכל פתיחה תיתן יום אחר.
     known: ימים שכבר נמצאו כמגיעים ליעד בחלון הזה. בתפריט רגיל הדגימה אקראית,
     וביעד בקצה (4,800 קק״ל) היא מוצאת יום כזה פעם כן ופעם לא — בלי לזכור אותו,
     ההערה הבטיחה ש"הצעה אחרת" תביא יום שמגיע ליעד, והלחיצה הבאה אמרה שאין כזה. */
  function best(pools, tg, shown, known) {
    var T = pools.map(function (p) { return p.map(tot); });
    var n = pools.length, res = [], seen = {};
    function take(pick, old) {
      var sum = { k: 0, p: 0, c: 0, f: 0 }, big = 0;
      for (var j = 0; j < n; j++) {
        for (var q = 0; q < j; q++) if (pools[q][pick[q]] === pools[j][pick[j]]) return;   // אותה ארוחה לא חוזרת באותו יום
        var t = T[j][pick[j]]; sum.k += t.k; sum.p += t.p; sum.c += t.c; sum.f += t.f;
        if (t.k > big) big = t.k;
      }
      var key = pick.join(','); if (seen[key]) return; seen[key] = 1;
      var sc = score(sum, tg, big, n); res.push({ pick: pick.slice(), key: key, s: sc.s, kv: sc.kv, v: sc.v, old: !!old });
    }
    var exact = small(pools);
    if (exact) {          // דיאטות: המאגרים קטנים, עוברים על כל הצירופים
      (function rec(j, acc) {
        if (j === n) { take(acc); return; }
        for (var i = 0; i < pools[j].length; i++) rec(j + 1, acc.concat([i]));
      })(0, []);
    } else {              // תפריט רגיל: מאות ארוחות לכל סוג
      (known || []).forEach(function (pk) { take(pk, true); });
      for (var r = 0; r < TRIES; r++) take(pools.map(function (p) { return Math.floor(Math.random() * p.length); }));
    }
    if (!res.length) return null;
    res.sort(function (a, b) { return a.v - b.v; });
    /* המרחק מהיעד של מה שיישמר (אחרי עיגול), והיחס שנותן אותו */
    function far(r) {
      if (r.d === undefined) { var f = fit(r.pick.map(function (i, j) { return pools[j][i]; }), tg.kcal); r.d = f.d; r.s = f.s; }
      return r.d;
    }
    var lim = exact ? res.length : Math.min(res.length, SCAN), top = [], reach = false, lands = [], i;
    var scan = res.slice(0, lim);
    for (i = lim; i < res.length; i++) if (res[i].old) scan.push(res[i]);   // ימים שכבר ידוע שמגיעים ליעד נבדקים תמיד
    for (i = 0; i < scan.length && top.length < 5; i++) {
      /* מאגר גדול: מי שרחוק ב-13% גם בקצה המותר לא נבדק — העיגול לא יביא אותו ל-5%.
         בדיאטות (עשרות צירופים) בודקים את כולם, בלי הנחות */
      if (res.length > 400 && scan[i].kv > LAND + 0.08) continue;
      if (far(scan[i]) > LAND) continue;
      reach = true; lands.push(scan[i].pick);
      if (!(shown && shown[scan[i].key])) top.push(scan[i]);
    }
    if (!top.length) {
      if (reach) return { same: true, reach: true, lands: lands };   // כל הימים שמגיעים ליעד כבר הוצגו
      /* אף יום לא מגיע ליעד: הקרובים אליו ביותר (עד 2% מהקרוב מכולם), והטובים שבהם */
      var near = res.slice(0, lim).sort(function (a, b) { return a.kv - b.kv; }).slice(0, 400), least = Infinity;
      near.forEach(function (r) { least = Math.min(least, far(r)); });
      top = near.filter(function (r) { return r.d <= least + 0.02 && !(shown && shown[r.key]); })
        .sort(function (a, b) { return a.v - b.v; }).slice(0, 5);
      if (!top.length) return { same: true, reach: false, lands: lands };
    }
    var b = top[Math.floor(Math.random() * top.length)];
    b.reach = reach;   // האם יש במאגרים יום שמגיע ליעד
    b.lands = lands;
    return b;
  }

  function open(tid, refeed) {
    var t = tById(tid);
    /* "יום קיטו" / "יום טעינה" בחלון של מתאמן שנמחק בינתיים: סוגרים, כמו בשאר הכפתורים */
    if (!t) { if (ST && ST.tid === tid && live()) gone(); return; }
    var has = Object.prototype.hasOwnProperty;
    var key = window.EBMetrics && EBMetrics.DIETS && has.call(EBMetrics.DIETS, t.diet) && has.call(PLANS, t.diet) ? t.diet : '';   // דיאטה בלי משבצות כאן = תפריט רגיל, גם בכותרת
    var plan = PLANS[key];
    if (refeed && plan.refeed) plan = plan.refeed;
    var tg = target(t, refeed);
    if (!tg) { toast('אין יעד קלורי — חסרים משקל, גובה, גיל או מין'); return; }
    var L = layout(plan, tg);
    var b = best(L.pools, tg);
    if (!b) { toast('אין מספיק ארוחות לדיאטה הזאת'); return; }
    var keep = !!(ST && ST.tid === tid && live() && ticked());   // מעבר בין יום קיטו ליום טעינה באותו חלון: הסימון נשאר
    ST = { tid: tid, key: key, refeed: !!refeed, slots: L.slots, added: L.added, pools: L.pools, pick: b.pick, scale: b.s, target: tg, reach: b.reach, sure: small(L.pools) || never(L.pools, tg.kcal), shown: {}, seen: {}, replace: keep, lands: [], landKeys: {} };
    learn(b);
    ST.shown[b.key] = 1;
    rescale(); paint(true);
  }
  function list() { return ST.pick.map(function (i, j) { return ST.pools[j][i]; }); }
  function scaledAt(m, s) { return m.items.map(function (p) { return [p[0], r5(p[1] * s)]; }); }
  function rescale() { ST.scale = fit(list(), ST.target.kcal).s; }
  /* האם יש במשבצת ארוחה אחרת שעוד לא ביום */
  function others(j) { var taken = list(); return ST.pools[j].some(function (m) { return taken.indexOf(m) < 0; }); }
  /* החלפה: הארוחה הבאה במאגר שעוד לא הוצגה במשבצת הזאת ושאיתה היום מגיע ליעד
     (נמדד כמו ב-best: אחרי עיגול, עד 5%). אין כזאת — זו שאיתה היום הכי קרוב ליעד.
     כשכל המאגר כבר הוצג, מתחילים מחדש. כך עוברים על כל הארוחות, ולא קופצים
     הלוך ושוב בין שתיים. */
  /* המתאמן נמחק (למשל במכשיר אחר) בזמן שהחלון פתוח: סוגרים, לא נתקעים על כפתור מת */
  function gone() {
    if (ST && tById(ST.tid)) return false;
    if (live()) closeModal();
    toast('המתאמן כבר לא ברשימה');
    return true;
  }
  function swap(j) {
    if (!ST || !live()) return;   // החלון סגור: אין מה להחליף (קריאה מהקוד, לא מהמסך)
    if (gone()) return;
    var pool = ST.pools[j], cur = ST.pick[j], taken = list();
    var seen = ST.seen[j] || (ST.seen[j] = {}); seen[cur] = 1;
    function find() {
      var near = -1, miss = Infinity;
      for (var k = 1; k < pool.length; k++) {
        var i = (cur + k) % pool.length;
        if (taken.indexOf(pool[i]) >= 0 || seen[i]) continue;
        var day = taken.slice(); day[j] = pool[i];
        var d = fit(day, ST.target.kcal).d;
        if (d <= LAND) return i;
        if (d < miss) { miss = d; near = i; }
      }
      return near;
    }
    var next = find();
    if (next < 0) { seen = ST.seen[j] = {}; seen[cur] = 1; next = find(); }
    if (next >= 0) { ST.pick[j] = next; seen[next] = 1; ST.shown[ST.pick.join(',')] = 1; }
    /* יום שהגיעו אליו ב"החלפה" והוא מגיע ליעד נזכר כמו יום ש"הצעה אחרת" מצאה. בלי זה
       ההערה אמרה "לא נמצא כאן יום שמגיע ליעד" רגע אחרי שהמאמן עמד על יום כזה. */
    var f = fit(list(), ST.target.kcal); ST.scale = f.s;
    if (f.d <= LAND) { ST.reach = true; learn({ lands: [ST.pick] }); }
    paint();
    /* הכפתור שנלחץ נבנה מחדש: המיקוד חוזר אליו, שמי שעובד במקלדת יוכל ללחוץ שוב */
    var mb = box(), li = mb && mb.querySelectorAll ? mb.querySelectorAll('.line-item')[j] : null, bt = li && li.querySelector('button');
    if (bt) try { bt.focus({ preventScroll: true }); } catch (e) {}
  }
  /* זוכרים (עד 60) ימים שנמצאו כמגיעים ליעד, ש-best יבדוק אותם שוב בלחיצה הבאה */
  function learn(b) {
    ((b && b.lands) || []).forEach(function (pk) {
      var k = pk.join(',');
      if (ST.landKeys[k] || ST.lands.length >= 60) return;
      ST.landKeys[k] = 1; ST.lands.push(pk.slice());
    });
  }
  function again() {
    if (!ST || !live()) return;
    if (gone()) return;
    var b = best(ST.pools, ST.target, ST.shown, ST.lands); learn(b);
    if (b && b.same) {   // כל הימים שמגיעים ליעד כבר הוצגו: מתחילים את הסבב מחדש
      var cur = ST.pick.join(','); ST.shown = {}; ST.shown[cur] = 1;
      b = best(ST.pools, ST.target, ST.shown, ST.lands); learn(b);
      if (b && b.same) {
        /* "אין" רק כשעברנו על כל הצירופים (דיאטות). בתפריט רגיל דוגמים, ושם כתוב "לא נמצא" */
        toast(small(ST.pools) ? 'אין כאן יום אחר שקרוב ליעד כמו זה. אפשר להחליף ארוחה ב״החלפה״'
                              : 'לא נמצא עכשיו יום אחר שקרוב ליעד כמו זה. אפשר ללחוץ שוב, או להחליף ארוחה ב״החלפה״'); return;
      }
    }
    if (b) { ST.pick = b.pick; ST.scale = b.s; ST.reach = b.reach; ST.shown[b.key] = 1; ST.seen = {}; rescale(); }
    paint();
  }

  /* מה שהמתאמן כתב בשאלון על תזונה ומגבלות ועל רקע רפואי. התפריט האוטומטי לא מסנן
     לפי זה (אלרגיה, צמחונות, מחלה), לכן המילים שלו מוצגות מעל הארוחות, שהמאמן יראה
     אותן לפני "הוספה". בלי פרשנות: תשובה ריקה או "אין" פשוט לא מוצגת, וכל השאר
     מוצג כמו שנכתב. */
  function plain(raw) {   // רק מה שנכתב כטקסט, ברווחים רגילים
    return typeof raw !== 'string' && typeof raw !== 'number' ? '' : String(raw).trim().replace(/\s*\n\s*/g, ' · ').replace(/\s+/g, ' ');
  }
  /* תשובת "אין" נבדקת מילה מילה, ולא מול רשימה של משפטים. עד v321 "אין לי אלרגיות" זוהתה,
     ו"כרגע אין", "לא ידוע על אלרגיות" ו"אין לי צליאק" הוצגו בתיבה ודחקו ממנה "צליאק מאובחן".
       N מילת שלילה · F מילוי · G שם כללי ("אלרגיות", "מחלות רקע") · C מצב מסוים ("סוכרת",
       "בהריון") · O מזון ("אין אלרגיה לבוטנים") · K "הכול בסדר" · E "אוכלת הכול".
     מילה אחת שלא ברשימות מספיקה, והתשובה מוצגת. מצב מסוים נשלל רק כשהשלילה צמודה אליו או
     מגיעה דרך "או": "אין סוכרת או צליאק" היא "אין", ו"אין מחלות רקע בהריון", "לא סוכרתית
     בהריון" ו"אין אלרגיות וצליאק" מוצגות. השלילה לא עוברת מקף, נקודתיים או ירידת שורה ("אין
     אלרגיות - אלרגיה לדגים"), ולא עוברת מילים שסוגרות אותה ("אין משהו מיוחד סוכרת"). f הן
     מילות המילוי שהיא כן עוברת ("אין לי כרגע סוכרת"). שלילה בסוף ("אלרגיות אין", "עד היום לא") היא "אין";
     "אלרגיה לא ידועה" מוצגת. "שום" לבד הוא המאכל ("אלרגיות: שום", "בלי שום"). */
  var WORDS = {};
  [['N', 'אין לא ללא בלי כלום שלילי שלילית אינני איני מעולם'],
   ['f', 'לי לנו כרגע כעת כיום עדיין בכלל כלל ממש שידוע שידועה שידועות ידוע ידועה ידועות ידועים על עלי עליי אף היה היו הייתה סובל סובלת אני'],
   ['F', 'היום נכון להיום לעכשיו עכשיו עד תודה לאל ברוך השם בה משהו דבר כאלה כאלו כזה כזאת מיוחד מיוחדת מיוחדים מיוחדות פעם באופן קבוע קבועה קבועות קבועים רלוונטי'
     + ' נוטל נוטלת לוקח לוקחת'],
   ['G', 'אלרגיות אלרגיה רגישויות רגישות מגבלות מגבלה הגבלות תזונתיות תזונתית בעיות בעיה רפואיות רפואית בריאות בריאותיות בריאותית מחלות מחלה רקע תרופות תרופה מזון מאכל מאכלים כרוניות כרונית'],
   ['C', 'סוכרת סכרת סוכרתי סוכרתית צליאק צליאקי צליאקית הריון היריון מניקה הנקה לחץדם אסתמה אסטמה כולסטרול אלרגי אלרגית רגיש רגישה'],
   ['O', 'גלוטן לקטוז חלב ביצים בוטנים אגוזים שומשום סויה דגים'],
   ['K', 'תקין תקינה הכל הכול בסדר טוב בריא בריאה לחלוטין'], ['E', 'אוכל אוכלת']
  ].forEach(function (g) { g[1].split(' ').forEach(function (w) { WORDS[w] = g[0]; }); });
  function wordOf(w) {   // k: הסוג · v: עם ו' החיבור · p: עם אות יחס ("לבוטנים", "בהריון")
    var v = '', p = '';
    if (!WORDS.hasOwnProperty(w) && /^ו./.test(w)) { v = 'ו'; w = w.slice(1); }
    if (!WORDS.hasOwnProperty(w) && /^[בלמהש]./.test(w)) { p = w.charAt(0); w = w.slice(1); }
    return WORDS.hasOwnProperty(w) ? { k: WORDS[w], w: w, v: v, p: p } : null;
  }
  /* פסוקית אחת: 1 היא "אין" · 0 רק מילות מילוי ("תודה") · -1 כתוב בה משהו */
  function clause(c) {
    var ws = c.split(/\s+/).filter(Boolean), ts = [], i, t;
    for (i = 0; i < ws.length; i++) {
      if (ws[i] === 'או' || ws[i] === '/') { ts.push({ k: '|' }); continue; }
      if (ws[i] === '~') { ts.push({ k: '~' }); continue; }
      if (/^ל?שום$/.test(ws[i])) {                                   // "שום אלרגיה", "לשום דבר" — ולא המאכל
        t = ws[i + 1] === 'דבר' ? { k: 'N' } : wordOf(ws[i + 1] || '');
        if (!t || !/[NGC]/.test(t.k)) return -1;
        ts.push({ k: 'N' }); continue;
      }
      t = wordOf(ws[i]); if (!t) return -1;
      ts.push(t);
    }
    var neg = false, known = false, far = '', topic = '', near = '', open = false, good = false, eats = false, lastN = -1;   // topic: השם האחרון מאז השלילה · near: מה שצמוד לפני
    for (i = 0; i < ts.length; i++) {
      t = ts[i];
      if (t.k === 'N') { neg = true; lastN = i; known = false; topic = ''; far = t.w === 'כלום' ? t.w : ''; }
      else if (t.w === 'אני' && near === 'N') { neg = false; topic = ''; }                 // "אוכלת הכול? לא אני אלרגית לבוטנים": ה"לא" עונה על השאלה
      else if (t.k === 'f') { if ((/^ש?ידוע/.test(t.w) && near === 'N') || ((t.w === 'ממש' || /^סובל/.test(t.w)) && neg)) known = true; else if (/^על/.test(t.w)) known = false; }   // "לא ידוע לי על סוכרת", ולא "לא שידוע לי צליאק" או "לא ממש סוכרתית"
      else if (t.k === '|') topic = '';
      else if (t.k === '~') { neg = false; far = topic = ''; }
      else if (t.k === 'F') far = t.w;
      else if (t.k === 'K') good = true;
      else if (t.k === 'E') eats = true;
      else if (t.k === 'O') { if (!(neg && t.p === 'ל' && /[GCO|]/.test(near))) return -1; topic = 'O'; }
      else if (t.k === 'G') {
        if (!neg || (t.v && !topic && near !== '|') || (far && !topic && !(/^תרופ/.test(t.w) && /^(נוטל|לוקח)/.test(far)))) open = true;
        else if ((topic || known) && !t.p && (/^(אלרגיה|רגישות)$/.test(t.w) || (topic && !t.v && near !== 'G'))) open = true;
        topic = 'G';
      }
      else if (t.k === 'C') { if (!neg || far || topic || known || t.v) open = true; topic = 'C'; }
      near = t.k;
    }
    if (good || eats) return neg || open || !good ? -1 : 1;
    if (open) {                                                       // "סוכרת לא", "אלרגיות אין לי": שלילה אחת, בסוף
      var tail = ts.slice(lastN + 1);
      return lastN > -1 && tail.every(function (x, j) { return /f/i.test(x.k) && (!/^ידוע/.test(x.w) || /^(לי|לנו)$/.test((tail[j + 1] || {}).w)); })
        && !ts.slice(0, lastN).some(function (x) { return x.k === 'N'; }) ? 1 : -1;
    }
    return neg || lastN > -1 ? 1 : 0;
  }
  function isNone(v) {
    var x = plain(v).replace(/["'״׳]/g, '').replace(/לחץ דם( גבוה)?/g, 'לחץדם').replace(/\//g, ' / ').replace(/\s[\-–—]+(\s|$)|[:]/g, ' ~ ').replace(/[\-–—־]/g, ' ')
      .replace(/(למיטב ידיעתי|(עד כמה )?שאני (יודעת?|מכירה?))/g, 'שידוע').replace(/\s(הכו?ל (טוב|בסדר|תקין))/g, ', $1')
      .replace(/\sוגם\s/g, ', ').replace(/\sו(?=(בריאה?|אוכלת?|הכו?ל|תקינה?|תקין)([^א-ת]|$))/g, ', ');
    if (!/[0-9A-Za-zא-ת]/.test(x)) return true;
    var no = false;
    return x.split(/[,;.!?()·…]+/).every(function (c) { var r = clause(c.trim()); if (r === 1) no = true; return r >= 0; }) && no;
  }
  /* המילים שהתזכורת מחפשת, בארבע דרגות. מילה נבדקת מתחילתה: "להרגיש" היא לא "רגישות".
     A — אלרגיה או אי-סבילות שכתובה במפורש. תמיד ראשונה.
     R — מצב שבו את התפריט קובע דיאטן קליני או רופא (הכלל של העסק, nutrition.md).
     B — R, ועוד מצב רפואי שנוגע לאוכל, תרופות, וסוג תזונה (צמחוני, טבעוני, כשרות).
     D — סימן חלש: "רגיש", "לא אוכל…", "נמנע מ…", ומזון שאלרגיה אליו נפוצה. */
  var W = '(^|[^א-ת])', Z = '([^א-ת]|$)';
  var A_SRC = 'אלרג|[צס]ליאק|גלוטן|לקטוז|אי[\\s־-]?סביל|חוסר סבילות|לא סביל|אנפילק|אפיפן';
  /* חודש לבדו ("אני בחודש שביעי") הוא הריון רק כשזה כל מה שכתוב. "החודש הרביעי היה קשה", "חתונה בחודש שביעי" — לא */
  var PREG = W + '[בוהלשמ]{0,2}הי?ריון|(^|[\\n(.,·] *)(אני |כרגע |עכשיו |כבר |נמצאת )*[בה]{0,2}חודש ה?(רביעי|חמישי|שישי|שביעי|שמיני|תשיעי)(?= *($|[\\n).,·]))';
  var WHEN = /תאריך|מתי|התחל|סיום|מועד|יעד/;
  var R_SRC = 'סו?כרת|סוכר (בדם )?(גבוה|לא מאוזן)|אינסולין|מטפורמין|גלוקופאג|' + PREG + '|' + W + '[בוהלשמ]{0,2}כלי(ות|ה)' + Z + '|כליי?תי|דיאליזה'
    + '|כבד שומני|מחל(ת|ות) כבד|שחמת|השתלת כבד|אי ספיקת כבד|הפטיטיס'
    + '|הפרע(ת|ות|ה) ב?אכילה|אנורקס|בולימי|בולמוס|בריאטרי|שרוול קיבה|ניתוח שרוול|קיצור קיבה|מעקף קיבה|טבעת קיבה'
    + '|(עברתי|עברה|עשיתי|עשתה|אחרי|לאחר|מאז) ה?שרוול(?! (ברך|מרפק))';
  var B_SRC = R_SRC + '|מניקה|הנקה|קרוהן|קוליטיס|[Ii][Bb][Ss]|מעי רגי[זש]|מעי דלקתי|מחלת מעי|רפלוקס|תרופ|אוזמפיק|ויגובי|מונג.?ארו|סקסנדה'
    + '|ויקטוזה|טרוליסיטי|צמחונ|טבעונ|' + W + '(על ה|[בלמוש]{0,2})כשרות';
  var FOOD = '(מוצרי )?(חלב|לקטוז|ביצ|אגוז|בוטנ|שקד|קשיו|דג|חיט|גלוט|סוי|שומש|פיר|פרי|ירק|מזון|מזונות|אוכל|תבלינ|חריף|שוקולד|קפה|קפאין|שום|בצל|עגבני|תות|קיווי|אננס|בננ|אבוקדו|הדר|קטני|חומוס|בשר|עוף)';
  var NOEAT = W + '(לא|אינני|איני|איננה|אינה|אינו|איננו|אינם) ((יכול|יכולה|יכולים|יכולות|מסוגלת?) (לאכול|לשתות|לצרוך)|(אוכל|אוכלת|אוכלים|אוכלות|צורך|צורכת|צורכים|צורכות)' + Z + ')';
  var D_SRC = W + '([ושב]?רגיש|[ושבלכה]{0,2}רגישו[תי])|' + W + 'מרגישו(ת|יות) ל(?!א' + Z + ')'
    + '|' + NOEAT
    + '|' + W + '(לא|אינני|איני|איננה|אינה|אינו) שות(ה|ים|ות)(?![א-ת])(?! (מספיק|הרבה|מים|כמעט))'
    + '|אסור לי|' + W + '[ושה]?נמנע(ת|ים|ות)? מ|עוש(ה|ים) לי (רע|כאב|נפיח|גזים|בחיל)'
    + '|' + W + '(בלי|ללא) (מוצרי )?(חלב|בשר|דגים|ביצים|חיטה|עוף|חזיר|פירות ים)|בוטנים|אגוזים|שומשום|סויה|פירות ים';
  var FIRST = new RegExp(A_SRC), STRONG = new RegExp(A_SRC + '|' + B_SRC),
      HEED_SRC = A_SRC + '|' + B_SRC + '|' + D_SRC, HEED = new RegExp(HEED_SRC);
  function rank(x) { return FIRST.test(x) ? 0 : STRONG.test(x) ? 1 : HEED.test(x) ? 2 : 3; }
  /* תשובה לשאלה אחרת, צ׳ק-אין והערות המאמן: סימן חלש נחשב רק כשהוא על אוכל. "רגישה לחלב", "אסור
     לי אגוזים" ו"לא יכולה לאכול ביצים" כן; "רגישות בברך", "נמנעת מסקוואט", "לא אוכלת מסודר",
     "חלבון סויה" ו"עובדת עם בוטנים" לא. */
  var EATS = new RegExp(NOEAT + '(?! ?(מסודר|בבוקר|בצהריים|בערב|בלילה|מאוחר|לפני|אחרי|בין|מספיק|הרבה|טוב|נכון|ארוחת|כמעט|כל))|עוש(ה|ים) לי (רע|כאב|נפיח|גזים|בחיל)|'
    + '(רגיש(ה|ים|ות|ויות)?|נמנע(ת|ים|ות)?|אסור לי( לאכול| לשתות)?|אסור) ?[למ]?-? ?' + FOOD + '|' + W + '(בלי|ללא) (מוצרי )?(חלב|בשר|דגים|ביצים|חיטה|עוף|חזיר|סויה|בוטנים|אגוזים|שומשום|פירות ים)');
  function rankFood(x) { var r = rank(x); return r < 2 ? r : EATS.test(x) ? 2 : 3; }
  /* השורה על דיאטן קליני נדלקת רק כשהמצב נכתב בחיוב. "אין סוכרת, אין לחץ דם" ו"לא בהריון" הן
     מהתשובות הנפוצות בשאלון בריאות, ושורה שנדלקת עליהן מלמדת לדלג עליה. שלילה מבטלת רק כשהיא
     נוגעת למצב עצמו: מילת השלילה, ואחריה עד המילה רק מילות קישור ("אין לי שום", "לא אובחנתי ב",
     "ללא בעיות"). "לא אוכלת בשר בהריון", "לא בכושר ויש לי סוכרת" ו"אין לי בעיות עם הסוכרת" נשארות
     דולקות — כשיש ספק, השורה מופיעה. מבטלים גם: "או" אחרי מצב שנשלל ("אין סוכרת או מחלת כבד"), "לא" או "אין" שסוגרים את
     הפסוקית מיד אחרי המילה ("סוכרת: לא"; "סוכרת לא מאוזנת" נשארת), והריון שעבר ("אחרי ההריון").
     פסוקית: עד פסיק, נקודה, "אבל", "חוץ מ". התשובה עצמה מוצגת בתיבה בכל מקרה. */
  /* שם כללי סוגר את השלילה לפני הריון, ולפני מצב שיש אחריו פרטים: "אין מחלות רקע בהריון שבוע 20",
     "לא עברתי ניתוחים סוכרת מגיל 12" ו"אין בעיות בהריון" נשארות דולקות. מצב שכתוב על בן משפחה
     ("לאבא יש סוכרת", "סוכרת במשפחה") ושתייה ממותקת ("משקאות מסוכרת") לא מדליקים. */
  var CARRY1 = 'לי|לנו|לה|לו|שום|אף|כרגע|עדיין|כיום|ידוע|ידועה|על|אני|סובלת?|סבלתי|חולה|חולת|אובחנתי|אובחנה|אובחן|אצלי|נמצאה?|קיימת?|עברתי|עברה|עבר|הייתי|הייתה|היה|היו|רקע של|של';
  var CARRY2 = CARRY1 + '|בעיות|בעיה|בעיית|מחלות|מחלת|מחלה|היסטוריה|משפחתית|ניתוח|ניתוחי|השתלת|השתלה';
  var NEGW = W + '[וש]?(אין|ללא|בלי|לא(?!\\s+אני)|שלילי|אינני|איני|איננה|אינה|אינו)';
  var NEG1 = new RegExp(NEGW + '(\\s+(' + CARRY1 + '))*\\s*[בלמהוכ]{0,2}$'), NEG2 = new RegExp(NEGW + '(\\s+(' + CARRY2 + '))*\\s*[בלמהוכ]{0,2}$');
  var SURE = /^[א-ת]*\s*(סוג|מגיל|מאז|מאוזנ|מטופל|בטיפול|שבוע|חודש|כבר|\d)/;
  var ORB = /^[א-ת]*\s+או\s*(בעיות|בעיה|בעיית|מחלות|מחלת|מחלה)?\s*[בלמהוכ]{0,2}$/;
  var NEGA = /^[א-ת]*\s*[:?\-–—]?\s*(אין|לא|ללא|שלילי)(\s+(כרגע|עדיין|כיום|רלוונטי|ידוע|ידועה|קיים|קיימת))?\s*$/;
  var PASTP = /(^|[^א-ת])(אחרי|לאחר|לפני|מאז|בעקבות|שלפני|שאחרי)$/;
  var KIN = '(אבא|אמא|אבי|אימי|אמי|סבא|סבתא|ההורים|הוריי|הורים|אחי|אחותי|אח|אחות|דוד|דודה|משפחה)';
  /* …אבל "אני אמא בהריון", "גם לי וגם לאמא יש סוכרת" ו"סוכרת במשפחה וגם אצלי" הם על המתאמנת עצמה. בהריון
     נחשבות קרובות רק מי שיכולות להיות: "אחותי בהריון", "אשתי בהריון". */
  var SELF = /(^|[^א-ת])(ו?גם|ו) ?(לי|אצלי|אני)(?![א-ת])|(^|[^א-ת])(לי|אצלי|אני) ו(גם )?ל?ה?(אבא|אמא|אבי|אמי|אח|סב|הורי)|(^|\s)אני (אמא|אבא|אח|אחות|סבתא|סבא|דוד|דודה)(?![א-ת])/;
  var KINP = /(^|[^א-ת])(אחותי|אשתי|בת הזוג|זוגתי|גיסתי|הבת שלי|בתי|חברה שלי)( שלי)?\s*[בלמהוכ]{0,2}$/;
  var KINB = new RegExp('(משפחתית?|תורשתית?) (של|ל)\\s*$|' + W + '[לשהו]{0,2}' + KIN + '( שלי)?( (יש|חולה|חולים|סובלת?|עם|סוכרתית?))?\\s*[בלמהוכ]{0,2}$');
  var KINA = new RegExp('^[א-ת]*\\s*(סוג \\d\\s*)?(ב|אצל |של |ל)ה?' + KIN + Z);
  var SWEET = /(שתיי?ה|משקה|משקאות|משקאות קלים|קולה|תה|מיץ)\s+[ולה]?מ$/;
  function refers(text) {
    return String(text || '').split(/[.,;!\n()\/]|\s(?:אבל|אך|למעט|חוץ|מלבד|פרט)\s/).some(function (cl) {
      if (new RegExp('כליה (אחת|בודדת)|' + W + '(ללא|בלי) כליה|(תרמתי|נתתי)( [א-ת]+)? כליה').test(cl)) return true;   // "נולדתי ללא כליה אחת"
      var re = new RegExp(R_SRC, 'g'), m, negEnd = -1;
      while ((m = re.exec(cl))) {
        if (!m[0]) { re.lastIndex++; continue; }
        var at = m.index, end = at + m[0].length, before = cl.slice(0, at), after = cl.slice(end), preg = /ריון|חודש/.test(m[0]);
        if (SWEET.test(before)) continue;
        if (preg ? KINP.test(before) : !SELF.test(cl) && (KINB.test(before) || KINA.test(after))) continue;
        if (/^[א-ת]*\s*[:\-–—]?\s*כן([^א-ת]|$)/.test(after)) return true;       // "הריון: כן"
        var neg = NEG1.test(before) || (!preg && !SURE.test(after) && NEG2.test(before)) || (negEnd >= 0 && ORB.test(cl.slice(negEnd, at))) || NEGA.test(after)
          || (/ריון/.test(m[0]) && PASTP.test(before.trim()));
        if (!neg) return true;
        negEnd = end;
      }
      return false;
    });
  }
  var MAXX = 3, MAXN = 3;   // כמה שורות מהשאלון, וכמה שורות מהערות המאמן
  /* טקסט ארוך לא נחתך לפני שבודקים מה כתוב בו (הבודק העצמאי, 31.12.2026: תשובה של
     יותר מ-140 תווים שנגמרה ב"אלרגית לאגוזי מלך וקשיו" הוצגה בלי האלרגיה). סביב כל מילה
     שהתזכורת מחפשת מוצג חלון משלה, עד סוף המשפט, אלרגיה קודם. חלון שלם או כלום: עד v321 כמה
     חלונות צמודים אוחדו לקטע אחד שנחתך באמצע, והאלרגיה שבסופו נעלמה. התיבה כותבת שהטקסט
     קוצר ואיפה הוא מלא. */
  var MAXC = 140, PRE = 30, POST = 90, TAIL = 160, ROOM = 800, CUT = 0;
  function brief(v) {
    var out = v.length <= MAXC ? v : shorter(v);
    if (out !== v) CUT++;   // התיבה תכתוב שטקסט קוצר
    return out;
  }
  function union(list) {   // חלונות שנוגעים זה בזה (עד 15 תווים) הופכים לקטע אחד
    var mg = [];
    list.slice().sort(function (p, q) { return p.s - q.s; }).forEach(function (w) {
      var p = mg[mg.length - 1];
      if (p && w.s <= p.e + 15) p.e = Math.max(p.e, w.e); else mg.push({ s: w.s, e: w.e });
    });
    return mg;
  }
  function shorter(v) {
    var re = new RegExp(HEED_SRC, 'g'), m, wins = [], sp, left = 0;
    while ((m = re.exec(v))) {
      if (!m[0]) { re.lastIndex++; continue; }
      var at = m.index, to = at + m[0].length, s = Math.max(0, at - PRE), e = Math.min(v.length, to + POST);
      if (s > 0) { sp = v.indexOf(' ', s); if (sp > -1 && sp < at) s = sp + 1; }
      if (e < v.length) {
        sp = v.slice(to, to + POST + TAIL).search(/[.;!?]/);
        if (sp > -1) e = to + sp + 1; else { sp = v.lastIndexOf(' ', e); if (sp > to) e = sp; }
      }
      wins.push({ s: s, e: e, r: FIRST.test(m[0]) ? 0 : 1 });
    }
    if (!wins.length) return v.slice(0, MAXC) + '…';   // אין מה לחפש
    var keep = [];
    wins.slice().sort(function (p, q) { return p.r - q.r || p.s - q.s; }).forEach(function (w) {
      var next = keep.concat(w), len = union(next).reduce(function (a, x) { return a + x.e - x.s; }, 0);
      if (keep.length && len > ROOM) { left++; return; }
      keep = next;
    });
    keep = union(keep);
    return (keep[0].s > 0 ? '…' : '') + keep.map(function (w) { return v.slice(w.s, w.e).trim(); }).join(' … ')
      + (left || keep[keep.length - 1].e < v.length ? '…' : '');
  }
  function said(t, k) { var v = plain(((t.intake || {}).answers || {})[k]); return v && !isNone(v) ? v : ''; }
  /* נראית כתשובת "לא" (ולא "אין חוץ מ…", "לא, רק…") */
  var BUT = new RegExp('חוץ מ|מלבד|פרט ל|למעט|' + W + '(רק|אבל|אך)' + Z);
  function looksNo(v) { return /^(אין|לא|ללא|בלי|שום (?=דבר)|כלום)([^א-ת]|$|(?=דבר))/.test(v) && !BUT.test(v); }
  /* שאר השאלון: שורות שהקליטה לא זיהתה (intake.extra — "אלרגיות: בוטנים" נשמרת שם), ותשובות
     שהיא שייכה לשדה אחר ("תוספי תזונה: לא לוקחת. אלרגית לסויה"; שורה חופשית כמו "מתאמנת בחדר
     כושר, אלרגית לאגוזים" נשמרת כמיקום האימון).
     - שורה שלא זוהתה מוצגת כשהיא מזכירה משהו מהרשימות שלמעלה. רוב השורות שם הן כותרות של
       השאלון ותשובות על תוספים, ואלה רק היו מלמדות את המאמן לדלג על התיבה.
     - תשובה לשאלה אחרת (מים, עיסוק, פציעות) מוצגת רק כשכתובים בה אלרגיה, מצב רפואי או סוג
       תזונה, או סימן חלש שהוא על אוכל ("לא לוקחת, אסור לי אגוזים"): "לא שותה מספיק" היא
       תשובה רגילה לשאלה על מים.
     - הסדר: אלרגיה, אחריה מצב רפואי וסוג תזונה, אחריהם הסימנים החלשים, ובסוף שורה שרק
       הכותרת שלה מזכירה אלרגיה והתשובה נראית כמו "לא" ("אלרגיות: לא משהו רציני").
       כך שלוש תשובות "אין" בניסוח לא מוכר לא דוחקות את "צליאק מאובחן" החוצה.
     - אותה שורה פעמיים נספרת פעם אחת. */
  var POSQ = /(אוכלת?|אוכלים) (את )?הכו?ל|(^|[^א-ת])(את|אתה|הינך|הנך|אני|מרגישה?) בריאה?(?![א-ת])|^בריאה?$|הכו?ל (תקין|בסדר)/;
  function extras(t) {
    var k = t.intake || {}, ans = k.answers || {}, hit = [], seen = {}, all = [], stored = [plain(t.goal)];
    var he = (window.EBIntake && window.EBIntake.labels) || {};
    function put(lab, val, r) {
      var key = (lab + ':' + val).replace(/[\s.,;:!]+/g, ' ').trim();
      if (seen[key]) return; seen[key] = 1;
      all.push(lab + ' ' + val);
      hit.push({ l: lab, v: val, r: r, i: hit.length });
    }
    /* תשובה לשאלה על מחלות מוצגת גם כשהמילה עצמה לא ברשימה: "האם יש מחלות? לופוס" */
    var ILL = /מחל(ה|ות)(?! ?(ב|של ה)?משפח)|בעי(ה|ות|יה) (רפואי|בריאות)|רקע רפואי|אבחנה/;
    function add(label, raw, other) {
      var lab = plain(label), val = plain(raw), rv, rl, r;
      /* "האם את בריאה? לא", "אוכלת הכול? לא": כאן דווקא "לא" הוא מה שצריך לראות */
      if (lab && POSQ.test(lab) && !/יש|מחל|בעי|סובל|אלרג|רגיש|תרופ/.test(lab) && /^לא(?![א-ת])/.test(val)) return put(lab, val, Math.min(rank(val), 1));
      if (!val || isNone(val) || (WHEN.test(lab) && /חודש/.test(val) && !/ריון/.test(val) && rank(val.replace(/חודש/g, '')) > 2)) return;
      if (other) { r = rankFood(val); if (r > 2) return; return put(lab, val, r); }
      rv = rank(val); rl = !lab ? 3 : ILL.test(lab) ? Math.min(2, rank(lab)) : rank(lab);
      if (looksNo(val)) { if (rv < 3) r = rv; else if (rl < 3) r = 4; else return; }
      else { r = Math.min(rv, rl); if (r > 2) return; }
      put(lab, val, r);
    }
    Object.keys(ans).forEach(function (key) { stored.push(plain(ans[key])); if (key !== 'diet' && key !== 'medical') add(he[key] || key, ans[key], true); });
    add('מטרה', t.goal, true);
    (k.extra || []).forEach(function (u) { if (!u) return; stored.push(plain(u.label) + ' ' + plain(u.value)); add(u.label, u.value, false); });
    /* הטקסט המקורי (intake.raw, מ-v322): מה שכתוב בו והפענוח לא שמר בשום תשובה */
    stored = stored.join('\n');
    String(typeof k.raw === 'string' ? k.raw : '').split(/[\n|]+/).forEach(function (line) {
      /* אותה חלוקה לשאלה ולתשובה כמו בקליטת השאלון, כדי שרשימת הדוגמאות של הטופס לא תיחשב תשובה */
      var x = plain(line), sp = window.EBIntake && window.EBIntake.split ? window.EBIntake.split(x) : null, c = sp ? -1 : x.search(/[:;?]/);
      if (sp) x = sp.line;   // בלי "[12.10, 18:23] דנה:" של וואטסאפ
      var lab = sp ? sp.label : c > -1 ? x.slice(0, c) : '', val = (sp ? sp.raw : x.slice(c + 1)).replace(/^\s*\([^)]*\/[^)]*\)\s*/, '').trim(), r, m, re = new RegExp(HEED_SRC, 'g'), miss = false;
      if (sp && sp.q && !val && /(^|[^א-ת])(לי|אני)(?![א-ת])/.test(lab)) { val = lab; lab = ''; }   // "יש לי צליאק מאובחן?" היא תשובה בצורת שאלה
      if (!val || isNone(val)) return;
      r = lab && rank(lab) > 1 ? rankFood(val) : rank(val); if (r > 2) return;
      while ((m = re.exec(val))) {
        if (!m[0]) { re.lastIndex++; continue; }
        if (stored.indexOf(m[0].replace(/^[^א-תA-Za-z]+|[^א-תA-Za-z]+$/g, '')) < 0) miss = true;
      }
      if (miss) put('בטקסט המקורי', x, r);
    });
    hit.sort(function (p, q) { return p.r - q.r || p.i - q.i; });
    /* שלוש שורות, ואלרגיות עד שש: שורה על אלרגיה לא נשארת מאחורי "ועוד שורות" בגלל שתי אחרות */
    var n = Math.max(MAXX, Math.min(6, hit.filter(function (o) { return o.r === 0; }).length));
    return { lines: hit.slice(0, n).map(function (o) { return (o.l ? brief(o.l) + ': ' : '') + brief(o.v); }), more: Math.max(0, hit.length - n), all: all.join('\n') };
  }
  /* שורות מדורגות, עד max, ואחריהן כמה נשארו בכרטיס */
  function topLines(list, max) {
    list = list.map(function (x, i) { return { x: x, r: rank(x), i: i }; }).sort(function (p, q) { return p.r - q.r || p.i - q.i; });
    var more = list.length - max;
    return list.slice(0, max).map(function (o) { return brief(o.x); }).join(' · ')
      + (more > 0 ? ' · ועוד ' + (more === 1 ? 'שורה אחת' : more + ' שורות') + ' בכרטיס' : '');
  }
  /* הערות הבריאות שבכרטיס המתאמן ("מגבלות, פציעות, תרופות"). קליטת השאלון ממלאת
     אותן בהעתק של שלוש תשובות (intake.js): הרקע הרפואי כבר מוצג כאן, ופציעות
     וכאבים במאמץ לא נוגעים לתפריט — העתק מדויק שלהן לא מוצג שוב. כל שורה שהמאמן
     שינה או הוסיף מוצגת כמו שהיא, מקוצרת בנפרד: הערה ארוכה על פציעה חתכה את
     "אלרגיה לבוטנים" שנכתבה אחריה. שורה על אלרגיה או רגישות עולה ראשונה. */
  function coachNote(t) {
    var raw = t.healthNote || (typeof t.health === 'string' ? t.health : '');
    if (typeof raw !== 'string' || !raw.trim()) return { text: '', all: '' };
    var a = (t.intake || {}).answers || {};
    var copied = [a.medical && 'רקע רפואי: ' + plain(a.medical), a.injuries && 'פציעות: ' + plain(a.injuries),
                  a.pain && 'כאבים במאמץ: ' + plain(a.pain)].filter(Boolean);
    var keep = raw.split(/\n+/).map(plain).filter(function (x) { return x && copied.indexOf(x) < 0 && !isNone(x); });
    return { text: topLines(keep, MAXN), all: keep.join('\n') };
  }
  /* ההערות הכלליות של המאמן על המתאמן (t.notes) הן לא על תזונה, ולכן מוצגת מהן רק שורה
     שכתובים בה אלרגיה, מצב רפואי, סוג תזונה או מה לא לאכול: "אלרגית לאגוזים" שנרשמה שם אחרי
     שיחת טלפון. */
  function coachJot(t) {
    if (typeof t.notes !== 'string' || !t.notes.trim()) return { text: '', all: '' };
    var keep = t.notes.split(/\n+/).map(plain).filter(function (x) { return x && !isNone(x) && rankFood(x) < 3; });
    return { text: topLines(keep, 2), all: keep.join('\n') };
  }
  /* מה שהמתאמן כתב בעצמו אחרי השאלון, ועד v321 לא נקרא כאן: ההערה שבהצהרת הבריאות שעליה הוא
     חתם, והטקסט החופשי של הצ׳ק-אין החודשי. ההערה בהצהרה היא על בריאות ומוצגת כמו שהיא;
     מהצ׳ק-אין ("החודש היה עמוס") רק שורה על אלרגיה, מצב רפואי או אוכל, מהחדש לישן. */
  function declared(t) {
    var n = t.health && typeof t.health === 'object' ? t.health.notes : '';
    if (typeof n !== 'string' || !n.trim()) return { text: '', all: '' };
    var keep = n.split(/\n+/).map(plain).filter(function (x) { return x && !isNone(x); });
    return { text: topLines(keep, MAXN), all: keep.join('\n') };
  }
  function monthly(t) {
    var keep = [];
    (Array.isArray(t.checkins) ? t.checkins : []).filter(Boolean).slice().sort(function (a, b) { return String(b.month).localeCompare(String(a.month)); }).forEach(function (c) {
      [c.note, c.painNote].forEach(function (n) {
        String(typeof n === 'string' ? n : '').split(/\n+/).map(plain).forEach(function (x) { if (x && !isNone(x) && rankFood(x) < 3 && keep.indexOf(x) < 0) keep.push(x); });
      });
    });
    return { text: topLines(keep, 2), all: keep.join('\n') };
  }

  function scaled(m) { return scaledAt(m, ST.scale); }
  /* החלון שלנו פתוח כרגע? והאם "להחליף את הארוחות" מסומן בו */
  function box() { return document.querySelector('#modal .mb[data-mn]'); }
  function live() { var mk = document.getElementById('mask'); return !!(box() && mk && mk.classList.contains('on')); }
  function ticked() { var rep = document.getElementById('mn_replace'); return !!(rep && rep.checked); }
  /* מצייר את החלון. בפתיחה (fresh) הוא נפתח מחדש ומתחיל מלמעלה; ב"החלפה" וב"הצעה
     אחרת" רק התוכן מתחלף, והגלילה נשארת איפה שהמאמן היה. עד v317 כל לחיצה פתחה
     את החלון מחדש: הסימון "להחליף את הארוחות" נמחק (ו"הוספה" הכפילה את התפריט),
     ובטלפון המסך קפץ. תיבת הסימון נכנסת אחרי openModal ולא דרכו: openModal ממקד
     את השדה הראשון (בטלפון זה גלל לתחתית) ומוסיף "שחזור", שאין לו כאן מה לשחזר. */
  function paint(fresh) {
    var t = tById(ST.tid), D = (window.EBMetrics && EBMetrics.DIETS) || {};
    var was = live();
    if (was && !fresh) ST.replace = ticked();
    var ms = list(), rows = '';
    var T = { k: 0, p: 0, c: 0, f: 0 };
    ms.forEach(function (m, j) {
      var c = EBLib.calc(scaled(m)).total;
      /* הסיכום בראש החלון הוא סכום המספרים שכתובים ליד הארוחות — אלה שנשמרים */
      T.k += Math.round(c.k); T.p += Math.round(c.p); T.c += Math.round(c.c); T.f += Math.round(c.f);
      rows += '<div class="line-item" style="align-items:flex-start;gap:10px">'
        + '<div style="flex:1;min-width:0"><div class="muted" style="font-size:11.5px">' + esc(ST.slots[j][0]) + '</div>'
        + '<div style="font-weight:700;font-size:14px;line-height:1.35">' + esc(m.name) + '</div>'
        + '<div class="muted" style="font-size:12px">' + Math.round(c.k) + ' קק״ל · חלבון ' + Math.round(c.p)
        + ' · פחמימה ' + Math.round(c.c) + ' · שומן ' + Math.round(c.f) + '</div></div>'
        + (others(j) ? '<button class="btn sm ghost" style="flex:none" onclick="EBMenu.swap(' + j + ')">החלפה</button>' : '') + '</div>';
    });
    var tg = ST.target;
    var cell = function (l, v, g, u) {
      var off = g ? Math.round((v - g) / g * 100) : 0;
      /* יעד שלא קיים (מתאמן בלי חישוב, שהמאמן הקליד לו רק קלוריות): מציגים רק כמה יש */
      return '<div style="flex:1;min-width:70px"><div style="font-family:Heebo;font-weight:700;font-size:17px;white-space:nowrap">' + Math.round(v)
        + '<span class="muted" style="font-size:11px;font-weight:400">' + (g ? ' / ' + Math.round(g) : '') + u + '</span></div>'
        + '<div class="muted" style="font-size:11px">' + l + (Math.abs(off) > 10 ? ' · <span dir="ltr" style="color:var(--cop);unicode-bidi:isolate">' + (off > 0 ? '+' : '') + off + '%</span>' : '') + '</div></div>';
    };
    var title = (ST.key ? D[ST.key].he : 'תפריט רגיל') + (ST.refeed ? ' · יום טעינה' : '');
    /* היום שעל המסך רחוק מהיעד ביותר מ-5%: כמה חסר או עודף, למה, ומה עושים.
       · המנות כבר בקצה המותר — אין לאן להגדיל או להקטין.
       · המנות לא בקצה — העיגול ל-5 גרם הזיז את הסכום (קורה בעיקר בקיטו, עם הרבה
         מרכיבים של 10–30 גרם).
       כשיש במאגרים יום שמגיע ליעד, "הצעה אחרת" מביאה אותו. כשאין, ומנות בקצה —
       רק ארוחה נוספת או ארוחה פחות יסגרו את הפער. "אין" נכתב רק כשזה ודאי: עברנו
       על כל הצירופים (דיאטות), או שגם המנות שבקצה לא מגיעות ליעד (never). בתפריט
       רגיל דוגמים, ושם כתוב "לא נמצא" ו"הצעה אחרת" מחפשת שוב. */
    var miss = Math.abs(T.k - tg.kcal), under = T.k < tg.kcal, note = '';
    var up = ST.scale >= HI - 0.001 && under, down = ST.scale <= LO + 0.001 && !under;
    if (miss > LAND * tg.kcal) {
      var by = Math.round(miss / 10) * 10;
      note = (up ? 'גם במנות הכי גדולות (פי ' + HI + ') חסרות כ-' + by + ' קק״ל ליעד'
            : down ? 'גם במנות הכי קטנות (פי ' + LO + ') יש כ-' + by + ' קק״ל מעל היעד'
            : 'אחרי עיגול הגרמים היום הזה יוצא כ-' + by + ' קק״ל ' + (under ? 'מתחת ליעד' : 'מעל היעד'))
        + (ST.reach ? '. ״הצעה אחרת״ תביא יום שמגיע ליעד.'
          : (ST.sure ? ', ואין כאן יום שמגיע אליו.' : ', ולא נמצא כאן יום שמגיע אליו. ״הצעה אחרת״ מחפשת שוב.') + (up ? ' אחרי ״הוספה לתפריט״ אפשר להוסיף עוד ארוחה מ״ספריית ארוחות״.' : down ? ' אחרי ״הוספה לתפריט״ אפשר למחוק ארוחה אחת.' : ''));
    }
    /* יעדים שהוקלדו ביד ולא מסתדרים זה עם זה (targets.js): התפריט נבנה לקלוריות, ולכן
       החלבון, הפחמימה והשומן לא יכולים לצאת כולם על היעד. המאמן צריך לדעת למה. ביום טעינה
       הפחמימה והשומן הם של הטעינה, ושם ההשוואה הזאת לא נכונה. */
    var gapT = !ST.refeed && window.EBTargets && EBTargets.mismatch ? EBTargets.mismatch(t) : null;
    var mix = gapT ? '<div data-mn-mix style="font-size:12.5px;line-height:1.5;margin-bottom:6px;color:var(--cop)">' + esc(EBTargets.gapHead ? EBTargets.gapHead(t) : 'היעדים שהוקלדו ביד לא מסתדרים') + ': '
      + esc(EBTargets.gapText(gapT)) + '. התפריט נבנה ליעד הקלוריות, ולכן החלבון, הפחמימה והשומן לא יצאו כולם על היעד.</div>' : '';
    CUT = 0;
    var lim = said(t, 'diet'), med = said(t, 'medical'), ex = extras(t), more = ex.lines, mine = coachNote(t), jot = coachJot(t), sign = declared(t), month = monthly(t);
    var asked = lim || med || more.length;
    /* הכלל של העסק: במצבים האלה את התפריט קובע דיאטן קליני או רופא. החלון לא חוסם, הוא מזכיר. */
    var refer = refers([lim, med, ex.all, mine.all, jot.all, sign.all, month.all].join('\n'));
    var heed = asked || mine.text || jot.text || sign.text || month.text
      ? '<div data-mn-heed style="font-size:12.5px;line-height:1.5;margin-bottom:10px;padding:8px 10px;border:1px solid var(--line);border-inline-start:3px solid var(--cop);border-radius:10px">'
        + '<b>' + (asked ? 'מהשאלון של המתאמן' : 'מהכרטיס של המתאמן') + '</b>'
        + (lim ? '<div>תזונה ומגבלות: ' + esc(brief(lim)) + '</div>' : '')
        + (med ? '<div>רקע רפואי: ' + esc(brief(med)) + '</div>' : '')
        + more.map(function (x) { return '<div>' + esc(x) + '</div>'; }).join('')
        + (ex.more ? '<div class="muted" data-mn-heed-more style="font-size:12px">' + (ex.more === 1 ? 'ועוד שורה אחת כזאת' : 'ועוד ' + ex.more + ' שורות כאלה')
            + ' בשאלון (כרטיס המתאמן ← מנהלה ← שאלון).</div>' : '')
        + (sign.text ? '<div>הערה בהצהרת הבריאות: ' + esc(sign.text) + '</div>' : '')
        + (month.text ? '<div>בצ׳ק-אין החודשי: ' + esc(month.text) + '</div>' : '')
        + (mine.text ? '<div>הערות בריאות בכרטיס: ' + esc(mine.text) + '</div>' : '')
        + (jot.text ? '<div>הערות המאמן בכרטיס: ' + esc(jot.text) + '</div>' : '')
        + (refer ? '<div data-mn-refer style="margin-top:3px">הריון, סוכרת, מחלת כליות או כבד, הפרעת אכילה וניתוח בריאטרי: במצבים כאלה את התפריט קובע דיאטן קליני או רופא.</div>' : '')
        + (CUT ? '<div class="muted" data-mn-heed-cut style="font-size:12px">טקסט ארוך מוצג כאן מקוצר. הנוסח המלא בכרטיס המתאמן.</div>' : '')
        + '<div class="muted" style="font-size:12px;margin-top:2px">התפריט האוטומטי לא מסנן לפי זה. לעבור על הארוחות לפני ההוספה.</div></div>'
      : '';
    var hasMeals = (t.meals || []).length;
    var body = (ST.key === 'keto_cyc'
          ? '<div class="row" style="gap:6px;margin-bottom:10px">'
            + '<button class="btn sm ' + (ST.refeed ? 'ghost' : '') + '" onclick="EBMenu.open(\'' + ST.tid + '\',false)">יום קיטו</button>'
            + '<button class="btn sm ' + (ST.refeed ? '' : 'ghost') + '" onclick="EBMenu.open(\'' + ST.tid + '\',true)">יום טעינה</button></div>' : '')
      + heed
      + '<div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:10px">'
      + cell('קלוריות', T.k, tg.kcal, '') + cell('חלבון', T.p, tg.protein, ' ג׳') + cell('פחמימה', T.c, tg.carbs, ' ג׳') + cell('שומן', T.f, tg.fat, ' ג׳')
      + '</div>'
      + (ST.added ? '<div class="muted" data-mn-more style="font-size:12px;margin-bottom:6px">' + ms.length
          + ' ארוחות ביום, כדי להגיע ליעד בלי מנות גדולות מדי.</div>' : '')
      + (Math.abs(ST.scale - 1) > 0.04 ? '<div class="muted" style="font-size:12px;margin-bottom:6px">המנות ' + (ST.scale > 1 ? 'הוגדלו' : 'הוקטנו')
          + ' פי ' + (Math.round(ST.scale * 100) / 100) + (up ? ' — זה המקסימום.' : down ? ' — זה המינימום.' : note ? '.' : ' כדי להגיע ליעד הקלוריות.')
          + ' הגרמים בתפריט כבר מעודכנים.</div>' : '')
      + (note ? '<div data-mn-gap style="font-size:12.5px;margin-bottom:6px;color:var(--cop)">' + note + '</div>' : '')
      + mix
      + (/^keto/.test(ST.key) && !ST.refeed ? '<div class="muted" style="font-size:12px;margin-bottom:6px">הפחמימה כאן כוללת את הסיבים מהירקות — הפחמימה הנטו נמוכה יותר.</div>' : '')
      + rows
      + (hasMeals ? '<label style="display:block;margin-top:12px;font-size:13px"><input type="checkbox" id="mn_replace"' + (ST.replace ? ' checked' : '') + '> '
          + (hasMeals === 1 ? 'להחליף את הארוחה שכבר בתפריט' : 'להחליף את ' + hasMeals + ' הארוחות שכבר בתפריט') + '</label>' : '');
    var mb = was && !fresh ? box() : null, top = mb ? mb.scrollTop : 0;
    if (!mb) {
      openModal('<div class="mh"><h3></h3><button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb" data-mn></div>'
        + '<div class="mf"><button class="btn" onclick="EBMenu.apply()">הוספה לתפריט</button>'
        + '<button class="btn ghost" onclick="EBMenu.again()">הצעה אחרת</button>'
        + '<button class="btn ghost" onclick="closeModal()">סגירה</button></div>', true);
      mb = box();
    }
    document.querySelector('#modal .mh h3').textContent = 'תפריט אוטומטי · ' + title;
    mb.innerHTML = body;
    mb.scrollTop = top;
  }
  function apply() {
    if (!ST || !live()) return;   // החלון סגור: לא מוסיפים שוב את אותו יום
    if (gone()) return;
    var t = tById(ST.tid);
    if (ticked()) t.meals = [];
    t.meals = t.meals || [];
    var tag = ST.refeed ? ' (יום טעינה)' : '';
    list().forEach(function (m, j) {
      var items = scaled(m), c = EBLib.calc(items).total;
      t.meals.push({
        id: Math.random().toString(36).slice(2, 10),
        libId: m.id, name: m.name + tag, type: m.type,
        desc: [ST.slots[j][0], m.note || ''].filter(Boolean).join(' · '),
        items: items,
        kcal: String(Math.round(c.k)), protein: String(Math.round(c.p)),
        carbs: String(Math.round(c.c)), fat: String(Math.round(c.f))
      });
    });
    save(); closeModal(); render();
    toast(list().length + ' ארוחות נוספו לתפריט');
  }

  window.EBMenu = { open: open, swap: swap, again: again, apply: apply, PLANS: PLANS, daily: daily };
})();
