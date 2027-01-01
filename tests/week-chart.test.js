/* "השבוע שלי" בדף המתאמן: כל יום נמדד מול היעד של אותו יום.

   עד גרסה 320 כל שבעת הימים נמדדו מול היעד של היום. מאמן שקבע 3,000 קק״ל ליום
   רגליים ו-2,100 לשאר השבוע: המתאמן אכל 2,900 ביום הרגליים וראה עמודה כתומה
   ("לא ביעד"), כי היום — יום רגיל — היעד 2,100. ולהפך: ביום רגליים, כל ימי
   השבוע הרגילים נמדדו מול 3,000.

   הדף נטען עם שעון קבוע, וכל בקשה ל-supabase.co נענית כאן. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + (typeof i === 'string' ? i : JSON.stringify(i)))); };

const iso = d => { const z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
const NOW = new Date('2026-12-06T20:30:00');   // יום ראשון בערב
const ago = n => iso(new Date(NOW.getTime() - n * 864e5));
/* השבוע שבגרף: שני 30.11 (6 ימים אחורה) … ראשון 6.12 (היום) */
const MON = ago(6), TUE = ago(5), WED = ago(4), THU = ago(3), FRI = ago(2), SAT = ago(1), SUN = ago(0);
const base = () => ({ name: 'מתאמן בדיקה', goal: 'חיטוב', health: { signedAt: '2026-08-01', answers: {} }, height: 178, weight: 84,
  program: { planStart: ago(36), planMonths: 3, weekPlan: [], targets: { kcal: '2100', protein: '160' },
    days: [{ name: 'יום A', place: 'gym', exercises: [{ name: 'סקוואט', sets: '3', reps: '10', rest: '90' }] }] },
  meals: [{ type: 'breakfast', name: 'חביתה', kcal: 450 }, { type: 'dinner', name: 'קוטג׳', kcal: 400 }],
  meals_self: [], exercises_self: [], files: [] });
const ate = (id, k) => [{ id: id, name: 'ארוחה', k: k, p: 0, c: 0, f: 0 }];
/* שלישי 2,900 · רביעי 2,000 · חמישי 2,900 · שישי 1,650 · שבת כלום · היום 1,000 · שני: "אכלתי לפי התפריט" בלי קלוריות */
const FOOD = { [TUE]: ate('f1', 2900), [WED]: ate('f2', 2000), [THU]: ate('f3', 2900), [FRI]: ate('f4', 1650), [SUN]: ate('f5', 1000) };
const HAB = { own: [], marks: { [MON]: { food: true } } };

