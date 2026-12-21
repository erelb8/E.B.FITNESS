/* חיפוש וסינון בשתי הספריות (find.js, EBEx.search, EBLib.find).

   מה שנשבר כאן בעבר ולכן נבדק: חיפוש במילים שהמאמן באמת מקליד
   ("ביספס", "ישבן", "סקווט", "מתח רחב") החזיר אפס תוצאות, כי החיפוש
   היה indexOf על השם המדויק. */
const fs = require('fs');
global.window = {};
for (const f of ['find.js', 'exercise-library.js', 'meal-library.js', 'meal-extra.js'])
  eval(fs.readFileSync(__dirname + '/../' + f, 'utf8'));
const E = global.window.EBEx, L = global.window.EBLib, F = global.window.EBFind;

let pass = 0, fail = 0;
function t(name, ok, info) { ok ? pass++ : fail++; if (!ok) console.log('FAIL  ' + name + (info ? '\n      ' + info : '')); }
const ex = q => E.search(q, 'all', 'all');
const names = (q, n) => ex(q).slice(0, n || 5).map(x => x.n);
const first = q => (ex(q)[0] || {}).n || '';

console.log('=== תרגילים: כתיב וכינויים ===');
t('בלי חיפוש — כל הספרייה, באותו סדר', ex('').length === E.count && ex('')[7].id === 'e7');
t('"ביספס" מוצא יד קדמית', ex('ביספס').length >= 30 && ex('ביספס').every(x => x.m === 'biceps' || /ביספס/.test(x.n)), ex('ביספס').length);
t('"ישבן" מוצא עכוז', ex('ישבן').length >= 50);
t('"סקווט" מוצא סקוואט, והסקוואט ראשון', /^סקוואט/.test(first('סקווט')), first('סקווט'));
t('"סקוט" נשאר ספסל הסקוט בלבד', ex('סקוט').length < 10 && ex('סקוט').every(x => /סקוט/.test(x.n)), names('סקוט').join(' | '));
t('"היפ טראסט" מוצא היפ ת׳רסט', /^היפ ת׳רסט/.test(first('היפ טראסט')), first('היפ טראסט'));
t('"בנץ׳" מוצא לחיצת חזה', /^לחיצת חזה/.test(first('בנץ׳')), first('בנץ׳'));
t('"מכרעים" מוצא לאנג׳', /לאנג׳/.test(first('מכרעים')), first('מכרעים'));
/* שמות כמו שמאמן כותב בתוכנית — מהם נבחר השריר ל"החלפת תרגיל" */
t('"פשיטת ברכיים במכונה" מוצא פשיטת ברך', first('פשיטת ברכיים במכונה') === 'פשיטת ברך במכונה', first('פשיטת ברכיים במכונה'));
t('"כפיפת ברכיים" מוצא כפיפת ברך', /^כפיפת ברך/.test(first('כפיפת ברכיים')), first('כפיפת ברכיים'));
t('"לחיצת חזה עם מוט בשיפוע" — "עם" לא מסנן', /^לחיצת חזה בשיפוע/.test(first('לחיצת חזה עם מוט בשיפוע')), first('לחיצת חזה עם מוט בשיפוע'));
t('"חתירה במוט" נשארת חתירה במוט', /^חתירה במוט/.test(first('חתירה במוט')), first('חתירה במוט'));
t('"מתח" לא הופך ל"תח"', ex('מתח').length < 60 && /^מתח/.test(first('מתח')), ex('מתח').length);
t('"squat" באנגלית', /סקוואט/.test(first('squat')), first('squat'));
t('"גומיה" בלי יו״ד כפולה', ex('גומיה').length >= 40);
t('"פול אובר" בשתי מילים', /^פולאובר/.test(first('פול אובר')), first('פול אובר'));

console.log('=== תרגילים: כמה מילים ===');
t('"לחיצת חזה משקולות"', first('לחיצת חזה משקולות') === 'לחיצת חזה במשקולות', first('לחיצת חזה משקולות'));
t('"מתח רחב"', first('מתח רחב') === 'מתח אחיזה רחבה', first('מתח רחב'));
t('"פלאנק צד" מוצא פלאנק צידי', /^פלאנק צידי/.test(first('פלאנק צד')), first('פלאנק צד'));
t('"בטן כבלים" — שריר + ציוד', ex('בטן כבלים').length > 0 && ex('בטן כבלים').every(x => x.e === 'cable' || /כבל/.test(x.n)), names('בטן כבלים').join(' | '));
t('"כתפיים משקולות" פותח בלחיצת כתפיים', /^לחיצת כתפיים במשקולות/.test(first('כתפיים משקולות')), first('כתפיים משקולות'));
t('כל המילים חייבות להתאים', ex('סקוואט xyz').length === 0);
t('שטויות — אפס', ex('xyzxyz').length === 0);

