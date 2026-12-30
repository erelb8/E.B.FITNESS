/* בדיקות להדמיות התרגילים.

   1. כל תרגיל בספרייה מקבל תבנית — אחרת המתאמן לא רואה כפתור.
   2. מלכודת העברית: "שק" (שק אגרוף) בתוך "משקולות", "מתח" בתוך "מתחת".
      בגרסה הראשונה 94 תרגילי משקולות סווגו כאגרוף.
   3. אורכי הגפיים קבועים בכל פריים של כל תבנית. אם IK נשבר, יד או רגל
      "נמתחות" — וזה נראה מיד כמו באג.
   4. אין NaN באף נקודה — NaN בציור לא זורק שגיאה, פשוט לא מצייר. */
const fs = require('fs');
global.window = {};
global.performance = { now: () => 0 };
eval(fs.readFileSync(__dirname + '/../exercise-library.js', 'utf8'));
eval(fs.readFileSync(__dirname + '/../anim.js', 'utf8'));
const A = global.window.EBAnim, X = global.window.EBEx;

let pass = 0, fail = 0;
function t(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log('FAIL  ' + name + '\n      got=' + JSON.stringify(got) + '  want=' + JSON.stringify(want));
}
const p = n => (A.classify(n) || {}).p || null;
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

console.log('=== כל הספרייה מכוסה ===');
/* בלי הדמיה בכוונה (אראל, דצמבר 2026): קפיצה לרוחק צוירה כקפיצה למעלה */
const NO_DEMO = /קפיצה לרוחק/;
const none = X.ALL.filter(x => !NO_DEMO.test(x.n) && !A.classify(x.n, x.m, x.e)).map(x => x.n);
t('אין תרגיל בלי הדמיה', none, []);

console.log('=== מלכודת "שק" ו"מתח" ===');
t('משקולות אינן אגרוף', p('לחיצת חזה במשקולות'), 'press');
t('משקל אינו אגרוף', p('מקבילים עם משקל'), 'dip');
t('שק אמיתי — אגרוף', p('שק — ג׳אב ישר'), 'box');
t('"מתחת" אינו מתח', p('דדליפט במוט עם עצירה מתחת לברך'), 'deadlift');
t('מתח אמיתי', p('מתח אחיזה רחבה'), 'pullup');
t('פול-אפארט אינו מתח', p('פול-אפארט בגומייה'), 'fpullapart');

console.log('=== סדר הכללים ===');
t('לאנג׳ הליכה — לאנג׳', p('לאנג׳ הליכה במשקולות'), 'lunge');
t('מקרבים במכונה — לא מתיחה ולא פשיטת ברך', p('מקרבים במכונה'), 'fhipmachine');
t('קלאמשל — לא פרפר חזה', p('פרפר בשכיבה (קלאמשל)'), 'sidelying');
/* דצמבר 2026: כפיפות אופניים בשכיבה (קודם — סיבוב בישיבה) */
t('כפיפות אופניים — בטן, בשכיבה', p('כפיפות אופניים'), 'crunch');
t('אפרייט — לא חתירה', p('אפרייט רואו במוט'), 'uprow');
t('פשיטה בשכיבה — צרפתי', p('פשיטת מרפק בשכיבה במשקולות'), 'skull');
t('שם חופשי לפי מילת מפתח', p('סקוואט עם משהו שלא בספרייה'), 'squat');
t('שם בלי שום רמז', A.classify('משהו לגמרי אחר'), null);

console.log('=== תרגיל מקבל את התנועה שלו ולא של תרגיל דומה (אוקטובר 2026) ===');
const pv = n => { const c = A.classify(n) || {}; return c.p + (c.v ? ':' + c.v : ''); };
t('קיקבק לעכוז — רגל, לא יד אחורית', p('קיקבק בעמידה עם משקולת'), 'kickbackleg');
t('קיקבק ליד אחורית נשאר', p('פשיטת מרפק לאחור במשקולות (קיקבק)'), 'kickback');
t('כפיפה בסקוט — על כרית, לא בעמידה', pv('כפיפת מרפקים בסקוט (preacher)'), 'curl:preacher');
t('היפר-אקסטנשן — ספסל 45, לא שכיבה', p('היפר-אקסטנשן'), 'hyper');
t('בק אקסטנשן 45', p('בק אקסטנשן 45 מעלות'), 'hyper');
t('רוורס היפר', p('רוורס היפר במכונה'), 'revhyper');
t('עליות עקבים בישיבה במכונה', pv('עליות עקבים בישיבה במכונה'), 'calf:seated');
t('עליות עקבים בלחיצת רגליים — לא לחיצת רגליים', pv('עליות עקבים בלחיצת רגליים'), 'calf:legpress');
t('טיביאליס — האצבעות עולות', pv('הרמת קדמת השוק (טיביאליס)'), 'calf:toes');
t('נורדיק — לא מכונת כפיפת ברך', p('נורדיק קרל'), 'nordic');
t('נורדיק הפוך', pv('נורדיק הפוך'), 'nordic:rev');
t('כפיפת ברך בישיבה במכונה', pv('כפיפת ברך בישיבה במכונה'), 'legcurl:seated');
t('כפיפת ברך בעמידה במכונה', pv('כפיפת ברך בכבל בעמידה'), 'legcurl:stand');
t('משיכה בזרועות ישרות — לא פולי עליון', p('משיכת פולי עליון בזרועות ישרות'), 'straightpull');
t('סיבוב חיצוני — לא הרחקה', p('סיבוב חיצוני בכבל'), 'fextrot');
t('עמידת ידיים — לא פלאנק', p('עמידת ידיים על קיר'), 'hspu');
t('שכיבת סמיכה על הראש', p('שכיבת סמיכה על הראש בקיר'), 'hspu');
t('V-up — לא פלאנק', p('V-up'), 'vup');
t('הולו — לא פלאנק', p('הולו הולד'), 'hollow');
t('פייק', pv('שכיבת סמיכה פייק'), 'pushup:pike');
t('שכיבות סמיכה על ברכיים', pv('שכיבות סמיכה על ברכיים'), 'pushup:knees');
t('לחיצת רצפה — בלי ספסל', pv('לחיצת רצפה במוט'), 'press:floor');
t('לחיצת סקוויז — לחיצה, לא פרפר', p('לחיצת סקוויז במשקולות'), 'press');
t('הליכה בהליכון — לא ריצה', pv('הליכון — הליכה בשיפוע'), 'walk:tread');
t('פול-ת׳רו — ציר ירך עם כבל', p('פול-ת׳רו בכבל'), 'hinge');
t('פיתול עמוד שדרה — לא כפיפות בטן', p('פיתול עמוד שדרה בשכיבה'), 'openbook');
t('השחלת מחט — על ארבע', p('השחלת מחט'), 'tkneel');
t('מכונת מרחיקים', p('מרחיקים במכונה'), 'fhipmachine');
t('מכונת מרחיקים — כפי שמקלידים בתוכנית', p('מכונת מרחיקים'), 'fhipmachine');
t('לחיצת חזה בכבלים בישיבה — במכונה', (A.classify('לחיצת חזה בכבלים בישיבה') || {}).alt, 'chestpress');

