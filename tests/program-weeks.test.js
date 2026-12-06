/* התוכנית לפי שבועות (דצמבר 2026, "שהמתאמנים רואים את התוכנית לפי מספר שבועות").

   דף המתאמן: פס של כל שבועות התקופה בראש מסך האימון — באיזה שבוע אני,
   כמה אימונים בכל שבוע, מה המאמן ביקש לכל שבוע, ונגיעה באימון פותחת
   אותו ביומן. בכרטיס "המסע שלך" — המיקוד של השבוע.
   אצל המאמן: משך בשבועות (planWeeks), מיקוד והנחיה לכל שבוע (weekPlan),
   מילוי מהיר, והארכה בשבועות.

   הרצה:  node tests/program-weeks.test.js */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + i)); };

const DAYS = [
  { name: 'יום A', exercises: [{ name: 'סקוואט', sets: '4', reps: '6' }, { name: 'לחיצת רגליים', sets: '3', reps: '10' }] },
  { name: 'יום B', exercises: [{ name: 'מתח', sets: '4', reps: '8' }] }];
const LOGS = [
  { date: '2026-11-12', day_name: 'יום A', entries: [{ ex: 'סקוואט', done: true, weight: 60, reps: 6 }] },          // שבוע 1
  { date: '2026-11-18', day_name: 'יום A', entries: [{ ex: 'סקוואט', done: true, weight: 62.5, reps: 6 }] },        // שבוע 2
  { date: '2026-11-20', day_name: 'יום B', entries: [{ ex: 'מתח', done: true, weight: 0, reps: 8 }] },              // שבוע 2
  { date: '2026-11-24', day_name: 'יום A', entries: [{ ex: 'סקוואט', done: true, weight: 65, reps: 6 }] }];         // שבוע 3

function data(program) {
  return { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} },
    program: Object.assign({ days: DAYS }, program), meals: [], meals_self: [], exercises_self: [], files: [] };
}

