/* רישום אוכל בכתיבה או בהכתבה: המנוע (בלי דפדפן) והמסך בדף המתאמן.
   מה חשוב: כמויות ויחידות נכונות, שום מאכל לא נעלם בשקט ולא נספר פעמיים,
   כלום לא נרשם בלי "אכלתי", והטקסט לא יוצא מהטלפון. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + JSON.stringify(i))); };

/* ---------- המנוע ---------- */
const w = {}; ['meal-library.js', 'food-data.js', 'meal-text.js'].forEach(f => new Function('window', 'document', fs.readFileSync(path.join(ROOT, f), 'utf8'))(w, {}));
const X = w.EBMealText, D = w.EBFoodData, DB = w.EBLib.DB, F = X._foods();
const got = q => X.parse(q).items.map(x => (x.food || '?' + x.raw) + ' ' + x.grams).join(' | ');
const u = (k, l) => { const r = F[k]; return r[l]; };
const is = (q, want) => { const g = got(q); t(q, g === want, { got: g, want }); };

is('150 גרם חזה עוף, כוס אורז וסלט', 'חזה עוף בגריל 150 | אורז לבן מבושל ' + u('אורז לבן מבושל', 'c') + ' | סלט ישראלי ' + u('סלט ישראלי', 'm'));
is('חזה עוף 200 גרם אורז 150 גרם', 'חזה עוף בגריל 200 | אורז לבן מבושל 150');
is('חזה עוף 200', 'חזה עוף בגריל 200');
is('מאה חמישים גרם חזה עוף', 'חזה עוף בגריל 150');
is('שלוש מאות גרם אורז', 'אורז לבן מבושל 300');
is('מאתיים וחמישים גרם אורז', 'אורז לבן מבושל 250');
is('חצי קילו אבטיח', 'אבטיח 500');
is('1.5 כוסות חלב', 'חלב 3% ' + Math.round(1.5 * u('חלב 3%', 'c')));
is('כוס וחצי אורז', 'אורז לבן מבושל ' + Math.round(1.5 * u('אורז לבן מבושל', 'c')));
is('1/2 אבוקדו', 'אבוקדו ' + Math.round(u('אבוקדו', 'u') / 2));
is('½ אבוקדו', 'אבוקדו ' + Math.round(u('אבוקדו', 'u') / 2));
is('שתי ביצים ו3 פרוסות לחם', 'ביצה קשה ' + 2 * u('ביצה קשה', 'u') + ' | לחם לבן ' + 3 * u('לחם לבן', 's'));
is('2 כפות טחינה', 'טחינה מוכנה ' + 2 * u('טחינה מוכנה', 't'));
is('150גרם אורז', 'אורז לבן מבושל 150');
is('חביתה משתי ביצים', 'ביצה חביתה ' + 2 * u('ביצה חביתה', 'u'));
is('חביתה מ-3 ביצים', 'ביצה חביתה ' + 3 * u('ביצה חביתה', 'u'));
t('יוגורט פרו 20 גרם חלבון: מאכל אחד', X.parse('יוגורט פרו 20 גרם חלבון').items.length === 1, got('יוגורט פרו 20 גרם חלבון'));
t('הפוך על חלב סויה: מאכל אחד, ונכתב למה', X.parse('הפוך על חלב סויה').items.length === 1 && X.parse('הפוך על חלב סויה').notes.length === 1, X.parse('הפוך על חלב סויה'));
t('שייק עם מרכיבים: נספרים המרכיבים, לא גם השייק', !/שייק/.test(got('שייק של בננה וכוס חלב')) && X.parse('שייק של בננה וכוס חלב').items.length === 2, got('שייק של בננה וכוס חלב'));
t('כריך עם חביתה וקוטג׳: לחם ומה שבפנים', X.parse('כריך עם קוטג׳ ומלפפון').items.length === 3 && /^לחם לבן/.test(got('כריך עם קוטג׳ ומלפפון')), got('כריך עם קוטג׳ ומלפפון'));
{ const r = X.parse('חזה עוף בלי אורז ועם סלט'); t('"בלי אורז" לא נספר, ונכתב למתאמן', r.items.length === 2 && !/אורז/.test(got('חזה עוף בלי אורז ועם סלט')) && r.notes.some(n => /אורז/.test(n)), r); }
t('קפה בלי סוכר: רק הקפה', X.parse('קפה בלי סוכר').items.length === 1 && !/סוכר/.test(X.parse('קפה בלי סוכר').items[0].food), got('קפה בלי סוכר'));
{ const r = X.parse('200 גרם שמבלולה'); t('מאכל לא מוכר נשאר ברשימה בלי מספר מומצא', r.items.length === 1 && !r.items[0].food && r.items[0].raw === 'שמבלולה' && X.total(r.items).k === 0, r); }
{ const r = X.parse('חטיף חלבון 200 קלוריות'); t('קלוריות שנכתבו הן הקלוריות', r.items.length === 1 && Math.abs(X.total(r.items).k - 200) < 2, r); }
{ const r = X.parse('חזה עוף ברוטב שמבלולה'); t('תוספת לא מובנת נכתבת, לא נעלמת', r.left.length === 1 && r.items.length === 1, r); }
{ const r = X.parse('אורז'); t('בלי כמות: מנה רגילה, וזה מסומן', r.items[0].est && /הערכה: מנה של \d+ גרם/.test(r.items[0].note), r.items[0]); }
{ const r = X.parse('2 ביצים'); t('כמות שנכתבה לא מסומנת כניחוש', !r.items[0].est, r.items[0]); }
t('שגיאות כתיב', ['בטתה', 'קינואה', 'חביטה', 'פיטריות', 'מלפפונים', 'בננא'].map(q => got(q)[0]).every(c => c !== '?'), ['בטתה', 'קינואה', 'חביטה', 'פיטריות', 'מלפפונים', 'בננא'].map(got));
t('לא מנחשים אוכל ממשפט רגיל', ['אני שוקל 82 קילו', 'היום היה אימון קשה', 'מתי האימון הבא', 'תודה רבה'].every(q => !X.parse(q).items.some(x => x.food)), ['אני שוקל 82 קילו', 'היום היה אימון קשה', 'מתי האימון הבא', 'תודה רבה'].map(got));
t('וופל ו-וודקה: ו\' היא חלק מהמילה', /וופל/.test(got('וופל')) && !/^\?/.test(got('וודקה')), [got('וופל'), got('וודקה')]);
t('טקסט ריק, סימנים ומספרים בלבד לא מפילים', ['', '   ', ',,,', '200', '1/0 אורז', '½', 'ו', 'כוס', '🍕', 'עם', 'א'.repeat(600)].every(q => { try { X.parse(q); return true; } catch (e) { return false; } }));

