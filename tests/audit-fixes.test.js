/* תיקוני הביקורת של דצמבר 2026 ("תשפר הכל") — מה שנשבר בשקט ולא נבדק עד אז.
   אצל המאמן: הערות בריאות מול ההצהרה החתומה, סימון אישור רופא, חיפוש מתאמנים,
   שמות ימים, שמירת אימון חדש, תאריך סיום תוכנית, מספרי הלוח, ההודעה מעל הסרגל,
   כפתור "שחזור", והמטרה הכתובה עם שלילה.
   אצל המתאמן: אימון שנשלח לא חוזר מהשרת, ארוחות נפתחות במסך התזונה, ההודעות
   נראות מעל חלון פתוח, ויעד קלורי שהוא טווח. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + i)); };

console.log('=== המטרה הכתובה: שלילות ומילים שלא זוהו ===');
const win = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'workout-log.js'), 'utf8'))(win);
const W = win.EBWLog;
[['ירידה במשקל בלי לאבד מסת שריר', 'cut'], ['לא לרדת במשקל, רק להתחזק', 'keep'], ['הכנה ללידה, לא לעלות יותר מדי', 'keep'],
 ['כושר כללי וירידה בלחץ הדם', 'keep'], ['להוריד 8 קילו', 'cut'], ['הורדת משקל', 'cut'], ['להתחטב', 'cut'], ['להיות חטובה', 'cut'],
 ['לבנות שריר', 'mass'], ['להרזות', 'cut'], ['לצמצם היקפים', 'cut'], ['להוריד את הלחץ', 'keep'], ['חיטוב ועלייה במסה', 'keep']]
  .forEach(([g, e]) => t('"' + g + '" → ' + e, W.goalKind(g).kind === e, JSON.stringify(W.goalKind(g))));
t('אותה שאלה פעמיים נותנת אותה תשובה (ביטוי עם g)', W.goalKind('חיטוב').kind === 'cut' && W.goalKind('חיטוב').kind === 'cut');

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const base = 'http://localhost:' + srv.address().port;

  console.log('=== אצל המאמן ===');
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => d.accept().catch(() => {}));
    await p.route(/supabase\.co/, rt => rt.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await p.goto(base + '/index.html'); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => {
      if (window.EBSync) { EBSync.enabled = () => false; EBSync.schedule = () => {}; }
      const today = todayISO(), mon = today.slice(0, 7);
      const day = n => ({ name: n, exercises: [{ name: 'סקוואט גבי במוט', sets: '3', reps: '10' }] });
      S.features.health = true;
      S.trainees = [
        { id: 'h1', name: 'נועה בדיקה', gender: 'נקבה', status: 'active', joined: addDays(today, -40), goal: 'חיטוב', health: { signedAt: '2026-08-01', answers: {} }, healthNote: 'רגישות בברך', program: { days: [day('יום A'), day('יום C — גב')], planStart: '2026-08-25', planMonths: 3 } },
        { id: 'h2', name: 'דן בדיקה', status: 'active', joined: addDays(today, -40), health: 'פריצת דיסק', program: { days: [] }, weighins: [{ date: today, weight: 80 }] },
        { id: 'h3', name: 'גיל מוקפא', status: 'paused', joined: addDays(today, -40), program: { days: [day('יום A')] } },
        { id: 'h4', name: 'רון חדפעמי', status: 'active', joined: addDays(today, -40), program: { days: [day('יום A')] } }
      ];
      S.sessions = [{ id: 's1', traineeId: 'h1', date: today, time: '10:00', status: 'done', type: 'אימון אישי' }];
      S.payments = []; S.measures = [];
      const out = {};
      VIEW = 'trainee'; ARG = 'h1'; SUBTAB = 'details'; render();
      const det = document.getElementById('view').innerText;
      out.details = [/\[object Object\]/.test(det), /נחתמה/.test(det), /רגישות בברך/.test(det)];
      editTrainee('h1'); out.formVal = (document.getElementById('tf_health') || {}).value; closeModal();
      out.note2 = healthNoteOf(tById('h2'));
      EBHealth.toggleCert('h1'); const a = tById('h1');
      out.cert = [!!(a.healthCert && a.healthCert.at), a.health.certFile, a.health.signedAt];
      EBHealth.toggleCert('h1'); out.certOff = [!!tById('h1').healthCert, !!tById('h1').health.certFile, tById('h1').health.signedAt];
      let threw = false; try { EBHealth.toggleCert('h2'); } catch (e) { threw = true; }
      out.certStr = [threw, !!(tById('h2').healthCert)];
      out.dayName = [nextDayName(tById('h1').program.days), nextDayName([]), nextDayName([{ name: 'יום A' }, { name: 'יום B' }])];
      const pl = planOf(tById('h1')); out.plan = [pl.endISO, addDays('2026-08-25', pl.total * 7 - 1)];
      const se = dashSeries(), wk = dashWeek(), m = wk.match(/(\d+) מתוך (\d+)<\/span>/);
      out.dash = { tr: se.tr[0], n: se.n, week: m ? [+m[1], +m[2]] : null, act: se.act[0] };
      const me = monthExpect(mon), up = dashUnpaid(), um = up.match(/(\d+) מתוך (\d+) שילמו/);
      out.pay = { me: [me.paid, me.due], pill: um ? [+um[1], +um[2]] : null };
      openModal('<div class="mh"><h3>טקסט</h3></div><div class="mb">רק לקריאה</div><div class="mf"><button class="btn">העתקה</button></div>');
      out.revertRO = !!document.querySelector('#modal .revert-btn'); closeModal();
      openModal('<div class="mh"><h3>טופס</h3></div><div class="mb"><input class="f" id="zz"></div><div class="mf"><button class="btn">סגירה</button></div>');
      out.revertForm = !!document.querySelector('#modal .revert-btn'); closeModal();
      const n0 = S.sessions.length; editSession(null, 'h1');
      const sb = [...document.querySelectorAll('#modal .mf .btn')].find(x => /שמירת האימון/.test(x.textContent));
      out.sessBtn = !!sb; if (sb) sb.click(); out.sessSaved = S.sessions.length - n0;
      toast('בדיקה'); const ts = getComputedStyle(document.getElementById('toast'));
      const nav = document.getElementById('mobnav').getBoundingClientRect(), tr = document.getElementById('toast').getBoundingClientRect();
      out.toast = [ts.pointerEvents, Math.round(innerHeight - parseFloat(ts.bottom) - 0), Math.round(nav.top)];
      VIEW = 'trainees'; ARG = null; Q = ''; render();
      return out;
    });
    t('פרטי מתאמן: בלי "[object Object]", עם "נחתמה" ועם ההערה של המאמן', !r.details[0] && r.details[1] && r.details[2], JSON.stringify(r.details));
    t('טופס העריכה מציג את ההערה ולא את ההצהרה', r.formVal === 'רגישות בברך', r.formVal);
    t('הערה ישנה שנשמרה כטקסט ב-health עדיין נקראת', r.note2 === 'פריצת דיסק', r.note2);
    t('אישור רופא נשמר בשדה של המאמן, וההצהרה החתומה נשארת', r.cert[0] && r.cert[1] === 'confirmed' && r.cert[2] === '2026-08-01', JSON.stringify(r.cert));
    t('ביטול הסימון מוחק רק אותו', !r.certOff[0] && !r.certOff[1] && r.certOff[2] === '2026-08-01', JSON.stringify(r.certOff));
    t('סימון אצל מתאמן עם הערה ישנה (טקסט) לא קורס', !r.certStr[0] && r.certStr[1], JSON.stringify(r.certStr));
    t('יום חדש מקבל את האות הפנויה (A, C → B)', r.dayName[0] === 'יום B' && r.dayName[1] === 'יום A' && r.dayName[2] === 'יום C', JSON.stringify(r.dayName));
    t('תאריך סיום התוכנית לפי השעון המקומי', r.plan[0] === r.plan[1], JSON.stringify(r.plan));
    t('"פעילים השבוע" למעלה ובכרטיס: אותו מספר, בלי מוקפאים', r.dash.week && r.dash.tr === r.dash.week[0] && r.dash.n === r.dash.week[1] && r.dash.n === 3, JSON.stringify(r.dash));
    t('שקילה בלי אימון נספרת במעורבות ולא ב"פעילים"', r.dash.act === 2 && r.dash.tr === 1, JSON.stringify(r.dash));
    t('"שילמו" בלוח כמו במסך התשלומים', r.pay.pill && r.pay.pill[0] === r.pay.me[0] && r.pay.pill[1] === r.pay.me[1], JSON.stringify(r.pay));
    t('"שחזור" רק בחלון שיש בו שדות', !r.revertRO && r.revertForm, JSON.stringify([r.revertRO, r.revertForm]));
    t('אימון חדש: כפתור שמירה, והאימון נשמר גם בלי לגעת בשדות', r.sessBtn && r.sessSaved === 1, JSON.stringify([r.sessBtn, r.sessSaved]));
    t('ההודעה לא בולעת לחיצות', r.toast[0] === 'none', JSON.stringify(r.toast));
    /* חיפוש: מקלידים אות אחרי אות במקלדת אמיתית */
    await p.click('.search input'); await p.keyboard.type('נועה', { delay: 60 }); await p.waitForTimeout(300);
    const s = await p.evaluate(() => ({ v: (document.querySelector('.search input') || {}).value, focus: document.activeElement === document.querySelector('.search input'), cards: document.querySelectorAll('#trList .tcard').length, q: Q }));
    t('חיפוש: כל האותיות נכנסות, הסמן נשאר בשדה, הרשימה מסוננת', s.v === 'נועה' && s.focus && s.cards === 1 && s.q === 'נועה', JSON.stringify(s));
    await p.fill('.search input', 'אין כזה'); await p.waitForTimeout(200);
    t('חיפוש בלי תוצאות אומר את זה', /אין מתאמן שמתאים/.test(await p.evaluate(() => document.getElementById('trList').innerText)));
    const srcS = fs.readFileSync(path.join(ROOT, 'sync.js'), 'utf8');
    t('אישור הרופא חוזר לתוך health בכל משיכה מהשרת', /health: healthWithCert\(r\)/.test(srcS) && /private \|\| \{\}\)\.healthCert/.test(srcS));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== אצל המתאמן ===');
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const ex = n => ({ name: n, sets: '3', reps: '10', rest: '60' });
    const meal = (type, name) => ({ type, name, kcal: 400, protein: 30, carbs: 40, fat: 12 });
    const D = { name: 'דני בדיקה', goal: 'חיטוב', health: { signedAt: '2026-08-01', answers: {} },
      program: { days: [{ name: 'יום A', exercises: [ex('סקוואט גבי במוט'), ex('לחיצת חזה'), ex('חתירה')] }, { name: 'יום B', exercises: [ex('דדליפט')] }], targets: { kcal: '2100-2300', protein: 160 } },
      meals: [meal('breakfast', 'חביתה'), meal('lunch', 'עוף ואורז'), meal('dinner', 'סלט טונה')], meals_self: [], exercises_self: [], files: [] };
    const SV = { state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } }, logs: [], saves: 0, logCalls: 0 };
    await p.route(/supabase\.co/, rt => { const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null', a = {}; try { a = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
      if (fn === 'trainee_program') body = JSON.stringify([D]);
      if (fn === 'trainee_extras') body = JSON.stringify([{ logs: SV.logs, weighins: [], session_state: SV.state }]);
      if (fn === 'trainee_save_state') { SV.state = a.p_state; SV.saves++; body = 'true'; }
      if (fn === 'trainee_log') { SV.logCalls++; SV.logs = SV.logs.concat([{ id: 'N' + SV.logs.length, date: a.p_date || new Date().toISOString().slice(0, 10), day_name: a.p_day_name, entries: a.p_entries }]); body = 'true'; }
      rt.fulfill({ status: 200, contentType: 'application/json', body }); });
    await p.goto(base + '/t.html#tok-audit-fix1'); await p.waitForSelector('.category-tile'); await p.waitForTimeout(1500);
    const draft = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ebfit_t_state_tok-audit-fix1') || '{}')).filter(k => /^\d+:\d+$/.test(k)));
    const z = await p.evaluate(() => { const m = document.createElement('div'); m.className = 'category-modal'; document.body.appendChild(m);
      const r = [+getComputedStyle(document.getElementById('toast')).zIndex, +getComputedStyle(m).zIndex]; m.remove(); return r; });
    t('ההודעות מעל חלון פתוח ומעל שערי התקנון וההצהרה', z[0] > z[1] && z[0] > 9999, JSON.stringify(z));

    /* תזונה: ארוחה נפתחת בלחיצה */
    await p.tap('.category-tile[data-category="food"]'); await p.waitForTimeout(600);
    const slotState = () => p.evaluate(() => [...document.querySelectorAll('#categoryModal [data-slot]')].map(x => { const c = x.closest('.dayc'); return x.querySelector('.dayn').innerText + ':' + (c.classList.contains('on') ? 1 : 0); }).join(' '));
    const before = await slotState();
    const lunchIdx = await p.evaluate(() => { const x = [...document.querySelectorAll('#categoryModal [data-slot]')].find(x => /צהריים/.test(x.innerText)); x.scrollIntoView({ block: 'center' }); return x.dataset.slot; });
    await p.tap('#categoryModal [data-slot="' + lunchIdx + '"]'); await p.waitForTimeout(500);
    const after = await slotState();
    t('מסך התזונה: לחיצה על "צהריים" פותחת את הארוחה', /צהריים:1/.test(after) && !/צהריים:1/.test(before), before + ' → ' + after);
    const foodTxt = await p.evaluate(() => document.querySelector('#categoryModal').innerText);
    t('תוויות הארוחה אינן מילים חתוכות', !/צהרי\n|ביני\n/.test(foodTxt));
    await p.evaluate(() => closeCategory && 0).catch(() => {});
    await p.tap('#categoryModal [data-close], #categoryModal .category-close').catch(() => {}); await p.waitForTimeout(300);
    await p.evaluate(() => { const m = document.getElementById('categoryModal'); if (m && !m.hidden) { const x = m.querySelector('button[aria-label="סגירה"]'); if (x) x.click(); } }); await p.waitForTimeout(300);

    /* אימון: מסמנים, מחכים שהטיוטה תגיע לשרת, מסיימים */
    await p.tap('.category-tile[data-category="workout"]'); await p.waitForTimeout(500);
    if (!(await p.$('#categoryModal .dayc.on[data-d="0"]'))) { await p.tap('#categoryModal .dayh[data-day="0"]'); await p.waitForTimeout(400); }
    await p.tap('#categoryModal [data-exd="0"][data-ex="1"] .chk'); await p.waitForTimeout(300);
    await p.tap('#restPill [data-rest="stop"]').catch(() => {});
    await p.waitForTimeout(2200);
    const srvBefore = Object.keys(SV.state).filter(k => /^\d+:\d+$/.test(k));
    t('הטיוטה הגיעה לשרת לפני "סיימתי" (תנאי הבדיקה)', srvBefore.length === 1, JSON.stringify(srvBefore));
    await p.tap('#categoryModal .dayc.on [data-fin]'); await p.waitForTimeout(3600);
    const loc = await draft(), srvAfter = Object.keys(SV.state).filter(k => /^\d+:\d+$/.test(k));
    t('אחרי "סיימתי" הסימונים לא חוזרים מהשרת', loc.length === 0, JSON.stringify(loc));
    t('וגם בשרת הטיוטה נוקתה', srvAfter.length === 0 && SV.logCalls === 1, JSON.stringify([srvAfter, SV.logCalls]));
    await p.reload(); await p.waitForSelector('.category-tile'); await p.waitForTimeout(1800);
    t('גם אחרי רענון האימון לא חוזר כחצי-גמור', (await draft()).length === 0);
    const rng = await p.evaluate(() => { try { return typeof tnum === 'function' ? tnum('2100-2300') : null; } catch (e) { return 'scope'; } });
    const srcT = fs.readFileSync(path.join(ROOT, 't.html'), 'utf8');
    t('יעד קלורי שהוא טווח נקרא כמספר (האמצע)', /goal = tnum\(tg\.kcal\)/.test(srcT) && /function tnum\(v\)/.test(srcT), String(rng));
    t('תאריך חתימת ההצהרה לפי השעון המקומי', /HEALTH\.signedAt = localDay\(\)/.test(srcT) && !/signedAt = new Date\(\)\.toISOString/.test(srcT));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})();
