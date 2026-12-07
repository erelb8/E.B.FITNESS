/* "מתאמן שלי אמר שהאפליקציה מבולגנת" (6.12.2026): דף המתאמן אחרי הניקוי.
   שלוש טעויות שתוקנו — היום באריח מול היום בבית, "השבוע" שנספר בשלוש
   דרכים, ו"אכלתי" שלא נספר בתזונה — ומה שירד או התקפל: בית במסך וקצת,
   חלון אימון שנפתח על התרגילים, משקל במקום אחד, הסתייגות בשורה אחת. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + i)); };

const ex = (n, s, r) => ({ name: n, sets: s || '3', reps: r || '10', rest: '90' });
const iso = d => d.toISOString().slice(0, 10);
const NOW = new Date('2026-12-06T20:30:00');   // יום ראשון בערב — "איך היה היום" פתוח
const ago = n => iso(new Date(NOW.getTime() - n * 864e5));
const D = { name: 'מתאמן בדיקה', goal: 'חיטוב', health: { signedAt: '2026-08-01', answers: {} }, height: 178, weight: 84,
  program: { planStart: ago(36), planMonths: 3,
    weekPlan: [], targets: { kcal: '2100', protein: '160' },
    days: [{ name: 'יום A', place: 'gym', exercises: [ex('סקוואט'), ex('לחיצת רגליים')] },
           { name: 'יום B', place: 'gym', exercises: [ex('לחיצת חזה'), ex('מתח')] },
           { name: 'יום C', place: 'gym', exercises: [ex('לחיצת כתפיים'), ex('כפיפת מרפקים')] }] },
  meals: [{ type: 'breakfast', name: 'חביתה', kcal: 450 }, { type: 'dinner', name: 'קוטג׳', kcal: 400 }],
  meals_self: [], exercises_self: [], files: [] };
D.program.weekPlan[5] = { focus: 'שבוע הורדת עומס' };   // שבוע 6 — מה שהמאמן ביקש לשבוע הזה
/* אחרון: יום B לפני 3 ימים → הבא בתור C */
const LOGS = [3, 5, 8, 10, 12].map((n, i) => ({ id: 'l' + i, date: ago(n), day_index: (4 - i) % 3, day_name: D.program.days[(4 - i) % 3].name, entries: [], created_at: ago(n) + 'T18:00:00.000Z' }));
const WEIGH = [21, 14, 7, 1].map((n, i) => ({ date: ago(n), weight: 87 - i }));