/* ---------- מה שבודק חיצוני ותזונאית מצאו, ואסור שיחזור ---------- */
const kc = q => Math.round(X.total(X.parse(q).items).k), foods = q => X.parse(q).items.filter(x => x.food).map(x => x.food).join('+');
const near = (n, q, lo, hi) => t(n + ': ' + q.replace(/\n/g, ' / '), kc(q) >= lo && kc(q) <= hi, got(q) + ' = ' + kc(q));
[['סוכר נספר בכפיות', 'קפה עם 2 סוכר', 50, 100], ['סוכר נספר בכפיות', 'קפה עם כפית אחת סוכר', 45, 80], ['מספר אחרי היחידה', 'כף אחת מיונז', 80, 120], ['פיתה אחת, לא שלוש', '3 כדורי פלאפל בפיתה', 550, 800], ['מגש שלם', 'פיצה משפחתית', 2000, 2600], ['חצי ממגש', 'חצי פיצה', 1000, 1300],
  ['חלק מכיכר', 'חצי חלה', 500, 800], ['חלק מפרי שלם', 'רבע אבטיח', 200, 400], ['הגודל שעל הבקבוק', 'בקבוק קולה 1.5 ליטר', 600, 660], ['הגודל שעל השקית', 'שקית ביסלי 200 גרם', 900, 980], ['קופסאות כפול משקל', '2 פחיות טונה 80 גרם', 160, 210], ['כל אחת', '2 פיתות של 50 גרם', 250, 300],
  ['אחרי בישול', '200 גרם אורז אחרי בישול', 240, 280], ['לפני בישול', 'פסטה 80 גרם לפני בישול', 260, 310], ['יבש', '100 גרם עדשים יבשות', 330, 370], ['ביצים שכבר בפנים', 'שקשוקה מ-2 ביצים', 280, 380], ['שמן שכבר בפנים', 'חביתה בשמן זית', 200, 270], ['השמן נספר', 'כרובית מטוגנת', 130, 250],
  ['יחידה אחת', 'קציצה', 60, 140], ['יחידה אחת', 'תמר', 20, 90], ['שתייה בלי סוכר', 'פיוז טי זירו', 0, 10], ['שתייה בלי סוכר', 'XL ללא סוכר', 0, 20], ['טעם הוא לא מאכל', 'חטיף חלבון בטעם קרמל מלוח', 150, 300], ['קלוריות שנכתבו גוברות', 'חטיף חלבון 200 קק"ל 20 גרם חלבון', 190, 210],
  ['כריך ומילוי', 'כריך חזה עוף', 330, 480], ['רשימה בלי יחידות', '150 עוף 200 אורז 100 שעועית ירוקה', 550, 750], ['המשקל של העוף', '200 גרם עוף עם אורז', 550, 800], ['מנות', '2 מנות פלאפל', 1200, 1500], ['שיפודים', '2 שיפודים', 250, 400]].forEach(a => near(...a));