async function visit(b, program, o) {
  o = o || {};
  const c = await b.newContext({ viewport: { width: o.w || 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-11-24T10:00:00') });
  const D = data(program);
  await p.route(/supabase\.co/, rt => {
    const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null';
    if (fn === 'trainee_program') body = JSON.stringify([D]);
    if (fn === 'trainee_extras') body = JSON.stringify([{ logs: LOGS, weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } } }]);
    if (fn === 'trainee_save_state') body = 'true';
    rt.fulfill({ status: 200, contentType: 'application/json', body });
  });
  await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-weeks');
  await p.waitForSelector('.category-tile'); await p.waitForTimeout(1500);
  return { c, p, errs };
}
/* מדצמבר 2026 הפס מקופל לשורה אחת — פותחים אותו כמו שמתאמן נוגע בשורה */
const openWorkout = async p => { await p.tap('[data-category="workout"]'); await p.waitForTimeout(400);
  await p.evaluate(() => { const c = document.getElementById('pwCard'); if (c) c.open = true; }); await p.waitForTimeout(150); };
const card = p => p.evaluate(() => {
  const c = document.getElementById('pwCard'); if (!c) return null;
  const chips = [...c.querySelectorAll('.pw-c')].map(b => ({ k: +b.dataset.pweek, cls: b.className, sub: b.querySelector('i').textContent, dot: !!b.querySelector('u') }));
  return { head: c.querySelector('.pw-h').innerText.replace(/\s+/g, ' '), chips, detail: document.getElementById('pwDetail').innerText.replace(/\s+/g, ' ') };
});

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }

  console.log('=== תוכנית של 8 שבועות, שבוע 3 ===');
  {
    const WP = [null, { focus: 'בסיס', note: '' }, { focus: 'העמסה', note: 'להוסיף 2.5 ק״ג בסקוואט' }, { focus: 'שבוע הקלה', note: 'חצי מהסטים' }];
    const { c, p, errs } = await visit(b, { planStart: '2026-11-10', planWeeks: 8, planMonths: 2, weekPlan: WP });

    /* "המסע שלך" עבר מהבית למעקב (דצמבר 2026) */
    await p.tap('[data-category="follow"]'); await p.waitForTimeout(400);
    const home = await p.evaluate(() => { const j = document.querySelector('.jr-card'); return j ? j.innerText.replace(/\s+/g, ' ') : ''; });
    await p.tap('[data-category-close]'); await p.waitForTimeout(300);
    t('"המסע שלך": שבוע 3 מתוך 8 (planWeeks ולא חודשיים)', /שבוע 3 מתוך 8/.test(home), home);
    t('"המסע שלך": המיקוד של השבוע', /השבוע העמסה/.test(home), home);

    await openWorkout(p);
    const r = await card(p);
    t('הכרטיס מופיע במסך האימון', !!r, 'אין #pwCard');
    t('כותרת: שבוע 3 מתוך 8, נשארו 6 שבועות', /שבוע 3 מתוך 8/.test(r.head) && /נשארו 6 שבועות/.test(r.head), r.head);
    t('8 שבועות בפס', r.chips.length === 8, r.chips.length);
    t('שבוע 1: אימון אחד מתוך 2 (חלקי)', r.chips[0].sub === '1/2' && /\bpart\b/.test(r.chips[0].cls), JSON.stringify(r.chips[0]));
    t('שבוע 2: 2 מתוך 2 (מלא)', r.chips[1].sub === '2/2' && /\bfull\b/.test(r.chips[1].cls), JSON.stringify(r.chips[1]));
    t('שבוע 3: הנוכחי והנבחר', /\bcur\b/.test(r.chips[2].cls) && /\bsel\b/.test(r.chips[2].cls) && r.chips[2].sub === '1/2', JSON.stringify(r.chips[2]));
    t('שבועות 4–8 עתידיים', r.chips.slice(3).every(x => /\bfut\b/.test(x.cls) && !x.sub), JSON.stringify(r.chips.slice(3)));
    t('נקודה בשבועות שיש בהם מיקוד מהמאמן', r.chips[1].dot && r.chips[2].dot && r.chips[3].dot && !r.chips[0].dot && !r.chips[4].dot, '');
    t('פירוט השבוע: מיקוד, הנחיה ו"נשאר אימון אחד"', /שבוע 3/.test(r.detail) && /העמסה/.test(r.detail) && /להוסיף 2\.5 ק״ג/.test(r.detail)
      && /1 מתוך 2 אימונים · נשאר אימון אחד/.test(r.detail), r.detail);
    t('תאריכי השבוע: 24.11 – 30.11', /24\.11 – 30\.11/.test(r.detail), r.detail);

    const order = await p.evaluate(() => { const y = e => e ? e.getBoundingClientRect().top : -1;
      return { pw: y(document.getElementById('pwCard')), day: y(document.querySelector('.dayc')), date: y(document.getElementById('dateBar')) }; });
    t('לפני ימי האימון; שורת התאריך השקטה מתחת לאימון', order.pw < order.day && order.day < order.date, JSON.stringify(order));

    const vis = await p.evaluate(() => { const s = document.getElementById('pwStrip').getBoundingClientRect(), c = document.querySelector('.pw-c.sel').getBoundingClientRect();
      return c.left >= s.left - 1 && c.right <= s.right + 1; });
    t('השבוע הנבחר גלוי בפס', vis);

    await p.tap('[data-pweek="2"]'); await p.waitForTimeout(150);
    const r2 = await card(p);
    t('נגיעה בשבוע 2: נבחר, והשבוע הנוכחי כבר לא', /\bsel\b/.test(r2.chips[1].cls) && !/\bsel\b/.test(r2.chips[2].cls), '');
    t('שבוע 2: 2 מתוך 2, ושני האימונים ברשימה', /שבוע 2/.test(r2.detail) && /2 מתוך 2 אימונים/.test(r2.detail)
      && (await p.$$('#pwDetail [data-week]')).length === 2, r2.detail);
    t('השם והיום של כל אימון', /יום A/.test(r2.detail) && /יום B/.test(r2.detail) && /ד׳ 18\.11/.test(r2.detail) && /ו׳ 20\.11/.test(r2.detail), r2.detail);

    await p.tap('[data-pweek="6"]'); await p.waitForTimeout(150);
    const r6 = await card(p);
    t('שבוע עתידי בלי מיקוד: מתי מתחיל, וממשיכים עם הימים', /מתחיל ביום שלישי 15\.12/.test(r6.detail) && /ממשיכים עם ימי האימון/.test(r6.detail), r6.detail);
    await p.tap('[data-pweek="4"]'); await p.waitForTimeout(150);
    const r4 = await card(p);
    t('שבוע עתידי עם מיקוד: "שבוע הקלה" והנחיה', /שבוע הקלה/.test(r4.detail) && /חצי מהסטים/.test(r4.detail) && !/ממשיכים/.test(r4.detail), r4.detail);

    t('בחירת שבוע לא מציירת מחדש (אותו אלמנט)', await p.evaluate(() => { const a = document.getElementById('pwStrip'); a.__x = 1; return true; })
      && await (async () => { await p.tap('[data-pweek="1"]'); await p.waitForTimeout(100); return p.evaluate(() => document.getElementById('pwStrip').__x === 1); })());

    await p.tap('[data-pweek="2"]'); await p.waitForTimeout(150);
    await p.tap('#pwDetail [data-week="2026-11-18"]'); await p.waitForTimeout(500);
    const lg = await p.evaluate(() => { const m = document.getElementById('categoryModal'); return m ? m.querySelector('h2').textContent : ''; });
    t('נגיעה באימון פותחת אותו ביומן', lg === 'יומן האימונים', lg);

    await p.tap('[data-category-close]'); await p.waitForTimeout(300);
    await openWorkout(p);
    const r3 = await card(p);
    t('פתיחה מחדש חוזרת לשבוע הנוכחי', /\bsel\b/.test(r3.chips[2].cls) && /שבוע 3/.test(r3.detail), '');

    await p.evaluate(() => window.__editW && window.__editW()); await p.waitForTimeout(300);
    t('במצב עריכה הפס לא מוצג', !(await p.$('#pwCard')));
    t('אין שגיאות', !errs.length, errs.join(' | '));
    await c.close();
  }

  console.log('=== משך בחודשים בלבד ===');
  {
    const { c, p, errs } = await visit(b, { planStart: '2026-11-10', planMonths: 3 });
    await openWorkout(p);
    const r = await card(p);
    t('3 חודשים = 13 שבועות', r && r.chips.length === 13 && /מתוך 13/.test(r.head), r && r.head);
    t('בלי מיקוד מהמאמן — אין נקודות ואין תגית', r && !r.chips.some(x => x.dot) && !(await p.$('.pw-fo')), '');
    t('אין שגיאות', !errs.length, errs.join(' | '));
    await c.close();
  }

  console.log('=== בלי תקופה מוגדרת ===');
  {
    const { c, p, errs } = await visit(b, {});
    await openWorkout(p);
    t('אין פס שבועות', !(await p.$('#pwCard')));
    t('ימי האימון במקומם', (await p.$$('.dayc')).length === 2);
    t('אין שגיאות', !errs.length, errs.join(' | '));
    await c.close();
  }

  console.log('=== תוכנית שהסתיימה ===');
  {
    const { c, p, errs } = await visit(b, { planStart: '2026-10-20', planWeeks: 4 });
    await openWorkout(p);
    const r = await card(p);
    t('"התוכנית הסתיימה · 4 שבועות"', /התוכנית הסתיימה/.test(r.head) && /4 שבועות/.test(r.head), r.head);
    t('השבוע האחרון נבחר, שבוע בלי אימון מסומן', /\bsel\b/.test(r.chips[3].cls) && /\bmiss\b/.test(r.chips[0].cls) && r.chips[0].sub === '0/2', JSON.stringify(r.chips));
    t('בשבוע 4 (10.11–16.11) נרשם אימון אחד', /1 מתוך 2 אימונים/.test(r.detail), r.detail);
    t('אין שגיאות', !errs.length, errs.join(' | '));
    await c.close();
  }

  console.log('=== תוכנית שעוד לא התחילה ===');
  {
    const { c, p, errs } = await visit(b, { planStart: '2026-12-06', planWeeks: 6 });
    await openWorkout(p);
    const r = await card(p);
    t('"מתחילה ב-6.12 · 6 שבועות"', /מתחילה ב-6\.12/.test(r.head) && /6 שבועות/.test(r.head), r.head);
    t('כל השבועות עתידיים, שבוע 1 נבחר', r.chips.every(x => /\bfut\b/.test(x.cls)) && /\bsel\b/.test(r.chips[0].cls) && !r.chips.some(x => /\bcur\b/.test(x.cls)), '');
    t('אין שגיאות', !errs.length, errs.join(' | '));
    await c.close();
  }

  console.log('=== מסך צר (320) ותוכנית ארוכה ===');
  {
    const { c, p, errs } = await visit(b, { planStart: '2026-01-04', planWeeks: 52 }, { w: 320 });
    await openWorkout(p);
    const o = await p.evaluate(() => { const d = document.querySelector('.category-dialog-body'), s = document.getElementById('pwStrip');
      return { page: document.documentElement.scrollWidth <= innerWidth + 1, body: d.scrollWidth <= d.clientWidth + 1, strip: s.scrollWidth > s.clientWidth }; });
    t('אין גלילה לרוחב בדף ובחלון', o.page && o.body, JSON.stringify(o));
    t('הפס נגלל בעצמו', o.strip, JSON.stringify(o));
    const r = await card(p);
    t('שבוע 47 מתוך 52', /שבוע 47 מתוך 52/.test(r.head), r.head);
    const vis = await p.evaluate(() => { const s = document.getElementById('pwStrip').getBoundingClientRect(), c = document.querySelector('.pw-c.sel').getBoundingClientRect();
      return c.left >= s.left - 1 && c.right <= s.right + 1; });
    t('שבוע 47 גלוי בפס בלי לגלול ידנית', vis);
    t('אין שגיאות', !errs.length, errs.join(' | '));
    await c.close();
  }

  console.log('=== אצל המאמן ===');
  {
    const c = await b.newContext({ viewport: { width: 1200, height: 900 }, serviceWorkers: 'block' });
    const p = await c.newPage(); const cErr = []; p.on('pageerror', e => cErr.push(e.message));
    await p.clock.install({ time: new Date('2026-11-24T10:00:00') });
    await p.route(/supabase\.co/, rt => rt.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
    await p.goto('http://localhost:' + srv.address().port + '/index.html');
    await p.waitForFunction(() => typeof vTrainee === 'function', null, { timeout: 30000 });
    const r = await p.evaluate(() => {
      if (window.EBSync) { EBSync.enabled = () => false; EBSync.schedule = () => {}; }
      window.save = () => {}; window.toast = () => {}; window.confirm = () => true;
      S.trainees = [{ id: 'e', name: 'דני בדיקה', status: 'active', joined: '2026-11-10', meals: [],
        program: { days: [{ name: 'יום A', exercises: [{ name: 'סקוואט', sets: '4', reps: '6' }] }], planStart: '2026-11-10', planMonths: 3 } }];
      S.payments = [];
      VIEW = 'trainee'; ARG = 'e'; SUBTAB = 'program';
      const out = {};
      const tx = () => document.getElementById('view').innerText.replace(/\s+/g, ' ');
      render(); out.months = tx();
      out.hasOpts = !!document.querySelector('optgroup[label="בשבועות"] option[value="w8"]');
      setPlanLen('e', 'w8'); out.w8 = JSON.parse(JSON.stringify(S.trainees[0].program)); out.w8txt = tx();
      out.p8 = planOf(S.trainees[0]);
      WEEKP_OPEN.e = true; render(); out.rows = document.querySelectorAll('input[list="wkFocusList"]').length;
      out.curRow = /עכשיו/.test(tx());
      setWeekPlan('e', 2, 'focus', '  העמסה  '); setWeekPlan('e', 2, 'note', 'להוסיף 2.5 ק״ג');
      setWeekPlan('e', 5, 'focus', 'שיאים'); setWeekPlan('e', 5, 'focus', '');
      out.wp1 = JSON.parse(JSON.stringify(S.trainees[0].program.weekPlan));
      fillWeekPlan('e'); out.wp2 = JSON.parse(JSON.stringify(S.trainees[0].program.weekPlan));
      extendPlanWeeks('e', 4); out.p12 = planOf(S.trainees[0]);
      setPlanLen('e', 'm2'); out.m2 = JSON.parse(JSON.stringify(S.trainees[0].program)); out.pm = planOf(S.trainees[0]);
      clearWeekPlan('e'); out.cleared = !('weekPlan' in S.trainees[0].program);
      out.base = window.PROGRAM_BASE_ID === 'e' ? !hasUnsavedProgram() : 'no-base';
      return out;
    });
    t('רשימת המשך כוללת שבועות', r.hasOpts);
    t('3 חודשים: "(13 שבועות)" בכרטיס', /3 חודשים \(13 שבועות\)/.test(r.months), r.months.slice(0, 300));
    t('בחירת 8 שבועות: planWeeks=8, planMonths=2', r.w8.planWeeks === 8 && r.w8.planMonths === 2, JSON.stringify(r.w8));
    t('planOf: 8 שבועות בדיוק, שבוע 3', r.p8.total === 8 && r.p8.weekNow === 3 && r.p8.label === '8 שבועות', JSON.stringify(r.p8));
    t('הכרטיס: "שבוע 3 מתוך 8"', /שבוע 3 מתוך 8/.test(r.w8txt), '');
    t('עורך השבועות: שורה לכל שבוע, והשבוע הנוכחי מסומן', r.rows === 8 && r.curRow, r.rows);
    t('מיקוד והנחיה נשמרים בשבוע 3, ושבוע שנמחק לא נשאר', JSON.stringify(r.wp1) === JSON.stringify([null, null, { focus: 'העמסה', note: 'להוסיף 2.5 ק״ג' }]), JSON.stringify(r.wp1));
    t('מילוי מהיר ממלא רק שבועות ריקים: 3+1', r.wp2.length === 8 && r.wp2[2].focus === 'העמסה' && r.wp2[2].note === 'להוסיף 2.5 ק״ג'
      && r.wp2[0].focus === 'בסיס' && r.wp2[3].focus === 'שבוע הקלה' && r.wp2[7].focus === 'שבוע הקלה' && r.wp2[4].focus === 'בסיס', JSON.stringify(r.wp2.map(x => x && x.focus)));
    t('הארכה ב-4 שבועות: 12', r.p12.total === 12 && r.p12.weeks === 12, JSON.stringify(r.p12));
    t('מעבר לחודשים מוחק את planWeeks', !('planWeeks' in r.m2) && r.m2.planMonths === 2 && r.pm.total === 9 && r.pm.label === 'חודשיים', JSON.stringify(r.pm));
    t('ניקוי מוחק את weekPlan', r.cleared);
    t('אחרי עריכה התוכנית לא נראית "לא שמורה"', r.base === true || r.base === 'no-base', r.base);
    t('אין שגיאות אצל המאמן', !cErr.length, cErr.join(' | '));
    await c.close();
  }

  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})();
