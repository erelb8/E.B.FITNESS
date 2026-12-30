/* =====================================================================
   E.B FIT — בניית תוכנית אימון
   ---------------------------------------------------------------------
   מנוע מקומי. בלי שרת, בלי מפתח API, בלי עלות, ועובד אופליין.

   העיקרון: לא מייצר תוכנית גנרית. קודם סורק את התוכניות שהמאמן כבר
   כתב — אילו תרגילים הוא בוחר, כמה סטים וחזרות הוא נותן, כמה מנוחה —
   ומעדיף את הבחירות שלו על ברירות המחדל. ככל שייכתבו עוד תוכניות,
   התוצאה תדמה יותר לסגנון שלו.

   מה שנבנה הוא טיוטה. המאמן רואה אותה, עורך, ורק אז מחיל.
   ===================================================================== */
(function () {
  'use strict';

  // חותמת גרסה — index.html משווה אליה כדי לזהות קובץ ישן במטמון
  (window.EB_MOD = window.EB_MOD || {})['builder'] = 'v314';

  /* ---------- דפוסי תנועה ----------
     החלוקה לפי דפוס ולא לפי שריר, כי כך בונים פיצולים מאוזנים
     ומחליפים תרגיל בתרגיל שקול כשיש מגבלה. */
  var P = {
    HPUSH: 'דחיפה אופקית', VPUSH: 'דחיפה אנכית',
    HPULL: 'משיכה אופקית', VPULL: 'משיכה אנכית',
    SQUAT: 'ברך',          HINGE: 'ירך',
    CORE : 'ליבה',         ARMS : 'ידיים',
    SHLD : 'כתפיים',       CARDIO:'אירובי',
    /* תתי-דפוסים לפיצולי חדר כושר: "חזה ויד אחורית" צריך יד אחורית,
       לא סתם תרגיל ידיים. בספרייה הם נשארים P.ARMS — ראו matchPat */
    BI   : 'יד קדמית',     TRI  : 'יד אחורית',     CALF : 'תאומים'
  };
  var RX_BI  = /כפיפת מרפקים|פטישים/;
  var RX_TRI = /פשיטת מרפק|צרפתי|ליד אחורית|קיקבק|אחיזה צרה/;
  function matchPat(x, pat) {
    if (pat === P.BI)  return x.p === P.ARMS && RX_BI.test(x.n);
    if (pat === P.TRI) return x.p === P.ARMS && RX_TRI.test(x.n);
    return x.p === pat;
  }

  /* eq: gym=חדר כושר מאובזר, home=ציוד ביתי/משקל גוף, park=פארק
     bad: מגבלות שהתרגיל בעייתי עבורן */
  var LIB = [
    // דחיפה אופקית
    { n:'לחיצת חזה במוט',        p:P.HPUSH, eq:['gym'],               lvl:2, bad:['כתף'] },
    { n:'לחיצת חזה בשיפוע במוט',p:P.HPUSH, eq:['gym'],               lvl:2, bad:['כתף'] },
    { n:'לחיצת חזה במשקולות',     p:P.HPUSH, eq:['gym','home'],        lvl:1, bad:[] },
    { n:'לחיצת חזה במכונה',      p:P.HPUSH, eq:['gym'],               lvl:1, bad:[] },
    { n:'שכיבות סמיכה',          p:P.HPUSH, eq:['gym','home','park'], lvl:1, bad:['שורש כף יד'] },
    { n:'מקבילים לחזה',               p:P.HPUSH, eq:['gym','park'],        lvl:3, bad:['כתף'] },
    { n:'פרפר בכבלים אמצעי',           p:P.HPUSH, eq:['gym'],               lvl:2, bad:['כתף'] },
    /* הרחבה לפיצולי חדר כושר (ABC, ABCD): יום חזה צריך שלוש-ארבע
       לחיצות, ויום גב ארבע משיכות — בלי לחזור על אותו תרגיל */
    { n:'לחיצת חזה בשיפוע במשקולות', p:P.HPUSH, eq:['gym','home'],     lvl:1, bad:[] },
    { n:'פרפר במכונה (פק-דק)',   p:P.HPUSH, eq:['gym'],               lvl:1, bad:[] },
    { n:'פרפר במשקולות',         p:P.HPUSH, eq:['gym','home'],        lvl:1, bad:['כתף'] },
    { n:'לחיצת כתפיים ארנולד במשקולות',   p:P.VPUSH, eq:['gym','home'],        lvl:2, bad:['כתף'] },
    { n:'לחיצת כתפיים במוט בישיבה', p:P.VPUSH, eq:['gym'],             lvl:2, bad:['כתף'] },
    { n:'משיכת פולי עליון אחיזה צרה', p:P.VPULL, eq:['gym'],           lvl:1, bad:[] },
    { n:'משיכת פולי עליון אחיזה נייטרלית', p:P.VPULL, eq:['gym'],      lvl:1, bad:[] },
    { n:'מתח סופינציה (צ׳ין-אפ)', p:P.VPULL, eq:['gym','park'],       lvl:3, bad:['כתף'] },
    { n:'חתירה במוט T',          p:P.HPULL, eq:['gym'],               lvl:2, bad:['גב'] },
    { n:'חתירה במכונת האמר',     p:P.HPULL, eq:['gym'],               lvl:1, bad:[] },
    { n:'הרחקות צד בכבל',        p:P.SHLD,  eq:['gym'],               lvl:1, bad:[] },
    { n:'פרפר הפוך במכונה',      p:P.SHLD,  eq:['gym'],               lvl:1, bad:[] },
    { n:'הנפה קדמית במשקולת',    p:P.SHLD,  eq:['gym','home'],        lvl:1, bad:['כתף'] },
    { n:'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)',                p:P.ARMS,  eq:['gym','home'],        lvl:1, bad:[] },
    { n:'כפיפת מרפקים במוט EZ',  p:P.ARMS,  eq:['gym'],               lvl:1, bad:[] },
    { n:'כפיפת מרפקים בכבל',     p:P.ARMS,  eq:['gym'],               lvl:1, bad:[] },
    { n:'פשיטת מרפק בפולי ידית ישרה', p:P.ARMS, eq:['gym'],           lvl:1, bad:[] },
    { n:'פשיטת מרפק בשכיבה במוט (צרפתי)', p:P.ARMS,  eq:['gym'],               lvl:2, bad:['כתף'] },
    { n:'פשיטת מרפק מעל הראש במשקולת',   p:P.ARMS,  eq:['gym','home'],        lvl:1, bad:['כתף'] },
    { n:'מקבילים ליד אחורית',    p:P.ARMS,  eq:['gym','park'],        lvl:2, bad:['כתף'] },
    { n:'סקוואט קדמי במוט',           p:P.SQUAT, eq:['gym'],               lvl:3, bad:['ברך','גב'] },
    { n:'הק סקוואט',             p:P.SQUAT, eq:['gym'],               lvl:1, bad:['ברך'] },
    { n:'כפיפת ברך בישיבה במכונה',      p:P.HINGE, eq:['gym'],               lvl:1, bad:[] },
    { n:'עליות עקבים בעמידה במכונה',    p:P.CALF,  eq:['gym'],               lvl:1, bad:[] },
    { n:'עליות עקבים בישיבה במכונה',    p:P.CALF,  eq:['gym'],               lvl:1, bad:[] },
    { n:'עליות עקבים במשקולות',  p:P.CALF,  eq:['gym','home'],        lvl:1, bad:[] },

    // דחיפה אנכית
    { n:'לחיצת כתפיים במשקולות',  p:P.VPUSH, eq:['gym','home'],        lvl:1, bad:['כתף'] },
    { n:'לחיצת כתפיים במוט בעמידה',     p:P.VPUSH, eq:['gym'],               lvl:2, bad:['כתף'] },
    { n:'לחיצת כתפיים במכונה',   p:P.VPUSH, eq:['gym'],               lvl:1, bad:[] },

    // משיכה אופקית
    { n:'חתירה בפולי תחתון',            p:P.HPULL, eq:['gym'],               lvl:1, bad:[] },
    { n:'חתירה במוט בהטיה',            p:P.HPULL, eq:['gym'],               lvl:2, bad:['גב'] },
    { n:'חתירה במשקולת יד אחת',    p:P.HPULL, eq:['gym','home'],        lvl:1, bad:[] },
    { n:'חתירה במכונה',          p:P.HPULL, eq:['gym'],               lvl:1, bad:[] },
    { n:'חתירה עם גומייה בישיבה',         p:P.HPULL, eq:['home','park'],       lvl:1, bad:[] },

    // משיכה אנכית
    { n:'מתח אחיזה רחבה',                   p:P.VPULL, eq:['gym','park'],        lvl:3, bad:['כתף'] },
    { n:'מתח במכונת סיוע',       p:P.VPULL, eq:['gym'],               lvl:1, bad:[] },
    { n:'משיכת פולי עליון',            p:P.VPULL, eq:['gym'],               lvl:1, bad:[] },

    // ברך
    { n:'סקוואט גבי במוט',                p:P.SQUAT, eq:['gym'],               lvl:2, bad:['ברך','גב'] },
    { n:'סקוואט גובלט במשקולת',          p:P.SQUAT, eq:['gym','home'],        lvl:1, bad:['ברך'] },
    { n:'לחיצת רגליים',          p:P.SQUAT, eq:['gym'],               lvl:1, bad:[] },
    { n:'לאנג׳ הליכה במשקולות',                p:P.SQUAT, eq:['gym','home','park'], lvl:2, bad:['ברך'] },
    { n:'סקוואט בולגרי במשקולות',       p:P.SQUAT, eq:['gym','home'],        lvl:3, bad:['ברך'] },
    { n:'פשיטת ברך במכונה',      p:P.SQUAT, eq:['gym'],               lvl:1, bad:['ברך'] },
    { n:'סטפ-אפ במשקולות',         p:P.SQUAT, eq:['gym','home','park'], lvl:1, bad:['ברך'] },

    // ירך
    { n:'דדליפט קלאסי במוט',               p:P.HINGE, eq:['gym'],               lvl:3, bad:['גב'] },
    { n:'דדליפט רומני במוט',         p:P.HINGE, eq:['gym'],               lvl:2, bad:['גב'] },
    { n:'כפיפת ברך בשכיבה במכונה',  p:P.HINGE, eq:['gym'],               lvl:1, bad:[] },
    { n:'היפ ת׳רסט במוט',            p:P.HINGE, eq:['gym','home'],        lvl:1, bad:[] },
    { n:'גשר עכוז',           p:P.HINGE, eq:['gym','home','park'], lvl:1, bad:[] },
    /* מאגר עכוז רחב יותר. בלעדיו פיצול עם שלושה ימי ירך חזר על
       אותם שניים-שלושה תרגילים, וזה בלט במיוחד בתבנית הנשים. */
    { n:'היפ ת׳רסט במכונה',     p:P.HINGE, eq:['gym'],               lvl:1, bad:[] },
    { n:'דדליפט רומני במשקולות',p:P.HINGE, eq:['gym','home'],        lvl:1, bad:['גב'] },
    { n:'פול-ת׳רו בכבל',        p:P.HINGE, eq:['gym'],               lvl:1, bad:[] },
    { n:'בעיטה לאחור בכבל',     p:P.HINGE, eq:['gym'],               lvl:1, bad:[] },
    { n:'גשר עכוז רגל אחת',     p:P.HINGE, eq:['gym','home','park'], lvl:2, bad:[] },
    { n:'בק אקסטנשן 45 מעלות', p:P.HINGE, eq:['gym'],               lvl:1, bad:['גב'] },

    // כתפיים מבודד
    { n:'הרחקות צד במשקולות',    p:P.SHLD,  eq:['gym','home'],        lvl:1, bad:[] },
    { n:'הרחקות בהטיה במשקולות (כתף אחורית)',       p:P.SHLD,  eq:['gym','home'],        lvl:1, bad:[] },
    { n:'פייס פול בכבל',             p:P.SHLD,  eq:['gym'],               lvl:1, bad:[] },

    // ידיים
    { n:'כפיפת מרפקים במשקולות', p:P.ARMS,  eq:['gym','home'],        lvl:1, bad:[] },
    { n:'כפיפת מרפקים במוט',    p:P.ARMS,  eq:['gym'],               lvl:1, bad:[] },
    { n:'פשיטת מרפק בפולי עם חבל',    p:P.ARMS,  eq:['gym'],               lvl:1, bad:[] },
    { n:'לחיצת חזה באחיזה צרה במוט',            p:P.ARMS,  eq:['gym'],               lvl:2, bad:['כתף'] },

    // ליבה
    { n:'פלאנק',                p:P.CORE,  eq:['gym','home','park'], lvl:1, bad:[] },
    { n:'פלאנק צידי',             p:P.CORE,  eq:['gym','home','park'], lvl:1, bad:[] },
    { n:'הרמות רגליים בתלייה',  p:P.CORE,  eq:['gym','park'],        lvl:3, bad:['כתף'] },
    { n:'כפיפות בטן',           p:P.CORE,  eq:['gym','home','park'], lvl:1, bad:['גב'] },
    { n:'דד באג',               p:P.CORE,  eq:['gym','home'],        lvl:1, bad:[] },
    { n:'פלאנק כוכב',    p:P.CORE,  eq:['gym','home'],        lvl:2, bad:[] },
    /* שני תרגילי ליבה בכל אימון דורשים מאגר גדול יותר: בפיצול של
       חמישה ימים צריך עשר בחירות, ובשש בלבד הימים האחרונים נשארו
       ריקים. */
    { n:'גלגלת בטן',            p:P.CORE,  eq:['gym','home'],        lvl:3, bad:['גב'] },
    { n:'כפיפות בטן בכבל',      p:P.CORE,  eq:['gym'],               lvl:2, bad:[] },
    { n:'הליכת חקלאי בקטלבלים',p:P.CORE,  eq:['gym','home'],        lvl:1, bad:[] },
    { n:'פלאנק עם נגיעות כתף',     p:P.CORE,  eq:['gym','home','park'], lvl:2, bad:['כתף'] },
    { n:'סופרמן',               p:P.CORE,  eq:['gym','home','park'], lvl:1, bad:[] },
    { n:'רוסיאן טוויסט במשקולת',       p:P.CORE,  eq:['gym','home','park'], lvl:2, bad:['גב'] },

    // אירובי
    { n:'הליכון — הליכה בשיפוע',         p:P.CARDIO,eq:['gym'],               lvl:1, bad:[] },
    { n:'אופני כושר',           p:P.CARDIO,eq:['gym','home'],        lvl:1, bad:[] },
    { n:'חבל קפיצה',            p:P.CARDIO,eq:['gym','home','park'], lvl:1, bad:['ברך'] },
    { n:'הליכון — אינטרוולים',   p:P.CARDIO,eq:['gym'],               lvl:2, bad:['ברך'] }
  ];

  /* ---------- פיצולים לפי ימים בשבוע ---------- */
  var SPLITS = {
    2: [ { t:'גוף מלא A', pat:[P.SQUAT,P.HPUSH,P.HPULL,P.HINGE,P.CORE] },
         { t:'גוף מלא B', pat:[P.HINGE,P.VPULL,P.VPUSH,P.SQUAT,P.CORE] } ],

    3: [ { t:'דחיפה',  pat:[P.HPUSH,P.VPUSH,P.HPUSH,P.SHLD,P.ARMS] },
         { t:'משיכה',  pat:[P.VPULL,P.HPULL,P.HPULL,P.SHLD,P.ARMS] },
         { t:'רגליים', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.HINGE,P.CORE] } ],

    4: [ { t:'פלג גוף עליון A', pat:[P.HPUSH,P.HPULL,P.VPUSH,P.VPULL,P.ARMS] },
         { t:'פלג גוף תחתון A', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.CORE] },
         { t:'פלג גוף עליון B', pat:[P.VPUSH,P.VPULL,P.HPUSH,P.SHLD,P.ARMS] },
         { t:'פלג גוף תחתון B', pat:[P.HINGE,P.SQUAT,P.HINGE,P.CORE] } ],

    5: [ { t:'חזה וכתפיים', pat:[P.HPUSH,P.HPUSH,P.VPUSH,P.SHLD] },
         { t:'גב',          pat:[P.VPULL,P.HPULL,P.HPULL,P.SHLD] },
         { t:'רגליים A',    pat:[P.SQUAT,P.HINGE,P.SQUAT,P.CORE] },
         { t:'ידיים וליבה', pat:[P.ARMS,P.ARMS,P.CORE,P.CORE] },
         { t:'רגליים B',    pat:[P.HINGE,P.SQUAT,P.HINGE,P.CORE] } ]
  };

  /* ---------- פיצולים של חדר כושר, לבחירת המאמן ----------
     "לפי מספר הימים" נשאר ברירת המחדל (SPLITS למעלה). כאן המאמן בוחר
     את המבנה בעצמו — AB, ABC וכו' — ומספר הימים נגזר ממנו. השם של כל
     יום מתחיל באות, כמו שמאמנים כותבים על הלוח. */
  var SPLIT_TYPES = {
    /* התוכנית של אראל — ברירת המחדל בכל בנייה (אוקטובר 2026). תרגילים
       קבועים ולא דפוסים: שלושה ימי מכון, יום מוביליטי ויום מתיחות.
       דדליפט גם ביום הגב וגם ביום הרגליים, כמו שביקש. הסטים, החזרות
       והמנוחה של תרגילי הכוח באים מהמטרה ומהתוכניות שלו (learn), חוץ
       ממה שנקבע כאן במפורש. */
    EB5: { t: 'התוכנית שלי · 3 ימי מכון + מוביליטי + מתיחות', fixed: true, d: [
      /* נובמבר 2026 — "יותר מקצועי": לתרגילים המרכזיים מרשם קבוע (סטים,
         חזרות, מנוחה והנחיה) במקום ברירת המחדל של המטרה. דדליפט פעמיים
         בשבוע: הכבד ביום הרגליים, וביום 1 עומס בינוני כדי שיתאושש עד יום 3.
         קטלבל אחד — סווינג רוסי ביום 2, תנועת ירך ליום ההמסטרינג. */
      { t: 'יום 1 · גב, כתפיים, כתף אחורית, יד קדמית ואמות', ex: [
        { n: 'דדליפט קלאסי במוט', s: '3', r: '6-8', rest: '150', note: 'עומס בינוני (כ-80% מיום הרגליים). גב ניטרלי, מוט צמוד לגוף' },
        { n: 'משיכת פולי עליון', s: '4', r: '8-10', rest: '90', note: 'מושכים עם המרפקים לכיוון הצלעות' },
        { n: 'חתירה במוט בהטיה', s: '4', r: '8-10', rest: '90', note: 'גו כמעט מקביל לרצפה, בלי תנופה' },
        { n: 'חתירה בפולי תחתון', s: '3', r: '10-12', rest: '75' },
        { n: 'לחיצת כתפיים במשקולות', s: '3', r: '8-10', rest: '90' }, { n: 'הרחקות צד במשקולות', iso: 1 }, { n: 'הרחקות בהטיה במשקולות (כתף אחורית)', iso: 1 },
        { n: 'כפיפת מרפקים במוט', iso: 1 }, { n: 'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)', iso: 1 }, { n: 'כפיפת שורש כף יד במוט (כפיפת אמות)', iso: 1 },
        { n: 'כפיפות בטן', s: '2', r: '15-20', rest: '45' }, { n: 'הרמות רגליים בתלייה', s: '2', r: '10-15', rest: '45' } ] },
      { t: 'יום 2 · חזה, יד אחורית, המסטרינג ותאומים', ex: [
        { n: 'לחיצת חזה במוט', s: '4', r: '6-8', rest: '150', note: 'שכמות צמודות לספסל, המוט נוגע בחזה' },
        { n: 'לחיצת חזה בשיפוע במשקולות', s: '3', r: '8-10', rest: '90' }, { n: 'פרפר בכבלים אמצעי', iso: 1 },
        { n: 'פשיטת מרפק בפולי עם חבל', iso: 1 }, { n: 'פשיטת מרפק בשכיבה במוט (צרפתי)', iso: 1 }, { n: 'פשיטת מרפק מעל הראש במשקולת', iso: 1 },
        { n: 'סווינג רוסי בקטלבל', s: '4', r: '15', rest: '60', note: 'קטלבל. הדחיפה מהאגן, הידיים רק מחזיקות. עד גובה החזה' },
        { n: 'כפיפת ברך בשכיבה במכונה', iso: 1 }, { n: 'כפיפת ברך בישיבה במכונה', iso: 1 }, { n: 'עליות עקבים בעמידה במכונה', r: '12-15' } ] },
      { t: 'יום 3 · רגליים', ex: [
        { n: 'סקוואט גבי במוט', s: '4', r: '5-6', rest: '180', note: 'התרגיל המרכזי של היום. עומק עד מקביל לפחות, גב זקוף' },
        { n: 'דדליפט קלאסי במוט', s: '3', r: '4-6', rest: '180', note: 'הדדליפט הכבד של השבוע. טכניקה לפני משקל' },
        { n: 'דדליפט רומני במוט', s: '3', r: '8-10', rest: '120', note: 'ברכיים כמעט ישרות, יורדים עד מתיחה בהמסטרינג' },
        { n: 'היפר-אקסטנשן', note: 'כיסא רומי' },
        { n: 'לחיצת רגליים', note: 'במכונה בשיפוע' },
        { n: 'פשיטת ברך במכונה רגל-רגל', s: '3', r: '20', rest: '45', note: 'משקל נמוך, כל רגל בנפרד' },
        { n: 'פשיטת ברך במכונה', r: '8-10', note: 'משקל גבוה, שתי רגליים יחד' },
        { n: 'עליות עקבים בעמידה במכונה', r: '12-15' }, { n: 'עליות עקבים בישיבה במכונה', r: '15-20' } ] },
      { t: 'יום 4 · מוביליטי', mob: 1, ex: [
        '90-90 סיבובי אגן', 'חתול-פרה', 'סיבוב כתף מבוקר (CAR)', 'סיבוב ירך מבוקר (CAR)', 'השחלת מחט',
        'פתיחת ספר', 'המתיחה הגדולה בעולם', 'לאנג׳ ספיידרמן', 'נדנוד קרסול על קיר', 'תולעת מדידה',
        'ישיבה בסקוואט נמוך', 'העברת גומייה מעל הראש (Dislocates)', 'סיבוב עמוד שדרה מבוקר (CAR)',
        'עמידת קוזאק דינמית', 'צעידת ירך מעל משוכות' ] },
      { t: 'יום 5 · מתיחות', stretch: 1, ex: [
        'מתיחת יונה', 'מתיחת ספה', 'מתיחת המסטרינג בישיבה', 'מתיחת כופפי ירך בלאנג׳ נמוך', 'מתיחת חזה בפתח דלת',
        'מתיחת רחב גבי על קיר', 'מתיחת יד אחורית מעל הראש', 'מתיחת שוק על קיר', 'מתיחת עכוז בשכיבה (ספרה 4)',
        'מתיחת צוואר צידית' ] }
    ] },
    FB2:  { t: 'AB · גוף מלא', d: [
            { t:'A · גוף מלא', pat:[P.SQUAT,P.HPUSH,P.HPULL,P.HINGE,P.SHLD,P.BI] },
            { t:'B · גוף מלא', pat:[P.HINGE,P.VPULL,P.VPUSH,P.SQUAT,P.TRI,P.SHLD] } ] },
    FB3:  { t: 'ABC · גוף מלא', d: [
            { t:'A · גוף מלא', pat:[P.SQUAT,P.HPUSH,P.HPULL,P.HINGE,P.SHLD,P.BI] },
            { t:'B · גוף מלא', pat:[P.HINGE,P.VPULL,P.VPUSH,P.SQUAT,P.TRI,P.CALF] },
            { t:'C · גוף מלא', pat:[P.SQUAT,P.HPULL,P.HPUSH,P.HINGE,P.VPULL,P.SHLD] } ] },
    UL2:  { t: 'AB · עליון / תחתון', d: [
            { t:'A · פלג גוף עליון', pat:[P.HPUSH,P.HPULL,P.VPUSH,P.VPULL,P.SHLD,P.BI,P.TRI] },
            { t:'B · פלג גוף תחתון', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.HINGE,P.SQUAT,P.CALF] } ] },
    UL4:  { t: 'ABAB · עליון / תחתון, 4 ימים', d: [
            { t:'A · פלג גוף עליון', pat:[P.HPUSH,P.HPULL,P.VPUSH,P.VPULL,P.SHLD,P.BI] },
            { t:'B · פלג גוף תחתון', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.HINGE,P.CALF] },
            { t:'C · פלג גוף עליון', pat:[P.VPUSH,P.VPULL,P.HPUSH,P.HPULL,P.SHLD,P.TRI] },
            { t:'D · פלג גוף תחתון', pat:[P.HINGE,P.SQUAT,P.HINGE,P.SQUAT,P.CALF] } ] },
    PPL:  { t: 'ABC · דחיפה / משיכה / רגליים', d: [
            { t:'A · דחיפה — חזה, כתפיים, יד אחורית', pat:[P.HPUSH,P.HPUSH,P.VPUSH,P.SHLD,P.TRI,P.TRI] },
            { t:'B · משיכה — גב, יד קדמית', pat:[P.VPULL,P.HPULL,P.VPULL,P.HPULL,P.SHLD,P.BI,P.BI] },
            { t:'C · רגליים', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.HINGE,P.SQUAT,P.CALF] } ] },
    ABC:  { t: 'ABC · חזה / גב / רגליים וכתפיים', d: [
            { t:'A · חזה ויד אחורית', pat:[P.HPUSH,P.HPUSH,P.HPUSH,P.HPUSH,P.TRI,P.TRI] },
            { t:'B · גב ויד קדמית', pat:[P.VPULL,P.HPULL,P.VPULL,P.HPULL,P.BI,P.BI] },
            { t:'C · רגליים וכתפיים', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.VPUSH,P.SHLD,P.SHLD,P.CALF] } ] },
    ABCD: { t: 'ABCD · חזה / גב / רגליים / כתפיים', d: [
            { t:'A · חזה ויד אחורית', pat:[P.HPUSH,P.HPUSH,P.HPUSH,P.HPUSH,P.TRI] },
            { t:'B · גב ויד קדמית', pat:[P.VPULL,P.HPULL,P.VPULL,P.HPULL,P.BI] },
            { t:'C · רגליים', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.HINGE,P.SQUAT,P.CALF] },
            { t:'D · כתפיים וידיים', pat:[P.VPUSH,P.SHLD,P.SHLD,P.VPUSH,P.BI,P.TRI] } ] },
    ABCDE:{ t: 'ABCDE · שריר ליום, 5 ימים', d: [
            { t:'A · חזה', pat:[P.HPUSH,P.HPUSH,P.HPUSH,P.HPUSH,P.TRI] },
            { t:'B · גב', pat:[P.VPULL,P.HPULL,P.VPULL,P.HPULL,P.SHLD] },
            { t:'C · רגליים', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.HINGE,P.CALF] },
            { t:'D · כתפיים', pat:[P.VPUSH,P.SHLD,P.SHLD,P.VPUSH,P.SHLD] },
            { t:'E · ידיים', pat:[P.BI,P.TRI,P.BI,P.TRI,P.BI,P.TRI] } ] },
    PPL6: { t: 'ABCABC · דחיפה / משיכה / רגליים ×2', d: [
            { t:'A · דחיפה', pat:[P.HPUSH,P.VPUSH,P.HPUSH,P.SHLD,P.TRI] },
            { t:'B · משיכה', pat:[P.VPULL,P.HPULL,P.HPULL,P.SHLD,P.BI] },
            { t:'C · רגליים', pat:[P.SQUAT,P.HINGE,P.SQUAT,P.CALF] },
            { t:'D · דחיפה', pat:[P.VPUSH,P.HPUSH,P.HPUSH,P.SHLD,P.TRI] },
            { t:'E · משיכה', pat:[P.HPULL,P.VPULL,P.VPULL,P.SHLD,P.BI] },
            { t:'F · רגליים', pat:[P.HINGE,P.SQUAT,P.HINGE,P.CALF] } ] }
  };

  /* ---------- ימים נוספים לתוכנית של אראל (אוקטובר 2026) ----------
     יום בלחיצה, שנכנס אחרי הימים הקיימים של המתאמן ולא נוגע בהם. לא
     חלק מ-EB5 — חמשת הימים נשארים חמישה, והימים האלה נוספים רק למי
     שאראל בוחר.
     beg = תחליף למתחיל: קלין ודפת עומק דורשים טכניקה ונחיתה שמתחיל
     עוד לא בנה, ומקסימום של חזרה אחת לא נותנים למתחיל בכלל. */
  var EB_EXTRA = {
    power: { t: 'כוח מתפרץ', ex: [
      { n: 'פאוור קלין במוט', beg: 'קפיצה עם מוט משושה', s: '5', r: '3', rest: '150', note: 'ראשון באימון, אחרי חימום מלא' },
      { n: 'דפת עומק (Depth jump)', beg: 'סקוואט קפיצה', s: '4', r: '5', rest: '120' },
      { n: 'קפיצה לרוחק', s: '5', r: '3', rest: '120' },
      { n: 'זריקת כדור כוח מסקוואט למעלה', s: '4', r: '5', rest: '90' },
      { n: 'מסירת כדור כוח מהחזה לקיר', s: '4', r: '8', rest: '90' },
      { n: 'מתח מתפרץ (חזה למוט)', s: '4', r: '4-6', rest: '120', note: 'עוצרים כשהמהירות יורדת' },
      { n: 'סווינג רוסי בקטלבל', s: '4', r: '10', rest: '90' } ] },
    /* יום 3 כבר בנוי על סקוואט גבי ודדליפט, ולכן כאן ארבע ראשי ועכוז */
    legs: { t: 'רגליים B · ארבע ראשי ועכוז', ex: [
      { n: 'סקוואט קדמי במוט' }, { n: 'היפ ת׳רסט במוט' }, { n: 'סקוואט בולגרי במשקולות', r: '10 לכל רגל' }, { n: 'הק סקוואט' },
      { n: 'לאנג׳ הליכה במשקולות', iso: 1, r: '12 לכל רגל' }, { n: 'כפיפת ברך בעמידה במכונה', iso: 1 }, { n: 'מקרבים במכונה', iso: 1 },
      { n: 'עליות עקבים בישיבה במכונה', r: '15-20' } ] },
    /* מבוצע רק עם אראל. המשקל שנרשם כאן הוא השיא שסיכום התקופה מציג */
    max: { t: 'מבחן מקסימום · עם אראל', max: 1, ex: [
      { n: 'סקוואט גבי במוט' }, { n: 'לחיצת חזה במוט' }, { n: 'דדליפט קלאסי במוט' }, { n: 'לחיצת כתפיים במוט בעמידה' },
      { n: 'מתח עם משקל', beg: 'מתח אחיזה רחבה', begS: '2', begR: 'מקסימום חזרות' } ] }
  };

  /* ---------- פיצול לפי תבנית הנשים ----------
     אותם דפוסי תנועה, חלוקה אחרת: יותר ימי ירך וברך, ועליון מרוכז
     ליום אחד בפיצולים הקצרים. משמש רק כשתבנית הבית לנשים היא
     ההתייחסות בפועל — ראה build(). */
  var SPLITS_F = {
    2: [ { t:'תחתון וליבה', pat:[P.HINGE,P.SQUAT,P.HINGE,P.CORE,P.CORE] },
         { t:'עליון וליבה', pat:[P.VPULL,P.HPUSH,P.HPULL,P.SHLD,P.CORE] } ],

    3: [ { t:'תחתון — ירך וישבן', pat:[P.HINGE,P.HINGE,P.SQUAT,P.CORE,P.CORE] },
         { t:'עליון',             pat:[P.VPULL,P.HPULL,P.VPUSH,P.HPUSH,P.SHLD,P.ARMS] },
         { t:'תחתון — ברך וליבה', pat:[P.SQUAT,P.SQUAT,P.HINGE,P.CORE,P.CORE] } ],

    4: [ { t:'תחתון A — ירך',  pat:[P.HINGE,P.HINGE,P.SQUAT,P.CORE,P.CORE] },
         { t:'עליון A',        pat:[P.VPULL,P.HPUSH,P.HPULL,P.SHLD,P.ARMS] },
         { t:'תחתון B — ברך',  pat:[P.SQUAT,P.SQUAT,P.HINGE,P.CORE,P.CORE] },
         { t:'עליון B',        pat:[P.HPULL,P.VPUSH,P.VPULL,P.SHLD,P.ARMS] } ],

    5: [ { t:'תחתון A — ירך',   pat:[P.HINGE,P.HINGE,P.SQUAT,P.CORE] },
         { t:'עליון — משיכה',   pat:[P.VPULL,P.HPULL,P.HPULL,P.SHLD] },
         { t:'תחתון B — ברך',   pat:[P.SQUAT,P.SQUAT,P.HINGE,P.CORE] },
         { t:'עליון — דחיפה',   pat:[P.HPUSH,P.VPUSH,P.SHLD,P.ARMS] },
         { t:'ישבן וליבה',      pat:[P.HINGE,P.SQUAT,P.CORE,P.CORE] } ]
  };

  /* ---------- מטרה -> סטים, חזרות ומנוחה ---------- */
  var GOALS = {
    mass:  { t:'מסת שריר',        sets:4, reps:'8-12', rest:90,  cardio:0 },
    cut:   { t:'חיטוב וירידה',    sets:3, reps:'12-15', rest:60,  cardio:1 },
    power: { t:'כוח',             sets:5, reps:'3-6',  rest:150, cardio:0 },
    fit:   { t:'כושר כללי',       sets:3, reps:'10-12', rest:60,  cardio:1 }
  };
  function guessGoal(txt) {
    var s = String(txt || '');
    var gk = window.EBWLog && EBWLog.goalKind ? EBWLog.goalKind(s).kind : 'keep';
    if (gk !== 'keep') return gk;
    if (/מסה|מסת שריר|היפרטרופ|לעלות/.test(s)) return 'mass';
    if (/חיטוב|ירידה|לרזות|שומן|להחטיב/.test(s)) return 'cut';
    if (/כוח|מתפרץ|פאוור/.test(s))               return 'power';
    return 'fit';
  }
  var LVL = { 'מתחיל':1, 'בינוני':2, 'מתקדם':3 };

  /* ---------- תבנית הבית לנשים ----------
     תוכנית דמה מובנית, שמשמשת התייחסות ברירת מחדל למתאמנות כל עוד
     לא נבחרה אחרת. היא נחוצה כי המנוע לומד מהתוכניות הקיימות, וכל
     עוד רובן נכתבו לגברים — מתאמנת ראשונה מקבלת פיצול שנבנה על
     סגנון אחר לגמרי.

     הבהרה מקצועית שחשוב שתישאר כתובה: אין הבדל פיזיולוגי שמחייב
     תרגילים אחרים לנשים. מה שהתבנית מקודדת הוא העדפה — נפח גבוה
     יותר לפלג התחתון ולירך, טווחי חזרות ארוכים ומנוחות קצרות —
     וזו העדפה של המאמן ושל רוב המתאמנות שפונות אליו, לא כלל
     ביולוגי. מתאמנת שרוצה אחרת תקבל אחרת: הבחירה בתפריט גוברת.

     השמות זהים לאלה שב-LIB, אחרת הדירוג לא יזהה אותם. */
  var TEMPLATE_F_ID = '__f__';
  var TEMPLATE_F = {
    name: 'תבנית הבית — נשים',
    days: [
      { name: 'תחתון — דגש ירך וישבן', exercises: [
        { name:'היפ ת׳רסט במוט',          sets:'4', reps:'12-15', rest:'75' },
        { name:'דדליפט רומני במוט',       sets:'3', reps:'12-15', rest:'75' },
        { name:'סקוואט בולגרי במשקולות',    sets:'3', reps:'12',    rest:'60' },
        { name:'לחיצת רגליים',       sets:'3', reps:'12-15', rest:'60' },
        { name:'גשר עכוז',         sets:'3', reps:'15',    rest:'45' },
        { name:'פלאנק צידי',           sets:'3', reps:'30 שנ׳', rest:'45' }
      ] },
      { name: 'עליון', exercises: [
        { name:'משיכת פולי עליון',            sets:'3', reps:'12-15', rest:'75' },
        { name:'חתירה בפולי תחתון',            sets:'3', reps:'12-15', rest:'75' },
        { name:'לחיצת כתפיים במשקולות',  sets:'3', reps:'12',    rest:'60' },
        { name:'לחיצת חזה במשקולות',     sets:'3', reps:'12',    rest:'60' },
        { name:'הרחקות צד במשקולות',     sets:'3', reps:'15',    rest:'45' },
        { name:'פשיטת מרפק בפולי עם חבל',     sets:'3', reps:'12-15', rest:'45' },
        { name:'דד באג',                sets:'3', reps:'12',    rest:'45' }
      ] },
      { name: 'תחתון וליבה', exercises: [
        { name:'סקוואט גובלט במשקולת',        sets:'4', reps:'12-15', rest:'75' },
        { name:'דדליפט רומני במוט',        sets:'3', reps:'12',    rest:'75' },
        { name:'סטפ-אפ במשקולות',       sets:'3', reps:'12',    rest:'60' },
        { name:'כפיפת ברך בשכיבה במכונה', sets:'3', reps:'12-15', rest:'60' },
        { name:'היפ ת׳רסט במוט',           sets:'3', reps:'15',    rest:'60' },
        { name:'כפיפות בטן בכבל',     sets:'3', reps:'15',    rest:'45' },
        { name:'פלאנק',               sets:'3', reps:'40 שנ׳', rest:'45' }
      ] }
    ]
  };

  /* =====================================================================
     לימוד מהתוכניות הקיימות של המאמן
     ===================================================================== */
  /* ---------- תוכנית הבית ----------
     המנוע לומד מכל התוכניות במשקל שווה, ולכן תוכנית אחת מוצלחת
     נבלעת בין עשר בינוניות. כאן אפשר לסמן תוכנית אחת כהתייחסות,
     והיא נספרת כאילו נכתבה WEIGHT פעמים: התרגילים שלה עולים לראש
     הדירוג, והסטים, החזרות והמנוחה שלה מושכים את החציון אליהם.

     זו הטיה מכוונת ולא באג. היא אינה מוחקת את שאר התוכניות — מתאמן
     עם מגבלה עדיין יקבל תרגיל חלופי, כי הסינון קודם לדירוג. */
  var HOUSE_WEIGHT = 6;

  /* המתאמן שעבורו בונים כרגע. נקרא מ-FOR ולא מפרמטר, כי גם open()
     וגם build() רצים אחרי שהוא נקבע. */
  function isFemale() {
    var t = (typeof tById === 'function' && FOR) ? tById(FOR) : null;
    return !!t && t.gender === 'נקבה';
  }
  /* שתי התייחסויות נפרדות: אחת כללית ואחת לנשים. למתאמנת, ברירת
     המחדל כשלא נבחר דבר היא תבנית הבית לנשים ולא "ללא" — זה כל
     הטעם בתבנית. גבר לא מושפע מכלום מזה. */
  function houseId() {
    var st = (window.S && window.S.settings) || {};
    if (isFemale()) {
      return st.refProgramIdF === undefined ? TEMPLATE_F_ID : (st.refProgramIdF || '');
    }
    return st.refProgramId || '';
  }
  function learn() {
    var out = { uses: {}, sets: [], reps: {}, rest: [], names: {}, programs: 0,
                house: null };
    var ref = houseId();

    /* התבנית המובנית אינה מתאמנת ולכן אינה ברשימה — מקפלים אותה
       פנימה בעצמנו, באותו משקל שתוכנית התייחסות אמיתית מקבלת. */
    var pool = (window.S.trainees || []).slice();
    if (ref === TEMPLATE_F_ID) pool.push({ id: TEMPLATE_F_ID, name: TEMPLATE_F.name,
                                           program: { days: TEMPLATE_F.days } });

    pool.forEach(function (t) {
      var days = (t.program && t.program.days) || [];
      if (!days.length) return;
      /* התבנית המובנית אינה נספרת: המונה מוצג כ"תוכניות שכתבת",
         ולספור בו תוכנית שהמאמן לא כתב זו הטעיה. */
      if (t.id !== TEMPLATE_F_ID) out.programs++;
      var w = (ref && t.id === ref) ? HOUSE_WEIGHT : 1;
      if (w > 1) out.house = t.name || '';
      days.forEach(function (d) {
        (d.exercises || []).forEach(function (e) {
          var n = String(e.name || '').trim();
          if (!n) return;
          out.uses[n] = (out.uses[n] || 0) + w;
          out.names[n.replace(/\s+/g, '')] = n;      // לזיהוי כתיב שונה
          var s = parseFloat(e.sets), r = parseFloat(e.rest);
          for (var i = 0; i < w; i++) {
            if (s > 0 && s < 12) out.sets.push(s);
            if (r > 0 && r < 400) out.rest.push(r);
            if (e.reps) out.reps[e.reps] = (out.reps[e.reps] || 0) + 1;
          }
        });
      });
    });
    return out;
  }
  function median(a) {
    if (!a.length) return null;
    var s = a.slice().sort(function (x, y) { return x - y; });
    return s[Math.floor(s.length / 2)];
  }
  function topKey(o) {
    var best = null, n = 0;
    for (var k in o) if (o[k] > n) { n = o[k]; best = k; }
    return best;
  }

  /* מהשם שבבונה לרשומה בספרייה הגדולה. השמות זהים מאז ספטמבר 2026,
     ולכן אפשר לקחת משם את הציוד ואת קבוצת השריר במקום להחזיק אותם
     כאן פעם שנייה. */
  var BY_NAME = null;
  function byName(n) {
    if (!window.EBEx || !window.EBEx.ALL) return null;
    if (!BY_NAME) { BY_NAME = {}; window.EBEx.ALL.forEach(function (x) { BY_NAME[x.n] = x; }); }
    n = String(n || '').trim();
    return BY_NAME[n] || BY_NAME[window.EBEx.current ? window.EBEx.current(n) : n] || null;
  }

  /* =====================================================================
     בניית התוכנית
     ===================================================================== */
  function build(opt) {
    var g    = GOALS[opt.goal] || GOALS.fit;
    var lvl  = LVL[opt.level] || 1;
    /* פיצול הנשים נכנס רק כשהתבנית המובנית היא ההתייחסות בפועל.
       בחר המאמן תוכנית אמיתית כהתייחסות — הפיצול הרגיל חוזר, כי אז
       הכוונה היא ללכת אחרי אותה תוכנית ולא אחרי התבנית. */
    var ST   = opt.extra ? (EB_EXTRA[opt.extra] && { t: EB_EXTRA[opt.extra].t, fixed: true, d: [EB_EXTRA[opt.extra]] })
                         : opt.split && SPLIT_TYPES[opt.split];
    var useF = !ST && isFemale() && houseId() === TEMPLATE_F_ID;
    var tbl  = useF ? SPLITS_F : SPLITS;
    var days = ST ? ST.d : (tbl[opt.days] || tbl[3] || SPLITS[3]);
    var L    = learn();

    // ברירות המחדל של המאמן מנצחות את שלי
    var mySets = median(L.sets);
    var myRest = median(L.rest);
    var myReps = topKey(L.reps);
    var sets = mySets || g.sets;
    var rest = myRest || g.rest;
    var reps = (L.programs >= 2 && myReps) ? myReps : g.reps;

    var bad  = opt.limits || [];
    var eq   = opt.eq || 'gym';
    var used = {};                       // בלי לחזור על אותו תרגיל בתוכנית

    /* מסננים לפי הציוד שבאמת קיים במקום, מתוך הספרייה הגדולה. רשימת
       ה-eq שכאן היא גיבוי בלבד — לתרגיל שאין לו רשומה בספרייה. */
    var FALLBACK = { gym:'gym', cross:'gym', studio:'home', home:'home', pool:'home', box:'park', out:'park' };
    function here(x) {
      var info = byName(x.n);
      if (info && window.EBEx.fitsPlace) return window.EBEx.fitsPlace(info, eq);
      return x.eq.indexOf(FALLBACK[eq] || 'gym') > -1;
    }

    function pick(pattern, today) {
      var pool = candidates(pattern, today, false);
      /* בשישה ימים המאגר של דפוס יכול להיגמר. אז מותר לחזור על תרגיל
         מיום אחר — אבל לא באותו אימון */
      if (!pool.length && today) pool = candidates(pattern, today, true);
      if (!pool.length) return null;
      return choose(pool);
    }
    function candidates(pattern, today, again) {
      return LIB.filter(function (x) {
        if (!matchPat(x, pattern)) return false;
        if (!again && used[x.n]) return false;
        if (today && today[x.n]) return false;
        if (!here(x)) return false;
        if (x.lvl > lvl + (lvl === 1 ? 0 : 1)) return false;   // לא לזרוק מתחיל למתקדם
        for (var i = 0; i < bad.length; i++)
          if (x.bad.indexOf(bad[i]) > -1) return false;
        return true;
      });
    }
    function choose(pool) {
      // דירוג: תרגילים שהמאמן כבר משתמש בהם עולים לראש
      pool.sort(function (a, b) {
        var ua = L.uses[a.n] || 0, ub = L.uses[b.n] || 0;
        if (ua !== ub) return ub - ua;
        return Math.abs(a.lvl - lvl) - Math.abs(b.lvl - lvl);
      });
      /* אם יש בדפוס הזה תרגילים שהמאמן באמת משתמש בהם — בוחרים מתוכם
         בלבד. אחרת הבחירה האקראית הייתה מדללת את הסגנון שלו וממלאת
         את התוכנית בתרגילים שהוא לא נותן. רק כשאין לו כאלה, נפתחים
         לשלושת המובילים כדי שתהיה גם קצת שונות בין תוכניות. */
      var mine = pool.filter(function (x) { return (L.uses[x.n] || 0) > 0; });
      var head = mine.length ? mine.slice(0, 2) : pool.slice(0, 3);
      var chosen = head[Math.floor(Math.random() * head.length)];
      used[chosen.n] = 1;
      return chosen;
    }

    /* תרגיל אגרוף מתוך הספרייה הגדולה, מתחלף בין הימים */
    function boxPick(names, i) {
      var n = names[i % names.length], x = byName(n);
      return x ? { n: x.n, s: x.s, r: x.r } : null;
    }

    /* ---------- ליבה בכל אימון ----------
       שניים, בסוף האימון. לא בהתחלה: ליבה עייפה לפני סקוואט או
       דדליפט פוגעת ביציבות העמוד ומעלה סיכון, וזה גם הסדר המקובל.

       הליבה אינה עוברת דרך used הרגיל. מאגר הליבה קטן מסך הבחירות
       הנדרשות בפיצול של חמישה ימים, ולכן חזרה על תרגיל בין ימים
       מותרת — אך לא באותו אימון. זה גם נכון אימונית: ליבה חוזרת
       היא בדיוק מה שמשפר אותה. */
    var coreSeen = {};
    function pickCore(dayUsed) {
      var pool = LIB.filter(function (x) {
        if (x.p !== P.CORE) return false;
        if (dayUsed[x.n]) return false;
        if (!here(x)) return false;
        if (x.lvl > lvl + (lvl === 1 ? 0 : 1)) return false;
        for (var i = 0; i < bad.length; i++)
          if (x.bad.indexOf(bad[i]) > -1) return false;
        return true;
      });
      if (!pool.length) return null;
      /* עדיפות למה שטרם הופיע בתוכנית, ואחר כך למה שהמאמן נותן */
      pool.sort(function (a, b) {
        var sa = coreSeen[a.n] || 0, sb = coreSeen[b.n] || 0;
        if (sa !== sb) return sa - sb;
        return (L.uses[b.n] || 0) - (L.uses[a.n] || 0);
      });
      var head = pool.slice(0, 2);
      var chosen = head[Math.floor(Math.random() * head.length)];
      coreSeen[chosen.n] = (coreSeen[chosen.n] || 0) + 1;
      dayUsed[chosen.n] = 1;
      return chosen;
    }

    if (ST && ST.fixed) {
      return {
        days: ST.d.map(function (d) {
          return { name: d.t, place: eq, exercises: d.ex.map(function (x) {
            if (x.beg && lvl === 1) x = { n: x.beg, s: x.begS || x.s, r: x.begR || x.r, rest: x.rest, note: x.note, iso: x.iso };
            if (d.max) return { name: x.n, sets: String(x.s || 5), reps: x.r || (lvl === 1 ? '3' : '1'), weight: '', rest: '180',
              note: x.r ? 'כמה שיותר חזרות נקיות. רק עם אראל'
                : lvl === 1 ? 'עלייה הדרגתית עד המשקל המקסימלי ל-3 חזרות. רק עם אראל'
                : 'עלייה הדרגתית (5, 3, 2, 1) עד חזרה אחת מקסימלית. רק עם אראל' };
            if (typeof x === 'string') {
              return d.mob ? { name: x, sets: '2', reps: '8-10', weight: '', rest: '20', note: '' }
                           : { name: x, sets: '2', reps: '30-45 שנ׳', weight: '', rest: '15', note: 'לכל צד' };
            }
            return { name: x.n, sets: String(x.s || sets), reps: String(x.r || (x.iso ? bumpReps(reps) : reps)),
                     weight: '', rest: String(x.rest || (x.iso ? Math.max(45, rest - 30) : rest)), note: x.note || '' };
          }) };
        }),
        meta: { goal: g.t, level: opt.level, eq: eq, limits: bad, split: ST.t, fixed: true,
                learned: L.programs, sets: sets, reps: reps, rest: rest, usedMine: !!(mySets || myRest) }
      };
    }

    var outDays = days.map(function (d, di) {
      var ex = [], today = {};
      /* הליבה שבדפוס יוצאת מהלולאה: היא מתווספת בסוף בכמות קבועה,
         ובלי זה היו שלושה תרגילי ליבה בימים שכבר כללו אחד. */
      d.pat.filter(function (pat) { return pat !== P.CORE; }).forEach(function (pat) {
        var x = pick(pat, today);
        if (!x) return;
        today[x.n] = 1;
        var isCore = x.p === P.CORE, isArm = x.p === P.ARMS || x.p === P.SHLD || x.p === P.CALF;
        ex.push({
          name  : x.n,
          sets  : String(isCore ? Math.max(2, sets - 1) : sets),
          reps  : isCore ? '30-45 שנ׳' : (isArm ? bumpReps(reps) : reps),
          weight: '',
          rest  : String(isCore ? Math.min(45, rest) : (isArm ? Math.max(45, rest - 30) : rest)),
          note  : ''
        });
      });
      // שני תרגילי ליבה, אחרי עבודת הכוח
      var dayUsed = {};
      for (var ci = 0; ci < 2; ci++) {
        var c2 = pickCore(dayUsed);
        if (!c2) break;
        ex.push({
          name  : c2.n,
          sets  : String(Math.max(2, sets - 1)),
          reps  : '30-45 שנ׳',
          weight: '',
          rest  : String(Math.min(45, rest)),
          note  : ''
        });
      }

      // אירובי בסוף, למטרות שמצדיקות אותו
      if (g.cardio) {
        var c = pick(P.CARDIO);
        if (c) ex.push({ name:c.n, sets:'1', reps:'12-20 דק׳', weight:'', rest:'0', note:'בסוף האימון' });
      }
      /* במכון אגרוף הכוח הוא חצי מהעניין. סיבוב חימום בהתחלה
         ועבודת שק בסוף — אחרת זו תוכנית כושר שנכתבה במקרה במכון. */
      if (eq === 'box') {
        var warm = boxPick(['חבל קפיצה — סיבובים', 'עבודת צל (שדו-בוקסינג)'], di);
        var bag  = boxPick(['שק — ג׳אב-קרוס (1-2)', 'שק — קומבינציה חופשית',
                            'שק — 30 שניות פיצוץ', 'שק — 1-2-3 (ג׳אב, קרוס, הוק)'], di);
        if (warm) ex.unshift({ name: warm.n, sets: warm.s, reps: warm.r, weight: '', rest: '60', note: 'חימום' });
        if (bag)  ex.push({ name: bag.n, sets: bag.s, reps: bag.r, weight: '', rest: '60', note: 'בסוף האימון' });
      }
      return { name: d.t, place: eq, exercises: ex };
    });

    return {
      days: outDays,
      meta: {
        goal: g.t, level: opt.level, eq: eq, limits: bad, split: ST ? ST.t : '',
        learned: L.programs, sets: sets, reps: reps, rest: rest,
        usedMine: !!(mySets || myRest)
      }
    };
  }
  // תרגילי בידוד מקבלים טווח חזרות גבוה יותר
  function bumpReps(r) {
    var m = String(r).match(/(\d+)\s*-\s*(\d+)/);
    if (!m) return r;
    return (Number(m[1]) + 2) + '-' + (Number(m[2]) + 3);
  }

  /* המקומות שהבונה באמת יכול לשרת. בבריכה אין לו אף תרגיל,
     והצעה שלה הייתה מחזירה תוכנית ריקה. הסף הוא 15 תרגילים —
     מתחת לזה הפיצול חוזר על עצמו. */
  function placeOpts() {
    if (!window.EBEx || !window.EBEx.PLACES) return [['gym', 'חדר כושר'], ['home', 'בית']];
    return window.EBEx.PLACES.filter(function (pl) {
      if (!pl.eq) return true;
      var n = 0;
      LIB.forEach(function (x) {
        var info = byName(x.n);
        if (info && window.EBEx.fitsPlace(info, pl.k)) n++;
      });
      return n >= 15;
    }).map(function (pl) { return [pl.k, pl.i + ' ' + pl.n]; });
  }

  /* =====================================================================
     ממשק
     ===================================================================== */
  var DRAFT = null, FOR = null;

  function guessFor(t) {
    var ik   = (t.intake && t.intake.answers) || {};
    var loc  = String(ik.location || '');
    var eq   = /בית|ביתי/.test(loc) ? 'home' : /פארק|חוץ/.test(loc) ? 'out' : /סטודיו/.test(loc) ? 'studio'
             : /אגרוף|בוקס/.test(loc) ? 'box' : /קרוספיט/.test(loc) ? 'cross' : /בריכ|שחי/.test(loc) ? 'pool' : 'gym';
    var src  = [t.health || '', ik.injuries || '', t.notes || ''].join(' ');
    return { goal: guessGoal(t.goal || ik.goal2 || ''), level: t.level || 'מתחיל', eq: eq,
             limits: ['כתף','ברך','גב','שורש כף יד'].filter(function (w) { return src.indexOf(w) > -1; }) };
  }

  /* ---------- 5 הימים של אראל בלחיצה ----------
     בלי חלון ובלי טיוטה: התוכנית הקבועה (EB5) נבנית לפי המטרה והרמה
     שבכרטיס ונכנסת לתוכנית. למתאמן בלי תוכנית — מיד. למי שכבר יש לו —
     שאלה אחת: להחליף או להוסיף אחרי הימים הקיימים. */
  function quick(traineeId) {
    var t = tById(traineeId); if (!t) return;
    var o = guessFor(t);
    FOR = traineeId;
    DRAFT = build({ split: 'EB5', days: 5, goal: o.goal, level: o.level, eq: o.eq, limits: o.limits });
    var has = ((t.program && t.program.days) || []).length;
    if (!has) { apply(0, true); return; }
    openModal('<div class="mh"><h3>5 הימים שלי ל' + esc(t.name) + '</h3>'
      + '<button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">'
      + '<p style="margin:0 0 8px">לתוכנית של ' + esc(t.name) + ' כבר יש ' + has + (has === 1 ? ' יום' : ' ימים') + '.</p>'
      + '<p class="muted" style="font-size:13px;margin:0">החלפה מוחקת את הימים הקיימים, כולל המשקלים שרשמת בהם. '
      + 'הוספה שמה את 5 הימים אחרי הקיימים.</p></div>'
      + '<div class="mf"><button class="btn" style="white-space:nowrap" onclick="EBBuild.apply(0,true)">החלפה</button>'
      + '<button class="btn ghost" style="white-space:nowrap" onclick="EBBuild.apply(1)">הוספה</button>'
      + '<div style="flex:1"></div><button class="btn ghost" onclick="closeModal()">ביטול</button></div>');
  }

  /* יום נוסף בלחיצה (EB_EXTRA): נכנס בסוף התוכנית בלי שאלה, כי הוא לא
     מוחק כלום. המספר ממשיך את הימים הקיימים. */
  function extra(traineeId, key) {
    var t = tById(traineeId); if (!t || !EB_EXTRA[key]) return;
    var o = guessFor(t);
    FOR = traineeId;
    var day = build({ extra: key, goal: o.goal, level: o.level, eq: o.eq, limits: o.limits }).days[0];
    t.program = t.program || { days: [] };
    t.program.days = t.program.days || [];
    day.name = 'יום ' + (t.program.days.length + 1) + ' · ' + day.name;
    t.program.days.push(day);
    save(); SUBTAB = 'program'; render();
    /* הימים קבועים ולא מסננים מגבלות — לכן רק אזהרה, כמו בטיוטה של EB5 */
    toast('נוסף ' + day.name + (o.limits.length ? ' · יש מגבלת ' + o.limits.join(', ') + ', לבדוק את התרגילים' : ''));
  }

  function open(traineeId) {
    var t = tById(traineeId); if (!t) return;
    FOR = traineeId;

    var ik   = (t.intake && t.intake.answers) || {};
    var days = Number(ik.daysPerWeek) || 3;
    if (days < 2) days = 2; if (days > 5) days = 5;

    var loc  = String(ik.location || '');
    var eq   = /בית|ביתי/.test(loc) ? 'home'
             : /פארק|חוץ/.test(loc) ? 'out'
             : /סטודיו/.test(loc)   ? 'studio'
             : /אגרוף|בוקס/.test(loc) ? 'box'
             : /קרוספיט/.test(loc)  ? 'cross'
             : /בריכ|שחי/.test(loc) ? 'pool' : 'gym';

    var goal = guessGoal(t.goal || ik.goal2 || '');
    var lvl  = t.level || 'מתחיל';

    // מגבלות מזוהות מהצהרת הבריאות ומהשאלון
    var src = [t.health || '', ik.injuries || '', t.notes || ''].join(' ');
    var lim = ['כתף','ברך','גב','שורש כף יד'].filter(function (w) { return src.indexOf(w) > -1; });

    var L = learn();

    openModal(
      '<div class="mh"><h3>בניית תוכנית ל' + esc(t.name) + '</h3>'
      + '<button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">'
      + (L.programs
          ? '<p class="muted" style="font-size:13px;margin:0 0 12px">הבוט למד מ-<b style="color:var(--or)">'
            + L.programs + '</b> תוכניות שכתבת, ויעדיף את התרגילים והמספרים שאתה נותן בפועל.</p>'
          : '<p class="muted" style="font-size:13px;margin:0 0 12px">זו התוכנית הראשונה, אז הבוט משתמש בברירות מחדל. '
            + 'ככל שתכתוב עוד — הוא ילמד את הסגנון שלך.</p>')
      + '<label class="f">סוג תוכנית</label>'
      + '<select class="f" id="bd_split" style="width:100%;margin-bottom:4px" onchange="EBBuild.splitChange()">'
      + Object.keys(SPLIT_TYPES).map(function (k) {
          return '<option value="' + k + '"' + (k === DEFAULT_SPLIT ? ' selected' : '') + '>' + esc(SPLIT_TYPES[k].t) + '</option>';
        }).join('')
      + '<option value="">לפי מספר הימים בשבוע</option>'
      + '</select>'
      + '<div class="muted" id="bd_split_info" style="font-size:12px;margin-bottom:10px">הבוט בוחר את החלוקה לפי מספר הימים.</div>'
      + '<div class="grid g2">'
      + sel('ימים בשבוע','bd_days',[['2','2'],['3','3'],['4','4'],['5','5']], String(days))
      + sel('מטרה','bd_goal',[['mass','מסת שריר'],['cut','חיטוב וירידה'],['power','כוח'],['fit','כושר כללי']], goal)
      + sel('רמה','bd_lvl',['מתחיל','בינוני','מתקדם'], lvl)
      + sel('מקום האימון','bd_eq', placeOpts(), eq)
      + '</div>'
      + houseSelect(traineeId)
      + '<div class="sep"></div><label class="f">מגבלות — תרגילים שמעמיסים עליהן יוסרו</label>'
      + '<div class="row" style="margin-top:6px">'
      + ['כתף','ברך','גב','שורש כף יד'].map(function (w) {
          return '<label style="font-size:13.5px;display:flex;align-items:center;gap:6px">'
            + '<input type="checkbox" id="bd_l_' + w.replace(/\s/g,'_') + '" '
            + (lim.indexOf(w) > -1 ? 'checked' : '') + '>' + w + '</label>';
        }).join('')
      + '</div>'
      + (lim.length ? '<div class="muted" style="font-size:12px;margin-top:8px">סומן אוטומטית לפי הצהרת הבריאות והשאלון.</div>' : '')
      + '</div><div class="mf"><button class="btn" onclick="EBBuild.gen()">בניית טיוטה</button>'
      + '<button class="btn ghost" onclick="closeModal()">ביטול</button></div>', true);
    splitChange();
  }


  /* בוחר תוכנית ההתייחסות. נשמר בהגדרות ולא בתוכנית, כי הוא חל על
     כל בנייה עתידית ולא על מתאמן מסוים. */
  function houseSelect(skipId) {
    var fem = isFemale();
    var opts = (window.S.trainees || []).filter(function (t) {
      return t.id !== skipId && !t.deleted
          && ((t.program || {}).days || []).some(function (d) {
               return ((d.exercises || []).length);
             });
    });
    /* למתאמנת התפריט מוצג גם בלי אף תוכנית קיימת — התבנית המובנית
       לבדה כבר נותנת ממה לבחור. */
    if (!opts.length && !fem) return '';
    var cur = houseId();
    return '<div style="margin:12px 0 4px">'
      + '<label class="f" style="display:block;margin-bottom:4px">תוכנית התייחסות</label>'
      + '<select class="f" id="bd_house" style="width:100%" '
      + 'onchange="EBBuild.setHouse(this.value)">'
      + (fem ? '<option value="' + TEMPLATE_F_ID + '"'
             + (cur === TEMPLATE_F_ID ? ' selected' : '') + '>'
             + esc(TEMPLATE_F.name) + ' (ברירת מחדל)</option>' : '')
      + '<option value=""' + (cur === '' ? ' selected' : '') + '>'
      + 'ללא — ללמוד מכל התוכניות באותו משקל</option>'
      + opts.map(function (t) {
          return '<option value="' + esc(t.id) + '"' + (t.id === cur ? ' selected' : '') + '>'
               + esc(t.name || 'ללא שם') + '</option>';
        }).join('')
      + '</select>'
      + '<div class="muted" style="font-size:11.5px;margin-top:5px;line-height:1.6">'
      + 'התוכנית שנבחרה תשפיע פי ' + HOUSE_WEIGHT + ' משאר התוכניות — התרגילים שלה '
      + 'יעלו לראש, והסטים והחזרות שלה יקבעו את ברירת המחדל. '
      + (fem ? 'הבחירה כאן נשמרת למתאמנות בלבד ואינה משנה את הבנייה לגברים.'
             : 'הבחירה נשמרת לכל הבניות הבאות.')
      + '</div></div>';
  }
  function setHouse(id) {
    window.S.settings = window.S.settings || {};
    /* שתי הגדרות נפרדות, אחרת בחירה למתאמנת הייתה דורסת את
       ההתייחסות של כל השאר. */
    if (isFemale()) window.S.settings.refProgramIdF = id || '';
    else            window.S.settings.refProgramId  = id || '';
    if (typeof save === 'function') save();
    if (FOR) { closeModal(); open(FOR); }
  }
  function readOpts() {
    var lim = ['כתף','ברך','גב','שורש כף יד'].filter(function (w) {
      var el = document.getElementById('bd_l_' + w.replace(/\s/g,'_'));
      return el && el.checked;
    });
    return {
      split: gv('bd_split') || '',
      days: Number(gv('bd_days')) || 3,
      goal: gv('bd_goal'),
      level: gv('bd_lvl'),
      eq: gv('bd_eq'),
      limits: lim
    };
  }

  var DEFAULT_SPLIT = 'EB5';
  /* בפיצול שנבחר מספר הימים קבוע, ולכן שדה הימים ננעל ומראה אותו */
  function splitChange() {
    if (typeof document === 'undefined' || !document.getElementById('bd_split')) return;
    var k = gv('bd_split'), ST = SPLIT_TYPES[k];
    var dEl = document.getElementById('bd_days'), info = document.getElementById('bd_split_info');
    if (dEl) {
      if (ST && ST.d.length <= 5) dEl.value = String(ST.d.length);
      dEl.disabled = !!ST;
    }
    if (info) info.textContent = ST
      ? ST.d.length + ' ימים: ' + ST.d.map(function (d) { return d.t; }).join(' · ')
      : 'הבוט בוחר את החלוקה לפי מספר הימים.';
  }

  function gen() {
    var opt = readOpts();
    DRAFT = build(opt);
    preview(opt);
  }

  function preview(opt) {
    var t = tById(FOR);
    var m = DRAFT.meta;
    var total = DRAFT.days.reduce(function (a, d) { return a + d.exercises.length; }, 0);

    var h = '<div class="mh"><h3>טיוטה ל' + esc(t.name) + '</h3>'
      + '<button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">';

    h += '<div class="row" style="margin-bottom:12px;gap:8px;flex-wrap:wrap">'
      + (m.split ? pill(m.split) : '') + pill(m.goal) + pill(DRAFT.days.length + ' ימים') + pill(total + ' תרגילים')
      + pill(m.sets + ' סטים · ' + m.reps) + pill('מנוחה ' + m.rest + ' שנ׳')
      + (m.limits.length ? pill(m.fixed ? 'מגבלות: ' + m.limits.join(', ') + ' — לבדוק ידנית' : 'בלי: ' + m.limits.join(', '), 1) : '')
      + '</div>';

    if (m.usedMine)
      h += '<div class="muted" style="font-size:12.5px;margin-bottom:12px">'
         + 'הסטים והמנוחה נלקחו מהתוכניות שלך, לא מברירת מחדל.</div>';

    DRAFT.days.forEach(function (d, i) {
      h += '<div class="card" style="margin-bottom:10px;padding:12px">'
        + '<div style="font-family:Heebo;font-weight:700;margin-bottom:8px">' + esc(d.name) + '</div>';
      d.exercises.forEach(function (e, j) {
        h += '<div class="line-item" style="padding:5px 0">'
          + '<span style="flex:1;font-size:14px">' + esc(e.name) + '</span>'
          + '<span class="muted" style="font-size:12.5px">' + esc(e.sets) + '×' + esc(e.reps) + '</span>'
          + (e.weight ? '<span class="muted" style="font-size:12px">' + esc(e.weight) + '</span>' : '')
          + '<span class="muted" style="font-size:12px;width:56px;text-align:left">' + esc(e.rest) + ' שנ׳</span>'
          + '<button class="iconbtn" style="width:24px;height:24px;font-size:12px" '
          + 'onclick="EBBuild.drop(' + i + ',' + j + ')">✕</button>'
          + '</div>';
      });
      /* הוספה לטיוטה ולא לתוכנית: הבחירה בין החלפה להוספה עדיין
         לפני המאמן, וזו הנקודה שבה הוא מכוונן את מה שהבוט הציע. */
      h += '<button class="btn sm ghost" style="margin-top:8px" '
        + 'onclick="EBBuild.fromLib(' + i + ')">📚 הוספה מהספרייה</button>'
        + '</div>';
    });

    var has = ((t.program && t.program.days) || []).length;
    h += '</div><div class="mf">'
      + '<button class="btn" onclick="EBBuild.apply(0)">' + (has ? 'החלפת התוכנית' : 'החלת התוכנית') + '</button>'
      + (has ? '<button class="btn ghost" onclick="EBBuild.apply(1)">הוספה לקיימת</button>' : '')
      + '<button class="btn ghost" onclick="EBBuild.gen()">גרסה אחרת</button>'
      + '<div style="flex:1"></div><button class="btn ghost" onclick="closeModal()">ביטול</button></div>';
    openModal(h, true);
  }
  function pill(txt, warn) {
    return '<span style="font-size:12px;padding:4px 10px;border-radius:20px;'
      + 'background:' + (warn ? 'rgba(255,93,93,.12)' : 'var(--or-soft)') + ';'
      + 'color:' + (warn ? 'var(--bad)' : 'var(--or)') + '">' + esc(txt) + '</span>';
  }

  function apply(append, sure) {
    var t = tById(FOR); if (!t || !DRAFT) return;
    if (!append && !sure && ((t.program && t.program.days) || []).length &&
        !confirm('להחליף את התוכנית הקיימת? השינוי לא הפיך.')) return;

    t.program = t.program || { days: [] };
    t.program.days = append ? t.program.days.concat(DRAFT.days) : DRAFT.days.slice();

    save(); closeModal();
    SUBTAB = 'program'; render();
    toast('התוכנית נבנתה — אפשר לערוך כל שדה');
  }

  /* פתיחת הספרייה על יום בטיוטה. אחרי כל הוספה מציירים מחדש את
     התצוגה המקדימה שמאחור, כך שהיא נשארת נכונה גם בלי לסגור. */
  function fromLib(dayIndex) {
    if (!DRAFT || !DRAFT.days[dayIndex]) return;
    EBExUI.open(FOR, dayIndex, {
      day:   function () { return DRAFT.days[dayIndex]; },
      after: function () { },
      back:  function () { preview(); }
    });
  }
  function drop(dayIndex, exIndex) {
    if (!DRAFT || !DRAFT.days[dayIndex]) return;
    DRAFT.days[dayIndex].exercises.splice(exIndex, 1);
    preview();
  }

  window.EBBuild = { open: open, quick: quick, extra: extra, EB_EXTRA: EB_EXTRA, gen: gen, apply: apply, build: build, splitChange: splitChange, SPLIT_TYPES: SPLIT_TYPES,
                     learn: learn, fromLib: fromLib, drop: drop,
                     setHouse: setHouse, houseId: houseId };
})();
