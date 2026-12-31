/* סרטון הביצוע פתוח בתוך כרטיס התרגיל (דצמבר 2026, "שבכל תרגיל בדף מתאמן יהיה
   בבירור כבר פתוח סרטון של התרגיל"). עד אז הוא הסתתר מאחורי כפתור קטן.
   הקבצים ב-tests/fixtures הם תבנית בדיקה של ffmpeg, לא צילום. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.webm': 'video/webm' };
const hits = {};
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0].split('#')[0]); const f = path.join(ROOT, u);
  if (/\.webm$/.test(u)) hits[u] = (hits[u] || 0) + 1;
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream', 'Content-Length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + i)); };
const ex = (name, extra) => Object.assign({ name: name, sets: '3', reps: '10', rest: '60' }, extra || {});

async function open(b, w, D, vids, noAnim) {
  const c = await b.newContext({ viewport: { width: w, height: 760 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  /* רשת חלשה: קובץ ההדמיות (ובו רשימת הסרטונים החסומים) לא נטען */
  if (noAnim) await p.route(/\/anim\.js/, rt => rt.abort());
  await p.route(/supabase\.co/, rt => {
    const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null';
    if (fn === 'trainee_program') body = JSON.stringify([D]);
    if (fn === 'trainee_videos') body = JSON.stringify(vids);
    if (fn === 'trainee_extras') body = JSON.stringify([{ logs: [], weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } } }]);
    if (fn === 'trainee_save_state') body = 'true';
    rt.fulfill({ status: 200, contentType: 'application/json', body });
  });
  await p.goto('http://localhost:' + srv.address().port + '/t.html#tok-vid' + w);
  await p.waitForSelector('.category-tile'); await p.waitForTimeout(1200);
  await p.tap('[data-category="workout"].category-tile'); await p.waitForSelector('#categoryModal .dayc.on .ex'); await p.waitForTimeout(900);
  return { c, p, errs };
}
const cards = p => p.evaluate(() => [...document.querySelectorAll('#categoryModal .dayc.on .ex')].map(e => {
  const b = e.querySelector('.ex-vid'), v = b && b.querySelector('video'), r = b && b.getBoundingClientRect(), cr = e.getBoundingClientRect();
  const inf = e.querySelector('.ex-info');
  const nm = e.querySelector('.nm').getBoundingClientRect();
  return { name: e.querySelector('.nm').innerText, box: !!b, video: !!v, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0, cardW: Math.round(cr.width),
    wide: !!(b && b.classList.contains('wide')), off: !!(b && b.classList.contains('off')), src: v ? (v.getAttribute('src') || '') : '', paused: v ? v.paused : null,
    muted: v ? v.muted : null, loop: v ? v.loop : null, inline: v ? v.playsInline : null, ready: v ? v.readyState : 0, nmW: Math.round(nm.width), infW: inf ? Math.round(inf.getBoundingClientRect().width) : 0,
    btn: !!e.querySelector('.ex-watch [data-watch="run"]'), anim: !!e.querySelector('.ex-watch [data-watch="anim"]'),
    pair: (() => { const a = e.querySelector('[data-watch="run"]'), z = e.querySelector('[data-watch="anim"]'); if (!a || !z) return null;
      const ra = a.getBoundingClientRect(), rz = z.getBoundingClientRect(); return { same: Math.abs(ra.top - rz.top) < 2, fit: a.scrollWidth <= a.clientWidth + 1 && z.scrollWidth <= z.clientWidth + 1, aw: Math.round(ra.width), zw: Math.round(rz.width), ta: a.innerText, tz: z.innerText }; })(),
    top: r ? Math.round(r.top) : 0 };
}));

