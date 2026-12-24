/* שתי הספריות בדפדפן, ברוחב טלפון: אצל המאמן ואצל המתאמן.
   נבדק מה שנשבר בעבר: שדה החיפוש נבנה מחדש בכל אות (המקלדת נסגרה),
   כל הספרייה צוירה בבת אחת, ומסך שרחב מהטלפון. */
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

const D = { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} },
  program: { days: [{ name: 'יום 1 · חזה', exercises: [{ name: 'לחיצת חזה במוט', sets: '4', reps: '8' }] }] },
  meals: [], meals_self: [], exercises_self: [], files: [] };

(async () => {
  await new Promise(r => srv.listen(0, r));
  const BASE = 'http://localhost:' + srv.address().port;
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }

  /* ================= המאמן ================= */
  {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, serviceWorkers: 'block' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase\.co/, rt => rt.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
    await p.goto(BASE + '/index.html');
    await p.waitForFunction(() => typeof vDash === 'function' && window.EBExUI && window.EBLibUI && window.EBFind, null, { timeout: 30000 });
    await p.evaluate(() => {
      if (window.EBSync) { EBSync.enabled = () => false; EBSync.schedule = () => {}; } window.save = () => {};
      const day = n => ({ name: 'יום', exercises: n.map(x => ({ name: x, sets: '3', reps: '10' })) });
      S.trainees = [
        { id: 'a1', name: 'דנה בדיקה', status: 'active', meals: [],
          program: { days: [day(['לחיצת חזה במוט', 'סקוואט גבי במוט']), day(['סקוואט גבי במוט', 'מתח אחיזה רחבה'])] } },
        { id: 'b1', name: 'יוסי בדיקה', status: 'active', meals: [], program: { days: [day(['סקוואט גבי במוט'])] } }];
      VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'program'; document.getElementById('view').innerHTML = vTrainee('a1');
    });

    console.log('=== המאמן · ספריית התרגילים ===');
    await p.evaluate(() => EBExUI.open('a1', 0));
    await p.waitForSelector('#ex_q');
    const type = async (sel, v) => { await p.fill(sel, v); await p.waitForTimeout(300); };
    await p.evaluate(() => { window.__q = document.getElementById('ex_q'); });
    await type('#ex_q', 'ביספס');
    const r1 = await p.evaluate(() => ({ same: window.__q === document.getElementById('ex_q'),
      n: document.querySelectorAll('#ex_list [data-exid]').length, txt: document.getElementById('ex_list').innerText.slice(0, 400) }));
    t('"ביספס" מחזיר תרגילים', r1.n > 10, r1.n);
    t('שדה החיפוש לא נבנה מחדש', r1.same);
    await type('#ex_q', 'סקווט');
    const first = await p.$eval('#ex_list [data-exid]', x => x.innerText.split('\n')[0]);
    t('"סקווט" פותח בסקוואט', /^סקוואט/.test(first), first);
    await type('#ex_q', '');
    const mine = await p.evaluate(() => {
      const chip = document.querySelector('[data-exm="mine"]'); if (!chip) return null;
      const label = chip.textContent; chip.click();
      return { label, names: [...document.querySelectorAll('#ex_list [data-exid]')].map(x => x.innerText.split('\n')[0]) };
    });
    t('"⭐ שלי" מציג רק מה שבתוכניות', mine && mine.names.length === 3 && /3/.test(mine.label), JSON.stringify(mine));
    t('הנפוץ ביותר ראשון', mine && mine.names[0] === 'סקוואט גבי במוט', mine && mine.names[0]);
    await shot(p, 'coach-ex');
    const anim = await p.evaluate(() => { const a = document.querySelector('#ex_list [data-exanim]'); if (!a) return 'אין כפתור'; a.click();
      const ok = !!document.getElementById('ebAnimModal'); EBAnim.close(); return ok; });
    t('🎬 פותח הדמיה מתוך הספרייה', anim === true, anim);

    console.log('=== חלון ההדמיה · שליטה והסברים ===');
    /* מכשיר שבו נשמרה פעם הבחירה "ניתוח אנטומי" — המצב ירד (24.12.2026) ולא חוזר */
    await p.evaluate(() => { try { localStorage.setItem('ebAnimXray', '1'); } catch (e) {} EBAnim.open('כפיפת מרפקים במשקולות'); });
    await p.waitForSelector('#ebAnimModal [data-ctl]'); await p.waitForTimeout(400);
    const an = await p.evaluate(() => { const m = document.getElementById('ebAnimModal');
      return { tabs: m.querySelectorAll('[role="tab"], [data-xr], [data-antoggle], [data-anpanel]').length, txt: /ניתוח אנטומי|מישור |קונצנטרית|אקסצנטרית/.test(m.textContent),
        tips: /טעויות נפוצות/.test(m.textContent), cam: m.querySelectorAll('[data-cam] button').length }; });
    t('אין לשונית ניתוח אנטומי ואין טבלת מפרקים', an.tabs === 0 && !an.txt, JSON.stringify(an));
    t('ההסבר וזוויות המצלמה נשארו', an.tips && an.cam >= 2, JSON.stringify(an));
    const rd = () => p.evaluate(() => ({ rep: document.querySelector('[data-rep]').textContent, ph: document.querySelector('[data-phase]').textContent,
      play: document.querySelector('[data-act="play"]').getAttribute('aria-label'), knob: document.querySelector('[data-knob]').style.left }));
    const q0 = await rd();
    t('מונה חזרות ושלב התנועה מוצגים', /^חזרה \d+$/.test(q0.rep) && q0.ph.length > 1, JSON.stringify(q0));
    await p.click('[data-act="play"]'); const q1 = await rd(); await p.waitForTimeout(400); const q1b = await rd();
    t('עצירה עוצרת את הדמות', q1.play === 'המשך' && q1.knob === q1b.knob, JSON.stringify([q1, q1b]));
    await p.click('[data-act="next"]'); await p.waitForTimeout(80); const q2 = await rd();
    await p.click('[data-act="next"]'); await p.waitForTimeout(80); const q3 = await rd();
    t('צעד בין תנוחות מזיז את הדמות', q2.knob !== q1b.knob && q3.knob !== q2.knob, JSON.stringify([q2.knob, q3.knob]));
    t('אחרי שתי תנוחות — החזרה הבאה', /חזרה 2/.test(q3.rep) || /חזרה 1/.test(q2.rep), q2.rep + ' → ' + q3.rep);
    await p.click('[data-speed="0.25"]');
    t('הילוך איטי נבחר', await p.$eval('[data-speed="0.25"]', x => x.getAttribute('aria-pressed')) === 'true');
    const sb = await p.$eval('[data-scrub]', x => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    await p.mouse.click(sb[0] + sb[2] * 0.75, sb[1] + sb[3] / 2); await p.waitForTimeout(80);
    const q4 = await rd();
    t('גרירה על הפס קופצת לרגע הזה בחזרה', Math.abs(parseFloat(q4.knob.replace('calc(', '')) - 75) < 3, q4.knob);
    const tips = await p.evaluate(() => document.getElementById('ebAnimModal').innerText);
    t('הסברים: טעויות, נשימה, להקל ולהקשות', ['איך מבצעים', 'טעויות נפוצות', 'נשימה וקצב', 'להקל', 'להקשות'].every(w => tips.indexOf(w) > -1), tips.slice(0, 200));
    const mw = await p.evaluate(() => { const d = document.querySelector('#ebAnimModal [role=dialog]'); return d.scrollWidth - d.clientWidth; });
    t('חלון ההדמיה לא רחב מהטלפון', mw <= 1, mw);
    await p.keyboard.press('Escape');
    t('Escape סוגר', !(await p.$('#ebAnimModal')));
    await p.evaluate(() => EBAnim.open('פלאנק')); await p.waitForSelector('#ebAnimModal [data-ctl]');
    const pl = await p.evaluate(() => ({ prev: !!document.querySelector('[data-act="prev"]'), rep: document.querySelector('[data-rep]').textContent }));
    t('החזקה: שעון במקום חזרות, בלי צעדים', !pl.prev && /^החזקה \d+:\d\d$/.test(pl.rep), JSON.stringify(pl));
    await p.evaluate(() => EBAnim.close());
    const wide1 = await p.evaluate(() => { const m = document.querySelector('#ex_list'); return m.scrollWidth - m.clientWidth; });
    t('הספרייה לא רחבה מהטלפון', wide1 <= 1, wide1);
    await p.evaluate(() => closeModal());

    console.log('=== המאמן · ספריית הארוחות ===');
    await p.evaluate(() => EBLibUI.browse('a1'));
    await p.waitForSelector('#lib_q');
    const cards = () => p.$$eval('#lib_list [data-mid]', x => x.length);
    t('40 כרטיסים בפתיחה, לא כל הספרייה', await cards() === 40, await cards());
    t('כפתור "הצג עוד"', !!(await p.$('[data-libmore]')));
    await p.click('[data-libmore]'); await p.waitForTimeout(100);
    t('"הצג עוד" מוסיף 40', await cards() === 80, await cards());
    await p.evaluate(() => { window.__q = document.getElementById('lib_q'); });
    await type('#lib_q', 'עוף אורז');
    const m1 = await p.evaluate(() => ({ same: window.__q === document.getElementById('lib_q'),
      focus: document.activeElement === document.getElementById('lib_q'),
      n: document.querySelectorAll('#lib_list [data-mid]').length }));
    t('"עוף אורז" מחזיר ארוחות', m1.n >= 10, m1.n);
    t('שדה החיפוש לא נבנה מחדש והפוקוס נשאר', m1.same && m1.focus, JSON.stringify(m1));
    await type('#lib_q', '');
    await p.click('[data-libhp]'); await p.waitForTimeout(100);
    await p.selectOption('[data-libkc]', 'b'); await p.waitForTimeout(100);
    await p.selectOption('[data-libsort]', 'p'); await p.waitForTimeout(100);
    const f1 = await p.evaluate(() => [...document.querySelectorAll('#lib_list [data-mid]')].slice(0, 12).map(x => {
      const m = EBLib.byId(x.dataset.mid), tt = EBLib.totals(m); return { k: tt.k, p: tt.p, hp: EBLib.isHiProtein(m) }; }));
    t('סינון: 300–500 קק״ל ועתיר חלבון', f1.length > 0 && f1.every(x => x.k >= 300 && x.k < 500 && x.hp), JSON.stringify(f1.slice(0, 3)));
    t('מיון: הכי הרבה חלבון למעלה', f1.every((x, i) => !i || f1[i - 1].p >= x.p));
    await shot(p, 'coach-meals');
    const add = await p.evaluate(() => { const y0 = document.querySelector('.mb').scrollTop;
      const btn = document.querySelector('#lib_list [data-mid] button[onclick*="EBLibUI.add"]'); btn.click();
      return { n: tById('a1').meals.length, dis: btn.isConnected && btn.disabled, txt: btn.textContent }; });
    t('הוספה לתפריט מעדכנת את הכפתור במקום', add.n === 1 && add.dis && /כבר/.test(add.txt), JSON.stringify(add));
    await p.click('[data-libclear]'); await p.waitForTimeout(100);
    t('"ניקוי הסינון" מחזיר הכול', await cards() === 40 && !(await p.$('[data-libclear]')));
    await p.evaluate(() => EBLibUI.setType('sec:keto')); await p.waitForTimeout(100);
    t('דיאטה (קיטו) נפתחת', (await cards()) > 0);
    await p.click('[data-libtab="prod"]'); await p.waitForTimeout(150);
    await type('#lib_q', 'עוף חזה');
    const pr = await p.$$eval('#lib_list tbody tr', x => x.length);
    t('מוצרים: "עוף חזה" מוצא חזה עוף', pr > 0, pr);
    const wide2 = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    t('המסך לא רחב מהטלפון', wide2 <= 1, wide2);
    t('אין שגיאות אצל המאמן', !errs.length, errs.join(' | '));
    await c.close();
  }

  /* ================= המתאמן ================= */
  for (const W of [390, 320]) {
    const c = await b.newContext({ viewport: { width: W, height: 740 }, isMobile: true, serviceWorkers: 'block' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase\.co/, rt => {
      const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null';
      if (fn === 'trainee_program') body = JSON.stringify([D]);
      if (fn === 'trainee_extras') body = JSON.stringify([{ logs: [], weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } } }]);
      if (fn === 'trainee_save_state') body = 'true';
      rt.fulfill({ status: 200, contentType: 'application/json', body });
    });
    await p.goto(BASE + '/t.html#tok-lib');
    await p.waitForSelector('.category-tile'); await p.waitForTimeout(1200);
    const type = async (sel, v) => { await p.fill(sel, v); await p.waitForTimeout(250); };
    const over = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

    console.log('=== המתאמן · ' + W + ' · ספריית הארוחות ===');
    await p.evaluate(() => __libOpen()); await p.waitForSelector('#lq');
    const cards = () => p.$$eval('[data-mid]', x => x.length);
    t('40 כרטיסים בפתיחה', await cards() === 40, await cards());
    await type('#lq', 'עוף אורז');
    t('"עוף אורז" מחזיר ארוחות', await cards() >= 10, await cards());
    t('הפוקוס נשאר בשדה החיפוש', await p.evaluate(() => document.activeElement && document.activeElement.id === 'lq'));
    await type('#lq', '');
    await p.click('[data-libhp]'); await p.waitForTimeout(100);
    await p.selectOption('[data-libkc]', 'b'); await p.waitForTimeout(100);
    const f = await p.evaluate(() => [...document.querySelectorAll('[data-mid]')].map(x => { const m = EBLib.byId(x.dataset.mid), k = EBLib.totals(m).k; return k >= 300 && k < 500 && EBLib.isHiProtein(m); }));
    t('סינון: 300–500 קק״ל ועתיר חלבון', f.length > 0 && f.every(Boolean), f.length);
    t('לא רחב מהטלפון', await over() <= 1, await over());
    if (W === 390) await shot(p, 'trainee-meals');
    await p.click('[data-libclear]'); await p.waitForTimeout(100);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(100);
    const y0 = await p.evaluate(() => window.scrollY);
    await p.click('[data-libmore]'); await p.waitForTimeout(150);
    const y1 = await p.evaluate(() => window.scrollY);
    t('"הצג עוד" מוסיף ולא קופץ לראש', await cards() === 80 && Math.abs(y1 - y0) < 80, (await cards()) + ' y ' + y0 + '→' + y1);
    await p.evaluate(() => __libClose()); await p.waitForTimeout(300);

    console.log('=== המתאמן · ' + W + ' · ספריית התרגילים ===');
    await p.evaluate(() => __exOpen()); await p.waitForSelector('#exq');
    await type('#exq', 'ישבן');
    const n1 = await p.$$eval('#exModal [data-exadd]', x => x.length);
    t('"ישבן" מחזיר תרגילים', n1 > 10, n1);
    await type('#exq', 'מתח רחב');
    const fx = await p.$eval('#exModal .card', x => x.innerText.split('\n')[0]);
    t('"מתח רחב" → מתח אחיזה רחבה', fx === 'מתח אחיזה רחבה', fx);
    await type('#exq', '');
    await p.selectOption('[data-exeq]', 'band'); await p.waitForTimeout(150);
    const eq = await p.evaluate(() => ({ n: document.querySelectorAll('#exModal [data-exadd]').length,
      all: [...document.querySelectorAll('#exModal [data-exadd]')].every(x => EBEx.byId(x.dataset.exadd).e === 'band') }));
    t('סינון לפי ציוד: גומייה', eq.n > 10 && eq.all, JSON.stringify(eq));
    const wide = await p.evaluate(() => { const m = document.querySelector('#exModal .category-dialog-body'); return m.scrollWidth - m.clientWidth; });
    t('לא רחב מהטלפון', wide <= 1 && await over() <= 1, wide);
    if (W === 390) await shot(p, 'trainee-ex');
    t('אין שגיאות אצל המתאמן', !errs.length, errs.join(' | '));
    await c.close();
  }

  await b.close(); srv.close();
  console.log('\n' + (fail ? 'נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})();