async function open(b, data, food, hab, logs) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: NOW });
  await p.route(/supabase\.co/, rt => {
    const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null';
    if (fn === 'trainee_program') body = JSON.stringify([data]);
    if (fn === 'trainee_extras') body = JSON.stringify([{ logs: logs || [], weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' }, foodLog: food || FOOD, habits: hab || HAB } }]);
    if (fn === 'trainee_save_state') body = 'true';
    rt.fulfill({ status: 200, contentType: 'application/json', body });
  });
  await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-weekchart');
  await p.waitForSelector('.category-tile'); await p.waitForTimeout(1500);
  await p.tap('[data-category="food"]'); await p.waitForTimeout(700);
  const chart = await p.evaluate(() => { const m = document.getElementById('categoryModal'); const cols = [].slice.call(m.querySelectorAll('[data-wk-day]'));
    return { n: cols.length, days: cols.map(x => x.dataset.wkDay), goals: cols.map(x => x.dataset.wkGoal), ok: cols.map(x => x.dataset.wkOk),
      lines: cols.map(x => x.querySelectorAll('div[style*="dashed"]').length), tick: cols.map(x => /✓/.test(x.textContent)),
      nums: cols.map(x => (x.querySelector('span') || {}).textContent || ''),
      oneLine: m.querySelectorAll('[data-wk-day]').length ? cols[0].parentElement.querySelectorAll(':scope > div[style*="dashed"]').length : -1,
      lineAt: cols.map(x => { const l = x.querySelector('div[style*="dashed"]'); return l ? parseInt(l.style.bottom, 10) : null; }),
      avg: (m.innerText.match(/ממוצע[^\n]*/) || [])[0] || '', text: m.innerText.replace(/\s+/g, ' '),
      cap: (m.querySelector('[data-wk-cap]') || {}).textContent || '', head: (m.innerText.match(/(\d) מתוך 7 ימים רשומים/) || [])[1] || '' }; });
  return { c, p, errs, chart };
}

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }

  console.log('=== יעד משלו ליום שלישי (3,000) וליום שישי (1,500–1,700) ===');
  const D1 = base(); D1.program.targetsByDay = { 2: { kcal: 3000 }, 5: { kcal: '1500-1700' } };
  const A = await open(b, D1), X = A.chart;
  t('שבע עמודות, משני שעבר ועד היום', X.n === 7 && X.days.join() === [MON, TUE, WED, THU, FRI, SAT, SUN].join(), X.days);
  t('לכל יום היעד שלו: 3,000 בשלישי, 1,600 (אמצע הטווח) בשישי, 2,100 בשאר', X.goals.join() === '2100,3000,2100,2100,1600,2100,2100', X.goals);
  t('2,900 ביום של 3,000: ביעד. 2,900 ביום של 2,100: לא', X.ok[1] === '1' && X.ok[3] === '0', X.ok);
  t('1,650 ביום של 1,500–1,700: ביעד. 2,000 ביום של 2,100: ביעד. 1,000 היום: לא', X.ok[4] === '1' && X.ok[2] === '1' && X.ok[6] === '0', X.ok);
  t('יום בלי רישום ויום "לפי התפריט": בלי ציון', X.ok[5] === '' && X.ok[0] === '' && X.tick[0] === true && X.tick[5] === false, [X.ok, X.tick]);
  t('המספרים שמעל העמודות', X.nums.join() === '✓,2900,2000,2900,1650,,1000', X.nums);
  t('קו מקווקו לכל יום, בגובה היעד שלו — ואין קו אחד לכל הרוחב', X.lines.join() === '1,1,1,1,1,1,1' && X.oneLine === 0
    && X.lineAt[1] > X.lineAt[0] && X.lineAt[4] < X.lineAt[0] && X.lineAt[0] === X.lineAt[2] && X.lineAt[0] === X.lineAt[6], [X.lines, X.oneLine, X.lineAt]);
  t('הכיתוב: "היעד של כל יום", והיעד של היום', X.cap === 'הקו המקווקו — היעד של כל יום. היום: 2100 קק״ל', X.cap);
  t('שישה ימים רשומים מתוך שבעה', X.head === '6', X.head);
  t('אין שגיאות', !A.errs.length, A.errs.join(' | '));
  await A.c.close();

  console.log('=== אותו יעד לכל השבוע ===');
  const B = await open(b, base()), Y = B.chart;
  t('כל הימים מול 2,100', Y.goals.join() === '2100,2100,2100,2100,2100,2100,2100', Y.goals);
  t('2,900 לא ביעד בשני הימים, 1,650 לא ביעד, 2,000 ביעד', Y.ok.join() === ',0,1,0,0,,0', Y.ok);
  t('קו אחד לכל הרוחב, בלי קווים בעמודות', Y.oneLine === 1 && Y.lines.join() === '0,0,0,0,0,0,0', [Y.oneLine, Y.lines]);
  t('הכיתוב: "היעד היומי"', Y.cap === 'הקו המקווקו — היעד היומי: 2100 קק״ל', Y.cap);
  t('אין שגיאות', !B.errs.length, B.errs.join(' | '));
  await B.c.close();

  console.log('=== היום הוא היום עם היעד המיוחד (ראשון 3,000) ===');
  const D3 = base(); D3.program.targetsByDay = { 0: { kcal: 3000 } };
  const C = await open(b, D3), Z = C.chart;
  t('רק היום מול 3,000; שאר השבוע מול 2,100', Z.goals.join() === '2100,2100,2100,2100,2100,2100,3000', Z.goals);
  t('2,000 ביום רגיל נשאר ביעד, גם כשהיעד של היום 3,000', Z.ok[2] === '1' && Z.ok[1] === '0' && Z.ok[6] === '0', Z.ok);
  t('הכיתוב נותן את היעד של היום: 3000', Z.cap === 'הקו המקווקו — היעד של כל יום. היום: 3000 קק״ל', Z.cap);
  t('אין שגיאות', !C.errs.length, C.errs.join(' | '));
  await C.c.close();

  console.log('=== בלי יעד קלוריות בכלל ===');
  const D4 = base(); D4.program.targets = { protein: '160' };
  const E = await open(b, D4), W = E.chart;
  t('הגרף מוצג, בלי קו, בלי ציון ובלי כיתוב', W.n === 7 && W.oneLine === 0 && W.lines.join() === '0,0,0,0,0,0,0' && W.cap === '' && W.goals.join() === '0,0,0,0,0,0,0', W);
  t('עמודה עם קלוריות בלי יעד: ניטרלית, לא "ביעד" ולא "חריגה"', W.ok.join() === ',,,,,,', W.ok);
  t('אין שגיאות', !E.errs.length, E.errs.join(' | '));
  await E.c.close();

  console.log('=== יעד רק ליום אחד בשבוע (המאמן קבע קלוריות לשלישי בלבד) ===');
  const D5 = base(); D5.program.targets = { protein: '160' }; D5.program.targetsByDay = { 2: { kcal: 3000 } };
  const G = await open(b, D5), V = G.chart;
  t('רק לשלישי יש יעד; ימים בלי יעד ניטרליים, ולא נמדדים מול היעד של יום אחר', V.goals.join() === '0,3000,0,0,0,0,0' && V.ok.join() === ',1,,,,,', [V.goals, V.ok]);
  t('הכיתוב: להיום אין יעד', /להיום אין יעד/.test(V.cap), V.cap);
  t('אין שגיאות', !G.errs.length, G.errs.join(' | '));
  await G.c.close();

  console.log('=== "אכלתי לפי התפריט" ועוד עוגייה ===');
  const mk = { food: true }, F = { [TUE]: ate('c1', 150), [WED]: ate('c2', 2000), [SUN]: ate('c3', 150) };
  const K = await open(b, base(), F, { own: [], marks: { [MON]: mk, [TUE]: mk, [WED]: mk, [SUN]: mk } }), Q = K.chart;
  t('יום "לפי התפריט" עם עוגייה של 150: ✓, ולא עמודה כתומה של 150', Q.tick[1] === true && Q.ok[1] === '' && Q.tick[6] === true && Q.ok[6] === '' && !/150/.test(Q.nums.join()), [Q.nums, Q.ok]);
  t('…ומי שכתב את כל היום (2,000) וגם סימן: עמודה רגילה, ביעד', Q.nums[2] === '2000' && Q.ok[2] === '1', [Q.nums, Q.ok]);
  t('…ומתחת ל"אכלתי היום" כתוב שהקלוריות הן רק של מה שנרשם מחוץ לתפריט', /סימנת שאכלת היום לפי התפריט.*הקלוריות שכאן הן רק של מה שרשמת מחוץ לתפריט/.test(Q.text), Q.text.slice(0, 600));
  t('אין שגיאות', !K.errs.length, K.errs.join(' | '));
  await K.c.close();
  /* המאמן החכם מקבל את אותם ימים: עד v321 כתב על שבוע כזה "אוכל מעט מדי, ממוצע 200 קק״ל ביום" */
  const LOG = [{ date: FRI, day_name: 'יום A', entries: [{ name: 'סקוואט', sets: [{ w: 60, r: 8 }, { w: 60, r: 8 }, { w: 60, r: 8 }] }] }];
  const two = d => [].concat(ate(d + 'a', 100), ate(d + 'b', 100)), F2 = {}, M2 = {};
  [MON, TUE, WED, THU, FRI, SAT].forEach(d => { F2[d] = two(d); M2[d] = mk; });
  const K2 = await open(b, base(), F2, { own: [], marks: M2 }, LOG), T2 = await K2.p.evaluate(() => EBBot.messages({ skipWeight: true }).map(m => m.title + ': ' + m.text));
  t('שבוע "לפי התפריט" עם שתי עוגיות ביום: המאמן החכם לא כותב "אוכל מעט מדי" או "חלבון נמוך"', T2.length > 0 && !/מעט מדי|חלבון נמוך/.test(T2.join()), T2);
  await K2.c.close();
  const K3 = await open(b, base(), F2, { own: [], marks: {} }, LOG), T3 = await K3.p.evaluate(() => EBBot.messages({ skipWeight: true }).map(m => m.title));
  t('…ומי שלא סימן "לפי התפריט" ורשם רק 200 ביום: כן כותב', /מעט מדי/.test(T3.join()), T3);
  await K3.c.close();

  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