is('חזה עוף 250 גרם כוס אורז', 'חזה עוף בגריל 250 | אורז לבן מבושל ' + u('אורז לבן מבושל', 'c'));
is('חזה עוף ואורז, 200 גרם כל אחד', 'חזה עוף בגריל 200 | אורז לבן מבושל 200');
is('200 גרם אורז נראה לי', 'אורז לבן מבושל 200');
is('אורז 150 עוף 200 שמן 10', 'אורז לבן מבושל 150 | עוף שלם בתנור 200 | שמן קנולה 10');
['13:30 - חזה עוף 200 גרם', 'בשעה 13:30 חזה עוף 200 גרם', 'בשמונה וחצי חזה עוף 200 גרם', 'ארוחה 2: חזה עוף 200 גרם', 'ב-7 בערב 200 גרם חזה עוף'].forEach(q => is(q, 'חזה עוף בגריל 200'));
t('רשימה ממוספרת', foods('1. ביצים 2. לחם 3. סלט') === 'ביצה קשה+לחם לבן+סלט ישראלי' && X.parse('1. ביצים 2. לחם 3. סלט').items.every(x => x.grams < 250), got('1. ביצים 2. לחם 3. סלט'));
[['לא אכלתי לחם', ''], ['עוף ולא אורז', 'עוף שלם בתנור'], ['לא שתיתי קולה', ''], ['אכלתי סלט, לא אכלתי לחם', 'סלט ישראלי'], ['רציתי להזמין פיצה אבל אכלתי סלט', 'סלט ישראלי'], ['אכלתי סלט ולחם, תמחק את הלחם', 'סלט ישראלי'], ['אתמול אכלתי פיצה, לא, זה היה אתמול. היום סלט', 'סלט ישראלי']].forEach(a => t('לא נספר מה שלא נאכל: ' + a[0], foods(a[0]) === a[1], got(a[0])));
/* דיבור חופשי, מהמבחן העיוור */
[['ההזמנה והאכילה הן אותו אוכל', 'הזמנו פיצה עם החברים ואני אכלתי שלושה משולשים פיצה', 700, 1100], ['לא נגע', 'היה בעבודה עוגת גבינה אבל לא נגעתי בה, שתיתי קפוצ׳ינו', 60, 160], ['אכל חצי', 'הזמנתי פסטה בולונז ואכלתי חצי ממנה', 200, 400], ['המשקל הוא של הקציצה', 'המבורגר 200 גרם בלחמנייה', 650, 850], ['טווח', '2-3 ביצים', 150, 230],
  ['כף על כל פרוסה', 'שתי פרוסות לחם קל עם חמאת בוטנים כף על כל פרוסה', 240, 340], ['טעם הגלידה', 'גלידה שני כדורים בגביע אחד שוקולד ואחד פיסטוק', 200, 450], ['שייק עם נקודתיים', 'שייק: סקופ חלבון, בננה, 200 מל חלב', 270, 380], ['פרוסות פסטרמה', '3 פרוסות הודו', 30, 100], ['חלבונים בחביתה', 'חביתה מארבעה חלבונים וביצה אחת', 120, 230],
  ['תיקון של כמות', 'המבורגר 200 גרם בלחמניה עם סלט\nטעות שלי ההמבורגר היה 160', 550, 850], ['הכחשה נגמרת ב"אז"', 'לא היה לי כוח אז אכלתי שתי פרוסות לחם עם גבינה צהובה', 250, 400], ['שאלה לא נספרת', 'מותר לי בננה לפני אימון?', 0, 0], ['צעדים ואופניים', 'עשיתי 10,000 צעדים ו40 דק אופניים', 0, 0]].forEach(a => near(...a));
