/* בדיקות ל"דוח מצב" — התסריט בלבד, בלי דפדפן.

   מה שאסור שיישבר בשקט:
   1. העברית שמוקראת בקול: יחיד, זוגי ורבים, ופועל לפי המין של המתאמן.
   2. אין סכומים, ואין שמות של מי שלא שילם במה שנאמר בקול.
   3. בלי הדיווחים מהשרת לא מכריזים על מתאמנים ש"נעלמו".
   4. הפנייה למאמן בלי מין — המערכת משמשת גם מאמנות. */
const fs = require('fs');
global.window = {};
eval(fs.readFileSync(__dirname + '/../brief.js', 'utf8'));
const B = global.window.EBBrief;

let pass = 0, fail = 0;
function t(name, got, want) {
  const ok = got === want;
  ok ? pass++ : fail++;
  if (!ok) console.log('FAIL  ' + name + '\n      got=' + got + '\n      want=' + want);
}
const sec = name => console.log('=== ' + name + ' ===');
const scene = (F, id) => B.script(F).scenes.filter(s => s.id === id)[0];
const said = (F, id) => { const s = scene(F, id); return s ? s.say.join(' ') : null; };
const ids = F => B.script(F).scenes.map(s => s.id).join(',');
const base = o => Object.assign({ coach: 'אראל', hour: 9, today: '2026-12-31', n: 12, total: 13, trained: 9, workouts: 23, workoutsPrev: 19,
  weighins: 7, planned: 34, weeks: [12, 15, 14, 18, 20, 17, 19, 23], logsReady: true, month: 'דצמבר', payDue: true }, o || {});
const M = (id, name, o) => Object.assign({ id, name, gender: 'זכר' }, o || {});
const Fm = (id, name, o) => Object.assign({ id, name, gender: 'נקבה' }, o || {});

sec('שמות');
t('שם אחד', B.joinNames([M('a', 'יוסי לוי')]), 'יוסי');
t('שני שמות', B.joinNames([M('a', 'יוסי לוי'), Fm('b', 'דנה כהן')]), 'יוסי ודנה');
t('שלושה שמות', B.joinNames([M('a', 'יוסי'), Fm('b', 'דנה'), M('c', 'רון')]), 'יוסי, דנה ורון');
t('יותר משלושה', B.joinNames([M('a', 'יוסי'), Fm('b', 'דנה'), M('c', 'רון'), M('d', 'גיא'), M('e', 'תומר')]), 'יוסי, דנה, רון ועוד 2');
t('אחד מעבר לשלושה', B.joinNames([M('a', 'יוסי'), Fm('b', 'דנה'), M('c', 'רון'), M('d', 'גיא')]), 'יוסי, דנה, רון ועוד אחד');
t('תחילית ל', B.joinNames([M('a', 'יוסי'), Fm('b', 'דנה'), M('c', 'רון')], 3, 'ל'), 'ליוסי, לדנה ולרון');
t('רשימה ריקה', B.joinNames([]), '');

sec('פתיחה');
t('בוקר', scene(base(), 'intro').say[0], 'בוקר טוב, אראל.');
t('צהריים', scene(base({ hour: 13 }), 'intro').say[0], 'צהריים טובים, אראל.');
t('ערב', scene(base({ hour: 19 }), 'intro').say[0], 'ערב טוב, אראל.');
t('לילה', scene(base({ hour: 23 }), 'intro').say[0], 'לילה טוב, אראל.');
t('בלי שם מאמן', scene(base({ coach: '' }), 'intro').say[0], 'בוקר טוב.');
t('תאריך', scene(base(), 'intro').say[1], 'יום חמישי, 31 בדצמבר.');
t('הכול מסודר', scene(base(), 'intro').say[2], 'הכול מסודר. אין היום שום דבר דחוף.');
t('נושא אחד', scene(base({ unpaid: [M('a', 'יוסי')] }), 'intro').say[2], 'יש היום נושא אחד על הפרק.');
t('שני נושאים', scene(base({ unpaid: [M('a', 'יוסי')], risk: [M('b', 'רון', { days: 12 })] }), 'intro').say[2], 'יש היום שני נושאים על הפרק.');

