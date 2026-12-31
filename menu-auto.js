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

   כל משבצת אפשר להחליף בלחיצה, ושום דבר לא נכנס לתפריט עד "הוספה".
   הגרמים מעוגלים ל-5 — אף אחד לא שוקל 37 גרם אורז.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['menuAuto'] = 'v319';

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
     pick: [i...], scale, target, reach: יש יום שמגיע ליעד, shown: ימים שכבר הוצגו,
     seen: מה כל משבצת כבר הראתה, replace: "להחליף את הארוחות שכבר בתפריט" מסומן } */
  var ST = null;

  function r5(g) { return Math.max(5, Math.round(g / 5) * 5); }
  /* ארוחות שהספרייה עצמה מסמנת כ"לא לכל יום": ארוחה חופשית, פעם בשבוע, מדי פעם,
     ארוחת שבת, סוף שבוע, צ׳יט. התפריט הוא מה שהמתאמן אוכל כל יום, אז הן לא נכנסות אליו
     לבד — המאמן יכול להוסיף אותן ידנית מהספרייה. הרשימה המלאה נעולה בבדיקה
     (tests/menu-auto.test.js): הערה חדשה שמכניסה או מוציאה ארוחה תיעצר שם. */
  var RARE = /ארוחה חופשית|(פעם|פעמיים) בשבוע|לא ל?כל יום|מי?די פעם|ארוחת שבת|סוף שבוע|צ[׳']יט/;
  function daily(m) { return !RARE.test(m.name + ' ' + (m.note || '')); }
  function mealsOf(pool) {
    return EBLib.MEALS.filter(function (m) {
      if (EBLib.kosherOf(m) !== 'ok' || !daily(m)) return false;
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
    var n = pools.length, res = [], seen = {}, total = 1;
    pools.forEach(function (p) { total *= p.length; });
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
    var exact = total <= ALL;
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
    var t = tById(tid); if (!t) return;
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
    ST = { tid: tid, key: key, refeed: !!refeed, slots: L.slots, added: L.added, pools: L.pools, pick: b.pick, scale: b.s, target: tg, reach: b.reach, shown: {}, seen: {}, replace: keep, lands: [], landKeys: {} };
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
    rescale(); paint();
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
    if (gone()) return;
    var b = best(ST.pools, ST.target, ST.shown, ST.lands); learn(b);
    if (b && b.same) {   // כל הימים שמגיעים ליעד כבר הוצגו: מתחילים את הסבב מחדש
      var cur = ST.pick.join(','); ST.shown = {}; ST.shown[cur] = 1;
      b = best(ST.pools, ST.target, ST.shown, ST.lands); learn(b);
      if (b && b.same) {
        /* ההערה בחלון לא תמשיך להבטיח ש"הצעה אחרת" תביא יום שמגיע ליעד כשאין כזה */
        if (ST.reach !== b.reach) { ST.reach = b.reach; paint(); }
        toast('אין כאן יום אחר שקרוב ליעד כמו זה. אפשר להחליף ארוחה ב״החלפה״'); return;
      }
    }
    if (b) { ST.pick = b.pick; ST.scale = b.s; ST.reach = b.reach; ST.shown[b.key] = 1; ST.seen = {}; rescale(); }
    paint();
  }

  /* מה שהמתאמן כתב בשאלון על תזונה ומגבלות ועל רקע רפואי. התפריט האוטומטי לא מסנן
     לפי זה (אלרגיה, צמחונות, מחלה), לכן המילים שלו מוצגות מעל הארוחות, שהמאמן יראה
     אותן לפני "הוספה". בלי פרשנות: תשובה ריקה או "אין" פשוט לא מוצגת, וכל השאר
     מוצג כמו שנכתב. */
  var NONE = /^(אין|לא|ללא|-|כלום|שום דבר|הכל|אין לי|(אין|ללא) מגבלות( תזונתיות)?( בכלל)?|אוכלת? הכל|(אין|ללא) בעיות( רפואיות)?|בריאה?( לחלוטין)?)$/;
  function clip(raw) {
    if (typeof raw !== 'string' && typeof raw !== 'number') return '';   // רק מה שנכתב כטקסט
    var v = String(raw).replace(/\s+/g, ' ').trim();
    if (!v || NONE.test(v.replace(/[.!]+$/, ''))) return '';
    return v.length > 140 ? v.slice(0, 140) + '…' : v;
  }
  function said(t, k) { return clip(((t.intake || {}).answers || {})[k]); }
  /* שורות מהשאלון שהקליטה לא זיהתה (intake.extra): "אלרגיות: בוטנים" נשמרת שם ולא
     בתשובת התזונה. מציגים רק שורה שמזכירה אלרגיה, רגישות, סוג תזונה, מחלה שנוגעת
     לאוכל או תרופות — רוב השורות שם הן כותרות של השאלון ("תזונה, אורח חיים
     והתאוששות") ותשובות על תוספים, ואלה רק היו מלמדות את המאמן לדלג על התיבה.
     "רגיש" בתחילת מילה בלבד, כדי ש"מרגיש טוב" לא ייחשב רגישות. */
  var HEED = /אלרג|(^|[\s,.;:(\-])[הובלש]{0,2}רגיש|סביל|צליאק|גלוטן|לקטוז|צמחונ|טבעונ|כשרות|סוכרת|תרופ/;
  function extras(t) {
    var out = [];
    (((t.intake || {}).extra) || []).forEach(function (u) {
      if (!u || out.length >= 3) return;
      var label = clip(u.label), value = clip(u.value);
      if (!value || !HEED.test(label + ' ' + value)) return;
      out.push((label ? (label.length > 40 ? label.slice(0, 40) + '…' : label) + ': ' : '') + value);
    });
    return out;
  }
  /* הערות הבריאות שבכרטיס המתאמן ("מגבלות, פציעות, תרופות"). קליטת השאלון ממלאת
     אותן בהעתק של שלוש תשובות (intake.js): הרקע הרפואי כבר מוצג כאן, ופציעות
     וכאבים במאמץ לא נוגעים לתפריט — העתק מדויק שלהן לא מוצג שוב. כל שורה שהמאמן
     שינה או הוסיף מוצגת כמו שהיא. */
  function coachNote(t) {
    var raw = t.healthNote || (typeof t.health === 'string' ? t.health : '');
    if (typeof raw !== 'string' || !raw.trim()) return '';
    var a = (t.intake || {}).answers || {};
    var one = function (x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); };
    var copied = [a.medical && 'רקע רפואי: ' + one(a.medical), a.injuries && 'פציעות: ' + one(a.injuries),
                  a.pain && 'כאבים במאמץ: ' + one(a.pain)].filter(Boolean);
    var keep = raw.split(/\n+/).map(one).filter(function (x) { return x && copied.indexOf(x) < 0; });
    return clip(keep.join(' · '));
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
       רק ארוחה נוספת או ארוחה פחות יסגרו את הפער. */
    var miss = Math.abs(T.k - tg.kcal), under = T.k < tg.kcal, note = '';
    var up = ST.scale >= HI - 0.001 && under, down = ST.scale <= LO + 0.001 && !under;
    if (miss > LAND * tg.kcal) {
      var by = Math.round(miss / 10) * 10;
      note = (up ? 'גם במנות הכי גדולות (פי ' + HI + ') חסרות כ-' + by + ' קק״ל ליעד'
            : down ? 'גם במנות הכי קטנות (פי ' + LO + ') יש כ-' + by + ' קק״ל מעל היעד'
            : 'אחרי עיגול הגרמים היום הזה יוצא כ-' + by + ' קק״ל ' + (under ? 'מתחת ליעד' : 'מעל היעד'))
        + (ST.reach ? '. ״הצעה אחרת״ תביא יום שמגיע ליעד' + (up || down ? '; אפשר גם ״החלפה״ לארוחה ' + (up ? 'גדולה' : 'קטנה') + ' יותר.' : '.')
          : ', ואין כאן יום שמגיע אליו.' + (up ? ' אחרי ״הוספה לתפריט״ אפשר להוסיף עוד ארוחה מ״ספריית ארוחות״.' : down ? ' אחרי ״הוספה לתפריט״ אפשר למחוק ארוחה אחת.' : ''));
    }
    /* יעדים שהוקלדו ביד ולא מסתדרים זה עם זה (targets.js): התפריט נבנה לקלוריות, ולכן
       החלבון, הפחמימה והשומן לא יכולים לצאת כולם על היעד. המאמן צריך לדעת למה. ביום טעינה
       הפחמימה והשומן הם של הטעינה, ושם ההשוואה הזאת לא נכונה. */
    var gapT = !ST.refeed && window.EBTargets && EBTargets.mismatch ? EBTargets.mismatch(t) : null;
    var mix = gapT ? '<div data-mn-mix style="font-size:12.5px;line-height:1.5;margin-bottom:6px;color:var(--cop)">היעדים שהוקלדו ביד לא מסתדרים: '
      + esc(EBTargets.gapText(gapT)) + '. התפריט נבנה ליעד הקלוריות, ולכן החלבון, הפחמימה והשומן לא יצאו כולם על היעד.</div>' : '';
    var lim = said(t, 'diet'), med = said(t, 'medical'), more = extras(t), mine = coachNote(t);
    var asked = lim || med || more.length;
    var heed = asked || mine
      ? '<div data-mn-heed style="font-size:12.5px;line-height:1.5;margin-bottom:10px;padding:8px 10px;border:1px solid var(--line);border-inline-start:3px solid var(--cop);border-radius:10px">'
        + '<b>' + (asked ? 'מהשאלון של המתאמן' : 'מהכרטיס של המתאמן') + '</b>'
        + (lim ? '<div>תזונה ומגבלות: ' + esc(lim) + '</div>' : '')
        + (med ? '<div>רקע רפואי: ' + esc(med) + '</div>' : '')
        + more.map(function (x) { return '<div>' + esc(x) + '</div>'; }).join('')
        + (mine ? '<div>הערות בריאות בכרטיס: ' + esc(mine) + '</div>' : '')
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

  window.EBMenu = { open: open, swap: swap, again: again, apply: apply, PLANS: PLANS };
})();
