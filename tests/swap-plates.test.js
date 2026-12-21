/* באימון, בדף המתאמן: החלפת תרגיל לאימון הזה, מחשבון פלטות, והשיא ליד
   "בפעם הקודמת". נבדק מקצה לקצה — כולל מה שיוצא לשרת ב"סיימתי":
   שם התרגיל שבוצע בפועל, ו-was = התרגיל שבתוכנית. התוכנית לא משתנה. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + i)); };
const SHOT = process.env.EB_SHOTS || '';
const shot = async (p, name) => { if (SHOT) await p.screenshot({ path: path.join(SHOT, name + '.png') }); };

/* ---------- החשבון עצמו ---------- */
global.window = {}; eval(fs.readFileSync(ROOT + '/workout-log.js', 'utf8'));
const W = global.window.EBWLog;
console.log('=== פלטות ושיא: החשבון ===');
t('100 על מוט 20 = 25+15 לצד', JSON.stringify(W.plates(100, 20).list) === '[25,15]');
t('62.5 = 20+1.25', JSON.stringify(W.plates('62.5', 20).list) === '[20,1.25]');
t('61 אי אפשר בדיוק — 60', W.plates(61, 20).left === 1 && W.plates(61, 20).made === 60);
t('מוט ריק', W.plates(20, 20).list.length === 0 && W.plates(20, 20).left === 0);
t('פחות ממשקל המוט', W.plates(10, 20) === null);
t('הסכום תמיד מסתדר', [42.5, 77.5, 135, 182.5].every(x => { const r = W.plates(x, 20); return Math.abs(20 + 2 * r.list.reduce((a, b) => a + b, 0) + r.left - x) < 1e-6; }));
const LG = [{ date: '2026-11-01', entries: [{ ex: 'סקוואט גבי במוט', done: true, weight: 60, setLog: [{ w: 55, r: 8 }, { w: 70, r: 3 }] }] },
            { date: '2026-11-20', entries: [{ ex: 'סקוואט גבי במוט', done: true, weight: 62.5, reps: 6 }, { ex: 'אחר', done: false, weight: 200 }] }];
t('שיא — הכבד מכל הסטים', W.bestOf(LG, 'סקוואט גבי במוט') === 70);
t('תרגיל שלא בוצע לא נספר', W.bestOf(LG, 'אחר') === 0);

