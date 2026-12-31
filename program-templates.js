/* =====================================================================
   BAUER POWER — תוכניות מוכנות
   ---------------------------------------------------------------------
   חלון אחד מלשונית התוכנית של מתאמן. נובמבר 2026, אחרי "תעשה את זה
   מקצועי, לפי איך שאני מאמן, תסתכל על דוגמאות אצל מתאמנים אחרים":

   1. בונה תוכנית — בוחרים מטרה, כמה ימי כוח (1-6), מקום, רמה ותוספות,
      והתוכנית נבנית מהימים של אראל עצמו:
        - שלושת ימי המכון, המוביליטי והמתיחות של "התוכנית שלי" (EB5
          ב-builder.js) — בדיוק כמו אצל 14-18 מתאמנים בפועל;
        - רגליים B וכוח מתפרץ (EB_EXTRA ב-builder.js);
        - פול באדי, ידיים וליבה, משקל גוף וגוף מלא בבית — בנויים מאותם
          תרגילים ובאותו מבנה כמו הימים שלו אצל מתאמנים;
        - אירובי Z2 ואינטרוולים מ-cardio.js, עם הדופק של המתאמן.
      בבית ובפארק כל תרגיל מתחלף בתרגיל המקביל שיש במקום. למתחיל מוט
      חופשי טכני מתחלף במכונה או במשקולות. המרשם לפי המטרה בא מהטבלה של
      "התאמה למטרה" (exercise-ui.js) — אותה טבלה שהמאמן כבר עובד איתה.
   2. הוספת יום אחד לתוכנית שיש לו — אותם ימים, אחרי הימים הקיימים.
   3. שינוי לתוכנית שיש לו — "כבד וקצר" ו"כבד ובינוני".

   שמות התרגילים לא משתנים בשינויים, ולכן "מה עשית בפעם הקודמת" ממשיך
   לעבוד (היומן מחפש לפי שם). כל החלה מוצגת קודם, נשמרת מיד ואפשר לבטל.
   רק הימים משתנים: יעדים, תזונה, חימום ומוביליות נשארים.

   הכול גנרי. הקובץ בריפו פומבי — אין כאן שום מידע על מתאמן.
   ===================================================================== */