/* ביקורת עוינת: כל ניסוח שנתן מספר שגוי, עם הטווח הנכון */
[["חזה עוף 200 גרם בשמן זית", 380, 480],
  ["סלמון 200 גרם בחמאה ולימון", 420, 560],
  ["בטטה 200 גרם בשמן זית", 180, 330],
  ["חזה עוף 250 גרם ברוטב פסטו", 430, 580],
  ["חזה עוף 200 גרם בטחינה", 340, 480],
  ["חזה עוף 200 גרם בתיבול פפריקה", 325, 350],
  ["150-200 גרם חזה עוף", 250, 335],
  ["50-60 גרם שיבולת שועל", 190, 235],
  ["20-30 גרם גבינה צהובה", 70, 110],
  ["10-15 גרם חמאה", 70, 110],
  ["10-15 גרם שוקולד", 50, 85],
  ["150/200 גרם עוף", 350, 480],
  ["בין 150 ל200 גרם עוף", 350, 480],
  ["איזה 200 גרם עוף אולי 250", 470, 600],
  ["3 פרוסות לחם 80 קלוריות כל אחת", 238, 242],
  ["2 חטיפי חלבון 200 קלוריות כל אחד", 395, 405],
  ["2 פחיות בירה 150 קלוריות כל אחת", 298, 302],
  ["3 פרוסות לחם (כל פרוסה 40 קלוריות)", 118, 122],
  ["3 שניצלים 100 גרם כל אחד", 800, 900],
  ["בישלתי קילו עוף ואכלתי 200 גרם", 470, 480],
  ["הכנתי 500 גרם פסטה ואכלתי חצי", 385, 400],
  ["קניתי מארז 12 ביצים ואכלתי 3", 230, 240],
  ["הזמנתי פיצה משפחתית ואכלתי 3 משולשים", 800, 1000],
  ["פיצה משפחתית 2 משולשים", 550, 650],
  ["הזמנתי מגש פיצה, אכלתי שלוש חתיכות", 800, 1000],
  ["2 משולשים מפיצה משפחתית", 550, 650],
  ["חזה עוף 200 גרם באייר פרייר", 325, 335],
  ["חזה עוף 200 גרם נטו ואורז 150 גרם נטו", 520, 530],
  ["צ'יפס 200 גרם בנינג'ה", 600, 640],
  ["חזה 200 אורז 150 ברוקולי", 540, 600],
  ["200 גרם חזה ו150 אורז", 520, 530],
  ["בסביבות 9 אכלתי 3 ביצים", 230, 240],
  ["בסביבות 12 חזה עוף 200 גרם ואורז", 540, 590],
  ["13.30 שניצל ופירה", 540, 620],
  ["8.30 יוגורט", 85, 100],
  ["14.00 200 גרם חזה עוף", 325, 335],
  ["28.12 שניצל ופירה", 540, 620],
  ["התאמנתי שעה ואז אכלתי 3 ביצים", 230, 240],
  ["אחרי 5 קמ ריצה אכלתי 200 גרם עוף ואורז 150 גרם", 660, 690],
  ["בשעה שמונה אכלתי שתי ביצים", 150, 160],
  ["אכלתי 2 ביצים אחרי ריצה של 5 קמ", 150, 160],
  ["אחרי אימון כבד אכלתי 2 ביצים", 150, 160],
  ["היה לי אימון כבד היום", 0, 0],
  ["ארוחת צהריים כבדה, שניצל וצ'יפס", 700, 900],
  ["חזה עוף 150 גרם 45 גרם חלבון", 240, 255],
  ["חזה עוף 30 גרם חלבון", 240, 255],
  ["120 גרם חלבון סך הכל", 0, 0],
  ["דנונה פרו 25 גרם", 100, 220],
  ["משקה חלבון 25 גרם", 100, 260],
  ["מעדן חלבון 20 גרם", 100, 200],
  ["שייק חלבון 30 גרם", 100, 260],
  ["2 ביצים+1 חלבון", 160, 190],
  ["חביתה מ2 ביצים וחלבון אחד", 200, 270],
  ["ביצה אחת וחלבון אחד", 85, 105],
  ["2 מעדני חלבון", 300, 340],
  ["2 פרוסות לחם חלבון", 100, 180],
  ["לחם חלבון 2 פרוסות", 100, 180],
  ["סטייק כרובית", 40, 110],
  ["טונה סטייק 200", 240, 320],
  ["סטייק כבש", 350, 500],
  ["הפוך על שקדים", 60, 120],
  ["קפוצ'ינו שקדים", 60, 120],
  ["קפה הפוך על שיבולת שועל", 70, 150],
  ["1/4 עוף", 400, 460],
  ["1/2 עוף בגריל", 780, 900],
  ["2 רולים סושי סלמון אבוקדו", 600, 800],
  ["מגש סושי 24 יחידות", 900, 1100],
  ["רול טונה 8 יחידות", 280, 400],
  ["ניגירי סלמון 4", 160, 240],
  ["קובה סלק 3 יחידות", 300, 480],
  ["ויתרתי על הלחם ואכלתי סלט", 80, 100],
  ["הייתה עוגה ולא נגעתי בה", 0, 0],
  ["אשתי אכלה פיצה ואני אכלתי סלט", 80, 100],
  ["הכנתי לילדים פסטה ואכלתי יוגורט", 85, 100],
  ["שניצל וצ'יפס, השארתי חצי צ'יפס", 540, 620],
  ["אכלתי המבורגר אבל השארתי את הלחמנייה", 450, 740],
  ["לא היה לי זמן אכלתי בננה", 90, 105],
  ["לא היה לי כוח לבשל אז אכלתי פיתה עם חומוס", 340, 460],
  ["לא היה לחם אז אכלתי פריכיות", 50, 130],
  ["חצי מהפיצה", 1000, 1250],
  ["חצי מהאורז", 80, 140],
  ["אכלתי חצי מהשניצל", 160, 190],
  ["שתיתי חצי מהקולה", 50, 80],
  ["ביס מהשוקולד", 40, 110],
  ["המבורגר וצ'יפס, אכלתי חצי מהצ'יפס", 900, 1050],
  ["2 המבורגר ו2 צ'יפס", 2200, 2600],
  ["המבורגר וחצי צ'יפס", 900, 1050],
  ["2 חביתות", 440, 500],
  ["חצי שוקולד", 60, 300],
  ["שייק: בננה, חלב, חמאת בוטנים", 290, 340],
  ["כריך - לחם מלא, טונה, מיונז", 300, 420],
  ["פוקה: אורז, סלמון, אבוקדו", 550, 700],
  ["המבורגר: לחמנייה, קציצה 200 גרם, צ'דר", 600, 900],
  ["שייק בננה תמר חלב", 240, 310],
  ["שייק בננה תמרים וחלב", 240, 310],
  ["אכלתי בקלות 3 ביצים", 230, 240],
  ["רכבתי על אופניים ואכלתי בננה", 90, 105],
  ["כואבות לי הצלעות", 0, 0],
  ["הילד חלה אז אכלתי רק טוסט", 300, 400],
  ["גלידת בן אנד ג'ריס", 240, 340],
  ["פררו רושה 3", 180, 250],
  ["2 פיתות עם שווארמה", 1400, 1600],
  ["פיתה עם פלאפל חומוס וצ'יפס", 650, 1000],
  ["פיתה עם שניצל וצ'יפס", 700, 1000],
  ["שרפתי 450 קלוריות בריצה של 6 קילומטר", 0, 0],
  ["התאמנתי שעה ושרפתי 400 קלוריות", 0, 0],
  ["½ כוס קוואקר", 140, 200],
  ["2.5 כפות טחינה גולמית", 200, 240],
  ["1.5 כוסות פסטה מבושלת", 330, 380],
  ["3/4 כוס אורז מלא", 150, 175],
  ["חביתה מביצה אחת", 100, 130],
  ["שתיתי 2.5 ליטר מים", 0, 0],
  ["30/12 - 2 ביצים ולחם", 300, 330],
  ["יום שני 30.12: 2 ביצים", 150, 160],
  ["היום רק אימון חזה וגב", 0, 0],
  ["סטייק אנטריקוט 300 גרם עם צ'יפס", 1200, 1400],
  ["8 כוסות מים", 0, 0],
  ["ארוחת צהריים 600 קלוריות", 600, 600],
  ["יצאנו לפיצה ואכלתי 2 משולשים", 550, 650],
  ["בבוקר 2 ביצים, בצהריים שניצל, הייתה עוגה ולא נגעתי", 480, 530],
  ["הזמינו פיצה למשרד אכלתי 3 משולשים עם זיתים", 660, 1100],
  ["קניתי היום 2 קילו חזה עוף אורז ובטטות למיל פרפ של השבוע", 0, 0],
  ["אשתי לקחה סלמון ואני אנטריקוט", 500, 620],
  ["היה לי חשק להמבורגר וציפס אבל ויתרתי", 0, 0],
  ["סושי שני רולים אחד סלמון אבוקדו ואחד ספייסי טונה", 600, 850]].forEach(a => near('ביקורת', ...a));
