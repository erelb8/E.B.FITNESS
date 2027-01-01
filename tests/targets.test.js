/* בדיקות ליעדים היומיים.

   הנקודה הרגישה: יעד ליום מסוים גובר על הבסיס רק בשדות שמולאו.
   מי שקבע קלוריות גבוהות ליום רגליים אמור להמשיך לקבל את החלבון
   המחושב, ולא אפס. */
const fs = require('fs');
global.window = {};
eval(fs.readFileSync(__dirname + '/../targets.js', 'utf8'));
const T = global.window.EBTargets;

let pass = 0, fail = 0;
function t(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log('FAIL  ' + name + '\n      got=' + JSON.stringify(got) + '  want=' + JSON.stringify(want));
}

const BASE = { targets: { kcal: 2000, protein: 150, carbs: 200, fat: 60, water: 3 } };

/* ---------- יום בשבוע ---------- */
console.log('=== יום בשבוע ===');
t('ראשון',                T.weekdayOf('2026-09-13'), 0);
t('שבת',                  T.weekdayOf('2026-09-12'), 6);
t('שם היום',              T.dayName(2), 'שלישי');
/* חצות מקומית ולא UTC — אחרת היעד של שבת מוצג בשישי */
t('ISO נקרא מקומית',      T.weekdayOf('2026-09-12'), new Date(2026, 8, 12).getDay());

/* ---------- מיזוג ---------- */
console.log('=== מיזוג ===');
t('בלי דריסות',           T.forDay(BASE, '2026-09-13').values.kcal, 2000);
t('אין יעד כלל',          T.forDay({}, '2026-09-13'), null);

const perDay = { targets: BASE.targets, targetsByDay: { '1': { kcal: 2600 } } };
const mon = T.forDay(perDay, '2026-09-14');       // שני
t('היעד של שני נדרס',     mon.values.kcal, 2600);
t('החלבון נשאר מהבסיס',   mon.values.protein, 150);
t('מסומן כנדרס',          mon.overridden, ['kcal']);
t('יום אחר לא הושפע',     T.forDay(perDay, '2026-09-13').values.kcal, 2000);
t('יום אחר בלי סימון',    T.forDay(perDay, '2026-09-13').overridden, []);

/* יעד ליום גם בלי בסיס — מתאמן בלי מדידות */
const onlyDay = { targetsByDay: { '3': { kcal: 1800 } } };
t('יעד ליום בלי בסיס',    T.forDay(onlyDay, '2026-09-16').values.kcal, 1800);
t('יום בלי כלום',         T.forDay(onlyDay, '2026-09-13'), null);

/* ---------- ערכים לא תקינים ---------- */
console.log('=== ערכים לא תקינים ===');
t('אפס נדחה',             T.dayOverrides({ targetsByDay: { '0': { kcal: 0 } } }, 0), null);
t('טקסט נדחה',            T.dayOverrides({ targetsByDay: { '0': { kcal: 'הרבה' } } }, 0), null);
t('שלילי נדחה',           T.dayOverrides({ targetsByDay: { '0': { kcal: -5 } } }, 0), null);
t('מחרוזת מספר מתקבלת',   T.dayOverrides({ targetsByDay: { '0': { kcal: '2200' } } }, 0).kcal, 2200);

/* ---------- כתיבה ---------- */
console.log('=== כתיבה ===');
const p = { targets: BASE.targets };
T.setDayValue(p, 5, 'kcal', 2400);
t('נכתב',                 p.targetsByDay['5'].kcal, 2400);
T.setDayValue(p, 5, 'protein', 180);
t('שדה שני באותו יום',    p.targetsByDay['5'].protein, 180);
T.setDayValue(p, 5, 'kcal', '');
t('ריק מוחק שדה',         p.targetsByDay['5'].kcal, undefined);
T.setDayValue(p, 5, 'protein', '');
t('יום ריק נמחק',         p.targetsByDay, undefined);