(function () {
  'use strict';

  // חותמת גרסה — index.html משווה אליה כדי לזהות קובץ ישן במטמון
  (window.EB_MOD = window.EB_MOD || {})['templates'] = 'v319';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }

  /* ══════════ סופרסט ══════════
     אין שדה סופרסט בתוכנית, ולכן הוא נכתב בהערה של שני התרגילים.
     לראשון מנוחה של 15 שניות — זמן המעבר לתחנה הבאה. אפס לא עובד:
     דף המתאמן מפרש מנוחה ריקה או אפס כדקה וחצי. */
  var SS1 = 'סופרסט עם התרגיל הבא — בלי מנוחה ביניהם.';
  var SS2 = 'סופרסט עם התרגיל הקודם — המנוחה אחרי שניהם.';
  var SS_RE = /^סופרסט עם התרגיל (הבא|הקודם) — [^.]*\.\s*/;
  function cleanNote(n) { return String(n == null ? '' : n).replace(SS_RE, '').trim(); }
  function linkPair(a, b) {
    a.rest = '15';
    var na = cleanNote(a.note), nb = cleanNote(b.note);
    a.note = SS1 + (na ? ' ' + na : '');
    b.note = SS2 + (nb ? ' ' + nb : '');
  }

  /* שורה בתוכנית — אותם שדות ובאותו סדר כמו שורה שהמאמן מקליד */
  function row(name, sets, reps, rest, note) {
    return { name: name, sets: String(sets == null ? '' : sets), reps: String(reps == null ? '' : reps),
             rest: rest == null ? '' : String(rest), weight: '', note: note || '' };
  }

  /* ══════════ מטרה, מקום, רמה, תוספות ══════════ */
  var GOALS = [
    ['mine', 'כמו שאני כותב'], ['strength', 'כוח'], ['heavy', 'כבד וקצר'], ['heavymod', 'כבד ובינוני'],
    ['mass', 'מסה'], ['cut', 'חיטוב'], ['base', 'כושר כללי']
  ];
  var PLACES = [['gym', 'מכון'], ['home', 'בית'], ['out', 'פארק']];
  var LEVELS = [['beg', 'מתחיל'], ['mid', 'בינוני'], ['adv', 'מתקדם']];
  var EXTRAS = [
    ['mob', 'מוביליטי'], ['stretch', 'מתיחות'], ['z2', 'אירובי Z2'], ['z4', 'אינטרוולים'],
    ['bw', 'משקל גוף'], ['bwdb', 'גוף מלא בבית'], ['power', 'כוח מתפרץ']
  ];
  /* כמה ימי כוח → אילו ימים. 3 = שלושת ימי המכון של אראל; מעבר לזה
     נוספים הימים שהוא עצמו מוסיף למתאמנים (רגליים B, ידיים וליבה). */
  var SPLIT = {
    1: ['fullA'],
    2: ['fullA', 'fullB'],
    3: ['back', 'chest', 'legs'],
    4: ['back', 'chest', 'legs', 'legsB'],
    5: ['back', 'chest', 'legs', 'legsB', 'arms'],
    6: ['back', 'chest', 'legs', 'legsB', 'arms', 'fullB']
  };

  /* הערה כללית לפי המטרה. נכנסת רק אם מסמנים (ברירת מחדל: רק כשאין
     הערה). ל"כמו שאני כותב" אין — ההנחיות כבר בתוך התרגילים. */
  var NOTE = {
    strength: 'כוח: בתרגילים המרכזיים 3-5 חזרות כבדות. שני הסטים הראשונים חימום, אחריהם סטי העבודה. '
      + 'מנוחה מלאה (3 דקות) — הכוח הוא המטרה, לא הדופק. טכניקה לפני משקל, בלי כשל.',
    heavy: 'בלוק כוח: 6-8 חזרות במשקל כבד. בסטי העבודה לסיים עם 1-2 חזרות ברזרבה — לא לכשל. '
      + 'כשכל סטי העבודה מגיעים ל-8 חזרות נקיות, מעלים משקל (2.5-5 ק״ג במוט, משקולת אחת למעלה). '
      + 'סופרסט = שני תרגילים ברצף, והמנוחה אחרי שניהם. אימון של כ-40-50 דקות.',
    heavymod: '6-8 חזרות = משקל כבד: לסיים כל סט עם 1-2 חזרות ברזרבה. 8-10 חזרות = משקל בינוני: '
      + '2-3 חזרות ברזרבה וטכניקה מושלמת. בתרגילי מוט ומשקולות חופשיות — בלי כשל. כשכל הסטים מגיעים '
      + 'לקצה העליון של הטווח, מעלים משקל.',
    mass: 'בניית שריר: הסט האחרון בכל תרגיל קרוב לכשל — חזרה אחת ברזרבה. כשמגיעים לקצה העליון של '
      + 'הטווח בכל הסטים, מעלים משקל. לאכול לפי היעד הקלורי ולישון 7-9 שעות.',
    cut: 'חיטוב: מנוחות קצרות ודופק גבוה, אבל לשמור על המשקלים כמה שאפשר — זה מה ששומר על השריר '
      + 'בגירעון. אירובי לפי הרשום, והליכה יומית לפי היעד.',
    base: 'כושר כללי: בכל סט להשאיר 2 חזרות ברזרבה. כל שבוע להוסיף מעט — חזרה או משקל קטן. '
      + 'עקביות לפני עצימות.',
    beg: 'מתחילים: הטכניקה לפני המשקל. בכל תרגיל לבחור משקל שמאפשר את כל החזרות נקי, עם 2-3 חזרות '
      + 'ברזרבה. כל שבוע להוסיף מעט. כאב שרירים קל בשבועיים הראשונים תקין; כאב במפרק — עוצרים ומדווחים.'
  };

  /* ══════════ הספרייה ══════════ */
  var FLEX_RE = /מוביליטי|מתיח|גמישות|mobility|stretch/i;
  /* כוח מתפרץ: קפיצות, זריקות וקלין — המרשם שלו קבוע, לא לפי מטרה */
  var KEEP_DAY_RE = /כוח מתפרץ/;
  var BW_DAY_RE = /משקל גוף/;
  var CARDIO_RE = /אירובי|קרדיו|הליכון|אופני|אליפטיקל|הליכה|ריצה|חבל קפיצה|מכונת חתירה|סקי-ארג|מדרגות|שחייה/;
  var HINGE_RE = /דדליפט|גוד מורנינג|היפר|היפ ת׳רסט|גשר עכוז/;
  var UNLOADED = { bw: 1, band: 1, water: 1, trx: 1, ball: 1 };
  var GROUP = { chest: 'push', shoulders: 'push', triceps: 'push', back: 'pull', biceps: 'pull',
                quads: 'knee', glutes: 'hip', hams: 'hip', calves: 'calf', core: 'core' };

  var LIBN = null, LIBC = -1;
  function lib(name) {
    var all = (window.EBEx && window.EBEx.ALL) || [];
    if (!LIBN || LIBC !== all.length) {
      LIBN = {}; LIBC = all.length;
      all.forEach(function (x) { LIBN[String(x.n || '').trim()] = x; });
    }
    return LIBN[String(name || '').trim()] || null;
  }
  function key(e) { return String((e && e.name) || '').trim(); }
  /* COMPOUND של "התאמה למטרה", ועוד צורות סמיכות שהוא לא תופס ("חתירת משקולות") */
  function isCompound(e) {
    return !!(window.EBExUI && window.EBExUI.isCompound && window.EBExUI.isCompound(key(e))) || /^חתירת /.test(key(e));
  }
  function minReps(e) { var m = String((e && e.reps) || '').match(/\d+/); return m ? Number(m[0]) : 99; }
  function muscle(e) { var x = lib(key(e)); return x ? x.m : ''; }
  function group(e) { if (HINGE_RE.test(key(e))) return 'hip'; return GROUP[muscle(e)] || ''; }
  function isCardio(e) { var x = lib(key(e)); return (x && x.m === 'cardio') || CARDIO_RE.test(key(e)); }
  function fits(name, place) {
    var x = lib(name);
    if (!x) return place === 'gym';
    return !(window.EBEx && window.EBEx.fitsPlace) || window.EBEx.fitsPlace(x, place);
  }

  /* שורת משקל = מה שמרשם לפי מטרה ("6-8 במשקל כבד") אומר עליה משהו */
  function isWeight(e) {
    if (!key(e)) return false;
    if (window.EBExUI && window.EBExUI.rxKeeps && window.EBExUI.rxKeeps(e)) return false;
    /* תנועות בליסטיות וקונדישנינג — סווינג, קלין, ברפי: לא "6-8 כבד" */
    if (/סווינג|קלין|סנאץ׳|ת׳רסטר|ברפי|הטחת כדור/.test(key(e))) return false;
    if (/עם משקל|משקל נוסף/.test(key(e))) return true;
    var x = lib(key(e));
    if (x) return !UNLOADED[x.e];
    /* תרגיל שהמאמן הקליד בעצמו: בדרך כלל משקולות. 15 חזרות ומעלה
       ("סקוואטים 5×20") — כמעט תמיד משקל גוף או סבולת. */
    return minReps(e) <= 12;
  }
  function sideOf(reps) {
    return (String(reps == null ? '' : reps).match(/\s+((לכל|בכל)\s+(צד|רגל|יד|כיוון)|לצד|לרגל|ליד)\s*$/) || [''])[0]
      .replace(/\s+/g, ' ').replace(/ $/, '');
  }
  function canPair(a, b) {
    var ga = group(a), gb = group(b);
    if (!ga || !gb || ga === gb) return false;
    var low = function (g) { return g === 'knee' || g === 'hip'; };
    if (isCompound(a) && isCompound(b) && low(ga) && low(gb)) return false;
    return true;
  }

  /* ══════════ הימים של אראל ══════════
     מקור האמת לשלושת ימי המכון, המוביליטי, המתיחות, רגליים B וכוח מתפרץ
     הוא builder.js — אם אראל משנה שם, זה משתנה גם כאן. ברירות המחדל
     לשורה בלי מרשם מפורש הן מה שהוא כותב בפועל: מורכב 3×10-12 עם 75 שנ׳,
     בידוד 3×12-15 עם 45 שנ׳, מוביליטי 2×8-10, מתיחה 2×30-45 שנ׳ לכל צד. */
  var HOUSE = { comp: ['3', '10-12', '75'], iso: ['3', '12-15', '45'] };
  function fromBuilder(ex, kind) {
    return ex.map(function (x) {
      if (typeof x === 'string') {
        return kind === 'mob' ? row(x, 2, '8-10', 20) : row(x, 2, '30-45 שנ׳', 15, 'לכל צד');
      }
      var d = x.iso ? HOUSE.iso : HOUSE.comp;
      var r = row(x.n, x.s || d[0], x.r || d[1], x.rest || d[2], x.note || '');
      if (x.beg) r._beg = { n: x.beg, s: x.begS, r: x.begR };
      return r;
    });
  }
  function stripNum(t) { return String(t || '').replace(/^\s*יום\s*\d+\s*·\s*/, '').trim(); }

  /* ימים שאינם ב-builder.js — בנויים מהתרגילים ומהמבנה של הימים שלו אצל
     מתאמנים: 9-13 תרגילים, מורכבים קודם, בידוד אחריהם, שני תרגילי ליבה
     בסוף. [שם, סטים, חזרות, מנוחה, הערה] */
  var OWN = {
    fullA: { t: 'פול באדי A', rows: [
      ['סקוואט גבי במוט', 4, '8-10', 120, 'עומק עד מקביל לפחות, גב זקוף'],
      ['לחיצת חזה במוט', 4, '8-10', 120, 'שכמות צמודות לספסל, המוט נוגע בחזה'],
      ['משיכת פולי עליון', 3, '10-12', 75, 'מושכים עם המרפקים לכיוון הצלעות'],
      ['דדליפט רומני במוט', 3, '10-12', 90, 'ברכיים כמעט ישרות, יורדים עד מתיחה בהמסטרינג'],
      ['לחיצת כתפיים במשקולות', 3, '10-12', 75],
      ['חתירה בפולי תחתון', 3, '10-12', 75],
      ['הרחקות צד במשקולות', 3, '12-15', 45],
      ['כפיפת מרפקים במוט', 3, '12-15', 45],
      ['פשיטת מרפק בפולי עם חבל', 3, '12-15', 45],
      ['עליות עקבים בעמידה במכונה', 3, '12-15', 60],
      ['כפיפות בטן', 2, '15-20', 45],
      ['הרמות רגליים בתלייה', 2, '10-15', 45]] },
    fullB: { t: 'פול באדי B', rows: [
      ['דדליפט קלאסי במוט', 4, '6-8', 150, 'גב ניטרלי, מוט צמוד לגוף'],
      ['לחיצת חזה בשיפוע במשקולות', 3, '8-10', 90],
      ['חתירה במוט בהטיה', 3, '8-10', 90, 'גו כמעט מקביל לרצפה, בלי תנופה'],
      ['לחיצת רגליים', 3, '10-12', 75, 'במכונה בשיפוע'],
      ['משיכת פולי עליון אחיזה נייטרלית', 3, '10-12', 75],
      ['כפיפת ברך בשכיבה במכונה', 3, '12-15', 45],
      ['הרחקות בהטיה במשקולות (כתף אחורית)', 3, '12-15', 45],
      ['כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)', 3, '12-15', 45],
      ['פשיטת מרפק בשכיבה במוט (צרפתי)', 3, '12-15', 45],
      ['עליות עקבים בישיבה במכונה', 3, '15-20', 60],
      ['פלאנק', 2, '30-45 שנ׳', 45],
      ['כפיפות בטן', 2, '15-20', 45]] },
    arms: { t: 'ידיים וליבה', rows: [
      ['כפיפת מרפקים במוט', 3, '10-12', 60],
      ['פשיטת מרפק בפולי עם חבל', 3, '10-12', 60],
      ['כפיפת מרפקים במכונה', 3, '12', 60],
      ['פשיטת מרפק במכונה', 3, '12', 60],
      ['כפיפת מרפקים בכבל מעל הראש', 3, '12', 60],
      ['דיפס במכונה', 3, '12', 60],
      ['כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)', 3, '12', 60],
      ['כפיפת שורש כף יד במוט (כפיפת אמות)', 3, '12-15', 45],
      ['פלאנק', 2, '30-45 שנ׳', 45],
      ['פלאנק צידי', 2, '30 שנ׳ לכל צד', 45]] },
    bw: { t: 'משקל גוף', place: 'out', rows: [
      ['מקבילים לחזה', 3, 'לכשל', '', 'הטיה קדימה מעבירה את העומס לחזה'],
      ['שכיבות סמיכה', 3, 'לכשל', '', 'ליבה אסופה, גוף בקו ישר'],
      ['שכיבות סמיכה יהלום', 2, 'לכשל', '', 'דגש על יד אחורית'],
      ['שכיבות סמיכה בשיפוע שלילי (רגליים גבוה)', 3, '10-12', '', 'קשה יותר, דגש על חזה עליון'],
      ['מתח אחיזה נייטרלית', 2, 'לכשל', '', 'הכי נוח למרפקים'],
      ['מתח אחיזה רחבה', 2, 'לכשל', '', 'חזה למעלה, לא למשוך רק עם הידיים'],
      ['מתח אחיזה צרה', 3, 'לכשל', ''],
      ['סקוואט בולגרי משקל גוף', 3, '10-12 לכל רגל', 60],
      ['ברכיים לחזה בתלייה', 2, '15', ''],
      ['הרמות רגליים במקבילים', 2, '12', ''],
      ['תלייה על מתח', 3, '30 שנ׳', '', 'שחרור לעמוד השדרה והכתף']] },
    bwdb: { t: 'גוף מלא · משקל גוף ומשקולות', place: 'home', rows: [
      ['סקוואט בולגרי במשקולות', 4, '6-8 לכל רגל', 90, 'אם המשקולות קלות מדי ל-8 — ירידה איטית של 3 שניות.'],
      ['+שכיבות סמיכה בשיפוע שלילי (רגליים גבוה)', 3, '6-8', 15, 'אם 8 קל — עם משקולת או תיק על הגב.'],
      ['חתירה במשקולת יד אחת', 3, '6-8 לכל צד', 90],
      ['+דדליפט רומני במשקולות', 3, '6-8', 15, 'אם המשקולות קלות מדי ל-8 — ירידה איטית של 3 שניות.'],
      ['לחיצת כתפיים במשקולות', 3, '6-8', 90],
      ['ברפי', 3, '10', 60, 'סיום עצים: קצב מהיר, בלי לוותר על הטכניקה.']] }
  };

  /* ══════════ בית ופארק ══════════
     התרגיל המקביל לכל תרגיל מכון בימים של אראל. מה שלא ברשימה ולא
     מתאים למקום — מתחלף אוטומטית בתרגיל של אותו שריר שמתאים, ואם אין —
     יוצא. "-" = יוצא בכוונה. */
  var SUB = {
    home: {
      'דדליפט קלאסי במוט': 'דדליפט רומני במשקולות', 'דדליפט רומני במוט': 'דדליפט רומני במשקולות',
      'משיכת פולי עליון': 'מתח עם גומייה', 'משיכת פולי עליון אחיזה נייטרלית': 'מתח עם גומייה',
      'חתירה במוט בהטיה': 'חתירת משקולות בהטיה בשתי ידיים', 'חתירה בפולי תחתון': 'חתירה במשקולת יד אחת',
      'כפיפת מרפקים במוט': 'כפיפת מרפקים במשקולות', 'כפיפת שורש כף יד במוט (כפיפת אמות)': '-',
      'הרמות רגליים בתלייה': 'הרמות רגליים בשכיבה', 'ברכיים לחזה בתלייה': 'הרמות רגליים בשכיבה',
      'לחיצת חזה במוט': 'לחיצת חזה במשקולות', 'לחיצת חזה בשיפוע במוט': 'לחיצת חזה בשיפוע במשקולות',
      'פרפר בכבלים אמצעי': 'פרפר במשקולות', 'פשיטת מרפק בפולי עם חבל': 'פשיטת מרפק בגומייה',
      'פשיטת מרפק בשכיבה במוט (צרפתי)': 'פשיטת מרפק בשכיבה במשקולות (צרפתי)', 'כפיפת ברך בשכיבה במכונה': 'כפיפת ברך עם גומייה',
      'כפיפת ברך בישיבה במכונה': 'גשר המסטרינג על ספסל', 'עליות עקבים בעמידה במכונה': 'עליות עקבים במשקולות',
      'עליות עקבים בישיבה במכונה': 'עליות עקבים בישיבה משקל גוף', 'סקוואט גבי במוט': 'סקוואט גובלט במשקולת',
      'היפר-אקסטנשן': 'סופרמן', 'לחיצת רגליים': 'סקוואט בולגרי במשקולות', 'פשיטת ברך במכונה רגל-רגל': 'פשיטת ברך בגומייה',
      'פשיטת ברך במכונה': '-', 'סקוואט קדמי במוט': 'סקוואט קדמי במשקולות', 'היפ ת׳רסט במוט': 'גשר עכוז במשקולת',
      'הק סקוואט': 'סקוואט גובלט במשקולת עם עקבים מוגבהים', 'כפיפת ברך בעמידה במכונה': 'כפיפת ברך במשקולת בעמידה',
      'מקרבים במכונה': 'פלאנק קופנהגן', 'כפיפת מרפקים במכונה': 'כפיפת מרפקים בגומייה',
      'פשיטת מרפק במכונה': '-', 'כפיפת מרפקים בכבל מעל הראש': 'כפיפת מרפקים בשיפוע במשקולות', 'דיפס במכונה': 'דיפס על ספסל',
      'לחיצת כתפיים במוט בעמידה': 'לחיצת כתפיים במשקולות בעמידה', 'מקבילים לחזה': 'שכיבות סמיכה בשיפוע שלילי (רגליים גבוה)',
      'מתח אחיזה רחבה': 'מתח עם גומייה', 'מתח אחיזה נייטרלית': 'מתח עם גומייה', 'מתח אחיזה צרה': '-',
      'הרמות רגליים במקבילים': 'הרמות רגליים בשכיבה', 'תלייה על מתח': '-'
    },
    out: {
      'דדליפט קלאסי במוט': 'דדליפט רגל אחת משקל גוף', 'דדליפט רומני במוט': 'דדליפט רגל אחת משקל גוף',
      'משיכת פולי עליון': 'מתח אחיזה רחבה', 'משיכת פולי עליון אחיזה נייטרלית': 'מתח אחיזה נייטרלית',
      'חתירה במוט בהטיה': 'חתירה הפוכה (אוסטרלי)', 'חתירה בפולי תחתון': 'חתירה הפוכה ברגליים מורמות',
      'לחיצת כתפיים במשקולות': 'שכיבת סמיכה פייק', 'הרחקות צד במשקולות': 'הרחקות צד עם גומייה',
      'הרחקות בהטיה במשקולות (כתף אחורית)': 'משיכה לפנים בגומייה (כתף אחורית)', 'כפיפת מרפקים במוט': 'כפיפת מרפקים בגומייה',
      'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)': '-', 'כפיפת שורש כף יד במוט (כפיפת אמות)': '-', 'לחיצת חזה במוט': 'מקבילים לחזה',
      'לחיצת חזה בשיפוע במשקולות': 'שכיבות סמיכה בשיפוע שלילי (רגליים גבוה)', 'פרפר בכבלים אמצעי': 'שכיבות סמיכה אחיזה רחבה',
      'פשיטת מרפק בפולי עם חבל': 'מקבילים ליד אחורית', 'פשיטת מרפק בשכיבה במוט (צרפתי)': 'פשיטת מרפק על הקיר (סקאל קראשר משקל גוף)',
      'פשיטת מרפק מעל הראש במשקולת': '-', 'כפיפת ברך בשכיבה במכונה': 'נורדיק קרל — ירידה איטית', 'כפיפת ברך בישיבה במכונה': 'גשר המסטרינג רגל אחת',
      'עליות עקבים בעמידה במכונה': 'עליות עקבים על מדרגה', 'עליות עקבים בישיבה במכונה': 'עליות עקבים בישיבה משקל גוף',
      'סקוואט גבי במוט': 'סקוואט בולגרי משקל גוף', 'היפר-אקסטנשן': 'סופרמן', 'לחיצת רגליים': 'עליית מדרגה איטית (שליטה בירידה)',
      'פשיטת ברך במכונה רגל-רגל': '-', 'פשיטת ברך במכונה': 'סקוואט קיר', 'סקוואט קדמי במוט': 'פיסטול בעזרת אחיזה',
      'היפ ת׳רסט במוט': 'היפ ת׳רסט רגל אחת', 'סקוואט בולגרי במשקולות': 'סקוואט בולגרי משקל גוף', 'הק סקוואט': 'סקוואט סקייטר',
      'לאנג׳ הליכה במשקולות': 'לאנג׳ צידי', 'כפיפת ברך בעמידה במכונה': 'גשר המסטרינג רגל אחת', 'מקרבים במכונה': 'פלאנק קופנהגן',
      'כפיפת מרפקים במכונה': 'כפיפת מרפקים בגומייה', 'פשיטת מרפק במכונה': '-', 'כפיפת מרפקים בכבל מעל הראש': '-',
      'דיפס במכונה': 'מקבילים ליד אחורית', 'לחיצת כתפיים במוט בעמידה': 'שכיבת סמיכה פייק',
      'לחיצת חזה במשקולות': 'שכיבות סמיכה', 'חתירה במשקולת יד אחת': 'חתירה הפוכה (אוסטרלי)',
      'דדליפט רומני במשקולות': 'דדליפט רגל אחת משקל גוף', 'הרמות רגליים בשכיבה': 'הרמות רגליים בתלייה'
    }
  };
  /* למתחיל: מוט חופשי טכני → מכונה או משקולות. כמו ה-beg של כוח מתפרץ. */
  var BEG = {
    'דדליפט קלאסי במוט': 'דדליפט רומני במשקולות', 'סקוואט גבי במוט': 'סקוואט גובלט במשקולת', 'חתירה במוט בהטיה': 'חתירה במכונה',
    'לחיצת חזה במוט': 'לחיצת חזה במכונה', 'סקוואט קדמי במוט': 'לחיצת רגליים', 'לחיצת כתפיים במוט בעמידה': 'לחיצת כתפיים במכונה',
    'דדליפט רומני במוט': 'דדליפט רומני במשקולות', 'פשיטת מרפק בשכיבה במוט (צרפתי)': 'פשיטת מרפק בפולי ידית ישרה',
    'מתח אחיזה רחבה': 'מתח במכונת סיוע', 'מתח אחיזה נייטרלית': 'מתח עם גומייה', 'מתח אחיזה צרה': 'מתח עם גומייה',
    'מקבילים לחזה': 'דיפס במכונה', 'היפ ת׳רסט במוט': 'היפ ת׳רסט במכונה', 'הק סקוואט': 'לחיצת רגליים',
    'נורדיק קרל — ירידה איטית': 'גשר המסטרינג על ספסל'
  };

  /* תחליף אוטומטי: אותו שריר, אותו סוג (מורכב/בידוד), מתאים למקום,
     עדיפות לציוד של המקום לפי הסדר שבספרייה. */
  function autoSub(name, place, taken) {
    var x = lib(name); if (!x) return null;
    var c = isCompound({ name: name });
    var all = (window.EBEx && window.EBEx.ALL) || [];
    var cand = all.filter(function (y) {
      return y.m === x.m && !taken[y.n] && fits(y.n, place) && isCompound({ name: y.n }) === c;
    });
    if (window.EBEx && window.EBEx.byPlaceOrder) cand = window.EBEx.byPlaceOrder(cand, place);
    return cand.length ? cand[0].n : null;
  }

  /* ══════════ אירובי ══════════
     cardio.js בוחר את האימון לפי המטרה ומחשב את טווח הדופק של המתאמן.
     אותו מבנה כמו "אירובי" שאראל כבר נותן: שורת האימון ושורת "למה". */
  var CARDIO_ID = { cut: { z2: 'fat_z2', z4: 'fat_int' }, mass: { z2: 'mass_z2', z4: 'base_int' },
                    other: { z2: 'base_z2', z4: 'base_int' } };
  function cardioDay(kind, goal, t) {
    var ids = CARDIO_ID[goal === 'cut' ? 'cut' : goal === 'mass' ? 'mass' : 'other'];
    var id = ids[kind], s = null;
    try {
      if (window.EBCardio && window.EBCardio.plan) {
        var p = window.EBCardio.plan(Object.assign({}, t || {}, { cardioPick: [id] }));
        s = p && p.sessions && p.sessions[0];
      }
    } catch (e) { s = null; }
    if (!s) s = kind === 'z2'
      ? { name: 'אירובי בסיס — Z2', min: 30, desc: 'כל מכשיר או הליכה בחוץ, בקצב שמאפשר לדבר.', why: 'הבסיס שממנו הכול נבנה.' }
      : { name: 'אינטרוולים — Z4', min: 22, desc: 'חימום 6 דק׳ · 6 × (1 דק׳ מאמץ / 2 דק׳ קל) · שחרור 4 דק׳', why: 'הדרך המהירה להעלות צח״מ.' };
    return { name: 'אירובי · ' + s.name, cardio: 1, exercises: [
      { name: s.name, sets: '1', reps: s.min + ' דק׳', weight: s.hr || '', rest: '', note: s.desc || '' },
      { name: 'למה זה בתוכנית', sets: '', reps: '', weight: '', rest: '', note: s.why || '' }] };
  }

  /* ══════════ יום אחד ══════════ */
  function rawDay(k) {
    var B = window.EBBuild || {}, eb5 = B.SPLIT_TYPES && B.SPLIT_TYPES.EB5 && B.SPLIT_TYPES.EB5.d, ex = B.EB_EXTRA || {};
    var map = { back: 0, chest: 1, legs: 2, mob: 3, stretch: 4 };
    if (k in map) {
      var d = eb5 && eb5[map[k]];
      if (!d) return null;
      return { t: stripNum(d.t), kind: d.mob ? 'mob' : d.stretch ? 'stretch' : '', rows: fromBuilder(d.ex, d.mob ? 'mob' : d.stretch ? 'stretch' : '') };
    }
    if (k === 'legsB' || k === 'power') {
      var e = ex[k === 'legsB' ? 'legs' : 'power'];
      return e ? { t: e.t, kind: '', rows: fromBuilder(e.ex, '') } : null;
    }
    var o = OWN[k]; if (!o) return null;
    var rows = [], pend = null;
    o.rows.forEach(function (r) {
      var first = r[0].charAt(0) === '+';
      var x = row(first ? r[0].slice(1) : r[0], r[1], r[2], r[3], r[4]);
      if (pend) { linkPair(pend, x); pend = null; }
      if (first) pend = x;
      rows.push(x);
    });
    return { t: o.t, kind: '', place: o.place, rows: rows };
  }

  /* יום מותאם למקום ולרמה. ימי מוביליטי ומתיחות לא מתחלפים — משקל גוף. */
  function buildDay(k, o) {
    var raw = rawDay(k); if (!raw) return null;
    var place = raw.place && o.place === 'gym' ? raw.place : o.place;
    var beg = o.level === 'beg', taken = {}, out = [];
    raw.rows.forEach(function (r) {
      var x = clone(r), n = x.name;
      delete x._beg;
      if (beg && r._beg && r._beg.n) {
        n = r._beg.n;
        if (r._beg.s) x.sets = String(r._beg.s);
        if (r._beg.r) x.reps = String(r._beg.r);
      }
      if (!raw.kind) {
        if (place !== 'gym') {
          var s = (SUB[place] || {})[n];
          if (s === '-') return;
          if (s && fits(s, place)) n = s;
          else if (!fits(n, place)) { n = autoSub(n, place, taken); if (!n) return; }
        }
        if (beg && BEG[n] && fits(BEG[n], place)) n = BEG[n];
      }
      if (taken[n]) return;
      taken[n] = 1;
      if (n !== x.name) {
        /* תחליף לא יורש את המרשם של המקור: גובלט סקוואט ב-5-6 או מתח בגומייה
           עם 3 דקות מנוחה לא הגיוניים. החזרות — נקודת הפתיחה שבספרייה (כולל
           "לכל רגל"), המנוחה — כמו אצל אראל, הסטים נשארים. */
        var ss = SS_RE.test(String(x.note || '')), L = lib(n);
        x.name = n; x.note = ss ? x.note.match(SS_RE)[0].trim() : '';
        if (L && L.r) x.reps = String(L.r);
        x.rest = ss ? '15' : isCompound({ name: n }) ? (L && UNLOADED[L.e] && !/לכשל/.test(String(L.r)) ? '60' : '90') : '45';
      }
      out.push(x);
    });
    /* סופרסט שאחד מזוגו יצא — לא סופרסט יותר */
    out.forEach(function (x, i) {
      var a = /^סופרסט עם התרגיל הבא/.test(x.note), b = /^סופרסט עם התרגיל הקודם/.test(x.note);
      var okA = a && out[i + 1] && /^סופרסט עם התרגיל הקודם/.test(out[i + 1].note);
      var okB = b && out[i - 1] && /^סופרסט עם התרגיל הבא/.test(out[i - 1].note);
      if ((a && !okA) || (b && !okB)) { x.note = cleanNote(x.note); if (a) x.rest = '60'; }
    });
    var d = { name: raw.t, exercises: out };
    if (raw.kind === 'mob' || raw.kind === 'stretch') d.place = place === 'gym' ? 'gym' : place;
    else d.place = place;
    return d;
  }

  /* ══════════ מרשם לפי מטרה ══════════
     מהטבלה של "התאמה למטרה" (exercise-ui.js): מורכב / בידוד. שורות
     ליבה, זמן, משקל גוף ואירובי נשארות כמו שהן. */
  function prescribe(p, goal) {
    var RX = window.EBExUI && window.EBExUI.RX, rx = RX && RX[goal];
    if (!rx) return p;
    p.days.forEach(function (d) {
      if (d.cardio || FLEX_RE.test(d.name) || KEEP_DAY_RE.test(d.name)) return;
      var first = true;
      (d.exercises || []).forEach(function (e) {
        if (!isWeight(e)) return;
        var c = isCompound(e), s = c ? rx.comp : rx.iso;
        var ss = /^סופרסט עם התרגיל הבא/.test(String(e.note || ''));
        e.sets = s[0]; e.reps = s[1] + sideOf(e.reps);
        e.rest = ss ? '15' : String(parseInt(s[2], 10) || 60);
        /* התרגיל הראשון ביום: לפחות סט חימום אחד לפני סטי העבודה */
        if (first && c && Number(e.sets) < 4) e.sets = '4';
        first = false;
      });
    });
    return p;
  }

  /* ══════════ "כבד ובינוני" ══════════
     מכונות, כבלים וסמית׳ — 6-8 כבד; מוט ומשקולות חופשיות — 8-10 בינוני.
     הכבד הולך למה שקל לעצור בו ושלא מעמיס על הגב התחתון ומעל הראש. */
  function heavyMod(program) {
    var p = clone(program || { days: [] }); p.days = p.days || [];
    var report = [];
    p.days.forEach(function (d) {
      var nm = String(d.name || '');
      if (d.cardio || FLEX_RE.test(nm) || BW_DAY_RE.test(nm) || KEEP_DAY_RE.test(nm)) { report.push({ name: nm, same: true, why: FLEX_RE.test(nm) ? 'flex' : KEEP_DAY_RE.test(nm) ? 'power' : 'bw' }); return; }
      var first = true, heavy = 0, mod = 0;
      (d.exercises || []).forEach(function (e) {
        if (!isWeight(e)) return;
        var x = lib(key(e)), mach = x && (x.e === 'machine' || x.e === 'cable' || x.e === 'smith'), c = isCompound(e);
        var ss = /^סופרסט עם התרגיל הבא/.test(String(e.note || ''));
        if (mach) { e.reps = '6-8' + sideOf(e.reps); e.rest = c ? '120' : '75'; heavy++; }
        else { e.reps = '8-10' + sideOf(e.reps); e.rest = c ? (/סקוואט|דדליפט/.test(key(e)) ? '120' : '90') : '60'; mod++; }
        if (ss) e.rest = '15';
        if (!e.sets) e.sets = '3';
        if (first && Number(e.sets) < 4) e.sets = '4';
        first = false;
      });
      report.push({ name: nm, same: !(heavy + mod), why: 'bw', heavy: heavy, mod: mod, before: (d.exercises || []).length, after: (d.exercises || []).length,
                    dropped: [], minBefore: null, minAfter: estMin(d) });
    });
    return { program: p, report: report };
  }

  /* ══════════ קיצור ══════════
     מה נשאר ביום (גם ב"כבד וקצר" וגם ב"קצר"):
       - מורכבים קודם, עד שניים לכל שריר, תרגיל ירך כבד אחד ביום; מורכב
         שכבר הופיע ביום קודם באותו שבוע נדחה לסוף התור;
       - אחר כך בידוד אחד לכל שריר שעוד לא עבד ביום הזה — מכל שריר זה
         שכבר היה הכי כבד; אם נשאר מקום — מה שכבר היה כבד;
       - חימום שלפני התרגיל הראשון ואירובי — נשארים, ועוד שורת ליבה אחת.
     לא נוגעים בימי מוביליטי, מתיחות ומשקל גוף.
     rx 'heavy': התרגיל הראשון 5 סטים (שני חימומים ושלושה סטי עבודה),
     השאר 3, הכול 6-8. pairs: סופרסט לזוג סמוך שלא מתחרה. */
  function shorten(program, opts) {
    opts = opts || {};
    var K = Math.max(3, Math.min(8, Number(opts.max) || 5));
    var p = clone(program || { days: [] });
    p.days = p.days || [];
    var usedBefore = {}, report = [];

    p.days.forEach(function (d) {
      var src = d.exercises || [], nm = String(d.name || '');
      if (d.cardio || FLEX_RE.test(nm) || BW_DAY_RE.test(nm) || KEEP_DAY_RE.test(nm)) { report.push({ name: nm, same: true, why: FLEX_RE.test(nm) ? 'flex' : KEEP_DAY_RE.test(nm) ? 'power' : 'bw' }); return; }
      var rows = src.map(function (e, i) { return { e: e, i: i, w: isWeight(e) }; });
      var weights = rows.filter(function (r) { return r.w; });
      if (!weights.length) { report.push({ name: nm, same: true, why: 'bw' }); return; }

      var picked = {}, n = 0, cover = {}, perM = {}, deferred = [], late = [], hinge = 0;
      function take(r) {
        if (n >= K || picked[r.i]) return;
        picked[r.i] = 1; n++;
        var m = muscle(r.e); if (m) cover[m] = 1;
      }
      var heavyFirst = function (a, b) { return minReps(a.e) - minReps(b.e) || a.i - b.i; };
      var comp = weights.filter(function (r) { return isCompound(r.e); });
      var iso  = weights.filter(function (r) { return !isCompound(r.e); });
      comp.forEach(function (r) {
        if (usedBefore[key(r.e)]) { late.push(r); return; }
        if (HINGE_RE.test(key(r.e)) && hinge++) { late.push(r); return; }
        var m = muscle(r.e) || ('?' + r.i);
        perM[m] = (perM[m] || 0) + 1;
        if (perM[m] <= 2) take(r); else deferred.push(r);
      });
      var byM = {}, order = [];
      iso.forEach(function (r) {
        var m = muscle(r.e) || ('?' + r.i);
        if (!byM[m]) { byM[m] = []; order.push(m); }
        byM[m].push(r);
      });
      order.forEach(function (m) { if (m.charAt(0) === '?' || !cover[m]) take(byM[m].slice().sort(heavyFirst)[0]); });
      deferred.forEach(take);
      /* בידוד ראשון לשריר שעוד אין לו בידוד (פשיטת ברך ביום רגליים), לפני
         בידוד שני לאותו שריר (עוד תרגיל תאומים) */
      order.filter(function (m) { return !byM[m].some(function (r) { return picked[r.i]; }); })
        .map(function (m) { return byM[m].slice().sort(heavyFirst)[0]; })
        .sort(heavyFirst).forEach(take);
      late.forEach(take);
      iso.slice().sort(heavyFirst).forEach(take);

      var firstW = weights[0].i, out = [], newW = [], dropped = [], extraSoft = 0;
      rows.forEach(function (r) {
        var e = clone(r.e);
        if (r.w) {
          if (!picked[r.i]) { dropped.push(key(e)); return; }
          var c = isCompound(e), main = !newW.length;
          if (opts.rx === 'heavy') {
            e.reps = '6-8' + sideOf(e.reps);
            /* קצר ועצים: מנוחה ארוכה רק בתרגיל הראשון, שבו המשקל הכי כבד */
            if (main) { e.sets = c ? '5' : '4'; e.rest = c ? (/סקוואט|דדליפט/.test(key(e)) ? '150' : '120') : '90'; }
            else { e.sets = '3'; e.rest = c ? (/סקוואט|דדליפט/.test(key(e)) ? '120' : '90') : '60'; }
          } else if (/^15$/.test(String(e.rest))) {
            e.rest = c ? '90' : '60';       // היה סופרסט ובן הזוג יצא
          }
          e.note = cleanNote(e.note);
          newW.push(e); out.push(e); return;
        }
        if (r.i < firstW || isCardio(r.e)) { out.push(e); return; }
        if (extraSoft < 1) { extraSoft++; out.push(e); return; }
        dropped.push(key(e));
      });
      /* סופרסט לזוג סמוך שלא מתחרה: לא התרגיל הראשון, ולא שני תרגילי
         רגליים מורכבים (סקוואט ודדליפט רומני ברצף — לא). */
      if (opts.pairs !== false) {
        for (var k = 1; k + 1 < newW.length;) {
          var a = newW[k], b = newW[k + 1];
          if (out.indexOf(b) === out.indexOf(a) + 1 && canPair(a, b)) {
            linkPair(a, b);
            b.rest = String(Math.max(opts.rx === 'heavy' ? 90 : 75, Number(b.rest) || 0));
            k += 2;
          } else k++;
        }
      }
      newW.forEach(function (e) { if (isCompound(e)) usedBefore[key(e)] = 1; });
      d.exercises = out;
      report.push({ name: nm, same: false, before: src.length, after: out.length, dropped: dropped,
                    minBefore: estMin({ exercises: src }), minAfter: estMin(d) });
    });
    return { program: p, report: report };
  }
  function heavyShort(program, opts) {
    return shorten(program, { max: (opts && opts.max) || 5, rx: 'heavy', pairs: true });
  }

  /* ══════════ בניית תוכנית ══════════
     o = { goal, n (1-6), place, level, ex: {mob, stretch, z2, z4, bw, bwdb, power}, short }
     הסדר: ימי כוח, ימים נוספים (משקל גוף, גוף מלא בבית, כוח מתפרץ),
     מוביליטי ומתיחות, ואירובי בסוף. */
  var EXTRA_ORDER = ['bw', 'bwdb', 'power', 'mob', 'stretch', 'z2', 'z4'];
  function compose(o, t) {
    o = o || {};
    var n = Math.max(1, Math.min(6, Number(o.n) || 3)), ex = o.ex || {};
    var keys = (SPLIT[n] || SPLIT[3]).slice();
    EXTRA_ORDER.forEach(function (k) { if (ex[k] && k !== 'z2' && k !== 'z4') keys.push(k); });
    var days = keys.map(function (k) { return buildDay(k, o); }).filter(Boolean);
    var p = { days: days };
    p = finish(p, o);
    if (ex.z2) p.days.push(cardioDay('z2', o.goal, t));
    if (ex.z4) p.days.push(cardioDay('z4', o.goal, t));
    number(p.days, 0);
    return p;
  }
  /* מטרה, רמה ואורך על ימי הכוח */
  function finish(p, o) {
    var goal = o.goal || 'mine';
    if (goal === 'heavy') return heavyShort(p, { max: o.level === 'beg' ? 4 : 5 }).program;
    if (o.level === 'beg') p = shorten(p, { max: 6, pairs: false }).program;
    else if (o.short) p = shorten(p, { max: 6, pairs: true }).program;
    if (goal === 'heavymod') return heavyMod(p).program;
    if (goal === 'strength' || goal === 'mass' || goal === 'cut' || goal === 'base') return prescribe(p, goal);
    return p;
  }
  /* "יום 1 · …" ברצף, כמו אצל אראל. אירובי בלי מספר — כמו ב-cardio.js. */
  function number(days, from) {
    var i = from;
    days.forEach(function (d) {
      if (d.cardio) { delete d.cardio; return; }
      i++;
      d.name = 'יום ' + i + ' · ' + stripNum(d.name);
    });
    return days;
  }
  /* יום אחד להוספה אחרי הימים הקיימים */
  function addDay(k, o, t, existing) {
    var d = (k === 'z2' || k === 'z4') ? cardioDay(k, o.goal, t) : buildDay(k, o);
    if (!d) return null;
    var p = d.cardio ? { days: [d] } : finish({ days: [d] }, o);
    var c = (existing || []).filter(function (x) { return !/^אירובי ·/.test(String(x.name || '')); }).length;
    number(p.days, c);
    return p.days[0];
  }

  /* ══════════ הערכת משך ══════════
     גסה ובכוונה: 40 שניות לסט, ועוד המנוחה שכתובה בו. אירובי לפי
     הדקות שכתובות. מוצג כ"כ-X דק׳" — לא מבטיח, רק משווה. */
  function restOf(e) {
    var s = String((e && e.rest) || '').trim(), n = parseFloat(s.replace(',', '.'));
    if (!(n > 0)) return 60;
    return /דק|min|'/i.test(s) || n <= 5 ? n * 60 : n;
  }
  function estMin(d) {
    var sec = 0;
    ((d && d.exercises) || []).forEach(function (e) {
      if (!e.sets && !e.reps) return;
      var sets = parseInt(String(e.sets || '').match(/\d+/) || '1', 10) || 1;
      var reps = String(e.reps || '');
      var mm = reps.match(/(\d+(?:\.\d+)?)\s*(דק|דקות|דקה)/);
      if (mm) { sec += Number(mm[1]) * 60 * sets; return; }
      var ss = reps.match(/(\d+)\s*(שנ|שניות)/);
      var work = ss ? Number(ss[1]) * (/לכל צד/.test(reps) ? 2 : 1) : 40;
      sec += sets * (work + restOf(e));
    });
    return Math.round(sec / 60 / 5) * 5;
  }

  /* ══════════ החלון ══════════ */
  var FOR = null, PEND = null, UNDO = null, MAXN = 5;
  var ST = { goal: 'mine', n: 3, place: 'gym', level: 'mid', ex: { mob: 1, stretch: 1 }, short: 0 };
  var PRESETS = [
    ['התוכנית שלי · 3 ימי מכון + מוביליטי + מתיחות', { goal: 'mine', n: 3, place: 'gym', ex: { mob: 1, stretch: 1 }, short: 0 }],
    ['4 ימי מכון + מוביליטי + מתיחות', { goal: 'mine', n: 4, place: 'gym', ex: { mob: 1, stretch: 1 }, short: 0 }],
    ['פול באדי פעמיים בשבוע + מוביליטי', { goal: 'mine', n: 2, place: 'gym', ex: { mob: 1 }, short: 0 }],
    ['כבד וקצר · 3 ימים', { goal: 'heavy', n: 3, place: 'gym', ex: { mob: 1 }, short: 0 }],
    ['חיטוב · 3 ימים + אירובי ואינטרוולים', { goal: 'cut', n: 3, place: 'gym', ex: { mob: 1, z2: 1, z4: 1 }, short: 0 }],
    ['בית · 3 ימים + מוביליטי + מתיחות', { goal: 'mine', n: 3, place: 'home', ex: { mob: 1, stretch: 1 }, short: 0 }],
    ['פארק · 3 ימים + משקל גוף', { goal: 'mine', n: 3, place: 'out', ex: { bw: 1, mob: 1 }, short: 0 }]
  ];
  var ADD = [
    ['back', 'גב, כתפיים ויד קדמית'], ['chest', 'חזה, יד אחורית והמסטרינג'], ['legs', 'רגליים'],
    ['legsB', 'רגליים B'], ['fullA', 'פול באדי A'], ['fullB', 'פול באדי B'], ['arms', 'ידיים וליבה'],
    ['bwdb', 'גוף מלא · משקל גוף ומשקולות'], ['bw', 'משקל גוף'], ['power', 'כוח מתפרץ'],
    ['mob', 'מוביליטי'], ['stretch', 'מתיחות'], ['z2', 'אירובי Z2'], ['z4', 'אינטרוולים']
  ];

  function cur() { return typeof tById === 'function' ? tById(FOR) : null; }
  function restTxt(e) {
    var s = String((e && e.rest) || '').trim(); if (!s) return '';
    var n = restOf(e);
    return n >= 60 ? 'מנוחה ' + (Math.round(n / 30) / 2) + ' דק׳' : 'מנוחה ' + n + ' שנ׳';
  }
  function rx(e) {
    var s = [e.sets && e.reps ? e.sets + '×' + e.reps : (e.reps || e.sets || ''), restTxt(e)];
    return s.filter(Boolean).join(' · ');
  }
  function chip(label, on, js) {
    return '<button class="btn sm' + (on ? '' : ' ghost') + '" style="margin:0" onclick="' + js + '">' + esc(label) + '</button>';
  }
  function chips(label, items) {
    return '<div style="margin-bottom:10px"><div class="muted" style="font-size:12px;margin-bottom:5px">' + esc(label) + '</div>'
      + '<div class="row" style="gap:6px;flex-wrap:wrap">' + items.join('') + '</div></div>';
  }
  function head(title) {
    return '<div style="font-family:Heebo;font-weight:700;font-size:15px;margin:16px 0 8px">' + esc(title) + '</div>';
  }
  /* openModal מוסיף "שחזור" כללי לכל .mf — כאן הוא מבלבל (בחלון "נשמר"
     הוא היה מחזיר למצב שאחרי ההחלה, ליד הביטול האמיתי). לכן יורד. */
  function show(h) {
    openModal(h, true);
    var rb = document.querySelector && document.querySelector('#modal .revert-btn');
    if (rb && rb.parentNode) rb.parentNode.removeChild(rb);
  }
  function lvlOf(t) { var l = String((t && t.level) || ''); return l === 'מתחיל' ? 'beg' : l === 'מתקדם' ? 'adv' : 'mid'; }
  function goalName(g) { return (GOALS.filter(function (x) { return x[0] === g; })[0] || ['', ''])[1]; }

  function open(tid) {
    FOR = tid; PEND = null;
    var t = cur(); if (t) ST.level = lvlOf(t);
    paintList();
  }

  function paintList() {
    var t = cur(); if (!t) return;
    var days = ((t.program || {}).days || []);
    var h = '<div class="mh"><h3>📚 תוכניות מוכנות · ' + esc(t.name || '') + '</h3>'
      + '<button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">';

    h += '<div class="muted" style="font-size:12.5px;line-height:1.6;margin-bottom:10px">נבנה מהימים שלך — '
      + 'שלושת ימי המכון, מוביליטי, מתיחות, רגליים B ושאר הימים שאתה נותן — עם התחליפים לבית ולפארק.</div>';
    h += '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">'
      + PRESETS.map(function (p, i) { return chip(p[0], false, 'EBTpl.preset(' + i + ')'); }).join('') + '</div>';

    h += head('או לבנות בדיוק מה שצריך');
    h += chips('מטרה', GOALS.map(function (g) { return chip(g[1], ST.goal === g[0], "EBTpl.set('goal','" + g[0] + "')"); }));
    h += chips('ימי כוח בשבוע', [1, 2, 3, 4, 5, 6].map(function (k) { return chip(String(k), ST.n === k, "EBTpl.set('n'," + k + ')'); }));
    h += chips('מקום', PLACES.map(function (x) { return chip(x[1], ST.place === x[0], "EBTpl.set('place','" + x[0] + "')"); }));
    h += chips('רמה', LEVELS.map(function (x) { return chip(x[1], ST.level === x[0], "EBTpl.set('level','" + x[0] + "')"); }));
    h += chips('ימים נוספים', EXTRAS.map(function (x) { return chip((ST.ex[x[0]] ? '✓ ' : '+ ') + x[1], !!ST.ex[x[0]], "EBTpl.tog('" + x[0] + "')"); }));
    if (ST.goal !== 'heavy') h += chips('אורך אימון', [chip('מלא — כמו שאני כותב', !ST.short, "EBTpl.set('short',0)"), chip('קצר — עד 6 תרגילים וסופרסטים', !!ST.short, "EBTpl.set('short',1)")]);
    var P = compose(ST, t), mins = P.days.filter(function (d) { return !/^אירובי ·/.test(d.name) && !FLEX_RE.test(d.name); }).map(estMin);
    h += '<div class="card" style="padding:11px 13px;margin:4px 0 10px;font-size:13px;line-height:1.7">'
      + P.days.map(function (d) { return esc(d.name); }).join('<br>')
      + '<div class="muted" style="font-size:12px;margin-top:4px">' + P.days.length + ' ימים'
      + (mins.length ? ' · כ-' + Math.min.apply(null, mins) + (Math.max.apply(null, mins) !== Math.min.apply(null, mins) ? '-' + Math.max.apply(null, mins) : '') + ' דק׳ לאימון כוח' : '')
      + '</div></div>'
      + '<button class="btn" style="width:100%" onclick="EBTpl.previewBuild()">תצוגה מקדימה</button>';

    if (days.length) {
      h += head('להוסיף יום אחד לתוכנית הקיימת');
      h += '<div class="muted" style="font-size:12px;margin-bottom:6px">לפי המטרה, המקום והרמה שלמעלה. נכנס אחרי ' + days.length + ' הימים הקיימים.</div>';
      h += '<div class="row" style="gap:6px;flex-wrap:wrap">'
        + ADD.map(function (a) { return chip('+ ' + a[1], false, "EBTpl.previewAdd('" + a[0] + "')"); }).join('') + '</div>';

      h += head('לשנות את התוכנית הקיימת');
      h += '<div class="card" style="padding:12px 13px;margin-bottom:10px">'
        + '<div style="font-weight:700;font-size:14px;margin-bottom:3px">💪 כבד וקצר</div>'
        + '<div class="muted" style="font-size:12.5px;line-height:1.6;margin-bottom:8px">אותם תרגילים, 6-8 חזרות, פחות תרגילים ביום וסופרסטים. '
        + 'מוביליטי, מתיחות ומשקל גוף לא משתנים.</div>'
        + '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><span class="muted" style="font-size:12.5px">תרגילי משקל ביום:</span>'
        + [4, 5, 6].map(function (k) { return chip(String(k), MAXN === k, 'EBTpl.setMax(' + k + ')'); }).join('')
        + '<div style="flex:1"></div><button class="btn sm" onclick="EBTpl.previewHeavy()">תצוגה</button></div></div>'
        + '<div class="card" style="padding:12px 13px">'
        + '<div style="font-weight:700;font-size:14px;margin-bottom:3px">⚖️ כבד ובינוני</div>'
        + '<div class="muted" style="font-size:12.5px;line-height:1.6;margin-bottom:8px">אותם תרגילים, בלי להוציא אף אחד: מכונות וכבלים 6-8 כבד, '
        + 'מוט ומשקולות חופשיות 8-10 בינוני. מתאים גם למי שיש לו מגבלה בגב או בכתפיים.</div>'
        + '<div class="row"><div style="flex:1"></div><button class="btn sm" onclick="EBTpl.previewMod()">תצוגה</button></div></div>';
    }
    h += '</div>';
    show(h);
  }
  function set(k, v) { ST[k] = v; paintList(); }
  function tog(k) { ST.ex[k] = ST.ex[k] ? 0 : 1; paintList(); }
  function setMax(k) { MAXN = k; paintList(); }
  function preset(i) {
    var p = PRESETS[i]; if (!p) return;
    var lvl = ST.level;
    ST = clone(p[1]); ST.level = lvl;
    previewBuild();
  }

  function previewBuild() {
    var t = cur(); if (!t) return;
    var P = compose(ST, t);
    PEND = { kind: 'build', title: titleOf(ST), goal: ST.goal, days: P.days };
    paintPreview();
  }
  function titleOf(o) {
    var pl = (PLACES.filter(function (x) { return x[0] === o.place; })[0] || ['', ''])[1];
    return goalName(o.goal) + ' · ' + o.n + ' ימי כוח · ' + pl;
  }
  function previewAdd(k) {
    var t = cur(); if (!t) return;
    var d = addDay(k, ST, t, (t.program || {}).days || []);
    if (!d) return;
    PEND = { kind: 'add', title: 'להוסיף: ' + d.name, goal: ST.goal, days: [d] };
    paintPreview();
  }
  function previewHeavy() {
    var t = cur(); if (!t) return;
    var r = heavyShort(t.program, { max: MAXN });
    PEND = { kind: 'heavy', title: 'כבד וקצר · עד ' + MAXN + ' תרגילי משקל ביום', goal: 'heavy', days: r.program.days, report: r.report };
    paintPreview();
  }
  function previewMod() {
    var t = cur(); if (!t) return;
    var r = heavyMod(t.program);
    PEND = { kind: 'heavymod', title: 'כבד ובינוני', goal: 'heavymod', days: r.program.days, report: r.report };
    paintPreview();
  }

  function warnings(t, P) {
    var w = [];
    var level = P.kind === 'build' || P.kind === 'add' ? ST.level : lvlOf(t);
    if (!(t.health && t.health.signedAt)) w.push('אין הצהרת בריאות חתומה — לבקש לפני שמתחילים.');
    try {
      var s = window.EBHealth && window.EBHealth.screen && window.EBHealth.screen(t);
      if (s && (s.level === 'amber' || s.level === 'red') && /heavy|strength/.test(P.goal))
        w.push('בהצהרת הבריאות: מסלול ' + (s.level === 'red' ? 'אדום' : 'כתום') + ' — לבדוק לפני משקל כבד. "כבד ובינוני" שומר את הכבד למכונות.');
    } catch (e) {}
    if (/heavy|strength/.test(P.goal) && P.goal !== 'heavymod' && level === 'beg')
      w.push('רמה: מתחיל. משקל כבד בתחילת הדרך מעלה סיכון לפציעה — עדיף "כושר כללי" או "כמו שאני כותב".');
    var strength = P.days.filter(function (d) { return !FLEX_RE.test(d.name) && !/^אירובי ·/.test(d.name); }).length;
    if (P.kind === 'build' && level === 'beg' && strength >= 5) w.push('5 ימי כוח ויותר למתחיל — הרבה. 2-3 בהתחלה בונים הרגל שנשאר.');
    return w;
  }

  function paintPreview() {
    var t = cur(); if (!t || !PEND) return;
    var P = PEND, had = String(((t.program || {}).note) || '').trim(), have = ((t.program || {}).days || []).length;
    var h = '<div class="mh"><h3>' + esc(P.title) + '</h3>'
      + '<button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">';
    warnings(t, P).forEach(function (s) {
      h += '<div style="font-size:13px;margin-bottom:8px;padding:8px 11px;border-radius:9px;'
        + 'border:1px solid var(--warn);color:var(--warn);line-height:1.6">⚠ ' + esc(s) + '</div>';
    });
    var rep = P.report || [];
    if ((P.kind === 'heavy' || P.kind === 'heavymod') && !rep.some(function (r) { return !r.same; })) {
      h += '<div class="empty">אין בתוכנית שלו תרגילי משקל לשנות.</div></div>'
        + '<div class="mf"><button class="btn ghost" onclick="EBTpl.back()">חזרה</button></div>';
      show(h); return;
    }
    P.days.forEach(function (d, i) {
      var r = rep[i] || null, min = estMin(d);
      h += '<div class="card" style="margin-bottom:10px;padding:12px">'
        + '<div class="row" style="gap:8px;align-items:baseline;margin-bottom:6px">'
        + '<div style="flex:1;font-family:Heebo;font-weight:700">' + esc(d.name) + '</div>'
        + '<span class="muted" style="font-size:12px;white-space:nowrap">'
        + (r && r.same ? 'לא משתנה' : r && r.minBefore != null ? 'כ-' + r.minBefore + ' ← כ-' + r.minAfter + ' דק׳' : 'כ-' + min + ' דק׳')
        + '</span></div>';
      if (r && r.same) {
        h += '<div class="muted" style="font-size:12.5px">' + (d.exercises || []).length + ' תרגילים, נשאר כמו שהוא'
          + (r.why === 'flex' ? ' (מוביליטי ומתיחות)' : r.why === 'power' ? ' (כוח מתפרץ)' : ' (משקל גוף)') + '</div></div>';
        return;
      }
      (d.exercises || []).forEach(function (e) {
        var ss = SS_RE.test(String(e.note || '')), note = cleanNote(e.note);
        h += '<div class="line-item" style="padding:5px 0;align-items:flex-start;gap:8px">'
          + '<span style="flex:1;font-size:14px">' + (ss ? '🔗 ' : '') + esc(e.name)
          + (note ? '<div class="muted" style="font-size:12px;margin-top:2px">' + esc(note.slice(0, 110)) + '</div>' : '')
          + '</span><span class="muted" style="font-size:12.5px;white-space:nowrap">' + esc(rx(e)) + '</span></div>';
      });
      if (r && r.dropped && r.dropped.length)
        h += '<div class="muted" style="font-size:12px;margin-top:6px;line-height:1.6">יוצאים: ' + esc(r.dropped.join(' · ')) + '</div>';
      h += '</div>';
    });
    if (P.days.some(function (d) { return (d.exercises || []).some(function (e) { return SS_RE.test(String(e.note || '')); }); }))
      h += '<div class="muted" style="font-size:12px;margin-bottom:10px">🔗 = סופרסט: שני תרגילים ברצף, המנוחה אחרי שניהם.</div>';
    var note = NOTE[P.goal === 'mine' && ST.level === 'beg' && P.kind !== 'heavy' ? 'beg' : P.goal];
    if (note && P.kind !== 'add') {
      h += '<label style="font-size:13.5px;display:flex;align-items:flex-start;gap:8px;line-height:1.6">'
        + '<input type="checkbox" id="tpl_note"' + (had ? '' : ' checked') + ' style="margin-top:4px"> '
        + '<span>להכניס להערה הכללית את ההסבר: ' + esc(note.slice(0, 90)) + '…'
        + (had ? ' <b style="color:var(--warn)">(תחליף את ההערה הקיימת)</b>' : '') + '</span></label>';
    }
    PEND.note = note || '';
    var nm = esc(t.name || '');
    h += '</div><div class="mf"><button class="btn ghost" onclick="EBTpl.back()">חזרה</button><div style="flex:1"></div>';
    if (P.kind === 'build' && have) {
      h += '<button class="btn ghost" onclick="EBTpl.apply(\'append\')">להוסיף אחרי ' + have + ' הימים הקיימים</button>'
        + '<button class="btn" onclick="EBTpl.apply(\'replace\')">להחליף את התוכנית של ' + nm + '</button>';
    } else if (P.kind === 'build') {
      h += '<button class="btn" onclick="EBTpl.apply(\'replace\')">להחיל על ' + nm + '</button>';
    } else if (P.kind === 'add') {
      h += '<button class="btn" onclick="EBTpl.apply(\'append\')">להוסיף לתוכנית של ' + nm + '</button>';
    } else {
      h += '<button class="btn" onclick="EBTpl.apply(\'replace\')">לשנות את התוכנית של ' + nm + '</button>';
    }
    h += '</div>';
    show(h);
  }
  function back() { PEND = null; paintList(); }

  function afterWrite(t) {
    if (typeof save === 'function') save();
    /* הבסיס של עורך התוכנית מתעדכן, אחרת ההחלה נראית לו כמו שינוי
       שעוד לא נשמר, ומשיכה מהשרת מתייחסת אליו כך (כמו בייבוא). */
    if (window.PROGRAM_BASE_ID === t.id) window.PROGRAM_BASE = clone(t.program || { days: [] });
    if (typeof render === 'function') render();
  }
  function apply(mode) {
    var t = cur(); if (!t || !PEND) return;
    var box = document.getElementById && document.getElementById('tpl_note');
    t.program = t.program || { days: [] };
    UNDO = { id: t.id, days: clone(t.program.days || []), hasNote: Object.prototype.hasOwnProperty.call(t.program, 'note'),
             note: t.program.note };
    var add = clone(PEND.days);
    if (mode === 'append') {
      if (PEND.kind === 'build') number(add.map(function (d) { if (/^אירובי ·/.test(d.name)) d.cardio = 1; return d; }),
        (t.program.days || []).filter(function (x) { return !/^אירובי ·/.test(String(x.name || '')); }).length);
      t.program.days = (t.program.days || []).concat(add);
    } else {
      t.program.days = add;
    }
    if (box && box.checked && PEND.note) t.program.note = PEND.note;
    var title = PEND.title, n = add.length;
    PEND = null;
    afterWrite(t);
    show('<div class="mh"><h3>✓ נשמר</h3><button class="iconbtn" onclick="closeModal()">✕</button></div>'
      + '<div class="mb"><div style="font-size:14px;line-height:1.7">' + esc(title) + ' — '
      + (mode === 'append' ? (n === 1 ? 'היום נוסף' : n + ' ימים נוספו') + ' לתוכנית של ' : 'התוכנית של ')
      + esc(t.name || '') + (mode === 'append' ? '' : ' עודכנה') + ' ונשמרה, גם בדף המתאמן. אין צורך ללחוץ שמירה.</div></div>'
      + '<div class="mf"><button class="btn" onclick="closeModal()">סגירה</button><div style="flex:1"></div>'
      + '<button class="btn ghost" onclick="EBTpl.undo()">ביטול — להחזיר את מה שהיה</button></div>');
  }
  function undo() {
    var t = UNDO && typeof tById === 'function' ? tById(UNDO.id) : null;
    if (!t) { if (typeof closeModal === 'function') closeModal(); return; }
    t.program = t.program || { days: [] };
    t.program.days = clone(UNDO.days);
    if (UNDO.hasNote) t.program.note = UNDO.note; else delete t.program.note;
    UNDO = null;
    afterWrite(t);
    if (typeof closeModal === 'function') closeModal();
    if (typeof toast === 'function') toast('בוטל — התוכנית חזרה למה שהיה');
  }

  window.EBTpl = {
    open: open, set: set, tog: tog, setMax: setMax, preset: preset,
    previewBuild: previewBuild, previewAdd: previewAdd, previewHeavy: previewHeavy, previewMod: previewMod,
    back: back, apply: apply, undo: undo,
    compose: compose, addDay: addDay, buildDay: buildDay, heavyShort: heavyShort, heavyMod: heavyMod, shorten: shorten,
    estMin: estMin, NOTE: NOTE, GOALS: GOALS, PLACES: PLACES, LEVELS: LEVELS, EXTRAS: EXTRAS, SPLIT: SPLIT,
    PRESETS: PRESETS, ADD: ADD, SUB: SUB, BEG: BEG, OWN: OWN, state: function () { return ST; }
  };
})();