console.log('=== תנועות שתוקנו ===');
const fr = (n, t) => A._frame(A._build(A.classify(n)), t);
/* מקבילים: הרגליים באוויר, לא על הרצפה */
t('מקבילים — כפות הרגליים מעל הרצפה', [0, 0.25, 0.5, 0.75].every(x => fr('מקבילים לחזה', x).ank1[1] < -40), true);
/* סופרמן: החזה עולה מהרצפה ולא שוקע מתחתיה */
t('סופרמן — הכתף לא מתחת לרצפה', [0, 0.25, 0.5, 0.75].every(x => fr('סופרמן', x).sh[1] < 0), true);
/* פייס פול: היד מגיעה לפנים והמרפק לאחור — לא מרפק שמצביע מעל הראש */
t('פייס פול — המרפק לא מעל הראש', [...Array(40).keys()].map(i => i / 40).every(x => { const b = fr('פייס פול בכבל', x); return b.elb1[1] > b.head[1] - 15; }), true);  // 15 — רדיוס הראש: לא מעל קודקוד הראש
/* מתיחות: היד מגיעה לרגל */
const hq = fr('מתיחת ארבע ראשי בעמידה', 0.5);
t('מתיחת ארבע ראשי — היד אוחזת בכף הרגל', Math.hypot(hq.wr1[0] - hq.ank1[0], hq.wr1[1] - hq.ank1[1]) < 10, true);  // הרגל הנמתחת היא הקרובה לצופה

console.log('=== שמות שהוקלדו ביד בתוכניות אמיתיות ===');
t('כפיפות ברך (ך סופית)', p('כפיפות ברך במכונה'), 'legcurl');
t('כפיפת ברכיים', p('כפיפת ברכיים במכונה'), 'legcurl');
t('היפ תראסט בלי גרש', p('היפ תראסט'), 'hipthrust');
t('הליכת פארמר', p('הליכת פארמר'), 'walk');
t('הרמת עקבים', p('הרמת עקבים בישיבה במכונה'), 'calf');
t('הנפות רגליים בתלייה', p('הנפות רגליים בתלייה'), 'hangraise');
t('לאונג׳ים', p('לאונג׳ים'), 'lunge');
t('חימום', p('חימום (חובה)'), 'circles');
t('אירובי Z2', p('אירובי בסיס — Z2'), 'run');
t('שורה שאינה תרגיל', A.classify('למה זה בתוכנית'), null);
t('סבב שני לא משנה סיווג קיים', p('מתיחת תאומים עם גומייה בישיבה'), 'seatedham');

console.log('=== שמות מהתוכניות שקיבלו תנועה של תרגיל אחר (דצמבר 2026) ===');
t('פשיטת מרפק בפולי עליון — פשיטה, לא משיכה', pv('פשיטת מרפק בפולי עליון'), 'pushdown');
t('פשיטת מרפק בפולי עליון עם חבל', pv('פשיטת מרפק בפולי עליון עם חבל'), 'pushdown');
t('פשיטת מרפק מעל הראש בכבל נשאר מעל הראש', pv('פשיטת מרפק מעל הראש בכבל'), 'ohext');
t('פולאובר כנגד פולי עליון — זרועות ישרות', pv('פולאובר כנגד פולי עליון'), 'straightpull');
t('הרחקת ירך בשכיבה — רגל, לא כתף', pv('הרחקת ירך בשכיבה על הצד'), 'fsidelie');
t('הרחקת כתפיים — מלפנים', pv('הרחקת כתפיים'), 'fraise');
t('הרחקות צד בדמבלים — מלפנים', pv('הרחקות צד בדמבלים'), 'fraise');
/* דצמבר 2026: הרחקה בשכיבה על צד / ספסל משופע — מלפנים, שוכבים על הצד (קודם צויר בעמידה) */
t('הרחקות צד בשיפוע — בשכיבה על הצד', pv('הרחקות צד במשקולות בשיפוע'), 'fsidearm:raise');
t('גלגלת בטן מתגלגלת', pv('גלגלת בטן'), 'rollout');
t('גלגלת בטן / דד באג — דד באג', pv('גלגלת בטן / דד באג'), 'deadbug');
t('כפיפת אמות — שורש כף יד', pv('כפיפת שורש כף יד במוט (כפיפת אמות)'), 'wristcurl');
t('L-SIT — החזקה', pv('L-SIT'), 'dipraise:hold');
t('ישיבה בסקוואט נמוך — החזקה בתחתית', pv('ישיבה בסקוואט נמוך'), 'squat:deep');
t('סקוואט קיר', pv('סקוואט קיר'), 'squat:wall');
t('חתירה בפולי — בישיבה', pv('חתירה בפולי'), 'seatedrow');
t('חתירה בכבל יד אחת בעמידה — חתירה ביד אחת בעמידה עם כבל (דצמבר 2026)', pv('חתירה בכבל יד אחת בעמידה'), 'row:one');
t('פלאנק צד', pv('פלאנק צד'), 'fsideplank');
t('קיקבאק פשיטת מרפק', pv('קיקבאק פשיטת מרפק בהטייה'), 'kickback');
t('לחיצת חזה במכונה נקראת לחיצת חזה', A.label('לחיצת חזה במכונה'), 'לחיצת חזה');
t('הסבר לשם שאינו בספרייה, מהתרגיל הקרוב', A.note('לחיצת חזה בשיפוע עם מוט'), X.ALL.find(x => x.n === 'לחיצת חזה בשיפוע במוט').note);
t('בלי הסבר של ציוד אחר', A.note('דדליפט רומני עם משקולות') === X.ALL.find(x => x.n === 'דדליפט רומני עם גומייה').note, false);
t('לכל תרגיל בספרייה יש הסבר', X.ALL.filter(x => !x.note).map(x => x.n), []);

console.log('=== בדיקת כל התרגילים — תנוחה ותנועה נכונות (דצמבר 2026) ===');
[['כפיפת מרפקים עכביש במשקולות (Spider curl)', 'curl:spider'], ['כפיפת מרפקים בכבל מעל הראש', 'curl:high'], ['כפיפת מרפקים מרוכזת במשקולת', 'curl:conc'],
 ['כפיפות אלכסוניות', 'crunch:obl'], ['כפיפות בטן במכונה', 'crunch:machine'], ['ברז כיבוי (fire hydrant)', 'hydrant'],
 ['מקרבים', 'fhipmachine'], ['סקוואט מתפרץ', 'jumpsquat'], ['מתי עם גומיה', 'pullup:band'], ['דדליפט רגל אחת במשקולות', 'hinge:single'],
 ['דדליפט רומני רגל אחת בכבל', 'hinge:single'], ['מטוס ירך (hip airplane)', 'hinge:single'], ['לחיצת כתפיים בקטלבל בעמידה', 'ohp:dbstand'],
 ['לחיצת חזה בכבלים בעמידה', 'press:stand'], ['לחיצת חזה עם גומייה', 'press:stand'], ['גוד מורנינג במוט בישיבה', 'goodmorning:seated'],
 ['פשיטת מרפק במכונה בישיבה', 'pushdown:seated'], ['כפיפת ברך עם הכדור', 'legcurl:ball'], ['גלישת עקבים (סליידרס)', 'legcurl:ball'],
 ['הרמת ברכיים בישיבה', 'legraise:seated'], ['פלאנק קופנהגן', 'fsideplank:cph'], ['שחייה על הבטן', 'superman'],
 ['מתיחת מקרבים בישיבה רחבה', 'fbutterfly:wide'], ['סיבוב חיצוני במשקולת בשכיבה על הצד', 'fsidearm:er'], ['חתירת כלב ים במשקולות (Seal row)', 'row:seal'],
 ['פלאנק עם גרירת משקולת', 'plank'], ['הרחקת רגל לצד במים', 'flegside'], ['קפיצות ג׳אמפינג ג׳ק במים', 'fjack'],
 ['לחיצת Z במוט בישיבה על הרצפה', 'ohp:z'], ['עליות עקבים בהטיה במכונה (דונקי)', 'calf:donkey']].forEach(([n, w]) => t(n, pv(n), w));
