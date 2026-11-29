/* צעדים ראשונים (נובמבר 2026, "צעדים ראשונים למתאמן חדש"): כרטיס במסך הבית של
   דף המתאמן — תקנון והצהרה, שמירה במסך הבית, תזכורות, אימון ראשון — לפי המכשיר.
   מה שנעשה נשמר ב-session_state.setup, והמאמן רואה אותו בתיק (setupStatus). */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + i)); };
const D = { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} },
  program: { days: [{ name: 'יום 1 · גב', exercises: [{ name: 'סקוואט', sets: '3', reps: '6' }] }, { name: 'יום 2 · חזה', exercises: [{ name: 'לחיצת חזה במוט', sets: '3', reps: '8' }] }] },
  meals: [], meals_self: [], exercises_self: [], files: [] };
const KEY = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';
const UA = {
  ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iosIg: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0 (iPhone14,5; iOS 17_5; he_IL)',
  and: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  desk: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
};
const TERMS = { at: '2026-10-01T10:00:00.000Z', version: '3' };

async function visit(b, o) {
  o = Object.assign({ ua: 'ios', standalone: false, push: false, logs: [], setup: null, key: KEY, w: 390, tok: 'tok-setup', q: '', local: null }, o);
  const mobile = o.ua !== 'desk';
  const c = await b.newContext({ viewport: { width: o.w, height: 844 }, isMobile: mobile, hasTouch: mobile, userAgent: UA[o.ua], serviceWorkers: 'block', permissions: ['notifications'] });
  await c.addInitScript(cfg => {
    if (cfg.standalone) Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => true });
    if (cfg.push) {
      const pm = { getSubscription: async () => window.__sub || null,
        subscribe: async () => { window.__sub = { endpoint: 'https://push.example/s', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'p'.repeat(60), auth: 'a'.repeat(20) } }; }, unsubscribe: async () => true }; return window.__sub; } };
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve({ pushManager: pm }),
        register: async () => ({ addEventListener() {}, update() {} }), getRegistrations: async () => [], addEventListener() {}, controller: null } });
      if (!('PushManager' in window)) window.PushManager = function () {};
    } else { try { delete window.PushManager; } catch (e) {} }
    if (cfg.local) localStorage.setItem(cfg.local[0], cfg.local[1]);
    window.__copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async v => { window.__copied = v; } } }); } catch (e) {}
  }, { standalone: o.standalone, push: o.push, local: o.local });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const saves = [], subs = [];
  await p.route(/supabase\.co/, rt => {
    const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null', a = {}; try { a = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
    if (fn === 'trainee_program') body = JSON.stringify([D]);
    if (fn === 'trainee_extras') body = JSON.stringify([{ logs: o.logs, weighins: [], session_state: Object.assign({ terms: TERMS }, o.setup ? { setup: o.setup } : {}) }]);
    if (fn === 'push_public_key') body = JSON.stringify(o.key);
    if (fn === 'trainee_save_state') { saves.push(a.p_state); body = 'true'; }
    if (/^trainee_push_/.test(fn)) { subs.push([fn, a]); body = 'true'; }
    rt.fulfill({ status: 200, contentType: 'application/json', body });
  });
  await p.goto('http://localhost:' + srv.address().port + '/t.html' + o.q + '#' + o.tok);
  await p.waitForSelector('.category-tile'); await p.waitForTimeout(1500);
  return { c, p, errs, saves, subs };
}
const card = p => p.evaluate(() => { const c = document.querySelector('[data-setup]'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
const steps = p => p.evaluate(() => [...document.querySelectorAll('[data-setup] [data-step]')].map(li => li.dataset.step + (li.classList.contains('ok') ? '+' : '-')).join(' '));
const tap = (p, sel) => p.evaluate(s => document.querySelector(s).click(), sel);
const today = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }

  console.log('=== אייפון בספארי, מתאמן חדש ===');
  { const { c, p, errs, saves } = await visit(b, { ua: 'ios' });
    t('ארבעה צעדים: הצהרה מסומנת, מסך הבית, תזכורות, אימון ראשון', await steps(p) === 'ok+ home- push- train-', await steps(p));
    const txt = await card(p);
    t('הכותרת והמונה', /עוד 3 צעדים והכול מוכן/.test(txt) && /1 מתוך 4/.test(txt), txt);
    t('הוראות לאייפון: שיתוף והוספה למסך הבית, עם האייקון', /שיתוף ובוחרים הוספה למסך הבית/.test(txt) && await p.evaluate(() => !!document.querySelector('[data-step="home"] small svg')), txt);
    t('תזכורות באייפון: רק מהאייקון שבמסך הבית, בלי כפתור', /רק מהאייקון שבמסך הבית/.test(txt) && await p.evaluate(() => !document.querySelector('[data-step="push"] button')), txt);
    t('אימון ראשון עם כפתור ליום הראשון', await p.evaluate(() => { const x = document.querySelector('[data-step="train"] [data-go-day]'); return x && x.dataset.goDay === '0' && /יום 1/.test(x.textContent); }));
    t('בלי כפילות: אין "עוד אין אימון מדווח" ואין הצעה נפרדת לתזכורות', await p.evaluate(() => !/עוד אין אימון מדווח/.test(document.body.innerText) && !document.querySelector('[data-remind-card]')));
    const s0 = saves[saves.length - 1] || {};
    t('הכניסה נרשמת לשרת (seen של היום), בלי מסך בית ובלי אימון', s0.setup && s0.setup.seen === today && !s0.setup.home && !s0.setup.app && !s0.setup.train && s0.terms && s0.terms.version === '3', JSON.stringify(s0.setup));
    await tap(p, '[data-setup-home]'); await p.waitForTimeout(1200);
    t('"הוספתי": הצעד מסומן, ועכשיו כתוב לפתוח מהאייקון', await steps(p) === 'ok+ home+ push- train-' && /פותחים מהאייקון במסך הבית/.test(await card(p)), await steps(p));
    const s1 = saves[saves.length - 1] || {};
    t('"הוספתי" נשמר בשרת', s1.setup && s1.setup.home === today, JSON.stringify(s1.setup));
    await tap(p, '[data-step="train"] [data-go-day]'); await p.waitForTimeout(600);
    t('"להתחיל" פותח את האימון', await p.evaluate(() => !!document.querySelector('#categoryModal .dayc.on')));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== אייפון מהאייקון במסך הבית ===');
  { const { c, p, errs, saves, subs } = await visit(b, { ua: 'ios', standalone: true, push: true });
    t('מסך הבית מזוהה לבד', /^ok\+ home\+ push- train-$/.test(await steps(p)), await steps(p));
    const s0 = saves[saves.length - 1] || {};
    t('נרשם שנפתח מהאייקון (app)', s0.setup && s0.setup.app === today, JSON.stringify(s0.setup));
    t('כפתור "להפעיל" תזכורות', !!(await p.$('[data-step="push"] [data-rem="on"]')));
    await tap(p, '[data-step="push"] [data-rem="on"]'); await p.waitForTimeout(1500);
    t('נגיעה אחת: נרשם להתראות', subs[0] && subs[0][0] === 'trainee_push_subscribe', JSON.stringify(subs[0]));
    t('הצעד מסומן, נשאר רק אימון ראשון', await steps(p) === 'ok+ home+ push+ train-' && /עוד צעד אחד/.test(await card(p)), await steps(p));
    const s1 = saves[saves.length - 1] || {};
    t('התזכורות נרשמות לשרת כפועלות', s1.setup && s1.setup.push && s1.setup.push.on === true && !!s1.setup.push.at, JSON.stringify(s1.setup));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== אינסטגרם באייפון ===');
  { const { c, p, errs } = await visit(b, { ua: 'iosIg' });
    const txt = await card(p);
    t('מסביר שצריך לפתוח בספארי', /בתוך אפליקציה אחרת/.test(txt) && /ספארי/.test(txt), txt);
    await tap(p, '[data-setup-copy]'); await p.waitForTimeout(300);
    t('"להעתיק את הקישור" מעתיק את הקישור האישי', await p.evaluate(() => window.__copied) === 'http://localhost:' + srv.address().port + '/t.html#tok-setup', await p.evaluate(() => window.__copied));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== אנדרואיד בכרום, מתאמן ותיק ===');
  { const { c, p, errs } = await visit(b, { ua: 'and', push: true, logs: [{ date: '2026-11-01', entries: [] }, { date: '2026-10-20', entries: [] }] });
    const txt = await card(p);
    t('אימון ראשון כבר מסומן, הכותרת: עוד 2', await steps(p) === 'ok+ home- push- train+' && /עוד 2 צעדים/.test(txt), await steps(p) + ' | ' + txt);
    t('הוראות לכרום: ⋮ והוספה למסך הבית', /⋮/.test(txt) && /הוספה למסך הבית/.test(txt), txt);
    t('תזכורות: כפתור להפעיל', !!(await p.$('[data-step="push"] [data-rem="on"]')));
    t('תזכורת "עברו X ימים" עדיין מופיעה (לא כפולה עם הכרטיס)', await p.evaluate(() => /עברו \d+ ימים מהאימון האחרון/.test(document.body.innerText)));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== מחשב ===');
  { const { c, p, errs, saves } = await visit(b, { ua: 'desk', push: true, w: 1280 });
    t('במחשב אין צעד "מסך הבית"', await steps(p) === 'ok+ push- train-', await steps(p));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== מה שבשרת, ממכשיר אחר ===');
  { const { c, p, errs } = await visit(b, { ua: 'and', setup: { home: '2026-11-02', push: { on: true, at: '2026-11-02T10:00:00.000Z' }, seen: '2026-11-03' } });
    t('מסך הבית ותזכורות מסומנים לפי השרת', await steps(p) === 'ok+ home+ push+ train-', await steps(p));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== הכול הושלם ===');
  { const { c, p, errs, saves } = await visit(b, { ua: 'ios', standalone: true, push: true, logs: [{ date: '2026-11-01', entries: [] }],
      local: ['eb_push_tok-setup', JSON.stringify({ on: true })] });
    const txt = await card(p);
    t('ביום שהכול הושלם: "הכול מוכן" פעם אחת', /הכול מוכן/.test(txt) && !(await p.$('[data-setup] [data-step]')), txt);
    t('done נרשם בשרת', saves.some(s => s && s.setup && s.setup.done === today && s.setup.app === today && s.setup.push && s.setup.push.on && s.setup.train === '2026-11-01'), JSON.stringify(saves.map(s => s.setup)));
    await tap(p, '[data-setup-close]'); await p.waitForTimeout(300);
    t('"סגירה" — הכרטיס נעלם', !(await p.$('[data-setup]')));
    await p.reload(); await p.waitForSelector('.category-tile'); await p.waitForTimeout(1400);
    t('ולא חוזר בפתיחה הבאה', !(await p.$('[data-setup]')));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== "אחר כך" ===');
  { const { c, p, errs } = await visit(b, { ua: 'and', push: true });
    await tap(p, '[data-setup-later]'); await p.waitForTimeout(300);
    t('הכרטיס נעלם', !(await p.$('[data-setup]')));
    await p.reload(); await p.waitForSelector('.category-tile'); await p.waitForTimeout(1400);
    t('לא חוזר בפתיחה הבאה, וגם ההצעה הנפרדת לתזכורות לא קופצת במקומו', !(await p.$('[data-setup]')) && !(await p.$('[data-remind-card]')));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== תצוגה מקדימה של המאמן ===');
  { const { c, p, errs, saves } = await visit(b, { ua: 'desk', w: 1280, q: '?coach=1' });
    await p.waitForTimeout(1200);
    t('המאמן רואה את הכרטיס', !!(await p.$('[data-setup]')));
    t('ושום דבר לא נשמר כאילו המתאמן נכנס', !saves.some(s => s && s.setup), JSON.stringify(saves));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== טיוטת אימון במכשיר ===');
  { const ws = (() => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - x.getDay()); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); })();
    const draft = JSON.stringify({ '0:0': { done: true, sets: { 0: { w: '50', r: '6', ok: true } } }, wk: ws, terms: TERMS });
    const { c, p, errs, saves } = await visit(b, { ua: 'and', push: true, tok: 'tok-draft', local: ['ebfit_t_state_tok-draft', draft] });
    await p.waitForTimeout(1200);
    const loc = await p.evaluate(() => JSON.parse(localStorage.getItem('ebfit_t_state_tok-draft') || '{}'));
    t('הטיוטה במכשיר, והכניסה נרשמה בו', !!loc['0:0'] && loc.setup && loc.setup.seen === today, JSON.stringify(loc).slice(0, 200));
    t('כניסה בלבד לא שולחת בלוב שיש בו טיוטה (לא דורסת טלפון אחר)', !saves.length, JSON.stringify(saves).slice(0, 300));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== טלפון צר (320) ===');
  { const { c, p, errs } = await visit(b, { ua: 'iosIg', w: 320 });
    t('הכרטיס לא רחב מהמסך', await p.evaluate(() => { const r = document.querySelector('[data-setup]').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1 && document.documentElement.scrollWidth <= innerWidth + 1; }));
    t('הכפתורים בתוך הכרטיס', await p.evaluate(() => { const box = document.querySelector('[data-setup]').getBoundingClientRect();
      return [...document.querySelectorAll('[data-setup] button')].every(x => { const r = x.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1; }); }));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== התיק אצל המאמן ===');
  { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase\.co/, rt => rt.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await p.goto('http://localhost:' + srv.address().port + '/index.html'); await p.waitForTimeout(1500);
    const r = await p.evaluate(td => {
      const txt = h => { const d = document.createElement('div'); d.innerHTML = h; return d.innerText.replace(/\s+/g, ' '); };
      return {
        never: txt(setupStatus({ health: null, termsAccepted: null, setupState: null })),
        old: txt(setupStatus({ health: { signedAt: '2026-10-02T09:00:00Z' }, termsAccepted: { at: '2026-10-01T10:00:00Z', version: '3' }, setupState: null })),
        full: txt(setupStatus({ health: { signedAt: '2026-10-02T09:00:00Z' }, termsAccepted: { at: '2026-10-01T10:00:00Z', version: '3' },
          setupState: { seen: td, app: '2026-11-29', push: { on: true, at: 'x' }, train: '2026-11-30' } })),
        off: txt(setupStatus({ health: null, termsAccepted: { at: '2026-10-01T10:00:00Z' }, setupState: { seen: '2026-11-01', home: '2026-11-01', push: { on: false, at: 'y' } } }))
      };
    }, today);
    t('לא פתח: 0 מתוך 6, והצעה לשלוח שוב', /0 מתוך 6/.test(r.never) && /עוד לא פתח את הקישור/.test(r.never), r.never);
    t('פתח לפני שזה נוסף: "יתעדכן כשייכנס"', /2 מתוך 6/.test(r.old) && /לראשונה 1 /.test(r.old) && /יתעדכן כשייכנס/.test(r.old) && !/עוד לא פתח/.test(r.old), r.old);
    t('הכול: 6 מתוך 6, נכנס היום, פותח מהאייקון, תזכורות פועלות', /6 מתוך 6/.test(r.full) && /נכנס לאחרונה ✓?\s*היום|היום/.test(r.full) && /פותח מהאייקון/.test(r.full) && /פועלות/.test(r.full), r.full);
    t('"אמר שהוסיף" ו"כיבה אותן"', /אמר שהוסיף/.test(r.off) && /כיבה אותן/.test(r.off) && /אימון ראשון\s*○?\s*עוד לא/.test(r.off.replace(/✓|○/g, '')), r.off);
    const pv = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    t('"תצוגה מקדימה" נפתחת עם ?coach=1', /link\.replace\('t\.html#','t\.html\?coach=1#'\)/.test(pv));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})();
