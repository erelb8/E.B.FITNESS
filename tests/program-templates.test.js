/* תוכניות מוכנות (program-templates.js).

   מה הכי קל לשבור כאן:
   1. שם תרגיל בתבנית שלא קיים בספרייה — המתאמן מקבל תרגיל בלי הדמיה,
      ו"מה עשית בפעם הקודמת" לא נמצא.
   2. "כבד וקצר" שנוגע במה שלא צריך: ימי מוביליטי ומתיחות, יום משקל גוף,
      פלאנק של 40 שניות, "סקוואטים 5×20" — או משנה שם של תרגיל, ואז
      ההיסטוריה שלו נקטעת.
   3. החלה שלא נשמרת, שלא מעדכנת את בסיס העורך, או שהביטול לא מחזיר
      בדיוק את מה שהיה (כולל הערה שלא הייתה קיימת). */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');

global.window = { S: { trainees: [] } };
global.document = { addEventListener() {}, getElementById() { return null; } };
for (const f of ['exercise-library.js', 'exercise-ui.js', 'program-templates.js']) {
  eval(fs.readFileSync(ROOT + '/' + f, 'utf8'));
  Object.assign(global, window);
}
const X = window.EBTpl, L = window.EBEx;

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; if (!ok) console.log('✗ ' + n + (i !== undefined ? '  → ' + (typeof i === 'string' ? i : JSON.stringify(i)) : '')); };
const clone = x => JSON.parse(JSON.stringify(x));
const SS1 = /^סופרסט עם התרגיל הבא/, SS2 = /^סופרסט עם התרגיל הקודם/;

console.log('=== הספרייה ===');
const NAMES = new Set(L.ALL.map(x => x.n));
const tpls = X.list();
t('לפחות 15 תוכניות', tpls.length >= 15, tpls.length);
t('מזהים ייחודיים', new Set(tpls.map(x => x.id)).size === tpls.length);
const cats = new Set(X.CATS.map(c => c[0]));
t('כל תוכנית בקטגוריה שקיימת', tpls.every(x => cats.has(x.cat)), tpls.filter(x => !cats.has(x.cat)).map(x => x.id));
t('בכל קטגוריה יש לפחות תוכנית אחת', X.CATS.every(c => tpls.some(x => x.cat === c[0])));
const missing = [], noRx = [], badPair = [], long = [];
tpls.forEach(x => x.days.forEach(d => {
  const ex = d.exercises;
  ex.forEach((e, i) => {
    if (!NAMES.has(e.name)) missing.push(x.id + ': ' + e.name);
    if (!e.sets || !e.reps) noRx.push(x.id + ': ' + e.name);
    if (SS1.test(e.note) && !(ex[i + 1] && SS2.test(ex[i + 1].note))) badPair.push(x.id + ': ' + e.name);
    if (SS2.test(e.note) && !(ex[i - 1] && SS1.test(ex[i - 1].note))) badPair.push(x.id + ': ' + e.name);
    if (SS1.test(e.note) && e.rest !== '15') badPair.push(x.id + ' מנוחה: ' + e.name);
  });
  const m = X.estMin(d);
  if (m < 20 || m > 65) long.push(x.id + ' ' + d.name + ' ' + m);
  if (!d.place) long.push(x.id + ' בלי מקום: ' + d.name);
}));
t('כל שם תרגיל קיים בספרייה (הדמיה והיסטוריה)', !missing.length, missing.join(' | '));
t('לכל שורה סטים וחזרות', !noRx.length, noRx.join(' | '));
t('סופרסטים בזוגות, הראשון עם 15 שנ׳', !badPair.length, badPair.join(' | '));
t('כל אימון 20-65 דק׳ ועם מקום', !long.length, long.join(' | '));
t('תוכניות "כבד וקצר": כל שורת משקל 6-8', tpls.filter(x => x.cat === 'heavy').every(x => x.days.every(d =>
  d.exercises.every(e => /^6-8/.test(e.reps) || !/^\d+(-\d+)?$/.test(String(e.reps).split(' ')[0]) || /ליבה|בטן|פלאנק|גלגלת|הרמות רגליים/.test(e.name) || L.ALL.some(y => y.n === e.name && y.m === 'core')))));