t('דדליפט בלי ציוד בשם — עם מוט', A.classify('דדליפט').e, 'bar');
t('סקוואט גובלט בלי ציוד בשם — עם משקולת', A.classify('סקוואט גובלט').e, 'db');
t('"גומיה" בכתיב חסר — גומייה', A.classify('מתח עם גומיה').e, 'band');
t('"כבל" בלי ב׳ — כבל', A.classify('הרחקת כתפים כבל יד יד').e, 'cable');
t('פטיש שהוקלד ביד — הסבר של אחיזה ניטרלית', /ניטרלית/.test(A.note('כפיפת מרפק פטיש')), true);
t('ברז כיבוי נפתח מאחור', A._build(A.classify('ברז כיבוי (fire hydrant)')).view, 'back');

console.log('=== ניידות, מתיחות, שחרור וגלישה: לכל תרגיל התנועה שלו (30.12.2026) ===');
/* 41 תרגילים בספרייה ועוד 9 שאראל צילם קיבלו בדיוק אותה הדמיה כמו תרגיל אחר: לוחם 2,
   ספליט וחצי ספליט כלאנג׳ נמוך, צפרדע כתנוחת הילד, שורש כף יד כחתול-פרה, ברצל כפתיחת ספר */
[['לוחם 2', 'stretchhip:warrior'], ['ספליט קדמי', 'stretchhip:split'], ['מתיחת ירך בכריעה חצי ספליט', 'stretchhip:halfsplit'],
 ['מעבר מלאנג׳ להמסטרינג עם הושטת ידיים', 'stretchhip:flow'], ['מתיחת כופפי ירך בלאנג׳ נמוך', 'stretchhip'], ['פתיחת ירך בכריעה על ברך', 'stretchhip'],
 ['מתיחת צפרדע', 'childpose:frog'], ['תנוחת הילד', 'childpose'], ['מוביליות שורש כף יד על הרצפה', 'catcow:wrist'], ['חתול-פרה', 'catcow'],
 ['סיבוב שכמות מבוקר (CAR)', 'circles:scap'], ['סיבוב כתף מבוקר (CAR)', 'circles'], ['סיבוב כתפיים עם מקל', 'dislocate:stick'], ['הילו בקטלבל (halo)', 'halo'],
 ['90-90 סיבובי אגן', 'hip9090'], ['מגבי שמשה לירכיים', 'hip9090'], ['קופסה נשימתית 90-90', 'hip9090:breath'], ['הרמת רגל אחורית ב-90-90', 'hip9090:rear'], ['90-90 עם סיבוב גוף', 'hip9090:rot'],
 ['סיבוב ירך בעמידה', 'hipcar'], ['ברך-מרפק בעמידה (חימום)', 'hipcar:elbow'], ['צעידת ירך מעל משוכות', 'hipcar:hurdle'],
 ['פתיחת ספר', 'openbook'], ['סיבוב חזה בשכיבה על הצד', 'openbook'], ['פיתול עמוד שדרה בשכיבה', 'openbook:twist'], ['ברצל', 'openbook:brettzel'],
 ['מתיחת צוואר צידית', 'neck'], ['מתיחת צוואר קדימה', 'neck:fwd'], ['סיבוב צוואר מבוקר (CAR)', 'neck:car'], ['מתיחת טרפז עליון', 'neck:trap'],
 ['מתיחת שוק על קיר', 'wallcalf'], ['מתיחת סוליאוס', 'wallcalf:soleus'], ['מתיחת שוקיים בכריעה', 'wallcalf:squat'], ['מתיחת שוק על לבנה', 'wallcalf:brick'],
 ['סיבוב חזה בכריעה', 'tkneel'], ['השחלת מחט', 'tkneel:needle'], ['מתיחת רחב גבי בכריעה (ידיים על ספסל)', 'latstretch:kneel'],
 ['מתיחת חזה בפתח דלת', 'doorchest'], ['מתיחת חזה על קיר', 'doorchest:wall'], ['מתיחת חזה על הכדור', 'doorchest:ball'], ['גלגול כדור לחזה', 'doorchest:roll'],
 ['מתיחת כתף צולבת', 'fcrossarm'], ['מתיחת כתף אחורית על הקיר', 'fcrossarm:wall'], ['מתיחת אמות', 'forearm'], ['מתיחת יד קדמית על קיר', 'forearm:wall'],
 ['מתיחת עכוז בשכיבה (ספרה 4)', 'figure4'], ['מתיחת פיריפורמיס בישיבה', 'figure4:seated'], ['מתיחת פרפר', 'fbutterfly'], ['מתיחת אגן בישיבה מוצלבת', 'fbutterfly:cross'],
 ['מתיחת ארבע ראשי עם גומייה', 'stretchquad:band'], ['מתיחת תאומים עם גומייה בישיבה', 'seatedham:band'], ['החלקת עצב הסיאטיקה', 'seatedham:floss'],
 ['מתיחת שרשרת אחורית בעמידה', 'stephams:fold'], ['התקפלות בעמידה עם אצבעות על לבנה', 'stephams:brick'], ['פרונציה וסופינציה עם פטיש', 'wristcar:hammer'],
 ['מתיחת רצועת ה-IT', 'itstretch'], ['מתיחת מותניים בעמידה', 'fsidebend'], ['שילוב אצבעות והושטה קדימה', 'stretchup:reach'], ['שילוב אצבעות והושטה קדימה ולמעלה', 'stretchup:reachup'],
 ['גלגול גליל לגב עליון', 'rollback'], ['פשיטת חזה על גליל', 'rollback:ext'], ['גלגול גליל לרחב גבי', 'rollback:lat'], ['גלגול גליל לארבע ראשי', 'rollquad'], ['גלגול גליל ל-IT', 'rollquad:it'], ['גלגול גליל למקרבים', 'rollquad:add'],
 ['פופ-אפ מתפרץ', 'popup'], ['פופ-אפ עם מחיאת כף', 'popup:clap'], ['ברפי פופ-אפ', 'popup:burpee'], ['פופ-אפ על כדור פיזיו', 'popup:ball'],
 ['עמידה על רגל אחת עם ידיים מאחורי הגב', 'onelegstand'], ['סקוואט עמוק לכריעה על הברכיים וחזרה', 'squatkneel'], ['קפיצה מהברכיים לסקוואט', 'kneeljump']].forEach(([n, w]) => {
  t(n, pv(n), w); t(n + ' — יש הסבר, שריר וטעויות', !!(A.note(n) && A.muscles(n).length && A._tips(n).m.length), true); });