is('שתי פרוסות לחם, לא סליחה, שלוש', 'לחם לבן ' + 3 * u('לחם לבן', 's'));
{ const say = ['חזרתי הביתה', 'אשתי בישלה', 'הלכתי לישון', 'כואבת לי הבטן', 'חמישי בערב', 'באמת', 'אכלתי מול הטלוויזיה', 'קניתי בשוק', 'אכלתי לאט', 'אולי', 'שמחה לעדכן', 'סט אחרון של סקוואט', 'רצתי 5 קילומטר', 'בוקר טוב', 'צילמתי סרטון', 'שיא אישי במכרע'];
  t('מילים רגילות לא הופכות לאוכל', say.every(q => !foods(q)), say.filter(foods).map(q => q + ' → ' + got(q))); }
{ /* כל מספר שנכתב חייב להופיע: במאכל, ב"לא הבנתי" או בהערה */
  const Q = ['2 בירות 500 מל', 'סלמון 300 גרם פרוסת לחם', 'קוטג 250 גרם 2 פריכיות ומלפפון', '2 פרוסות לחם כל אחת 30 גרם', 'אורז 200 גרם 300 גרם', '3 סטים 12 חזרות ואז 150 גרם עוף', 'יוגורט פרו 200 גרם 20 גרם חלבון', 'בקבוק מים 1.5 ליטר ושייק 330 מל', 'גבינה צהובה 15%', 'סלט 7 8 9'];
  const lost = Q.filter(q => { const r = X.parse(q), all = JSON.stringify([r.items.map(i => [i.note, i.grams, i.raw, i.qty, i.food]), r.left, r.notes]); return (q.match(/\d+(\.\d+)?/g) || []).some(n => !all.includes(n)); });
  t('שום מספר שנכתב לא נעלם', !lost.length, lost.map(q => q + ' → ' + got(q) + ' ' + JSON.stringify([X.parse(q).left, X.parse(q).notes]))); }
{ const bad = Object.keys(F).filter(k => !/^ארוחת|פיצה/.test(k)).flatMap(k => ['1 ' + k, k + ' אחד', '2 ' + k].map(q => [q, k])).filter(([q, k]) => { const x = X.parse(q).items[0]; return x && x.food && !F[x.food].u && x.grams > (q[0] === '2' ? 2 : 1) * Math.max(3 * F[x.food].m, 60) + 1; }); t('"1 X" אף פעם לא הופך לאריזה ענקית', !bad.length, bad.slice(0, 12).map(b => b[0] + ' → ' + got(b[0]))); }
{ const s = 'היום קמתי מאוחר והלכתי לעבודה ואז דיברתי עם המאמן שלי על התוכנית החדשה והוא אמר שצריך לישון יותר '.repeat(30), t0 = Date.now(); X.parse(s); t('3,000 תווים מחושבים מהר', Date.now() - t0 < 400, Date.now() - t0); }

