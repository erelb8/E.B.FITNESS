/* מה שמתאמן כותב באימון לא נעלם, ועוד שלוש בקשות של מתאמנת (דצמבר 2026):
   - הערה למאמן ו"איך היה" נשארים אחרי ריענון, לפי יום, ויוצאים לשרת ב"סיימתי"
   - הערה לתרגיל נשמרת גם בלי ללחוץ "שמירה"
   - פעם ראשונה בתרגיל: איך בוחרים משקל. אחר כך: הצעה לפי האימון הקודם
   - חימום: הדמיות וסימון "בוצע"
   הבדיקה מרעננת את הדף באמת (reload), כי שם ההערות הלכו לאיבוד. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + JSON.stringify(i))); };
const SHOT = process.env.EB_SHOTS || '';

/* ---------- החשבון ---------- */
global.window = {}; eval(fs.readFileSync(ROOT + '/workout-log.js', 'utf8'));
const W = global.window.EBWLog;
const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return W.localISO(d); };
const S = (...a) => a.map(x => ({ w: x[0], r: x[1] }));
const L = (sets, o) => Object.assign({ date: ago(3), dayName: 'A', feel: 'בסדר', entries: [{ ex: 'סקוואט', done: true, weight: Math.max(...sets.map(s => s.w || 0)), reps: 10, setLog: sets }] }, o);
const ex = (o) => Object.assign({ name: 'סקוואט', sets: '3', reps: '10-12' }, o), day = { name: 'A' };
const sug = (logs, e, d, q) => { const s = W.suggestWeight(logs, e || ex(), d || day, q || 'bar'); return s ? s.kind + ':' + s.w : null; };
console.log('=== הצעת משקל: החשבון ===');
const full = L(S([40, 12], [40, 12], [40, 12]));
t('כל החזרות בכל הסטים: מדרגה למעלה', sug([full]) === 'up:42.5', sug([full]));
t('משקולות יד: 2 ק״ג, ומתחת ל-10 ק״ג אחד', sug([L(S([12, 12], [12, 12], [12, 12]))], ex(), day, 'db') === 'up:14' && sug([L(S([7, 12], [7, 12], [7, 12]))], ex(), day, 'db') === 'up:8');
t('מכונה, כבל וקטלבל: מדרגה בלי מספר מומצא', ['machine', 'cable', 'kb'].every(q => sug([full], ex(), day, q) === 'notch:40'));
t('חסרו חזרות: להישאר', sug([L(S([40, 12], [40, 11], [40, 10]))]) === 'reps:40');
t('לא כל הסטים במשקל הגבוה: אותו משקל בכולם', sug([L(S([36, 12], [40, 12], [40, 12]))]) === 'sets:40');
t('נעשו רק 2 סטים מתוך 3: לא עולים', sug([L(S([40, 12], [40, 12]))]) === 'sets:40');
t('הסט האחרון נחלש מתחת למינימום: בלי הצעה', sug([L(S([40, 12], [40, 12], [36, 8]))]) === null);
t('פירמידה: בלי הצעה', sug([L(S([60, 12], [80, 11], [100, 10]))]) === null);
t('הרבה מתחת לחזרות: בלי הצעה', sug([L(S([40, 7], [40, 6], [40, 6]))]) === null);
t('"קשה": לא עולים', sug([L(S([40, 12], [40, 12], [40, 12]), { feel: 'קשה' })]) === 'hard:40');
const F3 = (w, r) => S([w, r], [w, r], [w, r]);
t('כתוב שכאב: אין הצעה בכלל, גם כשחסרו חזרות', sug([L(F3(40, 12), { note: 'קצת כאבה לי הברך' })]) === null && sug([L(F3(40, 10), { note: 'כאב חזק בכתף' })]) === null);
t('כאב באימון אחר בשבועיים האחרונים: אין הצעה', sug([full, { date: ago(1), dayName: 'B', note: 'כואב הגב', entries: [] }]) === null && sug([full, { date: ago(15), dayName: 'B', note: 'כואב הגב', entries: [] }]) === 'up:42.5');
t('"קשה" באותו תרגיל ביום אחר: לא עולים', sug([full, L(F3(40, 12), { dayName: 'B', date: ago(1), feel: 'קשה' })]) === 'hard:40');
t('מכונת סיוע וכל "בעזרת": בלי הצעה', ['מתח במכונת סיוע', 'מקבילים בעזרת מכונה'].every(n => { const l = L(F3(30, 12)); l.entries[0].ex = n; return sug([l], ex({ name: n }), day, 'machine') === null && W.canSuggest(ex({ name: n }), day) === null; }));
t('משקולות קלות: קודם עוד חזרות, לא כפול משקל', sug([L(F3(2.5, 12))], ex(), day, 'db') === 'more:2.5' && sug([L(F3(2.5, 14))], ex(), day, 'db') === 'notch:2.5' && sug([L(F3(12.5, 12))], ex(), day, 'db') === 'up:15');
t('תרגיל בלי ציוד ידוע: מדרגה בלי מספר', sug([L(F3(3, 12))], ex(), day, ' ') === 'notch:3');
t('משקל גוף, גומייה ו-TRX: בלי הצעה', ['bw', 'band', 'trx'].every(q => sug([full], ex(), day, q) === null));
t('הערה של המאמן קובעת', ['לא לעלות במשקל', 'להישאר עם 20 ק״ג', 'משקל קל, טכניקה', '20 ק"ג ביד', 'בלי להוסיף עומס', 'עד גבול הכאב', 'תוריד משקל', 'תורידי משקל', 'להוריד קצת משקל', 'לרדת במשקל', 'אין להעלות משקל', 'לשמור על המשקל', 'תשאר על המשקל', 'להשאר באותו עומס', 'משקל קבוע', 'לא לעלות השבוע במשקל', 'לא להעלות השבוע משקל', 'לא לעלות יותר במשקל', 'לא לעלות מעל 40', 'להישאר על 40', 'להתמקד בטכניקה ולא לעלות במשקל', 'מרפקים צמודים, שלא תעלה משקל', 'להוריד את המשקל לחצי', 'להוריד את המשקל עד שהכתף תירגע', 'משקלים קלים', "20 ק''ג", '20 ק”ג', 'לא לעלות השבוע'].every(n => sug([full], ex({ note: n })) === null) && sug([full], ex({ note: 'גב ישר, ירידה איטית' })) === 'up:42.5');
t('דגש טכני לא נחשב "לא לעלות"', ['לא לעלות מעל גובה החזה', 'עוזר להישאר זקוף', 'המרפקים נשארים צמודים', 'לא להעלות את הכתפיים', 'להישאר עם גב ישר', 'בלי כאב', 'להוריד את המשקל לאט ובשליטה', 'לא להוריד את המשקל מהר', 'לשמור על משקל הגוף על העקבים', 'מקרבים — מונע פציעות מפשעה', 'להישאר 2 שניות למטה', 'לשמור על 90 מעלות במרפק', 'טווח שלא כואב', 'להוריד את המשקל לחזה'].filter(n => sug([full], ex({ note: n })) !== 'up:42.5').length === 0, ['לא לעלות מעל גובה החזה', 'עוזר להישאר זקוף', 'המרפקים נשארים צמודים', 'לא להעלות את הכתפיים', 'להישאר עם גב ישר', 'בלי כאב'].filter(n => sug([full], ex({ note: n })) !== 'up:42.5'));
t('"בלי כאבים" לא חוסם, "דקירה" כן', sug([L(F3(40, 12), { note: 'היה מעולה, בלי כאבים' })]) === 'up:42.5' && sug([L(F3(40, 12), { note: 'דקירה בכתף' })]) === null);
t('"מלא כאבים" אינו "לא כאבים"', ['היו לי מלא כאבים בכתף', 'מלא כאבים', 'אין כאב בברך אבל כואב בכתף', 'הורדתי משקל כדי למנוע כאב בברך'].every(n => W.hurts(n)) && ['לא כאב כלום', 'הלך מעולה ולא כואב', 'ואין כאבים'].every(n => !W.hurts(n)));
t('מתח עם משקל על חגורה: כן', (() => { const l = L(F3(10, 12)); l.entries[0].ex = 'מתח עם משקל'; return sug([l], ex({ name: 'מתח עם משקל' }), day, 'bw'); })() === 'notch:10');
t('"קל" בשדה המשקל: בלי הצעה', sug([full], ex({ weight: 'קל' })) === null);
t('תאריך עתידי: בלי הצעה', sug([L(F3(40, 12), { date: ago(-5) })]) === null);
t('יש אימון חדש יותר ביום אחר: כתוב מאיזה יום ההצעה', W.suggestWeight([full, L(F3(30, 12), { dayName: 'B', date: ago(1) })], ex(), day, 'bar').day === 'A' && W.suggestWeight([full], ex(), day, 'bar').day === '');
t('המאמן כתב משקל: הוא קובע', sug([full], ex({ weight: '50' })) === null);
t('"בינוני" אינו מספר: יש הצעה', sug([full], ex({ weight: 'בינוני' })) === 'up:42.5');
t('21 יום עדיין כן, 22 כבר לא', sug([L(S([40, 12], [40, 12], [40, 12]), { date: ago(21) })]) === 'up:42.5' && sug([L(S([40, 12], [40, 12], [40, 12]), { date: ago(22) })]) === null);
t('זמן, מרחק, כישלון, 3–5 מתפרץ: בלי הצעה', ['30 שנ׳', '2 דק׳', '30 מטר', 'לכשל', '3-5', '', '5–10 ק״מ', '10 סבבים'].every(r => sug([full], ex({ reps: r })) === null));
t('"12 לכל צד" כן', sug([full], ex({ reps: '12 לכל צד' })) === 'up:42.5');
t('יום כוח מתפרץ ויום מוביליטי: בלי הצעה', sug([Object.assign({}, full, { dayName: 'כוח מתפרץ' })], ex(), { name: 'כוח מתפרץ' }) === null && sug([full], ex(), { name: 'מוביליטי' }) === null);
t('4 סטים: סט החימום לא נחשב', sug([L(S([20, 12], [40, 12], [40, 12], [40, 12]))], ex({ sets: '4' })) === 'up:42.5');
t('אותו יום בתוכנית קודם ליום אחר חדש יותר', sug([full, L(S([30, 12], [30, 12], [30, 12]), { dayName: 'B', date: ago(1) })]) === 'up:42.5');
t('תרגיל שלא סומן לא נחשב', sug([{ date: ago(1), dayName: 'A', entries: [{ ex: 'סקוואט', done: false, weight: 90, reps: 12 }] }]) === null);
t('בלי משקל (משקל גוף): בלי הצעה', sug([L(S([null, 12], [null, 12], [null, 12]))]) === null);
const wp = W.warmParts('חימום לגב, 8 דק׳: 4 דק׳ אופניים או הליכה מהירה, חתול-פרה 8, בירד דוג 5 לכל צד (3 שנ׳ החזקה), גשר עכוז 12, המתיחה הגדולה בעולם 4 לכל צד, וסט הכנה קל לתרגיל הראשון.');
t('טקסט חימום מתפרק לשמות', ['חתול-פרה', 'בירד דוג', 'גשר עכוז', 'המתיחה הגדולה בעולם'].every(n => wp.indexOf(n) > -1), wp);