/* כל גרסה בשמה: גפה מצוירת לא ארוכה מהאמיתית, אף מפרק לא מתחת לרצפה, ובלי קפיצות */
{ const bad = [], fam = 'circles halo dislocate hipcar hip9090 quadhip neck openbook tkneel catcow childpose pigeon inchworm legswing stretchham stretchquad stretchhip stretchup seatedham stephams wallcalf figure4 fbutterfly fcrossarm forearm latstretch doorchest ohtri rollback rollquad rollglute rollcalf rollfoot popup itstretch onelegstand squatkneel kneeljump'.split(' ');
  fam.forEach(k => [null].concat(Object.keys(A.PATTERNS[k].hev || {})).forEach(v => { const s = A._build({ p: k, v: v, e: 'bw' }); let prev = null;
    for (let i = 0; i <= 400; i++) { const b = A._frame(s, i / 400), id = k + ':' + v + ' ';
      [['hip', 'knee1', 64], ['knee1', 'ank1', 62], ['hip2', 'knee2', 64], ['knee2', 'ank2', 62], ['sh', 'elb1', 46], ['elb1', 'wr1', 42], ['sh2', 'elb2', 46], ['elb2', 'wr2', 42]].forEach(([a, c, l]) => { if (!(d(b[a], b[c]) < l + 0.5)) bad.push(id + a + '-' + c); });
      ['hip', 'knee1', 'knee2', 'ank1', 'ank2', 'elb1', 'elb2', 'wr1', 'wr2'].forEach(j => { if (b[j][1] > 9) bad.push(id + j + ' מתחת לרצפה'); if (prev && d(b[j], prev[j]) > 14) bad.push(id + j + ' קפץ'); });
      prev = b; } }));
  t('ניידות ומתיחות, כל גרסה: גפיים לא נמתחות, לא נכנסות לרצפה ולא קופצות', [...new Set(bad)], []); }
/* התנוחה עצמה */
{ const kn = (b, i) => { const h = i === 1 ? b.hip : b.hip2, k = b['knee' + i], a = b['ank' + i], u = [h[0] - k[0], h[1] - k[1]], v = [a[0] - k[0], a[1] - k[1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)))) * 180 / Math.PI; };
  let b = fr('לוחם 2', 0.5); t('לוחם 2: רגל אחת כפופה, השנייה ישרה והזרועות פרושות', kn(b, 1) < 130 && kn(b, 2) > 165 && Math.abs(b.wr1[1] - b.sh[1]) < 6 && Math.abs(b.wr2[1] - b.sh2[1]) < 6, true);
  b = fr('ספליט קדמי', 0.5); t('ספליט: שתי הרגליים ישרות והאגן קרוב לרצפה', kn(b, 1) > 160 && kn(b, 2) > 160 && b.hip[1] > -30, true);
  b = fr('מתיחת ירך בכריעה חצי ספליט', 0.5); t('חצי ספליט: הרגל הקדמית ישרה והאגן מעל הברך האחורית', kn(b, 1) > 165 && Math.abs(b.hip2[0] - b.knee2[0]) < 14, true);
  b = fr('מתיחת שוק על קיר', 0.5); const so = fr('מתיחת סוליאוס', 0.5); t('שוק על קיר בברך ישרה, סוליאוס בברך כפופה', kn(b, 1) > 165 && kn(so, 1) < 155, true);
  t('קרסול יציב: בכל מתיחות השוק העקב לא זז', ['מתיחת שוק על קיר', 'מתיחת סוליאוס', 'מתיחת שוקיים בכריעה', 'מתיחת שוק על לבנה'].filter(n => d(fr(n, 0.02).ank1, fr(n, 0.5).ank1) > 1.5), []);
  const pr = fr('פופ-אפ מתפרץ', 0), st = fr('פופ-אפ מתפרץ', 0.55); t('פופ-אפ: מתחיל על הבטן (החזה לרצפה) ונגמר בעמידת גלישה', pr.sh[1] > -26 && pr.sh[0] > pr.hip[0] && st.sh[1] < -150 && st.ank2[0] - st.ank1[0] > 60, true);
  t('פופ-אפ: שתי הרגליים נוחתות יחד', (() => { let l1 = 0, l2 = 0; for (let i = 60; i < 220; i++) { const q = fr('פופ-אפ מתפרץ', i / 400); if (q.ank1[1] < -6) l1 = i; if (q.ank2[1] < -6) l2 = i; } return Math.abs(l1 - l2) <= 6; })(), true);
  const cl = fr('פופ-אפ עם מחיאת כף', 0.32); t('מחיאת כף: הכפות נפגשות מול החזה כשהרגליים עוד באוויר', d(cl.wr1, cl.wr2) < 8 && cl.wr1[1] < -80 && cl.ank1[1] < -15 && cl.ank2[1] < -15, true);
  /* ביקורת 30.12.2026 — פגמים שנמצאו בעין אחרי שהבדיקות עברו */
  const all = (n, f) => { for (let i = 0; i <= 200; i++) if (!f(fr(n, i / 200), i / 200)) return i / 200; return true; };
  t('היד התומכת נשארת על הרצפה בסיבוב חזה בכריעה ובהשחלת מחט', ['סיבוב חזה בכריעה', 'השחלת מחט'].map(n => all(n, q => q.wr2[1] > -12)), [true, true]);
  t('פופ-אפ: אף ברך לא נוגעת בגלשן בדרך לעמידה', ['פופ-אפ מתפרץ', 'פופ-אפ עם מחיאת כף'].map(n => all(n, (q, u) => u < 0.17 || u > 0.78 || (q.knee1[1] < -14 && q.knee2[1] < -14))), [true, true]);
  const el = b => { const u = [b.sh[0] - b.elb1[0], b.sh[1] - b.elb1[1]], v = [b.wr1[0] - b.elb1[0], b.wr1[1] - b.elb1[1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)))) * 180 / Math.PI; };
  t('רחב גבי על קיר: הזרועות ישרות והכפות לא זזות על הקיר', all('מתיחת רחב גבי על קיר', q => el(q) > 145 && d(q.wr1, fr('מתיחת רחב גבי על קיר', 0).wr1) < 5), true);
  t('חתול-פרה: הזרועות ישרות כל הזמן', all('חתול-פרה', q => el(q) > 160), true);
  const mid = q => q.bow[1] - (q.sh[1] + q.hip[1]) / 2;
  t('חתול-פרה: הגב מתעגל אל התקרה ואז שוקע', mid(fr('חתול-פרה', 0)) < -12 && mid(fr('חתול-פרה', 0.5)) > 7, true);
  const r0 = fr('הרמת רגל אחורית ב-90-90', 0), r1 = fr('הרמת רגל אחורית ב-90-90', 0.5); t('90-90 אחורית: כף הרגל עולה והברך נשארת על הרצפה', r0.ank1[1] - r1.ank1[1] > 20 && d(r0.knee1, r1.knee1) < 5 && r1.knee1[1] > -8, true);
  b = fr('לאנג׳ ספיידרמן', 0.5); t('ספיידרמן: הרגל האחורית ישרה, הידיים לפני כף הרגל הקדמית', kn(b, 2) > 160 && b.wr1[0] - b.ank1[0] > 30 && b.toe2[1] < 4, true);
  b = fr('מתיחת ארבע ראשי בשכיבה על הצד', 0.5); t('ארבע ראשי על הצד: הירך בקו הגוף והיד אוחזת בכף הרגל', Math.abs(b.knee1[1] - b.hip[1]) < 8 && d(b.wr1, b.ank1) < 10, true);
  t('ברך שעל הרצפה לא שוקעת לתוכה, גם באמצע התנועה', ['מתיחת כופפי ירך בלאנג׳ נמוך', 'מתיחת ארבע ראשי עם גומייה', 'פתיחת ספר', 'קפיצה מהברכיים לסקוואט', 'לאנג׳ ספיידרמן', 'מתיחת ירך בכריעה חצי ספליט', 'תנוחת הילד'].filter(n => all(n, q => q.knee1[1] < 2.5 && q.knee2[1] < 2.5) !== true), []); }