console.log('=== תרגילים: דירוג ורעש ===');
t('"חזה" פותח בלחיצת חזה', /^לחיצת חזה/.test(first('חזה')), first('חזה'));
t('"גב" לא מביא "גובלט" או "גבוה" לראש', ex('גב').slice(0, 20).every(x => /(^| |ל|ה)גב( |$)/.test(x.n) || x.m === 'back'), names('גב', 6).join(' | '));
t('"משקולות" לא מביא כל "משקל גוף"', ex('משקולות').every(x => x.e !== 'bw' || /משקול/.test(x.n + x.note)), ex('משקולות').length);
t('"דדליפט" פותח בדדליפט', /^דדליפט/.test(first('דדליפט')), first('דדליפט'));
t('הסינון לפי שריר נשאר', E.search('משקולות', 'chest', 'all').every(x => x.m === 'chest'));
t('הסינון לפי ציוד נשאר', E.search('חזה', 'all', 'db').every(x => x.e === 'db'));
t('הסינון לפי מקום נשאר', E.search('', 'all', 'all', 'home').every(x => E.fitsPlace(x, 'home')));

console.log('=== ארוחות: חיפוש ===');
const ml = (q, o) => L.find(q, o);
t('בלי חיפוש — רק כשר ובלי חלקים', ml('').length > 500 && ml('').every(m => !m.section && L.kosherOf(m) === 'ok'));
t('"עוף אורז" — שני המרכיבים בכל תוצאה', ml('עוף אורז').length >= 10 && ml('עוף אורז').every(m => {
  const all = m.name + ' ' + m.items.map(p => p[0]).join(' '); return /עוף/.test(all) && /אורז/.test(all); }), ml('עוף אורז').length);
t('שם לפני מרכיב', /טונה/.test(ml('טונה')[0].name), ml('טונה')[0].name);
t('"קוטג" בלי גרש', ml('קוטג').length >= 20);
t('חלק (דיאטה) חי רק בחלק שלו', ml('', { section: 'keto' }).length > 0 && ml('', { section: 'keto' }).every(m => m.section === 'keto'));
t('לא כשר — רק בקטגוריה שלו', ml('', { nonkosher: true }).length > 0 && ml('', { nonkosher: true }).every(m => L.kosherOf(m) !== 'ok'));

console.log('=== ארוחות: סינון ומיון ===');
const kc = k => ml('', { kcal: k });
t('עד 300 קק״ל', kc('a').length > 0 && kc('a').every(m => L.totals(m).k < 300));
t('300–500', kc('b').every(m => L.totals(m).k >= 300 && L.totals(m).k < 500));
t('700+', kc('d').every(m => L.totals(m).k >= 700));
t('הטווחים מכסים את כל הספרייה', kc('a').length + kc('b').length + kc('c').length + kc('d').length === ml('').length);
const hp = ml('', { hp: true });
t('עתיר חלבון: 25 גרם ו-28% מהקלוריות', hp.length > 50 && hp.every(m => { const x = L.totals(m); return x.p >= 25 && x.p * 4 >= x.k * 0.28; }), hp.length);
const sp = ml('', { sort: 'p' }).map(m => L.totals(m).p);
t('מיון לפי חלבון — יורד', sp.every((v, i) => !i || sp[i - 1] >= v));
const sk = ml('', { sort: 'k' }).map(m => L.totals(m).k);
t('מיון לפי קלוריות — עולה', sk.every((v, i) => !i || sk[i - 1] <= v));
t('סוג + קלוריות + חלבון יחד', ml('', { type: 'breakfast', kcal: 'b', hp: true }).every(m => m.type === 'breakfast' && L.isHiProtein(m)));
t('המיון לא משנה את הספרייה עצמה', L.MEALS[0].id === 'il1');

console.log('=== מוצרים בודדים ===');
t('"קוטג 5" מוצא קוטג׳ 5%', Object.keys(L.DB).some(n => /קוטג׳/.test(n) && F.has(n, 'קוטג')), '');
t('כל המילים', F.has('חזה עוף בגריל', 'עוף חזה') && !F.has('חזה עוף בגריל', 'עוף הודו'));

console.log('\n' + (fail ? 'נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
process.exit(fail ? 1 : 0);