sec('השבוע');
t('עלייה', said(base(), 'week'), 'השבוע התאמנו 9 מתוך 12 מתאמנים. נרשמו 23 אימונים, 4 יותר מהשבוע שעבר. זה 68 אחוז מהאימונים שתוכננו לשבוע.');
t('ירידה', scene(base({ workouts: 10, workoutsPrev: 12, planned: 0 }), 'week').say[1], 'נרשמו 10 אימונים, שניים פחות מהשבוע שעבר.');
t('אחד יותר', scene(base({ workouts: 5, workoutsPrev: 4, planned: 0 }), 'week').say[1], 'נרשמו 5 אימונים, אחד יותר מהשבוע שעבר.');
t('בלי שינוי', scene(base({ workouts: 8, workoutsPrev: 8, planned: 0 }), 'week').say[1], 'נרשמו 8 אימונים, בדיוק כמו בשבוע שעבר.');
t('אימון אחד', scene(base({ workouts: 1, workoutsPrev: 0, planned: 0 }), 'week').say[1], 'נרשם אימון אחד, אחד יותר מהשבוע שעבר.');
t('שני אימונים', scene(base({ workouts: 2, workoutsPrev: 2, planned: 0 }), 'week').say[1], 'נרשמו שני אימונים, בדיוק כמו בשבוע שעבר.');
t('אף אחד לא התאמן', scene(base({ trained: 0, workouts: 0, workoutsPrev: 0 }), 'week').say.join(' '), 'השבוע עוד אף מתאמן לא דיווח על אימון.');
t('מתאמן יחיד', scene(base({ n: 1, total: 1, trained: 1, workouts: 3, workoutsPrev: 3, planned: 3 }), 'week').say[0], 'המתאמן שלך התאמן השבוע.');
t('מעל המתוכנן', scene(base({ workouts: 40, planned: 34 }), 'week').say[2], 'זה יותר ממה שתוכנן לשבוע.');
t('בלי תכנון אין אחוז', scene(base({ planned: 0 }), 'week').say.length, 2);
t('האחוז בפאנל לא עובר 100', scene(base({ workouts: 40, planned: 34 }), 'week').panel.pct, 100);

sec('היום');
t('אין מה לומר על היום', scene(base(), 'today'), undefined);
const ses = [Fm('a', 'דנה כהן', { time: '17:00', status: 'scheduled' }), M('b', 'יוסי לוי', { time: '19:00', status: 'scheduled' })];
t('שני אימונים ביומן', said(base({ sessionsToday: ses, nowHM: '09:10' }), 'today'), 'היום יש ביומן שני אימונים. הבא בשעה 17:00, עם דנה.');
t('האימון הבא לפי השעה', scene(base({ sessionsToday: ses, nowHM: '18:00' }), 'today').say[1], 'הבא בשעה 19:00, עם יוסי.');
t('כולם כבר עברו', scene(base({ sessionsToday: ses, nowHM: '21:00' }), 'today').say.length, 1);
t('אימון אחד ביומן', scene(base({ sessionsToday: [ses[0]], nowHM: '09:00' }), 'today').say[0], 'היום יש ביומן אימון אחד.');
t('דיווחה היום', said(base({ reportedToday: [Fm('a', 'דנה כהן')] }), 'today'), 'דנה כבר דיווחה היום על אימון.');
t('דיווחו היום', said(base({ reportedToday: [Fm('a', 'דנה'), M('b', 'רון'), M('c', 'גיא')] }), 'today'), '3 מתאמנים כבר דיווחו היום על אימון: דנה, רון וגיא.');
t('אתמול, אחד', said(base({ reportedYesterday: [M('b', 'רון')] }), 'today'), 'רון דיווח אתמול על אימון.');
t('אתמול, שניים', said(base({ reportedYesterday: [M('b', 'רון'), Fm('a', 'דנה')] }), 'today'), 'אתמול דיווחו על אימון שני מתאמנים: רון ודנה.');