console.log('=== שרירים עובדים ===');
const mus = n => A.muscles(n);
t('סקוואט — ארבע ראשי עיקרי', mus('סקוואט גבי במוט')[0], 'quads');
t('לחיצת חזה — חזה עיקרי', mus('לחיצת חזה במוט')[0], 'chest');
t('השריר מהספרייה גובר: היפ ת׳רסט — עכוז', mus('היפ ת׳רסט במוט')[0], 'glutes');
t('לחיצת חזה במכונה — חזה ולא כתפיים', mus('לחיצת חזה במכונה')[0], 'chest');
t('בלי כפילויות', (() => { const m = mus('דדליפט קלאסי במוט'); return m.length === new Set(m).size; })(), true);
const noMus = X.ALL.filter(x => { const c = A.classify(x.n, x.m, x.e); return c && !['roll', 'hold'].includes(c.p) && !A.muscles(x.n).length; }).map(x => x.n);
t('לכל תרגיל (חוץ מגליל) יש שריר', noMus, []);

console.log('=== אורכי גפיים קבועים, אין NaN ===');
const L = { thigh: 64, shin: 62, uarm: 46, farm: 42 };
let worst = { err: 0 }, nan = [];
const eqs = ['bw', 'bar', 'db', 'kb', 'cable', 'band', 'machine', 'smith', 'trx', 'ball', 'water', 'other'];
Object.keys(A.PATTERNS).forEach(k => {
  eqs.forEach(e => {
    let s; try { s = A._build({ p: k, e: e }); } catch (er) { nan.push(k + '/' + e + ': ' + er.message); return; }
    /* th / tl / th2 / ss / ah — קיצור פרספקטיבה (ירך, שוק או זרוע שמכוונות
       אל המצלמה). שם האורך המצויר קצר בכוונה — אבל לעולם לא ארוך מהאמיתי. */
    const shortLeg = s.res.some(r => r.th < 1 || r.tl < 1 || r.th2 < 1), shortShin = s.res.some(r => r.ss1 < 1 || r.ss2 < 1), shortArm = s.res.some(r => r.ah < 1 || r.fs < 1 || r.au2 < 1 || r.fs2 < 1 || r.au1 < 1 || r.fs1 < 1);
    for (let i = 0; i < 20; i++) {
      const b = A._frame(s, i / 20);
      if (Object.keys(b).some(j => !isFinite(b[j][0]) || !isFinite(b[j][1]))) { nan.push(k + '/' + e); break; }
      [['hip', 'knee1', 'thigh'], ['knee1', 'ank1', 'shin'], ['hip2', 'knee2', 'thigh'], ['knee2', 'ank2', 'shin'],
       ['sh', 'elb1', 'uarm'], ['elb1', 'wr1', 'farm'], ['sh2', 'elb2', 'uarm'], ['elb2', 'wr2', 'farm']].forEach(([a, c, l]) => {
        const sh = (shortLeg && l === 'thigh') || (shortShin && l === 'shin') || (shortArm && (l === 'uarm' || l === 'farm'));
        const err = sh ? Math.max(0, d(b[a], b[c]) - L[l]) : Math.abs(d(b[a], b[c]) - L[l]);
        if (err > worst.err) worst = { err: err, at: k + '/' + e + ' ' + a + '-' + c };
      });
    }
  });
});
t('אין NaN ואין קריסה', nan, []);
t('גפיים לא נמתחות (סטייה < 0.5)', worst.err < 0.5, true);
if (worst.err >= 0.5) console.log('      worst:', JSON.stringify(worst));

console.log('=== סרטונים עם אנשים אחרים לא מגיעים למתאמן ===');
t('סרטון חסום מסונן', A.blocked({ url: 'x', clip: 'IMG_5652' }), true);
t('סרטון נקי עובר', A.blocked({ url: 'x', clip: 'IMG_1078' }), false);
t('סרטון שהמאמן העלה בעצמו עובר', A.blocked({ url: 'x' }), false);
const src = fs.readFileSync(__dirname + '/../anim.js', 'utf8');
const pub = src.slice(src.indexOf('var PUBLISH = {'), src.indexOf('};', src.indexOf('var PUBLISH = {')));
t('אף מקור חסום לא ב-PUBLISH', ['IMG_0553', 'IMG_1079', 'IMG_1081', 'IMG_5651', 'IMG_5652', 'IMG_1865-a', 'IMG_1865-b', 'A97-b', 'IMG_5093'].filter(k => pub.indexOf("'" + k + "'") > -1), []);
t('דף המתאמן מסנן', /EBAnim\.blocked\(data\[k\]\)/.test(fs.readFileSync(__dirname + '/../t.html', 'utf8')), true);

console.log('=== גבר ואישה ===');
t('אפשר לבחור דמות אישה', A.figure('f'), 'f');
t('ערך לא מוכר לא משנה', A.figure('x'), 'f');
t('חזרה לגבר', A.figure('m'), 'm');
t('האפליקציה שולחת את המין בתוך התוכנית', /fig: t\.gender === 'נקבה' \? 'f' : 'm'/.test(fs.readFileSync(__dirname + '/../sync.js', 'utf8')), true);
{ const T = fs.readFileSync(__dirname + '/../t.html', 'utf8');
  /* ברירת המחדל מהתוכנית של המאמן; מה שהמתאמן/ת בחרו במכשיר גובר (נובמבר 2026) */
  t('דף המתאמן בוחר דמות לפי התוכנית', /DATA\.program\.fig === 'f'/.test(T) && /EBAnim\.figure\(figOf\(\)\)/.test(T), true); }

console.log('=== מרפק וברך לא קופצים בין פריימים ===');
/* עד אוקטובר 2026 צד הכיפוף התחלף בבת אחת באמצע התנועה, והמרפק או
   הברך "קפצו" לצד השני בפריים אחד — בכמאה תבניות. 400 פריימים לסיבוב:
   תזוזה רגילה של מפרק היא 1-8 יחידות לפריים. */
const jumps = [], seenJ = {};
X.ALL.forEach(x => {
  const c = A.classify(x.n, x.m, x.e); if (!c) return;
  const k = c.p + '/' + c.e + '/' + (c.v || '') + (c.alt || '');
  if (seenJ[k]) return; seenJ[k] = 1;
  const s = A._build(c); let prev = null, worst = 0;
  for (let i = 0; i <= 400; i++) {
    const b = A._frame(s, i / 400);
    if (prev) ['elb1', 'elb2', 'knee1', 'knee2'].forEach(j => { worst = Math.max(worst, d(b[j], prev[j])); });
    prev = b;
  }
  if (worst > 14) jumps.push(x.n + ' (' + Math.round(worst) + ')');
});
t('אין קפיצות מפרק', jumps, []);