const D = { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} },
  program: { days: [{ name: 'יום 1 · רגליים', exercises: [
    { name: 'סקוואט גבי במוט', sets: '3', reps: '6', rest: '120' },
    { name: 'פשיטת ברכיים במכונה', sets: '3', reps: '12' },
    { name: 'לחיצת חזה במשקולות', sets: '3', reps: '10' },
    { name: 'הליכה', sets: '1', reps: '20 דק' },
    { name: 'מתח מתפרץ (חזה למוט)', sets: '3', reps: '5' },
    { name: 'דדליפט', sets: '3', reps: '5' }] }] },
  meals: [], meals_self: [], exercises_self: [], files: [] };

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  for (const W_ of [390, 320]) {
    const c = await b.newContext({ viewport: { width: W_, height: 760 }, isMobile: true, serviceWorkers: 'block' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    let SENT = null, SAVED_PROG = false;
    await p.route(/supabase\.co/, rt => {
      const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null', a = {};
      try { a = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
      if (fn === 'trainee_program') body = JSON.stringify([D]);
      if (fn === 'trainee_extras') body = JSON.stringify([{ logs: LG, weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } } }]);
      if (fn === 'trainee_save_state') body = 'true';
      if (fn === 'trainee_log') { SENT = a; body = 'true'; }
      if (/trainee_update_program|trainee_update_exercises|trainee_add_exercise|trainee_remove_exercise/.test(fn)) SAVED_PROG = true;
      rt.fulfill({ status: 200, contentType: 'application/json', body });
    });
    await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-swap');
    await p.waitForSelector('.category-tile'); await p.waitForTimeout(1200);
    await p.click('[data-category="workout"]'); await p.waitForTimeout(700);
    const card = i => '.ex[data-ex="' + i + '"]';
    const ST = () => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.indexOf('ebfit_t_state_') === 0); return k ? JSON.parse(localStorage.getItem(k)) : {}; });
    const over = () => p.evaluate(() => { const m = document.querySelector('#categoryModal .category-dialog-body'); return Math.max(m.scrollWidth - m.clientWidth, document.documentElement.scrollWidth - window.innerWidth); });

    console.log('=== ' + W_ + ' · השיא ===');
    const last = await p.$eval(card(0) + ' .ex-last', x => x.innerText);
    t('"בפעם הקודמת" עם השיא', /62\.5/.test(last) && /שיא/.test(last) && /70/.test(last), last);

    console.log('=== ' + W_ + ' · פלטות ===');
    t('כפתור פלטות רק בתרגיל מוט', !!(await p.$(card(0) + ' [data-plate]')) && !(await p.$(card(1) + ' [data-plate]')) && !(await p.$(card(2) + ' [data-plate]')));
    await p.click(card(0) + ' [data-plate]'); await p.waitForSelector('#plateW');
    const pre = await p.$eval('#plateW', x => x.value);
    t('נפתח עם המשקל של הסט הבא (מהפעם הקודמת)', pre === '62.5', pre);
    const pl = async () => p.$$eval('#plateOut .plate', x => x.map(y => y.textContent));
    t('62.5 → 20 + 1.25 בכל צד', JSON.stringify(await pl()) === '["20","1.25"]', JSON.stringify(await pl()));
    await p.fill('#plateW', '100'); await p.waitForTimeout(100);
    t('הקלדה מעדכנת מיד', JSON.stringify(await pl()) === '["25","15"]', JSON.stringify(await pl()));
    await p.fill('#plateW', '62,5'); await p.waitForTimeout(100);
    t('פסיק במקום נקודה', JSON.stringify(await pl()) === '["20","1.25"]', JSON.stringify(await pl()));
    await p.fill('#plateW', '100'); await p.waitForTimeout(100);
    await p.click('[data-platebar="15"]'); await p.waitForTimeout(100);
    t('החלפת מוט ל-15', JSON.stringify(await pl()) === '["25","15","2.5"]', JSON.stringify(await pl()));
    t('החלון לא רחב מהטלפון', (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1);
    if (W_ === 390) await shot(p, 'plates');
    await p.click('[data-platebar="20"]');
    await p.click('[data-plate-close]'); await p.waitForTimeout(100);
    t('נסגר', !(await p.$('#plateModal')));

    console.log('=== ' + W_ + ' · החלפת תרגיל ===');
    t('כפתור החלפה בתרגילים מהספרייה ובשם קרוב', !!(await p.$(card(0) + ' [data-swapopen]')) && !!(await p.$(card(1) + ' [data-swapopen]')) && !!(await p.$(card(2) + ' [data-swapopen]')) && !!(await p.$(card(5) + ' [data-swapopen]')));
    t('"הליכה" — השם לא חד-משמעי, אין כפתור החלפה', !(await p.$(card(3) + ' [data-swapopen]')));
    t('מתח עם "מוט" בשם — בלי פלטות', !(await p.$(card(4) + ' [data-plate]')));
    await p.click(card(1) + ' [data-swapopen]'); await p.waitForSelector('#swapModal');
    const opts = await p.$$eval('#swapModal [data-swappick]', x => x.map(y => EBEx.byId(y.dataset.swappick)).map(x => ({ n: x.n, m: x.m })));
    t('עד 8 חלופות לאותו שריר', opts.length > 2 && opts.length <= 8 && opts.every(x => x.m === 'quads'), JSON.stringify(opts.slice(0, 3)));
    t('אותה תנועה קודם', /^פשיטת בר/.test(opts[0].n), opts[0].n);
    t('לא מציע מה שכבר ביום', opts.every(x => x.n !== 'סקוואט גבי במוט' && x.n !== 'פשיטת ברכיים במכונה'));
    if (W_ === 390) await shot(p, 'swap');
    const pick = opts[0].n;
    await p.click('#swapModal [data-swappick]'); await p.waitForTimeout(300);
    const after = await p.evaluate(i => { const c = document.querySelector('.ex[data-ex="' + i + '"]');
      return { nm: c.querySelector('.nm').innerText, sw: (c.querySelector('.ex-swapped') || {}).innerText || '', modal: !!document.getElementById('swapModal') }; }, 1);
    t('הכרטיס מציג את החלופה', after.nm === pick && !after.modal, JSON.stringify(after));
    t('"במקום ..., רק באימון הזה"', /במקום פשיטת ברכיים במכונה/.test(after.sw) && /רק באימון הזה/.test(after.sw), after.sw);
    t('התוכנית עצמה לא השתנתה — שום שמירת תוכנית לא יצאה', !SAVED_PROG);
    t('לא רחב מהטלפון', (await over()) <= 1, await over());
    if (W_ === 390) await shot(p, 'swapped');

    /* מבצעים: סט אחד בסקוואט, סט אחד בחלופה, ושולחים */
    await p.fill(card(0) + ' input[data-sf="w"][data-s="0"]', '65'); await p.fill(card(0) + ' input[data-sf="r"][data-s="0"]', '5');
    await p.fill(card(1) + ' input[data-sf="w"][data-s="0"]', '30'); await p.fill(card(1) + ' input[data-sf="r"][data-s="0"]', '12');
    await p.waitForTimeout(200);
    const st = (await ST())['0:1'];
    t('ההחלפה והסט נשמרים יחד', st && st.swap && st.swap.name === pick && st.sets && st.sets[0].w === '30', JSON.stringify(st));
    await p.evaluate(() => { const bt = document.querySelector('[data-fin="0"]'); bt.scrollIntoView(); });
    await p.click('[data-fin="0"]'); await p.waitForTimeout(1500);
    const ent = SENT && (SENT.p_entries || SENT.entries || []);
    const e1 = ent && ent[1];
    t('לשרת יוצא התרגיל שבוצע בפועל', !!e1 && e1.ex === pick && e1.was === 'פשיטת ברכיים במכונה' && e1.done === true, JSON.stringify(SENT).slice(0, 400));
    t('תרגיל שלא הוחלף — בלי was', !!ent && ent[0].ex === 'סקוואט גבי במוט' && !('was' in ent[0]), JSON.stringify(ent && ent[0]));
    t('אחרי "סיימתי" ההחלפה נעלמת', !(await ST())['0:1']);
    t('אין שגיאות', !errs.length, errs.join(' | '));
    await c.close();
  }

  /* ביטול החלפה */
  {
    const c = await b.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, serviceWorkers: 'block' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase\.co/, rt => {
      const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null';
      if (fn === 'trainee_program') body = JSON.stringify([D]);
      if (fn === 'trainee_extras') body = JSON.stringify([{ logs: [], weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' }, xnotes: { 'פשיטת ברכיים במכונה': 'מושב 4' } } }]);
      if (fn === 'trainee_save_state') body = 'true';
      rt.fulfill({ status: 200, contentType: 'application/json', body });
    });
    await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-swap2');
    await p.waitForSelector('.category-tile'); await p.waitForTimeout(1200);
    await p.click('[data-category="workout"]'); await p.waitForTimeout(700);
    const ST = () => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.indexOf('ebfit_t_state_') === 0); return k ? JSON.parse(localStorage.getItem(k)) : {}; });
    console.log('=== הערה אישית ===');
    t('הערה מהשרת מופיעה (טלפון חדש)', /מושב 4/.test(await p.$eval('.ex[data-ex="1"] .ex-mynote', x => x.innerText)));
    t('כפתור "הערה שלי" בתרגיל בלי הערה', !!(await p.$('.ex[data-ex="0"] .rest-btn[data-mynote]')) && !(await p.$('.ex[data-ex="1"] .rest-btn[data-mynote]')));
    await p.click('.ex[data-ex="0"] [data-mynote]'); await p.waitForSelector('#noteT');
    await p.fill('#noteT', 'מוט על פין 12, רגליים ברוחב כתפיים'); await p.click('[data-note-save]'); await p.waitForTimeout(300);
    const nt = await p.$eval('.ex[data-ex="0"] .ex-mynote', x => x.innerText);
    t('נשמרת ומוצגת בכרטיס', /פין 12/.test(nt) && !(await p.$('#noteModal')), nt);
    t('נשמרת לפי שם התרגיל', ((await ST()).xnotes || {})['סקוואט גבי במוט'] === 'מוט על פין 12, רגליים ברוחב כתפיים');
    t('לא רחב מהטלפון', (await p.evaluate(() => { const m = document.querySelector('#categoryModal .category-dialog-body'); return m.scrollWidth - m.clientWidth; })) <= 1);
    await p.click('.ex[data-ex="1"] .ex-mynote'); await p.waitForSelector('#noteT');
    await p.click('[data-note-del]'); await p.waitForTimeout(300);
    t('"הסרה" מורידה את ההערה', !(await p.$('.ex[data-ex="1"] .ex-mynote')) && ((await ST()).xnotes || {})['פשיטת ברכיים במכונה'] === '');
    console.log('=== ביטול החלפה ===');
    await p.click('.ex[data-ex="2"] [data-swapopen]'); await p.waitForSelector('#swapModal');
    await p.click('#swapModal [data-swappick]'); await p.waitForTimeout(300);
    t('הוחלף', !!(((await ST())['0:2'] || {}).swap));
    await p.click('.ex[data-ex="2"] [data-unswap]'); await p.waitForTimeout(300);
    const nm = await p.$eval('.ex[data-ex="2"] .nm', x => x.innerText);
    t('"ביטול" מחזיר את התרגיל של התוכנית', nm === 'לחיצת חזה במשקולות' && !((await ST())['0:2'] || {}).swap, nm);
    t('אין שגיאות', !errs.length, errs.join(' | '));
    await c.close();
  }

  await b.close(); srv.close();
  console.log('\n' + (fail ? 'נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})();