sec('כאב ועומס');
t('מתאמנת אחת', said(base({ pains: [Fm('d', 'מאיה שלום', { whenSay: 'אתמול', note: 'כואבת לי הכתף' })] }), 'body'), 'מאיה דיווחה על כאב אתמול. כדאי לבדוק איתה לפני האימון הבא.');
t('מתאמן אחד בלי מועד', said(base({ pains: [M('d', 'עומר כהן', { whenSay: '' })] }), 'body'), 'עומר דיווח על כאב. כדאי לבדוק איתו לפני האימון הבא.');
t('שניים', said(base({ pains: [M('d', 'עומר'), Fm('e', 'מאיה')] }), 'body'), 'שני מתאמנים דיווחו על כאב: עומר ומאיה. כדאי לבדוק איתם לפני האימון הבא.');
t('רצף קשה בלבד', said(base({ hard: [M('e', 'עומר כהן', { n: 3 })] }), 'body'), 'עומר סימן "קשה" 3 אימונים ברצף. אולי כדאי להוריד עומס.');
t('רצף קשה, מתאמנת', scene(base({ hard: [Fm('e', 'שיר', { n: 2 })] }), 'body').say[0], 'שיר סימנה "קשה" 2 אימונים ברצף.');
t('כאב צובע את הפאנל באדום', scene(base({ pains: [M('d', 'עומר')] }), 'body').tone, 'bad');
t('ההערה נשארת על המסך בלבד', /כואבת לי הכתף/.test(said(base({ pains: [Fm('d', 'מאיה', { note: 'כואבת לי הכתף' })] }), 'body')), false);
t('וההערה כן בפאנל', scene(base({ pains: [Fm('d', 'מאיה', { note: 'כואבת לי הכתף' })] }), 'body').panel.rows[0].sub, '"כואבת לי הכתף"');

sec('מתקררים');
t('אחד עם ימים', said(base({ risk: [M('f', 'תומר גל', { days: 12 })] }), 'risk'), 'תומר בלי פעילות כבר 12 ימים. הודעה קצרה היום יכולה להחזיר אותו.');
t('אחת שלא דיווחה', said(base({ risk: [Fm('f', 'ליאל', { days: null })] }), 'risk'), 'ליאל עוד לא דיווחה על שום פעילות. הודעה קצרה היום יכולה להחזיר אותה.');
t('כמה', said(base({ risk: [M('f', 'תומר', { days: 12 }), Fm('g', 'שיר', { days: 15 }), M('h', 'גיא', { days: 20 })] }), 'risk'), '3 מתאמנים בלי פעילות עשרה ימים ומעלה: תומר, שיר וגיא. הודעה קצרה היום יכולה להחזיר אותם.');
t('בלי דיווחים מהשרת לא מכריזים', scene(base({ logsReady: false, risk: [M('f', 'תומר', { days: 12 })] }), 'risk'), undefined);
t('וזה גם לא נספר כנושא', scene(base({ logsReady: false, risk: [M('f', 'תומר', { days: 12 })] }), 'intro').say[2], 'הכול מסודר. אין היום שום דבר דחוף.');
t('שורה בפאנל לפי מין', scene(base({ risk: [Fm('f', 'ליאל', { days: null })] }), 'risk').panel.rows[0].sub, 'עוד לא דיווחה על פעילות');

sec('תוכניות');
t('הסתיימה, אחד', said(base({ ended: [M('i', 'איתי בר')] }), 'plans'), 'התוכנית של איתי הסתיימה. זה הזמן לדבר איתו על המשך.');
t('מסתיימת השבוע, אחת', said(base({ ending: [Fm('h', 'נטע', { left: 1 })] }), 'plans'), 'התוכנית של נטע מסתיימת השבוע. זה הזמן לדבר איתה על המשך.');
t('בעוד שבועיים', scene(base({ ending: [M('h', 'נועם', { left: 2 })] }), 'plans').say[0], 'התוכנית של נועם מסתיימת בעוד שבועיים.');
t('בעוד 4 שבועות', scene(base({ ending: [M('h', 'נועם', { left: 4 })] }), 'plans').say[0], 'התוכנית של נועם מסתיימת בעוד 4 שבועות.');
t('גם וגם', said(base({ ended: [M('i', 'איתי')], ending: [M('h', 'נועם', { left: 1 })] }), 'plans'), 'התוכנית של איתי הסתיימה. התוכנית של נועם מסתיימת השבוע. זה הזמן לדבר איתם על המשך.');
t('כמה שמסיימים', scene(base({ ending: [M('h', 'נועם', { left: 3 }), Fm('k', 'דנה', { left: 4 })] }), 'plans').say[0], 'שני מתאמנים מסיימים תוכנית בחודש הקרוב: נועם ודנה.');