console.log('=== מנוע התנועה ונאמנות התנועה (דצמבר 2026) ===');
/* לכל תרגיל בספרייה מוגדרים סוג התנועה ושלב המאמץ — מהם נגזרים הקצב, התווית שמעל ההדמיה וזוהר השריר */
t('לכל תרגיל בספרייה מוגדר סוג התנועה', X.ALL.filter(x => !NO_DEMO.test(x.n) && !A.analysis(x.n)).map(x => x.n), []);
t('קפיצה לרוחק — בלי הדמיה', A.classify('קפיצה לרוחק'), null);
/* איזה מעבר קונצנטרי — נמדד מהזוויות בפועל, לא מרשימה ידנית */
const cf = n => A.analysis(n).conc[0];
t('סקוואט מתחיל בירידה (אקסצנטרי)', cf('סקוואט גבי במוט'), false);
t('לחיצת חזה מתחילה בהורדה', cf('לחיצת חזה במוט'), false);
t('שכיבת סמיכה מתחילה בירידה', cf('שכיבות סמיכה'), false);
t('דדליפט רומני מתחיל בירידה', cf('דדליפט רומני במוט'), false);
t('דדליפט מתחיל במשיכה מהרצפה', cf('דדליפט קלאסי במוט'), true);
t('לחיצת כתפיים מתחילה בלחיצה', cf('לחיצת כתפיים במוט בעמידה'), true);
t('לחיצת חזה במכונה מתחילה מהחזה', cf('לחיצת חזה במכונה'), true);
t('מתח מתחיל במשיכה', cf('מתח אחיזה רחבה'), true);
t('כפיפת מרפקים מתחילה בכפיפה', cf('כפיפת מרפקים במוט'), true);
t('כפיפת אמות הפוכה — פשיטה קונצנטרית', cf('כפיפת שורש כף יד הפוכה במוט (כפיפת אמות הפוכה)'), true);
t('חתירה הפוכה מתחילה במשיכה', cf('חתירה הפוכה (אוסטרלי)'), true);
t('סופרמן מתחיל בהרמה', cf('סופרמן'), true);
/* 24.12.2026, אראל: "תוריד את המצב האנטומי לגמרי מההדמיות" — אין לשונית ניתוח, אין שלד,
   אין קשתות זווית ואין טבלת מפרקים. נשארים ההדמיה הרגילה, ההסבר והסרטון */
{ const src = fs.readFileSync(__dirname + '/../anim.js', 'utf8');
  t('אין מצב ניתוח אנטומי בקוד', ['ניתוח אנטומי', 'xray', 'skeletonSide', 'anPanel', 'data-antoggle', 'גוניומטר: קו'].filter(k => src.indexOf(k) >= 0), []);
  t('אין פונקציות ניתוח בממשק', [typeof A.analyze, typeof A.oppAct, 'panel' in A.analysis('סקוואט גבי במוט'), 'rom' in A.analysis('סקוואט גבי במוט')], ['undefined', 'undefined', false, false]); }

const flex = (a, j, c) => { const u = [j[0] - a[0], j[1] - a[1]], v = [c[0] - j[0], c[1] - j[1]];
  return Math.round(Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI); };
const fr2 = (n, tt) => A._frame(A._build(A.classify(n), n), tt);
/* עד דצמבר 2026: חתירה הפוכה צוירה על הבטן וסופרמן על הגב */
t('חתירה הפוכה — פנים למעלה', A._build(A.classify('חתירה הפוכה (אוסטרלי)')).kf[0].p.torso < 0, true);
t('סופרמן — על הבטן', A._build(A.classify('סופרמן')).kf[0].p.torso > 0, true);
{ const b = fr2('לחיצת כתפיים במוט בעמידה', 0);
  t('לחיצת כתפיים: בפתיחה המרפק מתחת לכתף והאמה עולה אל המוט', b.elb1[1] > b.sh[1] && b.wr1[1] < b.elb1[1], true); }
{ let worst = 0; for (let i = 0; i <= 100; i++) { const b = fr2('לחיצת כתפיים במוט בעמידה', i / 100); worst = Math.max(worst, b.sh[0] - b.elb1[0]); }
  t('לחיצת כתפיים: המרפק לא עובר אל מאחורי הגב', worst < 6, true); }
{ const b = fr2('דדליפט קלאסי במוט', 0), mid = (b.ank1[0] + b.toe1[0]) / 2;
  t('דדליפט: בפתיחה האגן גבוה מהברך', b.hip[1] < b.knee1[1] - 10, true);
  t('דדליפט: המוט מעל אמצע כף הרגל', Math.abs(b.wr1[0] - mid) < 8, true); }
{ const b = fr2('דדליפט קלאסי במוט', 0.45);
  t('דדליפט: בנעילה הברך כמעט ישרה', flex(b.hip, b.knee1, b.ank1) < 8, true); }
{ let ok = true; for (let i = 30; i <= 55; i++) { const b = fr2('מתח אחיזה רחבה', i / 100); if (b.elb1[1] < b.wr1[1] || b.elb2[1] < b.wr2[1]) ok = false; }
  t('מתח: למעלה המרפקים מתחת לידיים', ok, true); }
t('פלאנק בלי תוספת — על האמות', A.classify('פלאנק').v, 'fore');
t('פלאנק גבוה — על ידיים ישרות', A.classify('פלאנק גבוה (ידיים ישרות)').v, null);
{ const b = fr2('פלאנק', 0.3); t('פלאנק אמות: המרפק מתחת לכתף ועל הרצפה', Math.abs(b.elb1[0] - b.sh[0]) < 6 && b.elb1[1] > -8, true); }
{ const s = A._build(A.classify('סיבובי ירך על ארבע')); let worst = 0;
  for (let i = 0; i <= 200; i++) { const b = A._frame(s, i / 200), sc = [(b.sh[0] + b.sh2[0]) / 2, (b.sh[1] + b.sh2[1]) / 2], hc = [(b.hip[0] + b.hip2[0]) / 2, (b.hip[1] + b.hip2[1]) / 2];
    /* כפיפת ירך = הזווית בין "הגו כלפי מטה" (מהכתף לאגן) לבין הירך */
    const u = [hc[0] - sc[0], hc[1] - sc[1]];
    [[b.knee1, b.hip], [b.knee2, b.hip2]].forEach(([kn, hp]) => { const v = [kn[0] - hp[0], kn[1] - hp[1]];
      worst = Math.max(worst, Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI); }); }
  t('סיבובי ירך על ארבע: כפיפת ירך לא מעבר ל-140°', worst <= 140, true); }

t('סיבוב חזה בישיבה עם מקל — בישיבה, לא מתיחה בעמידה', A.classify('סיבוב חזה בישיבה עם מקל', 'mob', 'other').p, 'trotseat');
t('סיבוב גו בישיבה בלי מקל נשאר טוויסט', A.classify('סיבוב גו בישיבה').p, 'twist');
console.log('=== כל תרגיל מכל זווית (דצמבר 2026) ===');
{ const bad = [], seenV = {};
  X.ALL.forEach(x => { const c = A.classify(x.n, x.m, x.e); if (!c) return; const k = c.p + (c.v || '') + c.e; if (seenV[k]) return; seenV[k] = 1;
    const s = A._build(c, x.n);
    ['side', 'front', 'back', 'side2'].forEach(v => { for (let i = 0; i <= 10; i++) { const b = A._vframe(s, i / 10, v);
      if (Object.keys(b).some(j => !b[j] || !isFinite(b[j][0]) || !isFinite(b[j][1]))) { bad.push(x.n + ' / ' + v); break; } } }); });
  t('כל התנועות מצוירות מכל ארבע הזוויות בלי ערכים שבורים', bad, []); }
{ const s = A._build(A.classify('סקוואט גבי במוט'), 'סקוואט גבי במוט'), top = A._vframe(s, 0.02, 'front'), bot = A._vframe(s, 0.5, 'front');
  t('סקוואט מלפנים: האגן יורד והברכיים נשארות מעל כפות הרגליים', bot.hc[1] - top.hc[1] > 30 && Math.abs(bot.knee1[0] - bot.ank1[0]) < 12, true); }
{ const s = A._build(A.classify('הרחקות צד במשקולות'), 'הרחקות צד במשקולות'), up = A._vframe(s, 0.5, 'side'), dn = A._vframe(s, 0.02, 'side');
  t('הרחקות צד מהצד: הזרוע מתקצרת כשהיא עולה אלינו', Math.hypot(up.wr1[0] - up.sh[0], up.wr1[1] - up.sh[1]) < Math.hypot(dn.wr1[0] - dn.sh[0], dn.wr1[1] - dn.sh[1]), true); }