/* ---------- הנתונים ---------- */
{ const bad = Object.keys(D.X).filter(k => { const v = D.X[k]; return v.length !== 4 || v.some(n => !(n >= 0)) || v[1] + v[2] + v[3] > 101; }); t('ערכי המאכלים תקינים', !bad.length, bad);
  const off = Object.keys(D.X).filter(k => { const v = D.X[k], c = 4 * v[1] + 4 * v[2] + 9 * v[3]; return v[0] > 40 && Math.abs(v[0] - c) / v[0] > 0.2 && !/בירה|יין|חריף|אפרול|קוקטייל|ליקר|סיידר|ערק|קאווה|מרטיני|מוחיטו|אלכוהול/.test(k); }); t('הקלוריות מתאימות לחלבון, לפחמימות ולשומן', !off.length, off);
  t('לכל מוצר יש מנה רגילה', Object.keys(DB).concat(Object.keys(D.X)).every(k => D.P[k] && /(^| )m\d/.test(D.P[k][0])), Object.keys(DB).concat(Object.keys(D.X)).filter(k => !(D.P[k] && /(^| )m\d/.test(D.P[k][0]))));
  const own = {}, two = []; Object.keys(D.P).forEach(k => D.P[k][1].split('|').forEach(a => { if (!a) return; if ((own[a] && own[a] !== k) || (F[a] && a !== k)) two.push(a); own[a] = k; })); t('שם יומיומי שייך למאכל אחד', !two.length, two);
  t('אף מאכל חדש לא דורס מוצר מהספרייה', !Object.keys(D.X).some(k => DB[k]));
  const over = new Set(Object.keys(D.P).flatMap(k => D.P[k][1].split('|')).filter(a => a[0] === '!').map(a => a.slice(1)));     // שורות שמחזיקות ערכים של נא, והוחלפו בכוונה
  const lost = Object.keys(F).filter(k => { if (D.P[k] && over.has(k)) return false; const m = / עם | ב(פיתה|לאפה|בגט|לחמנייה)/.test(k), r = X.parse(m ? k : '100 גרם ' + k).items; return !(r.length === 1 && r[0].food === k && (m || r[0].grams === 100)); }); t('כל שם מלא של מוצר מזוהה כמו שהוא', !lost.length, lost.map(k => k + ' → ' + got('100 גרם ' + k))); }