(async () => {
  await new Promise(r => srv.listen(0, r));
  const base = 'http://localhost:' + srv.address().port + '/tests/fixtures/';
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const names = ['סקוואט', 'לחיצת חזה במוט', 'מתח', 'פלאנק', 'כפיפות מרפק עם משקולות יד בישיבה על ספסל', 'דדליפט', 'לחיצת כתפיים', 'חתירה', 'פשיטת מרפקים בפולי'];
  const D = { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} },
    program: { days: [{ name: 'יום A', exercises: names.map((n, i) => ex(n, i === 3 ? { video: { url: base + 'clip-landscape.webm?own=1' } } : null)) }] },
    meals: [], meals_self: [], exercises_self: [], files: [] };
  const V = {};
  V['סקוואט'] = { url: base + 'clip-portrait.webm?a=1' };
  V['לחיצת חזה במוט'] = { url: base + 'clip-landscape.webm?a=2' };
  V['פלאנק'] = { url: base + 'clip-portrait.webm?general=1' };
  /* קליפ מהמכון שפורסם מהטיוטה: רשום עם clip, ומגיע עם רעש המכון */
  V['כפיפות מרפק עם משקולות יד בישיבה על ספסל'] = { url: base + 'clip-portrait.webm?a=3', clip: 'IMG_TEST' };
  V['דדליפט'] = { url: base + 'missing.webm' };
  V['פשיטת מרפקים בפולי'] = { url: base + 'clip-portrait.webm?last=1' };

  for (const w of [390, 320]) {
    console.log('=== רוחב ' + w + ' ===');
    const { c, p, errs } = await open(b, w, D, V);
    let k = await cards(p);
    t('סרטון שרחוק מהמסך עוד לא נטען', k[8].box && !k[8].src && k[8].top > 760 + 300, JSON.stringify(k[8]));
    /* עוברים על הכרטיסים עד לפני האחרון, כדי שכל אחד מהם ייטען, וחוזרים לראש */
    for (let j = 1; j <= 6; j++) { await p.evaluate(q => document.querySelectorAll('#categoryModal .dayc.on .ex')[q].scrollIntoView({ block: 'center' }), j); await p.waitForTimeout(450); }
    await p.evaluate(() => document.querySelector('#categoryModal .dayc.on .ex').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
    k = await cards(p);
    t('תרגיל עם סרטון: הסרטון כבר בתוך הכרטיס, ועוד כפתור "צפייה בביצוע"', k[0].box && k[0].video && k[0].btn, JSON.stringify(k[0]));
    t('"צפייה בביצוע" ו"צפייה בהדמיה" זה לצד זה, בשורה אחת', k[0].pair && k[0].pair.same && k[0].pair.fit && k[0].pair.aw >= 85 && k[0].pair.zw >= 85
      && /צפייה בביצוע/.test(k[0].pair.ta) && /צפייה בהדמיה/.test(k[0].pair.tz), JSON.stringify(k[0].pair));
    t('תרגיל בלי סרטון: רק "צפייה בהדמיה"', !k[2].btn && k[2].anim, JSON.stringify(k[2]));
    t('אין כניסה לספריית ההדמיות מהאימון', await p.evaluate(() => !document.querySelector('[onclick*="openLibrary"]') && !/ספריית הדמיות/.test(document.getElementById('categoryModal').innerText)));
    t('הסרטון נראה: לפחות 90 פיקסלים רוחב ו-160 גובה', k[0].w >= 90 && k[0].h >= 160, k[0].w + 'x' + k[0].h);
    t('נטען רק פריים ראשון, מושתק, בלולאה ובתוך הדף', /#t=0\.1$/.test(k[0].src) && k[0].muted && k[0].loop && k[0].inline && k[0].paused && k[0].ready >= 1, JSON.stringify(k[0]));
    t('ליד סרטון לאורך נשאר מקום להערות ולכפתור המנוחה', k[0].infW >= 70, k[0].infW);
    t('צילום לרוחב נפרש לכל רוחב הכרטיס, מתחת לשם', k[1].wide && k[1].w > k[1].cardW * 0.8 && !k[0].wide, JSON.stringify(k[1]));
    t('תרגיל בלי סרטון נשאר בלי תיבה', !k[2].box, JSON.stringify(k[2]));
    t('סרטון אישי גובר על הכללי', /own=1/.test(k[3].src), k[3].src);
    t('שם התרגיל נשאר ברוחב מלא, מעל הסרטון', k[4].nmW >= k[4].cardW * 0.6, k[4].nmW + ' / ' + k[4].cardW);
    t('קובץ שלא נמצא: התיבה מוסתרת', k[5].box && k[5].off && k[5].w === 0, JSON.stringify(k[5]));
    t('אין גלילה לצדדים', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#categoryModal .ex')].every(e => e.scrollWidth <= e.clientWidth + 1)));

    await p.tap('#categoryModal .dayc.on .ex >> nth=0 >> .ex-vid'); await p.waitForTimeout(500);
    k = await cards(p);
    t('נגיעה מנגנת במקום', k[0].paused === false && await p.evaluate(() => document.querySelector('#categoryModal .ex-vid').classList.contains('playing')), JSON.stringify(k[0]));
    await p.evaluate(() => { document.querySelector('#categoryModal .ex-vid video').__mark = 'same'; });
    await p.tap('#categoryModal .dayc.on .ex >> nth=1 >> .ex-vid'); await p.waitForTimeout(500);
    k = await cards(p);
    t('סרטון שני עוצר את הראשון', k[0].paused === true && k[1].paused === false, JSON.stringify([k[0].paused, k[1].paused]));
    await p.tap('#categoryModal .dayc.on .ex >> nth=1 >> .ex-vid'); await p.waitForTimeout(300);
    t('נגיעה נוספת עוצרת', (await cards(p))[1].paused === true);
    t('סימון סט לא נוגע בסרטון', await p.evaluate(async () => { const e = document.querySelector('#categoryModal .dayc.on .ex'); e.querySelector('[data-sok]').click();
      await new Promise(r => setTimeout(r, 300)); const v = document.querySelector('#categoryModal .dayc.on .ex .ex-vid video'); return !!v && v.__mark === 'same'; }));

    await p.tap('#categoryModal .dayc.on .ex >> nth=0 >> .ex-vid'); await p.waitForTimeout(300);
    await p.tap('#categoryModal .dayc.on .ex >> nth=0 >> .ex-vid .xp'); await p.waitForTimeout(400);
    const big = await p.evaluate(() => { const m = document.getElementById('vidModal'), v = m && m.querySelector('video');
      return { open: !!m, controls: !!(v && v.controls), title: m ? m.querySelector('h2').innerText : '', inlinePaused: document.querySelector('#categoryModal .ex-vid video').paused }; });
    t('הכפתור בפינה פותח את הסרטון גדול, עם פקדים, והקטן נעצר', big.open && big.controls && big.title === 'סקוואט' && big.inlinePaused, JSON.stringify(big));
    await p.evaluate(() => __vidClose()); await p.waitForTimeout(200);
    await p.tap('#categoryModal .dayc.on .ex >> nth=1 >> [data-watch="run"]'); await p.waitForTimeout(400);
    const run = await p.evaluate(() => { const m = document.getElementById('vidModal'), v = m && m.querySelector('video');
      return { open: !!m, controls: !!(v && v.controls), muted: v ? v.muted : null, loop: v ? v.loop : null, title: m ? m.querySelector('h2').innerText : '' }; });
    t('"צפייה בביצוע" פותח את הסרטון של התרגיל גדול, עם קול ובלולאה', run.open && run.controls && run.muted === false && run.title === 'לחיצת חזה במוט' && run.loop === true, JSON.stringify(run));
    await p.evaluate(() => __vidClose()); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelectorAll('#categoryModal .dayc.on .ex')[4].querySelector('[data-watch="run"]').click()); await p.waitForTimeout(400);
    const gym = await p.evaluate(() => { const m = document.getElementById('vidModal'), v = m && m.querySelector('video');
      return { open: !!m, controls: !!(v && v.controls), muted: v ? v.muted : null, loop: v ? v.loop : null }; });
    t('קליפ מהמכון (clip) נפתח גדול ומושתק, עם פקדים להדלקת הקול', gym.open && gym.controls && gym.muted === true && gym.loop === true, JSON.stringify(gym));
    await p.evaluate(() => __vidClose()); await p.waitForTimeout(200);
    await p.tap('#categoryModal .dayc.on .ex >> nth=1 >> [data-watch="run"]'); await p.waitForTimeout(400);
    /* הסרטון בלולאה ועם קול: נעילת הטלפון עוצרת אותו, ו"חזור" סוגר אותו ולא את האימון */
    const hid = await p.evaluate(async () => { const v = document.querySelector('#vidModal video'); v.muted = true; try { await v.play(); } catch (er) {}
      const was = !v.paused; Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; return { was, paused: v.paused }; });
    t('נעילת הטלפון עוצרת את הסרטון הגדול', hid.was && hid.paused, JSON.stringify(hid));
    await p.evaluate(() => history.back()); await p.waitForTimeout(500);
    const back = await p.evaluate(() => ({ vid: !!document.getElementById('vidModal'), cat: !!document.getElementById('categoryModal') }));
    t('"חזור" סוגר את הסרטון הגדול והאימון נשאר פתוח', !back.vid && back.cat, JSON.stringify(back));
    await p.evaluate(() => history.back()); await p.waitForTimeout(500);
    t('"חזור" שני סוגר את האימון', await p.evaluate(() => !document.getElementById('categoryModal')));
    await p.tap('[data-category="workout"].category-tile'); await p.waitForSelector('#categoryModal .dayc.on .ex'); await p.waitForTimeout(600);
    await p.tap('#categoryModal .dayc.on .ex >> nth=0 >> [data-watch="anim"]'); await p.waitForTimeout(500);
    t('"צפייה בהדמיה" פותח את ההדמיה של אותו תרגיל', await p.evaluate(() => { const m = document.getElementById('ebAnimModal');
      return !!m && !!m.querySelector('canvas[data-anim="סקוואט"]'); }));
    await p.evaluate(() => EBAnim.close()); await p.waitForTimeout(200);

    /* סגירה ופתיחה של האימון מציירות את הכרטיסים מחדש */
    await p.evaluate(() => document.querySelector('[data-category-close]').click()); await p.waitForTimeout(400);
    const before = hits['/tests/fixtures/clip-portrait.webm'] || 0;
    await p.tap('[data-category="workout"].category-tile'); await p.waitForSelector('#categoryModal .dayc.on .ex .ex-vid video'); await p.waitForTimeout(500);
    t('ציור מחדש מחזיר את אותו אלמנט וידאו, בלי טעינה נוספת', await p.evaluate(() => document.querySelector('#categoryModal .ex-vid video').__mark === 'same')
      && (hits['/tests/fixtures/clip-portrait.webm'] || 0) === before, before + ' → ' + hits['/tests/fixtures/clip-portrait.webm']);

    await p.evaluate(() => { const l = [...document.querySelectorAll('#categoryModal .dayc.on .ex')].pop(); l.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(900);
    k = await cards(p);
    t('גלילה אליו טוענת אותו', /last=1/.test(k[8].src) && k[8].ready >= 1, JSON.stringify(k[8]));
    t('אין שגיאות (' + w + ')', !errs.length, errs.join(' | '));
    await c.close();
  }

  console.log('=== בלי סרטונים בכלל ===');
  const { c, p, errs } = await open(b, 390, D0(D), {});
  const k = await cards(p);
  t('בלי סרטונים שום כרטיס לא מקבל תיבה', k.every(x => !x.box), JSON.stringify(k.map(x => x.box)));
  t('בלי סרטונים: אין "צפייה בביצוע", ו"צפייה בהדמיה" נשאר', k.every(x => !x.btn) && k.filter(x => x.anim).length >= 6, JSON.stringify(k.map(x => [x.btn, x.anim])));
  t('אין שגיאות', !errs.length, errs.join(' | '));
  await c.close();

  /* סרטוני טיוטה שרשומים אצל המאמן: מה מהם המתאמן רואה. הבדיקה של 31.12.2026 סימנה קליפים עם אנשים
     אחרים בתמונה (לא יוצאים לעולם) וקליפים שמחכים לתיקון (יוצאים רק אם המאמן אישר, ok). */
  console.log('=== סרטוני טיוטה: מה המתאמן רואה ===');
  const DN = ['מתח L-sit', 'לחיצת רגליים בישיבה', 'פשיטת ברך', 'סקוואט', 'כפיפת מרפקים במוט EZ'];
  const D2 = JSON.parse(JSON.stringify(D)); D2.program.days[0].exercises = DN.map(n => ex(n));
  const V2 = {};
  V2['מתח L-sit'] = { url: base + 'clip-portrait.webm?people=1', clip: 'IMG_0074', ok: 1 };      /* אנשים אחרים: גם עם סימון אישור */
  V2['לחיצת רגליים בישיבה'] = { url: base + 'clip-portrait.webm?hold=1', clip: 'IMG_0260' };   /* מחכה לתיקון, בלי אישור */
  V2['פשיטת ברך'] = { url: base + 'clip-portrait.webm?forced=1', clip: 'IMG_0257', ok: 1 };    /* מחכה לתיקון, המאמן אישר */
  V2['סקוואט'] = { url: base + 'clip-portrait.webm?own=2' };                                   /* סרטון של המאמן */
  V2['כפיפת מרפקים במוט EZ'] = { url: base + 'clip-portrait.webm?ready=1', clip: 'IMG_5096' }; /* טיוטה נקייה */
  const seen = async (noAnim) => { const o = await open(b, 390, D2, V2, noAnim); const kk = await cards(o.p); const e2 = o.errs.slice(); await o.c.close();
    return { box: kk.map(x => x.box), btn: kk.map(x => x.btn), names: kk.map(x => x.name), errs: e2 }; };
  const s1 = await seen(false);
  t('קליפ עם אנשים אחרים לא מוצג, גם אם הרשומה מסומנת כמאושרת', !s1.box[0] && !s1.btn[0], JSON.stringify(s1));
  t('קליפ שמחכה לתיקון לא מוצג', !s1.box[1] && !s1.btn[1], JSON.stringify(s1));
  t('קליפ שמחכה לתיקון והמאמן אישר מוצג', s1.box[2] && s1.btn[2], JSON.stringify(s1));
  t('סרטון של המאמן וטיוטה נקייה מוצגים', s1.box[3] && s1.btn[3] && s1.box[4] && s1.btn[4], JSON.stringify(s1));
  t('אין שגיאות (טיוטות)', !s1.errs.length, s1.errs.join(' | '));
  const s2 = await seen(true);
  t('בלי קובץ ההדמיות: אף סרטון טיוטה לא מוצג', !s2.box[0] && !s2.box[1] && !s2.box[2] && !s2.box[4] && !s2.btn[0] && !s2.btn[1] && !s2.btn[2] && !s2.btn[4], JSON.stringify(s2));
  t('בלי קובץ ההדמיות: הסרטון של המאמן עדיין מוצג', s2.box[3] && s2.btn[3], JSON.stringify(s2));

  await b.close(); srv.close();
  console.log('\n' + (fail ? '✗ ' : '✓ ') + 'סרטון פתוח בכרטיס התרגיל: ' + pass + ' עברו' + (fail ? ', ' + fail + ' נכשלו' : ''));
  process.exit(fail ? 1 : 0);
})();
function D0(D) { const d = JSON.parse(JSON.stringify(D)); d.program.days[0].exercises.forEach(e => delete e.video); return d; }