/* ציור אמיתי (לא רק חישוב): כל צירוף של תנועה, ציוד ומתקן בספרייה, בכל
   זווית. סקוואט בסמית׳ מלפנים נפל כאן על חריגה ונשאר ריק (דצמבר 2026) */
{ global.Path2D = global.Path2D || function () { ['moveTo', 'lineTo', 'arc', 'closePath', 'bezierCurveTo', 'quadraticCurveTo', 'ellipse', 'rect'].forEach(f => { this[f] = () => {}; }); };
  const noop = () => {}, mk = () => { const g = new Proxy({}, { get: (o, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 }) : (o[k] !== undefined ? o[k] : noop), set: (o, k, v) => { o[k] = v; return true; } });
    return { width: 300, height: 300, clientWidth: 300, getContext: () => g }; };
  const bad = [], seen = {};
  X.ALL.forEach(x => { const c = A.classify(x.n, x.m, x.e); if (!c) return; const s0 = A._build(c, x.n); const k = c.p + (c.v || '') + (s0.hold || '') + (s0.props || []).map(p => p.k).join(); if (seen[k]) return; seen[k] = 1;
    ['side', 'front', 'back', 'side2'].forEach(v => { try { A._draw(mk(), Object.assign({}, s0, { view: v, fig: 'm' }), 0.5, false, true); } catch (e) { bad.push(x.n + ' / ' + v + ': ' + e.message); } }); });
  t('כל צירוף תנועה-ציוד-מתקן מצויר בכל ארבע הזוויות בלי שגיאה', bad.slice(0, 5), []);
  t('שכיבה על הצד שצוירה מלפנים — רק מלפנים ומאחור', A.views('פלאנק צידי'), ['front', 'back']);
  t('תרגיל בעמידה — כל ארבע הזוויות', A.views('סקוואט גבי במוט').length, 4); }

console.log('=== הסברים: טעויות, נשימה, להקל ולהקשות (דצמבר 2026) ===');
{ const bad = [];
  X.ALL.forEach(x => {
    const tp = A._tips(x.n); if (!tp) return;
    const txt = [tp.b, tp.e, tp.h].concat(tp.m).join(' ');
    if (tp.m.length < 2 || !tp.e || !tp.h || !tp.b || /undefined|null|NaN/.test(txt)) bad.push(x.n);
  });
  t('לכל תרגיל בספרייה: 2 טעויות לפחות, להקל, להקשות ונשימה', bad.slice(0, 5), []);
  t('סקוואט — נעילת ליבה לפני הירידה', /לפני הירידה/.test(A._tips('סקוואט גבי במוט').b), true);
  t('דדליפט — נעילת ליבה לפני המשיכה', /לפני המשיכה/.test(A._tips('דדליפט קלאסי במוט').b), true);
  t('כפיפת מרפקים — נשיפה בהרמה', /^נשיפה בהרמה/.test(A._tips('כפיפת מרפקים במשקולות').b), true);
  t('פלאנק — לא לעצור את הנשימה', /בלי לעצור/.test(A._tips('פלאנק').b), true);
  t('מתיחה — נשיפה ארוכה', /נשיפה ארוכה/.test(A._tips('מתיחת יונה').b), true);
  t('סקוואט קפיצה — נשיפה בפיצוץ', /פיצוץ/.test(A._tips('סקוואט קפיצה').b), true);
  t('שכיבות בשיפוע — להקל: משטח גבוה', A._tips('שכיבות סמיכה בשיפוע (ידיים גבוה)').e, 'משטח גבוה יותר');
  t('ישיבה בסקוואט נמוך — שורה של החזקה, לא של סקוואט', /עקבים/.test(A._tips('ישיבה בסקוואט נמוך').m[0]), true);
  /* צעד בין תנוחות: שני רגעי מנוחה בתבנית כוח, בתוך החזרה */
  const R = A._rest(A._build(A.classify('כפיפת מרפקים במשקולות'), 'כפיפת מרפקים במשקולות'));
  t('שני רגעי מנוחה בכפיפת מרפקים', R.length === 2 && R[0] < R[1] && R[1] < 1, true); }

console.log('=== מכונות אמיתיות (דצמבר 2026) ===');
{ const mk = n => { const c = A.classify(n); return c ? (A._build(c, n).mach || '') : null; };
  [['עליות עקבים בעמידה במכונה', 'calfstand'], ['עליות עקבים בישיבה במכונה', 'calfseat'], ['סקוואט בסמית׳', 'smith'], ['לאנג׳ בסמית׳', 'smith'], ['עליות עקבים בסמית׳', 'smith'],
   ['פשיטת ברך במכונה', 'legext'], ['לחיצת רגליים', 'legpress'], ['כפיפת ברך בשכיבה במכונה', 'legcurl'], ['כפיפת ברך בישיבה במכונה', 'legcurlseat'], ['משיכת פולי עליון', 'pulldown'],
   ['חתירה בפולי תחתון', 'cablerow'], ['פשיטת מרפק בפולי עם חבל', 'cable'], ['פרפר בכבלים גבוה', 'cable'], ['היפר-אקסטנשן', 'hyper'], ['מרחיקים במכונה', 'hipmach'],
   ['לחיצת חזה במכונה', 'pressmach'], ['הק סקוואט', 'hack'], ['מתח במכונת סיוע', 'assist'], ['הליכון — ריצה קלה', 'tread'], ['מכונת חתירה', 'rower'], ['אופני כושר', 'bike']]
    .forEach(q => t(q[0] + ' — ' + q[1], mk(q[0]), q[1]));
  t('ספרינט בחוץ — בלי הליכון', mk('ספרינטים'), '');
  t('סקוואט עם מוט — בלי מכונה', mk('סקוואט גבי במוט'), '');
  /* עליות עקבים בעמידה: הבהונות על המדרגה (גובה 15), והעקב יורד מתחת לה במנוחה */
  const cs = A._build(A.classify('עליות עקבים בעמידה במכונה'), 'עליות עקבים בעמידה במכונה'), f0 = A._frame(cs, 0.02), f1 = A._frame(cs, 0.5);
  t('הבהונות על המדרגה', Math.abs(f0.toe1[1] + 15) < 4 && Math.abs(f1.toe1[1] + 15) < 4, true);
  t('במנוחה העקב מתחת לשפת המדרגה', f0.ank1[1] > -15, true);
  /* לחיצת רגליים 45°: הכפות נעות באלכסון של 45 מעלות */
  const lp = A._build(A.classify('לחיצת רגליים'), 'לחיצת רגליים'), r0 = lp.res[0].f1, r1 = lp.res[1].f1;
  t('המזחלת באלכסון 45°', Math.abs(Math.abs(Math.atan2(r0[1] - r1[1], r0[0] - r1[0]) * 180 / Math.PI) - 45) < 4, true);
  /* מכונה שמציירת את המוט / הכרית בעצמה — ההחזקה הישנה לא מצוירת פעמיים */
  t('בעליות עקבים בעמידה אין מוט על הגב', cs.hold === 'back' && cs.mach === 'calfstand', true); }