async function open(b, when, extra) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: when || NOW });
  await p.route(/supabase\.co/, rt => {
    const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null';
    if (fn === 'trainee_program') body = JSON.stringify([D]);
    if (fn === 'trainee_extras') body = JSON.stringify([{ logs: LOGS, weighins: WEIGH, session_state: Object.assign({ terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } }, extra || {}) }]);
    if (fn === 'trainee_save_state') body = 'true';
    rt.fulfill({ status: 200, contentType: 'application/json', body });
  });
  await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-declutter');
  await p.waitForSelector('.category-tile'); await p.waitForTimeout(1500);
  return { c, p, errs };
}
const close = p => p.evaluate(() => { const x = document.querySelector('[data-category-close]'); if (x) x.click(); });

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const { c, p, errs } = await open(b);

  console.log('=== הבית ===');
  const home = await p.evaluate(() => ({
    screens: document.documentElement.scrollHeight / innerHeight,
    bar: !!document.querySelector('.bar'),
    next: (document.querySelector('.th-hero [data-go-day]') || {}).dataset,
    heroArrows: !!document.querySelector('[data-hero-day]'), list: !!document.querySelector('.th-list'), stats: !!document.querySelector('.th-stats'),
    space: /המרחב שלך/.test(document.getElementById('wrap').innerText),
    dyRow: !!document.querySelector('[data-dy-row]'), dyQs: document.querySelectorAll('[data-dy]').length,
    ck: !!document.querySelector('[data-ck-open]'),
    journey: /המסע שלך/.test(document.getElementById('wrap').innerText), friend: !!document.querySelector('#wrap [data-friend]'),
    ring: (document.querySelector('.th-ring b') || {}).textContent || ''
  }));
  t('הבית נכנס במסך וחצי לכל היותר', home.screens <= 1.5, home.screens.toFixed(2));
  t('אין סרגל קבוע בתחתית', !home.bar);
  t('כרטיס הפתיחה: בלי רשימת תרגילים, חצים ושורת מספרים', !home.heroArrows && !home.list && !home.stats, JSON.stringify(home));
  t('בלי הכותרת "המרחב שלך"', !home.space);
  t('"איך היה היום?" — שורה אחת, בלי השאלות', home.dyRow && home.dyQs === 0, JSON.stringify(home));
  t('בקשה אחת בכל פעם: הצ׳ק-אין מחכה', !home.ck);
  t('"המסע שלך" ו"להמליץ לחבר" לא בבית', !home.journey && !home.friend);
  await p.tap('[data-dy-open]'); await p.waitForTimeout(200);
  t('"לענות" פותח את שלוש השאלות במקום', await p.evaluate(() => document.querySelectorAll('[data-dy]').length) === 8 && !(await p.$('[data-dy-row]')));
  await p.tap('[data-dy="tr:yes"]'); await p.waitForTimeout(100);
  t('בחירה לא סוגרת את הכרטיס', await p.evaluate(() => document.querySelectorAll('[data-dy]').length) === 8);

  console.log('=== אריח "אימון" = היום שבבית ===');
  const goDay = home.next && home.next.goDay;
  t('הבית מציע את יום C', goDay === '2', goDay);
  await p.tap('[data-category="workout"].category-tile'); await p.waitForTimeout(600);
  const w = await p.evaluate(() => {
    const m = document.getElementById('categoryModal'), days = [...m.querySelectorAll('.dayc')];
    const firstEx = m.querySelector('.dayc.on .ex'), r = firstEx && firstEx.getBoundingClientRect();
    return { on: (m.querySelector('.dayc.on') || {}).dataset.d, today: (m.querySelector('.dayc.today') || {}).dataset.d, first: days[0] && days[0].dataset.d,
      top: (m.querySelector('.wprog-t span') || {}).textContent, exTop: r ? r.top : 9999,
      dateTop: !!m.querySelector('.datebar:not(.dbm)'), mini: !!m.querySelector('#dateBar.dbm'),
      fold: !!m.querySelector('details#pwCard') && !m.querySelector('details#pwCard').open,
      foldTxt: (m.querySelector('#pwCard > summary') || {}).innerText || '', focus: (m.querySelector('#pwCard .pw-now') || {}).innerText || '',
      head: /תוכנית האימון/.test(m.querySelector('.category-dialog-body').innerText.split('\n').slice(0, 8).join(' ')),
      meta: (m.querySelector('.dayc.on .ex .meta, .dayc.on .ex .sp') || {}).innerText || m.querySelector('.dayc.on .ex').innerText.split('\n').slice(0, 3).join(' '),
      libs: m.querySelectorAll('.lib-row .btn').length, animLib: !!document.querySelector('[onclick*="openLibrary"]') || /ספריית הדמיות/.test(m.innerText) };
  });
  t('נפתח על יום C — כמו בבית', w.on === '2' && w.today === '2', JSON.stringify(w));
  t('היום של האימון ראשון בחלון', w.first === '2', w.first);
  t('התרגיל הראשון במסך הראשון', w.exTop < 844 - 120, w.exTop);
  t('בלי שורת "האימון של היום" למעלה; שורה שקטה למטה', !w.dateTop && w.mini, JSON.stringify(w));
  t('פס השבועות מקופל לשורה אחת', w.fold && /שבוע 6/.test(w.foldTxt), w.foldTxt);
  t('מה שהמאמן ביקש לשבוע — גלוי גם מקופל', /הורדת עומס/.test(w.focus), w.focus);
  t('מנוחה במספרים לא כתובה פעמיים', !/מנוחה 90/.test(w.meta), w.meta);
  t('ספריית התרגילים בשורה שקטה, וספריית ההדמיות לא נפתחת למתאמן', w.libs === 1 && !w.animLib, JSON.stringify([w.libs, w.animLib]));
  await p.evaluate(() => { const s = document.querySelector('#pwCard > summary'); s.scrollIntoView(); s.click(); }); await p.waitForTimeout(200);
  t('נגיעה פותחת את פס השבועות', await p.evaluate(() => document.getElementById('pwCard').open && document.querySelectorAll('#pwStrip .pw-c').length > 10));
  await p.evaluate(() => document.querySelector('#dateBar.dbm [data-logdate-step="-1"]').click()); await p.waitForTimeout(500);
  const lg = await p.evaluate(() => ({ bar: (document.querySelector('#categoryModal .datebar.logdate') || {}).innerText || '', on: (document.querySelector('#categoryModal .dayc.on') || {}).dataset.d,
    barTop: (() => { const e = document.querySelector('#categoryModal .datebar.logdate'), x = document.querySelector('#categoryModal .dayc'); return e && x ? e.getBoundingClientRect().top < x.getBoundingClientRect().top : false; })() }));
  t('"לתאריך קודם" — שורת התאריך המלאה עולה לראש החלון, על אותו יום', /רושם אימון ל/.test(lg.bar) && /5 בדצמבר/.test(lg.bar) && lg.barTop && lg.on === '2', JSON.stringify(lg));
  await close(p); await p.waitForTimeout(300);

  console.log('=== "השבוע" נספר בדרך אחת ===');
  await p.tap('[data-category="follow"]'); await p.waitForTimeout(600);
  const f = await p.evaluate(() => {
    const m = document.getElementById('categoryModal'), txt = m.innerText;
    const bars = [...m.querySelectorAll('.card')].find(x => /אימונים בכל שבוע/.test(x.innerText));
    const nums = bars ? [...bars.querySelectorAll('span')].filter(s => /^\d*$/.test(s.textContent.trim()) && s.style.marginBottom === '2px').map(s => s.textContent.trim() || '0') : [];
    return { nums, journey: /המסע שלך/.test(txt), friend: !!m.querySelector('[data-friend]') };
  });
  /* השבוע (מראשון 6.12): 0. שבוע שעבר (29.11–5.12): 1.12, 3.12 = 2. לפני שבועיים (22.11–28.11): 24.11, 26.11, 28.11 = 3 */
  t('עמודות השבועות: מראשון עד שבת', f.nums.join(',') === '3,3,2,0' || f.nums.slice(-3).join(',') === '3,2,0', f.nums.join(','));
  t('"השבוע" במעקב = הטבעת בבית', f.nums[f.nums.length - 1] === home.ring.replace(/\/.*/, '').trim(), f.nums.join(',') + ' / ' + home.ring);
  t('"המסע שלך" ו"להמליץ לחבר" במעקב', f.journey && f.friend, JSON.stringify(f));
  await close(p); await p.waitForTimeout(300);

  console.log('=== משקל במקום אחד ===');
  await p.tap('[data-category="body"]'); await p.waitForTimeout(500);
  const bd = await p.evaluate(() => ({ chart: /שקילות ·/.test(document.getElementById('categoryModal').innerText), link: !!document.querySelector('#categoryModal [data-category="follow"]') }));
  t('ב"גוף" אין גרף משקל, יש הפניה', !bd.chart && bd.link, JSON.stringify(bd));
  await p.tap('#categoryModal [data-category="follow"]'); await p.waitForTimeout(500);
  t('ההפניה פותחת את המעקב', await p.evaluate(() => /ההתקדמות שלך/.test(document.querySelector('.category-dialog-head').innerText)));
  await close(p); await p.waitForTimeout(300);

  console.log('=== "אכלתי לפי התפריט" נספר בתזונה ===');
  await p.tap('[data-category="habits"]'); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('[data-habfood]').click()); await p.waitForTimeout(300);
  await close(p); await p.waitForTimeout(300);
  await p.tap('[data-category="food"]'); await p.waitForTimeout(600);
  const fd = await p.evaluate(() => { const m = document.getElementById('categoryModal'); const d = m.querySelector('details.nut-disc');
    return { week: (m.innerText.match(/(\d) מתוך 7 ימים רשומים/) || [])[1], disc: !!d && !d.open && /המלצה, לא הוראה רפואית/.test(d.querySelector('summary').innerText),
      full: !!d && /לא דיאטן קליני/.test(d.textContent), plan: /לפי התפריט ✓/.test(m.innerText) }; });
  t('סימון בהרגלים נספר ב"השבוע שלי"', fd.week === '1', JSON.stringify(fd));
  t('והשורה "אכלתי היום" אומרת מה סומן', fd.plan);
  t('ההסתייגות: הכותרת גלויה, ההסבר מקופל', fd.disc && fd.full, JSON.stringify(fd));
  await close(p); await p.waitForTimeout(300);
  t('בהרגלים אין עותק של ההסתייגות', await p.evaluate(() => { const x = document.querySelector('[data-category="habits"]'); x.click(); return true; })
    && !(await p.evaluate(() => /הפירוט המלא באריח/.test(document.getElementById('categoryModal').innerText))));
  await close(p);

  t('אין שגיאות', !errs.length, errs.join(' | '));
  await c.close();

  console.log('=== בבוקר: אין "איך היה היום", הצ׳ק-אין מופיע ===');
  const m = await open(b, new Date('2026-12-06T09:00:00'));
  t('בבוקר הצ׳ק-אין החודשי בשורה אחת', !!(await m.p.$('[data-ck-open]')) && !(await m.p.$('[data-dy-row]')));
  t('אין שגיאות בבוקר', !m.errs.length, m.errs.join(' | '));
  await m.c.close();

  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