t('שורה בתבנית — אותם שדות כמו שורה שהמאמן מקליד', tpls.every(x => x.days.every(d => d.exercises.every(e =>
  Object.keys(e).sort().join() === 'name,note,reps,rest,sets,weight'))));
t('הקובץ בלי מידע על מתאמנים (אין שמות פרטיים או טלפונים)', !/05\d-?\d{7}|\+972/.test(fs.readFileSync(ROOT + '/program-templates.js', 'utf8')));

console.log('=== כבד וקצר: תוכנית בסגנון של המאמן ===');
const R = (name, sets, reps, rest, note) => ({ name, note: note || '', reps, rest: rest || '75', sets, weight: '' });
const P0 = { fig: 'm', planStart: '2026-09-04', planMonths: 3,
  targets: { kcal: 2600, protein: 120 }, wplan: { dir: 'up', rate: 0.25 },
  days: [
    { name: 'יום 1 · גב, כתפיים ויד קדמית', place: 'gym', exercises: [
      R('דדליפט קלאסי', '3', '10-12'), R('משיכת פולי עליון', '3', '10-12'), R('חתירה במוט בהטיה', '3', '10-12'),
      R('חתירה בפולי תחתון', '3', '10-12'), R('לחיצת כתפיים במשקולות', '3', '10-12'), R('הרחקות צד במשקולות', '3', '12-15', '45'),
      R('הרחקות בהטיה (כתף אחורית)', '3', '12-15', '45'), R('כפיפת מרפקים במוט', '3', '12-15', '45'), R('פטישים', '3', '12-15', '45'),
      R('כפיפת אמות', '3', '12-15', '45'), R('כפיפות בטן', '2', '15-20', '45'), R('הרמות רגליים בתלייה', '2', '10-15', '45')] },
    { name: 'יום 2 · חזה, יד אחורית והמסטרינג', place: 'gym', exercises: [
      R('חימום — אופני כושר', '1', '5 דק׳', ''), R('לחיצת חזה במוט', '4', '10-12'), R('לחיצת חזה בשיפוע במשקולות', '3', '10-12'),
      R('פרפר בכבלים אמצעי', '5', '6-8', '45'), R('פשיטת מרפק בפולי עם חבל', '4', '12-15', '45'), R('צרפתי (skull crusher)', '4', '6-8', '45'),
      R('פשיטת מרפק מעל הראש', '3', '12-15', '45'), R('כפיפת ברך שוכב', '3', '12-15', '45'), R('כפיפת ברך בישיבה', '3', '12-15', '45'),
      R('עליות עקבים בעמידה', '6', '12-15')] },
    { name: 'יום 3 · רגליים', place: 'gym', exercises: [
      R('סקוואט גבי', '5', '10-12'), R('דדליפט קלאסי', '3', '10-12'), R('דדליפט רומני', '3', '10-12'),
      R('היפר-אקסטנשן', '3', '10-12', '75', 'כיסא רומי'), R('לחיצת רגליים', '5', '10-12', '75', 'במכונה בשיפוע'),
      R('פשיטת ברך רגל-רגל', '4', '20', '45', 'משקל נמוך'), R('פשיטת ברך', '4', '8-10', '75', 'משקל גבוה'),
      R('סקוואט בולגרי', '3', '10 לכל רגל'), R('עליות עקבים בעמידה', '5', '12-15'), R('פלאנק', '3', '40 שנ׳', '45'),
      R('הליכון — הליכה בשיפוע', '1', '15 דק׳', '')] },
    { name: 'יום 4 · מוביליטי', place: 'gym', exercises: [R('90-90 סיבובי אגן', '2', '8-10', '20'), R('חתול-פרה', '2', '8-10', '20')] },
    { name: 'יום 5 · מתיחות', place: 'home', exercises: [R('מתיחת יונה', '2', '30-45 שנ׳', '15', 'לכל צד')] },
    { name: 'משקל גוף ', place: 'out', exercises: [R('מקבילים לחזה', '3', 'לכשל', ''), R('סקוואטים', '5', '20', '60')] },
    { name: 'יום 7 · בחוץ', place: 'out', exercises: [R('מתח אחיזה רחבה', '3', 'לכשל', ''), R('סקוואטים', '5', '20', '60'),
      R('שכיבות סמיכה בשיפוע שלילי (רגליים גבוה)', '3', '10-12', '')] }
  ] };