const p2 = { targets: BASE.targets, targetsByDay: { '2': { kcal: 2100 }, '4': { fat: 70 } } };
T.clearDay(p2, 2);
t('ניקוי יום',            p2.targetsByDay['2'], undefined);
t('יום אחר שרד',          p2.targetsByDay['4'].fat, 70);
t('רשימת ימים',           T.daysWithOverride(p2), [4]);
T.clearDay(p2, 4);
t('המפה נמחקת',           p2.targetsByDay, undefined);
t('מפתח לא מוכר נדחה',    T.setDayValue({ targets: {} }, 1, 'שוקולד', 5).targetsByDay, undefined);

console.log('\n' + (fail ? 'נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);

/* ---------- ערכי טווח ----------
   מאמן שכותב "2100-2300" מתכוון לטווח. עד v126 num() דחה את זה
   והערך נמחק בשקט בשמירה הבאה. */
console.log('=== טווחים ===');
t('מספר רגיל',          T.normVal(2200), 2200);
t('טווח',               T.normVal('2100-2300'), '2100-2300');
t('קו מפריד',           T.normVal('2100–2300'), '2100-2300');
t('הפוך מסתדר',         T.normVal('2300-2100'), '2100-2300');
t('רווחים',             T.normVal(' 180 - 190 '), '180-190');
t('פסיקים',             T.normVal('2,100-2,300'), '2100-2300');
t('קצוות זהים',         T.normVal('200-200'), 200);
t('טקסט נדחה',          T.normVal('בערך 2000'), null);
t('ריק',                T.normVal(''), null);
t('שלילי נדחה',         T.normVal('-50'), null);

t('אמצע של טווח',       T.midVal('2100-2300'), 2200);
t('אמצע של מספר',       T.midVal(2200), 2200);
t('תצוגה של טווח',      T.fmtVal('2100-2300'), '2100–2300');
t('תצוגה של מספר',      T.fmtVal(2200), '2200');

console.log('=== עמידה ביעד ===');
t('בתוך הטווח',         T.inTarget(2200, '2100-2300'), true);
t('על הגבול התחתון',    T.inTarget(2100, '2100-2300'), true);
t('על הגבול העליון',    T.inTarget(2300, '2100-2300'), true);
t('מתחת לטווח',         T.inTarget(2050, '2100-2300'), false);
t('מעל הטווח',          T.inTarget(2400, '2100-2300'), false);
t('מספר יחיד בסטייה',   T.inTarget(2150, 2200), true);
t('מספר יחיד רחוק',     T.inTarget(2500, 2200), false);

/* ---------- היעד היומי כמספרים: חישוב, ומעליו מה שהוקלד ---------- */
console.log('=== היעד היומי (daily) ===');
t('בלי חישוב ובלי הקלדה',      T.daily({ program: {} }), {});
t('רק הקלדה',                   T.daily({ program: { targetsOverride: { kcal: '2100-2300', protein: 150 } } }), { kcal: 2200, protein: 150 });
global.window.EBMetrics = { compute: () => ({ kcal: 2069, protein: 149, carbs: 228, fatG: 62 }) };
t('רק חישוב',                   T.daily({ program: {} }), { kcal: 2069, protein: 149, carbs: 228, fat: 62 });
t('הקלדה גוברת, שדה-שדה',       T.daily({ program: { targetsOverride: { kcal: 2800 } } }), { kcal: 2800, protein: 149, carbs: 228, fat: 62 });
t('טווח נכנס כאמצע',            T.daily({ program: { targetsOverride: { kcal: '2700–2900', fat: '70-80' } } }), { kcal: 2800, protein: 149, carbs: 228, fat: 75 });
t('ערך ריק או שבור לא דורס',    T.daily({ program: { targetsOverride: { kcal: '', protein: 'abc', carbs: 0 } } }), { kcal: 2069, protein: 149, carbs: 228, fat: 62 });
t('יעד ליום בשבוע לא נכנס',     T.daily({ program: { targetsByDay: { '1': { kcal: 3000 } } } }).kcal, 2069);
global.window.EBMetrics = { compute: () => { throw new Error('x'); } };
t('חישוב שנופל לא מפיל',        T.daily({ program: { targetsOverride: { kcal: 2500 } } }), { kcal: 2500 });
global.window.EBMetrics = { compute: () => ({ kcal: 0, missing: ['משקל'] }) };
t('חישוב בלי קלוריות',          T.daily({ program: {} }), {});
t('מתאמן ריק',                  T.daily(null), {});
delete global.window.EBMetrics;

/* ---------- יעדים שהוקלדו ביד ולא מסתדרים ----------
   31.12.2026: מתאמן עם 2,200 קק״ל שהוקלדו, ולצדם 120 ג׳ חלבון, 140 ג׳ פחמימה
   ו-60 ג׳ שומן — שהם 1,580 קק״ל. הוא רואה את כל המספרים בדף שלו. */
console.log('=== יעדים שלא מסתדרים (macroGap, mismatch) ===');
const GAP = { kcal: 2200, protein: 120, carbs: 140, fat: 60, fromMacros: 1580, diff: -620 };
t('המקרה האמיתי',               T.macroGap({ kcal: 2200, protein: 120, carbs: 140, fat: 60 }), GAP);
t('מסתדר',                      T.macroGap({ kcal: 2318, protein: 189, carbs: 233, fat: 70 }), null);
t('פער של 10% בדיוק: בסדר',     T.macroGap({ kcal: 2000, protein: 150, carbs: 150, fat: 67 }) === null && 150 * 4 + 150 * 4 + 67 * 9 === 1803, true);
t('…ומעט יותר: לא',             T.macroGap({ kcal: 2000, protein: 150, carbs: 150, fat: 66 }).diff, -206);
t('מאקרו גבוה מהקלוריות',       T.macroGap({ kcal: 1500, protein: 150, carbs: 200, fat: 70 }).diff, 530);
t('טווחים נמדדים באמצע',        T.macroGap({ kcal: '2100-2300', protein: '140–160', carbs: '200-240', fat: 70 }), null);
t('טווח שלא מסתדר',             T.macroGap({ kcal: '2100-2300', protein: 120, carbs: 140, fat: 60 }).fromMacros, 1580);
t('חסר אחד מהארבעה: אין מה להשוות', [T.macroGap({ kcal: 2200, protein: 120, carbs: 140 }), T.macroGap({ protein: 120, carbs: 140, fat: 60 }), T.macroGap(null), T.macroGap({ kcal: 'abc', protein: 1, carbs: 1, fat: 1 })], [null, null, null, null]);
t('המשפט',                      T.gapText(GAP), '120 ג׳ חלבון, 140 ג׳ פחמימה ו-60 ג׳ שומן הם כ-1,580 קק״ל, ויעד הקלוריות הוא 2,200: פער של כ-620 קק״ל');
t('המשפט, מעל היעד',            T.gapText(T.macroGap({ kcal: 900, protein: 150, carbs: 200, fat: 70 })), '150 ג׳ חלבון, 200 ג׳ פחמימה ו-70 ג׳ שומן הם כ-2,030 קק״ל, ויעד הקלוריות הוא 900: פער של כ-1,130 קק״ל');
const typedAll = { program: { targetsOverride: { kcal: 2200, protein: 120, carbs: 140, fat: 60 } } };
t('מתאמן: הכול הוקלד ולא מסתדר', T.mismatch(typedAll), GAP);
t('מתאמן: רק קלוריות, בלי חישוב', T.mismatch({ program: { targetsOverride: { kcal: 2200 } } }), null);
t('מתאמן: בלי הקלדה',            T.mismatch({ program: {} }), null);
t('מתאמן ריק',                   T.mismatch(null), null);
global.window.EBMetrics = { compute: () => ({ kcal: 2069, protein: 149, carbs: 228, fatG: 62 }) };
t('רק קלוריות הוקלדו, רחוק מהחישוב', T.mismatch({ program: { targetsOverride: { kcal: 2800 } } }), { kcal: 2800, protein: 149, carbs: 228, fat: 62, fromMacros: 2066, diff: -734 });
t('רק קלוריות הוקלדו, קרוב לחישוב',  T.mismatch({ program: { targetsOverride: { kcal: 2200 } } }), null);
t('רק חלבון הוקלד, בתוך 10%',        T.mismatch({ program: { targetsOverride: { protein: 180 } } }), null);
t('רק מים הוקלדו: לא נבדק',          T.mismatch({ program: { targetsOverride: { water: 3 } } }), null);
global.window.EBMetrics = { compute: () => ({ kcal: 3000, protein: 100, carbs: 100, fatG: 50 }) };
t('חישוב שלא מסתדר, בלי הקלדה: לא מתריעים על מה שהמאמן לא הקליד', T.mismatch({ program: {} }), null);
/* הבודק העצמאי, 31.12.2026: "להתריע רק כשהוקלדו קלוריות" עבר את כל הבדיקות */
global.window.EBMetrics = { compute: () => ({ kcal: 2069, protein: 149, carbs: 228, fatG: 62 }) };
t('רק חלבון הוקלד, רחוק: מתריעים גם בלי שהוקלדו קלוריות', T.mismatch({ program: { targetsOverride: { protein: 300 } } }), { kcal: 2069, protein: 300, carbs: 228, fat: 62, fromMacros: 2670, diff: 601 });
t('רק שומן הוקלד, רחוק',             T.mismatch({ program: { targetsOverride: { fat: 130 } } }).diff, 149 * 4 + 228 * 4 + 130 * 9 - 2069);
t('רק פחמימה הוקלדה, רחוק',          T.mismatch({ program: { targetsOverride: { carbs: 400 } } }).diff, 149 * 4 + 400 * 4 + 62 * 9 - 2069);

/* הכותרת של ההתרעה אומרת מה הוקלד: כשהוקלדו רק קלוריות, "היעדים שהוקלדו ביד" אינו נכון */
console.log('=== כותרת ההתרעה (gapHead) ===');
t('הכול הוקלד',                  T.gapHead(typedAll), 'היעדים שהוקלדו ביד לא מסתדרים');
t('רק קלוריות',                  T.gapHead({ program: { targetsOverride: { kcal: 2800 } } }), 'יעד הקלוריות שהוקלד ביד לא מסתדר עם החלבון, הפחמימה והשומן שבחישוב');
t('רק קלוריות, כטווח',           T.gapHead({ program: { targetsOverride: { kcal: '2700-2900', water: 3 } } }), 'יעד הקלוריות שהוקלד ביד לא מסתדר עם החלבון, הפחמימה והשומן שבחישוב');
t('רק חלבון',                    T.gapHead({ program: { targetsOverride: { protein: 300 } } }), 'מה שהוקלד ביד לא מסתדר עם יעד הקלוריות שבחישוב');
t('שומן ופחמימה, בלי קלוריות',   T.gapHead({ program: { targetsOverride: { fat: 130, carbs: 100 } } }), 'מה שהוקלד ביד לא מסתדר עם יעד הקלוריות שבחישוב');
t('קלוריות וחלבון',              T.gapHead({ program: { targetsOverride: { kcal: 2800, protein: 200 } } }), 'היעדים שהוקלדו ביד לא מסתדרים');
t('מתאמן ריק',                   T.gapHead(null), 'היעדים שהוקלדו ביד לא מסתדרים');

/* אותה בדיקה ליום בשבוע שיש לו יעד משלו: 3,000 קק״ל ליום רגליים, עם המאקרו של שאר השבוע */
console.log('=== יום בשבוע שלא מסתדר (mismatchOn) ===');
const DAYK = { program: { targetsByDay: { 2: { kcal: 3000 } } } };
t('יום עם קלוריות בלבד',         T.mismatchOn(DAYK, 2), { kcal: 3000, protein: 149, carbs: 228, fat: 62, fromMacros: 2066, diff: -934 });
t('בשאר הימים אין מה לבדוק',     [T.mismatchOn(DAYK, 1), T.mismatchOn(DAYK, 3), T.mismatchOn({ program: {} }, 2)], [null, null, null]);
t('יום שמולא כולו ומסתדר',       T.mismatchOn({ program: { targetsByDay: { 2: { kcal: 3000, protein: 200, carbs: 380, fat: 75 } } } }, 2), null);
t('יום עם חלבון בלבד, בתוך 10%', T.mismatchOn({ program: { targetsByDay: { 2: { protein: 180 } } } }, 2), null);
t('יום עם חלבון בלבד, רחוק',     T.mismatchOn({ program: { targetsByDay: { 2: { protein: 300 } } } }, 2).diff, 601);
t('מעל יעד שבועי שהוקלד',        T.mismatchOn({ program: { targetsOverride: { kcal: 2500, protein: 180, carbs: 280, fat: 70 }, targetsByDay: { 5: { kcal: 3200 } } } }, 5).diff, 180 * 4 + 280 * 4 + 70 * 9 - 3200);
t('יום עם מים בלבד: לא נבדק',    T.mismatchOn({ program: { targetsByDay: { 2: { water: 4 } } } }, 2), null);
{ /* …גם כשהיעדים של השבוע עצמם לא מסתדרים: על זה מתריעים פעם אחת, לא שוב על כל יום שיש בו רק מים */
  const WK = { program: { targetsOverride: { kcal: 2200, protein: 120, carbs: 140, fat: 60 }, targetsByDay: { 2: { water: 4 }, 4: { kcal: 2900 } } } };
  t('שבוע שלא מסתדר + יום עם מים בלבד', [!!T.mismatch(WK), T.mismatchOn(WK, 2), !!T.mismatchOn(WK, 4)], [true, null, true]);
}
t('טווח נמדד באמצע',             T.mismatchOn({ program: { targetsByDay: { 2: { kcal: '2900-3100' } } } }, 2).kcal, 3000);
t('היעד השבועי לא נגע',          T.mismatch(DAYK), null);
t('מתאמן ריק',                   T.mismatchOn(null, 2), null);
delete global.window.EBMetrics;

/* ---------- היעד של יום מסוים ----------
   מי שמשווה "כמה נאכל ביום X מול היעד" צריך את היעד של אותו יום, כמו שהמתאמן
   רואה אותו: יעד ליום בשבוע, אחריו מה שהוקלד לכל השבוע (טווח נשאר טווח), ואחריו
   החישוב. 31.12.2026: הפיד של המאמן השווה 3,000 שנאכלו ביום שהיעד שלו 3,000 מול
   2,069 של שאר השבוע, וסימן חריגה. */
console.log('=== היעד של יום מסוים (goalOn, goalText) ===');
global.window.EBMetrics = { compute: () => ({ kcal: 2069.4, protein: 149, carbs: 228, fatG: 62 }) };
const G = (prog, date, key) => T.goalOn({ program: prog }, date, key);
const SUN = '2026-09-13', MON = '2026-09-14', SAT = '2026-09-12';
t('בלי הקלדה: החישוב, מעוגל',            G({}, SUN), { lo: 2069, hi: 2069, mid: 2069, range: false });
t('יעד שהוקלד לשבוע',                    G({ targetsOverride: { kcal: 2500 } }, SUN).mid, 2500);
t('טווח שהוקלד נשאר טווח',               G({ targetsOverride: { kcal: '2700-2900' } }, SUN), { lo: 2700, hi: 2900, mid: 2800, range: true });
const BYDAY = { targetsOverride: { kcal: 2500 }, targetsByDay: { 0: { kcal: 3000 } } };
t('יעד ליום בשבוע גובר — רק ביום שלו',   [G(BYDAY, SUN).mid, G(BYDAY, MON).mid, G(BYDAY, SAT).mid], [3000, 2500, 2500]);
t('יום עם טווח משלו, בלי הקלדה לשבוע',   [G({ targetsByDay: { 6: { kcal: '2900-3100' } } }, SAT), G({ targetsByDay: { 6: { kcal: '2900-3100' } } }, SUN).mid],
                                          [{ lo: 2900, hi: 3100, mid: 3000, range: true }, 2069]);
const PDAY = { targetsOverride: { kcal: 2500 }, targetsByDay: { 0: { protein: 200 } } };
t('יום עם חלבון משלו: הקלוריות של השבוע', G(PDAY, SUN).mid, 2500);
t('…והחלבון של היום, ובשאר הימים החישוב', [G(PDAY, SUN, 'protein').mid, G(PDAY, MON, 'protein').mid], [200, 149]);
t('פחמימה ושומן מהחישוב',                [G({}, SUN, 'carbs').mid, G({}, SUN, 'fat').mid], [228, 62]);
t('תאריך כאובייקט',                      T.goalOn({ program: BYDAY }, new Date(2026, 8, 13)).mid, 3000);
t('ערך לא תקין ליום: כאילו לא נכתב',     G({ targetsOverride: { kcal: 2500 }, targetsByDay: { 0: { kcal: 'abc' } } }, SUN).mid, 2500);
t('אותו יעד כמו שהמתאמן רואה ב-forDay',  G(BYDAY, SUN).mid, T.forDay({ targets: { kcal: 2500 }, targetsByDay: BYDAY.targetsByDay }, SUN).values.kcal);
delete global.window.EBMetrics;
t('בלי חישוב ובלי הקלדה: אין יעד',       G({}, SUN), null);
t('בלי חישוב, עם הקלדה',                 G({ targetsOverride: { kcal: 1800 } }, SUN).mid, 1800);
t('מתאמן ריק',                           T.goalOn(null, SUN), null);
t('הטקסט: מספר',                         T.goalText({ lo: 2800, hi: 2800, mid: 2800, range: false }), '2,800');
t('הטקסט: טווח',                         T.goalText({ lo: 2700, hi: 2900, mid: 2800, range: true }), '2,700–2,900');
t('הטקסט: אין יעד',                      T.goalText(null), '');

/* ---------- תאריך כטקסט נקרא בשעון המקומי ----------
   "2026-09-13" בלי שעה נקרא בדפדפן כחצות UTC. בישראל זה אותו יום (02:00 או 03:00), ולכן הבדיקות למעלה
   עוברות גם עם הטעות; ממערב לגריניץ׳ (מתאמן בחו״ל, מאמן בטיסה) זה ערב היום הקודם, והיעד של ראשון
   מוצג בשבת. כאן אותו קוד רץ באזור זמן כזה. */
{ const cp = require('child_process');
  const code = "global.window={};eval(require('fs').readFileSync(" + JSON.stringify(__dirname + '/../targets.js') + ",'utf8'));const T=global.window.EBTargets;"
    + "process.stdout.write(JSON.stringify([T.weekdayOf('2026-09-13'),T.weekdayOf('2026-09-12'),T.forDay({targets:{kcal:2000},targetsByDay:{0:{kcal:3000}}},'2026-09-13').values.kcal,"
    + "T.goalOn({program:{targetsOverride:{kcal:2500},targetsByDay:{0:{kcal:3000}}}},'2026-09-13').mid,new Date('2026-09-13').getDay()]))";
  const run = tz => { try { return JSON.parse(cp.execFileSync(process.execPath, ['-e', code], { env: Object.assign({}, process.env, { TZ: tz }), encoding: 'utf8' })); } catch (e) { return 'ERR ' + e.message.slice(0, 120); } };
  const LA = run('America/Los_Angeles');
  t('לוס אנג׳לס: ראשון הוא ראשון, והיעד של ראשון ביום ראשון', Array.isArray(LA) ? LA.slice(0, 4) : LA, [0, 6, 3000, 3000]);
  t('…והבדיקה באמת רצה באזור זמן שבו חצות UTC היא אתמול', Array.isArray(LA) && LA[4], 6);
  t('ירושלים: אותו דבר', (r => (Array.isArray(r) ? r.slice(0, 4) : r))(run('Asia/Jerusalem')), [0, 6, 3000, 3000]);
  t('אוקלנד (הכי מזרח): אותו דבר', (r => (Array.isArray(r) ? r.slice(0, 4) : r))(run('Pacific/Auckland')), [0, 6, 3000, 3000]); }

console.log(fail ? '\nנכשלו: ' + fail : '\nהכל עבר  |  עברו: ' + pass);
process.exit(fail ? 1 : 0);
