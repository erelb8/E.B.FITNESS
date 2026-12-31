/* הסרטונים שלי · טיוטה — מה יוצא למתאמנים ומה לא.

   בבדיקה של כל סרטוני השרת (31.12.2026) נמצאו שלושה קליפים עם אנשים זרים
   ברקע שעוד היו ברשימת הפרסום, ושמונה שרק המאמן מופיע בהם אבל לא רואים את
   התרגיל כמו שצריך (ההדמיה מכסה את הרגליים, חצי סרטון בלי תנועה, תרגיל
   אחר ממה שכתוב). נבדק כאן, בדפדפן, ברוחב טלפון:
   1. "פרסם הכול" מפרסם רק את הנקיים, ולא דורס סרטון שהמאמן העלה בעצמו.
   2. על כל כרטיס שלא יוצא כתובה הסיבה, ובראש הכרטיס יש ספירה.
   3. קליפ חסום שכבר רשום אצל המתאמנים נמחק משם כשהמסך נפתח. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + JSON.stringify(i))); };
const SHOT = process.env.EB_SHOTS || '';

const READY = ['IMG_1078', 'IMG_1615', 'IMG_0268', 'IMG_0075', 'IMG_1077', 'IMG_0094', 'A97-a', 'IMG_5096'];
const HOLD = ['IMG_0260', 'IMG_0257', '91A01D94-b', '91A01D94-a', 'IMG_1511', 'IMG_1512', 'IMG_3448-a', 'IMG_3449-a'];
const PEOPLE = ['IMG_0253', 'IMG_0084', 'IMG_0074', 'IMG_0553', 'IMG_1079', 'IMG_1081', 'IMG_5651', 'IMG_5652', 'IMG_1865-a', 'IMG_1865-b', 'A97-b', 'IMG_5093'];

(async () => {
  await new Promise(r => srv.listen(0, r));
  const BASE = 'http://localhost:' + srv.address().port;
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase\.co/, rt => rt.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
  await p.goto(BASE + '/index.html');
  await p.waitForFunction(() => typeof vDash === 'function' && window.EBAnim && EBAnim.clipsPublish, null, { timeout: 30000 });

  await p.evaluate(({ READY, HOLD, PEOPLE }) => {
    if (window.EBSync) { EBSync.enabled = () => false; EBSync.schedule = () => {}; EBSync.user = () => null; }
    window.save = () => {}; window.__toast = []; window.toast = m => window.__toast.push(m);
    const mk = src => ({ url: 'about:blank#' + src, path: 'u/clips/' + src + '.mp4', size: 2 * 1048576, at: '2026-10-03', src, exercise: 'תרגיל ' + src, name: 'תרגיל ' + src });
    /* ברשימה השמורה הסדר מעורבב: אנשים, ממתינים, נקיים */
    S.settings.coachClips = PEOPLE.concat(HOLD, READY).map(mk);
    S.settings.exVideos = {
      /* סרטון שהמאמן העלה בעצמו לשם שגם טיוטה מכוונת אליו */
      'לחיצת רגליים': { url: 'about:blank#own', path: 'u/all/own.mp4', size: 1, at: '2026-12-06' },
      /* פורסמו לפני הבדיקה: אחד עם אנשים, אחד שמחכה לתיקון */
      'לאנג׳ בסמית׳': { url: 'about:blank#IMG_0253', path: 'u/clips/IMG_0253.mp4', size: 1, at: '2026-10-03', clip: 'IMG_0253' },
      'לחיצת רגליים בישיבה': { url: 'about:blank#IMG_0260', path: 'u/clips/IMG_0260.mp4', size: 1, at: '2026-10-03', clip: 'IMG_0260' }
    };
    VIEW = 'anims'; ARG = null; render();
  }, { READY, HOLD, PEOPLE });
  await p.waitForSelector('[data-animclips] [data-clipsum]');
  await p.waitForTimeout(150);   /* הניקוי רץ ב-setTimeout אחרי הציור */

  console.log('=== הכרטיס ===');
  const card = await p.evaluate(() => {
    const box = document.querySelector('[data-animclips]');
    return { sum: box.querySelector('[data-clipsum]').textContent, why: [...box.querySelectorAll('[data-clipwhy]')].map(x => x.textContent),
      vids: box.querySelectorAll('video').length, wide: document.documentElement.scrollWidth > window.innerWidth + 1,
      order: [...box.querySelectorAll('video')].map(v => v.getAttribute('src').split('#')[1]),
      del: +(box.querySelector('button[onclick^="EBAnim.clipDelete"]').getAttribute('onclick').match(/\d+/) || [-1])[0],
      ex: Object.keys(S.settings.exVideos) };
  });
  t('הספירה בראש הכרטיס', card.sum === '8 מוכנים לפרסום · 8 מחכים לתיקון · 12 לא יפורסמו (אנשים אחרים בתמונה)', card.sum);
  t('כל 28 הטיוטות מוצגות', card.vids === 28, card.vids);
  t('לכל טיוטה שלא יוצאת כתובה סיבה', card.why.length === 20, card.why.length);
  t('סיבה של אנשים ברקע', card.why.filter(w => /^🚫 לא יפורסם: /.test(w)).length === 12, card.why);
  t('סיבה של תיקון', card.why.filter(w => /^✂️ מחכה לתיקון: /.test(w)).length === 8, card.why);
  t('הסיבה מפורטת: חצי סרטון בלי תנועה', card.why.some(w => /יותר מחצי סרטון/.test(w)), card.why);
  t('הסיבה מפורטת: שחקני כדורגל ברקע', card.why.some(w => /שחקני כדורגל/.test(w)), card.why);
  t('המסך לא רחב מהטלפון', !card.wide);
  t('הסדר בכרטיס: מוכנים, מחכים לתיקון, לא יפורסמו', JSON.stringify(card.order) === JSON.stringify(READY.concat(HOLD, PEOPLE)), card.order);
  t('כפתור המחיקה מצביע על המקום ברשימה השמורה', card.del === PEOPLE.length + HOLD.length, card.del);
  t('קליפ עם אנשים שכבר פורסם נמחק מהמתאמנים', card.ex.indexOf('לאנג׳ בסמית׳') < 0, card.ex);
  t('קליפ שמחכה לתיקון ופורסם נמחק מהמתאמנים', card.ex.indexOf('לחיצת רגליים בישיבה') < 0, card.ex);
  t('סרטון שהמאמן העלה בעצמו נשאר', card.ex.indexOf('לחיצת רגליים') > -1, card.ex);
  if (SHOT) await p.screenshot({ path: path.join(SHOT, 'clips-card.png'), fullPage: true });

  console.log('=== פרסם הכול ===');
  await p.click('[data-animclips] button[onclick="EBAnim.clipsPublish()"]');
  const pub = await p.evaluate(() => {
    const m = S.settings.exVideos, by = {};
    Object.keys(m).forEach(k => { const s = m[k].clip || '(שלי)'; (by[s] = by[s] || []).push(k); });
    return { by, toast: window.__toast.slice(-1)[0] || '', badge: /מפורסם למתאמנים/.test(document.querySelector('[data-animclips]').textContent),
      seen: [...document.querySelectorAll('[data-animclips] span')].filter(x => /^גלוי ב-/.test(x.textContent)).length };
  });
  const srcs = Object.keys(pub.by).filter(k => k !== '(שלי)').sort();
  t('פורסמו רק שמונת הנקיים', JSON.stringify(srcs) === JSON.stringify(READY.slice().sort()), srcs);
  t('אף קליפ חסום או ממתין לא פורסם', !srcs.some(s => HOLD.concat(PEOPLE).indexOf(s) > -1), srcs);
  t('הסרטון שהמאמן העלה בעצמו לא נדרס', (pub.by['(שלי)'] || []).indexOf('לחיצת רגליים') > -1, pub.by);
  t('לחיצת רגליים במכונה קיבלה את הטיוטה', (pub.by['IMG_1615'] || []).indexOf('לחיצת רגליים במכונה') > -1, pub.by['IMG_1615']);
  t('ההודעה אומרת כמה פורסמו וכמה נשארו', /^פורסם: 13 תרגילים/.test(pub.toast) && /1 סרטונים שהעלית בעצמך נשארו/.test(pub.toast), pub.toast);
  t('הכרטיס מסמן שמפורסם', pub.badge && pub.seen === 8, pub.seen);

  console.log('=== פרסם בכל זאת (רק לקליפ שמחכה לתיקון) ===');
  const force = await p.evaluate(() => {
    window.confirm = () => true;
    const q = s => document.querySelectorAll('[data-animclips] ' + s).length, at = s => EBAnim.clips().findIndex(c => c.src === s);
    const r = { btns: q('[data-clipforce]') };
    r.people = EBAnim.clipForce(at('IMG_0074')); r.noName = EBAnim.clipForce(at('IMG_1512')); r.ready = EBAnim.clipForce(at('IMG_1078'));
    r.hold = EBAnim.clipForce(at('IMG_0257'));
    const m = S.settings.exVideos;
    r.a = m['פשיטת ברך במכונה']; r.b = m['פשיטת ברך'];
    EBAnim.clipsPublish(); r.again = S.settings.exVideos['פשיטת ברך'];
    r.purged = EBAnim.clipsPurge(); r.sum = document.querySelector('[data-clipsum]').textContent; r.btnsAfter = q('[data-clipforce]');
    r.card = [...document.querySelectorAll('[data-animclips] video')].map(v => v.parentElement.textContent).filter(x => /IMG_0257/.test(x))[0] || '';
    r.blockedForced = EBAnim.blocked(S.settings.exVideos['פשיטת ברך']); r.blockedPlain = EBAnim.blocked({ url: 'x', clip: 'IMG_0257' });
    r.peopleOk = EBAnim.blocked({ url: 'x', clip: 'IMG_0074', ok: 1 });
    return r;
  });
  t('כפתור רק על קליפים שמחכים ויש להם שם תרגיל', force.btns === 6, force.btns);
  t('קליפ עם אנשים אחרים לא מתפרסם גם כך', force.people === 0, force.people);
  t('קליפ בלי שם תרגיל לא מתפרסם', force.noName === 0 && force.ready === 0, [force.noName, force.ready]);
  t('קליפ שמחכה לתיקון מתפרסם בשני השמות שלו', force.hold === 2 && force.a && force.a.ok === 1 && force.b && force.b.clip === 'IMG_0257', force);
  t('"פרסם הכול" אחר כך לא מבטל את ההחלטה', force.again && force.again.ok === 1, force.again);
  t('הניקוי לא מוחק קליפ שהמאמן אישר', force.purged === 0, force.purged);
  t('דף המתאמן מציג קליפ שהמאמן אישר', force.blockedForced === false && force.blockedPlain === true, [force.blockedForced, force.blockedPlain]);
  t('סימון אישור לא פותח קליפ עם אנשים אחרים', force.peopleOk === true);
  t('הספירה מתעדכנת', force.sum === '9 מוכנים לפרסום · 7 מחכים לתיקון · 12 לא יפורסמו (אנשים אחרים בתמונה)', force.sum);
  t('הכרטיס מראה שהקליפ גלוי, בלי כפתור ובלי הערת תיקון', force.btnsAfter === 5 && /גלוי ב-2 שמות תרגיל/.test(force.card) && !/מחכה לתיקון/.test(force.card), force.card);

  console.log('=== דף המתאמן מסנן את שתי הרשימות ===');
  const blk = await p.evaluate(({ READY, HOLD, PEOPLE }) => ({
    ready: READY.filter(s => EBAnim.blocked({ url: 'x', clip: s })), hold: HOLD.filter(s => !EBAnim.blocked({ url: 'x', clip: s })),
    people: PEOPLE.filter(s => !EBAnim.blocked({ url: 'x', clip: s })), own: EBAnim.blocked({ url: 'x' }) }), { READY, HOLD, PEOPLE });
  t('נקי עובר', blk.ready.length === 0, blk.ready);
  t('ממתין לתיקון מסונן', blk.hold.length === 0, blk.hold);
  t('אנשים ברקע מסונן', blk.people.length === 0, blk.people);
  t('סרטון של המאמן עובר', blk.own === false);

  t('אין שגיאות בדף', errs.length === 0, errs);
  await b.close(); srv.close();
  console.log('\n' + (fail ? 'נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})();
