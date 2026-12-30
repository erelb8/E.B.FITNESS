/* ההדמיה חייבת להתאים למה שכתוב בשם (30.12.2026).

   "כפיפת מרפקים מעל הראש בכבל" הוצגה כפשיטה — התנועה ההפוכה. "פשיטת מרפק
   בשיפוע במוט" הוצגה בעמידה מול כבל. הבדיקה מודדת את הגוף שמצויר בפועל
   (ולא את שם התבנית) מול מילות התנוחה והציוד שבשם, לכל הספרייה. */
const fs = require('fs');
global.window = {}; global.performance = { now: () => 0 };
for (const f of ['find.js', 'exercise-library.js', 'anim.js']) eval(fs.readFileSync(__dirname + '/../' + f, 'utf8'));
const X = window.EBEx, A = window.EBAnim;
let pass = 0, fail = 0;
function t(name, bad) { const ok = !bad.length; ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : '  → ' + bad.join(' | '))); }
const sig = n => { const c = A.classify(n); return c ? [c.p, c.v || '', c.e].join(':') : ''; };

console.log('=== כפיפה מול פשיטה, בכל תנוחה וציוד ===');
const pos = ['', ' בישיבה', ' בשכיבה', ' בשיפוע', ' מעל הראש', ' מעל הראש בישיבה', ' מעל הראש בשיפוע'], eq = [' במוט', ' עם מוט', ' במוט EZ', ' במשקולות', ' בכבל', ' בקטלבל', ' בגומייה', ''];
const combos = w => [].concat(...pos.map(p => eq.map(e => w + p + e)));
t('כפיפת מרפק — תמיד כפיפה', [].concat(combos('כפיפת מרפק'), combos('כפיפת מרפקים')).filter(n => !/^curl:/.test(sig(n))));
t('פשיטת מרפק — תמיד פשיטה', [].concat(combos('פשיטת מרפק'), combos('פשיטת מרפקים')).filter(n => !/^(ohext|skull|pushdown):/.test(sig(n))));
t('מוט או משקולת — בלי כבל דמיוני', [].concat(combos('כפיפת מרפקים'), combos('פשיטת מרפק')).filter(n => /מוט|משקול|קטלבל/.test(n) && /cable/.test(A._build(A.classify(n), n).hold || '')));

function body(n) {
  const s = A._build(A.classify(n), n), r = s.res, tq = r.map(k => Math.abs(k.torso || 0)), hy = r.map(k => -k.hip[1]);
  return { s: s, tmin: Math.min(...tq), tmax: Math.max(...tq), low: Math.min(...hy), hold: s.hold || '' };
}
const NODEMO = /קפיצה לרוחק/, all = X.ALL.map(x => x.n).filter(n => !NODEMO.test(n));
const names = all.concat(combos('כפיפת מרפקים'), combos('פשיטת מרפק'));
const B = {}; names.forEach(n => { B[n] = body(n); });
/* חריגים שנבדקו בעין: שכיבת סמיכה נמדדת אחרת, סומו רחב הוא עמידה, ותנועות שמתחילות נמוך */
const pick = (re, bad, skip) => names.filter(n => re.test(n) && !(skip && skip.test(n)) && bad(B[n], n));
console.log('=== התנוחה שבשם היא זו שמצוירת ===');
t('בישיבה — לא עומדים', pick(/בישיבה/, b => b.low > 100));
t('בשכיבה — שוכבים', pick(/בשכיבה/, b => b.tmin < 50));
t('בכריעה — לא עומדים', pick(/בכריעה/, b => b.low > 100));
t('בשיפוע — לא זקוף ולא שטוח', pick(/בשיפוע(?! שלילי)/, b => b.tmin < 15 || Math.abs(b.tmax - 90) < 3, /הליכ|ריצ|מכונה|הרחקות צד/));
t('בשיפוע שלילי — הראש נמוך מהאגן', pick(/שיפוע שלילי/, b => b.tmax < 92, /הרמות רגליים|שכיבות סמיכה|פרפר.*בכבלים/));
console.log('=== הציוד שבשם מצויר ===');
/* ציוד אחר מזה שכתוב בשם — אסור; במשפחת המרפק הציוד עצמו חייב להופיע */
const elbow = /^(כפיפת|פשיטת) מרפק/, other = { db: /plate|cable|latbar|band|smith/, kb: /plate|cable|latbar|band/, bar: /cable|latbar|band|^hand|hdb/, cable: /plate|band|^hand|hdb/, band: /plate|cable|latbar|^hand|hdb/ };
const needs = { db: /hand|db|x3/, kb: /kb|x3/, bar: /plate/, cable: /cable|x3/, band: /band/ };
function gear(k, re, skip) { return names.filter(n => re.test(n) && !(skip && skip.test(n)) && (other[k].test(B[n].hold) || (elbow.test(n) && !/מגבת/.test(n) && !B[n].s.mach && !needs[k].test(B[n].hold)))).map(n => n + ' [' + sig(n) + ' ' + B[n].hold + ']'); }
t('משקולת', gear('db', /משקול/, /גומי|מוט|כבל/));
t('קטלבל', gear('kb', /קטלבל/, /הילו/));
t('מוט', gear('bar', /(במוט|עם מוט)(?! ישר)/, /מתח|תלי|פולי|כבל|לנדמיין/));
t('כבל', gear('cable', /כבל/, /מתח/));
t('גומייה', gear('band', /גומי/, /מתח|משקול|מוט/));

console.log('=== השם שמוצג ===');
t('שם ישן מוצג בשם החדש', Object.keys(X.RENAMED).filter(o => X.show(o) !== X.RENAMED[o]));
t('שם שלא מוכר נשאר כמו שהוא', ['התרגיל המיוחד של דנה', 'סקוואט'].filter(n => X.show(n) !== n));
t('תיקון כתיב לא מחליף תרגיל', Object.keys(X.SAY).filter(k => { const a = A.classify(k), b = A.classify(X.SAY[k]); return !a || !b || a.p !== b.p || a.v !== b.v; }));
console.log('\n' + (fail ? fail + ' נכשלו' : 'הכל עבר') + '  |  עברו: ' + pass);
process.exit(fail ? 1 : 0);