console.log('=== מוטות, ידיות וחבלים (דצמבר 2026) ===');
{ const gr = n => { const x = X.ALL.find(y => y.n === n), c = x ? A.classify(x.n, x.m, x.e) : A.classify(n); return c ? (A._build(c, n).gear || {}) : null; };
  [['לחיצת חזה במוט', 'oly'], ['דדליפט קלאסי במוט', 'oly'], ['דדליפט מוט משושה', 'hex'], ['כפיפת מרפקים במוט EZ', 'ez'], ['כפיפת מרפקים במוט W', 'w'],
   ['פשיטת מרפק בשכיבה במוט W (צרפתי)', 'w'], ['כפיפת מרפקים במוט קצר', 'short'], ['אפרייט רואו במוט', 'short'], ['סקוואט קדמי במוט', 'oly']].forEach(q => t(q[0] + ' — מוט ' + q[1], (gr(q[0]) || {}).bar, q[1]));
  [['פשיטת מרפק בפולי עם חבל', 'rope'], ['פשיטת מרפק בפולי ידית ישרה', 'straight'], ['פשיטת מרפק בפולי עם מוט EZ', 'ez'], ['פשיטת מרפק בפולי עם ידית V', 'vbar'],
   ['משיכת פולי עליון', 'latbar'], ['משיכת פולי עליון עם ידית V', 'vbar'], ['חתירה בפולי תחתון', 'vbar'], ['חתירה בפולי תחתון אחיזה רחבה', 'latbar'],
   ['פייס פול בכבל', 'rope'], ['פרפר בכבלים גבוה', 'dhandle'], ['בעיטה לאחור בכבל', 'ankle'], ['כפיפת מרפקים באחיזת פטיש בכבל עם חבל', 'rope']].forEach(q => t(q[0] + ' — ' + q[1], (gr(q[0]) || {}).att, q[1]));
  t('סקוואט גבי במוט — בתוך כן', (gr('סקוואט גבי במוט') || {}).rack, 'squat');
  t('לחיצת חזה במוט — עמודים בראש הספסל', (gr('לחיצת חזה במוט') || {}).rack, 'bench');
  t('לחיצת חזה במשקולות — בלי כן', (gr('לחיצת חזה במשקולות') || {}).rack, undefined);
  t('סקוואט קדמי — המוט מלפנים', A._build(A.classify('סקוואט קדמי במוט'), 'סקוואט קדמי במוט').hold, 'front');
  /* כל וריאציה חדשה בספרייה מקבלת הדמיה והסבר */
  ['כפיפת מרפקים במוט W', 'פשיטת מרפק בשכיבה במוט W (צרפתי)', 'כפיפת מרפקים במוט W בסקוט', 'כפיפת מרפקים במוט קצר', 'דדליפט רומני במוט קצר', 'כפיפת מרפקים בכבל עם מוט EZ',
   'פשיטת מרפק בפולי עם מוט EZ', 'פשיטת מרפק בפולי עם ידית V', 'משיכת פולי עליון עם ידית V', 'חתירה בפולי תחתון אחיזה רחבה'].forEach(n => {
    const x = X.ALL.find(y => y.n === n); t('בספרייה עם הדמיה: ' + n, !!(x && A.classify(x.n, x.m, x.e)), true); }); }

console.log('=== הדמויות: כתפיים, גופייה, נעליים (24.12.2026) ===');
/* אראל: "תשפר את הדמויות שוב". הבדיקות כאן שומרות על מה שתוקן: ציור מלא (לא ממוזער) של שתי
   הדמויות בכל זווית בלי שגיאה, ושתי מתיחות שבהן הכתפיים עלו במקום לרדת והצוואר נמתח */
{ const noop = () => {}, calls = {}, mk = () => { const g = new Proxy({}, { get: (o, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 })
      : (o[k] !== undefined ? o[k] : (...a) => { calls[k] = (calls[k] || 0) + 1; if (k === 'ellipse' && (!(a[2] >= 0) || !(a[3] >= 0))) throw new Error('ellipse radius ' + a[2] + ',' + a[3]); if (k === 'arc' && !(a[2] >= 0)) throw new Error('arc radius ' + a[2]); }),
      set: (o, k, v) => { o[k] = v; return true; } });
    return { width: 600, height: 600, clientWidth: 300, getContext: () => g }; };
  const bad = [], seen = {};
  X.ALL.forEach(x => { const c = A.classify(x.n, x.m, x.e); if (!c) return; const s0 = A._build(c, x.n); const k = c.p + (c.v || '') + (s0.hold || ''); if (seen[k]) return; seen[k] = 1;
    ['m', 'f'].forEach(g => [null, 'side', 'front', 'back', 'side2'].forEach(v => [0.04, 0.5].forEach(tt => {
      try { A._draw(mk(), Object.assign({}, s0, { view: v, fig: g }), tt, false, false); } catch (e) { bad.push(x.n + ' / ' + g + ' / ' + v + ': ' + e.message); } }))); });
  t('ציור מלא של הגבר ושל האישה, בכל תנועה ובכל זווית, בלי שגיאה ובלי רדיוס שלילי', bad.slice(0, 5), []);
  t('הציור המלא באמת רץ (אלפי צורות)', calls.fill > 5000 && calls.stroke > 2000, true); }
{ const n = 'מתיחת מקרבים בישיבה רחבה', s = A._build(A.classify(n), n), a = A._frame(s, 0.02), b = A._frame(s, 0.5);
  t('ישיבה רחבה: בכפיפה קדימה קו הכתפיים והראש יורדים (לא צוואר ארוך)', b.sc[1] > a.sc[1] + 20 && b.head[1] > a.head[1] + 20, true);
  t('ישיבה רחבה: הידיים מגיעות אל הרצפה', b.wr1[1] > -30, true); }
{ const n = 'המסור (פילאטיס)', s = A._build(A.classify(n), n), a = A._frame(s, 0.02), b = A._frame(s, 0.3);
  t('המסור: בהטיה הגו מתקצר ולא מתארך', Math.hypot(b.sc[0] - b.hc[0], b.sc[1] - b.hc[1]) < Math.hypot(a.sc[0] - a.hc[0], a.sc[1] - a.hc[1]), true); }
/* אורך הצוואר על המסך: המרחק מקו הכתפיים לראש לא גדל באף תנועה שמצוירת מלפנים */
{ const long = [], seen = {};
  X.ALL.forEach(x => { const c = A.classify(x.n, x.m, x.e); if (!c) return; const k = c.p + (c.v || ''); if (seen[k]) return; seen[k] = 1; const s = A._build(c, x.n); if (!s.front) return;
    for (let i = 0; i <= 20; i++) { const b = A._frame(s, i / 20), d = Math.hypot(b.sc[0] - b.hc[0], b.sc[1] - b.hc[1]); if (d > 78 + 16) { long.push(x.n + ' (' + Math.round(d) + ')'); break; } } });
  t('מלפנים: קו הכתפיים לא מתרחק מהאגן מעבר לאורך הגו (חוץ מהרמת כתפיים)', long, []); }

console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
process.exit(fail ? 1 : 0);
