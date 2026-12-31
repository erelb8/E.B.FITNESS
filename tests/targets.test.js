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
delete global.window.EBMetrics;

console.log(fail ? '\nנכשלו: ' + fail : '\nהכל עבר  |  עברו: ' + pass);
process.exit(fail ? 1 : 0);