const A = 'אימון A', B = 'אימון B';
const D = { name: 'דנה בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} },
  program: { warmupNote: 'חימום לגב: חתול-פרה 8, בירד דוג 5 לכל צד (3 שנ׳), סיבובי כתפיים 10, וסט קל.', days: [
    { name: A, exercises: [{ name: 'סקוואט גבי במוט', sets: '3', reps: '10-12' }, { name: 'לחיצת חזה במשקולות', sets: '3', reps: '12' }, { name: 'פלאנק', sets: '2', reps: '30 שנ׳' }, { name: 'שכיבות סמיכה', sets: '3', reps: '10' }] },
    { name: B, exercises: [{ name: 'דדליפט רומני במוט', sets: '3', reps: '8-10' }] }] },
  meals: [], meals_self: [], exercises_self: [], files: [] };
const LOGS = [{ date: ago(4), dayName: A, feel: 'בסדר', entries: [{ ex: 'סקוואט גבי במוט', done: true, weight: 40, reps: 12, sets: 3, setLog: S([40, 12], [40, 12], [40, 12]) }] }];

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const open = async (state, opt) => {
    opt = opt || {};
    const DD = opt.data || D;
    const c = await b.newContext({ viewport: { width: opt.w || 390, height: 780 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), R = { sent: [], state: state, errs: [] };
    p.on('pageerror', e => R.errs.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route(/supabase\.co/, rt => {
      const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null', a = {};
      try { a = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
      if (fn === 'trainee_program') body = JSON.stringify([DD]);
      if (fn === 'trainee_extras') body = JSON.stringify([{ logs: LOGS, weighins: [], session_state: R.state }]).replace('"logs":' + JSON.stringify(LOGS), '"logs":' + JSON.stringify(opt.logs || LOGS));
      if (fn === 'trainee_save_state') { R.state = a.p_state; body = 'true'; }
      if (fn === 'trainee_log') { R.sent.push(a); body = 'true'; }
      rt.fulfill({ status: 200, contentType: 'application/json', body });
    });
    if (opt.init) await p.addInitScript(o => { if (!sessionStorage.seed2) { sessionStorage.seed2 = 1; localStorage.setItem(o.k, o.v); } }, opt.init);
    if (opt.local) await p.addInitScript(s => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('ebfit_t_state_tok-keep', JSON.stringify(s)); } }, opt.local);
    await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-keep');
    await p.waitForSelector('.category-tile'); await p.waitForTimeout(900);
    return { c, p, R };
  };
  const workout = async p => { await p.click('[data-category="workout"]'); await p.waitForTimeout(500); };
  const day = async (p, i) => { if (!(await p.$('.dayc.on[data-d="' + i + '"]'))) { await p.click('[data-day="' + i + '"]'); await p.waitForTimeout(400); } };
  const again = async p => { await p.reload(); await p.waitForSelector('.category-tile'); await p.waitForTimeout(900); await workout(p); };
  const LS = p => p.evaluate(() => JSON.parse(localStorage.getItem('ebfit_t_state_tok-keep') || '{}'));
  const terms = { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } };

  for (const w of [390, 320]) {
    console.log('=== הערה למאמן, רוחב ' + w + ' ===');
    const { c, p, R } = await open(terms, { w });
    await workout(p); await day(p, 0);
    await p.fill('[data-finnote="0"]', 'הברך הרגישה טוב'); await p.click('[data-feeld="0"][data-feel="קשה"]');
    await again(p); await day(p, 0);
    t('אחרי ריענון ההערה בתיבה', (await p.inputValue('[data-finnote="0"]')) === 'הברך הרגישה טוב');
    t('"איך היה" נשאר מסומן', !!(await p.$('[data-feeld="0"][data-feel="קשה"].on')));
    await day(p, 1);
    t('יום אחר: תיבה ריקה ובלי סימון', (await p.inputValue('[data-finnote="1"]')) === '' && !(await p.$('[data-feeld="1"].on')));
    await day(p, 0);
    await p.click('.ex[data-ex="0"][data-exd="0"] [data-chk]'); await p.waitForTimeout(300);
    await p.click('[data-fin="0"]'); await p.waitForTimeout(700);
    const s = R.sent[0] || {};
    t('ההערה ו"קשה" הגיעו לשרת', s.p_note === 'הברך הרגישה טוב' && s.p_feel === 'קשה', s);
    t('אחרי השליחה התיבה נוקתה', !(await LS(p)).fin);
    if (await p.$('[data-fin-close]')) await p.click('[data-fin-close]');
    await again(p); await day(p, 0);
    t('וגם אחרי ריענון היא ריקה', (await p.inputValue('[data-finnote="0"]')) === '');

    console.log('=== הערה לתרגיל בלי "שמירה" ===');
    const box = async () => { await p.click('.ex[data-ex="1"][data-exd="0"] [data-mynote]'); await p.waitForSelector('#noteT'); };
    await box(); await p.fill('#noteT', 'ספסל  בשיפוע 3');
    await p.click('#noteModal [data-note-close]'); await p.waitForTimeout(300);
    t('סגירה ב-×: ההערה בכרטיס', /ספסל בשיפוע 3/.test(await p.textContent('.ex[data-ex="1"][data-exd="0"] .ex-mynote')));
    await box(); await p.fill('#noteT', 'ספסל 4'); await again(p); await day(p, 0);
    t('ריענון באמצע כתיבה: נשמרה', /ספסל 4/.test(await p.textContent('.ex[data-ex="1"][data-exd="0"] .ex-mynote')));
    await box(); await p.goBack(); await p.waitForTimeout(400);
    t('"חזור" סוגר רק את ההערה', !(await p.$('#noteModal')) && !!(await p.$('#categoryModal .ex')));
    await box(); t('כתוב שהמאמן לא רואה אותה', /המאמן לא רואה/.test(await p.textContent('#noteModal')));
    await p.click('[data-note-del]'); await p.waitForTimeout(300);
    t('"הסרה" מורידה', !(await p.$('.ex[data-ex="1"][data-exd="0"] .ex-mynote')) && (await LS(p)).xnotes['לחיצת חזה במשקולות'] === '');

    console.log('=== משקל ===');
    const card = i => '.ex[data-ex="' + i + '"][data-exd="0"] ', ph = () => p.getAttribute(card(0) + '[data-srow="0"] [data-sf="w"]', 'placeholder');
    t('הצעה לפי האימון הקודם', /42.5 ק״ג/.test(await p.textContent(card(0) + '.ex-sug')));
    t('הרמז האפור הוא מה שהורם באמת', (await ph()) === '40', await ph());
    await p.click(card(0) + '[data-sug]'); await p.waitForTimeout(300);
    t('"לרשום" מכניס לסטים', (await ph()) === '42.5' && !!(await p.$(card(0) + '[data-sug].on')));
    await p.click(card(0) + '[data-sug]'); await p.waitForTimeout(300);
    t('נגיעה שנייה מבטלת', (await ph()) === '40' && !(await LS(p))['0:0']);
    await p.click(card(0) + '[data-sug]'); await p.fill(card(0) + '[data-srow="0"] [data-sf="r"]', '12'); await p.waitForTimeout(200);
    t('נבחרה הצעה והוקלדו רק חזרות: המשקל נרשם איתן', String((((await LS(p))['0:0'] || {}).sets || {})[0].w) === '42.5');
    await p.fill(card(0) + '[data-srow="0"] [data-sf="r"]', ''); await p.waitForTimeout(200);
    t('נמחקו החזרות: גם המשקל יורד', !(((await LS(p))['0:0'] || {}).sets || {})[0].w);
    await p.fill(card(0) + '[data-srow="0"] [data-sf="r"]', '10'); await p.click(card(0) + '[data-srow="0"] .sok'); await p.waitForTimeout(200);
    if (await p.$(card(0) + '[data-sug]')) await p.click(card(0) + '[data-sug]'); await p.waitForTimeout(200);
    t('ביטול ההצעה לא מוחק משקל מסט שכבר אושר בווי', String((((await LS(p))['0:0'] || {}).sets || {})[0].w) === '42.5');
    await p.evaluate(() => { const k = 'ebfit_t_state_tok-keep', s = JSON.parse(localStorage.getItem(k)); s['0:0'] = { sug: { n: 'תרגיל אחר', w: 82.5 } }; localStorage.setItem(k, JSON.stringify(s)); });
    await again(p); await day(p, 0);
    t('הצעה שנבחרה לתרגיל אחר באותה שורה לא נכנסת', (await ph()) === '40', await ph());
    await p.click(card(0) + '[data-chk]'); await p.waitForTimeout(300);
    t('וי בלי לגעת בהצעה רושם 40 ולא 42.5', String((((await LS(p))['0:0'] || {}).sets || {})[0].w) === '40');
    t('פעם ראשונה: יש הסבר', /איך להבין איזה משקל מתאים לך/.test(await p.textContent(card(1) + '.ex-first')));
    t('פלאנק ושכיבות סמיכה: בלי הסבר ובלי הצעה', !(await p.$(card(2) + '.ex-first')) && !(await p.$(card(3) + '.ex-first')) && !(await p.$(card(3) + '.ex-sug')));

    console.log('=== חימום ===');
    await p.click('.warmbox summary'); await p.waitForTimeout(200);
    const mv = await p.$$eval('.warm-mv button', a => a.map(x => x.dataset.n));
    t('הדמיה רק לתנועות שבספרייה', JSON.stringify(mv) === JSON.stringify(['חתול-פרה', 'בירד דוג']), mv);
    if (SHOT) { await p.screenshot({ path: path.join(SHOT, 'warm-' + w + '.png') }); await p.click(card(1) + '.ex-first summary'); await p.locator(card(0)).scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOT, 'weight-' + w + '.png') }); await p.locator(card(1)).scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOT, 'first-' + w + '.png') }); await p.click(card(1) + '.ex-first summary'); }
    await p.click('[data-warm]'); await p.waitForTimeout(200);
    t('סומן ונסגר', !!(await p.$('.warmbox.done:not([open])')));
    await again(p);
    t('הסימון נשאר אחרי ריענון', !!(await p.$('.warmbox.done')));
    await p.evaluate(() => { const k = 'ebfit_t_state_tok-keep', s = JSON.parse(localStorage.getItem(k)); s.warm = '2026-01-01'; localStorage.setItem(k, JSON.stringify(s)); });
    await again(p);
    t('ביום חדש החימום לא מסומן', !(await p.$('.warmbox.done')));
    t('אין גלילה לצדדים', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    t('אין שגיאות', !R.errs.length, R.errs); await c.close();
  }

  console.log('=== שבוע חדש ===');
  const wk = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay() - 7); return W.localISO(d); })();
  const old = Object.assign({ wk, fin: { 0: { n: 'היה כבד בסוף', f: 'קשה' }, 1: { n: 'שאלה על דדליפט', f: 'קל' } }, '0:0': { done: true, at: wk, sets: { 0: { w: '40', r: '12', ok: true } } } }, terms);
  const { c, p, R } = await open(terms, { local: old });
  await p.click('[data-left-send]'); await p.waitForTimeout(900);
  const s = R.sent[0] || {};
  t('אימון שנשלח באיחור יוצא עם ההערה וההרגשה', /נשלח באיחור/.test(s.p_note || '') && /היה כבד בסוף/.test(s.p_note || '') && s.p_feel === 'קשה', s);
  const st = await LS(p);
  t('הערה ביום שלא התאמנו בו לא נמחקה', JSON.stringify(st.fin) === JSON.stringify({ 1: { n: 'שאלה על דדליפט' } }), st.fin);
  t('אין שגיאות', !R.errs.length, R.errs); await c.close();

  console.log('=== המאמן והתוכנית השתנו ===');
  {
    const withEx = o => Object.assign({}, D, { program: Object.assign({}, D.program, { days: D.program.days.map((x, k) => k ? x : Object.assign({}, x, { exercises: x.exercises.map((e, j) => j ? e : Object.assign({}, e, o)) })) }) });
    const thisWk = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return W.localISO(d); })();
    const local = Object.assign({ wk: thisWk, xnotes: { 'סקוואט גבי במוט': 'משהו אישי' }, fin: { 0: { n: 'על יום א' }, 1: { n: 'על יום ב' } }, '0:0': { sug: { n: 'סקוואט גבי במוט', w: 42.5 } } }, terms);
    const ph0 = p => p.getAttribute('.ex[data-ex="0"][data-exd="0"] [data-srow="0"] [data-sf="w"]', 'placeholder');
    const a = await open(terms, { local, data: withEx({ weight: '35' }) }); await workout(a.p); await day(a.p, 0);
    t('המאמן כתב 35 אחרי שנבחרה הצעה: 35 קובע', (await ph0(a.p)) === '35', await ph0(a.p));
    t('ההערה האישית מוצגת למתאמן', /משהו אישי/.test(await a.p.textContent('#categoryModal')));
    t('אין שגיאות', !a.R.errs.length, a.R.errs); await a.c.close();
    const q = await open(terms, { local, logs: [Object.assign({}, LOGS[0], { note: 'כאב חזק בכתף' })] }); await workout(q.p); await day(q.p, 0);
    t('נכתב כאב: אין שורת הצעה, והבחירה הישנה לא נכנסת', !(await q.p.$('.ex[data-ex="0"][data-exd="0"] .ex-sug')) && (await ph0(q.p)) === '40', await ph0(q.p));
    await q.c.close();
    const mine = await open(terms, { local: Object.assign({}, local, { xnotes: { 'סקוואט גבי במוט': 'כואב בברך, לרדת במשקל' } }) }); await workout(mine.p); await day(mine.p, 0);
    t('כאב בהערה האישית: אין שורת הצעה', !(await mine.p.$('.ex[data-ex="0"][data-exd="0"] .ex-sug'))); await mine.c.close();
    const q2 = await open(terms, { local }); Object.assign(q, q2);
    await q.p.goto(q.p.url().replace('t.html', 't.html?coach=1')); await q.p.waitForSelector('.category-tile'); await q.p.waitForTimeout(900); await workout(q.p); await day(q.p, 0);
    t('בתצוגה המקדימה של המאמן ההערה האישית לא מוצגת', !/משהו אישי/.test(await q.p.textContent('#categoryModal')));
    await q.p.click('.ex[data-ex="1"][data-exd="0"] [data-mynote]').catch(() => {}); await q.p.waitForTimeout(200);
    t('וגם אי אפשר לפתוח או לדרוס אותה משם', !(await q.p.$('#noteModal')));
    await q.c.close();
  }
  console.log('=== מחיקת יום ===');
  {
    const src = fs.readFileSync(ROOT + '/t.html', 'utf8').replace(/\r/g, ''), at = src.indexOf('  function shiftStateDay(from) {'), body = src.slice(at, src.indexOf('\n  }\n', at) + 4);
    const run = (st, n) => new Function('STATE', body + '; shiftStateDay(' + n + '); return STATE;')(st);
    const r = run({ '0:0': 1, '1:0': 2, '2:0': 3, fin: { 0: { n: 'א' }, 1: { n: 'ב' }, 2: { n: 'ג' } } }, 0);
    t('ההערה עוברת עם היום שלה', JSON.stringify(r) === JSON.stringify({ '0:0': 2, '1:0': 3, fin: { 0: { n: 'ב' }, 1: { n: 'ג' } } }), r);
    t('נמחק היום היחיד עם הערה: לא נשאר שריד', !('fin' in run({ fin: { 1: { n: 'ב' } } }, 1)));
  }
  console.log('=== ביטול עריכה, וסיום בלי קליטה ===');
  {
    const wk0 = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return W.localISO(d); })();
    const local = Object.assign({ wk: wk0, fin: { 1: { n: 'על יום ב' } }, '1:0': { done: true, at: W.localISO(new Date()) } }, terms);
    const e = await open(terms, { local }); e.p.on('dialog', x => x.accept()); await workout(e.p);
    await e.p.evaluate(() => window.__editW()); await e.p.waitForSelector('[data-daydel="0"]'); await e.p.click('[data-daydel="0"]');
    const early = await LS(e.p);
    t('לפני שהתוכנית נשמרה: גם ההזזה לא נשמרת', !!early['1:0'] && !early['0:0'], early);
    await e.p.waitForTimeout(2200);
    const mid = await LS(e.p);
    t('אחרי שהתוכנית נשמרה ההזזה נשמרת במכשיר', !!mid['0:0'] && !mid['1:0'] && mid.fin[0].n === 'על יום ב', mid);
    /* מחיקה, יציאה ופתיחה מחדש לפני שהשליחה הסתיימה: ההזזה עדיין נשמרת */
    const g = await open(terms, { local }); g.p.on('dialog', x => x.accept()); await workout(g.p);
    await g.p.evaluate(() => window.__editW()); await g.p.waitForSelector('[data-daydel="0"]'); await g.p.click('[data-daydel="0"]');
    await g.p.evaluate(() => window.__editW()); await g.p.waitForTimeout(2500);
    const gs = await LS(g.p); t('פתיחת עריכה שוב לפני שהשליחה הסתיימה: ההזזה נשמרת', !!gs['0:0'] && !gs['1:0'], gs); await g.c.close();
    await e.p.evaluate(() => window.__cancelW()); await e.p.waitForTimeout(500);
    const aft = await LS(e.p);
    t('"ביטול" מחזיר את הסימון וההערה ליום שלהם', !!aft['1:0'] && !aft['0:0'] && aft.fin[1].n === 'על יום ב' && !aft.fin[0], aft);
    t('אין שגיאות', !e.R.errs.length, e.R.errs); await e.c.close();
    /* נשלח לפני יומיים, הניקוי לא הגיע לשרת, ובשרת עוד יושבת הטיוטה. יום ב' הוא טיוטה אמיתית */
    const two = ago(2), srvState = Object.assign({ wk: wk0, '0:0': { done: true, at: two }, '1:0': { done: true, at: two }, fin: { 0: { n: 'נשלח כבר' }, 1: { n: 'עוד לא' } } }, terms);
    const f = await open(srvState, { local: Object.assign({ wk: wk0 }, terms), init: { k: 'ebfit_t_cleared_tok-keep', v: JSON.stringify({ t: 1, d: { 0: two } }) } });
    await f.p.waitForTimeout(1500); const s2 = await LS(f.p);
    t('יומיים אחרי סיום בלי קליטה: היום שנשלח לא חוזר, והיום השני כן', !s2['0:0'] && !!s2['1:0'] && JSON.stringify(s2.fin) === JSON.stringify({ 1: { n: 'עוד לא' } }), s2);
    t('הניקוי נשלח לשרת והסימון ירד', !f.R.state['0:0'] && !(await f.p.evaluate(() => localStorage.getItem('ebfit_t_cleared_tok-keep'))), f.R.state);
    await f.c.close();
  }
  await b.close(); srv.close();
  console.log('\n' + (fail ? 'נכשלו: ' + fail + '  |  ' : 'הכל עבר  |  ') + 'עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('✗ ' + e.stack); process.exit(1); });
