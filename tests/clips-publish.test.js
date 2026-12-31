/* הסרטונים שלי · טיוטה — מה יוצא למתאמנים ומה לא.

   בבדיקה של כל סרטוני השרת (31.12.2026) נמצאו שלושה קליפים עם אנשים זרים
   ברקע שעוד היו ברשימת הפרסום, ושמונה שרק המאמן מופיע בהם אבל לא רואים את
   התרגיל כמו שצריך (ההדמיה מכסה את הרגליים, חצי סרטון בלי תנועה, תרגיל
   אחר ממה שכתוב). נבדק כאן, בדפדפן, ברוחב טלפון:
   1. "פרסם הכול" מפרסם רק את הנקיים, ולא דורס סרטון שהמאמן העלה בעצמו.
   2. על כל כרטיס שלא יוצא כתובה הסיבה, ובראש הכרטיס יש ספירה.
   3. קליפ עם אנשים שכבר רשום אצל המתאמנים נמחק משם כשהמסך נפתח. קליפ שמחכה
      לתיקון נשאר רשום (דף המתאמן מסנן אותו), כדי שמכשיר עם עותק ישן לא ימחק
      אישור "פרסם בכל זאת" שניתן במכשיר אחר.
   4. קובץ מתוקן: העלאה מחדש באותו שם קובץ, או סרטון של המאמן לאותו תרגיל,
      מורידים את הערת התיקון מהכרטיס. */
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
    const cardOf = s => [...box.querySelectorAll('video')].map(v => v.parentElement).filter(x => x.textContent.indexOf(s) > -1)[0];
    return { sum: box.querySelector('[data-clipsum]').textContent, why: [...box.querySelectorAll('[data-clipwhy]')].map(x => x.textContent),
      how: [...box.querySelectorAll('[data-cliphow]')].map(x => x.textContent), fixed: [...box.querySelectorAll('[data-clipwhy]')].filter(x => /#[0-9A-Fa-f]{6}\s*(;|$)/.test((x.getAttribute('style') || '').replace(/var\([^)]*\)/g, ''))).length,
      noName: cardOf('IMG_1512').textContent, heldSeen: cardOf('IMG_0260').querySelectorAll('[data-clipseen]').length,
      heldBlocked: EBAnim.blocked(S.settings.exVideos['לחיצת רגליים בישיבה']),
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
  t('קליפ שמחכה לתיקון ופורסם נשאר רשום, ודף המתאמן מסנן אותו', card.ex.indexOf('לחיצת רגליים בישיבה') > -1 && card.heldBlocked === true, [card.ex, card.heldBlocked]);
  t('הכרטיס שלו לא טוען שהוא גלוי למתאמנים', card.heldSeen === 0, card.heldSeen);
  t('על כל כרטיס כזה כתוב גם לאן מעלים סרטון אחר', card.how.length === 20 && card.how.every(h => /בהגדרות, בכרטיס "🎥 סרטוני ביצוע"/.test(h)), card.how);
  t('קליפ שמחכה ואין לו שם תרגיל: כתוב שהוא לא משויך', /לא משויך לתרגיל בתוכניות/.test(card.noName), card.noName);
  t('צבע ההערות בא מערכת הנושא ולא קבוע', card.fixed === 0, card.fixed);
  t('סרטון שהמאמן העלה בעצמו נשאר', card.ex.indexOf('לחיצת רגליים') > -1, card.ex);
  if (SHOT) await p.screenshot({ path: path.join(SHOT, 'clips-card.png'), fullPage: true });

  console.log('=== פרסם הכול ===');
  await p.click('[data-animclips] button[onclick="EBAnim.clipsPublish()"]');
  const pub = await p.evaluate(() => {
    const m = S.settings.exVideos, by = {};
    /* "פורסם" = מה שהמתאמן באמת רואה: רשומה שדף המתאמן מסנן לא נספרת */
    Object.keys(m).filter(k => !EBAnim.blocked(m[k])).forEach(k => { const s = m[k].clip || '(שלי)'; (by[s] = by[s] || []).push(k); });
    return { by, stale: EBAnim.blocked(m['לחיצת רגליים בישיבה']), toast: window.__toast.slice(-1)[0] || '', badge: /מפורסם למתאמנים/.test(document.querySelector('[data-animclips]').textContent),
      seen: document.querySelectorAll('[data-animclips] [data-clipseen]').length, sum: document.querySelector('[data-clipsum]').textContent,
      one: [...document.querySelectorAll('[data-animclips] [data-clipseen]')].filter(x => x.textContent === 'גלוי בשם תרגיל אחד').length };
  });
  const srcs = Object.keys(pub.by).filter(k => k !== '(שלי)').sort();
  t('פורסמו רק שמונת הנקיים', JSON.stringify(srcs) === JSON.stringify(READY.slice().sort()), srcs);
  t('אף קליפ חסום או ממתין לא פורסם', !srcs.some(s => HOLD.concat(PEOPLE).indexOf(s) > -1) && pub.stale === true, [srcs, pub.stale]);
  t('הסרטון שהמאמן העלה בעצמו לא נדרס', (pub.by['(שלי)'] || []).indexOf('לחיצת רגליים') > -1, pub.by);
  t('לחיצת רגליים במכונה קיבלה את הטיוטה', (pub.by['IMG_1615'] || []).indexOf('לחיצת רגליים במכונה') > -1, pub.by['IMG_1615']);
  t('ההודעה אומרת כמה פורסמו וכמה נשארו', pub.toast === 'פורסם: 13 תרגילים עם סרטון אצל המתאמנים · סרטון אחד שהעלית בעצמך נשאר', pub.toast);
  t('הכרטיס מסמן שמפורסם', pub.badge && pub.seen === 8, pub.seen);
  t('אחד נכתב כאחד: "גלוי בשם תרגיל אחד"', pub.one === 5, pub.one);
  t('הספירה מבדילה בין גלוי למוכן', pub.sum === '8 גלויים למתאמנים · 8 מחכים לתיקון · 12 לא יפורסמו (אנשים אחרים בתמונה)', pub.sum);

  console.log('=== פרסם בכל זאת (רק לקליפ שמחכה לתיקון) ===');
  const force = await p.evaluate(() => {
    window.__confirm = []; window.confirm = m => { window.__confirm.push(m); return true; };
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
    r.ask = window.__confirm.slice(); r.toasts = window.__toast.slice(-3);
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
  t('הספירה מתעדכנת', force.sum === '9 גלויים למתאמנים · 7 מחכים לתיקון · 12 לא יפורסמו (אנשים אחרים בתמונה)', force.sum);
  t('השאלה אומרת שמדובר בסרטון, עם הסיבה', force.ask.length === 1 && /^לפרסם למתאמנים את הסרטון "/.test(force.ask[0]) && /ההדמיה מכסה/.test(force.ask[0]), force.ask);
  t('הכרטיס מראה שהקליפ גלוי, בלי כפתור ובלי הערת תיקון', force.btnsAfter === 5 && /גלוי ב-2 שמות תרגיל/.test(force.card) && !/מחכה לתיקון/.test(force.card), force.card);

  console.log('=== סרטון מתוקן ===');
  const redo = await p.evaluate(async () => {
    /* העלאה מדומה: בלי שרת, עם נתיב חדש לכל קובץ */
    const store = { removed: [] };
    EBSync.user = () => ({ id: 'u' });
    EBSync.client = () => ({ storage: { from: b => ({
      upload: async () => ({ data: {}, error: null }), createSignedUrl: async () => ({ error: 1 }),
      remove: async ps => { store.removed.push(b + ':' + ps.join(',')); return {}; } }) } });
    let n = 0; EBVideo.upload = async f => ({ url: 'about:blank#new' + (++n), path: 'u/clips/new' + n + '.mp4', size: f.size, at: '2026-12-31' });
    const file = (name, size) => new File([new Uint8Array(size)], name, { type: 'video/mp4' });
    const sum = () => document.querySelector('[data-clipsum]').textContent, at = s => EBAnim.clips().find(c => c.src === s);
    const cardOf = s => [...document.querySelectorAll('[data-animclips] video')].map(v => v.parentElement).filter(x => x.textContent.indexOf(s) > -1)[0].textContent;
    const r = {};
    /* קובץ אחר באותו שם של קליפ שמחכה לתיקון */
    await EBAnim.clipsAdd({ files: [file('IMG_0260.mp4', 1234)], value: '' });
    r.redo = at('IMG_0260').redo; r.oldGone = !S.settings.exVideos['לחיצת רגליים בישיבה']; r.toast = window.__toast.slice(-1)[0];
    r.card = cardOf('IMG_0260'); r.sum = sum(); r.removed = store.removed.slice();
    EBAnim.clipsPublish();
    r.pub = S.settings.exVideos['לחיצת רגליים בישיבה']; r.pubBlocked = EBAnim.blocked(r.pub); r.sum2 = sum();
    /* אותו קובץ בדיוק (אותו גודל) לא נחשב תיקון */
    await EBAnim.clipsAdd({ files: [file('IMG_3448-a.mp4', 2 * 1048576)], value: '' });
    r.same = !!at('IMG_3448-a').redo; r.sameCard = cardOf('IMG_3448-a');
    /* קליפ עם אנשים אחרים נשאר חסום גם אחרי העלאה מחדש */
    await EBAnim.clipsAdd({ files: [file('IMG_0074.mp4', 999)], value: '' });
    r.people = !!at('IMG_0074').redo; r.peopleCard = cardOf('IMG_0074'); EBAnim.clipsPublish();
    r.peoplePub = Object.keys(S.settings.exVideos).filter(k => S.settings.exVideos[k].clip === 'IMG_0074');
    /* המאמן העלה בעצמו סרטון לתרגיל של קליפ שמחכה: אין מה לתקן */
    S.settings.exVideos['תולעת מדידה'] = { url: 'about:blank#mine', path: 'u/all/mine.mp4', size: 1, at: '2026-12-31' };
    EBAnim.clipsPublish();
    r.own = cardOf('IMG_3449-a'); r.ownKept = S.settings.exVideos['תולעת מדידה'].path; r.sum3 = sum();
    r.ownForce = EBAnim.clipForce(EBAnim.clips().findIndex(c => c.src === 'IMG_3449-a'));
    return r;
  });
  t('קובץ אחר באותו שם נחשב הגרסה המתוקנת', redo.redo === 1 && !/מחכה לתיקון/.test(redo.card), redo.card);
  t('מה שפורסם מהקובץ הישן יורד, וההודעה אומרת מה לעשות', redo.oldGone && /המתאמנים יראו את החדש אחרי "פרסם הכול"/.test(redo.toast), redo.toast);
  t('הקובץ הישן נמחק מהאחסון', redo.removed.indexOf('videos:u/clips/IMG_0260.mp4') > -1, redo.removed);
  t('הספירה: אחד מוכן לפרסום, בלשון יחיד', redo.sum === '9 גלויים למתאמנים · סרטון אחד מוכן לפרסום · 6 מחכים לתיקון · 12 לא יפורסמו (אנשים אחרים בתמונה)', redo.sum);
  t('"פרסם הכול" מפרסם את המתוקן, ודף המתאמן מציג אותו', redo.pub && redo.pub.path === 'u/clips/new1.mp4' && redo.pubBlocked === false, redo.pub);
  t('הספירה אחרי הפרסום', redo.sum2 === '10 גלויים למתאמנים · 6 מחכים לתיקון · 12 לא יפורסמו (אנשים אחרים בתמונה)', redo.sum2);
  t('אותו קובץ בדיוק לא נחשב תיקון', redo.same === false && /מחכה לתיקון/.test(redo.sameCard), redo.sameCard);
  t('קליפ עם אנשים אחרים נשאר חסום גם אחרי העלאה מחדש', redo.people === false && /לא יפורסם/.test(redo.peopleCard) && redo.peoplePub.length === 0, [redo.peopleCard, redo.peoplePub]);
  t('סרטון של המאמן לאותו תרגיל: הכרטיס אומר שיש כבר סרטון, בלי הערת תיקון ובלי כפתור', /לתרגיל הזה כבר יש סרטון שהעלית בעצמך/.test(redo.own) && !/מחכה לתיקון|פרסם בכל זאת/.test(redo.own), redo.own);
  t('והסרטון של המאמן לא נדרס', redo.ownKept === 'u/all/mine.mp4' && redo.ownForce === 0, [redo.ownKept, redo.ownForce]);
  t('הספירה: לאחד כבר יש סרטון של המאמן', redo.sum3 === '10 גלויים למתאמנים · 5 מחכים לתיקון · סרטון אחד שכבר יש לו תחליף שלך · 12 לא יפורסמו (אנשים אחרים בתמונה)', redo.sum3);

  console.log('=== מחיקה והסתרה ===');
  const del = await p.evaluate(async () => {
    const r = {}, box = () => document.querySelector('[data-animclips]');
    /* המחיקה מהאחסון תקועה: הכרטיס חייב להתעדכן בלי לחכות לה */
    EBSync.client = () => ({ storage: { from: b => ({ upload: async () => ({ data: {}, error: null }), createSignedUrl: async () => ({ error: 1 }),
      remove: () => new Promise(() => {}) }) } });
    r.before = box().querySelectorAll('video').length;
    EBAnim.clipDelete(EBAnim.clips().findIndex(c => c.src === 'IMG_1512'));
    await new Promise(z => setTimeout(z, 80));
    r.after = box().querySelectorAll('video').length;
    r.maxIdx = Math.max(...[...box().querySelectorAll('button[onclick^="EBAnim.clipDelete"]')].map(x => +x.getAttribute('onclick').match(/\d+/)[0]));
    r.len = EBAnim.clips().length;
    window.__confirm = [];
    r.hidden = EBAnim.clipsUnpublish();
    r.ask = window.__confirm.slice(-1)[0] || ''; r.left = Object.keys(S.settings.exVideos).filter(k => S.settings.exVideos[k].clip);
    r.own = Object.keys(S.settings.exVideos).sort(); r.sum = document.querySelector('[data-clipsum]').textContent;
    window.__confirm = []; EBAnim.clipsPublish(); EBAnim.clipsUnpublish(); r.ask2 = window.__confirm.slice(-1)[0] || '';
    /* יחיד בהודעה: קליפ עם שם תרגיל אחד */
    EBAnim.clipForce(EBAnim.clips().findIndex(c => c.src === '91A01D94-b')); r.toast1 = window.__toast.slice(-1)[0];
    /* מכשיר מחובר שעוד לא סיים סנכרון בפתיחה הזו: לא מוחקים מעותק שאולי ישן */
    S.settings.exVideos['בדיקה'] = { url: 'about:blank#p', path: 'u/clips/p.mp4', clip: 'IMG_0553' };
    EBSync.enabled = () => true; EBSync.status = () => ({ state: 'ok' });
    localStorage.setItem('ebfit_sync_at', new Date(Date.now() - 86400000).toISOString());
    r.stale = EBAnim.clipsPurge(); r.staleKept = !!S.settings.exVideos['בדיקה'];
    EBSync.status = () => ({ state: 'sync' }); localStorage.setItem('ebfit_sync_at', new Date().toISOString());
    r.running = EBAnim.clipsPurge();
    EBSync.status = () => ({ state: 'ok' });
    r.synced = EBAnim.clipsPurge(); r.syncedGone = !S.settings.exVideos['בדיקה'];
    return r;
  });
  t('הכרטיס מתעדכן מיד אחרי מחיקה, בלי לחכות לאחסון', del.before === 28 && del.after === 27 && del.len === 27 && del.maxIdx === 26, del);
  t('ההסתרה מזהירה שאישור "פרסם בכל זאת" מתבטל', /יחכה שוב לאישור/.test(del.ask), del.ask);
  t('ההסתרה מורידה את כל הטיוטות ומשאירה את הסרטונים של המאמן', del.hidden > 0 && del.left.length === 0 && JSON.stringify(del.own) === JSON.stringify(['לחיצת רגליים', 'תולעת מדידה']), del);
  t('אחרי ההסתרה הקליפ שאושר מחכה שוב, והמתוקן נשאר מוכן', del.sum === '9 מוכנים לפרסום · 5 מחכים לתיקון · סרטון אחד שכבר יש לו תחליף שלך · 12 לא יפורסמו (אנשים אחרים בתמונה)', del.sum);
  t('בלי אישור כזה אין אזהרה מיותרת', del.ask2 !== '' && !/יחכה שוב לאישור/.test(del.ask2), del.ask2);
  t('יחיד בהודעת הפרסום', del.toast1 === 'פורסם: תרגיל אחד', del.toast1);
  t('לפני סנכרון שהושלם בפתיחה הזו לא מוחקים מהעותק שבמכשיר', del.stale === 0 && del.staleKept && del.running === 0, [del.stale, del.staleKept, del.running]);
  t('אחרי סנכרון שהושלם הקליפ עם האנשים נמחק', del.synced === 1 && del.syncedGone, [del.synced, del.syncedGone]);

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
