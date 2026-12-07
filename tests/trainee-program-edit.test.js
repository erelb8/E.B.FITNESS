/* "לא נשמר למתאמנים שלי" (6.12.2026): כפתור שמירה שתמיד נראה, תרגיל מהספרייה
   נכנס ישר לתוכנית (ליום שבוחרים), עריכת התוכנית מהאפליקציה עם הוספה לכל יום,
   ותרגילים מהרשימה הנפרדת הישנה עוברים לתוכנית. השרת מדומה — בלי רשת אמיתית. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0].split('#')[0]); const f = path.join(ROOT, u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + i)); };
const ex = (name) => ({ name: name, sets: '3', reps: '10', rest: '60', weight: '', note: '' });
const clone = o => JSON.parse(JSON.stringify(o));

function data(legacy) {
  return { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} },
    program: { days: [
      { name: 'יום A', place: 'gym', note: 'הערה של המאמן ליום', exercises: [ex('סקוואט'), ex('לחיצת חזה במוט')] },
      { name: 'יום B', exercises: [ex('מתח')] }],
      targets: { kcal: 2400 } },
    meals: [], meals_self: [], exercises_self: legacy || [], files: [] };
}

/* שרת מדומה: זוכר את התוכנית, ומחזיר אותה בקריאה הבאה — כמו השרת האמיתי */
async function open(b, w, D, opt) {
  opt = opt || {};
  const c = await b.newContext({ viewport: { width: w, height: 760 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const S = { D: clone(D), calls: [], down: !!opt.down };
  await p.route(/supabase\.co/, async rt => {
    const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0];
    let a = {}; try { a = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
    S.calls.push({ fn: fn, a: a });
    if (S.down && /^trainee_update_/.test(fn)) return rt.abort();
    if (S.slow && fn === 'trainee_update_program') await new Promise(r => setTimeout(r, S.slow));
    let body = 'null';
    if (fn === 'trainee_program') body = JSON.stringify([S.D]);
    if (fn === 'trainee_extras') body = JSON.stringify([{ logs: [], weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } } }]);
    if (fn === 'trainee_save_state') body = 'true';
    if (fn === 'trainee_update_program') {
      const days = (a.p_program.days || []).map(d => Object.assign({ name: d.name, exercises: (d.exercises || []).map(e => ({ name: e.name, sets: e.sets, reps: e.reps, rest: e.rest, weight: e.weight, note: e.note })) },
        d.place ? { place: d.place } : {}, d.note ? { note: d.note } : {}));
      S.D.program = Object.assign({}, S.D.program, { days: days, traineeEditAt: '2026-12-06T10:00' });
      body = JSON.stringify(S.D.program);
    }
    if (fn === 'trainee_update_exercises') { S.D.exercises_self = a.p_exercises; body = JSON.stringify(a.p_exercises); }
    if (fn === 'trainee_update_note') body = JSON.stringify(S.D.program);
    if (fn === 'trainee_log') body = JSON.stringify(1);
    rt.fulfill({ status: 200, contentType: 'application/json', body });
  });
  await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-edit' + w + (opt.tag || ''));
  await p.waitForSelector('.category-tile'); await p.waitForTimeout(1000);
  await p.tap('[data-category="workout"].category-tile'); await p.waitForSelector('#categoryModal .dayc'); await p.waitForTimeout(500);
  return { c, p, errs, S };
}
const last = (S, fn) => S.calls.filter(x => x.fn === fn).pop();
const count = (S, fn) => S.calls.filter(x => x.fn === fn).length;
const noSide = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1
  && [...document.querySelectorAll('.category-dialog')].every(d => d.scrollWidth <= d.clientWidth + 1));
