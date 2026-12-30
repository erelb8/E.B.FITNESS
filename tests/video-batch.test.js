/* העלאת סרטונים מהגלריה, ברוחב טלפון: בוחרים כמה קבצים, משייכים לתרגיל,
   ומעלים. השרת מדומה. מה חשוב: סרטון בלי תרגיל לא עולה, קובץ גדול
   נחסם לפני ההעלאה, שני סרטונים לאותו תרגיל לא דורסים זה את זה, וכישלון
   בקובץ אחד לא עוצר את האחרים. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + JSON.stringify(i))); };
const SHOT = process.env.EB_SHOTS || '';
const shot = async (p, name) => { if (SHOT) await p.screenshot({ path: path.join(SHOT, name + '.png') }); };

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, serviceWorkers: 'block' });
  const p = await c.newPage(); p.setDefaultTimeout(10000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase\.co/, rt => rt.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
  await p.goto('http://localhost:' + srv.address().port + '/index.html');
  await p.waitForFunction(() => typeof vDash === 'function' && window.EBVideo && window.EBEx && window.EBAnim, null, { timeout: 30000 });
  await p.evaluate(() => {
    window.__up = []; window.__rm = []; window.__fail = '';
    EBSync.enabled = () => false; EBSync.schedule = () => {}; window.save = () => {};
    EBSync.user = () => ({ id: 'u1' });
    EBSync.client = () => ({ storage: { from: () => ({
      upload: async (pt, f) => { if (f.name === window.__fail) return { error: { message: 'network' } }; window.__up.push(f.name); return {}; },
      getPublicUrl: pt => ({ data: { publicUrl: 'https://x/' + pt } }), remove: async a => { window.__rm.push(...a); } }) } });
    const day = n => ({ name: 'יום', exercises: n.map(x => ({ name: x, sets: '3', reps: '10' })) });
    S.settings.exVideos = { 'מתיחת יונה': { url: 'https://x/old.mp4', path: 'u1/all/old.mp4', size: 1000 } };
    S.trainees = [
      { id: 'a', name: 'א', status: 'active', program: { days: [day(['שכיבות סמיכה', 'פטישים', 'מתיחת יונה', 'למה זה בתוכנית'])] } },
      { id: 'b', name: 'ב', status: 'active', program: { days: [day(['שכיבות סמיכה', 'כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)', 'חתול-פרה'])] } },
      { id: 'c', name: 'ג', status: 'archived', program: { days: [day(['סקוואט גבי במוט'])] } }];
  });

  console.log('=== מה חסר ===');
  const cov = await p.evaluate(() => EBVideo.coverage(S.trainees, S.settings.exVideos));
  const by = {}; cov.missing.forEach(x => by[x.name] = x.n);
  t('שם ישן ושם חדש נספרים יחד', by['כפיפת מרפקים באחיזת פטיש במשקולות (פטישים)'] === 2 && !by['פטישים'], by);
  t('שורה שאינה תרגיל לא ברשימה', !by['למה זה בתוכנית'], by);
  t('ארכיון לא נספר', !by['סקוואט גבי במוט'], by);
  t('מי שיש לו סרטון לא חסר', !by['מתיחת יונה'] && cov.done === 1 && cov.rows === 6, cov);
  await p.evaluate(() => { document.getElementById('view').innerHTML = EBVideo.card(); document.querySelector('#view details').open = true; });
  t('הכרטיס בהגדרות מציג את הכפתור', await p.locator('text=העלאת סרטונים מהגלריה').count() === 1);
  await shot(p, 'video-card');

  console.log('=== שיוך ===');
  const vid = Buffer.alloc(2000, 1), f = (name, buf) => ({ name, mimeType: 'video/mp4', buffer: buf || vid });
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('text=העלאת סרטונים מהגלריה')]);
  t('אפשר לבחור כמה קבצים', fc.isMultiple());
  await fc.setFiles([f('IMG_1.MOV'), f('34 מתיחת יונה.mp4'), f('IMG_3.MOV'), f('IMG_4.MOV')]);
  await p.waitForSelector('#vidBatch video');
  t('קובץ עם שם תרגיל שויך לבד', await p.locator('#vidBatch input.f').nth(1).inputValue() === 'מתיחת יונה');
  t('מוצגת אזהרת החלפה', await p.locator('text=יחליף את הסרטון הקיים').count() === 1);
  await p.locator('[data-chips="0"] button', { hasText: 'שכיבות סמיכה' }).first().click();
  await p.locator('#vidBatch input.f').nth(2).fill('חתול');
  await p.locator('[data-chips="2"] button', { hasText: 'חתול-פרה' }).first().click();
  t('שלושה מוכנים, אחד בלי תרגיל', /העלאת 3 סרטונים/.test(await p.innerText('#vidBatchGo')) && /1 בלי תרגיל/.test(await p.innerText('#vidBatchGo')), await p.innerText('#vidBatchGo'));
  await shot(p, 'video-batch');
  t('המסך לא רחב מהטלפון', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  await p.locator('#vidBatch input.f').nth(3).fill('חתול-פרה');
  await p.click('#vidBatchGo .btn >> nth=0');
  t('שניים לאותו תרגיל — לא מעלה כלום', (await p.evaluate(() => window.__up.length)) === 0);
  await p.locator('#vidBatch input.f').nth(3).fill('משהו שלא קיים');

  console.log('=== העלאה ===');
  await p.evaluate(() => { window.__fail = 'IMG_3.MOV'; });
  await p.click('#vidBatchGo .btn >> nth=0');
  await p.waitForFunction(() => /העלאת סרטון אחד/.test(document.getElementById('vidBatchGo').innerText));
  let r = await p.evaluate(() => ({ up: __up, rm: __rm, k: Object.keys(S.settings.exVideos).sort(), y: S.settings.exVideos['מתיחת יונה'].path }));
  t('שני קבצים עלו, הכושל לא עצר', r.up.length === 2 && r.k.length === 2 && !r.k.includes('חתול-פרה'), r);
  t('הסרטון שהוחלף נמחק מהשרת', r.rm.join() === 'u1/all/old.mp4' && r.y !== 'u1/all/old.mp4', r);
  await p.evaluate(() => { window.__fail = ''; });
  await p.click('#vidBatchGo .btn >> nth=0');
  await p.waitForFunction(() => S.settings.exVideos['חתול-פרה']);
  t('ניסיון חוזר עובד ולא מעלה כפול', (await p.evaluate(() => __up.length)) === 3);
  t('סרטון בלי תרגיל לא עלה', !(await p.evaluate(() => __up.includes('IMG_4.MOV'))));

  /* דפדפן שלא יודע להקטין: קובץ גדול נחסם, כמו קודם */
  await p.reload(); await p.waitForFunction(() => typeof vDash === 'function' && window.EBVideo && window.EBVideoPrep && window.EBEx, null, { timeout: 30000 });
  const big = await p.evaluate(async () => { EBVideoPrep.supported = async () => false; const x = new File(['a'], 'big.mov', { type: 'video/quicktime' }); Object.defineProperty(x, 'size', { value: 60 * 1048576 });
    EBVideo.openBatch([x]); await new Promise(r => setTimeout(r, 50)); return document.getElementById('vidBatch').innerText + '|' + document.querySelector('#vidBatchGo .btn').disabled; });
  t('קובץ מעל 50MB נחסם מראש', /גדול מ-50MB/.test(big) && /\|true$/.test(big), big);
  t('אין שגיאות בדף', errs.length === 0, errs);

  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