const before = JSON.stringify(P0);
const r = X.heavyShort(P0, { max: 5 }), Q = r.program, rep = r.report;
t('התוכנית המקורית לא השתנתה', JSON.stringify(P0) === before);
t('אותו מספר ימים, באותו סדר ושמות', Q.days.map(d => d.name).join('|') === P0.days.map(d => d.name).join('|'));
t('יעדים, יעד שבועי ותאריכי התקופה לא נגעו', JSON.stringify([Q.targets, Q.wplan, Q.fig, Q.planStart, Q.planMonths]) === JSON.stringify([P0.targets, P0.wplan, P0.fig, P0.planStart, P0.planMonths]));
t('מוביליטי, מתיחות ומשקל גוף — זהים לגמרי', [3, 4, 5, 6].every(i => JSON.stringify(Q.days[i]) === JSON.stringify(P0.days[i])), rep.map(x => x.why));
t('הדוח מסמן אותם כ"לא משתנה"', [3, 4, 5, 6].every(i => rep[i].same) && rep[3].why === 'flex' && rep[5].why === 'bw' && rep[6].why === 'bw');
const inNames = new Set(P0.days.flatMap(d => d.exercises.map(e => e.name)));
t('אף תרגיל לא שינה שם (ההיסטוריה ממשיכה)', Q.days.every(d => d.exercises.every(e => inNames.has(e.name))));
const W = d => d.exercises.filter(e => /^6-8/.test(e.reps));
[0, 1, 2].forEach(i => {
  const d = Q.days[i], w = W(d);
  t('יום ' + (i + 1) + ': עד 5 תרגילי משקל', w.length > 0 && w.length <= 5, w.length);
  t('יום ' + (i + 1) + ': התרגיל הכבד הראשון 5 סטים, השאר 3', w[0].sets === '5' && w.slice(1).every(e => e.sets === '3'), w.map(e => e.sets));
  t('יום ' + (i + 1) + ': קצר יותר', rep[i].minAfter < rep[i].minBefore, rep[i].minBefore + '→' + rep[i].minAfter);
  t('יום ' + (i + 1) + ': תרגיל ירך כבד אחד לכל היותר', w.filter(e => /דדליפט/.test(e.name)).length <= 1, w.map(e => e.name));
});
t('יום 1 נשאר עם יד קדמית (שריר שלא עבד בתרגילים המורכבים)', W(Q.days[0]).some(e => /כפיפת מרפקים|פטישים|כפיפת אמות/.test(e.name)), W(Q.days[0]).map(e => e.name));
t('יום 2: מבין יד אחורית — הצרפתי שכבר היה כבד', W(Q.days[1]).some(e => e.name === 'צרפתי (skull crusher)') && !W(Q.days[1]).some(e => e.name === 'פשיטת מרפק בפולי עם חבל'), W(Q.days[1]).map(e => e.name));
t('יום 2: החימום שלפני התרגיל הראשון נשאר', Q.days[1].exercises[0].name === 'חימום — אופני כושר' && Q.days[1].exercises[0].reps === '5 דק׳');
t('יום 3: דדליפט שכבר היה ביום 1 לא חוזר', !W(Q.days[2]).some(e => e.name === 'דדליפט קלאסי'), W(Q.days[2]).map(e => e.name));
t('יום 3: האירובי נשאר', Q.days[2].exercises.some(e => e.name === 'הליכון — הליכה בשיפוע' && e.reps === '15 דק׳'));
t('יום 3: הפלאנק נשאר עם 40 שנ׳', Q.days[2].exercises.some(e => e.name === 'פלאנק' && e.reps === '40 שנ׳'));
const bul = Q.days[2].exercises.find(e => e.name === 'סקוואט בולגרי');
t('"לכל רגל" נשמר כשהמרשם משתנה', !bul || bul.reps === '6-8 לכל רגל', bul && bul.reps);
t('יום 1: שורת ליבה אחת בסוף, לא שתיים', Q.days[0].exercises.filter(e => /כפיפות בטן|הרמות רגליים/.test(e.name)).length === 1);
t('הערה קיימת נשמרת אחרי המרשם החדש', Q.days[2].exercises.filter(e => e.name === 'לחיצת רגליים').every(e => /במכונה בשיפוע/.test(e.note)));
const pairs = [];
Q.days.forEach(d => d.exercises.forEach((e, i) => { if (SS1.test(e.note)) pairs.push([d, i]); }));
t('יש סופרסטים', pairs.length >= 2, pairs.length);
t('כל סופרסט: זוג סמוך, המנוחה בין שניהם 15 שנ׳', pairs.every(([d, i]) => SS2.test((d.exercises[i + 1] || {}).note) && d.exercises[i].rest === '15'));
t('אף סופרסט לא מתחיל בתרגיל הראשון', pairs.every(([d, i]) => W(d)[0] !== d.exercises[i]));
t('אין סופרסט של שני תרגילי רגליים מורכבים', pairs.every(([d, i]) => !(/סקוואט|דדליפט|לחיצת רגליים|בולגרי/.test(d.exercises[i].name) && /סקוואט|דדליפט|לחיצת רגליים|בולגרי/.test(d.exercises[i + 1].name))));
const again = X.heavyShort(Q, { max: 5 }).program;
t('הפעלה שנייה לא משנה כלום (אין הערות סופרסט כפולות)', JSON.stringify(again.days) === JSON.stringify(Q.days));
const q4 = X.heavyShort(P0, { max: 4 }).program, q6 = X.heavyShort(P0, { max: 6 }).program;
t('4 / 6 תרגילים ביום', [0, 1, 2].every(i => W(q4.days[i]).length <= 4 && W(q6.days[i]).length <= 6 && W(q6.days[i]).length >= W(q4.days[i]).length));
t('תוכנית ריקה — בלי שגיאה', X.heavyShort({ days: [] }).program.days.length === 0 && X.heavyShort(null).program.days.length === 0);

