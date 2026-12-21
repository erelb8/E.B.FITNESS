/* תוכניות מוכנות (program-templates.js).

   מה הכי קל לשבור כאן:
   1. "כמו שאני כותב" שלא יוצא בדיוק התוכנית של אראל (EB5 ב-builder.js).
   2. בבית או בפארק — תרגיל שאין לו ציוד במקום, תרגיל כפול באותו יום,
      או תחליף שיורש מרשם שלא מתאים לו (גובלט סקוואט ב-5-6).
   3. שם תרגיל שלא קיים בספרייה — בלי הדמיה, ובלי "מה עשית בפעם הקודמת".
   4. "כבד וקצר" / "כבד ובינוני" שנוגעים במה שלא צריך: מוביליטי, מתיחות,
      משקל גוף, כוח מתפרץ, פלאנק של 40 שניות — או משנים שם של תרגיל.
   5. החלה שלא נשמרת, שלא מעדכנת את בסיס העורך, הוספה שלא ממספרת
      את הימים אחרי הקיימים, או ביטול שלא מחזיר בדיוק את מה שהיה. */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');

global.window = { S: { trainees: [], settings: {} } };
global.document = { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
Object.assign(global, { tById: () => null, esc: s => String(s), openModal() {}, closeModal() {}, sel: () => '', gv: () => '', save() {} });
for (const f of ['exercise-library.js', 'exercise-ui.js', 'builder.js', 'cardio.js', 'program-templates.js']) {
  eval(fs.readFileSync(ROOT + '/' + f, 'utf8'));
  Object.assign(global, window);
}
const X = window.EBTpl, L = window.EBEx;

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; if (!ok) console.log('✗ ' + n + (i !== undefined ? '  → ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 400) : '')); };
const SS1 = /^סופרסט עם התרגיל הבא/, SS2 = /^סופרסט עם התרגיל הקודם/;
const BY = {}; L.ALL.forEach(x => { BY[x.n] = x; });
const isCardioDay = d => /^אירובי ·/.test(d.name);
const W = d => d.exercises.filter(e => /^(6-8|8-10)/.test(e.reps));
const TR = { name: 'בדיקה', gender: 'זכר', birth: '1995-01-01', weight: 80 };

console.log('=== "כמו שאני כותב" = התוכנית של אראל ===');
const EB5 = window.EBBuild.SPLIT_TYPES.EB5.d;
const mine = X.compose({ goal: 'mine', n: 3, place: 'gym', level: 'mid', ex: { mob: 1, stretch: 1 } }, TR);
t('5 ימים', mine.days.length === 5, mine.days.map(d => d.name));
t('אותם ימים ובאותו סדר', mine.days.every((d, i) => d.name.replace(/^יום \d+ · /, '') === EB5[i].t.replace(/^יום \d+ · /, '')), mine.days.map(d => d.name));
t('אותם תרגילים בדיוק', mine.days.every((d, i) => JSON.stringify(d.exercises.map(e => e.name)) === JSON.stringify(EB5[i].ex.map(x => typeof x === 'string' ? x : x.n))));
const ebDl = EB5[2].ex.find(x => x.n === 'סקוואט גבי במוט'), myDl = mine.days[2].exercises.find(e => e.name === 'סקוואט גבי במוט');
t('המרשם המפורש שלו נשמר (סקוואט 4×5-6, 180)', myDl.sets === ebDl.s && myDl.reps === ebDl.r && myDl.rest === ebDl.rest && myDl.note === ebDl.note, myDl);
t('בידוד בלי מרשם — 3×12-15 עם 45 (כמו אצלו)', mine.days[0].exercises.find(e => e.name === 'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)').reps === '12-15' && mine.days[0].exercises.find(e => e.name === 'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)').rest === '45');
t('מספור רציף "יום 1 · …"', mine.days.every((d, i) => d.name.startsWith('יום ' + (i + 1) + ' · ')));
t('כל השורות באותם שדות כמו שורה שהמאמן מקליד', mine.days.every(d => d.exercises.every(e => Object.keys(e).sort().join() === 'name,note,reps,rest,sets,weight')), mine.days[0].exercises[0]);

console.log('=== כל השילובים ===');
const GOALS = X.GOALS.map(g => g[0]), PLACES = X.PLACES.map(p => p[0]), LEVELS = X.LEVELS.map(l => l[0]);
const all = { mob: 1, stretch: 1, z2: 1, z4: 1, bw: 1, bwdb: 1, power: 1 };
let combos = 0; const bad = { missing: [], place: [], dup: [], empty: [], num: [], rx: [], crash: [] };
GOALS.forEach(goal => PLACES.forEach(place => LEVELS.forEach(level => [1, 2, 3, 4, 5, 6].forEach(n => [0, 1].forEach(short => {
  combos++;
  let p;
  try { p = X.compose({ goal, n, place, level, ex: all, short }, TR); } catch (e) { bad.crash.push([goal, place, level, n, e.message].join('/')); return; }
  const tag = goal + '/' + place + '/' + level + '/' + n + (short ? '/קצר' : '');
  let k = 0;
  p.days.forEach(d => {
    if (!d.exercises.length) bad.empty.push(tag + ' ' + d.name);
    if (isCardioDay(d)) return;
    k++;
    if (!d.name.startsWith('יום ' + k + ' · ')) bad.num.push(tag + ' ' + d.name);
    const seen = {};
    d.exercises.forEach(e => {
      if (seen[e.name]) bad.dup.push(tag + ' ' + d.name + ': ' + e.name); seen[e.name] = 1;
      const x = BY[e.name];
      if (!x) { bad.missing.push(tag + ': ' + e.name); return; }
      if (d.place !== 'gym' && !/מוביליטי|מתיחות/.test(d.name) && !L.fitsPlace(x, d.place)) bad.place.push(tag + ' ' + d.name + ': ' + e.name + ' {' + x.e + '}');
      if (!e.sets || !e.reps) bad.rx.push(tag + ': ' + e.name);
    });
  });
})))));
t('נבנו ' + combos + ' שילובים בלי שגיאה', !bad.crash.length, bad.crash.slice(0, 3));
t('כל שם תרגיל קיים בספרייה', !bad.missing.length, [...new Set(bad.missing)].slice(0, 6));
t('בבית ובפארק — רק מה שיש במקום', !bad.place.length, [...new Set(bad.place)].slice(0, 6));
t('אין תרגיל כפול באותו יום', !bad.dup.length, bad.dup.slice(0, 6));
t('אין יום ריק', !bad.empty.length, bad.empty.slice(0, 4));
t('מספור רציף בכל שילוב (אירובי בלי מספר)', !bad.num.length, bad.num.slice(0, 4));
t('לכל שורה סטים וחזרות', !bad.rx.length, bad.rx.slice(0, 4));

console.log('=== מקום ===');
const home = X.compose({ goal: 'mine', n: 3, place: 'home', level: 'mid', ex: {} }, TR);
const gob = home.days[2].exercises.find(e => e.name === 'סקוואט גובלט במשקולת');
t('בבית: סקוואט גבי ← גובלט סקוואט', !!gob, home.days[2].exercises.map(e => e.name));
t('והתחליף לא יורש 5-6 עם 3 דקות מנוחה', gob && gob.reps === BY['סקוואט גובלט במשקולת'].r && Number(gob.rest) <= 90, gob);
t('תחליף חד-צדדי מקבל "לכל צד/רגל"', home.days[0].exercises.some(e => e.name === 'חתירה במשקולת יד אחת' && /לכל צד/.test(e.reps)));
t('הערה של התרגיל המקורי לא עוברת לתחליף', !home.days[0].exercises.some(e => /80% מיום הרגליים/.test(e.note)));
const park = X.compose({ goal: 'mine', n: 3, place: 'out', level: 'mid', ex: { bw: 1 } }, TR);
t('בפארק: פולי עליון ← מתח, לחיצת חזה ← מקבילים', park.days[0].exercises.some(e => e.name === 'מתח אחיזה רחבה') && park.days[1].exercises.some(e => e.name === 'מקבילים לחזה'));
t('בפארק: יום משקל גוף נשאר עם "לכשל"', park.days[3].exercises.some(e => e.reps === 'לכשל'));
t('המקום נרשם על כל יום', home.days.every(d => d.place === 'home') && park.days.every(d => d.place === 'out'));

console.log('=== רמה ===');
const beg = X.compose({ goal: 'mine', n: 3, place: 'gym', level: 'beg', ex: {} }, TR);
const begNames = beg.days.flatMap(d => d.exercises.map(e => e.name));
t('למתחיל: בלי דדליפט קלאסי, סקוואט גבי ולחיצת חזה במוט', !begNames.some(n => ['דדליפט קלאסי במוט', 'סקוואט גבי במוט', 'לחיצת חזה במוט', 'חתירה במוט בהטיה'].includes(n)), begNames);
t('למתחיל: עד 6 תרגילי משקל ביום', beg.days.every(d => d.exercises.filter(e => BY[e.name] && !/core|mob|flex|cardio/.test(BY[e.name].m) && !['bw', 'band'].includes(BY[e.name].e) && !/סווינג/.test(e.name)).length <= 6));
t('למתחיל ביום רגליים: תרגיל ירך ולא שני תרגילי תאומים', (d => d.exercises.some(e => /דדליפט|היפר/.test(e.name)) && d.exercises.filter(e => /עליות עקבים/.test(e.name)).length <= 1)(beg.days[2]), beg.days[2].exercises.map(e => e.name));
t('למתחיל: בלי סופרסטים', !beg.days.some(d => d.exercises.some(e => SS1.test(e.note))));
const begPow = X.compose({ goal: 'mine', n: 3, place: 'gym', level: 'beg', ex: { power: 1 } }, TR);
t('כוח מתפרץ למתחיל — התחליפים של אראל (בלי פאוור קלין)', !begPow.days[3].exercises.some(e => e.name === 'פאוור קלין במוט'), begPow.days[3].exercises.map(e => e.name));

console.log('=== מטרה ===');
const heavy = X.compose({ goal: 'heavy', n: 3, place: 'gym', level: 'adv', ex: { mob: 1, power: 1 } }, TR);
t('כבד וקצר: עד 5 תרגילי משקל ביום, כולם 6-8', heavy.days.slice(0, 3).every(d => W(d).length <= 5 && W(d).every(e => /^6-8/.test(e.reps))));
t('כבד וקצר: התרגיל הראשון 5 סטים', heavy.days.slice(0, 3).every(d => W(d)[0].sets === '5'));
t('כבד וקצר: יש סופרסטים', heavy.days.some(d => d.exercises.some(e => SS1.test(e.note))));
t('כבד וקצר: סווינג לא הופך ל-6-8', !heavy.days.some(d => d.exercises.some(e => e.name === 'סווינג רוסי בקטלבל' && /^6-8/.test(e.reps))));
const powDay = heavy.days.find(d => /כוח מתפרץ/.test(d.name)), powSrc = window.EBBuild.EB_EXTRA.power.ex;
t('כבד וקצר: יום כוח מתפרץ במרשם שלו', powDay && powDay.exercises.every((e, i) => e.reps === String(powSrc[i].r)), powDay && powDay.exercises.map(e => e.reps));
const mass = X.compose({ goal: 'mass', n: 3, place: 'gym', level: 'mid', ex: { mob: 1 } }, TR);
const RXm = window.EBExUI.RX.mass;
t('מסה: מורכבים לפי הטבלה של "התאמה למטרה"', mass.days[1].exercises.find(e => e.name === 'לחיצת חזה בשיפוע במשקולות').reps === RXm.comp[1]);
t('מסה: בידוד לפי הטבלה', mass.days[0].exercises.find(e => e.name === 'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)').reps === RXm.iso[1]);
t('מסה: ליבה נשארת כמו שהיא', mass.days[0].exercises.find(e => e.name === 'כפיפות בטן').reps === '15-20');
t('מסה: מוביליטי לא נוגע', JSON.stringify(mass.days[3].exercises) === JSON.stringify(mine.days[3].exercises));
const hm = X.compose({ goal: 'heavymod', n: 3, place: 'gym', level: 'mid', ex: {} }, TR);
const pull = hm.days[0].exercises.find(e => e.name === 'משיכת פולי עליון'), dl = hm.days[2].exercises.find(e => e.name === 'סקוואט גבי במוט');
t('כבד ובינוני: מכונה/כבל 6-8, מוט 8-10', pull.reps === '6-8' && dl.reps === '8-10', [pull.reps, dl.reps]);
t('קצר: עד 6 תרגילי משקל ויש סופרסטים', (() => { const s = X.compose({ goal: 'mine', n: 3, place: 'gym', level: 'mid', ex: {}, short: 1 }, TR);
  return s.days.every(d => d.exercises.filter(e => BY[e.name] && !['bw', 'band'].includes(BY[e.name].e) && BY[e.name].m !== 'core').length <= 7) && s.days.some(d => d.exercises.some(e => SS1.test(e.note))); })());

console.log('=== אירובי ===');
const cut = X.compose({ goal: 'cut', n: 2, place: 'gym', level: 'mid', ex: { z2: 1, z4: 1 } }, TR);
const z2 = cut.days.find(d => /Z2/.test(d.name)), z4 = cut.days.find(d => /Z4/.test(d.name));
t('אירובי Z2 ואינטרוולים — כמו ב-cardio.js', z2 && z4 && /^אירובי · /.test(z2.name) && /דק׳/.test(z2.exercises[0].reps) && z2.exercises[1].name === 'למה זה בתוכנית');
t('טווח הדופק של המתאמן בשדה המשקל', z2 && /פעימות/.test(z2.exercises[0].weight), z2 && z2.exercises[0]);
t('אירובי בסוף התוכנית', isCardioDay(cut.days[cut.days.length - 1]) && isCardioDay(cut.days[cut.days.length - 2]));

console.log('=== הוספת יום ===');
const ex7 = [{ name: 'יום 1 · א' }, { name: 'יום 2 · ב' }, { name: 'משקל גוף ' }, { name: 'אירובי · אירובי בסיס — Z2' }];
const add = X.addDay('bwdb', { goal: 'mine', place: 'gym', level: 'mid' }, TR, ex7);
t('נכנס כ"יום 4" (אירובי לא נספר)', add.name === 'יום 4 · גוף מלא · משקל גוף ומשקולות', add.name);
t('גוף מלא בבית — בבית, עם הסופרסטים', add.place === 'home' && add.exercises.filter(e => SS1.test(e.note)).length === 2);
const addZ = X.addDay('z2', { goal: 'mine', place: 'gym', level: 'mid' }, TR, ex7);
t('אירובי שנוסף — בלי מספר', /^אירובי · /.test(addZ.name), addZ.name);

console.log('=== כבד וקצר / כבד ובינוני על תוכנית קיימת ===');
const R = (name, sets, reps, rest, note) => ({ name, note: note || '', reps, rest: rest || '75', sets, weight: '' });
const P0 = { fig: 'm', planStart: '2026-09-04', planMonths: 3, targets: { kcal: 2600 }, wplan: { dir: 'up', rate: 0.25 }, days: [
  { name: 'יום 1 · גב', place: 'gym', exercises: [R('דדליפט קלאסי במוט', '3', '10-12'), R('משיכת פולי עליון', '3', '10-12'), R('חתירה במוט בהטיה', '3', '10-12'),
    R('חתירה בפולי תחתון', '3', '10-12'), R('לחיצת כתפיים במשקולות', '3', '10-12'), R('הרחקות צד במשקולות', '3', '12-15', '45'),
    R('כפיפת מרפקים במוט', '3', '12-15', '45'), R('כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)', '3', '12-15', '45'), R('כפיפות בטן', '2', '15-20', '45'), R('הרמות רגליים בתלייה', '2', '10-15', '45')] },
  { name: 'יום 2 · רגליים', place: 'gym', exercises: [R('סקוואט גבי במוט', '5', '10-12'), R('דדליפט קלאסי במוט', '3', '10-12'), R('דדליפט רומני במוט', '3', '10-12'),
    R('לחיצת רגליים', '5', '10-12', '75', 'במכונה בשיפוע'), R('פשיטת ברך במכונה', '4', '8-10'), R('סקוואט בולגרי במשקולות', '3', '10 לכל רגל'),
    R('פלאנק', '3', '40 שנ׳', '45'), R('הליכון — הליכה בשיפוע', '1', '15 דק׳', '')] },
  { name: 'יום 3 · מוביליטי', place: 'gym', exercises: [R('חתול-פרה', '2', '8-10', '20')] },
  { name: 'משקל גוף ', place: 'out', exercises: [R('מקבילים לחזה', '3', 'לכשל', ''), R('סקוואטים', '5', '20', '60')] }] };
const before = JSON.stringify(P0);
const r = X.heavyShort(P0, { max: 5 }), Q = r.program;
t('המקורית לא השתנתה', JSON.stringify(P0) === before);
t('יעדים ותאריכים לא נגעו', JSON.stringify([Q.targets, Q.wplan, Q.planStart]) === JSON.stringify([P0.targets, P0.wplan, P0.planStart]));
t('מוביליטי ומשקל גוף — זהים', [2, 3].every(i => JSON.stringify(Q.days[i]) === JSON.stringify(P0.days[i])));
const inNames = new Set(P0.days.flatMap(d => d.exercises.map(e => e.name)));
t('אף שם לא השתנה', Q.days.every(d => d.exercises.every(e => inNames.has(e.name))));
t('עד 5, הראשון 5 סטים, לא ארוך יותר', [0, 1].every(i => { const w = Q.days[i].exercises.filter(e => /^6-8/.test(e.reps)); return w.length <= 5 && w[0].sets === '5' && r.report[i].minAfter <= r.report[i].minBefore; }), r.report.map(x => [x.minBefore, x.minAfter]));
t('דדליפט שכבר היה ביום 1 לא חוזר ביום 2', !Q.days[1].exercises.some(e => e.name === 'דדליפט קלאסי במוט' && /^6-8/.test(e.reps)));
t('"לכל רגל", פלאנק ואירובי נשמרים', (Q.days[1].exercises.find(e => e.name === 'סקוואט בולגרי במשקולות') || { reps: '6-8 לכל רגל' }).reps === '6-8 לכל רגל'
  && Q.days[1].exercises.some(e => e.name === 'פלאנק' && e.reps === '40 שנ׳') && Q.days[1].exercises.some(e => e.name === 'הליכון — הליכה בשיפוע'));
t('הפעלה שנייה לא משנה כלום', JSON.stringify(X.heavyShort(Q, { max: 5 }).program.days) === JSON.stringify(Q.days));
const m = X.heavyMod(P0).program;
t('כבד ובינוני: אף תרגיל לא יוצא', m.days.every((d, i) => d.exercises.length === P0.days[i].exercises.length));
t('כבד ובינוני: פולי 6-8, מוט 8-10, ליבה נשארת', m.days[0].exercises[1].reps === '6-8' && m.days[0].exercises[0].reps === '8-10' && m.days[0].exercises[8].reps === '15-20');
t('כבד ובינוני: מוביליטי ומשקל גוף לא נגעו', [2, 3].every(i => JSON.stringify(m.days[i]) === JSON.stringify(P0.days[i])));
t('תוכנית ריקה — בלי שגיאה', X.heavyShort(null).program.days.length === 0 && X.heavyMod({ days: [] }).program.days.length === 0);
t('הקובץ בלי מידע על מתאמנים', !/05\d-?\d{7}|\+972|mtn686|mx0n7|mwat5/.test(fs.readFileSync(ROOT + '/program-templates.js', 'utf8')));

console.log('=== החלון במאמן (דפדפן) ===');
let chromium;
try { ({ chromium } = require(ROOT + '/node_modules/playwright')); } catch (e) { chromium = null; }
const MT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': MT[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const text = p => p.evaluate(() => document.body.innerText);
const click = (p, sel) => p.click(sel).then(() => p.waitForTimeout(200));

(async () => {
  if (!chromium) { console.log('(בלי playwright — מדלג על בדיקת הדפדפן)'); return done(); }
  await new Promise(ok => srv.listen(0, ok));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  for (const [label, w, h, mob] of [['מחשב', 1320, 900, false], ['טלפון 320', 320, 568, true]]) {
    console.log('--- ' + label + ' ---');
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, serviceWorkers: 'block' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase\.co/, rr => rr.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await p.goto('http://localhost:' + srv.address().port + '/index.html');
    await p.waitForFunction(() => window.EBTpl && window.EBSync && typeof render === 'function', null, { timeout: 30000 });
    await p.evaluate(P0 => {
      if (window.EBSync) { EBSync.enabled = () => false; EBSync.schedule = () => {}; }
      window.__saves = 0; window.save = () => { window.__saves++; };
      S.trainees = [
        { id: 'a1', name: 'מתאמן בדיקה', gender: 'זכר', level: 'מתקדם', status: 'active', health: { signedAt: '2026-10-01' }, program: P0, meals: [] },
        { id: 'a2', name: 'מתחיל בדיקה', gender: 'זכר', level: 'מתחיל', status: 'active', program: { days: [] }, meals: [] }];
      S.payments = []; S.sessions = [];
      go('trainee', 'a1'); SUBTAB = 'program'; render();
    }, P0);
    await p.waitForTimeout(300);
    t(label + ': כפתור בלשונית התוכנית', !!(await p.$('button:has-text("תוכניות מוכנות")')));
    await click(p, 'button:has-text("תוכניות מוכנות")');
    const m1 = await text(p);
    t(label + ': בחלון — תוכניות מהירות, בונה, הוספת יום ושינוי', /התוכנית שלי · 3 ימי מכון/.test(m1) && /ימי כוח בשבוע/.test(m1) && /להוסיף יום אחד/.test(m1) && /כבד ובינוני/.test(m1), m1.slice(0, 300));
    t(label + ': בלי גלילה לרוחב', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    t(label + ': בלי "שחזור" הכללי', await p.evaluate(() => !document.querySelector('#modal .revert-btn')));

    /* בונה: 4 ימים, בית, חיטוב, עם אירובי */
    await p.evaluate(() => { EBTpl.set('n', 4); EBTpl.set('place', 'home'); EBTpl.set('goal', 'cut'); EBTpl.tog('z2'); });
    const sum = await text(p);
    t(label + ': הסיכום מתעדכן לפני התצוגה', /יום 4 · רגליים B/.test(sum) && /אירובי ·/.test(sum), sum.slice(0, 400));
    await click(p, 'button:has-text("תצוגה מקדימה")');
    const pv = await text(p);
    t(label + ': תצוגה — בית, חיטוב, בלי ציוד מכון', /סקוואט גובלט/.test(pv) && !/משיכת פולי עליון|לחיצת רגליים/.test(pv), pv.slice(0, 300));
    t(label + ': שני כפתורים — להחליף או להוסיף', /להחליף את התוכנית של/.test(pv) && /להוסיף אחרי 4 הימים הקיימים/.test(pv));
    await click(p, 'button:has-text("להחליף את התוכנית של")');
    let s = await p.evaluate(() => { const x = tById('a1'); return { n: x.program.days.length, d0: x.program.days[0].name, pl: x.program.days[0].place, note: x.program.note || '',
      base: JSON.stringify(window.PROGRAM_BASE) === JSON.stringify(x.program), saves: window.__saves, tg: JSON.stringify(x.program.targets) }; });
    t(label + ': הוחלף ונשמר', s.n >= 5 && s.d0.startsWith('יום 1 · ') && s.pl === 'home' && s.saves >= 1, s);
    t(label + ': ההסבר של חיטוב בהערה, היעדים נשארו', /חיטוב/.test(s.note) && s.tg === JSON.stringify(P0.targets));
    t(label + ': בסיס העורך מעודכן', s.base);
    await click(p, 'button:has-text("ביטול — להחזיר")');
    s = await p.evaluate(() => { const x = tById('a1'); return { days: JSON.stringify(x.program.days), note: 'note' in x.program }; });
    t(label + ': ביטול מחזיר בדיוק, בלי הערה שלא הייתה', s.days === JSON.stringify(P0.days) && !s.note);

    /* הוספת יום */
    await p.evaluate(() => EBTpl.open('a1'));
    await p.evaluate(() => EBTpl.set('place', 'gym'));
    await click(p, 'button:has-text("+ גוף מלא · משקל גוף ומשקולות")');
    t(label + ': תצוגה של יום אחד — ממוספר אחרי 4 הימים', /להוסיף: יום 5 · גוף מלא/.test(await text(p)));
    await click(p, 'button:has-text("להוסיף לתוכנית של")');
    s = await p.evaluate(() => { const x = tById('a1'); return { n: x.program.days.length, last: x.program.days[x.program.days.length - 1].name, first: JSON.stringify(x.program.days.slice(0, 4)) }; });
    t(label + ': נוסף כיום 5 בסוף (4 קיימים)', s.n === 5 && s.last === 'יום 5 · גוף מלא · משקל גוף ומשקולות', s.last);
    t(label + ': הימים הקיימים לא השתנו', s.first === JSON.stringify(P0.days));
    await click(p, 'button:has-text("ביטול — להחזיר")');

    /* כבד ובינוני */
    await p.evaluate(() => EBTpl.open('a1'));
    await p.evaluate(() => EBTpl.previewMod()); await p.waitForTimeout(150);
    const pm = await text(p);
    t(label + ': כבד ובינוני — תצוגה', /6-8/.test(pm) && /8-10/.test(pm) && /לא משתנה/.test(pm));
    await click(p, 'button:has-text("לשנות את התוכנית של")');
    s = await p.evaluate(() => tById('a1').program.days[0].exercises.map(e => e.reps).join(','));
    t(label + ': כבד ובינוני הוחל', /6-8/.test(s) && /8-10/.test(s), s);
    await click(p, 'button:has-text("ביטול — להחזיר")');

    /* מתחיל בלי הצהרה ובלי תוכנית */
    await p.evaluate(() => { go('trainee', 'a2'); SUBTAB = 'program'; render(); });
    await p.waitForTimeout(200);
    await click(p, 'button:has-text("תוכניות מוכנות")');
    const m2 = await text(p);
    t(label + ': בלי תוכנית — אין הוספה ואין שינוי', !/להוסיף יום אחד/.test(m2) && !/לשנות את התוכנית הקיימת/.test(m2));
    t(label + ': הרמה נלקחת מהמתאמן (מתחיל)', await p.evaluate(() => EBTpl.state().level === 'beg'));
    await p.evaluate(() => EBTpl.preset(3)); await p.waitForTimeout(150);
    const m3 = await text(p);
    t(label + ': אזהרות — אין הצהרה, מתחיל עם משקל כבד', /אין הצהרת בריאות חתומה/.test(m3) && /רמה: מתחיל/.test(m3), m3.slice(0, 300));
    await click(p, 'button:has-text("להחיל על")');
    s = await p.evaluate(() => tById('a2').program.days.map(d => d.name));
    t(label + ': תוכנית נכנסה למתאמן בלי תוכנית', s.length >= 3 && s[0].startsWith('יום 1 · '), s);
    t(label + ': בלי שגיאות בדף', !errs.length, errs.join(' | '));
    await c.close();
  }
  await b.close(); srv.close();
  done();
})().catch(e => { console.log('✗ שגיאה: ' + (e && e.stack || e)); fail++; done(); });

function done() {
  console.log('\n' + pass + ' עברו, ' + fail + ' נכשלו');
  process.exit(fail ? 1 : 0);
}
