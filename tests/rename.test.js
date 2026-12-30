/* איחוד שמות התרגילים (דצמבר 2026): תנועה + מנח + ציוד, כינוי בסוגריים.

   מה שאסור שיישבר: תוכנית קיימת של מתאמן נשארת עם השם הישן.
   1. לכל שם ישן — אותה הדמיה בדיוק כמו לשם החדש.
   2. סרטון של המאמן נמצא בשני הכיוונים (ישן ↔ חדש).
   3. החיפוש מוצא את התרגיל גם לפי השם הישן.
   4. מזהי התרגילים (e0, e1...) לא זזו — מתאמנים שומרים אותם. */
const fs = require('fs');
global.window = {};
global.performance = { now: () => 0 };
for (const f of ['find.js', 'exercise-library.js', 'anim.js', 'video.js']) eval(fs.readFileSync(__dirname + '/../' + f, 'utf8'));
const X = window.EBEx, A = window.EBAnim, V = window.EBVideo;

let pass = 0, fail = 0;
function t(name, ok, info) { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : '  → ' + (info || ''))); }
const J = x => JSON.stringify(x);
const olds = Object.keys(X.RENAMED);

console.log('=== הטבלה ===');
t('יש שמות שהוחלפו', olds.length >= 140, olds.length);
t('כל שם חדש קיים בספרייה', olds.every(o => X.ALL.some(x => x.n === X.RENAMED[o])), olds.filter(o => !X.ALL.some(x => x.n === X.RENAMED[o])).join(' | '));
t('אף שם ישן לא נשאר בספרייה', !olds.some(o => X.ALL.some(x => x.n === o)));
t('אין שני תרגילים באותו שם', new Set(X.ALL.map(x => x.n)).size === X.ALL.length);
/* המזהה הוא מקום השורה בטבלה. תרגיל מוסתר חסר ב-ALL אבל שומר על מקומו,
   ולכן בודקים עוגנים קבועים לאורך הטבלה ולא מספור רצוף */
const ANCHOR = { e0: 'לחיצת חזה במוט', e15: 'שכיבות סמיכה', e100: 'פשיטת ברך במכונה', e295: 'עמידת ידיים על קיר', e305: 'מתיחת כופפי ירך בלאנג׳ נמוך', e440: 'לאנג׳ בסמית׳', e607: 'מתח L-sit', e866: 'סיבוב היילו עם פלטה' };
t('המזהים לא זזו', Object.keys(ANCHOR).every(id => X.byId(id) && X.byId(id).n === ANCHOR[id]) && X.ALL.every((x, i) => !i || +x.id.slice(1) > +X.ALL[i - 1].id.slice(1)), Object.keys(ANCHOR).filter(id => !X.byId(id) || X.byId(id).n !== ANCHOR[id]).join());
t('תרגיל מוסתר לא ברשימה ונמצא לפי שם', !X.ALL.some(x => x.n === 'עמידת ידיים על קיר') && X.byName('עמידת ידיים על קיר').id === 'e295');

console.log('=== השיטה: ציוד בשם ===');
const SAY = { bar: /מוט|לנדמיין/, db: /משקול/, kb: /קטלבל/, cable: /כבל|פולי/, trx: /רצועות|TRX/ };
const mute = X.ALL.filter(x => SAY[x.e] && !SAY[x.e].test(x.n)).map(x => x.n);
t('מוט / משקולות / קטלבל / כבל / רצועות — כתובים בשם', mute.length === 0, mute.join(' | '));
t('כפיפת מרפקים בשיפוע: משקולות וקטלבל', !!X.byName('כפיפת מרפקים בשיפוע במשקולות') && !!X.byName('כפיפת מרפקים בשיפוע בקטלבל'));
t('קטלבל בשיפוע מצויר בשיפוע עם קטלבל', J(A.classify('כפיפת מרפקים בשיפוע בקטלבל')) === J({ p: 'curl', v: 'incline', e: 'kb', m: 'biceps' }), J(A.classify('כפיפת מרפקים בשיפוע בקטלבל')));

console.log('=== שם ישן = אותה הדמיה ===');
const diff = olds.filter(o => { const x = X.byName(o); return J(A.classify(o, x.m, x.e)) !== J(A.classify(x.n, x.m, x.e)); });
t('עם פרטי הספרייה', diff.length === 0, diff.join(' | '));
const bare = olds.filter(o => { const a = A.classify(o), b = A.classify(X.RENAMED[o]); return !a || !b || a.p !== b.p || a.v !== b.v || a.e !== b.e; });
t('שם בלבד, כמו בתוכנית של מתאמן', bare.length === 0, bare.join(' | '));
t('פטישים — אחיזת פטיש', (A.classify('פטישים') || {}).p === 'curl' && X.byName('פטישים').n === 'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)');
t('קיקבק — פשיטת מרפק לאחור, לא פולי', (A.classify('פשיטת מרפק לאחור במשקולות (קיקבק)') || {}).p === 'kickback');
t('צרפתי בכבל — בשכיבה, לא פולי', (A.classify('פשיטת מרפק בשכיבה בכבל (צרפתי)') || {}).p === 'skull');

console.log('=== סרטונים בשני הכיוונים ===');
t('סרטון על שם ישן, תרגיל בשם חדש', J(V.resolve({ name: 'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)' }, { 'פטישים': { url: 'u1' } })) === J({ url: 'u1', own: false }));
t('סרטון על שם חדש, תוכנית בשם ישן', J(V.resolve({ name: ' פטישים ' }, { 'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)': { url: 'u2' } })) === J({ url: 'u2', own: false }));
t('שם אחר לא מקבל', V.resolve({ name: 'זוטמן' }, { 'פטישים': { url: 'u1' } }) === null);

console.log('=== חיפוש ===');
for (const q of ['פטישים', 'קיקבק', 'זוטמן', 'גובלט סקוואט', 'כפיפה בשיפוע'])
  t('"' + q + '" מוצא את התרגיל', X.search(q).slice(0, 6).some(x => x.n === X.current(q) || X.oldName(x.n) === q), X.search(q).slice(0, 3).map(x => x.n).join(' | '));
t('"צרפתי" מוצא פשיטת מרפק בשכיבה', /^פשיטת מרפק בשכיבה.*\(צרפתי\)$/.test((X.search('צרפתי')[0] || {}).n || ''));

console.log('\n' + (fail ? fail + ' נכשלו' : 'הכל עבר') + '  |  עברו: ' + pass);
process.exit(fail ? 1 : 0);
