/* =====================================================================
   E.B FIT — יומן האימונים של המתאמן
   ---------------------------------------------------------------------
   עד כאן הדיווח ישב בתוך תוכנית האימון: המתאמן פתח יום, סימן תרגילים
   ולחץ "סיימתי". זה עבד, אבל ערבב שני דברים שונים — מה הוא *אמור*
   לעשות, ומה הוא *עשה בפועל*. התוכנית היא מסמך שהמאמן כותב; היומן
   הוא מה שקרה בחדר הכושר. לכן היומן עומד כאן בפני עצמו.

   מה שנשמר לכל סט, ולא רק לכל תרגיל:
     entries[i].setLog = [{w, r}, ...]
   השדות הישנים weight ו-reps נשארים ומחזיקים את הסט הכבד ביותר, כי
   coach-bot.js קורא אותם ישירות. בלי זה כל ההיסטוריה של המאמן החכם
   הייתה נקטעת ביום שהיומן עולה לאוויר.

   אין כאן SQL חדש: trainee_log כבר מקבל entries כ-jsonb חופשי,
   ו-setLog נכנס פנימה בלי לגעת בשרת.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['wlog'] = 'v323';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : null; }
  function r1(x) { return Math.round(x * 10) / 10; }

  /* תאריך מקומי ולא toISOString: ב-UTC חצות בישראל היא עדיין אתמול,
     והיומן היה מציג אימון של הערב כאילו נעשה יום קודם. */
  function localISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
         + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dayGap(iso) {
    var a = new Date(String(iso).slice(0, 10) + 'T00:00').getTime();
    var b = new Date(localISO() + 'T00:00').getTime();
    if (!isFinite(a)) return null;
    return Math.round((b - a) / 86400000);
  }

  /* ---------- איזה יום להציע היום ----------
     לא "היום הבא ברשימה" אלא היום שהכי מזמן לא אומן. מי שמדלג על
     יום רגליים שבועיים ברציפות יקבל אותו כהצעה, במקום להמשיך
     להתגלגל בין החזה והגב. */
  /* ---------- מה נחשב תרגיל ----------
     בתוכניות האמיתיות נמצאו שורות שאינן תרגיל: הנחיות שייבוא או
     "התאמה למטרה" הפכו לתרגיל ("שינה", "היד", "·" עם הערה), שורות
     ריקות שנוספו ולא מולאו, וימים ריקים ("יום D" עד "יום N").
     אצל המתאמן הן הופיעו ככרטיס עם תיבת סימון, נספרו בהתקדמות,
     וחסמו את "סיימתי" — כי אי אפשר לסמן את "שינה" כבוצע.

     הערה: שורה עם שם ובלי סטים, חזרות ומשקל, אבל עם הערה — או שורה
     ששמה רק נקודה או קו. שורה עם שם בלבד היא תרגיל שהמאמן שכח
     למלא, ולכן נשארת תרגיל. */
  var DOT = /^[\s·•\-–—.]*$/;
  function isInfo(e) {
    e = e || {};
    var n = String(e.name || '').trim();
    var note = String(e.note || '').trim();
    if (DOT.test(n)) return !!note;
    return !String(e.sets || '').trim() && !String(e.reps || '').trim()
        && !String(e.weight || '').trim() && !!note;
  }
  function isReal(e) {
    e = e || {};
    return !DOT.test(String(e.name || '').trim()) && !isInfo(e);
  }
  function realCount(day) {
    return ((day || {}).exercises || []).filter(isReal).length;
  }

  function suggestDay(program, logs) {
    var days = ((program || {}).days || []);
    if (!days.length) return 0;
    var firstReal = -1;
    days.forEach(function (d, i) { if (firstReal < 0 && realCount(d)) firstReal = i; });
    var lastByName = {};
    (logs || []).forEach(function (l) {
      var k = String(l.day_name || l.dayName || '').trim();
      var d = String(l.date || '').slice(0, 10);
      if (!k || !d) return;
      if (!lastByName[k] || d > lastByName[k]) lastByName[k] = d;
    });
    var bestIdx = Math.max(0, firstReal), bestAge = -1;
    days.forEach(function (d, i) {
      if (firstReal > -1 && !realCount(d)) return;   // יום ריק לא מוצע
      var name = String(d.name || ('יום ' + (i + 1))).trim();
      var last = lastByName[name];
      var age = last ? (dayGap(last) || 0) : 9999;   // מעולם לא אומן — ראשון בתור
      if (age > bestAge) { bestAge = age; bestIdx = i; }
    });
    return bestIdx;
  }

  /* ---------- הסטים של תרגיל ----------
     מספר הסטים מגיע מהתוכנית ("3" או "3-4"), ומי שכתב טקסט חופשי
     מקבל שלושה. יותר משמונה סטים לתרגיל אינו מצב אמיתי אלא שגיאת
     הקלדה, ומסך עם 40 שדות אינו שמיש. */
  function setCount(ex) {
    var raw = String((ex || {}).sets || '').match(/\d+/);
    var n = raw ? Number(raw[0]) : 3;
    if (!isFinite(n) || n < 1) n = 3;
    return Math.min(8, n);
  }

  /* ---------- הטיוטה ----------
     מפתח לכל יום בנפרד: מי שהתחיל לרשום אימון רגליים ועבר לחזה
     לא אמור למצוא את המשקלים של הרגליים בשדות. */
  function draftOf(all, dayIdx) {
    var k = 'd' + dayIdx;
    all[k] = all[k] || { sets: {}, feel: null, note: '' };
    return all[k];
  }
  function setKey(exIdx, setIdx) { return exIdx + ':' + setIdx; }

  /* ---------- מה נשלח לשרת ----------
     שורה אחת לכל תרגיל, כמו קודם. weight ו-reps מחזיקים את הסט
     הכבד, setLog את הפירוט המלא. */
  function buildEntries(day, draft) {
    var ex = (day || {}).exercises || [];
    return ex.map(function (e, i) {
      if (!isReal(e)) return { done: false };
      var n = setCount(e), log = [], heaviest = null;
      for (var s = 0; s < n; s++) {
        var cell = (draft.sets || {})[setKey(i, s)];
        if (!cell) continue;
        var w = num(cell.w), r = num(cell.r);
        if (w === null && r === null) continue;
        log.push({ w: w, r: r });
        if (w !== null && (heaviest === null || w > heaviest.w)) heaviest = { w: w, r: r };
      }
      return {
        ex: e.name || '',
        done: log.length > 0,
        weight: heaviest ? heaviest.w : '',
        reps: heaviest && heaviest.r ? heaviest.r : '',
        sets: log.length || '',
        setLog: log
      };
    }).filter(function (row) { return row.done; });
  }

  /* נפח: משקל כפול חזרות, מסוכם על כל הסטים. זה המספר שמראה
     התקדמות גם כשהמשקל לא זז — עוד סט באותו משקל הוא עוד עבודה. */
  function volumeOf(entries) {
    var v = 0;
    (entries || []).forEach(function (e) {
      var log = e.setLog || [];
      if (log.length) {
        log.forEach(function (s) { if (s.w && s.r) v += s.w * s.r; });
      } else if (e.weight && e.reps) {
        v += Number(e.weight) * Number(e.reps) * (Number(e.sets) || 1);
      }
    });
    return Math.round(v);
  }

  /* ---------- מה עשה בפעם הקודמת ----------
     השורה הכי שימושית במסך. בלעדיה המתאמן עומד מול השדה ומנחש
     מה הרים בשבוע שעבר, ובדרך כלל מנחש נמוך מדי. */
  function lastTimeOf(logs, exName) {
    var name = String(exName || '').trim();
    if (!name) return null;
    var best = null;
    (logs || []).forEach(function (l) {
      (l.entries || []).forEach(function (e) {
        if (String(e.ex || '').trim() !== name || !e.done) return;
        var d = String(l.date || '').slice(0, 10);
        if (!best || d > best.date) {
          best = { date: d, weight: num(e.weight), reps: num(e.reps),
                   sets: (e.setLog || []).length || num(e.sets) };
        }
      });
    });
    return best;
  }

  /* ---------- השיא בתרגיל ----------
     המשקל הכבד ביותר שנרשם אי פעם בתרגיל הזה, מכל הסטים. מוצג ליד
     "בפעם הקודמת" — מי שרואה שהשיא שלו 65 לא מסתפק ב-60 של שבוע שעבר. */
  function bestOf(logs, exName) {
    var name = String(exName || '').trim(), best = 0;
    if (!name) return 0;
    (logs || []).forEach(function (l) {
      (l.entries || []).forEach(function (e) {
        if (String(e.ex || '').trim() !== name || !e.done) return;
        var w = num(e.weight) || 0;
        (e.setLog || []).forEach(function (s) { var x = num(s && s.w) || 0; if (x > w) w = x; });
        if (w > best) best = w;
      });
    });
    return best;
  }

  /* ---------- הצעת משקל לאימון הזה (ינואר 2027) ----------
     מתאמנת ביקשה "הצעה לאיזה משקל, על בסיס האימון הקודם". הכלל: קודם להגיע
     לכל החזרות בכל הסטים, ורק אז לעלות מדרגה אחת. null = אין מה להציע, ואז
     מוצגת רק שורת "בפעם הקודמת". לא מציעים כש:
     - המאמן כתב משקל במספר: המשקל שלו קובע
     - זמן, מרחק, "לכשל", כוח מתפרץ ומוביליטי: שם לא עולים לפי חזרות
     - עברו יותר משלושה שבועות, או שטווח החזרות של הפעם הקודמת אחר לגמרי
     - הסטים היו במשקלים רחוקים זה מזה (פירמידה): אין "משקל אחד" להשוות אליו
     - לא הגיעו למינימום החזרות: כמה להוריד זו החלטה של המאמן, לא של נוסחה
     - נכתב כאב בשבועיים האחרונים, בכל אימון: המאמן החכם כבר אומר "לא ממשיכים
       דרך כאב", ושורה שמבקשת עוד חזרות באותו משקל סותרת אותו
     - המאמן כתב בהערה או בשדה המשקל שלא לעלות, כמה לשים, או משקל קל
     - מכונת סיוע וכל תרגיל "בעזרת": שם יותר ק״ג זה קל יותר, וההצעה הפוכה
     - משקל גוף, גומייה ו-TRX: מספר שנכתב שם הוא לא עומס שעולים בו מדרגה
     נבדק על היומנים האמיתיים (220 תרגילים עם משקל קודם) לפני ההעלאה. */
  var POWER_RE = /מתפרץ|מתפרצ|ניתור|קפיצ|זריק|הטלה|פאוור|קלין|סנאץ|חטיפה|ספרינט|סווינג|power|jump/i;
  var PAIN_RE = /כאב|כואב|נתפס|פציע|פצוע|נפצע|פגיעה|דלקת|דקיר|נקע|נפיח|נפוח|התנפח|סחרחורת|צריבה|חבלה/;
  /* הגבול לפני "לא" נחוץ: בלעדיו "מלא כאבים" נקרא "לא כאבים" */
  var NO_PAIN_RE = /(^|[^א-ת])[ושכ]{0,2}(?:בלי|ללא|אין|לא)\s+(?:שום\s+)?(?:כאב|כואב|פציע)[א-ת]*/g;
  /* "מונע פציעות" בהערה של תרגיל זה דגש. אצל מתאמן ("הורדתי כדי למנוע כאב") זה תסמין, ולכן רק ב-holds */
  var PREVENT_RE = /(?:מונע|למנוע|מניעת)[א-ת]*\s+(?:כאב|פציע)[א-ת]*/g;
  var ASSIST_RE = /סיוע|בעזרת|assist|גרביטרון|גרוויטרון/i;
  var KG_RE = /\d\s*(?:ק["״'׳”“]{0,2}ג|קילו|kg)/i;
  /* הערה של המאמן שאומרת לא לעלות. "לא לעלות" ו"להישאר" לבד הם לרוב דגש טכני
     ("לא לעלות מעל גובה החזה", "עוזר להישאר זקוף"), ולכן נדרשת לידם מילה של משקל */
  var KG_W = '[בה]?(?:משקל(?!\\s+ה?גוף)|עומס|קילו|ק["״]?ג)';
  var KG_N = '\\d+(?:[.,]\\d+)?(?![\\d.,]|\\s*(?:שנ|מעלות|חזר|דק|סט|°))';   // "להישאר על 40" כן, "להישאר 2 שניות" לא
  var HOLD_RE = new RegExp([
    /* "להוריד את המשקל לאט" זו ירידה איטית, לא הורדת עומס */
    '(?:תוריד|להוריד|מוריד|הורד|לרדת|תרד|יורד|להפחית|תפחית|להקל|תקל)[א-ת]*\\s+(?:(?:קצת\\s+)?ב?(?:משקל|עומס)(?!\\s+ה?גוף)|(?:קצת\\s+)?את\\s+ה(?:משקל|עומס)(?!\\s+(?:לאט|מהר|בשליט|באיטי|לחזה|לרצפה|למטה|עד\\s+(?:ל|ה)?(?:חזה|רצפה|סוף|ברך))))',
    '(?:^|[^א-ת])[ושכ]{0,2}(?:לא|בלי|אל|אין)\\s+(?:לעלות|להעלות|תעל[הי]|מעלים|עולים|להוסיף|תוסיפי?|מוסיפים)(?:\\s+[^\\s.,;!]+){0,2}?\\s+(?:' + KG_W + '|' + KG_N + ')',
    '(?:^|[^א-ת])[ושכ]{0,2}(?:לא|בלי|אל|אין)\\s+(?:לעלות|להעלות|תעל[הי]|מעלים|עולים)(?:\\s+(?:השבוע|עדיין|כרגע|היום|בינתיים|יותר))?\\s*(?:$|[.,;!\\n])',
    '(?:להישאר|להשאר|תי?שאר|נשאר|לשמור|שומרים)[א-ת]*\\s+(?:על\\s+|עם\\s+|ב-?)?(?:' + KG_W + '|ב?אותו|' + KG_N + ')',
    'ב?אותו\\s+ה?(?:משקל|עומס)', 'משקל\\s+קבוע', 'משקל(?:ים)?\\s+(?:קל|נמוכ|נמוך)', 'כאב|כואב|פציע'
  ].join('|'));
  function hurts(txt) { return PAIN_RE.test(String(txt || '').replace(NO_PAIN_RE, ' ')); }
  function holds(txt) { return HOLD_RE.test(String(txt || '').replace(NO_PAIN_RE, ' ').replace(PREVENT_RE, ' ')); }
  function assisted(name) { return ASSIST_RE.test(String(name || '')); }
  var LIGHT_RE = /קל|נמוך|ריק|גוף|גומי|בלי|ללא/;
  var NO_KG = { bw: 1, band: 1, trx: 1, water: 1, ball: 1 };
  function repRange(reps) {
    var m = String(reps == null ? '' : reps).trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?(?:\s*חזרות)?(?:\s*לכל\s+\S+)?$/);
    if (!m) return null;
    var lo = Number(m[1]), hi = Number(m[2] || m[1]);
    if (lo < 4 || hi < lo || hi > 30) return null;
    return { lo: lo, hi: hi };
  }
  /* כמה זו "מדרגה". 0 = אי אפשר לדעת (במכונה, בכבל ובקטלבל המדרגה שונה ממכשיר
     למכשיר, ובתרגיל שהמאמן כתב בלי ציוד אין לדעת על מה עובדים), ואז מציעים לעלות מדרגה בלי להמציא מספר שאין על המכשיר */
  function stepOf(w, equip) {
    if (equip === 'machine' || equip === 'cable' || equip === 'kb') return 0;
    if (equip === 'db') return w % 1 ? 2.5 : w < 10 ? 1 : 2;
    return equip === 'bar' || equip === 'smith' ? 2.5 : 0;
  }
  function canSuggest(ex, day) {
    ex = ex || {};
    if (/\d/.test(String(ex.weight || '')) || KG_RE.test(String(ex.note || ''))) return null;
    if (assisted(ex.name)) return null;
    if (isFlexDay(day) || FLEX_RE.test(String(ex.name || ''))) return null;
    if (POWER_RE.test(String(ex.name || '')) || POWER_RE.test(String((day || {}).name || ''))) return null;
    return repRange(ex.reps);
  }
  function suggestWeight(logs, ex, day, equip) {
    var range = canSuggest(ex, day), name = String((ex || {}).name || '').trim();
    if (!range || !name || (NO_KG[equip] && !/עם משקל|משקול/.test(name))) return null;
    if (holds(ex.note) || LIGHT_RE.test(String(ex.weight || ''))) return null;
    if ((logs || []).some(function (l) { var g = dayGap(l.date); return g !== null && g <= 14 && hurts(l.note); })) return null;
    var dayName = String((day || {}).name || '').trim(), hit = null, last = null;
    (logs || []).forEach(function (l) {
      var same = !!dayName && String(l.dayName || l.day_name || '').trim() === dayName, d = String(l.date || '').slice(0, 10);
      (l.entries || []).forEach(function (e) {
        if (!e || !e.done || String(e.ex || '').trim() !== name) return;
        if (!hit || (same && !hit.same) || (same === hit.same && d >= hit.d)) hit = { same: same, d: d, e: e, l: l };
        if (!last || d > last.d) last = { d: d, l: l };
      });
    });
    if (!hit) return null;
    var gap = dayGap(hit.d);
    if (gap === null || gap < 0 || gap > 21 || hurts(hit.l.note)) return null;
    var roles = setRoles(ex, day);
    var need = roles ? roles.filter(function (r) { return r === 'work'; }).length : setCount(ex);
    var log = hit.e.setLog || [], legacy = !log.length;
    /* סטי החימום יורדים מהחשבון רק כשיש כאלה בתוכנית */
    var warm = roles && roles[0] !== 'work';
    var sets = (legacy ? [{ w: hit.e.weight, r: hit.e.reps }] : warm ? log.slice(-need) : log)
      .map(function (s) { return { w: num(s && s.w), r: num(s && s.r) }; });
    if (sets.some(function (s) { return s.w === null || s.r === null; })) return null;
    var top = Math.max.apply(null, sets.map(function (s) { return s.w; }));
    var low = Math.min.apply(null, sets.map(function (s) { return s.w; }));
    var reps = Math.min.apply(null, sets.filter(function (s) { return s.w === top; }).map(function (s) { return s.r; }));
    if (low < top * 0.85 || reps < range.lo - 2) return null;
    /* "קשה" נבדק גם באימון האחרון של אותו תרגיל ביום אחר, לא רק באימון שממנו לוקחים את המשקל.
       day מוחזר רק כשיש אימון חדש יותר: אז "בפעם הקודמת" בכרטיס הוא לא האימון הזה */
    var hard = hit.l.feel === 'קשה' || last.l.feel === 'קשה';
    var out = function (kind, w, r) { return { kind: kind, w: Math.round(w * 100) / 100, from: top, reps: r || range.hi, day: last.d > hit.d ? dayName || 'היום הזה' : '' }; };
    var all = legacy || (sets.length >= need && low === top);
    if (!all) return hard || sets.some(function (s) { return s.r < range.lo; }) ? null : out('sets', top);
    if (reps < range.hi) return out('reps', top);
    if (hard) return out('hard', top);
    var step = stepOf(top, equip);
    /* במשקולות קלות מדרגה אחת היא קפיצה גדולה (2.5 ← 5 זה כפול): קודם עוד שתי חזרות */
    if (step > top * 0.25) return reps < range.hi + 2 ? out('more', top, range.hi + 2) : out('notch', top);
    return step ? out('up', top + step) : out('notch', top);
  }

  /* ---------- תנועות מתוך טקסט החימום (ינואר 2027) ----------
     החימום הוא טקסט חופשי. כאן רק מפרקים אותו לשמות אפשריים ("חתול-פרה 8" ←
     "חתול-פרה"); מי שקורא מחפש כל שם בספרייה, ומציג הדמיה רק בהתאמה מלאה. */
  function warmParts(txt) {
    var seen = {};
    return String(txt || '').replace(/\([^)]*\)/g, ' ').split(/[\n,;:·•■]|\s[-–—]\s|\.\s/).map(function (s) {
      return s.replace(/^\s*\d+[.)]\s*/, '').replace(/\s\d+.*$/, '').replace(/\s+(בלי משקל|לכל (צד|רגל|יד|כיוון))\s*$/, '')
        .replace(/[.!]+\s*$/, '').replace(/\s+/g, ' ').trim();
    }).filter(function (s) { if (s.length < 3 || s.length > 40 || seen[s]) return false; seen[s] = 1; return true; });
  }

  /* ---------- מחשבון פלטות ----------
     כמה לשים בכל צד של המוט כדי להגיע למשקל. מהכבדה לקלה, כמו שמעמיסים.
     left — מה שאי אפשר להרכיב מהפלטות הקיימות (למשל 61 ק״ג על מוט 20). */
  var PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
  function plates(total, bar) {
    total = num(total); bar = num(bar);
    if (total === null || bar === null || total < bar) return null;
    var side = Math.round((total - bar) / 2 * 1000) / 1000, list = [];
    PLATES.forEach(function (p) { while (side >= p - 1e-6) { list.push(p); side = Math.round((side - p) * 1000) / 1000; } });
    var left = Math.round(side * 2 * 100) / 100;
    return { list: list, left: left, made: Math.round((total - left) * 100) / 100 };
  }

  /* ---------- מבנה הסטים ----------
     הכלל של המאמן, זהה לכל המתאמנים: 5 סטים = חימום תנועה בלי משקל,
     חימום במשקל נמוך ושלושה סטי עבודה; 4 סטים = חימום במשקל נמוך
     ושלושה סטי עבודה; 3 סטים = שלושתם עבודה. מוביליטי, מתיחות ותרגיל
     שנמדד בזמן אינם "משקל גבוה" — שם אין תוויות. */
  var FLEX_RE = /מוביליטי|מתיח|גמישות|mobility|stretch/i;
  function isFlexDay(day) { return FLEX_RE.test(String((day || {}).name || '')); }

  /* ---------- כמה אימונים בשבוע (דצמבר 2026) ----------
     מספר הימים בתוכנית אינו מספר האימונים בשבוע: תוכנית היא גם ספרייה של
     ימים — שלושה מחזורים של ארבעה אימונים (13 ימים), ימים חלופיים לבית,
     שבוע שלם של אירובי, מוביליטי, מתיחות ומבחן מקסימום. עד אז כל יום נספר:
     היעד הקלורי חושב לפי "אימון פעמיים ביום" למי שיש לו 11 ימים בתוכנית,
     והמתאמן ראה "0 מתוך 13 השבוע".
     הסדר: מה שהמתאמן ענה בשאלון ("ימים בשבוע"), ואם אין — ימי הכוח
     והאירובי בתוכנית, בלי מוביליטי, מתיחות, התאוששות ומבחן מקסימום, לכל
     היותר 2 ימי אירובי ו-7 בסך הכול. */
  var CARDIO_DAY_RE = /^\s*אירובי|\bZ[1-5]\b|אינטרוול/i;
  var SKIP_DAY_RE = /מבחן מקסימום|התאוששות/;
  function dayKind(day) {
    var name = String((day || {}).name || '');
    if (!realCount(day)) return 'empty';
    if (isFlexDay(day) || SKIP_DAY_RE.test(name)) return 'extra';
    var ex = ((day || {}).exercises || []).filter(isReal);
    if (CARDIO_DAY_RE.test(name) || ex.every(function (e) { return /^\s*אירובי/.test(String(e.name || '')); })) return 'cardio';
    return 'strength';
  }
  function weekSessions(program, declared) {
    var d = Number(declared);
    if (isFinite(d) && d >= 1 && d <= 14) return { n: Math.round(d), src: 'intake' };
    var s = 0, c = 0;
    ((program || {}).days || []).forEach(function (day) {
      var k = dayKind(day);
      if (k === 'strength') s++; else if (k === 'cardio') c++;
    });
    if (!s && !c) return { n: 0, src: 'none' };
    return { n: Math.min(7, s + Math.min(2, c)), src: 'program', strength: s, cardio: c };
  }

  /* ---------- המטרה הכתובה: חיטוב / מסה / שמירה ----------
     מקור אחד ליעד הקלורי (metrics.js) ולמעקב (tracking.js). עד דצמבר 2026
     כל אחד חיפש בעצמו, וגם בהערות של המאמן — "ירידה בגב התחתון" הייתה
     הופכת מתאמן לחיטוב. "העלאת משקל" ו"מסת השריר" לא זוהו בכלל, והמתאמן
     קיבל יעד שמירה. כשכתובות שתי מטרות — ראה mixed למטה. */
  var MASS_RE = /מסה|מסת|היפרטרופ|לעלות|העלאת משקל|להעלות משקל|עלי?יה במשקל|בניית שריר|לבנות שריר/g;
  var CUT_RE  = /חיטוב|לחטב|להתחטב|חטוב|ירידה(?!\s+ב(?:לחץ|דופק|כאב|סוכר|כולסטרול))|לרזות|להרזות|לרדת|הרזי|דיאטה|שומן|להחטיב|הורדת משקל|להוריד(?!\s+(?:את\s+)?(?:ה?לחץ|ה?דופק|ה?כאב|ה?סוכר|ה?כולסטרול|עומס))|צמצום היקפים|לצמצם היקפים/g;
  /* מילה שלפניה שלילה באותו משפטון אינה מטרה: "לא לרדת במשקל", "בלי לאבד
     מסת שריר", "לא לעלות יותר מדי". בלי זה הראשון קיבל גירעון קלורי והשני עודף. */
  var NEG_BEFORE = /(?:^|[\s,.;:\/(])(?:לא|בלי|ללא|מבלי|אל)\s+(?:\S+\s+)?$/;
  function goalHit(re, s) {
    var m; re.lastIndex = 0;
    while ((m = re.exec(s))) {
      if (!NEG_BEFORE.test(s.slice(Math.max(0, m.index - 16), m.index))) { re.lastIndex = 0; return true; }
    }
    return false;
  }
  function goalKind(text) {
    var s = String(text || '');
    var m = goalHit(MASS_RE, s), c = goalHit(CUT_RE, s);
    /* שתי מטרות יחד ("חיטוב והגדלת מסת שריר"): לא מנחשים כיוון. kind הוא keep,
       ו-mixed אומר ל-metrics.js לחשב באמצע בין חיטוב למסה (אראל, 3.12.2026:
       "שילוב באמצע"). בחירה ידנית של המאמן גוברת. */
    if (m && c) return { kind: 'keep', mixed: true };
    return { kind: m ? 'mass' : c ? 'cut' : 'keep', mixed: false };
  }
  function setRoles(ex, day) {
    ex = ex || {};
    if (day && isFlexDay(day)) return null;
    if (FLEX_RE.test(String(ex.name || ''))) return null;
    if (/שנ|דק|sec|min/i.test(String(ex.reps || ''))) return null;
    var raw = String(ex.sets || '').match(/\d+/);
    if (!raw) return null;
    var n = Math.min(8, Number(raw[0]));
    if (n < 3) return null;
    var out = [];
    for (var i = 0; i < n; i++) out.push('work');
    if (n >= 5) { out[0] = 'move'; out[1] = 'warm'; }
    else if (n === 4) out[0] = 'warm';
    return out;
  }
  var ROLE_LABEL = { move: 'חימום תנועה · בלי משקל', warm: 'חימום · משקל נמוך', work: 'עבודה · משקל גבוה' };
  function rolesLine(roles) {
    if (!roles) return '';
    var work = roles.filter(function (r) { return r === 'work'; }).length;
    var parts = [];
    if (roles[0] === 'move') parts.push('סט 1 חימום תנועה', 'סט 2 חימום קל');
    else if (roles[0] === 'warm') parts.push('סט 1 חימום קל');
    parts.push(work + ' סטי עבודה במשקל גבוה');
    return parts.join(' · ');
  }
  /* ההסבר המלא — מוצג למעלה בכל יום אימון, כדי שלא יפספסו */
  var SETS_GUIDE = [
    ['5 סטים', 'סט 1 חימום תנועה בלי משקל · סט 2 חימום במשקל נמוך · 3 סטי עבודה במשקל גבוה'],
    ['4 סטים', 'סט 1 חימום במשקל נמוך · 3 סטי עבודה במשקל גבוה'],
    ['3 סטים', '3 סטי עבודה במשקל גבוה']
  ];

  window.EBWLog = {
    localISO: localISO, dayGap: dayGap,
    suggestDay: suggestDay, setCount: setCount,
    suggestWeight: suggestWeight, canSuggest: canSuggest, hurts: hurts, holds: holds, assisted: assisted, warmParts: warmParts,
    setRoles: setRoles, rolesLine: rolesLine, isFlexDay: isFlexDay,
    ROLE_LABEL: ROLE_LABEL, SETS_GUIDE: SETS_GUIDE,
    isInfo: isInfo, isReal: isReal, realCount: realCount,
    dayKind: dayKind, weekSessions: weekSessions, goalKind: goalKind,
    draftOf: draftOf, setKey: setKey,
    buildEntries: buildEntries, volumeOf: volumeOf, lastTimeOf: lastTimeOf,
    bestOf: bestOf, plates: plates, PLATES: PLATES,
    esc: esc, num: num, r1: r1
  };
})();