sec('תשלומים — בלי סכומים ובלי שמות בקול');
const unp = [M('a', 'יוסי לוי'), Fm('b', 'דנה כהן'), M('c', 'רון אבני'), M('d', 'תומר גל')];
t('ארבעה', said(base({ unpaid: unp }), 'pay'), '4 מתאמנים עוד לא שילמו על דצמבר.');
t('אחד', said(base({ unpaid: [unp[0]] }), 'pay'), 'מתאמן אחד עוד לא שילם על דצמבר.');
t('שניים', said(base({ unpaid: unp.slice(0, 2) }), 'pay'), 'שני מתאמנים עוד לא שילמו על דצמבר.');
t('לפני יום התשלום — שקט', scene(base({ unpaid: unp, payDue: false }), 'pay'), undefined);
t('ולא נספר כנושא', scene(base({ unpaid: unp, payDue: false }), 'intro').say[2], 'הכול מסודר. אין היום שום דבר דחוף.');
t('השמות לא נאמרים', /יוסי|דנה|רון|תומר/.test(said(base({ unpaid: unp }), 'pay')), false);
const everything = base({
  sessionsToday: ses, nowHM: '09:10', reportedToday: [M('c', 'רון אבני')],
  pains: [Fm('d', 'מאיה שלום', { whenSay: 'אתמול', note: 'כואבת לי הכתף' })], hard: [M('e', 'עומר כהן', { n: 3 })],
  risk: [M('f', 'תומר עמית', { days: 12 }), Fm('g', 'שיר אלון', { days: 15 })],
  ending: [M('h', 'נועם פרץ', { left: 1 })], ended: [M('i', 'איתי בר')], unpaid: unp,
  checkins: [Fm('g', 'שיר אלון')], noProgram: [Fm('j', 'ליאל דהן')],
  top: [Fm('a', 'דנה כהן', { n: 5 }), M('c', 'רון אבני', { n: 4 })],
  prs: [M('c', 'רון אבני', { exercise: 'סקוואט', value: 120 })], birthdays: [M('b', 'יוסי לוי', { age: 31 })]
});
const all = B.text(everything);
t('אין סימן שקל בדוח', /₪|ש״ח|שקל/.test(all), false);
t('אין ערכים שבורים בדוח', /undefined|null|NaN|\[object/.test(all), false);

sec('עוד על השולחן');
t('צ׳ק-אין אחד', said(base({ checkins: [Fm('g', 'שיר')] }), 'desk'), 'צ׳ק-אין חודשי אחד דורש תשומת לב: שיר.');
t('שלושה', said(base({ checkins: [Fm('g', 'שיר'), M('a', 'רון'), M('b', 'גיא')] }), 'desk'), '3 צ׳ק-אינים חודשיים דורשים תשומת לב: שיר, רון וגיא.');
t('בלי תוכנית, אחת', said(base({ noProgram: [Fm('j', 'ליאל')] }), 'desk'), 'לליאל עדיין אין תוכנית אימון.');
t('בלי תוכנית, כמה', said(base({ noProgram: [Fm('j', 'ליאל'), M('k', 'גיא')] }), 'desk'), 'אצל שני מתאמנים עדיין אין תוכנית אימון.');

sec('נקודות אור');
t('הכי עקבית', scene(base({ top: [Fm('a', 'דנה כהן', { n: 5 }), M('c', 'רון', { n: 4 })] }), 'wins').say[0], 'הכי עקבית השבוע: דנה, עם 5 אימונים.');
t('הכי עקבי', scene(base({ top: [M('c', 'רון', { n: 4 })] }), 'wins').say[0], 'הכי עקבי השבוע: רון, עם 4 אימונים.');
t('תיקו', scene(base({ top: [M('c', 'רון', { n: 4 }), Fm('a', 'דנה', { n: 4 }), M('b', 'גיא', { n: 2 })] }), 'wins').say[0], 'הכי עקביים השבוע: רון ודנה, עם 4 אימונים כל אחד.');
t('אימון אחד אינו עקביות', scene(base({ top: [M('c', 'רון', { n: 1 })] }), 'wins'), undefined);
t('שיא', scene(base({ prs: [Fm('a', 'דנה', { exercise: 'דדליפט' })] }), 'wins').say[0], 'דנה קבעה שיא אישי חדש בדדליפט.');
t('כמה שיאים', scene(base({ prs: [Fm('a', 'דנה'), M('b', 'רון')] }), 'wins').say[0], 'נרשמו 2 שיאים אישיים חדשים.');
t('יום הולדת לבד', scene(base({ birthdays: [M('b', 'יוסי')] }), 'wins').say[0], 'ליוסי יש היום יום הולדת.');
t('יום הולדת אחרי משפט', scene(base({ top: [M('c', 'רון', { n: 4 })], birthdays: [M('b', 'יוסי')] }), 'wins').say[1], 'וליוסי יש היום יום הולדת.');

sec('סיכום: דבר אחד לעשות קודם');
const endLine = F => scene(F, 'end').say[0];
t('כאב קודם לכול', endLine(everything), 'הדבר הראשון להיום: לבדוק מה שלום מאיה.');
t('אחריו תוכנית שהסתיימה', endLine(base({ ended: [M('i', 'איתי')], risk: [M('f', 'תומר', { days: 12 })], unpaid: unp })), 'הדבר הראשון להיום: לסגור המשך עם איתי.');
t('אחריו מי שמתקרר', endLine(base({ risk: [M('f', 'תומר', { days: 12 }), Fm('g', 'שיר', { days: 15 }), M('h', 'גיא', { days: 30 })], unpaid: unp })), 'הדבר הראשון להיום: לשלוח הודעה לתומר, לשיר ועוד אחד.');
t('אחריו תוכנית שמסתיימת', endLine(base({ ending: [M('h', 'נועם', { left: 1 })], unpaid: unp })), 'הדבר הראשון להיום: לדבר על המשך עם נועם.');
t('אחריו תשלומים', endLine(base({ unpaid: unp })), 'הדבר הראשון להיום: לשלוח תזכורות תשלום.');
t('בלי תוכנית', endLine(base({ noProgram: [Fm('j', 'ליאל'), M('k', 'גיא')] })), 'הדבר הראשון להיום: לבנות תוכנית לליאל ולגיא.');
t('כלום', endLine(base()), 'אין היום משהו דחוף. אפשר להתרכז באימונים.');
t('פרידה בבוקר', scene(base(), 'end').say[1], 'זה הדוח. שיהיה יום חזק.');
t('פרידה בערב', scene(base({ hour: 19 }), 'end').say[1], 'זה הדוח. ערב טוב.');
t('כפתור לתיק', scene(everything, 'end').panel.cta.arg, 'd');
t('כפתור לתשלומים', scene(base({ unpaid: unp }), 'end').panel.cta.view, 'money');

sec('סדר הסצנות');
t('הכול', ids(everything), 'intro,week,today,body,risk,plans,pay,desk,wins,end');
t('יום שקט', ids(base()), 'intro,week,end');
t('חמישה נושאים', B.script(everything).topics, 5);

sec('מערכת ריקה');
const empty = { coach: 'אראל', hour: 20, today: '2026-12-31', n: 0, total: 0 };
t('שתי סצנות', ids(empty), 'intro,end');
t('המשפט', B.script(empty).scenes[0].say[2], 'עוד אין מתאמנים במערכת.');
t('כפתור מתאמן חדש', B.script(empty).scenes[1].panel.cta.fn, 'new');
t('בלי עובדות בכלל לא נופל', ids(undefined), 'intro,end');

sec('הפנייה למאמן בלי מין');
t('אין פנייה בזכר או בנקבה', /(^|[\s,.])(אתה|את|שים|שימי|תבדוק|תבדקי|כתוב|כתבי|שלח|שלחי)([\s,.]|$)/.test(all), false);
t('כל משפט נגמר בנקודה', B.script(everything).scenes.every(s => s.say.every(x => /\.$/.test(x))), true);

sec('מה שמוקרא');
t('בלי מירכאות', B.sayFix('עומר סימן "קשה" 3 אימונים ברצף.'), 'עומר סימן קשה 3 אימונים ברצף.');
t('צ׳ק-אין', B.sayFix('צ׳ק-אין חודשי אחד'), "צ'ק אין חודשי אחד");
t('משך מינימלי למשפט קצר', B.estimate('שלום.'), 1500);
t('משפט ארוך ארוך יותר', B.estimate('3 מתאמנים בלי פעילות עשרה ימים ומעלה: תומר, שיר וגיא.') > 3500, true);

console.log('\n' + (fail ? 'נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
process.exit(fail ? 1 : 0);
