/* =====================================================================
   E.B FIT — רישום אוכל בכתיבה או בהכתבה, בדף המתאמן
   ---------------------------------------------------------------------
   "150 גרם חזה עוף, כוס אורז וסלט" הופך לרשימה עם גרמים, קלוריות,
   חלבון, פחמימות ושומן. הכול מחושב בטלפון: הטקסט לא נשלח לשום מקום,
   אין מפתח ואין עלות. ההכתבה היא המיקרופון של מקלדת הטלפון.

   הכללים:
   · שום דבר לא נעלם בשקט. מאכל שלא נמצא מופיע ברשימה בלי מספר, ומילים
     שלא הובנו נכתבות מתחת.
   · כמות שלא נכתבה היא "מנה רגילה", וזה כתוב ליד השורה.
   · כלום לא נרשם ליום לפני "אכלתי, להוסיף להיום".

   הערכים: EBLib.DB (400 מוצרים) + food-data.js (מאכלים חסרים, משקל של
   כוס/כף/פרוסה/יחידה ושמות יומיומיים).
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['mealText'] = 'v315';

  /* ---------- מילים ---------- */
  var FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u0591-\u05C7\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/[׳'`"״’‘“”]/g, '')
      .replace(/[\-־–—_()\[\]*:!?]/g, ' ')
      .replace(/[ךםןףץ]/g, function (c) { return FINAL[c]; })
      .replace(/\s+/g, ' ').trim();
  }
  function set() { var o = {}; norm([].join.call(arguments, ' ').replace(/,/g, ' ')).split(' ').forEach(function (w) { o[w] = 1; }); return o; }
  function phrase(s) { return norm(s).replace(/,/g, ' ').replace(/\s+/g, ' ').trim(); }
  function has(o, w) { return Object.prototype.hasOwnProperty.call(o, w); }

  /* צורת בסיס גסה: ביצה/ביצים/ביצת, פיתה/פיתות, לחמניה/לחמנייה */
  function canon(w) {
    if (w.length < 4 || /\d/.test(w)) return w;
    var m = /^(.{3,}?)(יות|ייה|יית|יה|יימ|ימ|ות|ה|ת|י)$/.exec(w);
    return m ? m[1] : w;
  }
  /* אילו סיומות יכולות להיות אותה מילה: ביצה/ביצת/ביצים, תמר/תמרים, לחמניה/לחמניות. "בקר" ו"בקרה" לא */
  var ENDS = [/^(ימ|ות|)$/, /^(ה|ת|ות|ימ|י)$/, /^(יה|ייה|ית|יית|יות)$/, /^(י|ימ|יימ)$/];
  function kin(a, b) {
    a = a.split(' '); b = b.split(' ');
    return a.length === b.length && a.every(function (x, i) {
      if (x === b[i]) return true; var c = canon(x), p = x.slice(c.length), q = b[i].slice(c.length);
      return ENDS.some(function (e) { return e.test(p) && e.test(q); }) || (x.length > 5 && /^(י|)$/.test(p) && /^(י|)$/.test(q)) || (x.length > 4 && /^(י|ה|ת)$/.test(p) && !q && /^(פיצ|פסט)/.test(c));
    });
  }
  /* איך זה נשמע: ת=ט, כ=ק, ע=א, ווי"ו ויו"ד כפולות. ושלד בלי אהו"י */
  var SND = { 'ת': 'ט', 'כ': 'ק', 'ע': 'א' };
  function snd(w) { return w.replace(/[תכע]/g, function (c) { return SND[c]; }).replace(/וו/g, 'ו').replace(/יי/g, 'י'); }
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var p = [], q, i, j, pp = null; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      q = [i]; var lo = i;
      for (j = 1; j <= b.length; j++) {
        q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) q[j] = Math.min(q[j], pp[j - 2] + 1);
        lo = Math.min(lo, q[j]);
      }
      if (lo > max) return max + 1;
      pp = p; p = q;
    }
    return p[b.length];
  }

  /* ---------- מספרים ---------- */
  var ONES = {}, TENS = {}, FRAC = {};
  function fill(o, rows) { rows.forEach(function (r) { norm(r[0]).split(' ').forEach(function (w) { o[w] = r[1]; }); }); }
  fill(ONES, [['אחד אחת', 1], ['שני שתי שניים שתיים שנים שתים', 2], ['שלוש שלושה שלושת', 3], ['ארבע ארבעה ארבעת', 4], ['חמש חמישה חמישת חמשת', 5], ['שש שישה ששה', 6], ['שבע שבעה', 7], ['שמונה', 8], ['תשע תשעה', 9]]);
  fill(TENS, [['עשר עשרה', 10], ['עשרים', 20], ['שלושים', 30], ['ארבעים', 40], ['חמישים', 50], ['שישים ששים', 60], ['שבעים', 70], ['שמונים', 80], ['תשעים', 90]]);
  fill(FRAC, [['חצי מחצית', 0.5], ['רבע', 0.25], ['שליש', 1 / 3]]);
  var HUND = norm('מאה'), HUND2 = set('מאתיים מאתים'), HUNDS = norm('מאות'), THOU = norm('אלף'), QUARTERS = set('רבעי רבעים'), THIRDS = set('שליש שלישים');
  var PAIR = set('זוג פעמיים'), AH = set('אחד אחת'), HEAD = set('שני שתי שלושת ארבעת חמשת');

  function digits(w) {
    if (/^\d+(\.\d+)?$/.test(w)) return +w;
    var m = /^(\d+)\/(\d+)$/.exec(w); return m && +m[2] ? +m[1] / +m[2] : null;
  }
  function isNum(w) { return digits(w) != null || has(ONES, w) || has(TENS, w) || has(FRAC, w) || w === HUND || has(HUND2, w) || w === THOU || has(PAIR, w); }
  /* קורא מספר החל מ-i: {v, n}. "מאה עשרים וחמש", "שלוש מאות", "2 וחצי", "שלושת רבעי" */
  function number(T, i, afterFood) {
    var t = T[i]; if (!t) return null;
    var w = t.w, d = digits(w), v, n = 1;
    function at(k) { return T[k] && !T[k].hard ? T[k].w : ''; }
    if (d != null) {
      v = d;
      if (digits(at(i + 1)) != null && /\//.test(at(i + 1)) && d === Math.floor(d)) { v += digits(at(i + 1)); n = 2; }
    } else if (has(FRAC, w)) return { v: FRAC[w], n: 1 };
    else if (has(PAIR, w)) return { v: 2, n: 1 };
    else if (has(HUND2, w)) v = 200; else if (w === HUND) v = 100; else if (w === THOU) v = 1000;
    else if (has(ONES, w)) {
      v = ONES[w];
      if (has(QUARTERS, at(i + 1))) return { v: v / 4, n: 2 };
      if (v > 1 && has(THIRDS, at(i + 1)) && !T[i + 1].and) return { v: v / 3, n: 2 };
      if (v > 2 && at(i + 1) === HUNDS) { v *= 100; n = 2; }
      else if (TENS[at(i + 1)] === 10 && !T[i + 1].and) { v += 10; n = 2; }
    } else if (has(TENS, w)) v = TENS[w]; else return null;
    if (d == null) for (;;) {
      var x = at(i + n), a;
      if (v === 1000 && has(HUND2, x)) a = 200;
      else if (v === 1000 && x === HUND) a = 100;
      else if (v >= 100 && v % 100 === 0 && has(TENS, x)) a = TENS[x];
      else if (v >= 100 && v % 100 === 0 && has(ONES, x) && T[i + n].and) a = ONES[x];
      else if (v >= 20 && v % 10 === 0 && v % 100 !== 0 && has(ONES, x) && T[i + n].and) a = ONES[x];
      else break;
      v += a; n++;
      if (a < 10 && TENS[at(i + n)] === 10 && !T[i + n].and) { v += 10; n++; }
    }
    /* "עגבנייה אחת וחצי אבוקדו" הם שני מאכלים. "בננה אחת וחצי" היא כמות אחת */
    if (has(FRAC, at(i + n)) && T[i + n].and && !(afterFood && has(AH, w) && T[i + n + 1] && !T[i + n + 1].hard && !T[i + n + 1].and && (food(T, i + n + 1) || has(UNIT, T[i + n + 1].w)))) { v += FRAC[at(i + n)]; n++; }
    return { v: v, n: n };
  }

  /* ---------- יחידות ---------- */
  var UNIT = {};
  fill(UNIT, [['גרם גר ג גרמים g gr gram grams', 'g'], ['קילו קג קילוגרם קילוגרמים kg', 'kg'], ['מל מיליליטר מיליליטרים סמק ml', 'ml'], ['ליטר ליטרים', 'l'],
    ['כוס כוסות ספל ספלים cup', 'c'], ['כף כפות', 't'], ['כפית כפיות', 'p'], ['פרוסה פרוסות פרוסת', 's'],
    ['יחידה יחידות יח יחידת חתיכה חתיכות חתיכת משולש משולשים משולשי כדור כדורים כדורי שיפוד שיפודים שיפודי קוביה קוביות קוביית קובייה מקל מקלות רול רולים', 'u'],
    ['קופסה קופסא קופסת קופסאות קופסאת מגש מגשים תבנית כיכר ככר טבלה טבלת פחית פחיות גביע גביעים גביעי שקית שקיות שקיק חבילה חבילת חבילות חפיסה חפיסת מכל מיכל אריזה אריזת', 'x'],
    ['בקבוק בקבוקים בקבוקי', 'o'], ['קערה קערת קערית קעריות קערות', 'b'], ['צלחת צלחות', 'd'], ['סקופ סקופים', 'n'], ['פילה מנה מנת מנות נתח נתחים כוסית כוסיות שוט שוטים אשכול אשכולות', 'm'],
    ['חופן חופנים חופנו', 'h'], ['קלוריות קלוריה קלוריה קקל קל kcal cal', 'k'], ['קמצוץ', 'z'], ['ביס ביסים', 'i'], ['מצקת מצקות', 'e'], ['מצקית מצקיות', 'f'], ['שורה שורות שורת', 'q']]);
  var UNIT_HE = { c: ['כוס', 'כוסות'], t: ['כף', 'כפות'], p: ['כפית', 'כפיות'], s: ['פרוסה', 'פרוסות'], u: ['יחידה', 'יחידות'], x: ['אריזה', 'אריזות'], o: ['בקבוק', 'בקבוקים'],
    b: ['קערה', 'קערות'], d: ['צלחת', 'צלחות'], m: ['מנה', 'מנות'], i: ['ביס', 'ביסים'], e: ['מצקת', 'מצקות'], f: ['כף הגשה', 'כפות הגשה'], n: ['סקופ', 'סקופים'], h: ['חופן', 'חופנים'], q: ['שורה', 'שורות'] };
  var SIZE = {}, SOME = {};
  fill(SIZE, [['גדול גדולה גדולים גדולות גדושה גדושות גדוש', 1.3], ['ענק ענקית ענקי', 1.6], ['קטן קטנה קטנים קטנות קטנטן קטנטנה', 0.7], ['כפול כפולה', 2]]);
  fill(SOME, [['קצת מעט טיפה טיפונת', 0.5], ['הרבה המון', 1.5]]);

  /* מילים שמחברות בין מאכלים, מילים שלא אומרות כלום, ותיאורים */
  var WITH = set('עם על בתוך'), JOIN = set('עם על בתוך ליד לצד לצידה לצידו פלוס בתוספת וגם גם ואז אז אחרכך או מעל עוד');
  var TIME = set('בבוקר בוקר בצהריים צהריים צהרים בצהרים בערב ערב בלילה לילה אחהצ היום אתמול אמצע ביניים');
  var DAYPART = set('בבוקר בצהריים בצהרים בערב בלילה אחהצ');
  var STOP = set('כ ב ל ה ש אכלתי אכלנו שתיתי שתינו לקחתי הזמנתי עשיתי הכנתי נשנשתי טעמתי היה היתה הייתה היו יש לי אני את של זה זאת במים ארוחה ארוחת ארוחות אחרי לפני האימון אימון כך עוד רק בערך בסביבות כזה כזאת כמו משהו פשוט סתם כאילו אחר איזה איזו קנוי ביתי ביתית ביתיים תוצרת בית בבית בעבודה במסעדה מסעדה קינוח נשנוש סיימתי עליו עליה בו בה שהיה שהיו שלי והכל הכל זהו מנה',
    'בסדר טוב טעים טעימה טעימים ממש מאוד לבד ביחד יחד חושב חושבת כנראה בקיצור האמת באמת נראה די כמעט לא כן יום ביום ראשון שלישי רביעי חמישי שישי שבת חג לבוקר לצהריים לערב כמות במלון',
    'אמא אבא סבתא סבא אשתי בעלי עשתה עשה הכינה הכין הביאה הביא קנתה קנה בישלה בישל קניתי הוספתי שמתי מרחתי טבול טבולה טבולים טבולות ביתקפה בשוק במכולת בסופר אצל',
    'היי הי שלום אהלן תודה רבה בבקשה מבקש מבקשת רוצה רציתי אפשר לרשום תרשום תרשמי רשום לעדכן לשאול מה מתי איך כמה למה כי אם אבל בסוף אומר אומרת אהה אה אוקיי יאללה נו וואו חח חחח',
    'כל כולם כולן אותו אותה אותם ממנו ממנה מהם שלו שלה שלהם שלנו לעצמי בעצמי פה שם כאן הנה הזה הזאת האלה ההוא אין יהיה בצד לאט מול לישון הביתה הבטן בטן כואב כואבת הרגע רגע עכשיו לפחות לפעמים תמיד בדרך פעם פעמים שבוע בשבוע אחרון אחרונה כדאי נשאר תוספת כפול כפולה דק דקה דקים דקות_ עבה טעם מים_',
    'גם_ ארוך ארוכה מיוחד מיוחדת חדש חדשה גבינתי מוכן מוכנה קפואה קפוא בלבד נוסף נוספת אחריה אחריו לפניה בשביל סוג מסוג פחות יותר',
    'ילדים ילד ילדה חברים חבר חברה חברות משפחה שכנה מקווה מקוה שזה מרגיש מרגישה כלומר זאתי מתתי מת העצמאות עצמאות פסח פורים חנוכה שבועות סוכות עבודה משרד מושג יודע יודעת בטוח בטוחה הטלוויזיה טלוויזיה ככה כולנו מישהו קודם רשמתי שכחתי הזמנו חזרנו יצאנו ישבנו תמחק תמחקי תוריד תורידי משקל במשקל סרטון סרטונים חזרה חוזרת קריאה ימים קוד אולי קרוב קרובה בקירוב תקלה מאיפה איפה שעברה שעבר כולה גובה מעלות תענה טעינה במוט אפילו לגמרי בעיקר בדיוק הלוואי מוקדם מאוחר שלשום מחר השבוע החודש אופניים כושר חדר שקלתי עמוסה עמוס מצוין מצוינת מושלם יצא טייק אווי נדיבות שכבה לתוך מהתנור כוח לסיבוב בחוץ הלכנו עשינו נורא מותר קרובות קמתי ישנתי לאכול לשתות אוכל אכלה אכלו אכל סיר הבא הבאה אשלח תמונה כאב כאבי ראש גב נגד ויטמין ויטמינים יטמין יטמינים מולטי אומגה ברזל מגנזיום קרח תוסף תוספים קפסולה קפסולות סיים סיימה הציעו סירבתי נטו ברוטו פרייר נינגה כבדה כבדות בקלות לכ כאלה כאלו קשה קשוח שנה שעברה אפילו באשמה לפח ירד גשמ אמור הולדת נישואימ קינוח קידוש כנסת אקסטרה רעב רעבה עייפ עייפה מאוחר מאוחרימ גרוע נגיד כולל סיכומ רב מבחנ עצמי שמח שמחה חולה טבעוני טבעונית רגליימ ישבנ כתפיימ ידיימ בפנימ מודה קורה כותבת כותב מכינה מכינ חלקנו חלקתי התחלקנו אנשים בין השאר');
  var DESC = set('מבושל מבושלת מבושלים מבושלות אפוי אפויה אפויים אפויות בתנור תנור בגריל גריל האש אש במחבת מחבת מאודה מאודים מאודות טרי טרייה טריה טריים חם חמה קר קרה קרים חתוך חתוכה חתוכים חתוכות קצוץ קצוצה קצוצים רזה רזים טחון מגורד מגוררת מגוררים קלוי קלויה קלויים רגיל רגילה רגילים רגילות בינוני בינונית בינוניים מלא מלאה מלאים מלאות לבן לבנה שלם שלמה שלמים אמיתי טבעי טבעית טבעיים צלוי צלויה צלויים מוקפץ מוקפצת מוקפצים מוקפצות פרוס פרוסים קלוף קלופה אורגני אורגנית מתובל מתובלת שטוח שטוחה שטוחות נקי נקייה אחוז אחוזים שומן');
  var FRY = set('מטוגן מטוגנת מטוגנים מטוגנות בטיגון');
  var NOT = set('בלי ללא חוץ נטול נטולת נטולי במקום ויתרתי');
  /* "הזמנו פיצה ואכלתי 3 משולשים": ההזמנה והאכילה הן אותו אוכל */
  var MADE = set('הזמנו הזמנתי עשינו עשיתי עשתה עשה הכנתי הכנו הכינה הכין הביא הביאה הביאו קנינו קניתי בישלה בישל בישלתי הזמינה הזמינ הזמינו עצרתי ישבנו ישבתי הלכנו יצאנו קפצתי ירדנו ירדתי'), OFIT = set('ממנה ממנו מזה מהמ מהנ מתוכה מתוכו');
  var ATE = set('אכלתי אכלנו שתיתי לקחתי היה הייתה שמתי הוספתי הוספנו נגעתי');
  /* מקומות ומותגים: לא מאכל בפני עצמם */
  var BRAND = set('מקדונלדס מקדונלד ברגרקינג ארומה גרג קופיקס לנדוור שופרסל רמי לוי טבעול תנובה שטראוס אסם אוסם עלית יטבתה תלמה אנגל ברמן');
  /* "לא, סליחה, שלוש": מה שבא אחר כך מחליף את מה שנאמר קודם */
  var FIX = set('סליחה טעות התכוונתי תיקון בעצם אלא תתקן תתקני');
  /* מילים של אימון ומשקל. מספר לידן הוא לא כמות של אוכל */
  var NOFOOD = set('סטים סט חזרות סקוואט סקוואטים ספרינט דקות שעות שעה קילומטר קמ צעדים מדרגות שוקל שוקלת שרפתי שרפנו רצתי הלכתי ריצה הליכה אימנתי התאמנתי להתאמן שקל שקלים');
  var DIET = set('דיאט זירו לייט שוגר פרי_');
  var PASTA = set('ספגטי פטוציני פטוצ׳יני פנה פוזילי מקרוני לינגוויני רביולי ניוקי פפרדלה טליאטלה');
  var FAST = /^(ביג מק|נאגטס|המבורגר|צ׳יזבורגר)/;

  /* ---------- המאכלים ---------- */
  var F = null, PH = null, CAN = null, BY = null, FIRST = null, WORD = null, GC = {};
  function load() {
    if (F) return;
    var D = window.EBFoodData || { X: {}, P: {} }, DB = (window.EBLib && window.EBLib.DB) || {};
    F = {}; PH = {}; CAN = {}; BY = {}; FIRST = {}; WORD = {};
    function port(s) { var o = {}; String(s || '').split(' ').forEach(function (x) { if (x) o[x[0]] = +x.slice(1); }); return o; }
    function put(ph, k, w) {
      if (!ph) return;
      if (!has(PH, ph) || w > PH[ph].w) PH[ph] = { k: k, w: w };
      var c = ph.split(' ').map(canon).join(' '); (CAN[c] = CAN[c] || []).push([ph, k]);
      ph.split(' ').forEach(function (x, j) { if (!j) FIRST[x] = 1; WORD[x] = 1; });
    }
    Object.keys(DB).forEach(function (k) { F[k] = { v: DB[k] }; });
    Object.keys(D.X).forEach(function (k) { if (!F[k]) F[k] = { v: D.X[k] }; });
    Object.keys(F).forEach(function (k) {
      var r = D.P[k] || ['', '']; Object.assign(F[k], port(r[0])); F[k].m = F[k].m || 100;
      put(phrase(k), k, 9);
      String(r[1] || '').split('|').forEach(function (a) { put(phrase(a), k, a[0] === '!' ? 10 : 5); });     // "!עוף טחון": גובר על שורה באותו שם שמחזיקה ערכים של נא
    });
    /* שם בלי מילות הבישול: "אורז בסמטי" ל"אורז בסמטי מבושל". רק אם השם פנוי */
    Object.keys(F).forEach(function (k) {
      var w = phrase(k).split(' '), s = w.filter(function (x) { return !has(DESC, x) && !/%$/.test(x); });
      if (s.length && s.length < w.length && s.join(' ').length > 3) { var p = s.join(' '); if (!has(PH, p)) put(p, k, 1); }
    });
    Object.keys(PH).forEach(function (p) { var s = snd(p); (BY[s[0]] = BY[s[0]] || []).push({ p: p, k: PH[p].k, s: s}); });
  }
  function inCan(w) { return w.length > 3 && has(CAN, canon(w)); }
  function verb(w) { return w.length > 4 && /תי$/.test(w) && !has(PH, w); }
  function talk(w) { return has(STOP, w) || has(TIME, w) || has(BRAND, w) || has(NOFOOD, w) || has(FIX, w) || verb(w) || /^(אמ+|אה+|חח+)$/.test(w); }
  function known(w) { return isNum(w) || has(UNIT, w) || has(FIRST, w) || has(JOIN, w) || has(NOT, w) || has(SOME, w) || has(DESC, w) || has(SIZE, w) || has(FRY, w) || talk(w) || inCan(w); }

  /* ---------- פירוק הטקסט למילים ---------- */
  var PCT = { 'אפס': 0, 'אחד': 1, 'שני': 2, 'שניים': 2, 'שלוש': 3, 'שלושה': 3, 'חמש': 5, 'חמישה': 5, 'תשע': 9, 'תשעה': 9, 'עשר': 10, 'עשרה': 10, 'חמישה עשר': 15, 'חמש עשרה': 15, 'עשרים ושמונה': 28 };
  function clean(text) {
    var s = '\n' + String(text || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/([א-ת])\1{2,}/g, '$1') + '\n';
    s = s.replace(/½/g, ' 1/2 ').replace(/¼/g, ' 1/4 ').replace(/¾/g, ' 3/4 ')
      /* שעות ומספרי ארוחות הם לא כמויות */
      .replace(/(^|[^א-ת\d])(?:בשעה\s*|ב\s*[-־–]?\s*)?(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)/g, '$1 \n ')
      .replace(/(^|[^א-ת])ו?(?:בשעה|(?:בסביבות |סביבות )?ה?שעה)\s*\d{1,2}(?!\d)/g, '$1 \n ').replace(/(^|[^א-ת])ארוחה\s*(?:מספר\s*)?(?:\d{1,2}(?!\d)|ראשונה|שנייה|שניה|שלישית|רביעית|חמישית)/g, '$1 \n ').replace(/ארוחת (?:ארבע|עשר)(?![א-ת])/g, ' \n ');
    if (/\n\s*1[.)]\s[\s\S]*\s2[.)]\s/.test(s)) s = s.replace(/(\s)\d{1,2}[.)](?=\s)/g, '$1 \n ');
    /* "בין 150 ל-200", "150 עד 200": שני המספרים, והאמצע שלהם. תאריך הוא לא כמות */
    s = s.replace(/(\n\s*|יום [א-ת]+,?\s+)(\d{1,2})([\/.])(\d{1,2})(?:[\/.]\d{2,4})?(?=\s*([-–:\n]|[א-ת]+|\d+))/g, function (a, b, d, c, m, x) {
      return /^(ליטר|קילו|קג|כוס|כוסות|כף|כפות|כפית|כפיות|גרם|מל|מנה|מנות|פרוסות|יחידות)$/.test(x || '') || (c === '/' ? +d <= +m && m.length < 2 : m.length < 2) || +d > 31 ? a : b + '\n '; });      // תאריך, או "13.30"
    s = s.replace(/(\d{2,})\/(\d{2,})/g, function (a, b, c) { return +c > +b ? b + ' ' + c : a; }).replace(/(\d+)((?:\s*גרם)?(?:\s+[א-ת]+){0,2})\s+אולי\s+(\d+)(?!\s*[א-ת%])/g, '$1 $3$2');
    /* שריר, כאב או מחלה הם לא אוכל: "אימון חזה וגב", "אימון כבד", "הילד חלה" */
    /* "שני רולים, אחד סלמון ואחד ספייסי טונה": פירוט של אותם רולים */
    s = s.replace(/(?:סושי\s+)?((?:שני|2|שלושה|3)\s+רול(?:ים)?),?\s+(?:סושי,?\s+)?אחד\s+[^,.\n]{2,30}?\s+ואחד\s+[א-ת]+(?:\s+(?:טונה|סלמון|אבוקדו|צמחוני))?(\s+בכל רול יש [א-ת\d]+ יחידות)?/g, '$1 סושי ');
    s = s.replace(/(?:ל)?חזה (?:ו?כתפיים|וגב|וידיים|ויד|ורגליים|ובטן|וטרייספס)(?![א-ת])|(?:לחיצ[הו]?ת?|פרפר|מכונת) חזה(?! עוף)/g, ' ').replace(/(ל|ב)?מסעדת [א-ת]+/g, ' ').replace(/(^|\n)[^\n.]*(?:קניתי|קנינו)[^\n.]*(?:מיל ?פרפ|לשבוע|של השבוע|בסופר|למקרר)[^\n.]*/g, function (a) { return /אכל|שתי/.test(a) ? a : '\n'; });
    s = s.replace(/((?:אימון|אימוני|אימנתי|עבדתי על|תרגילי)\s+)(?:(?:ו|של )?(?:חזה(?!\s+(?:עוף|הודו|בקר))|גב|רגליים|ידיים|כתפיים|בטן|ישבן|יד קדמית|יד אחורית)(?![א-ת])\s*)+/g, '$1 \n ')
      .replace(/(אימון|יום|שבוע|לילה|היה לי) כבד(?![א-ת])/g, '$1').replace(/(ילד|ילדה|הבן|הבת|אמא|אבא|אשתי|בעלי) חלה(?![א-ת])/g, '$1').replace(/כואב(?:ת|ים|ות)?\s+(?:לי\s+)?ה[א-ת]+|כאבי?\s+[א-ת]+/g, ' ');
    /* "כריך: לחם מלא, טונה, מיונז": מנה ומה שיש בה */
    s = s.replace(/(^|[^א-ת])(שייק|כריך|סנדוויץ['׳]?|טוסט|המבורגר|פוקה|פוקה בול|קערה|סלט)\s*(?::|\s[-–])\s*(?=[א-ת\d])([^\n.]*)/g, function (a, b, d, l) { return /^(בוקר|צהריים|ערב)/.test(l) ? a : b + (d === 'המבורגר' && /קציצ/.test(l) ? '' : d + ' עם ') + l.replace(/,\s*ו?/g, ' ו'); });
    s = s.replace(/בין\s+(\d+)\s*ל\s*[-־]?\s*(\d+)/g, '$1 $2').replace(/(\d)\s*(?:עד|[-–־])\s*(?=\d)/g, '$1 ').replace(/(\d\s*(?:gr|g|ml|kg|gm))\./gi, '$1 ').replace(/כפות הגשה|כף הגשה/g, function (a) { return a[2] === 'ו' ? 'מצקיות' : 'מצקית'; });
    s = s.replace(/(גליד[^\n.]{0,40}?)\s+ב(?:גביע|כוס|קונוס)(?![א-ת])/g, '$1').replace(/(שייק[^\n,.:]{0,12}):/g, '$1 עם ').replace(/(\d)\s*דק['׳]?(?![א-ת])/g, '$1 דקות').replace(/(^|[^א-ת])י(?:ו?גו?רט|וגורת)(?![א-ת])/g, '$1יוגורט');
    return s.replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(/(\d),(5|25|75)(?!\d)/g, '$1.$2')
      .replace(/(\d)\s*(?:%|אחוזים|אחוז)/g, '$1% ')
      .replace(/(אפס|אחד|שניים|שני|שלושה|שלוש|חמישה עשר|חמש עשרה|חמישה|חמש|תשעה|תשע|עשרה|עשר|עשרים ושמונה) אחוז(?:ים)?/g, function (a, n) { return PCT[n] + '%'; })
      .replace(/(\d+(?:[.\/]\d+)?)(?=[א-תa-z])/gi, '$1 ').replace(/(^|[^א-ת])וב(?=[־-]?\d)/g, '$1ו ב').replace(/([א-ת])[־-]?(?=\d)/g, '$1 ')
      .replace(/(\d)\s*[x×*]\s*(?=\d)/gi, '$1 ')
      .replace(/(\s)[-–—](?=\s*\d)/g, '$1').replace(/:(?=\s*\d)/g, ' ').replace(/\s[-–—]\s|\.{2,}|…|[:!?]|\s\/\s/g, ' \n ')
      .replace(/(^|[^א-ת])ב?בית[ -]?ה?קפה/g, '$1ביתקפה').replace(/בו?רגר קינג/g, 'ברגרקינג')
      .replace(/אחה["״]צ|אחר הצ[ו]?הריי?ם/g, 'אחהצ').replace(/אחר כך|אחרי זה|לאחר מכן/g, 'אחרכך').replace(/(אחרי|לאחר) ה?(בישול|צלי+ה|אפי+ה|טיגון|הכנה)(?![א-ת])/g, ' ').replace(/(^|[^א-ת])(?:לפני ה?(?:בישול|צלי+ה|אפי+ה|הכנה)|לא מבושל(?:ת|ים|ות)?|ב?משקל יבש)(?![א-ת])/g, '$1 יבש ').replace(/שוגר פרי/g, 'ללא סוכר');
  }
  function tokens(text) {
    var s = clean(text), out = [], hard = true, m, re = /[,;\n+&•|]|\.(?!\d)|[^\s,;\n+&•|]+/g;
    while ((m = re.exec(s))) {
      if (/^[,;\n+&•|.]$/.test(m[0])) { hard = true; continue; }
      var raw = m[0].replace(/\.$/, '');
      norm(raw).split(' ').forEach(function (w) {
        if (!/[א-תa-z0-9]/.test(w)) return;
        out.push({ w: w, o: w, raw: w === norm(raw) ? raw.replace(/[()*]/g, '') : w, hard: hard, and: false }); hard = false;
      });
      if (/\.$/.test(m[0])) hard = true;
    }
    function shift(t, n) { t.w = t.w.slice(n); t.raw = t.raw.replace(/^[־-]/, '').slice(n).replace(/^[־-]/, ''); }
    out.forEach(function (t, i) {
      var nx = out[i + 1] && !out[i + 1].hard ? out[i + 1] : null, r, m;
      if (t.w === 'ו' && nx) { t.gone = true; nx.and = !t.hard; nx.hard = t.hard; return; }
      /* ו' החיבור. "וופל" ו"וודקה" הן מילים שלמות, "ורד בול" לא */
      r = t.w.slice(1);
      if (t.w[0] === 'ו' && r.length > 1 && !has(PH, t.w) && !has(NOT, t.w) && (!(has(FIRST, t.w) || has(JOIN, t.w) || inCan(t.w) || (has(WORD, t.w) && !known(r))) || (nx && has(PH, r + ' ' + nx.w)))) { shift(t, 1); if (!t.hard) t.and = true; }
      t.o = t.w; r = t.w.slice(1);
      if (t.w === 'פסטה' && nx && !nx.and && has(PASTA, nx.w)) { nx.hard = nx.hard || t.hard; nx.and = t.and; t.gone = true; return; }      // "פסטה פנה ברוטב"
      /* שעה: "בשמונה וחצי", "ב-7". אבל "בשתי כפות שמן" זו כמות */
      if (t.w[0] === 'ב' && (has(ONES, r) && !has(HEAD, r) || TENS[r] === 10 || (!r && nx && digits(nx.w) != null && digits(nx.w) <= 24))) {
        var k = r ? i + 1 : i + 2, te = 0; if (out[k] && !out[k].hard && !out[k].and && TENS[out[k].w] === 10) { k++; te = 1; }
        var hf = out[k] && !out[k].hard && /^ו(חצי|רבע|עשרה|עשרימ)$/.test(out[k].w) ? 1 : 0;
        if (hf || te || !(out[k] && !out[k].hard && has(UNIT, out[k].w))) { for (var z = i; z < k + hf; z++) out[z].gone = true; if (out[k + hf]) out[k + hf].hard = true; return; }
      }
      if (t.w[0] === 'מ' && !has(FIRST, t.w) && (isNum(r) || (!r && nx && isNum(nx.w)))) { if (r) { shift(t, 1); t.o = t.w; } else t.gone = true; return; }
      if (t.w === 'בטעמ' || known(t.w) || t.w.length < 4) return;
      /* "ממקדונלדס", "בארוחת", "שהבוקר" */
      if (/^מה/.test(t.w) && has(FIRST, t.w.slice(2))) { t.w = t.w.slice(2); t.part = true; return; }     // "חצי מהפיצה"
      m = /^(ש?[בלמכ]?ה?)(.{3,})$/.exec(t.w);
      if (m && m[1] && talk(m[2])) { t.w = m[2]; return; }
      /* ה' הידיעה, ב' ומ', רק כשהמילה עצמה לא מוכרת: "האורז", "בפיתה", "מלחם מלא" */
      if (t.w[0] === 'ל' && has(FIRST, r) && r.length > 2 && i && /^(הלכנו|הלכתי|יצאנו|יצאתי|קפצנו|קפצתי|ירדנו|ירדתי)$/.test(out[i - 1].w)) { t.w = r; return; }      // "יצאנו לפיצה"
      if (t.w[0] === 'ה' && known(r)) t.w = r;
      else if (t.w[0] === 'ב' && has(FIRST, r)) { t.w = r; t.pre = true; }
      else if (t.w[0] === 'מ' && has(FIRST, r) && r.length > 2) { t.w = r; t.mat = true; }
    });
    return out.filter(function (t) { return !t.gone; });
  }

  /* המאכל הארוך ביותר שמתחיל ב-i, בלי לחצות פסיק או ו' החיבור */
  function food(T, i, max) {
    for (var L = Math.min(max || 6, T.length - i); L > 0; L--) {
      var ok = true; for (var j = 1; j < L; j++) if (T[i + j].hard || T[i + j].and) { ok = false; break; }
      if (!ok) continue;
      var a = T.slice(i, i + L), hit = lookup(a.map(function (t) { return t.o; })) || lookup(a.map(function (t) { return t.w; }));
      if (hit) return { k: hit, n: L };
    }
    return null;
  }
  function lookup(w) {
    var p = w.join(' ');
    if (has(PH, p)) return PH[p].k;
    var q = w.map(function (x, j) { return j && x[0] === 'ה' && x.length > 3 ? x.slice(1) : x; }).join(' ');
    if (has(PH, q)) return PH[q].k;
    var h = q.replace(/([^ ]{3})א(?= |$)/g, '$1ה'); if (h !== q && has(PH, h)) return PH[h].k;     // "בננא", "טחינא גולמית"
    if (has(PASTA, w[0])) { var ps = ['פסטה'].concat(w.slice(1)).join(' '); if (has(PH, ps)) return PH[ps].k; }
    if (w.length === 1 && (w[0].length < 4 || talk(w[0]))) return null;                  // "מול" היא לא מולים, "לאט" היא לא לאטה
    var cs = q.split(' ').map(canon).join(' '); if (!has(CAN, cs)) return null;
    /* כמה מאכלים עם אותה צורת בסיס (עוגה/עוגיות): הקרוב ביותר לכתוב */
    var best = null, bd = 9;
    CAN[cs].forEach(function (x) { if (!kin(q, x[0])) return; var d = dist(p, x[0], 5); if (d < bd) { bd = d; best = x[1]; } });
    return bd <= 3 ? best : null;
  }
  /* שגיאת כתיב: רק למילה שלא הובנה בכלל, רק אם היא נשמעת כמעט אותו דבר, ורק אם יש תשובה אחת.
     ניחוש שגוי גרוע מ"לא נמצא": הוא מוסיף קלוריות שלא נאכלו */
  function guess(words) {
    var p = words.join(' '); if (has(GC, p)) return GC[p];
    return (GC[p] = near(p, words));
  }
  /* כמה שגיאת כתיב סבירה: אות אהו"י חסרה או מיותרת, אותיות שהתחלפו במקום, או אות שנשמעת דומה.
     עיצור שהוחלף בעיצור אחר הוא כבר מילה אחרת: "סקייטר" היא לא סקייר, "קישור" הוא לא קישוא */
  var ALIKE = { 'חק': 1, 'קח': 1, 'בו': 1, 'וב': 1, 'סש': 1, 'שס': 1, 'הח': 1, 'חה': 1, 'אה': 1, 'הא': 1 };
  function slip(a, b) {
    if (a === b) return 0; if (a[0] !== b[0] || Math.abs(a.length - b.length) > 1) return 9;
    for (var i = 0; a[i] === b[i]; i++); var x = a.slice(i), y = b.slice(i), n = Math.min(a.length, b.length);
    function extra(l, m) { return l.slice(1) === m && (/[אהוי ]/.test(l[0]) || l[0] === l[1] ? n > 3 : n > 5); }
    if (extra(x, y) || extra(y, x)) return 1;
    if (x.slice(2) === y.slice(2) && x[0] === y[1] && x[1] === y[0]) return n > 4 ? 1 : 9;
    return x.slice(1) === y.slice(1) && n > 4 && ALIKE[x[0] + y[0]] ? 1 : 9;
  }
  function near(p, words) {
    if (p.length < 4 || /\d/.test(p) || words.some(function (w) { return talk(w); })) return null;
    var best = null, bd = 9, tie = false, s = snd(p);
    (BY[s[0]] || []).forEach(function (x) {
      if (x.p.length < 4 || /יבש|(^| )נא/.test(x.k) && !/יבש|נא/.test(p)) return;
      var d = slip(s, x.s);
      /* בשם של שתי מילים מותרת טעות אחת בכל מילה: "משלושי פיצה" */
      if (d > 1 && words.length > 1) { var y = x.s.split(' '); if (y.length === words.length) d = words.reduce(function (n, w, i) { return n + (snd(w) === y[i] ? 0 : slip(snd(w), y[i]) + 0.1); }, 0); }
      if (d > 2.2) return;
      if (d < bd) { bd = d; best = x.k; tie = false; } else if (d === bd && best !== x.k) tie = true;
    });
    return best && !tie ? best : null;
  }

  /* ---------- הבנה ---------- */
  /* מפרק לקטעים של כמויות (q), מאכלים (f) ומילים לא מובנות (no) */
  function parse(text) {
    load();
    var ys = /^[\s\S]*זה היה אתמול/.exec(text = String(text || '')); if (ys) text = text.slice(ys[0].length);
    var asked = false;
    text = text.replace(/[^\n.!?]*\?/g, function (q) { if (!/(^|[^א-ת])(מותר|אפשר|כמה|האם|כדאי|עדיף|מה|למה|איך|איזה|מתי|יש)(?![א-ת])/.test(q) || /אכלתי|שתיתי|אכלנו/.test(q.replace(/לא (אכלתי|שתיתי|אכלנו)/g, ''))) return q; asked = true; return '\n'; });
    /* "סך הכל 1800 קלוריות": סיכום של מה שכבר נכתב */
    var sums = []; text = text.replace(/(?:ב?ס[הך]\s*["״]?\s*(?:הכל|הכול|כ)|טוטאל)[:\s]*\d+\s*(?:קלוריות|קק["״]?ל|גרם חלבון)|\d+\s*(?:קלוריות|קק["״]?ל|גרם חלבון)\s+(?:ב?סך\s*הכו?ל|סה["״]?כ|היום|ביום)/g, function (a) { sums.push(a.trim()); return '\n'; });
    text = text.replace(/(^|\n)\s*(מותר לי|אפשר לאכול|כדאי לי|מה יש לאכול|מה כדאי)[^\n.!?]*/g, function (q, a) { asked = true; return a; });
    var T = tokens(text), S = [], cur = [], left = sums, notes = [];
    var i = 0, on = '', cl = 0, neg = '', noF = null, fix = false, of = false, gym = false, undo = false, undone = false, made = 0, ng = 0, share = 0, per = false, ev = 0;
    function seg() { if (cur.length) S.push(cur); cur = []; }
    function add(x) { if (fix) { cur.fix = true; fix = false; } x.cl = cl; x.made = made; x.ev = ev; if (!cur.length) cur.on = on; cur.push(x); }
    function text_(a, b) { return T.slice(a, b).map(function (t) { return t.raw; }).join(' '); }
    function at(k) { return T[k] && !T[k].hard ? T[k].w : ''; }
    function lastFood(all) { for (var a = cur.length - 1; a >= 0; a--) if (cur[a].f) return cur[a]; if (all) for (var b = S.length - 1; b >= 0; b--) for (a = S[b].length - 1; a >= 0; a--) if (S[b][a].f) return S[b][a]; return null; }
    function diet(x, what) { notes.push('לא מצאתי ״' + x.raw + ' ' + what + '״. נספר המוצר הרגיל'); }
    function drop(k) { S.concat([cur]).forEach(function (s) { for (var a = s.length - 1; a >= 0; a--) if (s[a].f === k) { notes.push('״' + s[a].raw + '״ הורד מהרשימה, כמו שכתבת'); s.splice(0, s.length); undone = true; break; } }); }
    function skip(raw, k) {
      if (undo) { undo = false; neg = ''; if (k) drop(k); return; }
      /* "קטשופ בלי סוכר": אין גרסה כזאת, ונספר הרגיל. ב"קפה בלי סוכר" אין מה להגיד */
      var l = lastFood(); if (neg === 'next' && k === 'סוכר' && l) { neg = ''; noF = k; if (!/^(קפה|תה|אספרסו|קפוצ|לאטה|מים)/.test(l.f) && F[l.f].v[2] >= 4) diet(l, 'ללא סוכר'); return; }
      if (k) notes.push('״' + raw + '״ לא נספר, כי כתבת ' + (neg === 'all' ? 'שלא' : neg === 'other' ? 'שמישהו אחר אכל' : neg === 'plan' ? 'שזה למחר' : 'בלי')); if (neg === 'next') { neg = ''; noF = k || null; } }
    while (i < T.length) {
      var t = T[i], w = t.w, nx = at(i + 1), x, k, i0 = i, lf;
      if (t.hard) { seg(); cl++; neg = ''; noF = null; gym = of = false; on = ''; ev = 0; }
      else if (t.and) { seg(); on = 'ו'; if (!isNum(w)) of = false; }
      if (has(NOT, w)) { neg = 'next'; i += nx === 'על' || nx === 'תוספת' ? 2 : 1; continue; }
      /* "תמחק את הלחם", "לא אכלתי אותו", "לא, בלי סוכר" */
      if (/^(תמחק|תמחקי|תוריד|תורידי)$/.test(w) || (w === 'לא' && has(NOT, nx))) { seg(); undo = true; neg = 'next'; i += w === 'לא' ? 2 : 1; continue; }
      if (w === 'לא' && nx === 'נגעתי' && i && /^(אוכל|כלומ)$/.test(T[i - 1].w)) { i += 2; continue; }      // "אוכל לא נגעתי"
      if (w === 'לא' && has(ATE, nx) && at(i + 2) !== 'כלומ' && (/^(אותו|אותה|אותמ|אותנ|בה|בו|בהמ|בהנ|ממנה|ממנו|מזה)$/.test(at(i + 2)) || (/^(בסופ|)$/.test(at(i + 2)) && lastFood()))) { seg(); x = lastFood(true); if (x && !undone) drop(x.f); i += at(i + 2) ? 3 : 2; continue; }
      if (w === 'לא' && /^(נגעתי|טעמתי|הגעתי)$/.test(nx) && !(T[i + 2] && !T[i + 2].hard && /^ב.{3}/.test(T[i + 2].raw))) {
        seg(); x = i && /^(אוכל|כלומ)$/.test(T[i - 1].w) ? null : lastFood(true);
        /* "היה עוגה וחטיפים ולא טעמתי": כל מה שהיה שם. בלי "היה": רק המאכל האחרון */
        if (x) S.forEach(function (s) { if (s.some(function (a) { return a === x || (x.ev && (a.f || a.no) && a.ev === x.ev); })) { notes.push('״' + s.filter(function (a) { return a.f || a.no; }).map(function (a) { return a.raw || a.no; })[0] + '״ לא נספר, כי כתבת שלא'); s.splice(0, s.length); } });
        i += 2; if (/^(בה|בו|אליה|אליו|בזה|אותה|אותו)$/.test(at(i))) i++; neg = ''; continue;
      }
      if (/^(רציתי|תכננתי|חשבתי|התכוונתי)$/.test(w) && /^(להזמינ|לאכול|לקחת|לשתות|להכינ|לקנות|לעשות)$/.test(nx)) { neg = 'all'; i += 2; continue; }
      if (w === 'חשק' || w === 'מתחשק' || (w === 'בא' && nx === 'לי')) { neg = 'all'; i++; continue; }
      if (w === 'ויתרתי' && nx !== 'על') { i++; continue; }
      if (w === 'אבל' && nx === 'זה' && lastFood(true)) { seg(); fix = true; neg = ''; i += 2; continue; }
      if (w === 'לא' && isNum(nx) && at(i + 2) === 'כמו') { i += 3; continue; }      // "אחת, לא שתיים כמו אתמול"
      if (w === 'לא') {
        if (has(ATE, nx)) { neg = at(i + 2) === 'כלומ' ? '' : 'all'; i += neg ? 2 : 3; continue; }
        if (has(FIX, nx) || nx === 'לא' || (T[i + 1] && isNum(T[i + 1].w) && lastFood(true))) { seg(); fix = !!S.length; i++; continue; }
        if (has(SOME, nx)) { i += 2; continue; }
        if (T[i + 1] && !T[i + 1].hard && food(T, i + 1)) { neg = 'next'; i++; continue; }
      }
      /* "הכנתי לילדים פסטה" */
      if (has(MADE, w) && T[i + 1] && !T[i + 1].hard && /^ל(ילדימ|ילד|ילדה|בנ|בת|אשתי|אישתי|בעלי|אמא|אבא|משפחה|כלב|חתול)$/.test(T[i + 1].o)) { neg = 'other'; i += 2; continue; }
      if (has(MADE, w)) made = ++ng; else if (/^(אכלתי|אכלנו|לקחתי|שתיתי|נשנשתי)$/.test(w)) { made = 0; ev = 0; }
      if (has(MADE, w) || /^(היה|היתה|הייתה|היו)$/.test(w)) ev = ++ng;
      if (has(ATE, w) || /^(אז|נשנשתי|הלכתי)$/.test(w) && w !== 'הלכתי') gym = false;
      /* "אשתי אכלה פיצה ואני סלט", "מחר אני אוכל סטייק" */
      if (/^(אכל|אכלה|אכלו|שתה|שתתה|שתו|לקח|לקחה|לקחו)$/.test(w)) { neg = 'other'; for (k = cur.length - 1; k >= 0; k--) if (cur[k].no) cur.splice(k, 1); i++; continue; }
      if (t.o === 'מחר') { neg = 'plan'; i++; continue; }
      if (neg === 'other' && (/^(אני|לי|הזמנתי)$/.test(w) || has(ATE, w))) neg = '';
      if (/^(סירבתי|סרבתי)$/.test(w) && (x = lastFood(true))) { drop(x.f); i++; continue; }
      /* "חלקנו מגש פיצה, 3 אנשים" */
      if (/^(חלקנו|חלקתי|התחלקנו)$/.test(w)) { share = 2; i++; continue; }
      if (isNum(w) && at(i + 1) === 'אנשימ') { if (share) share = number(T, i).v; i += 2; continue; }
      if (neg === 'all' && (has(ATE, w) || verb(w) || w === 'אז' || w === 'אחרכך')) neg = '';
      if (w === 'רק' || w === 'אבל' || w === 'כלומ') { if (neg !== 'other') neg = ''; i++; continue; }
      if (has(FIX, w) || (w === 'רגע' && nx === 'לא')) { seg(); fix = !!S.length; i += w === 'רגע' ? 2 : 1; continue; }
      if (has(NOFOOD, w)) { x = cur[cur.length - 1]; if (x && x.q != null && !x.un) { left.push(x.txt); cur.pop(); } left.push(t.raw); gym = true; i++; continue; }
      if (w === 'שומר' && nx === 'על') { i += 2; continue; }      // "אני שומר על התזונה"
      if (fix && t.o === 'ברוטב' && nx && (x = lastFood(true)) && (k = lookup([phrase(x.raw).split(' ')[0], 'ברוטב', nx]))) { x.f = k; x.raw = x.raw.split(' ')[0] + ' ' + text_(i, i + 2); fix = false; notes.push('תוקן ל״' + x.raw + '״'); i += 2; continue; }
      /* "כף על כל פרוסה" */
      if (w === 'על' && nx === 'כל' && UNIT[at(i + 2)] === 's') { x = S.concat([cur]).reduce(function (n, s) { s.forEach(function (a) { if (a.un === 's' && a.q > 1) n = a.q; }); return n; }, 1); for (k = cur.length - 1; k >= 0; k--) if (cur[k].q != null) { if (cur[k].un !== 's') cur[k].q *= x; break; } i += 3; continue; }
      if (w === 'אפס' && T[i + 1] && !T[i + 1].hard && food(T, i + 1)) { neg = 'next'; i++; continue; }
      if (w === 'של') { of = true; i++; continue; }
      /* "אורז 100 גרם יבש", "פסטה 80 גרם לפני בישול" */
      if (/^(יבש|יבשה|יבשימ|יבשות|נא|נאה)$/.test(w) && (x = lastFood())) { k = ['יבש', 'יבשה', 'יבשימ', 'יבשות', 'נא', 'נאה'].map(function (a) { return lookup(phrase(x.raw).split(' ').filter(function (b) { return !has(DESC, b); }).concat(a)); }).filter(Boolean)[0]; if (k) { x.f = k; x.raw += ' ' + t.raw; } else notes.push('לא מצאתי ערכים של ' + x.raw + ' לפני בישול, נספר כמו אחרי בישול'); i++; continue; }
      if (/^(שלמ|שלמה|שלמימ|שלמות|משפחתית|משפחתי)$/.test(w) && (x = lastFood()) && F[x.f].w) { x.whole = 1; i++; continue; }
      if (has(DIET, w) && (x = lastFood())) { if (F[x.f].v[2] >= 4) diet(x, t.raw); i++; continue; }
      if (w === 'כל' && has(AH, nx)) { i += 2; for (k = cur.length - 1; k >= 0; k--) if (cur[k].q != null) { cur[k].each = true; if (cur[k].un === 'k') cur[k].per = true; break; } continue; }
      if (w === 'כל' && has(UNIT, nx) && isNum(at(i + 2))) { per = true; i += 2; continue; }
      /* "בטעם קרמל מלוח": תיאור של המאכל שלפניו */
      if (w === 'בטעמ' && nx) { k = i + 2; if (at(k) && !T[k].and && /^(מלוח|מריר|לבנ|שדה|שוקולד|וניל|בוטנימ|עוגיות)$/.test(at(k))) k++; x = lastFood(); if (x) x.raw += ' ' + text_(i, k); i = k; continue; }
      if (has(BRAND, w) && (lastFood() || !food(T, i))) { i++; continue; }
      if (w === 'ארוחה' && (x = lastFood()) && FAST.test(x.f)) { seg(); cl++; add({ f: 'צ׳יפס מטוגן', raw: 'צ׳יפס של הארוחה', on: '' }); seg(); i++; continue; }
      if (w === 'השארתי') { for (k = i + 1; at(k) && has(STOP, at(k)); k++); var fr = has(FRAC, at(k)) ? FRAC[at(k)] : 1, was = null; if (fr < 1) k++;
        if (T[k] && !T[k].hard && (lf = food(T, k))) { S.concat([cur]).forEach(function (s) { s.forEach(function (a) { if (a.f === lf.k) was = a; }); }); if (was || fr === 1) { if (was && fr < 1) was.ate = 1 - fr; else if (was) drop(lf.k); i = k + lf.n; continue; } }
        if (fr < 1) k--;
        if (has(FRAC, at(k)) && (x = lastFood(true))) { x.ate = 1 - FRAC[at(k)]; i = k + 1; while (/^מה/.test(at(i)) || at(i) === 'מנה') i++; continue; } }

      var fd = food(T, i);
      if (fd && fd.n === 1 && talk(w) && !has(PH, w)) fd = null;
      /* "כוס", "מנה" ו"שלוש" הם גם התחלה של מאכלים: מאכל של כמה מילים גובר */
      if (fd && has(UNIT, w)) { x = T[i + 1] && !T[i + 1].hard && !T[i + 1].and && food(T, i + 1); if (x && x.n >= fd.n && !(fd.n > 1 && has(PH, w))) fd = null; }
      if (fd && fd.n > 2) {
        k = T.slice(i, i + fd.n).map(function (a) { return a.w; }).indexOf('עמ');
        /* "קפה עם חלב שקדים": קפה, ואז חלב שקדים. "200 גרם עוף עם אורז": המשקל הוא של העוף */
        var bf = cur[cur.length - 1]; lf = food(T, i + fd.n - 1);
        if (k > 0 && ((lf && lf.n > 1) || (bf && bf.q != null && /^(g|kg|ml|l|c|t|p|s)$/.test(bf.un) && !/^(שייק|קפה|אייס|תה|מרק|סלט|גרנולה|פופקורן|פיתה)/.test(fd.k))) && (x = food(T, i, k))) fd = x;
      }
      if (fd && fd.n === 2 && /^ב(לחמנ|פית|לאפ|בגט|באגט)/.test(T[i + 1].o) && cur.length && cur[cur.length - 1].un === 'g' && (x = food(T, i, 1))) fd = x;
      if (fd && fd.n === 2 && at(i + 1) === 'גבינה' && (lf = food(T, i + 1)) && lf.n > 1 && (x = food(T, i, 1))) fd = x;
      if (fd && (fd.n > 1 || !(isNum(w) || has(UNIT, w)))) {
        var raw = text_(i, i + fd.n), last = lastFood(); i += fd.n;
        if (neg) { skip(raw, fd.k); continue; }
        if (noF && t.and && alike(noF, fd.k)) { notes.push('״' + raw + '״ לא נספר, כי כתבת בלי'); continue; }      // "בלי סוכר וחלב"
        noF = /(^| )(בלי|ללא) /.test(phrase(raw)) ? 'סוכר' : null;
        if (t.mat && !last && !cur.some(function (a) { return a.q != null; })) { left.push(raw); continue; }
        if (on === 'על' && t.o[0] === 'ה' && fd.n === 1 && S.some(function (s) { return s.some(function (a) { return a.f && phrase(a.raw).split(' ')[0] === w; }); })) continue;
        /* "שווארמה הודו בלאפה", "ביצה שלמה מקושקשת", "כריך של חביתה": מנה אחת */
        x = last && !(t.pre && cur.some(function (a) { return a.un === 'g'; })) && (t.pre || of || (/^ביצ/.test(last.raw) && /^(מקושקש|עינ|קש|רכ|עלומ)/.test(w))) && lookup([phrase(last.raw).split(' ')[0], t.o]);
        of = false;
        if (x) { last.f = x; last.raw += ' ' + raw; continue; }
        add({ f: fd.k, raw: raw, on: on, pre: t.pre, mat: t.mat }); on = ''; continue;
      }
      if (isNum(w) && (x = number(T, i, !!(cur.length && cur[cur.length - 1].f)))) {
        i += x.n;
        /* "2-3 ביצים", "שלוש ארבע חתיכות": האמצע */
        if (x.v === Math.floor(x.v) && T[i] && !T[i].hard && !T[i].and && isNum(at(i)) && (k = number(T, i)) && (k.v === x.v + 1 || (x.v >= 10 && k.v > x.v && k.v <= x.v * 2.1))) { x = { v: (x.v + k.v) / 2, n: x.n + k.n, mid: 1 }; i += k.n; }
        /* "בסביבות 9 אכלתי 3 ביצים", "בסביבות 10 שתי ביצים" */
        if (!x.mid && (digits(w) != null || (i0 && /^(בסביבות|סביבות)$/.test(T[i0 - 1].o))) && x.v <= 24 && x.v === Math.floor(x.v) && T[i] && !T[i].hard && (has(ATE, at(i)) || (isNum(at(i)) && !T[i].and && /^(בסביבות|סביבות)$/.test(i0 ? T[i0 - 1].o : '')))) continue;
        /* "אכלתי חצי ממנה" */
        if (x.v < 1 && has(OFIT, at(i)) && lastFood(true)) { k = lastFood(true); S.concat([cur]).forEach(function (s) { s.forEach(function (a) { if (a.f && (a === k || (k.made && a.made === k.made))) a.ate = x.v; }); }); i++; if (cur.length && !cur.some(function (a) { return a.f; })) cur = []; continue; }
        /* "המבורגר וצ'יפס, אכלתי חצי מהצ'יפס" */
        if (x.v < 1 && T[i] && T[i].part && (lf = food(T, i)) && (k = S.reduce(function (n, s) { return s.filter(function (a) { return a.f === lf.k; })[0] || n; }, null))) { k.ate = x.v; i += lf.n; continue; }
        var q = { mid: x.mid, q: x.v, un: '', ah: has(AH, w), head: has(HEAD, w) }, u = at(i);
        /* "עשר בבוקר אגס" */
        if (has(DAYPART, u) && x.v <= 12 && x.v === Math.floor(x.v) && !(digits(w) != null && lastFood())) continue;
        if (T[i] && T[i].and) u = '';
        if (has(SIZE, u) && has(UNIT, at(i + 1))) { q.sz = SIZE[u]; i++; u = at(i); }
        /* "2 משולשי פיצה", "חצי מנה פלאפל": כשהיחידה היא חלק משם המאכל, היא לא יחידה */
        if (has(UNIT, u) && !(/^[umxson]$/.test(UNIT[u]) && (x = food(T, i)) && x.n > 1 && !(!has(PH, u) && at(i + 1) && !T[i + 1].and && (lf = food(T, i + 1)) && lf.n >= x.n))) { q.un = UNIT[u]; q.uw = u; i++; tail(q); }
        if (q.un === 'k' && T[i] && /^ל(פרוסה|יחידה|מנה|חטיפ|אחד|אחת|גביע)$/.test(T[i].o)) { q.per = true; i++; }
        /* "הזמנו פיצה עם זיתים, אכלתי 3 משולשים": המשולשים הם של הפיצה */
        if (/^משולש/.test(q.uw || '') && !food(T, i) && !cur.some(function (a) { return /פיצה/.test(a.f || ''); }) && (k = S.filter(function (s) { return s.some(function (a) { return /פיצה/.test(a.f || ''); }) && !s.some(function (a) { return a.q != null; }); })[0])) { q.txt = text_(i0, i); q.cl = k[0].cl; k.push(q); continue; }
        if (per) { if (q.un === 'k') q.per = true; else q.each = true; per = false; }
        if (of) { q.of = true; of = false; }
        q.txt = text_(i0, i);
        if ((gym && (!q.un || q.un === 'k')) || (q.un === 'kg' && q.q > 15)) left.push(q.txt); else if (!neg) add(q);
        continue;
      }
      if (has(UNIT, w)) {
        x = { q: UNIT[w] === 'k' ? 0 : w === 'ביסימ' ? 3 : /^(כפות|כוסות|פרוסות|כפיות)$/.test(w) ? 2 : 1, un: UNIT[w], uw: w, one: 1 }; i++;
        /* "כפית אחת סוכר": האחת היא של הכפית */
        if (T[i] && !T[i].hard && !T[i].and && (has(AH, T[i].w) || T[i].w === '1' || (isNum(T[i].w) && /ות$/.test(w)))) { k = number(T, i, true); x.q = k.v; x.one = 0; i += k.n; }
        tail(x); x.txt = text_(i0, i); if (x.un !== 'k' && !neg) add(x); continue;
      }
      if (has(SOME, w)) { if (!neg) add({ q: SOME[w], un: 'some', txt: '' }); i++; continue; }
      if (has(SIZE, w)) { if (!neg) add({ sz: SIZE[w] }); i++; continue; }
      if (has(FRY, w)) { add({ fry: 1, raw: t.raw }); i++; continue; }
      if (has(JOIN, w) || has(TIME, w)) { seg(); on = w; if (!has(WITH, w)) cl++; if (neg === 'next') neg = ''; i++; continue; }
      if (/%$/.test(w) && (x = lastFood()) && x.f.indexOf(w) < 0 && /\d%/.test(x.f)) notes.push('לא מצאתי ' + x.raw + ' ' + w + ', נספר ' + x.f);
      if (talk(w)) of = false;
      if (talk(w) || has(DESC, w) || /%$/.test(w)) { if (talk(w) && !has(ATE, w) && !verb(w)) cur.chat = true; i++; continue; }
      if (neg) { skip(t.raw); i++; continue; }
      /* "גבנה צהובה": שגיאת כתיב במילה הראשונה של שם ארוך */
      for (var gn = 3, gh = null, gw; gn > 1 && !gh; gn--) {
        gw = T.slice(i, i + gn); if (gw.length < gn || gw.some(function (a, j) { return j && (a.hard || a.and || has(UNIT, a.w) || has(JOIN, a.w) || isNum(a.w) || talk(a.w)); })) continue;
        gh = guess(gw.map(function (a) { return a.w; }));
      }
      if (gh) { add({ f: gh, raw: text_(i, i + gw.length), on: on, typo: 1 }); on = ''; i += gw.length; continue; }
      add({ no: t.raw, w: w, on: on }); i++;
    }
    seg();
    /* "כוס וחצי אורז", "כפות גדושות" */
    function tail(q) {
      if (T[i] && !T[i].hard && T[i].and && has(FRAC, T[i].w) && !(T[i + 1] && !T[i + 1].hard && has(UNIT, T[i + 1].w))) { q.q += FRAC[T[i].w]; i++; }
      if (T[i] && !T[i].hard && !T[i].and && has(SIZE, T[i].w)) { q.sz = SIZE[T[i].w]; i++; }
    }

    if (share) { S.forEach(function (s) { s.forEach(function (x) { if (x.f) x.ate = (x.ate || 1) / share; }); }); notes.push('חילקתי ב-' + share + ', כי כתבת שחלקתם. אם אכלת חלק אחר, מתקנים את הגרמים'); }
    S = lone(fixes(S, notes), left);
    /* "אורז 150 עוף 200 שמן 10": מי שכותב ככה כותב גרמים */
    var plain = []; S.forEach(function (s) { s.forEach(function (x) { if (x.q != null && !x.un && !x.ah && !x.head) plain.push(x); }); });
    if (plain.length > 1 && plain.some(function (x) { return x.q >= 20; })) plain.forEach(function (x) { x.gm = true; });
    var items = [];
    var any = S.some(function (s) { return s.some(function (x) { return x.f; }); });
    S.forEach(function (s) { build(s, items, left, notes, any && s.chat); });
    items = combine(items, notes);
    if (asked) notes.push('שאלה לא נספרת כאן. אפשר לשאול את המאמן בהודעה');
    if (ys) notes.push('מה שכתבת לפני ״זה היה אתמול״ לא נספר');
    return { items: items, left: left.filter(Boolean), notes: notes };
  }
  /* שני מאכלים מאותו סוג, בשביל "בלי סוכר וחלב" ו"בלי אורז ולחם" */
  function alike(a, b) {
    function kind(k) { return /^(אורז|לחם|פיתה|פסטה|לחמני|תפוחי אדמה|צ׳יפס|קוסקוס)/.test(k) ? 1 : /^(סוכר|ממתיק|חלב|משקה (סויה|שקדים|שיבולת)|שמן|מלח|רוטב|מיונז|קטשופ|חרדל|טחינה|חמא|קצפת|דבש|סילאן|סירופ|בצל|עגבני|מלפפון|חסה|חמוצים|זית|גבינ|שמנת|סחוג|עמבה|מיץ לימון|לימון|שום|תבלינים)/.test(k) ? 2 : 3; }
    return kind(a) < 3 && kind(a) === kind(b);
  }

  /* כמות שעומדת לבד שייכת למאכל שלפניה: "חזה עוף, 200 גרם", "ביצה וחצי" */
  function lone(S, left) {
    var out = [];
    S.forEach(function (s) {
      if (s.some(function (x) { return x.f || x.no; })) return out.push(s);
      if (s.some(function (x) { return x.un === 'n'; }) && !(out.length && out[out.length - 1].some(function (x) { return x.f; }) && !s.on)) return out.push(s);
      var q = s.filter(function (x) { return x.q != null; })[0]; if (!q) return;
      var prev = out[out.length - 1], open = prev && prev.some(function (x) { return x.f || x.no; }) && !prev.some(function (x) { return x.q != null; });
      /* "2 שיפודים", "שוט": היחידה היא המאכל */
      if (!open && q.uw && has(PH, q.uw) && /^[um]$/.test(q.un)) return out.push(Object.assign([Object.assign({}, q, { un: '' }), { f: PH[q.uw].k, raw: q.uw, on: s.on || '', cl: q.cl }], { on: s.on }));
      if (q.each) { for (var j = out.length - 1; j >= 0 && !out[j].some(function (x) { return x.q != null; }); j--) out[j].push(q); if (j < out.length - 1) return; }
      var p = out[out.length - 1], l = p && p[p.length - 1], had = p && p.some(function (x) { return x.q != null; });
      if (p && had) {
        var pf = p.filter(function (x) { return x.f; }), pq = p.filter(function (x) { return x.q != null; })[0];
        /* "בישלתי קילו עוף ואכלתי 200 גרם", "הכנתי 500 גרם פסטה ואכלתי חצי" */
        if (pf.length === 1 && pf[0].made && !q.made) { if (q.q < 1 && !q.un) pf[0].ate = q.q; else p[p.indexOf(pq)] = Object.assign({}, q, { un: q.un || (/^(g|kg|ml|l)$/.test(pq.un) ? '' : pq.un) }); return; }
        if (pf.length === 1 && pq.per && /^[sumxn]?$/.test(q.un)) { p[p.indexOf(pq)] = { q: pq.q * q.q, un: 'k', txt: q.txt + ' ' + pq.txt, cl: pq.cl }; return; }
      }
      /* "ארוחת צהריים 600 קלוריות": אין שם של מאכל, ויש מספר */
      if (q.un === 'k' && !open && !had && q.q >= 20 && q.q <= 3000) return out.push([{ no: 'ארוחה', w: 'ארוחה', on: s.on || '', cl: q.cl }, q]);
      if (l && (l.f || l.no) && !had && q.un !== 'some') p.push(q.q < 1 && !q.un && s.on === 'ו' ? { q: 1 + q.q, un: '', txt: q.txt, cl: q.cl } : q); else left.push(q.txt);
    });
    return out;
  }

  /* תיקון עצמי בהכתבה: "שתי פרוסות, לא סליחה, שלוש" */
  function fixes(S, notes) {
    var out = [];
    S.forEach(function (s) {
      var p = out[out.length - 1]; if (!s.fix || !p) return out.push(s);
      var q = s.filter(function (x) { return x.q != null; })[0], f = s.filter(function (x) { return x.f || x.no; })[0], pi = -1, qi = -1;
      p.forEach(function (x, i) { if (x.f || x.no) pi = i; if (x.q != null) qi = i; });
      if (!q && !f) return;
      /* "טעות, ההמבורגר היה 160": הכמות של מאכל שכבר נאמר */
      if (f && f.f && q) { var fw = phrase(f.raw).split(' ')[0]; for (var a = out.length - 1; a >= 0; a--) { var hit = out[a].filter(function (x) { return x.f && (x.f === f.f || phrase(x.raw).split(' ')[0] === fw); })[0]; if (!hit || s.filter(function (x) { return x.f; }).length > 1) continue;
        var o = out[a], at = o.indexOf(hit), nq = Object.assign({}, q), was = o[at + 1] && o[at + 1].q != null ? at + 1 : o[at - 1] && o[at - 1].q != null ? at - 1 : -1;
        if (was > -1) { nq.un = q.un || o[was].un; o[was] = nq; } else o.splice(at + 1, 0, nq);
        notes.push('תוקן: ' + hit.raw + ' ' + q.txt); return; } }
      if (!f) { if (qi > -1) p[qi] = Object.assign({}, q, { un: q.un || p[qi].un }); else p.push(q); return; }
      if (pi < 0) return out.push(s);
      /* "היה שניצל, רגע לא שניצל, חזה עוף" */
      if (f.f && f.f === p[pi].f && s.filter(function (x) { return x.f; }).length > 1) { s.splice(s.indexOf(f), 1); f = s.filter(function (x) { return x.f; })[0]; }
      /* "טוסט עם גבינה צהובה, טעות, עם גבינה לבנה": מחליפים רק את מה שבפנים */
      var hd = / עמ /.test(phrase(p[pi].raw)) && s.on === 'עמ' && phrase(p[pi].raw).split(' עמ ')[0], hf = hd && lookup(hd.split(' '));
      if (hf) { p[pi] = Object.assign({}, p[pi], { f: hf, raw: p[pi].raw.split(' עם ')[0] }); f.cl = p[pi].cl; out.push(s); notes.push('תוקן ל״' + f.raw + '״'); return; }
      notes.push('תוקן: ״' + (f.raw || f.no) + '״ במקום ״' + (p[pi].raw || p[pi].no) + '״');
      if (q) { out.pop(); out.push(s); } else p[pi] = Object.assign({}, p[pi], { f: f.f, raw: f.raw, no: f.no, w: f.w });
    });
    return out;
  }

  function build(s, items, left, notes, chat) {
    /* מילים לא מובנות צמודות: קודם מנסים שגיאת כתיב, ורק אז "לא נמצא" */
    var seq = [], run = [];
    function flush() {
      for (var a = 0; a < run.length;) {
        var hit = null, n, pv = seq[seq.length - 1], w = run[a].w;
        /* "גבינה צהובא": תיאור שגוי של מאכל שכן הובן. לא משנים מאכל בגלל מילה סתמית */
        if (!a && pv && pv.f && !pv.typo && w.length > 3) {
          var head = phrase(pv.raw) + ' ', c = []; (BY[snd(head)[0]] || []).forEach(function (x) { if (x.p.indexOf(head) === 0 && !/ /.test(x.p.slice(head.length)) && !/יבש|נא/.test(x.p) && x.p.slice(head.length).length > 3 && slip(snd(w), snd(x.p.slice(head.length))) < 2 && c.indexOf(x.k) < 0) c.push(x.k); });
          if (c.length === 1) { pv.f = c[0]; pv.raw += ' ' + run[a].no; pv.typo = 1; a++; continue; }
        }
        for (n = Math.min(3, run.length - a); n > 0; n--) if ((hit = guess(run.slice(a, a + n).map(function (r) { return r.w; })))) break;
        if (hit) { seq.push({ f: hit, raw: run.slice(a, a + n).map(function (r) { return r.no; }).join(' '), typo: 1, on: run[a].on, cl: run[a].cl }); a += n; }
        else { var l = seq[seq.length - 1]; if (l && l.no) { l.no += ' ' + run[a].no; l.n++; } else seq.push({ no: run[a].no, n: 1, on: run[a].on, cl: run[a].cl }); a++; }
      }
      run = [];
    }
    s.forEach(function (x) { if (x.no) run.push(x); else { flush(); seq.push(x); } }); flush();

    /* "יוגורט פרו 200 גרם 20 גרם חלבון": נתון של המוצר, לא מאכל נוסף */
    for (var z = 1; z + 1 < seq.length; z++) if (seq[z].un === 'g' && seq[z + 1].f && /^חלבונ( בטעמ|$)/.test(phrase(seq[z + 1].raw)) && seq.slice(0, z).some(function (x) { return x.f && (LABEL.test(x.f) || F[x.f].v[1] >= 5); })) { notes.push('״' + num(seq[z].q) + ' גרם חלבון״ נחשב כתיאור של המוצר, לא כמאכל נוסף'); seq.splice(z, 2); z--; }
    /* "סושי שמונה יחידות סלמון" */
    for (z = 1; z < seq.length; z++) if (seq[z].f && seq.slice(0, z).some(function (x) { return x.f && /סושי/.test(x.f); }) && inside('סושי', seq[z].f)) { seq.splice(z, 1); z--; }
    /* "סקופ" בלי שם הוא אבקת חלבון, וגם "שייק 2 סקופים" */
    var sc = seq.filter(function (x) { return x.un === 'n'; })[0], fs = seq.filter(function (x) { return x.f; });
    if (sc) { var sk = fs.filter(function (x) { return x.f === 'שייק פירות'; })[0]; if (sk) sk.f = 'אבקת חלבון'; else if (!fs.length && !seq.some(function (x) { return x.no; })) seq.push({ f: 'אבקת חלבון', raw: sc.txt || 'סקופ', on: s.on || '', cl: sc.cl }); }

    var known_ = seq.some(function (x) { return x.f; }), last = null, pend = null;
    /* מילה לא מובנת ליד מאכל שכן הובן, או משפט שלם שלא מדבר על אוכל */
    seq = seq.filter(function (x, i) { if (!x.no) return true; var near = seq[i - 1] && seq[i - 1].q != null && seq[i - 1].un !== 'some' && !(seq[i - 2] && seq[i - 2].f && !(seq[i - 3] && seq[i - 3].q != null) && !(seq[i + 1] && seq[i + 1].q != null)); if (((known_ || chat) && !near) || x.n > 3 || (!near && x.n < 3 && /^(ב|ל|ה|ש|כש|מה|וב|ול|וה)[א-ת]{3,}/.test(phrase(x.no)))) { left.push(x.no); return false; } return true; });
    /* גודל וטיגון */
    seq = seq.filter(function (x) {
      if (x.f || x.no) { last = x; if (pend) { x.sz = pend; pend = null; } return true; }
      if (x.sz && x.q == null) { if (last) last.sz = x.sz; else pend = x.sz; return false; }
      if (x.fry) { if (last) last.fry = 1; return false; }
      return true;
    });
    attach(seq, left);
    var n = 0;
    seq.forEach(function (x) {
      if (x.f) { var y = item(x); y.on = x.on || ''; y.cl = x.cl; y.pre = x.pre; y.mat = x.mat; y.same = n++ > 0; y.made = x.made; items.push(y); }
      else if (x.no) items.push({ name: x.no, raw: x.no, food: null, grams: 0, qty: x.qty, sz: x.sz, kcal: x.qty && x.qty.un === 'k' ? x.qty.q : 0, note: x.qty && x.qty.un !== 'k' ? x.qty.txt : '', cl: x.cl, on: x.on || '' });
    });
  }

  /* איזו כמות שייכת לאיזה מאכל. "200 גרם עוף" וגם "עוף 200 גרם": בין כל שני מאכלים
     בוחרים את החלוקה הסבירה ביותר, וכמות שלא מצאה מאכל לא נעלמת */
  function attach(seq, left) {
    var foods = [], gaps = [[]];
    seq.forEach(function (x) { if (x.un === 'l' || x.un === 'kg') { x.q *= 1000; x.un = x.un === 'l' ? 'ml' : 'g'; } });
    seq.forEach(function (x) { if (x.f || x.no) { foods.push(x); gaps.push([]); } else if (x.q != null) gaps[gaps.length - 1].push(x); });
    if (!foods.length) { gaps[0].forEach(function (q) { left.push(q.txt); }); return; }
    function pre(q) { return q.ah ? 0.3 : q.un === 'k' ? 1 : q.of ? 0.5 : !q.un && q.q >= 20 ? 1.5 : q.un ? 3.2 : 3; }
    function post(q) { return q.of ? 4 : q.ah ? 3 : q.head || q.un === 'some' ? 0.1 : q.un === 'k' ? 3 : q.one ? 0.8 : q.un ? 2 : q.q >= 20 ? 2.2 : 1; }
    var st = { 0: { s: 0, p: [] } };                                                     // האם למאכל שלפני כבר יש כמות
    gaps.forEach(function (g, j) {
      var nw = {};
      [0, 1].forEach(function (had) {
        if (!st[had]) return;
        for (var a = -1; a < g.length; a++) for (var b = -1; b < g.length; b++) {
          if (a > -1 && (had || !j)) continue; if (b > -1 && (j === foods.length || b <= a)) continue;
          var sc = st[had].s + (a > -1 ? post(g[a]) : 0) + (b > -1 ? (j && foods[j].pre ? 0.2 : pre(g[b])) : 0) - 5 * (g.length - (a > -1) - (b > -1)), k = b > -1 ? 1 : 0;
          if (!nw[k] || sc > nw[k].s) nw[k] = { s: sc, p: st[had].p.concat([[a, b]]) };
        }
      });
      st = nw;
    });
    var win = !st[1] || (st[0] && st[0].s >= st[1].s) ? st[0] : st[1];
    win.p.forEach(function (ab, j) { gaps[j].forEach(function (q, i) { if (i === ab[0]) foods[j - 1].qty = q; else if (i === ab[1]) foods[j].qty = q; }); });
    /* מה שנשאר: "2 פחיות טונה 80 גרם", "2x150 גרם עוף", "חטיף 200 קלוריות 60 גרם" */
    win.p.forEach(function (ab, j) {
      gaps[j].forEach(function (q, i) {
        if (i === ab[0] || i === ab[1] || (q.ah && q.q === 1 && !q.un)) return;
        var x = j && foods[j - 1].qty ? foods[j - 1] : foods[j] || foods[j - 1], p = x.qty;
        if (p && !p.used && (p.un === 'k' || q.un === 'k')) { var kq = p.un === 'k' ? p : q, nq = kq === p ? q : p; if (kq.per && /^[sumxn]?$/.test(nq.un)) { x.qty = { q: kq.q * nq.q, un: 'k', txt: nq.txt + ' ' + kq.txt }; return; } if (q.un === 'k') x.qty = q; return; }
        if (p && p.un === 'x' && p.one && q.un === 'u') { x.qty = q; return; }
        var g = /^(g|ml)$/, c = p && !p.used && x.f && (g.test(q.un) && !g.test(p.un) ? [p, q] : g.test(p.un) && !g.test(q.un) ? [q, p] : null);
        if (!c || /^(some|k)$/.test(c[0].un)) return left.push(q.txt);
        /* "בסביבות 12 חזה עוף 200 גרם": השעה היא לא כמות */
        if (!c[0].un && c[0].q >= 8 && c[0].q * c[1].q > 1000) { x.qty = c[1]; left.push(c[0].txt); return; }
        var r = F[x.f], one = /^[xo]$/.test(c[0].un) ? r.x || r.m : c[0].un === 's' ? r.s || 30 : r.u || r.s || r.m, w = c[1], n = c[0].q;
        var each = w.of || w.each || w.un === 'ml' || /^[xo]$/.test(c[0].un) || Math.abs(Math.log(w.q / one)) < Math.abs(Math.log(w.q / n / one));
        x.qty = { q: each ? n * w.q : w.q, un: 'g', used: 1, txt: c[0].txt + ' ' + w.txt };
      });
    });
  }

  /* ---------- מאכלים שמתארים דבר אחד, כדי שלא ייספרו פעמיים ---------- */
  var LABEL = /יוגורט|חלבון|מעדן|חטיף|משקה|גבינ|קוטג|סקייר|פודינג|לחם/;
  var MILKY = /^(קפוצ׳ינו|לאטה|אייס קפה|ברד קפה|קפה עם חלב|קפה קר עם חלב)$/, DARK = /^(קפה שחור|אספרסו|תה|תה עם סוכר)$/;
  var EGGY = /^(ביצה חביתה|ביצים מקושקשות|חבית|שקשוקה|מצה בריי)/;
  /* מה כבר נמצא בתוך המנה: "פוקה עם אורז ומנגו", "שווארמה בפיתה עם סלט" */
  var HAS = [[/^פוקה/, /אורז|מנגו|אבוקדו|סלמון|טונה|אדממה|מלפפון|גזר|אצות/], [/סושי/, /סלמון|טונה|אבוקדו|אורז|מלפפון/], [/^שקשוקה/, /עגבני/], [/^חמין/, /תפוח אדמה|תפוחי אדמה|שעועית|חיטה/],
    [/^סלט יווני/, /פטה|זיתים|בצל/], [/^קוסקוס עם ירקות/, /ירקות/], [/^(פיצה|משולש פיצה|מגש פיצה)/, /גבינ|מוצרלה|עגבני/], [/^המבורגר בלחמנייה|^ביג מק|^צ׳יזבורגר/, /חסה|עגבני|בצל|מלפפון|קטשופ|^לחמני/],
    [/^ארוחת המבורגר/, /צ׳יפס|קולה|משקה/], [/(שווארמה|פלאפל|שניצל|קבב|פרגית|ירושלמי|סביח).* ב(פיתה|לאפה|בגט|באגט|לחמנייה|צלחת)|^סביח/, /^סלט ישראלי|^סלט כרוב|מלפפון|עגבני|כרוב|בצל|חמוצים|עמבה|סחוג/], [/^שווארמה/, /הודו|עגל|כבש|פרגית|^עוף/], [/^פסטה ברוטב/, /פטריות|שמנת|רוטב/], [/^לזניה/, /גבינ/],
    [/^(ביצה חביתה|ביצת עין|ביצים מקושקשות|חבית)/, /^שמן|^חמאת בקר/], [/^ארוחת/, /צ׳יפס/], [/^מנה חמה/, /פירה|פתיתים|אטריות|נודלס|פסטה|אורז/], [/^גליד/, /^(שוקולד|פיסטוק|חלבה|בננה|תות|מנגו|קוקוס|אגוז|עוגיות|לוטוס|קרמל)/]];
  function inside(a, b) { return HAS.some(function (x) { return x[0].test(a) && x[1].test(b); }); }
  var BREAD = /^(לחמ|פית|לאפ|בגט|באגט|טורטי|כריכ|טוסט|חלה|קרקר|מצה$|בייגל|גבטה|פוקאצ|פריכ)| ב(פיתה|לאפה|בגט|באגט|לחמנייה)/, SWEET = /^(חלבה|גליד|עוג|מאפה|קרואסונ|חטיפ|פודינג|מעדנ|מילקי|ארטיק|מאפינ|דונאט|סופגני|אבקת|שייק|יוגורט|וופל|שוקולד|סקייר)/;
  var FLAVOR = set('וניל שוקולד פיסטוק קרמל מוקה קוקוס לוטוס נוגט אגוזים אגוזי');
  /* השם הכללי ואז המדויק: "דג סלמון", "עוף שוק", "המבורגר ביונד" */
  var KIND = { 'דג': /^(דג|סלמונ|טונה|אמנונ|מושט|בורי|דניס|לברק|בקלה|סול|הרינג|סרדינ|פורל)/, 'עופ': /עופ|פרגי|שוקי|כרע|כנפ|הודו/, 'בשר': /בקר|אנטריקוט|סינטה|פילה|כבש|צלי|קבב|קציצ|המבורגר|סטייק|אסאדו/, 'גבינה': /גבינ|קוטג|פטה|מוצרלה|צדר|לבנה|ריקוטה|פרמזנ/ };
  function become(x, k) { var y = item({ f: k, raw: x.raw, qty: x.qty, sz: x.sz, fry: x.fry, typo: x.typo, ate: x.ate }); return Object.assign(x, y); }
  function amount(x, g, note) { x.grams = Math.round(g); x.est = true; x.note = note; }

  function combine(L, notes) {
    function out(i, why) { if (why) notes.push('״' + L[i].raw + '״ ' + why); L.splice(i, 1); }
    /* "2 ביצים + 1 חלבון": חלבון של ביצה */
    L.forEach(function (x, j) { if (j && x.food === 'אבקת חלבון' && /^חלבונ$/.test(phrase(x.raw)) && x.qty && !x.qty.un && x.qty.q < 10 && L.slice(Math.max(0, j - 2), j).some(function (y) { return /^(ביצ|חבית)/.test(y.food || ''); })) become(x, 'חלבון ביצה'); });
    for (var i = 1; i < L.length; i++) {
      var b = L[i], a = L[i - 1]; if (!b.food || a.cl !== b.cl) continue;
      /* כמות מדויקת שנכתבה נספרת תמיד. "קצת" היא לא כמות */
      var free = !b.qty || b.qty.un === 'some', bn = b.food, h, hit = -1, near = b.on || b.same || b.pre;
      for (h = i - 1; h >= 0 && L[h].cl === b.cl; h--) if (L[h].food) {
        var an = L[h].food;
        if (MILKY.test(an) && (/^(חלב|משקה (סויה|שקדים|שיבולת|קוקוס))/.test(bn) || phrase(b.raw) === 'סויה') && (free || b.on === 'עמ' && !b.qty.un)) { hit = h; break; }
        if ((free || (b.qty.ah && !b.qty.un && /^גליד/.test(an))) && near && (inside(an, bn) || (/ עם /.test(an) && b.on === 'עמ' && shares(an, bn)))) { hit = h; break; }
      }
      if (hit > -1) { out(i, 'לא נספר בנפרד, הוא כבר בתוך ״' + L[hit].raw + '״'); i--; continue; }
      if (!a.food) continue;
      if (MILKY.test(a.food) && /^(שקדים|שיבולת שועל|קוקוס|אורז|סויה)/.test(bn) && free && (b.on === 'על' || b.same)) { a.raw += ' ' + b.raw; out(i); i--; continue; }      // "הפוך על שקדים"
      if (DARK.test(a.food) && /^חלב/.test(bn) && free) { amount(b, 30, 'קצת חלב'); continue; }
      /* "דייסה, 40 גרם שיבולת שועל": סופרים את מה ששקלו */
      if (a.food === 'דייסת שיבולת שועל' && !a.qty && b.qty && /^שיבולת שועל/.test(bn)) { b.on = a.on; b.same = a.same; L.splice(i - 1, 1); i--; continue; }
      if (EGGY.test(a.food) && bn === 'חלבון ביצה' && !a.qty && !a.eggs) { notes.push('החביתה נספרה לפי הביצים והחלבונים שכתבת'); b.on = a.on; b.mat = false; b.same = a.same; L.splice(i - 1, 1); i--; continue; }
      if (/סושי/.test(a.food) && /^(סלמון|טונה|אבוקדו)/.test(bn) && b.qty && b.qty.un === 'u') { become(b, a.food); continue; }
      /* "דנונה פרו עם 20 גרם חלבון": נתון של המוצר */
      if (phrase(b.raw) === phrase('חלבון') && b.qty && b.qty.un === 'g' && LABEL.test(a.food)) { notes.push('״' + num(b.qty.q) + ' גרם חלבון״ נחשב כתיאור של ' + a.raw + ', לא כמאכל נוסף'); out(i); i--; continue; }
      /* "חביתה משתי ביצים", "שקשוקה עם 3 ביצים" היא מנה אחת */
      if (EGGY.test(a.food) && /^ביצ|^מצה/.test(bn) && (b.mat || b.same || b.on === 'עמ' || (/^מצה/.test(a.food) && b.on === 'ו')) && (!b.qty || !b.qty.un)) {
        if (/^ביצ/.test(bn) && b.qty && !a.qty) { var r = F[a.food]; amount(a, /^(ביצה חביתה|ביצים מקושקשות)/.test(a.food) ? b.qty.q * (r.u || 60) : r.m * Math.max(0.5, Math.min(3, b.qty.q / 2)), num(b.qty.q) + (b.qty.q === 1 ? ' ביצה' : ' ביצים')); a.est = false; a.eggs = true; }
        out(i); i--; continue;
      }
      if (/^ביצה קשה$/.test(a.food) && a.qty && !a.qty.un && /^(ביצה חביתה|ביצים מקושקשות)$/.test(bn) && (b.same || b.pre) && !b.on && !b.qty) { a.raw += ' ' + b.raw; amount(Object.assign(a, { name: bn, food: bn }), a.qty.q * (F[bn].u || 60), num(a.qty.q) + (a.qty.q === 1 ? ' ביצה' : ' ביצים')); a.est = false; out(i); i--; continue; }
      /* "פלפל ממולא באורז ובשר" */
      if (/ממולא|קובה|בורקס|סמבוסק|כיסונ|רביולי|מאפה/.test(norm(a.food)) && b.pre && free) { do { out(i, 'לא נספר בנפרד, הוא המילוי'); } while (L[i] && L[i].cl === a.cl && L[i].on === 'ו' && !L[i].qty && L[i].food); i--; continue; }
      var sand = (a.food === 'כריך' || (/^טוסט/.test(a.food) && !a.pre)) && phrase(a.raw).split(' ').length === 1;
      /* "כריך מלחם מלא", "סנדוויץ לחם מלא": הלחם הוא הלחם של הכריך */
      if (sand && BREAD.test(norm(bn)) && (b.same || b.mat || (b.on === 'עמ' && /^(לחמ|לחמני|בגט|פית)/.test(norm(bn))))) { if (!b.qty) amount(b, /^(לחמ|חלה|מצה)/.test(norm(bn)) && !/^לחמני/.test(bn) ? 2 * (F[bn].s || F[bn].u || 30) : F[bn].u || F[bn].m, 'לפי מנה רגילה'); b.on = a.on; b.mat = false; L.splice(i - 1, 1); i--; continue; }
      /* "מרק מדלעת": ממה המנה עשויה */
      if (b.mat && free && /^(מרק|קציצות|לביבות|סלט|תבשיל|מאפה)/.test(a.food) && L[i + 1] && !L[i + 1].on && L[i + 1].cl === b.cl + 1) {
        for (var e = i + 1; L[e] && L[e].food && L[e].cl === L[e - 1].cl + (L[e].on ? 0 : 1) && F[L[e].food].v[0] < 130; e++) if (L[e].on) { if (L[e].qty && !a.qty) { a.qty = L[e].qty; become(a, a.food); } L.splice(i, e - i + 1); break; }
        if (L[i] !== b) { i--; continue; }
      }
      if (b.mat && free) { out(i, 'לא נספר בנפרד, הוא חלק מ״' + a.raw + '״'); i--; continue; }
      if (b.same && !b.on && b.qty && b.qty.ah && !b.qty.un && has(FLAVOR, phrase(b.raw)) && SWEET.test(norm(a.food))) { a.raw += ' ' + b.raw; if (!a.qty) { a.qty = b.qty; become(a, a.food); } out(i); i--; continue; }
      if (b.same && !b.on && !b.qty) {
        /* "חלבה פיסטוק": טעם, לא עוד מאכל */
        if (has(FLAVOR, phrase(b.raw)) && SWEET.test(norm(a.food))) { a.raw += ' ' + b.raw; out(i); i--; continue; }
        var ra = phrase(a.raw), kd = has(KIND, ra) && KIND[ra];
        if ((kd && kd.test(norm(bn))) || (a.food !== bn && phrase(bn).split(' ')[0] === ra && phrase(b.raw).split(' ')[0] !== ra)) { a.raw += ' ' + b.raw; become(a, bn); out(i); i--; continue; }
      }
      /* אותו מאכל בשני שמות צמודים: "פתיבר שמונה ביסקוויטים" */
      if (b.same && !b.on && a.food === bn) { if (b.qty) { b.on = a.on; b.same = a.same; L[i - 1] = b; } out(i); i--; continue; }
      /* "שייק של בננה, כוס חלב וסקופ חלבון": סופרים את המרכיבים */
      if (a.food === 'שייק פירות' && phrase(a.raw) === phrase('שייק') && !a.qty && (b.on === 'עמ' || b.on === 'על' || b.same)) { notes.push('השייק נספר לפי מה שכתבת שיש בו'); L.splice(i - 1, 1); i--; continue; }
      if (/^שייק (בננה|פירות)$/.test(a.food) && !/^שייק( של)?( בננה)?$/.test(phrase(a.raw)) && /^(חלב|משקה)/.test(bn) && free) { out(i, 'לא נספר בנפרד, הוא כבר בתוך ״' + a.raw + '״'); i--; continue; }
      if (a.food === 'שייק בננה' && !a.qty && /^(חלב|יוגורט|משקה|אבקת חלבון|שיבולת|חמאת בוטנים)/.test(bn)) { notes.push('השייק נספר לפי מה שכתבת שיש בו'); a.raw = 'בננה'; become(a, 'בננה'); continue; }
      /* "כריך עם חביתה וגבינה", "טוסט טונה": לחם, ומה שבפנים */
      if (sand && (b.on === 'עמ' || b.same)) {
        var n = a.qty ? a.qty.q : 1; a.name = a.food = 'לחם לבן'; a.slices = 1;
        amount(a, 2 * (F['לחם לבן'].s || 30) * n, (n === 1 ? 'שתי' : num(2 * n)) + ' פרוסות לחם');
      }
    }
    /* "הזמנו פיצה, ואני אכלתי שלושה משולשים": נספר רק מה שנאכל */
    for (i = 0; i < L.length; i++) if (L[i].made && L[i].food && !L[i].qty && !L[i].ate) {
      var mw = phrase(L[i].food.split(' ')[0] + ' ' + L[i].raw).split(' ').filter(function (x) { return x.length > 2 && !has(DESC, x) && x !== 'ארוחת'; });
      if (L.some(function (x, j) { return j > i && x.food && x.made !== L[i].made && (x.food === L[i].food || mw.indexOf(phrase(x.raw).split(' ')[0]) > -1 || mw.indexOf(phrase(x.food).split(' ')[0]) > -1 || (mw.length && phrase(x.raw + ' ' + x.food).split(' ').indexOf(phrase(L[i].raw).split(' ')[0]) > -1)); })) { L.splice(i, 1); i--; }
    }
    /* מה ששמים בתוך פיתה או סלט הוא פחות ממנה שלמה */
    L.forEach(function (b, i) {
      if (!b.food || b.qty || !i || /^(מיצ|תה|קפה|מימ|משקה|קולה|בירה|יינ|שייק|לימונדה|אייס)/.test(norm(b.food))) return;
      for (var h = i - 1, by = b.on === 'עמ' || b.on === 'על'; h >= 0 && L[h].cl === b.cl && L[h].food; h--) {
        var v = F[b.food].v, an = norm(L[h].food), bread = BREAD.test(an), m = F[b.food].m; if (L[h].slices || / עמ /.test(phrase(L[h].raw))) by = true;
        if (/^צ׳יפס/.test(b.food) && /המבורגר/.test(an)) return;
        if (bread && by && !BREAD.test(norm(b.food)) && !(/^סלט/.test(b.food) && b.on === 'ו' && !/ ב/.test(an))) { var cap = v[0] < 60 ? 40 : v[1] < 12 ? 60 : 999; if (m > cap && v[0] > 5) amount(b, cap, 'תוספת בתוך ה' + L[h].raw.split(' ')[0]); return; }
        if (/^סלט/.test(an) && F[L[h].food].v[0] < 80 && v[0] < 110 && v[1] < 6 && m > 60 && !BREAD.test(norm(b.food)) && !/^(מרק|מיצ|תה|קפה|סלט|אורז|פסטה|תפוחי)/.test(norm(b.food)) && (by || b.same)) { amount(b, 60, 'תוספת בסלט'); return; }
        if (L[h].on === 'עמ' || L[h].on === 'על') by = true;
      }
    });
    /* ירק או בשר מטוגן: השמן הוא שורה משלו, שאפשר לתקן או להוריד */
    for (i = 0; i < L.length; i++) if (L[i].fry && F['שמן קנולה'] && !L.some(function (x) { return x.cl === L[i].cl && /^(שמן|חמאת בקר)/.test(x.food || ''); })) {
      L.splice(i + 1, 0, { name: 'שמן קנולה', raw: 'שמן לטיגון', food: 'שמן קנולה', grams: 10, est: true, note: 'שמן הטיגון של ' + L[i].raw + ', הערכה', cl: L[i].cl }); i++;
    }
    return L;
  }
  function shares(a, b) { var w = phrase(a).split(' '); return phrase(b).split(' ').some(function (x) { return x.length > 2 && !has(DESC, x) && w.indexOf(x) > -1; }); }

  /* כמה גרם. est=true כשהמספר הוא ניחוש שלנו ולא משהו שנכתב */
  var PIECE = /^(קציצה|קציצת|נקניקייה|נקניקיה|קבב|לביבה|לביבת|שניצלונ|אצבע|כנפ|עוגיה|עוגייה|עוגית|עוגיית|פריכית|שוק|תמר|עלה|אגוז|שקד|זית|שיפוד|נאגט|סיגר|קרקר|קוביה)( |$)/;
  var PIECES = /^(כדור|כדורי|כדורימ|קבבימ|קציצות|שיפודימ|שיפודי|נקניקיות|שניצלימ|פרגיות)/;
  function item(x) {
    var r = F[x.f], q = x.qty, g, est = false, note = '', f = x.f;
    /* "ביצים מטוגנות" הן ביצי עין, והשמן כבר בפנים */
    if (x.fry && f === 'ביצה קשה' && F['ביצת עין']) { f = 'ביצת עין'; r = F[f]; }
    /* "1/4 עוף", "1/2 עוף בגריל" */
    if (q && !q.un && f === 'עוף שלם בתנור' && (q.q === 0.25 || q.q === 0.5)) { f = q.q === 0.5 ? 'חצי עוף בתנור' : 'רבע עוף בתנור'; r = F[f]; q = null; }
    var sz = (x.sz || 1) * ((q && q.sz) || 1); if (q && q.un === 'x' && sz < 1 && r.x <= 100) sz = 0.6;
    if (f === 'דייסת שיבולת שועל' && q && q.un === 'g' && q.q <= 90 && F['שיבולת שועל יבשה']) { f = 'שיבולת שועל יבשה'; r = F[f]; }
    if (q && /^(משולש|חתיכ|פרוס)/.test(q.uw || '') && /^(מגש פיצה|פיצה מרגריטה)$/.test(f)) { f = 'משולש פיצה'; r = F[f]; }
    /* "גו 25 גרם", "יוגורט פרו 20 גרם": כמה חלבון יש במוצר, לא כמה הוא שוקל */
    if (q && q.un === 'g' && !q.used && q.q >= 10 && q.q <= 45 && /^(יוגורט|מעדן|משקה|שייק) חלבון/.test(f)) { note = '״' + num(q.q) + ' גרם״ נחשב כחלבון שבמוצר, ונספרה מנה של ' + gr(r.m); q = null; }
    if (q && q.un === 'm' && f === 'חומוס מוכן' && F['מנת חומוס']) { f = 'מנת חומוס'; r = F[f]; }
    if (q && q.un === 'u' && /^מרק/.test(f)) { q = null; note = 'נספרה קערה אחת'; }
    /* "3 כדורי פלאפל בפיתה": פיתה אחת */
    if (q && q.q > 1 && / ב(פיתה|לאפה|לחמנייה|בגט)/.test(f) && (/^(u)$/.test(q.un) && !/^(יח|פית)/.test(norm(q.uw)) || PIECES.test(phrase(x.raw)))) { q = null; note = 'נספר כמנה אחת'; }
    if (!q) {
      var one1 = r.u && r.m > r.u && PIECE.test(phrase(x.raw));
      g = (x.whole && r.w ? r.w : one1 ? r.u : r.m) * sz; est = true; note = note || (one1 ? 'יחידה אחת' : x.whole && r.w ? 'שלם' : 'הערכה: ' + (sz === 1 ? 'מנה' : sz > 1 ? 'מנה גדולה' : 'מנה קטנה') + ' של ' + gr(g));
    }
    else if (q.un === 'k') { g = r.v[0] ? q.q / r.v[0] * 100 : 0; note = 'לפי הקלוריות שכתבת'; }
    else if (q.un === 'g' || q.un === 'ml') { g = q.q; if (q.used) note = q.txt; }
    else if (q.un === 'kg' || q.un === 'l') g = q.q * 1000;
    else if (q.un === 'some') { g = r.m * q.q; est = true; note = q.q < 1 ? 'קצת: הערכה של ' + gr(g) : 'הרבה: הערכה של ' + gr(g); }
    else if (q.un === 'z') { g = 1; est = true; }
    else if (!q.un) {
      /* מספר בלי יחידה: "2 ביצים", "12 שקדים", אבל "חזה עוף 200" הוא גרמים */
      var small = r.u && r.u <= 5, whole = r.w || (!r.u && r.x && r.x <= 2.5 * r.m ? r.x : 0);
      if ((q.q < 1 || x.whole) && whole) { g = q.q * whole * sz; est = true; note = num(q.q) + ' מתוך ' + gr(whole * sz); }     // "חצי פיצה", "רבע עוגה"
      else if (q.q >= 20 && (!small || q.gm || q.q >= 60)) g = q.q;
      else if (q.gm && q.q >= 5 && !(r.u >= 25 && q.q <= 12)) g = q.q;                                       // "אורז 150 שמן 10"
      else if (!r.u && !r.s && q.q >= 5) g = q.q;
      else { var one = (f === 'ביצה חביתה' && /^חביתות/.test(phrase(x.raw))) || (small && q.q < 1) || (/^צ׳יפס/.test(f) && q.q <= 4 && !/ציפסימ/.test(phrase(x.raw))) ? r.m : r.u || r.s || (r.x && r.x <= 2.5 * r.m ? r.x : r.m); g = q.q * one * sz; est = !r.u; note = num(q.q) + ' × ' + gr(one * sz); }
    } else {
      var w = q.un === 'u' && q.q >= 4 && r.u >= 150 && r.s ? { g: r.s } : q.un === 'u' && /^(חתיכ|קובי)/.test(q.uw || '') && r.u >= 100 && r.v[0] < 120 && r.v[1] < 4 ? { g: 40, est: true } : unit(r, q.un, f); g = q.q * w.g * sz; est = !!w.est;
      note = w.say || num(q.q) + ' ' + UNIT_HE[q.un][q.q > 1 ? 1 : 0] + (q.q === 1 ? '' : ' × ' + gr(w.g * sz));
    }
    if (q && q.mid) est = true;
    if (x.ate) { g *= x.ate; note += (note ? ', ' : '') + 'פחות מה שהשארת'; }
    if (g * r.v[0] / 100 > 2500) { est = true; note = 'זו כמות גדולה מאוד, כדאי לבדוק'; }
    return { name: f, raw: x.raw, food: f, grams: Math.max(0, Math.min(5000, g >= 10 ? Math.round(g) : Math.round(g * 10) / 10)), est: est, note: note, typo: !!x.typo, qty: x.qty, sz: x.sz, ate: x.ate,
      fry: !!x.fry && !/מטוגנ|חביתה|עינ|מקושקש|שניצל|ציפס/.test(norm(f)) };
  }
  function unit(r, un, f) {
    var liquid = r.c >= 225;
    if (un === 'c') return r.c ? { g: r.c } : { g: 150, est: true };
    if (un === 't') return r.t ? { g: r.t } : { g: 15, est: true };
    if (un === 'p') return r.p ? { g: r.p } : { g: r.t ? r.t / 3 : 5, est: !r.t };
    if (un === 's') return r.s ? { g: r.s } : { g: r.u && r.u < 60 ? r.u : 30, est: true };
    if (un === 'n') return { g: r.u || r.m };
    if (un === 'u') return r.u ? { g: r.u } : r.s ? { g: r.s } : { g: Math.min(r.m, 60), est: true };
    if (un === 'o') return r.x && r.x !== 330 ? { g: r.x } : { g: /בירה|סיידר/.test(f) ? 330 : 500, est: true };
    if (un === 'x') return r.x || r.w ? { g: r.x || r.w } : liquid ? { g: 330, est: true } : { g: r.m, est: true, say: 'לא ידוע לי משקל האריזה, נספרה מנה אחת' };
    if (un === 'b') return { g: r.c ? r.c * 1.5 : Math.max(r.m, 200), est: true };
    if (un === 'd') return { g: r.c && !liquid ? r.c * 1.5 : r.m * 1.2, est: true };
    if (un === 'h') return { g: r.c ? r.c * 0.22 : 30, est: true };
    if (un === 'i') return { g: 15, est: true };
    if (un === 'e') return { g: 120, est: true };
    if (un === 'f') return { g: 50, est: true };
    if (un === 'q') return { g: r.s || 16, est: true };
    return { g: r.m };
  }
  function num(v) { var f = { '0.5': 'חצי', '0.25': 'רבע', '0.75': 'שלושת רבעי', '0.33': 'שליש' }, s = String(Math.round(v * 100) / 100); return f[s] || s; }
  function gr(g) { return (g >= 10 ? Math.round(g) : Math.round(g * 10) / 10) + ' גרם'; }

  /* מאכלים דומים להחלפה: לפי מה שנכתב, ואז אותה משפחה. למאכל לא מוכר: מה שנשמע הכי דומה */
  function alts(x) {
    load();
    var w = phrase(x.raw || x.name).split(' ').filter(function (a) { return a.length > 1 && !has(DESC, a) && !talk(a); }), head = x.food ? phrase(x.food).split(' ')[0] : '', sc = {};
    Object.keys(PH).forEach(function (l) {
      var p = l.split(' '), s = 0, k = PH[l].k;
      w.forEach(function (a) { var c = canon(a); p.forEach(function (b, j) { if (b === a) s += 5 - Math.min(j, 2); else if (canon(b) === c) s += 3; else if (a.length > 3 && b.indexOf(a.slice(0, 4)) === 0) s += 1; }); });
      if (head && p[0] === head) s += 2;
      if (s) sc[k] = Math.max(sc[k] || 0, s);
    });
    var out = Object.keys(sc).filter(function (k) { return k !== x.food; }).sort(function (a, b) { return sc[b] - sc[a] || a.length - b.length; }).slice(0, 12);
    if (!x.food && out.length < 6 && w.length) {
      var s = snd(w.join(' ')), far = {}; Object.keys(PH).forEach(function (l) { if (Math.abs(l.length - s.length) < 4) { var d = dist(s, snd(l), 4), k = PH[l].k; if (d < 5 && (far[k] == null || d < far[k])) far[k] = d; } });
      Object.keys(far).sort(function (a, b) { return far[a] - far[b]; }).forEach(function (k) { if (out.length < 10 && out.indexOf(k) < 0) out.push(k); });
    }
    return out;
  }

  /* ---------- חישוב ---------- */
  function part(x) {
    if (!x.food) return { k: +x.kcal || 0, p: 0, c: 0, f: 0 };
    var v = F[x.food].v, g = (+x.grams || 0) / 100; return { k: v[0] * g, p: v[1] * g, c: v[2] * g, f: v[3] * g };
  }
  function total(L) { return L.reduce(function (a, x) { var y = part(x); a.k += y.k; a.p += y.p; a.c += y.c; a.f += y.f; return a; }, { k: 0, p: 0, c: 0, f: 0 }); }
  function counts(x) { return x.food ? x.grams > 0 : x.kcal > 0; }
  function title(L) {
    var n = L.map(function (x) { return x.swapped ? x.food : x.raw || x.name; }).join(', ');
    return n.length > 80 ? n.slice(0, 79).replace(/[,\s]+[^,]*$/, '') + '…' : n;
  }

  /* ---------- מסך ---------- */
  var H = null, FOR = '', M = fresh();
  function fresh() { return { text: '', items: [], left: [], notes: [], msg: '', ask: '', pass: '' }; }
  function init(h) { H = h; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var INP = 'background:var(--ink);border:1px solid var(--line);border-radius:9px;color:var(--tx);font-family:inherit;min-width:0;box-sizing:border-box';
  var MT = 'style="font-size:12.5px;line-height:1.6"';
  function box() { return H && window.EBLib && window.EBFoodData ? '<div data-tx-root>' + inner() + '</div>' : ''; }
  function paint(focus) {
    var r = document.querySelector('[data-tx-root]'); if (!r) return;
    r.innerHTML = inner(); keep();
    if (focus) { var e = r.querySelector(focus); if (e) e.focus({ preventScroll: true }); }
  }
  function mine() { var who = H.token(); if (FOR !== who) { FOR = who; M = draft() || fresh(); } }
  /* טיוטה בטלפון: מה שנכתב ולא נשמר חוזר גם אם הדף נטען מחדש. נמחק בשמירה, בניקוי, או אחרי 12 שעות */
  var DRAFT = 'eb_food_draft';
  function tag() { for (var h = 7, i = 0, s = String(FOR); i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function keep() {
    try {
      if (!M.text.trim() && !M.items.length) return localStorage.removeItem(DRAFT);
      localStorage.setItem(DRAFT, JSON.stringify({ who: tag(), at: Date.now(), text: M.text, items: M.items.map(function (x) { return Object.assign({}, x, { alts: undefined }); }), left: M.left, notes: M.notes }));
    } catch (e) { }
  }
  function draft() {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (!d) return null;
      if (d.who !== tag() || !(Date.now() - d.at < 432e5) || !Array.isArray(d.items)) { if (d.who === tag()) localStorage.removeItem(DRAFT); return null; }
      load(); return Object.assign(fresh(), { text: String(d.text || ''), items: d.items.filter(function (x) { return x && (!x.food || F[x.food]); }), left: d.left || [], notes: d.notes || [] });
    } catch (e) { return null; }
  }
  function line(x) {
    var y = part(x); if (!x.food) return y.k ? Math.round(y.k) + ' קק״ל' : 'לא נספר עדיין';
    return Math.round(y.k) + '\u00a0קק״ל · חלבון\u00a0' + Math.round(y.p) + ' · פחמימות\u00a0' + Math.round(y.c) + ' · שומן\u00a0' + Math.round(y.f);
  }
  /* כשיש כמות שניחשנו, גם הסכום הוא בערך */
  function about(L) { return L.some(function (x) { return x.food && x.grams > 0 && (x.est || x.typo) && part(x).k >= 1; }) ? 'בערך ' : ''; }
  function totalHtml() {
    var t = total(M.items);
    return '<b style="font-family:Heebo;font-size:20px">' + about(M.items) + Math.round(t.k) + ' קק״ל</b><br>חלבון ' + Math.round(t.p) + ' · פחמימות ' + Math.round(t.c) + ' · שומן ' + Math.round(t.f);
  }
  function missing() {
    var n = M.items.filter(function (x) { return !counts(x); }).map(function (x) { return '״' + (x.raw || x.name) + '״'; });
    return n.length ? n.join(', ') + (n.length === 1 ? ' לא נספר' : ' לא נספרו') + '. אפשר לתקן בשורה, או להוריד.' : '';
  }
  function row(x, i) {
    var a = x.alts || (x.alts = alts(x)), sub = [];
    if (x.note) sub.push(esc(x.food ? x.note : 'כתבת: ' + x.note));
    if (x.typo) sub.push('כתבת ״' + esc(x.raw) + '״, וזה ניחוש. כדאי לבדוק');
    var sel = '<select data-tx-sel="' + i + '" aria-label="' + (x.food ? 'המאכל' : 'לבחור מאכל במקום ' + esc(x.raw)) + '" onchange="EBMealText.swap(' + i + ',this.value)" style="' + INP + ';flex:1;width:0;padding:9px 10px;font-size:15px;text-overflow:ellipsis">'
      + (x.food ? '<option value="' + esc(x.food) + '" selected>' + esc(x.food) + '</option>' : '<option value="" selected>' + esc(x.raw) + ' (לא במאגר)</option>')
      + a.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + '</option>'; }).join('') + '</select>';
    var amt = x.food
      ? '<input aria-label="גרמים: ' + esc(x.food) + '" type="number" inputmode="decimal" min="0" max="5000" value="' + x.grams + '" oninput="EBMealText.set(' + i + ',this.value)" style="' + INP + ';width:68px;padding:9px 6px;font-size:16px;text-align:center;flex:none"><span class="mt" style="font-size:12px;flex:none">גרם</span>'
      : '<input aria-label="קלוריות: ' + esc(x.raw) + '" type="number" inputmode="numeric" min="0" max="5000" value="' + (x.kcal || '') + '" placeholder="?" oninput="EBMealText.set(' + i + ',this.value)" style="' + INP + ';width:68px;padding:9px 6px;font-size:16px;text-align:center;flex:none"><span class="mt" style="font-size:12px;flex:none">קק״ל</span>';
    /* השם בשורה שלמה, ומתחתיו הכמות והחישוב: בטלפון צר שם מאכל ארוך לא נחתך */
    return '<div style="padding:10px 0;border-top:1px solid var(--line)"><div style="display:flex;gap:4px;align-items:center">' + sel
      + '<button data-tx-drop="' + i + '" aria-label="להוריד ' + esc(x.raw || x.name) + '" onclick="EBMealText.drop(' + i + ')" style="background:none;border:0;color:var(--dim);font-size:16px;cursor:pointer;width:40px;height:40px;flex:none;line-height:1">✕</button></div>'
      + '<div style="display:flex;gap:6px;align-items:center;margin-top:7px">' + amt
      + '<div class="mt" style="font-size:12px;line-height:1.5;flex:1;min-width:0"><span data-tx-line="' + i + '">' + line(x) + '</span>'
      + '<span data-tx-note="' + i + '">' + (sub.length ? '<br><span' + (x.est || x.typo ? ' style="color:var(--or)"' : '') + '>' + sub.join(' · ') + '</span>' : '') + '</span></div></div></div>';
  }
  function inner() {
    mine();
    var on = M.items.length;
    var h = '<div data-tx style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">'
      + '<label for="tx_in" style="display:block;font-family:Heebo;font-weight:700;font-size:14.5px;margin-bottom:4px">' + (on ? 'עוד משהו?' : '✍️ מה אכלת?') + '</label>'
      + (on ? '' : '<div class="mt" ' + MT + '>כותבים רגיל, או מכתיבים במיקרופון של המקלדת. האפליקציה מחשבת לבד.</div>')
      + '<textarea id="tx_in" rows="' + (on ? 1 : 2) + '" enterkeyhint="done" placeholder="' + (on ? 'למשל: כף טחינה' : 'למשל: 150 גרם חזה עוף, כוס אורז וסלט') + '" oninput="EBMealText.type(this.value)" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey&&!event.isComposing){event.preventDefault();EBMealText.run()}" style="' + INP + ';width:100%;padding:10px 11px;font-size:16px;line-height:1.5;margin-top:7px;resize:vertical">' + esc(M.text) + '</textarea>'
      + '<button class="btn' + (on ? ' ghost' : '') + '" onclick="EBMealText.run()" style="width:100%;margin-top:7px">' + (on ? 'להוסיף לרשימה' : 'חישוב') + '</button>'
      + '<div role="status">' + (M.msg ? '<div style="font-size:13px;line-height:1.55;color:var(--or);margin-top:8px">' + esc(M.msg) + '</div>' : '') + '</div>';
    if (on) {
      h += '<div data-tx-list tabindex="-1" style="margin-top:12px;outline:none"><div data-tx-total aria-live="polite" style="font-size:12.5px;line-height:1.6;margin-bottom:8px">' + totalHtml() + '</div>'
        + M.items.map(row).join('')
        + (M.left.length ? '<div class="mt" ' + MT + '>לא הבנתי: ' + M.left.map(function (w) { return '״' + esc(w) + '״'; }).join(', ') + '. זה לא נספר, ואפשר לכתוב במילים אחרות.</div>' : '')
        + M.notes.map(function (n) { return '<div class="mt" ' + MT + '>' + esc(n) + '.</div>'; }).join('')
        + '<div data-tx-miss style="font-size:12.5px;line-height:1.6;color:var(--or)">' + esc(missing()) + '</div>'
        + '<div class="mt" style="font-size:12px;line-height:1.6;margin-top:6px">זו הערכה. אם הכמות לא נכונה מתקנים את הגרמים, ואם המאכל לא נכון לוחצים על השם ובוחרים אחר.</div>'
        + '<div role="status" data-tx-ask>' + (M.ask ? '<div style="font-size:13px;line-height:1.55;color:var(--or);margin-top:8px">' + esc(M.ask) + '</div>' : '') + '</div>'
        + '<div style="display:flex;gap:8px;margin-top:10px"><button data-tx-save class="btn" style="flex:1;margin:0" onclick="EBMealText.save()">אכלתי, להוסיף להיום</button>'
        + '<button class="btn ghost" style="flex:none;margin:0" onclick="EBMealText.reset()">ניקוי</button></div></div>';
    }
    return h + '</div>';
  }

  /* ---------- פעולות ---------- */
  var MAX = 3000;
  function type(v) { M.text = String(v); keep(); }
  function run() {
    var el = document.getElementById('tx_in'); if (el) type(el.value);
    if (!M.text.trim()) { M.msg = 'קודם כותבים מה אכלת.'; paint('#tx_in'); return false; }
    /* טקסט ארוך מאוד: מחשבים את ההתחלה, והשאר מחכה בתיבה ולא נעלם */
    var now = M.text, rest = '';
    if (now.length > MAX) { var cut = Math.max(now.lastIndexOf('\n', MAX), now.lastIndexOf(',', MAX), now.lastIndexOf('.', MAX)); if (cut < MAX / 2) cut = now.lastIndexOf(' ', MAX); if (cut < 1) cut = MAX; rest = now.slice(cut + 1).trim(); now = now.slice(0, cut); }
    var r = parse(now);
    if (!r.items.length) { M.msg = (r.notes.length ? r.notes.join('. ') + '. ' : '') + 'לא מצאתי כאן אוכל. אפשר לכתוב למשל: 2 ביצים, פרוסת לחם וסלט.'; paint('#tx_in'); return false; }
    M.items = M.items.concat(r.items); M.left = M.left.concat(r.left); M.notes = M.notes.concat(r.notes); M.text = rest; M.ask = M.pass = '';
    M.msg = rest ? 'הטקסט ארוך, אז חישבתי את החלק הראשון. ההמשך נשאר בתיבה, ואפשר להוסיף גם אותו.' : '';
    paint('[data-tx-list]'); return true;
  }
  /* מתעדכנים רק המספרים, כדי שהמקלדת לא תיסגר באמצע הקלדה */
  function sums(i) {
    var q = function (s) { return document.querySelector(s); }, x = M.items[i], l = q('[data-tx-line="' + i + '"]'), n = q('[data-tx-note="' + i + '"]'), t = q('[data-tx-total]'), m = q('[data-tx-miss]');
    if (l) l.textContent = line(x); if (n) n.textContent = ''; if (t) t.innerHTML = totalHtml(); if (m) m.textContent = missing();
  }
  function setQ(i, v) {
    var x = M.items[i]; if (!x) return; var g = Math.max(0, Math.min(5000, Math.round((+v || 0) * 10) / 10));
    if (x.food) { x.grams = g; x.man = true; x.est = false; x.note = ''; x.typo = false; } else x.kcal = Math.round(g);
    sums(i); keep();
  }
  /* מאכל אחר: מה שנכתב נשאר, והכמות מחושבת מחדש לפי המאכל החדש. מה שהיה קודם נשאר ברשימה, כדי שאפשר יהיה לחזור */
  function swap(i, k) {
    var x = M.items[i]; if (!x || !F[k]) return;
    var was = x.food, y = item({ f: k, raw: x.raw, qty: x.qty, sz: x.sz, ate: x.ate });
    if (was && !x.est && (x.man || !x.qty)) { y.grams = x.grams; y.est = false; y.note = ''; }
    x.alts = (was ? [was] : []).concat(x.alts || []).filter(function (a, n, L) { return a !== k && L.indexOf(a) === n; });
    x.food = x.name = k; x.grams = y.grams; x.est = y.est; x.note = y.note; x.typo = false; x.fry = false; x.kcal = 0; x.swapped = true;
    paint('[data-tx-sel="' + i + '"]');
  }
  function drop(i) {
    M.ask = ''; M.items.splice(i, 1); if (!M.items.length) return reset('#tx_in');
    paint('[data-tx-drop="' + Math.min(i, M.items.length - 1) + '"]');
  }
  function reset(focus) { M = fresh(); paint(focus); }
  function save() {
    /* נשאר משהו בתיבה: קודם מוסיפים אותו לרשימה, ורק בלחיצה הבאה שומרים */
    var el = document.getElementById('tx_in'); if (el) type(el.value);
    var w = M.text.trim();
    if (w && w !== M.pass) {
      /* ההודעה ליד הכפתור שנלחץ, כי התיבה כבר מחוץ למסך */
      if (run()) M.ask = 'הוספתי לרשימה גם את מה שנשאר כתוב. בודקים, ולוחצים שוב כדי לשמור.';
      else { M.ask = 'עוד לא נשמר. לא מצאתי אוכל ב״' + (w.length > 40 ? w.slice(0, 40) + '…' : w) + '״. לחיצה נוספת תשמור בלי זה.'; M.msg = ''; M.pass = w; }
      H.toast('עוד לא נשמר. לחיצה נוספת שומרת'); paint('[data-tx-save]'); var sv = document.querySelector('[data-tx-save]'); if (sv) sv.scrollIntoView({ block: 'nearest' }); return;
    }
    var L = M.items.filter(counts), t = total(L);
    if (!L.length) { H.toast('צריך לפחות מאכל אחד עם כמות'); return; }
    H.log({ name: title(L), k: Math.round(t.k), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f) });
    H.toast('נרשם: ' + about(L) + Math.round(t.k) + ' קק״ל');
    M = fresh(); keep(); H.repaint();
  }

  window.EBMealText = { init: init, box: box, type: type, run: run, set: setQ, swap: swap, drop: drop, reset: reset, save: save,
    parse: parse, total: total, alts: alts, _tokens: function (s) { load(); return tokens(s); }, _foods: function () { load(); return F; }, _phrases: function () { load(); return PH; } };
})();