/* ---------- המסך ---------- */
const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const SHOT = process.env.EB_SHOTS || '';
const TR = { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} }, program: { days: [{ name: 'A', exercises: [{ name: 'לחיצת חזה במוט' }] }] }, meals: [], meals_self: [], exercises_self: [], files: [] };
async function openFood(p) {
  await p.waitForSelector('.category-tile'); await p.waitForTimeout(700);
  await p.evaluate(() => { [...document.querySelectorAll('.category-tile')].find(e => /תזונה|אוכל|תפריט/.test(e.innerText)).click(); });
  await p.waitForSelector('[data-tx]');
}
async function visit(b, width) {
  const c = await b.newContext({ viewport: { width: width || 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); p.setDefaultTimeout(10000); const errs = [], sent = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase\.co/, async rt => {
    const url = rt.request().url(), body = rt.request().postData() || ''; sent.push(url + ' ' + body);
    const J = (o, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (url.includes('/functions/v1/meal-photo')) return J({ code: 'NOT_FOUND' }, 404);
    const f = (url.split('/rpc/')[1] || '').split('?')[0];
    if (f === 'trainee_program') return J([TR]);
    if (f === 'trainee_extras') return J([{ logs: [], weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } } }]);
    J(f === 'trainee_save_state' ? true : null);
  });
  await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-meal-text');
  await openFood(p);
  return { c, p, errs, sent };
}
const day = p => p.evaluate(() => { const k = Object.keys(localStorage).find(k => /foodLog/.test(localStorage.getItem(k))); return k ? Object.values(JSON.parse(localStorage.getItem(k)).foodLog || {}).flat() : []; });

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  await Promise.all([
    (async () => {
      const { c, p, errs, sent } = await visit(b), box = p.locator('[data-tx]'), rows = p.locator('[data-tx-line]');
      await box.scrollIntoViewIfNeeded(); if (SHOT) await p.screenshot({ path: SHOT + '/tx1.png' });
      await p.click('[data-tx] .btn'); t('לחיצה בלי טקסט אומרת מה לעשות', /קודם כותבים/.test(await box.innerText()));
      await p.fill('#tx_in', 'היום היה אימון קשה'); await p.click('[data-tx] .btn'); t('משפט בלי אוכל: הסבר, והטקסט נשאר לתיקון', /לא מצאתי|לא נספר/.test(await box.innerText()));
      await p.evaluate(() => EBMealText.reset());
      await p.fill('#tx_in', '150 גרם חזה עוף, כוס אורז וסלט ישראלי, 200 גרם שמבלולה'); await p.press('#tx_in', 'Enter');
      t('ארבע שורות, והמאכל הלא מוכר מסומן', await rows.count() === 4 && /״שמבלולה״ לא נספר/.test(await box.innerText()), await box.innerText());
      if (SHOT) { await p.locator('[data-tx-list]').scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOT + '/tx2.png', fullPage: false }); }
      const k = async () => +(/(\d+) קק/.exec(await p.innerText('[data-tx-total]')) || [])[1], k0 = await k();
      await p.locator('[data-tx] input[type=number]').first().fill('300');
      t('תיקון גרמים מעדכן את הסכום בלי לצייר מחדש', Math.abs(await k() - k0 - 150 * DB['חזה עוף בגריל'][0] / 100) < 2 && await p.evaluate(() => document.activeElement.type === 'number'), [k0, await k()]);
      await p.locator('[data-tx] input[type=number]').nth(3).fill('90'); t('קלוריות ידניות למאכל לא מוכר נספרות', Math.abs(await k() - k0 - 150 * DB['חזה עוף בגריל'][0] / 100 - 90) < 2 && !/לא נספר/.test(await p.innerText('[data-tx-miss]')));
      const opts = await p.locator('[data-tx] select').nth(1).locator('option').allInnerTexts(); t('אפשר להחליף לאורז אחר', opts.some(o => /אורז מלא/.test(o)), opts);
      await p.locator('[data-tx] select').nth(1).selectOption('אורז מלא מבושל'); t('ההחלפה משנה את המאכל ושומרת את הכמות שנכתבה', await p.locator('[data-tx] select').nth(1).inputValue() === 'אורז מלא מבושל' && +await p.locator('[data-tx] input[type=number]').nth(1).inputValue() === Math.round(u('אורז מלא מבושל', 'c')), await p.locator('[data-tx] input[type=number]').nth(1).inputValue());
      t('הפוקוס נשאר על השורה שהוחלפה, ואפשר לחזור לבחירה הקודמת', await p.evaluate(() => document.activeElement.dataset.txSel === '1') && (await p.locator('[data-tx] select').nth(1).locator('option').allInnerTexts())[1] === 'אורז לבן מבושל');
      await p.locator('[data-tx] select').nth(1).selectOption('אורז לבן מבושל'); t('חזרה מחזירה בדיוק את הכמות', +await p.locator('[data-tx] input[type=number]').nth(1).inputValue() === u('אורז לבן מבושל', 'c'));
      t('למאכל לא מוכר נשמרת הכמות שנכתבה', /כתבת: 200 גרם/.test(await p.innerText('[data-tx-note="3"]')), await p.innerText('[data-tx-note="3"]'));
      await p.fill('#tx_in', 'כף טחינה'); await p.click('[data-tx] .btn'); t('אפשר להוסיף עוד, ומה שתוקן נשאר', await rows.count() === 5 && await p.locator('[data-tx] input[type=number]').first().inputValue() === '300');
      await p.locator('[data-tx] button[aria-label^="להוריד"]').nth(2).click(); t('הורדת שורה', await rows.count() === 4);
      t('לפני "אכלתי" כלום לא נרשם', (await day(p)).length === 0);
      await p.fill('#tx_in', 'תפוח'); await p.click('text=אכלתי, להוסיף להיום');
      const near_ = async () => p.evaluate(() => { const e = document.querySelector('[data-tx-ask]'), q = e.getBoundingClientRect(); return e.innerText.length > 10 && q.top >= 0 && q.bottom <= innerHeight; });
      t('ההודעה "עוד לא נשמר" מופיעה ליד הכפתור, בתוך המסך', await near_());
      t('מה שנשאר כתוב בתיבה לא נמחק בשמירה: נכנס לרשימה ומחכה לאישור', await rows.count() === 5 && (await day(p)).length === 0 && /לוחצים שוב/.test(await box.innerText()), await box.innerText());
      await p.fill('#tx_in', 'גם סלט'); await p.reload(); await openFood(p);
      t('טעינה מחדש של הדף לא מוחקת את מה שנכתב ואת הרשימה', await rows.count() === 5 && await p.inputValue('#tx_in') === 'גם סלט' && await p.locator('[data-tx] input[type=number]').first().inputValue() === '300', await rows.count());
      await p.fill('#tx_in', 'היה אימון קשה'); await p.click('text=אכלתי, להוסיף להיום');
      t('טקסט שאינו אוכל: מוסבר ליד הכפתור, ועוד לא נשמר', /לחיצה נוספת/.test(await p.innerText('[data-tx-ask]')) && await near_() && (await day(p)).length === 0, [await p.innerText('[data-tx-ask]'), await p.evaluate(() => { const q = document.querySelector('[data-tx-ask]').getBoundingClientRect(); return [q.top, q.bottom, innerHeight]; }), (await day(p)).length]);
      const sum = await k(); await p.click('text=אכלתי, להוסיף להיום'); const L = await day(p);
      t('נרשם פעם אחת, עם הסכום והמאקרו', L.length === 1 && Math.abs(L[0].k - sum) <= 1 && L[0].p > 50 && L[0].c > 0 && L[0].f > 0 && /חזה עוף/.test(L[0].name), L);
      t('הסכום היומי התעדכן והתיבה התפנתה', (await p.innerText('.category-dialog-body')).includes(String(L[0].k)) && await rows.count() === 0 && await p.inputValue('#tx_in') === '');
      await p.waitForTimeout(1500);
      t('הטקסט לא נשלח לשום שירות זיהוי, ורק הרישום נשמר', !sent.some(x => /functions\/v1/.test(x) && /חזה עוף|שמבלולה/.test(x)) && !errs.length, errs);
      await c.close();
    })(),
    (async () => {
      const { c, p, errs } = await visit(b, 320), box = p.locator('[data-tx]');
      await p.fill('#tx_in', 'עוף <img src=x onerror=alert(1)>, 2 ביצים, המבורגר בלחמנייה, קפה בלי סוכר'); await p.click('[data-tx] .btn');
      t('HTML בתוך הטקסט מוצג כטקסט', await p.locator('[data-tx] img').count() === 0 && !errs.length, errs);
      const over = await p.evaluate(() => { const r = document.querySelector('[data-tx]').getBoundingClientRect(); return [...document.querySelectorAll('[data-tx] *')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.left < r.left - 1 || q.right > r.right + 1); }).map(e => e.outerHTML.slice(0, 80)); });
      t('ברוחב 320 כלום לא נחתך', !over.length, over); if (SHOT) { await box.scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOT + '/tx3.png' }); }
      const small = await p.evaluate(() => [...document.querySelectorAll('[data-tx] textarea,[data-tx] input')].filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).length); t('שדות של 16px — האייפון לא קופץ לזום', small === 0, small);
      await p.fill('#tx_in', 'תפוח'); await p.evaluate(() => { document.querySelector('[data-qf="n"]').closest('details').open = true; });
      await p.fill('[data-qf="n"]', 'פיצה'); await p.fill('[data-qf="k"]', '300'); await p.click('[data-qfadd]'); await p.waitForTimeout(200);
      t('רישום ידני ליד לא מוחק את מה שנכתב', await p.inputValue('#tx_in') === 'תפוח' && await p.locator('[data-tx-line]').count() >= 4);
      await p.fill('#tx_in', 'תפוח, '.repeat(700)); await p.click('[data-tx] .btn');
      t('טקסט ארוך לא נחתך בשקט: ההמשך נשאר בתיבה', (await p.inputValue('#tx_in')).length > 500 && /ההמשך נשאר/.test(await p.innerText('[data-tx]'))); await p.fill('#tx_in', '');
      await p.click('[data-tx] >> text=ניקוי'); t('ניקוי', await p.locator('[data-tx-line]').count() === 0 && (await day(p)).length === 1);
      await c.close();
    })()
  ]);
  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
