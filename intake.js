/* =====================================================================
   E.B FIT — קליטת מתאמן משאלון
   ---------------------------------------------------------------------
   מפענח מקומי, רץ כולו בדפדפן. בלי שרת, בלי מפתח API, בלי עלות.

   הפענוח שמרני בכוונה: מה שלא זוהה בוודאות נשאר ריק ומוצג לאישור
   לפני היצירה. עדיף שדה ריק שהמאמן ימלא, מאשר ניחוש שגוי שנשמר בשקט.
   ===================================================================== */
(function () {
  'use strict';

  // חותמת גרסה — index.html משווה אליה כדי לזהות קובץ ישן במטמון
  (window.EB_MOD = window.EB_MOD || {})['intake'] = 'v323';

  /* ---------- מילון: תווית בשאלון -> שדה במערכת ---------- */
  /* הסדר משנה — הביטוי הראשון שמתאים מנצח, ולכן ביטויים ארוכים
     וספציפיים חייבים להופיע לפני הקצרים ('משקל עדכני' לפני 'משקל'). */
  var MAP = [
    ['name',        ['שם מלא', 'שם המתאמן', 'שם']],
    ['birthOrAge',  ['תאריך לידה', 'גיל']],
    ['phone',       ['מספר טלפון', 'טלפון', 'נייד']],
    ['email',       ['דואל', 'דוא"ל', 'אימייל', 'מייל']],
    ['occupation',  ['עיסוק', 'שגרת יום']],
    ['weight',      ['משקל עדכני', 'משקל נוכחי', 'משקל']],
    ['height',      ['גובה']],
    ['gender',      ['מין', 'מגדר']],
    ['waist',       ['בטן']],
    ['chest',       ['חזה']],
    ['arm',         ['זרוע']],
    ['thigh',       ['ירך']],
    ['goal',        ['המטרה המרכזית', 'מטרה מרכזית', 'מטרה עיקרית']],
    ['goal2',       ['המטרה המשנית', 'מטרה משנית']],
    /* "מטרה" לבד — אחרי המשנית, כדי ש"מטרה משנית" תיתפס קודם שם */
    ['goal',        ['המטרה', 'מטרה']],
    ['success3m',   ['הצלחה בתוכנית', 'יחשב מבחינתך להצלחה', 'הצלחה']],
    ['injuries',    ['פציעות עבר', 'פציעות אקטיביות', 'פציעות']],
    ['medical',     ['בעיות רפואיות', 'מחלות רקע', 'בעיות רפואיות/מחלות רקע', 'רקע רפואי', 'מצב רפואי']],
    ['pain',        ['כאבים המופיעים', 'כאבים']],
    ['medCert',     ['אישור רפואי']],
    ['experience',  ['הוותק שלך', 'ותק', 'ניסיון']],
    ['recentTrain', ['תרגילים/אימונים ביצעת', 'אימונים ביצעת', 'תרגילים']],
    ['daysPerWeek', ['ימים בשבוע']],
    ['location',    ['מיקום האימונים', 'מיקום']],
    ['sleepHours',  ['שעות שינה']],
    ['sleepQuality',['איכות השינה', 'איכות שינה']],
    ['stress',      ['מתח/סטרס', 'סטרס', 'מתח']],
    ['water',       ['צריכת מים', 'מים']],
    ['diet',        ['מגבלות תזונתיות', 'העדפות תזונתיות', 'מגבלות']],
    ['supplements', ['תוספי תזונה', 'תוספים']]
  ];

  /* תוויות לתצוגה */
  var HE = {
    name:'שם מלא', birthOrAge:'תאריך לידה / גיל', phone:'טלפון', email:'דוא״ל',
    occupation:'עיסוק ושגרת יום', weight:'משקל (ק״ג)', height:'גובה (ס״מ)', gender:'מין',
    waist:'היקף בטן', chest:'היקף חזה', arm:'היקף זרוע', thigh:'היקף ירך',
    goal:'מטרה מרכזית', goal2:'מטרה משנית', success3m:'הגדרת הצלחה ל-3 חודשים',
    injuries:'פציעות', medical:'רקע רפואי', pain:'כאבים במאמץ', medCert:'אישור רפואי',
    experience:'ותק באימונים', recentTrain:'אימונים אחרונים', daysPerWeek:'ימים בשבוע',
    location:'מיקום אימון', sleepHours:'שעות שינה', sleepQuality:'איכות שינה',
    stress:'רמת סטרס (1-10)', water:'שתיית מים (ליטר)', diet:'תזונה ומגבלות',
    supplements:'תוספי תזונה'
  };

  /* שדות שנכנסים לכרטיס המתאמן עצמו; השאר נשמר ברשומת השאלון */
  var CORE = ['name','phone','height','birthOrAge','goal','gender'];
  /* שדות שנשמר מהם מספר אחד */
  var NUM = { weight:1, height:1, waist:1, chest:1, arm:1, thigh:1, sleepHours:1, stress:1, daysPerWeek:1 };

  /* ---------- כלי עזר ---------- */
  function clean(v) {
    var s = String(v == null ? '' : v)
      .replace(/[_]{2,}/g, ' ')      // ______ מהתבנית הריקה
      // "(ירידה במשקל / מסת שריר / ...)" — האפשרויות, לא התשובה. סוגריים בלי / נשארים: "פציעה בברך (ישנה)"
      .replace(/\([^)]*\/[^)]*\)/g, ' ');
    /* סוגר בלי פותח: שארית של רשימת אפשרויות שנשברה בין שורות, למשל
       "/ כושר כללי / שיקום פציעה)- מסת שריר". התשובה היא מה שאחרי
       הסוגר. כך נכנסו שש מטרות שבורות ב-9.2026, ואחת מהן הייתה ")". */
    var close = s.lastIndexOf(')');
    if (close > -1 && s.indexOf('(') < 0 && s.slice(0, close).indexOf('/') > -1) s = s.slice(close + 1);
    if (!/[0-9A-Za-zא-ת]/.test(s)) return '';   // רק סימנים, כמו ")" — אין כאן תשובה
    return s
      .replace(/^[\s:*•\-–—\/.,]+/, '')
      .replace(/[\s\/.,]+$/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  /* תשובה בטקסט חופשי (אלרגיות, רקע רפואי, כל שאלה שאין לה שדה): לא נזרקת ממנה מילה. הכלל
     של clean — סוגריים עם "/" הם האפשרויות של השאלה — מחק עד v321 גם תשובות: "יש (בוטנים/
     שומשום)" נשמרה כ"יש", ו"אין (חוץ מבוטנים)" אחרי סימן שאלה נשמרה כ"אין". כאן יורדים רק
     סוגריים שלפני התשובה, כשיש בהם אפשרויות או הוראה ("אם כן, פרט"). */
  var HINT = /\/|אם (כן|יש)(?! לי)|פרט|לדוגמ|למשל|כגון|חובה|אופציונל/;
  var GENERIC = /אלרגיות|צמחונות|כשרות|רגישויות|תרופות|ניתוחים|מחלות|אם (כן|יש)(?! לי)|פרט|לדוגמ|למשל|כגון|חובה|אופציונל|(^|[^א-ת])(כן|לא)([^א-ת]|$)/;
  function cleanFree(v) {
    var s = String(v == null ? '' : v).replace(/[_]{2,}/g, ' ').trim();
    var m = s.match(/^[\s:*•\-–—.,]*\(([^)]*)\)([\s\S]*)$/);
    if (m && HINT.test(m[1]) && (/[0-9A-Za-zא-ת]/.test(m[2]) || GENERIC.test(m[1]))) s = m[2];
    if (s.indexOf('(') < 0 && s.indexOf(')') > -1) {
      s = s.replace(/(^|[\s,])([א-ת]|\d{1,2})\)\s*/g, '$1$2. ');       // "א) בוטנים ב) קיווי" הם סעיפים
      var close = s.lastIndexOf(')');
      if (close > -1 && s.slice(0, close).indexOf('/') > -1) {          // סוף של רשימת אפשרויות שנשברה בין שורות
        var tail = s.slice(close + 1);
        if (/[0-9A-Za-zא-ת]/.test(tail)) s = tail; else if (/^\s*\//.test(s)) s = '';
      }
      s = s.replace(/\)/g, ' ');
    }
    if (!/[0-9A-Za-zא-ת]/.test(s)) return '';
    return s.replace(/^[\s:*•\-–—\/.,]+/, '').replace(/[\s\/.,]+$/, '').replace(/\s+/g, ' ').trim();
  }
  /* שורה לשאלה ולתשובה. סימן שאלה שלפני הנקודתיים הוא סוף השאלה: "יש לך בעיות רפואיות? סוכרת:
     מגיל 12". "רקע רפואי - הריון: שבוע 20" היא תשובה שיש בה נקודתיים. מחזיר null לשורה בלי מפריד. */
  /* המשך של השאלה אחרי סימן שאלה: "אם כן, אילו?", "ממה?". תשובה יכולה להתחיל באותן מילים ולהיגמר
     בסימן שאלה ("אם אני אוכלת אגוזים הגרון מתנפח, זה חשוב?", "מה זאת אומרת?"), ולכן רק ניסוח קצר
     וידוע; ושאלה שלא מתחילה ב"אם כן" נחשבת המשך רק כשנשארה אחריה תשובה. */
  var QW = '(אילו|אלו|איזה|איזו|מהן|מהם|מהי|מה|ממה|למה|כמה|ממתי|מתי|היכן|איפה)(?![א-ת])';
  var ASK = new RegExp('^\\s*((?:ו?אם |במידה ו)(כן|יש)(?! לי)[\\s,\\-]*|(ו?נא\\s+|אנא\\s+)?ל?פרטי?(?![א-ת])\\s*)(' + QW + ')?(\\s+[א-ת]+){0,3}\\s*\\?'), ASK1 = new RegExp('^\\s*' + QW + '\\s*\\?'), ASK2 = new RegExp('^\\s*' + QW + '(\\s+[א-ת]+){1,2}\\s*\\?(?=.*[0-9A-Za-zא-ת])');
  /* מה שכתוב בין סימן השאלה לנקודתיים הוא לפעמים חלק מהטופס ("יש אישור רפואי? כן/לא, פרט: כן", "סובל
     ממחלות? פרט (סוכרת, צליאק): אין") ולפעמים התשובה עצמה ("אלרגיות? חלב: נפיחות"). נבדק מילה מילה: הסבר הוא
     רק מה שכולו מילות הוראה, או שמתחיל בהוראה. כל השאר נשאר בתשובה, שלא תלך לאיבוד. מחזיר את מה
     שנשאר מההסבר אחרי ההוראה ("סוכרת, צליאק"), או null כשזה לא הסבר. */
  function bag(x) { var o = {}; x.split(' ').forEach(function (w) { o[w] = 1; }); return o; }
  var TELL = bag('פרט פרטי פרטו לפרט פירוט ציין ציינ צייני ציינו לציין סמן סמנ סמני סמנו לסמן תאר תארי תארו לתאר תיאור רשום רשמי רישמי לרשום כתוב כתבי לכתוב הסבר הסבירי להסביר בחר בחרי לבחור הוסף הוסיפי להוסיף מלא מלאי למלא תשובה התשובה תשובתך ענה עני לענות השב השיבי הרחב הרחיבי להרחיב חובה אופציונלי');
  var ASKW = bag('אילו אלו איזה איזו מאיזה מאיזו מה ממה מהן מהם מהי מתי ממתי כמה'), SOFT = bag('כן לא אין או אם ואם במידה וכן ויש יש צורך נא אנא בבקשה כאן פה למטה בקצרה חשוב ידוע יודע יודעת');
  /* מילים שהן הסבר רק כשאין לידן שום דבר אחר: "שם ומינון:" כן, "מינון נמוך של ריטלין:" לא */
  var DESC = bag('שם התרופה התרופות ומינון מינון המינון סוג וסוג חומרה וחומרה תדירות ותדירות כולל איפה היכן לפירוט אשמח מאוד מאד התשובה שלי עד במשפט אחד הקף בעיגול מחק את המיותר V X גם קלות ילדות לפעמים');
  var SCALE = /^[\s(]*(בסולם|בטווח|בין|מ)?[\s\-–]*(של|בין|מ)?[\s\-–]*\d+\s*(עד|ל|-|–)\s*-?\s*\d+[\s)]*$|^[\s(]*\d+\s*[\-–=]\s*[א-ת\s]+[,;]?\s*ו?-?\s*\d+\s*[\-–=]\s*[א-ת\s]+[\s)]*$|^\s*ב-?\s*(ק["״']*ג|ס["״']*מ|ליטר(ים)?|שעות|ימים)\s*$/;
  var YESNO = /^[\s\-–]*(אין|לא|ללא|כן|יש|שום|אף)(?![א-ת])/;
  var YES = /^[\s\-–]*(כן|יש)(?![א-ת])/;
  /* "כן" בלי פירוט, גם עם מידה ("כן, מאוד"): רק אז מה שכתוב בשאלה אומר למה */
  var YESX = /^(כן|יש|יש לי)([\s,.!]+(מאוד|מאד|קצת|מעט|קלה?|קלות|חמורה?|חזקה?|בטח|ברור|לצערי|לפעמים|תמיד|בעבר))*[\s.!]*$/;
  /* הנקודתיים הראשונות שאינן שעון: "קומדין ב-20:00" היא לא שאלה ותשובה */
  function colon(x) {
    return x.replace(/(\d):(?=[0-5]\d(?!\d))/g, function (m, d, at) { return /(^|\D)[01]\s*([\-–]|עד)\s*(10|5)$/.test(x.slice(0, at + 1)) ? m : d + '.'; }).indexOf(':');   // "סטרס 1-10:10" דווקא כן
  }
  function hintOf(seg, after) {
    if (!seg.trim() || SCALE.test(seg)) return '';
    var x = seg.replace(/([א-ת])\/(י|ה|ת|ני|נה)(?![א-ת])/g, '$1'), list = (x.match(/\(([^)]*)\)/) || ['', ''])[1];
    var ws = x.replace(/\([^)]*\)/g, ' ').split(/[^0-9A-Za-zא-ת"'״׳]+/).filter(Boolean), open = !after.trim() || YESNO.test(after);
    if (list.split(/[^א-ת]+/).every(function (w) { return !w || TELL[w] || SOFT[w] || ASKW[w]; })) list = '';
    var rest = ws.filter(function (w) { return !TELL[w] && !SOFT[w] && !ASKW[w]; }), tell = ws.some(function (w) { return TELL[w]; });
    var cond = /^ו?(אם|במידה)$/.test(ws[0] || ''), sure = cond && /^ו?כן$/.test(ws[1] || ''), text = list || rest.join(' ');
    if (!ws.length) return list;
    if (/^\s*בעבר\s*(או|\/)\s*בהווה\s*$/.test(x) || (!list && rest.length && rest.every(function (w) { return DESC[w]; }))) return '';
    if (!rest.length) return cond || tell || ws.some(function (w) { return ASKW[w]; }) || (ws.some(function (w) { return /^(כן|יש)$/.test(w); }) && ws.some(function (w) { return /^(לא|אין)$/.test(w); })) ? text : null;   // "לא: בריא" היא תשובה
    if (/^(למשל|לדוגמ[הא]|כגון|כמו)$/.test(ws[0])) return open && (!YES.test(after) || YESX.test(clean(after))) ? rest.slice(1).join(' ') : null;          // "למשל סוכרת: לא" — של הטופס. "למשל חלב: גזים" — תשובה
    for (var k = 0; k < ws.length - 1 && SOFT[ws[k]]; k++);
    if (!(TELL[ws[k]] || sure || (cond && tell) || (ASKW[ws[k]] && ws.length <= 3))) return null;
    return !open && (/^(לי|אני|ש[א-ת]+)$/.test(rest[0]) || TOPIC.test(rest.join(' '))) ? null : text;       // ספק: הכול נשאר בתשובה
  }
  var DETAIL = /^\s*(אם כן,?\s*)?(נא\s+|אנא\s+)?(פרט|פרטי|פרט\/י|לפרט|פירוט|תשובה|ציין|ציינ[י]|ציי?ן\/י|לציין)\s*[:\-–]\s*/;
  function splitLine(L) {
    var ci = colon(L), si = L.indexOf(';'), qi = L.indexOf('?'), label, raw, m, all, kept = false, more = '', spare = '', told = false;
    /* נקודה-פסיק מתנהגת כנקודתיים. מאמן שכותב "משקל עדכני ; 65"
       מתכוון בדיוק לאותו דבר, וזה מקלדת ולא כוונה. */
    if (ci < 0 && si > -1) ci = si;
    if (qi > -1 && (ci < 0 || qi < ci)) {
      raw = L.slice(qi + 1);
      while ((m = raw.match(ASK) || raw.match(ASK1) || raw.match(ASK2))) { qi += m[0].length; raw = raw.slice(m[0].length); }   // "יש אלרגיות? אם כן, אילו?"
      label = L.slice(0, qi + 1);
      raw = raw.replace(DETAIL, ''); all = raw;
      var nk = matchKey(label), numeric = NUM[nk] || nk === 'birthOrAge', c, seg, aft, h;
      for (var g = 0; g < 4 && (c = colon(raw)) > -1; g++) {
        seg = raw.slice(0, c); aft = raw.slice(c + 1); h = hintOf(seg, aft);
        /* אין כלום אחרי הנקודתיים: התשובה בשורה הבאה, ומה שלפניהן הוא כמעט תמיד של הטופס ("שם ומינון:").
           נשמר בצד, למקרה שאין שורה כזאת ("אלרגיות? בוטנים:") */
        if (h === null && !aft.trim()) { spare = seg.trim(); raw = ''; break; }
        if (numeric) {
          /* בשדה של מספר התשובה היא אחרי הנקודתיים: "לפחות 7 מומלץ: 5", "1 - נמוך, 10 - גבוה: 8". לא
             כשהמספר כבר נכתב קודם ("משקל? 70, יעד: 60") */
          if (h === null && (!/\d/.test(aft) || (/^\s*(בערך|כ-?|בסביבות)?\s*\d+([.,]\d+)?\s*(ק["״']*ג|קילו|ס["״']*מ|שעות|ימים)?\s*([,;.](?!\d)|$)/.test(seg) && sane(nk, seg)))) break;
          if (h === null) kept = true;
        } else {
          if (h === null) break;
          if (/[א-ת]{3}/.test(h)) more = ' (' + h.trim() + ')';                                          // כדי ש"כן" יגיד למה
        }
        raw = aft;
      }
      if (/^\s*\(?\s*(כן\s*[\/\\]\s*לא|לא\s*[\/\\]\s*כן)\s*\)?[\s.,]*$/.test(raw)) raw = '';                   // רק האפשרויות: לא ענו
      if (!/\d/.test(raw) && hintOf(raw, '') === '' && raw.replace(/\/(י|ה|ת|ני|נה)(?![א-ת])/g, '').split(/[^א-ת]+/).some(function (w) { return TELL[w]; })) { spare = raw.trim(); raw = ''; told = true; }   // "אלרגיות? פרט/י" והתשובה בשורה הבאה
      return { label: label + more, raw: raw, all: kept ? all : raw, q: true, spare: spare, told: told };
    } else if (ci > -1) {
      label = L.slice(0, ci); raw = L.slice(ci + 1);
      m = label.match(/^([^0-9\-–—]{2,30})\s[\-–—]\s*(.+)$/);
      if (m && (JOIN[matchKey(m[1])] || LISTY.test(m[1])) && !matchKey(m[2])) { label = m[1]; raw = (m[2] + ': ' + raw).replace(DETAIL, ''); }
    } else {
      /* מקף כמפריד — אבל רק כשמה שלפניו הוא תווית מוכרת.
         "בטן - 73" הוא היקף; "058-627-5182" הוא טלפון, ואסור
         לפרק אותו. ההבחנה היא בצד שמאל, לא בתו עצמו. */
      m = L.match(/^([^0-9\-–—]{2,20})[\-–—]\s*(.+)$/);
      if (!m || !matchKey(m[1])) {
        m = L.match(/^([^()]{2,40})\([^)]*(?:\/|\d\s*[\-–]\s*\d)[^)]*\)\s*[\-–—]?\s*(.+)$/);                        // "מטרה עיקרית (ירידה / עלייה) מסת שריר"
        if (m && !exactKey(m[1])) m = null;
        if (m) m[1] = L.slice(0, L.indexOf(')') + 1);                                              // כדי ש"(סוכרת/לחץ דם) - כן" יגיד למה
      }
      if (!m) {
        /* "גובה 165", "גיל 31": רק כשהמילים הן שם השדה עצמו והמספר סביר. "ניתוח בטן 2015",
           "משקל לפני ההריון 58" ו"אמא לילדה גיל 4" הם משפטים, ונשארים שלמים. */
        m = L.match(/^([^0-9\-–—]{2,24}?)\s+(\d+(?:[.,]\d+)?)\s*(ק["״']*ג|קג|קילו|ס["״']*מ|סמ|מטר|שעות)?\.?$/);
        var ek = m && exactKey(m[1]);
        if (!ek || !(NUM[ek] || ek === 'birthOrAge') || !sane(ek, m[2])) return null;
      }
      label = m[1]; raw = m[2];
    }
    return { label: label, raw: raw, all: raw, q: false };
  }
  /* התווית היא שם השדה ותו לא ("היקף בטן", "גובה", "משקל עדכני") */
  function exactKey(label) {
    var t = labelKey(label).replace(/^(ה?היקף|היקפים|רמת|אני)\s+/, '').replace(/\s+(שלי|נוכחי|נוכחית|עדכני|היום|כרגע|כיום|עכשיו|בערך)$/, '');
    for (var i = 0; i < MAP.length; i++) for (var j = 0; j < MAP[i][1].length; j++) if (t === MAP[i][1][j] || t === 'ה' + MAP[i][1][j]) return MAP[i][0];
    return null;
  }
  /* מספר שיכול להיות התשובה. "בטן: 2015", "שעות שינה: 23:00 עד 7:00" נשמרים כטקסט, לא כמספר שגוי. */
  var RANGE = { weight: [30, 250], height: [120, 230], waist: [45, 200], chest: [50, 200], arm: [15, 70], thigh: [30, 120], sleepHours: [1, 16], stress: [0, 10], daysPerWeek: [1, 7], birthOrAge: [10, 99] };
  function numOf(k, v) {
    var s = String(v), m;
    if (k === 'height' && (m = s.match(/^[^\d]*(?:1\s*)?מטר\s*ו?\s*-?\s*(\d{2})(?!\d)/))) return 100 + Number(m[1]);      // "מטר 70", "1 מטר ו-70"
    m = s.match(k === 'daysPerWeek' || k === 'stress' ? /\d+(\.\d+)?/ : /\d+([.,]\d+)?/);                                 // "1,70", "72,5": פסיק עשרוני
    if (!m) return null;
    var n = Number(m[0].replace(',', '.'));
    return k === 'height' && n < 3 ? Math.round(n * 100) : n;
  }
  function sane(k, v) { var n = numOf(k, v), r = RANGE[k]; return n !== null && (!r || (n >= r[0] && n <= r[1])); }
  /* נשארו מילים מלבד המספר והיחידה? "72 (בהריון, חודש חמישי)", "5, מניקה בלילות" */
  var UNIT = /^(ק|ג|קג|קילו|קילוגרם|ס|מ|סמ|מטר|שעות|שעה|ימים|יום|פעמים|פעם|בשבוע|בלילה|ביום|בערך|לערך|בממוצע|כ|עד|בין|ל|או|מתוך|עכשיו|כרגע|היום|ישן|ישנה|שינה|רמת|סטרס|של|בן|בת|גיל|שנה|שנים|ו|חצי|חודשים|kg|cm|years|old)$/i;
  function moreThanNumber(v) {
    return String(v || '').replace(/["'׳״]/g, '').split(/[^A-Za-zא-ת]+/).some(function (w) { return w && !UNIT.test(w); });
  }
  // מסיר סוגריים עם רשימת אפשרויות, כדי שהתווית תהיה נקייה להשוואה
  function labelKey(s) {
    return String(s || '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/["'׳״?]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function isLabelLine(s) {
    var t = clean(s);
    if (!t) return true;
    if (colon(t) > -1 || /[;?]/.test(t)) return true;
    if (/^\d+\.\s/.test(String(s).trim())) return true;
    /* "בטן - 73" היא שורת תווית לכל דבר. בלי זה כותרת ריקה כמו
       "היקפים ;" בלעה אותה כערך של עצמה, והיקף הבטן נעלם. */
    var dm = t.match(/^([^0-9\-–—]{2,20})[\-–—]\s*(.+)$/);
    return !!(dm && matchKey(dm[1]));
  }
  /* תשובת "אין": לא נכנסת להצהרת הבריאות, ולא גוברת על תשובה אמיתית לאותו שדה */
  function isNo(v) { return !v || /^(אין|לא|ללא|-|אין מגבלות)\.?$/.test(String(v).trim()); }
  /* שדות של טקסט חופשי שבשאלון יש להם שתי שאלות: "פציעות עבר" ו"פציעות אקטיביות",
     "מגבלות תזונתיות" ו"העדפות תזונתיות", "בעיות רפואיות" ו"מחלות רקע". עד v320 התשובה
     השנייה נזרקה בשקט: "מגבלות תזונתיות: אין" ואחריה "העדפות תזונתיות: טבעונית, אלרגית
     לבוטנים" נשמרה כ"אין", והאלרגיה לא הגיעה לכרטיס בכלל. */
  var JOIN = { injuries: 1, medical: 1, pain: 1, diet: 1, supplements: 1 };
  var DATE_RE = /\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/;
  /* תשובה שנכתבה כרשימה, פריט בשורה ("אלרגיות:" ואחריה "בוטנים", "קיווי", "דגים", גם
     ממוספרת): רק בשאלות שהתשובה להן היא רשימה, ורק שורות קצרות — לא טלפון, תאריך, קישור
     או שורה שיש לה שדה משלה. שורה על תזונה, תרופות או רקע רפואי נקלטת בשדה שלה, והרשימה
     ממשיכה אחריה. short: התשובה התחילה בשורת השאלה ("אלרגיות: בוטנים" ואחריה "קיווי"), ואז
     רק מילה או שתיים בשורה. */
  var LISTY = /אלרג|רגישו|סביל|תרופ|מגבל/;
  var ITEM = /^\s*(\d{1,2})[.)]\s+(?=\S)/;
  /* שורה שנראית כמו תשובה על אוכל או בריאות. נדרש כשהקשר לשאלה רופף — אחרי שורה ריקה, או מתחת
     לתשובה שכבר נכתבה. בלי זה הכותרת של החלק הבא ("תזונה ואורח חיים"), השם או "תודה רבה" נכנסו כתשובה. "שקד כהן", "בר לוי" ו"אמיר חלבי" הם שמות, ולכן רק "שקדים", "ברך" ו"חלב". */
  var FOODS = 'אלרג|רגיש|[צס]ליאק|גלוטן|לקטוז|(^|[^א-ת])[ולהמב]{0,2}(חלב|דג|דגים)(?![א-ת])|ביצ(?!פס)|אגוז|בוטנ|שקדים|קשיו|פיסטוק|חיט[הי]|סויה|שומש|פירות|ירקות|תות|קיווי|אננס|בננ|אבוקדו|חומוס|בשר|(^|[^א-ת])עוף|עגבני|שוקולד';
  var TOPIC = new RegExp(FOODS + '|סו?כרת|לחץ דם|כולסטרול|אסת?[מט]מ?ה|תריס|הי?ריון|מניקה|קרוהן|קוליטיס|רפלוקס|כאב|ניתוח|פריצת|בלט|דיסק|קרע|שבר|דלקת|ברך(?![א-ת])|ברכיי?ם|כתף|(^|[^א-ת])גב(?![א-ת])|צוואר|קרסול|מרפק|אלטרוקסין|כדורים|צמחונ|טבעונ|כשר');
  var REPLY = /^(אין|לא|כן|יש|ללא|בלי|אני|היה|הייתה|היו|עברתי|סובלת?|נוטלת?|לוקחת?)(?![א-ת])/;
  var HEADING = /^(תודה|אורח חיים|תזונה|אימונים|הרגלים|היקפים|מדידות|מטרות|שינה|בריאות|כללי|פרטים|הערות|סיום)(?![א-ת])/;
  function listMore(lines, i, key, no, short) {
    var out = [], used = [];
    for (var j = i + 1; j < lines.length && out.length < 12; j++) {
      var m = String(lines[j]).match(ITEM), txt = String(lines[j]);
      if (m) {                                         // פריט ממוספר: רק ברצף שהתחיל ב-1
        if (!no || +m[1] !== no + 1 || /[:;?]/.test(txt)) break;
        no++; txt = txt.replace(ITEM, '');
      } else if (no || isLabelLine(txt)) break;
      var v = cleanFree(txt.replace(/^[\s*•\-–—]+/, '')), words = v.split(' ').length, own = bareKey(v);
      if (!v || v.length > (short ? 20 : 45) || words > (short ? 2 : 6) || HEADING.test(v) || (short && !TOPIC.test(v))) break;
      if (/\d{4}|\d[.\/-]\d|@|www|http/.test(v) || (/\d/.test(v) && matchKey(v))) break;
      if (own && own !== key) {
        if (short || !(own === 'diet' || own === 'medical' || own === 'supplements')) break;
        continue;
      }
      out.push(v); used.push(j);
    }
    return { out: out, used: used };
  }
  /* מחפש את הערך בשורות הבאות, אם השורה הנוכחית נשארה ריקה. free: שאלה של טקסט חופשי — שם
     מותרת גם שורה ריקה אחת בין השאלה לתשובה, וגם רשימה ממוספרת. */
  function lookAhead(lines, i, free, key) {
    var gap = false;
    for (var j = i + 1; j < Math.min(i + (free ? 4 : 3), lines.length); j++) {
      if (!String(lines[j]).trim()) { if (!free || gap) return null; gap = true; continue; }
      var m = free && String(lines[j]).match(ITEM);
      if (m && +m[1] === 1 && !/[:;?]/.test(lines[j]) && !matchKey(lines[j])) return { v: cleanFree(String(lines[j]).replace(ITEM, '')), i: j, no: 1 };
      /* "אלרגיות?" ומתחתיה "שקדים: גורם לפריחה": מאכל ונקודתיים הם התשובה, לא שאלה חדשה */
      var food = free && !gap && !/[?;]/.test(lines[j]) && !/^(injuries|pain)$/.test(key) ? String(lines[j]).slice(0, Math.max(0, colon(String(lines[j])))) : '';
      if (food && !matchKey(food) && !LISTY.test(food) && new RegExp(FOODS).test(food) && !/\/|^\s*(האם|כמה|מה|איזה|אילו|איך)(?![א-ת])/.test(food) && food.trim().split(/\s+/).length <= 3 && /[א-ת]{2}/.test(String(lines[j]).slice(food.length))) return { v: cleanFree(lines[j]), i: j, no: 0 };
      if (isLabelLine(lines[j])) return null;
      var v = free ? cleanFree(lines[j]) : clean(lines[j]);
      if (!v) continue;
      var own = gap ? bareKey(v) : null;
      if (gap && ((own && own !== key) || /\d{4}|@/.test(v) || HEADING.test(v) || !(TOPIC.test(v) || REPLY.test(v)) || (/^(injuries|pain)$/.test(key) && new RegExp(FOODS).test(v)))) return null;   // אחרי שורה ריקה: שורה עם שדה משלה, טלפון או כותרת היא לא התשובה
      return { v: v, i: j, no: 0 };
    }
    return null;
  }
  /* התאמת מילה שלמה, מודעת לעברית.
     \b של JS חסר תועלת כאן — אותיות עבריות אינן \w, ולכן /\bכן\b/ תמיד נכשל.
     בלי זה גם נתפסות מילים בתוך מילים: 'גיל' יושב בתוך 'תרגילים',
     מה שגרם לשאלה על התרגילים להיקלט כשדה הגיל. */
  var HEB = /[֐-׿]/;
  function hasWord(hay, needle) {
    var i = hay.indexOf(needle);
    while (i > -1) {
      var before = i === 0 ? '' : hay.charAt(i - 1);
      var after  = hay.charAt(i + needle.length);
      if (!HEB.test(before) && !HEB.test(after)) return true;
      i = hay.indexOf(needle, i + 1);
    }
    return false;
  }


  /* ---------- רמזים לשורות חופשיות ----------
     מופעל רק על שורות בלי תווית, ולעולם לא על שורה מתויגת — שם
     המילון הרגיל מדויק יותר ואסור לרפות אותו.

     השורה כולה נשמרת כערך ולא רק המילה שזוהתה: "אין מגבלות
     תזונתיות בכלל" הוא התוכן, ו"מגבלות תזונתיות" הוא רק הסימן
     שלפיו ידענו לאן הוא שייך.

     כל רמז חייב להיות חד-משמעי. מילה שיכולה להופיע בשני הקשרים
     אינה נכנסת לכאן — שדה ריק שהמאמן ימלא עדיף על שיוך שגוי. */
  var BARE_HINTS = [
    ['water',        ['ליטר']],
    ['sleepQuality', ['איכות שינה', 'איכות השינה']],
    ['sleepHours',   ['שעות שינה', 'שעות בלילה', 'שעות של שינה']],
    ['stress',       ['סטרס', 'מתח נפשי']],
    ['diet',         ['מגבלות תזונתיות', 'העדפות תזונתיות', 'צמחוני', 'טבעוני', 'כשר', 'ללא גלוטן']],
    ['supplements',  ['תוסף', 'תוספים', 'ויטמין', 'חומצה פולית', 'אומגה', 'קריאטין', 'ברזל']],
    ['injuries',     ['פציעה', 'פציעות', 'ניתוח', 'קרע']],
    ['medical',      ['בריא לחלוטין', 'בריאה לחלוטין', 'ללא בעיות רפואיות', 'סוכרת', 'לחץ דם', 'אפילפסי', 'האשימוטו', 'בלוטת התריס', 'קוצב לב', 'אסתמה', 'אסטמה']],
    ['experience',   ['מתאמן כבר', 'מתאמנת כבר', 'שנים האחרונות', 'ותק']],
    ['location',     ['סטודיו', 'חדר כושר', 'בבית', 'פארק']],
    ['occupation',   ['עבודה פיזית', 'עבודה משרדית', 'יושב', 'עומד']],
    ['recentTrain',  ['פילאטיס', 'קרוספיט', 'ריצה', 'יוגה', 'אימוני כוח']],
    ['goal',         ['חיטוב', 'ירידה במשקל', 'מסת שריר', 'העלאת מסה', 'כוח מתפרץ', 'כושר כללי']]
  ];
  function bareKey(line) {
    var L = String(line || '');
    for (var i = 0; i < BARE_HINTS.length; i++) {
      var syns = BARE_HINTS[i][1];
      for (var j = 0; j < syns.length; j++) {
        if (L.indexOf(syns[j]) > -1) return BARE_HINTS[i][0];
      }
    }
    return null;
  }

  /* "ניתוח בטן: 2015", "כאבי בטן" הם לא היקף, ו"משקל יעד: 60" הוא לא המשקל של היום (ממנו מחושבות הקלוריות) */
  var BODY = { waist: 1, chest: 1, arm: 1, thigh: 1 };
  var NOTSIZE = /ניתוח|כאב|כואב|פציע|שבר|קרע|דלקת|קיסרי|בעי[הו]|גזים|נפיח|עיכול|תרגיל|אימוני/;
  var NOTNOW = /יעד|רצוי|רוצה|לפני(?! ה?(אימון|אוכל|ארוחה))|בעבר|שיא|מטרה|אידיאלי|חלום/;
  function matchKey(label) {
    var L = labelKey(label);
    if (!L) return null;
    for (var i = 0; i < MAP.length; i++) {
      var syns = MAP[i][1];
      if (BODY[MAP[i][0]] && NOTSIZE.test(L)) continue;
      for (var j = 0; j < syns.length; j++) {
        if (hasWord(L, syns[j])) return MAP[i][0] === 'weight' && NOTNOW.test(L) && !/נוכחי|עדכני|היום|כרגע/.test(L) ? null : MAP[i][0];
      }
    }
    return null;
  }

  /* ---------- המפענח ---------- */
  /* ---------- רשימת אפשרויות בסוגריים ----------
     "מטרה עיקרית (ירידה במשקל / עלייה במסה / שיפור כוח מתפרץ / ...)"
     נשבר בוואטסאפ לשתי שורות. עד v198 החצי השני של רשימת האפשרויות
     נקלט כמטרה — "/ שיפור כוח מתפרץ / כושר כללי / שיקום פציעה)" —
     והתשובה האמיתית נזרקה ל"פרטים נוספים". אצל חמישה מתאמנים. */
  function parenDepth(s) {
    return (String(s).match(/\(/g) || []).length - (String(s).match(/\)/g) || []).length;
  }
  function joinOpenParens(lines) {
    var out = [];
    for (var m = 0; m < lines.length; m++) {
      var cur = lines[m], k = 0;
      while (parenDepth(cur) > 0 && m + 1 < lines.length && k < 3
             && lines.slice(m + 1, m + 4).join('').indexOf(')') > -1) {
        cur += ' ' + String(lines[++m]).trim(); k++;
      }
      out.push(cur);
    }
    return out;
  }
  /* ערך שמתחיל בסוגר שנסגר בלי שנפתח — שארית של רשימת אפשרויות */
  function stripOptTail(v) {
    var s = String(v || '');
    var close = s.indexOf(')'), open = s.indexOf('(');
    if (close > -1 && (open < 0 || open > close) && /\//.test(s.slice(0, close))) {
      s = s.slice(close + 1).replace(/^[\s\-–—:.,]+/, '');
    }
    return s.trim();
  }

  /* שאלון שהועתק מוואטסאפ: "[12.10, 18:22] דני: שם: דני רוזן" באייפון, "[18:22, 12.10.2026] דני: …" במחשב,
     "12.10.2026, 18:22 - דני: …" באנדרואיד. מה שלפני התשובה יורד. */
  var DAY = '\\d{1,2}[.\\/]\\d{1,2}(?:[.\\/]\\d{2,4})?', HOUR = '\\d{1,2}:\\d{2}(?::\\d{2})?(?:\\s?[AP]M)?', MARK = '[\\s\\u200e\\u200f\\u202a-\\u202f]*';
  var CHAT = new RegExp('^' + MARK + '(?:\\[(?:' + DAY + ',? ' + HOUR + '|' + HOUR + ',? ' + DAY + ')\\]|' + DAY + ',? ' + HOUR + ' [\\-–])' + MARK + '[^:\\[\\]]{1,40}:\\s?');
  function unchat(x) { return String(x).replace(CHAT, ''); }

  var NOTNAME = /אלרג|רגיש|[צס]ליאק|סו?כרת|הי?ריון|מניקה|צמחונ|טבעונ|^(יש|אין|אני|כן|לא|רק|גם|חוץ|בלי|היי+|הי|אהלן|בוקר|ערב|צהריים|מה|תודה)(?![א-ת])|^שלום( (רב|לך|לכם|וברכה|אראל.*|ה?מאמן.*))?$/;
  function parseIntake(text) {
    /* סמיילי ":)" הוא לא "שאלה: תשובה" */
    var lines = joinOpenParens(String(text || '').split(/\r?\n/).map(function (x) {
      x = unchat(x);
      return x.replace(/(\s)[:;]-?\)+(?=\s|$)/g, '$1').replace(/\s(:-?\(+|\(+-?:)\s*$/, '');
    }));
    var out = {}, unknown = [], bare = [], skip = {};

    /* תשובה אחת לשדה שלה. מה שלא נכנס לשדה נשמר ב"פרטים נוספים" עם הכותרת שלו. מחזיר
       פונקציה שמוסיפה לאותה תשובה עוד טקסט (חלק נוסף באותה שורה, אחרי "|"). */
    function put(key, lk, value, full) {
      function rest(label, v) { var u = { label: label, value: v }; unknown.push(u); return function (x) { u.value += ', ' + x; }; }
      if (!key) return rest(lk, value);
      if (NUM[key] || key === 'birthOrAge' || key === 'gender') {
        full = full || value;
        if (NUM[key] && !/\d/.test(value)) return rest(lk, full);          // "בעיות עיכול / בטן: לא אוכלת גלוטן"
        if (key === 'gender') {
          var g = value.match(/^(נקבה|אישה|אשה|בת|נ)(?![א-ת])|^(זכר|גבר|בן|ז)(?![א-ת])/);
          if (g) { var left = value.slice(g[0].length); value = g[1] ? 'נקבה' : 'זכר'; if (/[א-ת]{2}/.test(left)) rest(lk, full); }
        } else if (moreThanNumber(full) || (key === 'height' && /קילו|ק["״']*ג/.test(full)) || (key === 'weight' && /מטר|ס["״']*מ/.test(full))) rest(lk, full);                    // "72 (בהריון, חודש חמישי)": המספר בשדה, וכל השאר נשמר
      }
      if (!out[key]) out[key] = value;
      else if (String(out[key]) === value) { /* אותה תשובה פעמיים */ }
      else if (key === 'birthOrAge' && DATE_RE.test(value) && !DATE_RE.test(out[key])) {
        unknown.push({ label: 'גיל', value: out[key] }); out[key] = value;   // תאריך מלא עדיף על גיל
      }
      else if (JOIN[key]) {
        /* שאלה שנייה לאותו שדה: "אין" לא מוחק תשובה אמיתית, ושתי תשובות אמיתיות נשמרות שתיהן */
        if (isNo(out[key])) out[key] = value;
        else if (!isNo(value)) out[key] += ' · ' + lk + ': ' + value;
      }
      else return rest(lk, value);   // שדה של ערך אחד: הראשון נשאר, והשני לא נזרק
      if (JOIN[key]) return function (x) { out[key] = isNo(out[key]) ? x : out[key] + ', ' + x; };
      return function (x) { unknown.push({ label: '', value: x }); };
    }
    /* תשובת "כן" כשהפירוט כתוב בשאלה עצמה: "רקע רפואי (סוכרת, לחץ דם): כן" */
    function yesOf(label, v) {
      var m = YESX.test(v) && String(label).match(/\(([^)]{2,80})\)/);
      return m && /[א-ת]{2}/.test(m[1].replace(/(^|[^א-ת])(כן|לא|יש|אין|או)(?![א-ת])/g, ' ')) ? v + ' (' + m[1].trim() + ')' : v;      // לא "כן (כן/לא)"
    }
    /* מה שנכתב לפני נקודתיים ריקות, והתשובה שבשורה אחריהן. הסבר של הטופס יורד; וכל מה שלא
       ברור שהוא הסבר ("ריטלין:" ואחריה "10 מ״ג") נשאר לפניה: עודף עדיף על תרופה שנעלמה */
    function spareOf(x, v) {
      if (!x || isNo(v)) return v;
      if (x.split(/[^א-ת]+/).some(function (w) { return TELL[w]; })) return v;
      return YESX.test(v) ? v + ' (' + x + ')' : x + ': ' + v;
    }

    for (var i = 0; i < lines.length; i++) {
      if (skip[i]) continue;
      var raw = lines[i];
      /* \s+ ולא \s*: "1. ליאל כהן" הוא מספר רשימה, אבל "29.10.2004"
         הוא תאריך — והרווח אחרי הנקודה הוא ההבדל היחיד ביניהם.
         בלי זה התאריך נחתך ל-"10.2004". */
      var L = String(raw).replace(/^[\s*•\-–—]+/, '').replace(/^\d+[.)]\s+/, '').trim();
      if (!L) continue;

      /* כמה תשובות בשורה אחת: "בטן: 88 | חזה: 100 | זרוע: 35", "מגבלות תזונתיות: אין |
         העדפות תזונתיות: טבעונית". חלק בלי כותרת ממשיך את התשובה שלפניו: "רקע רפואי: לחץ דם
         | סוכרת סוג 1". עד v321 חלק בלי שדה, ותשובה שנייה לאותו שדה, נעלמו בשקט. */
      if (L.indexOf('|') > -1) L = L.replace(/\([^)]*\)/g, function (x) { return x.replace(/\s*\|\s*/g, ' / '); });   // "(ירידה במשקל | מסת שריר)": אפשרויות, לא תשובות
      if (L.indexOf('|') > -1 && /[:;?]/.test(L)) {
        var add = null;
        L.split('|').forEach(function (part) {
          part = part.trim();
          if (!/[0-9A-Za-zא-ת]/.test(part)) return;
          var sp = /[:;?]/.test(part) ? splitLine(part) : null, lb, v;
          if (!sp) { v = cleanFree(part); if (v) { if (add) add(v); else bare.push(v); } return; }
          /* הנקודתיים האחרונות ולא הראשונות: הקטע הראשון נושא גם את
             כותרת המקטע, "היקפים: בטן: 92". לפי הראשונות התווית
             הייתה "היקפים" — שאינה שדה — והבטן נעלמה בשקט. */
          lb = sp.label; v = sp.raw || sp.spare || '';
          var last = part.lastIndexOf(':');
          if (!matchKey(lb) && last > lb.length && matchKey(part.slice(lb.length + 1, last))) { lb = part.slice(lb.length + 1, last); v = part.slice(last + 1); }
          var k = matchKey(lb);
          v = yesOf(lb, !k || JOIN[k] || NUM[k] ? cleanFree(v) : clean(v));
          if (v) add = put(k, labelKey(lb), v);
        });
        continue;
      }

      var S0 = splitLine(L);
      if (!S0) {
        /* שורה בלי מפריד. עד היום היא נזרקה בשקט — וזה בדיוק
           איפה שיושבים "חיטוב", "בריאה לחלוטין" והטלפון. */
        bare.push(L);
        continue;
      }
      var label = S0.label, key = matchKey(label), lk = labelKey(label), free = !key || !!JOIN[key];
      var full = cleanFree(S0.all), listy = LISTY.test(lk), no = 0, same = true, ends = /,\s*$/.test(S0.raw);
      var value = free ? cleanFree(S0.raw) : stripOptTail(clean(S0.q ? S0.raw.replace(/\([^)]*\)/g, ' ') : S0.raw));
      if (!value) {
        var nx = lookAhead(lines, i, JOIN[key] || (!key && listy), key);
        if (nx) { value = free ? spareOf(S0.spare, nx.v) : stripOptTail(nx.v); full = value; no = nx.no; i = nx.i; same = false; }
        else if (S0.spare) { value = full = cleanFree(S0.spare); if (S0.told) key = null; }          // "פרט/י" לא תופס את השדה
        else if (NUM[key] && full) value = full;
      }
      if (!value) continue;
      if (free) value = yesOf(label, value);
      /* "האם יש מחלות? אילו?" ומתחתיה "לחץ דם": שאלה על בריאות ותשובה שהיא מצב רפואי — זה הרקע הרפואי, והוא מגיע גם להערת הבריאות */
      if (!key && /מחל(ה|ות)|חול(ה|ים)|בריאות|רפואי/.test(label) && !/משפח/.test(label) && !isNo(value) && bareKey(value) === 'medical') key = 'medical';

      if (!isNo(value) && !(same && /^(אין|לא|ללא|כלום)(?![א-ת])/.test(value)) && (JOIN[key] || listy) && (!same || ends || (listy && value.split(' ').length <= 3))) {
        var more = listMore(lines, i, key, no, same && !ends);
        if (more.out.length) { value += ', ' + more.out.join(', '); more.used.forEach(function (j) { skip[j] = 1; }); }
      }
      put(key, lk, value, full);
    }

    /* ---------- שורות חופשיות ----------
       טקסט שנשלח בלי תוויות הוא הרוב במציאות: מתאמן כותב שם, תאריך,
       טלפון ומטרה בשורות נפרדות, בלי "שם:" לפניהן. עד היום כל זה
       נמחק, והמאמן קיבל טופס ריק.

       הזיהוי נעשה לפי צורת הערך ולא לפי מיקומו, ורק כשהיא חד-משמעית:
       דוא״ל, טלפון ישראלי ותאריך. שם נלקח מהשורה הראשונה רק אם היא
       מילים עבריות בלי ספרות — אחרת הוא נשאר ריק לאישור. */
    bare.forEach(function (L, idx) {
      if (!out.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(L)) { out.email = L; return; }
      if (!out.phone && /^0\d[\d\-\s]{7,12}$/.test(L)) { out.phone = L.replace(/[\s]/g,''); return; }
      if (!out.birthOrAge && /^\d{1,2}[./]\d{1,2}[./]\d{2,4}$/.test(L)) { out.birthOrAge = L; return; }
      /* גיל ותאריך באותה שורה — "24 07.08.2002", "13/08/2004 22". עד
         v195 נדרשה שורה שהיא תאריך בלבד, ותאריכי לידה כאלה נשארו
         ב"פרטים נוספים" ולא נכנסו לשדה. שנה מלאה ובלי אותיות — כדי
         לא לתפוס תאריך של משהו אחר. */
      if (!out.birthOrAge && L.length <= 24 && !/[A-Za-z֐-׿]/.test(L)
          && /(^|\s)\d{1,2}[./]\d{1,2}[./](19|20)\d{2}(\s|$)/.test(L)) { out.birthOrAge = L; return; }
      if (!out.name && idx === 0 && !HEADING.test(L) && bareKey(L) !== 'medical' && !NOTNAME.test(L) && !L.split(/\s+/).some(function (w) { return new RegExp('^[ולהמבש]{0,2}(' + FOODS + ')').test(w); }) && /^[֐-׿\s'"״׳]{3,40}$/.test(L) && L.split(/\s+/).length <= 4) {
        out.name = L; return;
      }
      var bk = bareKey(L);
      if (bk && !out[bk] && !(NUM[bk] && !/\d/.test(L))) { put(bk, '', L); return; }
      unknown.push({ label: '', value: L });
    });

    out._unknown = unknown;
    return normalize(out);
  }

  /* ---------- נרמול ערכים ---------- */
  function normalize(o) {
    // טלפון: להשאיר ספרות בלבד, עם 0 מוביל
    if (o.phone) {
      var d = o.phone.replace(/\D/g, '');
      if (d.indexOf('972') === 0) d = '0' + d.slice(3);
      o.phone = d;
    }
    // מספרים
    Object.keys(NUM).forEach(function (k) {
      if (!o[k]) return;
      var was = String(o[k]), n = numOf(k, was);
      if (n !== null && !sane(k, was)) {                                   // מספר שלא יכול להיות התשובה: נשמר כמו שנכתב, והשדה ריק
        n = null;
        if (o._unknown && !o._unknown.some(function (u) { return u.value === was; })) o._unknown.push({ label: HE[k], value: was });
      }
      o[k] = n === null ? '' : n;
    });
    // תאריך לידה או גיל
    if (o.birthOrAge) {
      var s = o.birthOrAge;
      var dm = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
      var iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (iso) o.birth = iso[0];
      else if (dm) o.birth = dm[3] + '-' + pad(dm[2]) + '-' + pad(dm[1]);
      else {
        var age = String(s).match(/\b(\d{1,2})\b/);
        // גיל בלבד — נגזר תאריך משוער ומסומן ככזה
        if (age) { o.birth = (new Date().getFullYear() - Number(age[1])) + '-01-01'; o.birthApprox = true; }
      }
    }
    // ותק -> רמה
    if (o.experience) {
      var e = o.experience;
      // מתחיל נבדק ראשון: "מתחיל, שנתיים" הוא מתחיל, ואילו בדיקת
      // 'שנים' תחילה הייתה מסווגת אותו בטעות כמתקדם.
      o.level = /ללא ניסיון|מתחיל|חדש/.test(e) ? 'מתחיל'
              : /מתקדם|שנים|שנתי/.test(e)      ? 'מתקדם' : 'בינוני';
    }
    // אישור רפואי
    if (o.medCert) {
      var c = o.medCert;
      o.medCertOk = (hasWord(c,'כן') || hasWord(c,'בתוקף') || hasWord(c,'יש')) && !hasWord(c,'לא');
    }
    return o;
  }
  function pad(n) { return String(n).length < 2 ? '0' + n : String(n); }

  /* ---------- מסך ההדבקה ---------- */
  function intakeModal() {
    openModal(
      '<div class="mh"><h3>קליטה משאלון</h3><button class="iconbtn" onclick="closeModal()">✕</button></div>'
      + '<div class="mb"><p class="muted" style="font-size:13px;margin:0 0 10px">'
      + 'הדבק את השאלון המלא כפי שהמתאמן החזיר אותו. הפענוח מקומי — שום דבר לא נשלח החוצה.</p>'
      + '<textarea class="f" id="ik_txt" style="min-height:260px;font-size:13px" '
      + 'placeholder="הדבק כאן את כל השאלון…"></textarea></div>'
      + '<div class="mf"><button class="btn" onclick="EBIntake.preview()">פענוח</button>'
      + '<button class="btn ghost" onclick="closeModal()">ביטול</button></div>', true);
    setTimeout(function () { var e = document.getElementById('ik_txt'); if (e) e.focus(); }, 60);
  }

  /* ---------- תצוגה מקדימה לאישור ---------- */
  var PARSED = null;

  function preview() {
    var txt = (document.getElementById('ik_txt') || {}).value || '';
    if (!txt.trim()) { toast('צריך להדביק את השאלון'); return; }
    var p = parseIntake(txt);
    /* שאלון בלי שם נפתח עם שדה ריק במקום להידחות: השם לפעמים רק בשיחה, ולא בטופס עצמו */
    if (!p.name && !Object.keys(HE).some(function (k) { return p[k] !== undefined && p[k] !== ''; })) { toast('לא זוהה שם — בדוק שהשאלון הודבק במלואו'); return; }
    p._raw = txt.trim().slice(0, 20000);
    PARSED = p;

    var h = '<div class="mh"><h3>אישור קליטה</h3><button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">';

    h += '<p class="muted" style="font-size:13px;margin:0 0 10px">' + (p.name ? '' : '<b>לא זוהה שם, צריך לכתוב אותו כאן.</b> ') + 'אפשר לתקן כל שדה לפני היצירה.</p>';
    h += '<div class="grid g2">'
      + f('שם מלא','ik_name', p.name || '')
      + f('טלפון','ik_phone', p.phone || '')
      + f('גובה (ס״מ)','ik_height', p.height || '')
      + f('משקל (ק״ג)','ik_weight', p.weight || '')
      + f('מטרה','ik_goal', p.goal || '')
      + f('תאריך לידה','ik_birth', p.birth || '', 'date')
      /* מין. בלעדיו BMR מחושב כממוצע בין נוסחת הגבר לנוסחת האישה,
         והפער ביניהן הוא כ-166 קק״ל ליום — כלומר כל מתאמן שנקלט
         מהשאלון קיבל יעד עם שגיאה מובנית. שדה אחד סוגר את זה. */
      + '<div><label class="f" style="display:block;font-size:12px;margin-bottom:4px">מין</label>'
      + '<select class="f" id="ik_gender" style="width:100%">'
      + '<option value="">לא צוין</option>'
      + '<option value="זכר"' + (p.gender === 'זכר' ? ' selected' : '') + '>זכר</option>'
      + '<option value="נקבה"' + (p.gender === 'נקבה' ? ' selected' : '') + '>נקבה</option>'
      + '</select></div>'
      /* משך ההצטרפות. מאותה רשימה כמו בטופס מתאמן חדש, כדי ששני
         המסלולים יציעו בדיוק את אותן אפשרויות. */
      + '<div><label class="f">משך ההצטרפות</label>'
      + '<select class="f" id="ik_months" style="width:100%">'
      + planMonthOpts(3).map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === '3' ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('')
      + '</select></div>'
      + '</div>';
    if (p.birthApprox)
      h += '<div class="muted" style="font-size:12px;margin-top:6px">תאריך הלידה נגזר מגיל בלבד — מדויק לשנה, לא ליום.</div>';

    // בריאות
    // תשובות שליליות ("אין", "לא") לא נכנסות להצהרה — הן רק מרעישות
    // אותה ומקשות לראות את מה שבאמת דורש תשומת לב.
    var health = [!isNo(p.injuries) && 'פציעות: ' + p.injuries,
                  !isNo(p.medical)  && 'רקע רפואי: ' + p.medical,
                  !isNo(p.pain)     && 'כאבים במאמץ: ' + p.pain].filter(Boolean).join('\n');
    if (health) {
      h += '<div class="sep"></div><label class="f">הצהרת בריאות</label>'
        + '<textarea class="f" id="ik_health" style="min-height:80px">' + esc(health) + '</textarea>'
        + '<div class="row" style="margin-top:8px"><label style="font-size:13px">'
        + '<input type="checkbox" id="ik_hok" ' + (p.medCertOk ? 'checked' : '') + '> יש אישור רפואי בתוקף</label></div>';
    }

    // כל השאר
    var extra = Object.keys(HE).filter(function (k) {
      return CORE.indexOf(k) < 0 && ['weight','birth','injuries','medical','pain','medCert'].indexOf(k) < 0 && p[k];
    });
    if (extra.length || (p._unknown || []).length) {
      h += '<div class="sep"></div><h3 style="font-size:14px;margin-bottom:8px">נשמר ברשומת השאלון</h3>'
        + '<div class="card" style="padding:10px">';
      extra.forEach(function (k) {
        h += '<div class="line-item"><span class="muted" style="width:150px;font-size:12.5px">' + esc(HE[k]) + '</span>'
          + '<span style="flex:1;font-size:13px">' + esc(p[k]) + '</span></div>';
      });
      (p._unknown || []).forEach(function (u) {
        h += '<div class="line-item"><span class="muted" style="width:150px;font-size:12.5px">' + esc(u.label) + '</span>'
          + '<span style="flex:1;font-size:13px">' + esc(u.value) + '</span></div>';
      });
      h += '</div>';
    }

    h += '</div><div class="mf"><button class="btn" onclick="EBIntake.apply()">יצירת המתאמן</button>'
      + '<button class="btn ghost" onclick="EBIntake.open()">חזרה</button></div>';
    openModal(h, true);
  }

  function f(label, id, v, type) {
    return '<div><label class="f">' + label + '</label><input class="f" id="' + id
      + '" type="' + (type || 'text') + '" value="' + esc(v) + '"></div>';
  }

  /* ---------- יצירה ---------- */
  function apply() {
    var p = PARSED || {};
    var name = (document.getElementById('ik_name') || {}).value || '';
    name = name.trim();
    if (!name) { toast('צריך שם'); return; }

    var g = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var n = function (id) { return Number(g(id) || 0); };
    var months = Math.min(60, Math.max(1, Math.round(n('ik_months')) || 3));

    // רשומת השאלון — כל מה שאין לו שדה ייעודי
    var intake = { date: todayISO(), answers: {}, extra: p._unknown || [] };
    /* הטקסט כמו שהמתאמן שלח אותו. הפענוח טועה לפעמים, ובלי המקור מה שהוא פספס אבד. נשמר באותו
       מקום פרטי של השאלון, מוצג בלשונית "שאלון", והתזכורת שבחלון התפריט קוראת גם אותו. */
    if (p._raw) intake.raw = p._raw;
    Object.keys(HE).forEach(function (k) {
      if (CORE.indexOf(k) < 0 && p[k] !== undefined && p[k] !== '') intake.answers[k] = p[k];
    });

    var t = {
      id: uid(),
      name: name,
      phone: g('ik_phone'),
      height: n('ik_height'),
      goal: g('ik_goal'),
      birth: g('ik_birth'),
      gender: g('ik_gender'),
      level: p.level || 'מתחיל',
      status: 'active',
      joined: todayISO(),
      pkgTotal: S.settings.defaultPack, pkgUsed: 0,
      pricePerSession: '',
      notes: '',
      /* מעקב מתחיל מיד, למשך שנבחר (ברירת מחדל שלושה חודשים). מתאמן
         שנוצר מהשאלון הוא חדש בהגדרה, ולכן תאריך ההצטרפות הוא גם
         תחילת התקופה. שניהם נערכים בכרטיס תקופת התוכנית. */
      program: { days: [], planStart: todayISO(), planMonths: months },
      intake: intake
    };

    var healthEl = document.getElementById('ik_health');
    if (healthEl && healthEl.value.trim()) {
      t.healthNote = healthEl.value.trim();
      var hok = document.getElementById('ik_hok');
      t.healthOk = hok ? hok.checked : false;
      if (!S.features.health) S.features.health = true;   // אחרת ההצהרה לא תוצג
    }

    S.trainees.push(t);

    // מדידה ראשונה — נקודת הפתיחה של גרף ההתקדמות
    var w = n('ik_weight');
    if (w || p.waist) {
      S.measures.push({
        id: uid(), traineeId: t.id, date: todayISO(),
        weight: w || '', fat: '', waist: p.waist || '', note: 'מהשאלון'
      });
    }

    save(); closeModal();
    toast(name + ' נקלט/ה מהשאלון — מעקב ל' + monthsLabel(months));
    go('trainee', t.id);
  }

  /* ---------- כרטיסיית השאלון בתיק ---------- */
  function tabIntake(t) {
    var k = t.intake;
    if (!k) return '<div class="empty">לא נקלט שאלון עבור מתאמן זה.</div>';
    var h = '<div class="card"><div class="row" style="margin-bottom:10px">'
      + '<h3 style="flex:1;font-size:15px">שאלון קליטה</h3>'
      + '<span class="muted" style="font-size:12px">' + fmtFull(k.date) + '</span></div>';

    var ans = k.answers || {};
    var keys = Object.keys(ans);
    if (!keys.length && !(k.extra || []).length)
      h += '<div class="muted" style="font-size:13px">אין תשובות נוספות.</div>';

    keys.forEach(function (key) {
      h += '<div class="line-item"><span class="muted" style="width:170px;font-size:13px">' + esc(HE[key] || key) + '</span>'
        + '<span style="flex:1;font-size:14px">' + esc(ans[key]) + '</span></div>';
    });
    (k.extra || []).forEach(function (u) {
      h += '<div class="line-item"><span class="muted" style="width:170px;font-size:13px">' + esc(u.label) + '</span>'
        + '<span style="flex:1;font-size:14px">' + esc(u.value) + '</span></div>';
    });
    if (k.raw) h += '<details style="margin-top:12px"><summary style="cursor:pointer;font-size:13px;color:var(--cop)">הטקסט המקורי ששלח המתאמן</summary>'
      + '<div data-ik-raw style="white-space:pre-wrap;font-size:13px;line-height:1.6;margin-top:8px">' + esc(k.raw) + '</div></details>';
    return h + '</div>';
  }

  window.EBIntake = {
    open: intakeModal, preview: preview, apply: apply,
    parse: parseIntake, tab: tabIntake, labels: HE,
    split: function (x) { x = unchat(x).trim(); var p = splitLine(x) || { label: '', raw: x }; p.line = x; return p; }   // שאלה ותשובה בשורה אחת, גם לתזכורת בחלון התפריט
  };
})();