console.log('=== החלון במאמן (דפדפן) ===');
let chromium;
try { ({ chromium } = require(ROOT + '/node_modules/playwright')); } catch (e) { chromium = null; }
const MT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': MT[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });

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
    const btn = await p.$('button:has-text("תוכניות מוכנות")');
    t(label + ': כפתור בלשונית התוכנית', !!btn);
    await btn.click(); await p.waitForTimeout(250);
    const m1 = await p.evaluate(() => document.querySelector('.modal') ? document.querySelector('.modal').innerText : document.body.innerText);
    t(label + ': בחלון — כבד וקצר והספרייה', /כבד וקצר — לתוכנית שיש לו עכשיו/.test(m1) && /מסה · 4 ימים/.test(m1) && /חזרה עדינה/.test(m1), m1.slice(0, 200));
    t(label + ': בלי גלילה לרוחב', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    t(label + ': בלי כפתור "שחזור" הכללי בחלון', await p.evaluate(() => !document.querySelector('#modal .revert-btn')));
    await p.click('button:has-text("תצוגה מקדימה")'); await p.waitForTimeout(250);
    const m2 = await p.evaluate(() => document.body.innerText);
    t(label + ': תצוגה מקדימה — 6-8, "לא משתנה" ומי יוצא', /5×6-8/.test(m2) && /לא משתנה/.test(m2) && /יוצאים:/.test(m2) && /🔗/.test(m2));
    t(label + ': ההערה הכללית מסומנת כשאין הערה', await p.evaluate(() => document.getElementById('tpl_note').checked));
    t(label + ': בלי אזהרות למתקדם עם הצהרה', !/⚠/.test(m2));
    await p.click('button:has-text("לשנות את התוכנית של")'); await p.waitForTimeout(250);
    const s1 = await p.evaluate(() => {
      const x = tById('a1');
      return { saves: window.__saves, d1: x.program.days[0].exercises.length, reps: x.program.days[0].exercises[0].reps,
               note: x.program.note || '', base: JSON.stringify(window.PROGRAM_BASE) === JSON.stringify(x.program),
               mob: JSON.stringify(x.program.days[3]), targets: JSON.stringify(x.program.targets), txt: document.body.innerText };
    });
    t(label + ': התוכנית השתנתה ונשמרה', s1.saves >= 1 && s1.d1 < 12 && /^6-8/.test(s1.reps), s1);
    t(label + ': ההערה הכללית נכנסה', /בלוק כוח/.test(s1.note));
    t(label + ': בסיס העורך מעודכן (לא "שינוי שלא נשמר")', s1.base);
    t(label + ': מוביליטי ויעדים לא נגעו', s1.mob === JSON.stringify(P0.days[3]) && s1.targets === JSON.stringify(P0.targets));
    t(label + ': הודעה שנשמר, עם ביטול', /נשמר/.test(s1.txt) && /ביטול/.test(s1.txt));
    await p.click('button:has-text("ביטול — להחזיר")'); await p.waitForTimeout(250);
    const s2 = await p.evaluate(() => { const x = tById('a1'); return { days: JSON.stringify(x.program.days), hasNote: 'note' in x.program,
      base: JSON.stringify(window.PROGRAM_BASE) === JSON.stringify(x.program) }; });
    t(label + ': ביטול מחזיר בדיוק, בלי הערה שלא הייתה', s2.days === JSON.stringify(P0.days) && !s2.hasNote && s2.base, s2.hasNote);

    console.log('--- ' + label + ': תוכנית מהספרייה למתחיל בלי הצהרה ---');
    await p.evaluate(() => { go('trainee', 'a2'); SUBTAB = 'program'; render(); });
    await p.waitForTimeout(200);
    await p.click('button:has-text("תוכניות מוכנות")'); await p.waitForTimeout(200);
    t(label + ': בלי תוכנית — אין "כבד וקצר" לקיימת', !(await p.evaluate(() => /לתוכנית שיש לו עכשיו/.test(document.body.innerText))));
    await p.click('button:has-text("כבד וקצר"):not(:has-text("·"))'); await p.waitForTimeout(150);
    const only = await p.evaluate(() => document.body.innerText);
    t(label + ': סינון לפי קטגוריה', /כבד וקצר · 3 ימים/.test(only) && !/מסה · 3 ימים/.test(only));
    await p.evaluate(() => EBTpl.preview('heavy3')); await p.waitForTimeout(200);
    const m3 = await p.evaluate(() => document.body.innerText);
    t(label + ': אזהרה — אין הצהרת בריאות', /אין הצהרת בריאות חתומה/.test(m3));
    t(label + ': אזהרה — מתחיל ומשקל כבד', /הרמה שלו "מתחיל"/.test(m3));
    await p.click('button:has-text("להחליף את התוכנית של")'); await p.waitForTimeout(250);
    const s3 = await p.evaluate(() => { const x = tById('a2'); return { n: x.program.days.length, names: x.program.days.map(d => d.name), place: x.program.days[0].place }; });
    t(label + ': 3 ימים מהספרייה נכנסו', s3.n === 3 && s3.place === 'gym', s3);
    await p.evaluate(() => closeModal());
    const lost = await p.evaluate(() => { const x = tById('a2'); x.program.days[0].exercises[0].name = 'שינוי'; return EBTpl.list()[1].days[0].exercises[0].name !== 'שינוי'; });
    t(label + ': עריכה אחרי ההחלה לא משנה את התבנית עצמה', lost);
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
