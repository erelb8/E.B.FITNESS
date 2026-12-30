/* צילום ארוחה בדף המתאמן, מקצה לקצה ברוחב טלפון. השרת והזיהוי מדומים.
   מה חשוב: הכפתור לא קיים עד שהשרת מופעל, תמונה לא יוצאת לפני אישור, שום
   דבר לא נרשם בלי "אכלתי", תיקון גרמים משנה את הסכום, והתמונה לא נשמרת. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + JSON.stringify(i))); };
const SHOT = process.env.EB_SHOTS || '';
const D = { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} },
  program: { days: [{ name: 'A', exercises: [{ name: 'לחיצת חזה במוט' }] }] }, meals: [], meals_self: [], exercises_self: [], files: [] };
const FOOD = { food: true, note: 'לא רואים כמה שמן יש בסלט.', left: 11, items: [
  { name: 'אורז לבן מבושל', grams: 200, kcal100: 130, protein100: 2.7, carbs100: 28, fat100: 0.3, sure: true },
  { name: 'חזה עוף <b>צלוי</b>', grams: 150, kcal100: 165, protein100: 31, carbs100: 0, fat100: 3.6, sure: true },
  { name: 'סלט ירקות', grams: 100, kcal100: 50, protein100: 1, carbs100: 5, fat100: 3, sure: false }] };

async function visit(b, fn, st) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); p.setDefaultTimeout(10000); const errs = [], calls = [], saved = [], me = { fn }; p.on('pageerror', e => errs.push(e.message));
  const S0 = Object.assign({ terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } }, st);
  await p.route(/supabase\.co/, async rt => {
    const u = rt.request().url(); let a = {}; try { a = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
    const J = (o, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.includes('/functions/v1/meal-photo')) { if (!a.check) calls.push(a); const r = await me.fn(a); return r === 'cut' ? rt.abort() : J(r, r.status); }
    const f = (u.split('/rpc/')[1] || '').split('?')[0];
    if (f === 'trainee_program') return J([D]);
    if (f === 'trainee_extras') return J([{ logs: [], weighins: [], session_state: S0 }]);
    if (f === 'trainee_save_state') { saved.push(a.p_state); return J(true); }
    J(null);
  });
  await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-meal-photo');
  await p.waitForSelector('.category-tile'); await p.waitForTimeout(900);
  await p.evaluate(() => { const x = [...document.querySelectorAll('.category-tile')].find(e => /תזונה|אוכל|תפריט/.test(e.innerText)); x.click(); });
  await p.waitForSelector('#categoryModal .category-dialog-body'); await p.waitForTimeout(300);
  return { c, p, errs, calls, saved, me };
}
const PNG = async p => Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; const x = c.getContext('2d'); x.fillStyle = '#a63'; x.fillRect(0, 0, 2400, 1800); return c.toDataURL('image/png'); })).split(',')[1], 'base64');
const mp = p => p.locator('[data-mp]'), today = p => p.evaluate(() => { const k = Object.keys(localStorage).find(k => /foodLog/.test(localStorage.getItem(k))); return k ? Object.values(JSON.parse(localStorage.getItem(k)).foodLog || {}).flat() : []; });

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }

  await Promise.all([
    (async () => {
      const a = await visit(b, () => ({ ready: false })), z = await visit(b, () => ({ status: 404, code: 'NOT_FOUND' }));
      t('השרת לא הופעל — אין כפתור', await mp(a.p).count() === 0 && await a.p.locator('text=אכלתי משהו שלא בתפריט').count() === 1);
      t('הפונקציה לא קיימת — אין כפתור ואין שגיאה', await mp(z.p).count() === 0 && !z.errs.length, z.errs);
      await a.c.close(); await z.c.close();
    })(),
    (async () => {
      /* הבדיקה הראשונה איטית ונכשלת. הטופס הידני שנפתח בינתיים לא נמחק, ובפתיחה הבאה הכפתור מופיע */
      let n = 0; const { c, p } = await visit(b, () => ++n === 1 ? new Promise(r => setTimeout(() => r('cut'), 1200)) : { ready: true, left: 5 });
      await p.click('text=אכלתי משהו שלא בתפריט'); await p.fill('[data-qf="n"]', 'פיצה');
      await p.waitForTimeout(1300);
      t('רשת שנפלה בבדיקה לא מוחקת הקלדה', await p.inputValue('[data-qf="n"]') === 'פיצה' && await mp(p).count() === 0);
      await p.evaluate(() => { const D0 = Date.now; Date.now = () => D0() + 31000; document.querySelector('[data-mp-root]').outerHTML = EBMealPhoto.box(); });
      await p.waitForSelector('[data-mp]');
      t('אחרי שהרשת חוזרת הכפתור מופיע, וההקלדה נשארת', n === 2 && await p.inputValue('[data-qf="n"]') === 'פיצה', n);
      await p.evaluate(() => { EBMealPhoto.init({ url: 'https://x.supabase.co', key: 'k', token: () => 'someone-else', shrink: null, log: () => {}, toast: () => {}, repaint: () => {}, agreed: () => true, agree: () => {} }); document.querySelector('[data-mp-root]').outerHTML = EBMealPhoto.box(); });
      await p.waitForTimeout(200);
      t('מתאמן אחר באותו טלפון נבדק מחדש', n === 3, n);
      await c.close();
    })(),
    (async () => {
      const { c, p, errs, calls, saved, me } = await visit(b, x => x.check ? { ready: true, left: 12 } : FOOD);
      t('יש כפתור', /צילום ארוחה/.test(await mp(p).innerText()));
      t('לפני אישור אין בחירת קובץ', await mp(p).locator('input[type=file]').count() === 0);
      await p.click('text=לצלם ארוחה');
      const ask = await mp(p).innerText();
      t('כתוב לאן התמונה הולכת ומה נשמר', /Anthropic/.test(ask) && /לא נשמרת/.test(ask) && /בלי אנשים/.test(ask), ask);
      if (SHOT) await mp(p).screenshot({ path: SHOT + '/mp-ask.png' });
      await p.click('text=לא עכשיו');
      t('"לא עכשיו" חוזר בלי לשלוח', calls.length === 0 && await mp(p).locator('input[type=file]').count() === 0);
      await p.click('text=לצלם ארוחה'); await p.click('text=מאשר/ת');
      t('אחרי האישור: מצלמה וגלריה', await mp(p).locator('input[capture]').count() === 1 && await mp(p).locator('input[type=file]').count() === 2);
      const img = { name: 'a.png', mimeType: 'image/png', buffer: await PNG(p) };
      await mp(p).locator('input[type=file]').nth(1).setInputFiles(img);
      await p.waitForSelector('[data-mp-total]');
      t('נשלחת תמונה מוקטנת, בלי פרטים', /^data:image\/jpeg;base64,/.test(calls[0].image) && Object.keys(calls[0]).sort().join() === 'hint,image,token', Object.keys(calls[0]));
      const tot = () => p.innerText('[data-mp-total]');
      t('הסכום נכון', /558 קק״ל/.test(await tot()) && /חלבון 53/.test(await tot()) && /פחמימות 61/.test(await tot()) && /שומן 9/.test(await tot()), await tot());
      t('פריט לא בטוח מסומן, אחד בלבד', await p.locator('text=לא בטוח, כדאי לבדוק').count() === 1);
      t('טקסט מהשרת לא הופך ל-HTML', await mp(p).locator('b', { hasText: 'צלוי' }).count() === 0);
      t('עוד לא נרשם כלום', (await today(p)).length === 0);
      if (SHOT) await p.locator('#categoryModal').screenshot({ path: SHOT + '/mp-edit.png' });
      t('המסך לא רחב מהטלפון', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('[data-mp] *')].every(e => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; })));
      const g = mp(p).locator('input[type=number]').first(); await g.click(); await g.fill('100');
      t('חצי מהאורז — הסכום יורד והמקלדת נשארת', /428 קק״ל/.test(await tot()) && await g.evaluate(e => e === document.activeElement), await tot());
      await p.click('[aria-label^="להוריד סלט"]');
      t('הורדת פריט', /378 קק״ל/.test(await tot()), await tot());
      await p.fill('[data-mp] [placeholder^="למשל"]', 'כף שמן זית'); await p.click('text=חישוב מחדש');
      await p.waitForFunction(() => /כף שמן/.test((document.querySelector('[data-mp] [placeholder^="למשל"]') || {}).value || ''));
      t('חישוב מחדש שולח את ההערה ואת התיקונים', calls.length === 2 && calls[1].hint === 'כף שמן זית' && calls[1].image === calls[0].image && calls[1].known.length === 2 && calls[1].known[0].grams === 100 && calls[1].removed.join() === 'סלט ירקות', calls[1] && [calls[1].known, calls[1].removed]);
      t('הגרמים שתוקנו נשארים ומה שהורד לא חוזר', /378 קק״ל/.test(await tot()) && !/סלט ירקות/.test(await mp(p).innerHTML()), await tot());
      me.fn = () => 'cut'; await p.click('text=חישוב מחדש'); await p.waitForSelector('[data-mp] [role=alert]');
      t('חישוב מחדש שנכשל לא מוחק את הרשימה', /378 קק״ל/.test(await tot()) && /נשארה כמו שהייתה/.test(await mp(p).innerText()), await mp(p).innerText());
      me.fn = () => new Promise(r => setTimeout(() => r(FOOD), 1500)); await p.click('text=חישוב מחדש'); await p.click('[data-mp] button:has-text("ביטול")');
      t('ביטול באמצע חישוב מחדש חוזר לרשימה', /378 קק״ל/.test(await tot())); await p.waitForTimeout(1700);
      t('תשובה שהגיעה אחרי הביטול לא נכנסת', /378 קק״ל/.test(await tot())); me.fn = x => FOOD;
      await p.click('text=אכלתי, להוסיף להיום');
      const L = await today(p);
      t('נרשם להיום עם כל הערכים', L.length === 1 && L[0].k === 378 && L[0].p === 49 && L[0].c === 28 && L[0].f === 6 && /אורז/.test(L[0].name), L);
      t('מופיע ב"אכלתי היום"', /📷 אורז/.test(await p.innerText('#categoryModal')));
      await p.waitForTimeout(1200);
      const s = JSON.stringify(saved[saved.length - 1] || {}), ls = await p.evaluate(() => JSON.stringify(localStorage));
      t('התמונה לא נשמרת בטלפון ולא בשרת', saved.length > 0 && !/data:image|base64/.test(s + ls) && /mealPhotoOk/.test(s));

      me.fn = () => 'cut'; await mp(p).locator('input[type=file]').nth(1).setInputFiles(img);
      await p.waitForSelector('[data-mp] button:has-text("לנסות שוב")');
      me.fn = () => FOOD; await p.click('[data-mp] button:has-text("לנסות שוב")'); await p.waitForSelector('[data-mp-total]');
      t('רשת שנפלה — אפשר לנסות שוב עם אותה תמונה', true);
      await p.click('[data-mp] >> text=ביטול');
      t('ביטול לא רושם', (await today(p)).length === 1);
      me.fn = () => ({ food: false, items: [], note: '', left: 5 }); await mp(p).locator('input[type=file]').nth(1).setInputFiles(img);
      await p.waitForSelector('text=לא זיהיתי אוכל'); await p.click('[data-mp] >> text=סגירה');
      me.fn = () => ({ error: 'limit', status: 429 }); await mp(p).locator('input[type=file]').nth(1).setInputFiles(img);
      await p.waitForSelector('text=נגמרו הצילומים להיום'); await p.click('[data-mp] >> text=סגירה');
      t('אחרי המכסה אין כפתור צילום, ויש הסבר', await mp(p).locator('input[type=file]').count() === 0 && /נגמרו/.test(await mp(p).innerText()));
      t('אין שגיאות בדף', !errs.length, errs);
      await c.close();
    })(),
    (async () => {
      const { c, p } = await visit(b, x => x.check ? { ready: true, left: 3 } : FOOD, { mealPhotoOk: '2026-12-01' });
      t('מי שאישר בטלפון אחר לא נשאל שוב', await mp(p).locator('input[type=file]').count() === 2);
      await c.close();
    })()
  ]);
  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