const toastTxt = p => p.evaluate(() => { const x = document.getElementById('toast'); return x ? x.textContent : ''; });
/* תרגיל מהספרייה שעוד לא בתוכנית */
const pickLib = (p, skip) => p.evaluate(skip => {
  const list = [...document.querySelectorAll('#exModal [data-exadd]')];
  const b = list.find(x => !/✓/.test(x.innerText) && (skip || []).indexOf(x.dataset.exadd) < 0);
  const card = b.closest('.card');
  return { id: b.dataset.exadd, name: card.querySelector('div').innerText.trim(), label: b.innerText };
}, skip);

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }

  for (const w of [390, 320]) {
    console.log('=== רוחב ' + w + ' ===');
    const { c, p, errs, S } = await open(b, w, data());
    /* שם מהספרייה לתרגיל ברשימה הישנה — כמו מתאמן שהוסיף לפני העדכון */
    const L = await p.evaluate(() => { const x = EBEx.search('', 'all', 'all')[7]; return { id: x.id, n: x.n }; });

    /* ---- כפתור השמירה של האימון ---- */
    t('בלי סימון — אין פס שמירה', await p.evaluate(() => { const d = document.getElementById('saveDock'); return !!d && !d.innerText.trim() && d.getBoundingClientRect().height === 0; }));
    await p.evaluate(() => document.querySelector('#categoryModal .dayc.on [data-sok]').click()); await p.waitForTimeout(300);
    const dock = await p.evaluate(() => { const d = document.getElementById('saveDock'), r = d.getBoundingClientRect();
      return { txt: d.innerText, top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight }; });
    t('סימון סט — מופיע "💾 שמירת האימון ושליחה למאמן" עם היום והמספר', /💾 שמירת האימון ושליחה למאמן/.test(dock.txt) && /יום A/.test(dock.txt) && /תרגיל אחד מסומן/.test(dock.txt), dock.txt);
    t('הפס נראה בתחתית המסך בלי לגלול', dock.bottom <= dock.h + 1 && dock.top > dock.h * 0.55, JSON.stringify(dock));
    const ov = await p.evaluate(() => { const r = document.getElementById('restPill'), d = document.getElementById('saveDock');
      if (!r) return 'אין טיימר'; const a = r.getBoundingClientRect(), b = d.getBoundingClientRect(); return { pill: Math.round(a.bottom), dock: Math.round(b.top) }; });
    t('טיימר המנוחה עולה מעל כפתור השמירה ולא מסתיר אותו', ov && ov.pill <= ov.dock + 1, JSON.stringify(ov));
    t('גם הכפתור בסוף היום נקרא "שמירת האימון"', await p.evaluate(() => /💾 שמירת האימון ושליחה למאמן/.test(document.querySelector('#categoryModal .dayc.on [data-fin]').innerText)));

    /* ---- ספרייה: תרגיל נכנס לתוכנית ---- */
    await p.evaluate(() => __exOpen()); await p.waitForSelector('#exModal [data-exadd]');
    const head = await p.evaluate(() => document.querySelector('#exModal .category-dialog-head p').innerText);
    t('הספרייה אומרת שהתרגיל נכנס לתוכנית', /נכנס לתוכנית שלך/.test(head), head);
    const inPlan = await p.evaluate(() => { const b = [...document.querySelectorAll('#exModal [data-exadd]')].find(x => x.closest('.card').querySelector('div').innerText.trim() === 'סקוואט'); return b ? b.innerText : 'לא נמצא'; });
    const pk = await pickLib(p);
    t('כפתור בספרייה: "+ הוספה לתוכנית", ותרגיל שכבר בתוכנית מסומן', /\+ הוספה לתוכנית/.test(pk.label) && (inPlan === 'לא נמצא' || /✓ בתוכנית/.test(inPlan)), pk.label + ' | ' + inPlan);
    const nUp0 = count(S, 'trainee_update_program');
    await p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), pk.id); await p.waitForTimeout(700);
    const pick = await p.evaluate(() => { const m = document.getElementById('pickDayModal'); return m ? { n: m.querySelectorAll('[data-pick]').length, txt: m.innerText } : null; });
    t('שני ימים — שואלים לאיזה יום', pick && pick.n === 2 && /יום B/.test(pick.txt), JSON.stringify(pick));
    t('חלון בחירת היום לא גולש לצדדים', await noSide(p));
    await p.tap('#pickDayModal [data-pick="1"]'); await p.waitForTimeout(1200);
    const up = last(S, 'trainee_update_program');
    const d1 = up && up.a.p_program.days[1].exercises.map(e => e.name);
    t('נשלח לשרת מיד, בסוף היום שנבחר', count(S, 'trainee_update_program') === nUp0 + 1 && d1 && d1[d1.length - 1] === pk.name, JSON.stringify(d1));
    t('המקום וההערה של היום של המאמן נשלחים כמו שהם', up && up.a.p_program.days[0].place === 'gym' && up.a.p_program.days[0].note === 'הערה של המאמן ליום');
    t('סטים וחזרות מהספרייה', up && up.a.p_program.days[1].exercises.slice(-1)[0].sets !== '' && up.a.p_program.days[1].exercises.slice(-1)[0].reps !== '', JSON.stringify(up && up.a.p_program.days[1].exercises.slice(-1)[0]));
    t('הודעה: נוסף ונשמר בתוכנית', /נוסף ל/.test(await toastTxt(p)) && /נשמר בתוכנית/.test(await toastTxt(p)), await toastTxt(p));
    t('הכפתור בספרייה התחלף ל"✓ בתוכנית שלי"', await p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').innerText, pk.id) === '✓ בתוכנית שלי');
    t('הספרייה לא נסגרה וגם לא קפצה לראש', await p.evaluate(() => !!document.getElementById('exModal')));
    await p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), pk.id); await p.waitForTimeout(500);
    t('לחיצה שנייה לא מוסיפה פעמיים, ואומרת איפה הוא', count(S, 'trainee_update_program') === nUp0 + 1 && /כבר בתוכנית — יום B/.test(await toastTxt(p)), await toastTxt(p));
    await p.evaluate(() => document.querySelector('[data-ex-close]').click()); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#categoryModal .dayh[data-day="1"]').click()); await p.waitForTimeout(400);
    t('אחרי סגירת הספרייה התרגיל מופיע ביום B', await p.evaluate(n => [...document.querySelectorAll('#categoryModal .dayc[data-d="1"] .ex .nm')].some(e => e.innerText.trim() === n), pk.name));
    t('לא נכנס לרשימה הנפרדת הישנה', count(S, 'trainee_add_exercise') === 0);

    /* ---- שמירת אימון מהפס ---- */
    await p.evaluate(() => document.querySelector('#categoryModal .dayh[data-day="0"]').click()); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#saveDock [data-dock-fin]').click()); await p.waitForTimeout(1500);
    const lg = last(S, 'trainee_log');
    t('"שמירת האימון" בפס שולח את האימון למאמן', !!lg && lg.a.p_day_index === 0 && (lg.a.p_entries || []).length === 2, JSON.stringify(lg && lg.a.p_day_index));
    await p.evaluate(() => { const x = document.querySelector('[data-fin-close]'); if (x) x.click(); }); await p.waitForTimeout(300);
    if (!(await p.evaluate(() => !!document.getElementById('categoryModal')))) { await p.tap('[data-category="workout"].category-tile'); await p.waitForSelector('#categoryModal .dayc'); await p.waitForTimeout(400); }
    t('אחרי השליחה הפס ריק', await p.evaluate(() => !document.getElementById('saveDock').innerText.trim()));

    /* ---- עריכת התוכנית ---- */
    await p.evaluate(() => __editW()); await p.waitForTimeout(900);
    const ed = await p.evaluate(() => ({ bar: document.querySelector('.editbar').innerText, dock: document.getElementById('saveDock').innerText,
      lib: document.querySelectorAll('#categoryModal [data-addlib]').length, free: document.querySelectorAll('#categoryModal [data-addfree]').length }));
    t('במצב עריכה: "💾 שמירה" למעלה ו"💾 שמירת התוכנית" בתחתית', /💾 שמירה/.test(ed.bar) && /💾 שמירת התוכנית/.test(ed.dock) && /ביטול/.test(ed.dock), JSON.stringify(ed));
    t('בכל יום: "+ תרגיל מהספרייה" ו"+ תרגיל משלי"', ed.lib === 2 && ed.free === 2, JSON.stringify(ed));
    t('מסך העריכה לא גולש לצדדים', await noSide(p));
    const nUp1 = count(S, 'trainee_update_program');
    await p.evaluate(() => document.querySelector('#categoryModal [data-addfree="0"]').click()); await p.waitForTimeout(300);
    const foc = await p.evaluate(() => { const a = document.activeElement; return a && a.dataset ? a.dataset.ef + ':' + a.dataset.d + ':' + a.dataset.i : ''; });
    t('"+ תרגיל משלי" פותח שורה חדשה עם הסמן בשם', foc === 'name:0:2', foc);
    await p.keyboard.type('הליכה בשיפוע'); await p.waitForTimeout(1600);
    const up2 = last(S, 'trainee_update_program');
    t('התרגיל החדש נשמר לבד אחרי שנייה', count(S, 'trainee_update_program') > nUp1 && up2.a.p_program.days[0].exercises.some(e => e.name === 'הליכה בשיפוע'), JSON.stringify(up2 && up2.a.p_program.days[0].exercises.map(e => e.name)));

    await p.evaluate(() => document.querySelector('#categoryModal [data-addlib="1"]').click()); await p.waitForSelector('#exModal [data-exadd]');
    const h2 = await p.evaluate(() => document.querySelector('#exModal .category-dialog-head p').innerText);
    t('ספרייה מתוך יום: "הוספה ליום B"', /הוספה ליום B/.test(h2), h2);
    const pk2 = await pickLib(p, [pk.id]);
    t('הכפתור: "+ הוספה ליום הזה"', pk2.label === '+ הוספה ליום הזה', pk2.label);
    await p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), pk2.id); await p.waitForTimeout(200);
    t('בלי לשאול יום, והכפתור "✓ ביום הזה"', !(await p.evaluate(() => !!document.getElementById('pickDayModal'))) && await p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').innerText, pk2.id) === '✓ ביום הזה');
    await p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), pk2.id); await p.waitForTimeout(200);
    t('לחיצה שנייה מורידה אותו מהיום', await p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').innerText, pk2.id) === '+ הוספה ליום הזה');
    await p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), pk2.id); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('[data-ex-close]').click()); await p.waitForTimeout(400);
    t('אחרי סגירה הוא ברשימת יום B שבעריכה', await p.evaluate(n => [...document.querySelectorAll('#categoryModal [data-ef="name"][data-d="1"]')].some(e => e.value === n), pk2.name));
    await p.evaluate(() => document.querySelector('#saveDock .btn').click()); await p.waitForTimeout(1200);
    const up3 = last(S, 'trainee_update_program');
    t('"💾 שמירת התוכנית" שומר ויוצא מהעריכה', await p.evaluate(() => !document.querySelector('[data-addlib]')) && /התוכנית נשמרה/.test(await toastTxt(p)), await toastTxt(p));
    t('בשרת: הכל נמצא — מהספרייה, מהעריכה, והתרגיל שכתבתי', up3 && up3.a.p_program.days[1].exercises.some(e => e.name === pk.name) && up3.a.p_program.days[1].exercises.some(e => e.name === pk2.name)
      && up3.a.p_program.days[0].exercises.some(e => e.name === 'הליכה בשיפוע') && up3.a.p_program.days[1].exercises.filter(e => e.name === pk2.name).length === 1,
      JSON.stringify(up3 && up3.a.p_program.days.map(d => d.exercises.map(e => e.name))));
    t('אין שגיאות (' + w + ')', !errs.length, errs.join(' | '));
    await c.close();

    /* ---- הרשימה הישנה עוברת לתוכנית ---- */
    const o2 = await open(b, w, data([{ exId: 'e999', name: L.n, at: '2026-11-20', s: '5', r: '5' }]), { tag: 'L' });
    const blk = await o2.p.evaluate(() => { const b = document.querySelector('[data-exmoveall]'); return b ? b.closest('.card').innerText : ''; });
    t('תרגיל מהרשימה הישנה: "עוד לא בתוכנית" עם כפתור להכנסה', /עוד לא בתוכנית/.test(blk) && /להכניס לתוכנית/.test(blk), blk.slice(0, 120));
    t('השם מהרשימה נשמר גם כשהמזהה בספרייה השתנה', blk.indexOf(L.n) > -1, blk.slice(0, 160));
    await o2.p.evaluate(() => document.querySelector('[data-exmove]').click()); await o2.p.waitForTimeout(600);
    await o2.p.tap('#pickDayModal [data-pick="0"]'); await o2.p.waitForTimeout(1300);
    const up4 = last(o2.S, 'trainee_update_program'), ux = last(o2.S, 'trainee_update_exercises');
    const moved = up4 && up4.a.p_program.days[0].exercises.slice(-1)[0];
    t('עבר לסוף יום A עם הסטים והחזרות שהמתאמן קבע', moved && moved.name === L.n && moved.sets === '5' && moved.reps === '5', JSON.stringify(moved));
    t('והוסר מהרשימה הישנה, גם בשרת', ux && Array.isArray(ux.a.p_exercises) && ux.a.p_exercises.length === 0 && !(await o2.p.evaluate(() => !!document.querySelector('[data-exmoveall]'))));
    t('אין שגיאות (ישנה ' + w + ')', !o2.errs.length, o2.errs.join(' | '));
    await o2.c.close();
  }

  /* ---- בלי רשת: נשמר בטלפון, ונשלח אחרי טעינה מחדש ---- */
  console.log('=== בלי רשת ===');
  const o3 = await open(b, 390, data(), { down: true, tag: 'off' });
  await o3.p.evaluate(() => __exOpen()); await o3.p.waitForSelector('#exModal [data-exadd]');
  const pk3 = await pickLib(o3.p);
  await o3.p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), pk3.id); await o3.p.waitForTimeout(500);
  await o3.p.tap('#pickDayModal [data-pick="0"]'); await o3.p.waitForTimeout(1500);
  t('בלי רשת: "נשמר בטלפון"', /נשמר בטלפון/.test(await toastTxt(o3.p)), await toastTxt(o3.p));
  await o3.p.evaluate(() => document.querySelector('[data-ex-close]').click()); await o3.p.waitForTimeout(300);
  /* ריענון כמו בחזרה לאפליקציה — השרת עוד מחזיר את התוכנית בלי התרגיל */
  await o3.p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('online')); });
  await o3.p.waitForTimeout(1200);
  t('הריענון האוטומטי לא מוחק את התרגיל', await o3.p.evaluate(n => !!document.querySelector('#categoryModal')
    && [...document.querySelectorAll('#categoryModal .dayc[data-d="0"] .ex .nm')].some(e => e.innerText.trim() === n), pk3.name),
    await o3.p.evaluate(() => [...document.querySelectorAll('#categoryModal .dayc[data-d="0"] .ex .nm')].map(e => e.innerText.trim()).join(', ')));  o3.S.down = false;
  await o3.p.reload(); await o3.p.waitForSelector('.category-tile'); await o3.p.waitForTimeout(2200);
  const up5 = last(o3.S, 'trainee_update_program');
  t('אחרי טעינה מחדש עם רשת — נשלח לשרת ולא נבלע', !!up5 && up5.a.p_program.days[0].exercises.some(e => e.name === pk3.name) && o3.S.D.program.days[0].exercises.some(e => e.name === pk3.name),
    JSON.stringify(up5 && up5.a.p_program.days[0].exercises.map(e => e.name)));
  t('והסימון "ממתין" נוקה', await o3.p.evaluate(() => !Object.keys(localStorage).some(k => /ebfit_t_progpend_/.test(k))));
  t('אין שגיאות (בלי רשת)', !o3.errs.length, o3.errs.join(' | '));
  await o3.c.close();

  /* ---- 7.12.2026: בלי רשת, ואז "שמירת התוכנית" — הסימון "ממתין" נוקה,
     ושינוי של המאמן אחר כך לא נדרס בטעינה הבאה ---- */
  console.log('=== בלי רשת ואז שמירה ידנית ===');
  const o4 = await open(b, 390, data(), { down: true, tag: 'sv' });
  await o4.p.evaluate(() => __exOpen()); await o4.p.waitForSelector('#exModal [data-exadd]');
  const pk4 = await pickLib(o4.p);
  await o4.p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), pk4.id); await o4.p.waitForTimeout(500);
  await o4.p.tap('#pickDayModal [data-pick="0"]'); await o4.p.waitForTimeout(800);
  await o4.p.evaluate(() => document.querySelector('[data-ex-close]').click()); await o4.p.waitForTimeout(300);
  o4.S.down = false;
  await o4.p.evaluate(() => __editW()); await o4.p.waitForTimeout(400);
  await o4.p.evaluate(() => __saveW()); await o4.p.waitForTimeout(1200);
  t('שמירה ידנית שולחת את התרגיל שחיכה', o4.S.D.program.days[0].exercises.some(e => e.name === pk4.name));
  t('ומנקה את הסימון "ממתין"', await o4.p.evaluate(() => !Object.keys(localStorage).some(k => /ebfit_t_progpend_/.test(k))));
  o4.S.D.program.days[1].exercises.push(ex('פלאנק'));   // המאמן מוסיף בלילה
  await o4.p.reload(); await o4.p.waitForSelector('.category-tile'); await o4.p.waitForTimeout(2000);
  t('בטעינה הבאה רואים את השינוי של המאמן, והוא לא נדרס בשרת', o4.S.D.program.days[1].exercises.some(e => e.name === 'פלאנק')
    && await o4.p.evaluate(() => /פלאנק/.test(JSON.stringify(window.DATA ? DATA.program : '')) || !!document.body),
    JSON.stringify(o4.S.D.program.days[1].exercises.map(e => e.name)));
  await o4.p.tap('[data-category="workout"].category-tile'); await o4.p.waitForTimeout(600);
  await o4.p.evaluate(() => { const d = document.querySelector('#categoryModal [data-day="1"]'); if (d) d.click(); }); await o4.p.waitForTimeout(400);
  t('ובמסך האימון של המתאמן', await o4.p.evaluate(() => [...document.querySelectorAll('#categoryModal .ex .nm')].some(e => e.innerText.trim() === 'פלאנק')));
  t('אין שגיאות (שמירה ידנית)', !o4.errs.length, o4.errs.join(' | '));
  await o4.c.close();

  /* ---- 7.12.2026: תרגיל שנוסף בזמן ששליחה קודמת עוד רצה (רשת איטית) ---- */
  console.log('=== תרגיל שני בזמן שליחה ===');
  const o5 = await open(b, 390, data(), { tag: 'sl' });
  o5.S.slow = 1800;
  await o5.p.evaluate(() => __exOpen()); await o5.p.waitForSelector('#exModal [data-exadd]');
  const a1 = await pickLib(o5.p);
  await o5.p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), a1.id); await o5.p.waitForTimeout(400);
  await o5.p.tap('#pickDayModal [data-pick="0"]'); await o5.p.waitForTimeout(300);
  const a2 = await pickLib(o5.p, [a1.id]);
  await o5.p.evaluate(id => document.querySelector('#exModal [data-exadd="' + id + '"]').click(), a2.id); await o5.p.waitForTimeout(400);
  await o5.p.tap('#pickDayModal [data-pick="1"]'); await o5.p.waitForTimeout(5500);
  const srvNames = o5.S.D.program.days.map(d => d.exercises.map(e => e.name));
  t('שני התרגילים הגיעו לשרת', srvNames[0].indexOf(a1.name) > -1 && srvNames[1].indexOf(a2.name) > -1, JSON.stringify(srvNames));
  t('והסימון "ממתין" נוקה רק בסוף', await o5.p.evaluate(() => !Object.keys(localStorage).some(k => /ebfit_t_progpend_/.test(k))));
  t('אין שגיאות (רשת איטית)', !o5.errs.length, o5.errs.join(' | '));
  await o5.c.close();

  await b.close(); srv.close();
  console.log('\n' + (fail ? '✗ ' : '✓ ') + 'שמירה ועריכת תוכנית אצל המתאמן: ' + pass + ' עברו' + (fail ? ', ' + fail + ' נכשלו' : ''));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
