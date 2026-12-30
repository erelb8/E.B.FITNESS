/* הכנת סרטון לפני העלאה: חיתוך, הקטנה והורדת הקול בדפדפן, ושיוך אוטומטי של
   הסרטונים המוכנים של אראל לפי שם הקובץ. סרטון המקור נוצר כאן בדפדפן, בלי
   קובץ חיצוני. מה חשוב: הקובץ שיוצא נפתח ומתנגן, החיתוך במקום הנכון, סרטון
   עם אנשים אחרים בפריים לא עולה, וכל שם במפה הוא תרגיל אמיתי בספרייה. */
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
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase\.co/, rt => rt.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
  await p.goto('http://localhost:' + srv.address().port + '/index.html');
  await p.waitForFunction(() => typeof vDash === 'function' && window.EBVideo && window.EBVideoPrep && window.EBEx && window.EBAnim, null, { timeout: 30000 });

  console.log('=== מפת הסרטונים המוכנים ===');
  const m = await p.evaluate(() => {
    const bad = [], n = Object.keys(EBVideo.FILES);
    n.forEach(k => { const v = EBVideo.FILES[k]; if (v[0] === '!') return;
      v.split('|').forEach(x => { const e = EBEx.byName(x); if (!e || e.n !== x || !e.note) bad.push(k + ' → ' + x); }); });
    const i = EBVideo.fileInfo;
    return { bad, n: n.length, a: i('01 ירידה לברכיים ועלייה.mp4'), b: i('12_מגבים בישיבה (1).mp4'), nfd: i('14 90-90 עם סיבוב גוף.mp4'),
      own: i('13 מעברי 90-90 בישיבה.mp4'), other: i('clip-02-smith-squat.mp4'), dup: i('05 מתיחת המסטרינג בכריעה, מהצד.mp4'),
      two: i('11 קוזאק סקוואט.mp4'), none: i('IMG_1234.MOV'), hand: n.filter(k => /ידיים על קיר|handstand/i.test(k + EBVideo.FILES[k])) };
  });
  t('כל שם במפה הוא תרגיל בספרייה, עם הסבר', !m.bad.length && m.n > 60, m.bad);
  t('מספר בתחילת השם לא מפריע', m.a && m.a.name === 'ירידה לברכיים ועלייה', m.a);
  t('קו תחתון ו-(1) של הורדה כפולה', m.b && m.b.name === 'מגבי שמשה לירכיים', m.b);
  t('90-90 לא נחתך כמספר סידורי', m.nfd && m.nfd.name === '90-90 עם סיבוב גוף' && m.own.name === '90-90 סיבובי אגן', [m.nfd, m.own]);
  t('אנשים אחרים בפריים — לא עולה', m.other && !m.other.name && /אנשים אחרים/.test(m.other.skip), m.other);
  t('זווית נוספת — לא עולה', m.dup && !m.dup.name && !!m.dup.skip, m.dup);
  t('אותה תנועה בשני תרגילים', m.two.name === 'עמידת קוזאק דינמית' && m.two.also.join() === 'סקוואט קוזאק', m.two);
  t('קובץ לא מוכר נשאר לבחירה', m.none === null, m.none);
  t('אין עמידת ידיים', !m.hand.length, m.hand);
  const h = await p.evaluate(() => ({ s: EBEx.search('עמידת ידיים').map(x => x.n), all: EBEx.ALL.some(x => x.n === 'עמידת ידיים על קיר'), by: !!EBEx.byName('עמידת ידיים על קיר'), id: EBEx.byId('e295').n }));
  t('עמידת ידיים לא מוצגת בספרייה, ותוכנית ישנה לא נשברת', !h.all && !h.s.includes('עמידת ידיים על קיר') && h.by && h.id === 'עמידת ידיים על קיר', h);

  console.log('=== מידות ===');
  const f = await p.evaluate(() => [EBVideoPrep._fit(1080, 1920), EBVideoPrep._fit(3840, 2160), EBVideoPrep._fit(480, 640), EBVideoPrep._fit(607, 1081)]);
  t('הצד הקצר עד 720, מספרים זוגיים, בלי הגדלה', f[0].w === 720 && f[0].h === 1280 && f[1].w === 1280 && f[1].h === 720 && f[2].w === 480 && f[2].h === 640 && f[3].w % 2 === 0 && f[3].h % 2 === 0, f);

  if (!(await p.evaluate(() => EBVideoPrep.supported()))) {
    console.log('— הדפדפן כאן לא יודע לקודד H.264, בדיקות החיתוך דולגו');
  } else {
    console.log('=== חיתוך והקטנה ===');
    /* מקור של 4 שניות: שנייה אדומה, שנייה ירוקה, שתי שניות כחולות. 1080×1920 */
    const r = await p.evaluate(async () => {
      const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
      const S = []; let av = null;
      const enc = new VideoEncoder({ error: e => { throw e; }, output: (ch, md) => { if (md && md.decoderConfig && md.decoderConfig.description) av = new Uint8Array(md.decoderConfig.description);
        const d = new Uint8Array(ch.byteLength); ch.copyTo(d); S.push({ data: d, t: ch.timestamp, key: ch.type === 'key' }); } });
      enc.configure({ codec: 'avc1.640028', width: W, height: H, bitrate: 12e6, framerate: 30, avc: { format: 'avc' } });
      for (let i = 0; i < 120; i++) {
        x.fillStyle = i < 30 ? '#c00' : i < 60 ? '#0a0' : '#00c'; x.fillRect(0, 0, W, H);
        for (let k = 0; k < 400; k++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .25})`; x.fillRect(Math.random() * W, Math.random() * H, 60, 60); }
        const fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / 30) }); enc.encode(fr, { keyFrame: i % 30 === 0 }); fr.close();
        if (enc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 20));
      }
      await enc.flush();
      window.__src = new File([EBVideoPrep._mux({ w: W, h: H, avcC: av, samples: S, end: 4e6 })], 'clip.mov', { type: 'video/quicktime' });
      const look = async (blob, at) => { const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(blob);
        await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('לא נפתח')); });
        v.currentTime = at; await new Promise(ok => v.onseeked = ok);
        const q = document.createElement('canvas'); q.width = q.height = 1; const z = q.getContext('2d'); let d;
        /* כרום מודיע seeked לפעמים לפני שהפריים צויר, והקנבס יוצא שחור (0,0,0). מחכים לפריים; שחור שנשאר הוא כישלון ולא "כחול" */
        for (let k = 0; k < 40; k++) { z.drawImage(v, 0, 0, 1, 1); d = z.getImageData(0, 0, 1, 1).data; if (d[0] + d[1] + d[2] > 60) break; await new Promise(ok => setTimeout(ok, 50)); }
        return { dur: v.duration, w: v.videoWidth, h: v.videoHeight, c: d[0] + d[1] + d[2] <= 60 ? 'black' : d[0] > d[1] && d[0] > d[2] ? 'R' : d[1] > d[2] ? 'G' : 'B' }; };
      const pr = []; const all = await EBVideoPrep.prepare(window.__src, { onProgress: n => pr.push(n) });
      const cut = await EBVideoPrep.prepare(window.__src, { start: 1.2, end: 3.2 });
      const head = new TextDecoder('latin1').decode(new Uint8Array(await all.slice(0, 4000).arrayBuffer()));
      const err = async fn => { try { await fn(); return ''; } catch (e) { return e.message; } };
      return { from: window.__src.size, to: all.size, name: all.name, type: all.type, a: await look(all, 0.3), a2: await look(all, 3), c0: await look(cut, 0.2), c1: await look(cut, 1.8), pr: [pr[0], pr[pr.length - 1]],
        fast: head.indexOf('moov') > 0 && head.indexOf('moov') < (head.indexOf('mdat') + 1 || 1e9),
        junk: await err(() => EBVideoPrep.prepare(new File(['zzz'], 'a.mp4', { type: 'video/mp4' }))), empty: await err(() => EBVideoPrep.prepare(window.__src, { start: 3.9 })), left: document.querySelectorAll('body > video').length };
    });
    t('יוצא MP4 בגודל 720×1280, קטן מהמקור', r.a.w === 720 && r.a.h === 1280 && r.to < r.from && /\.mp4$/.test(r.name) && r.type === 'video/mp4', r);
    t('האורך נשמר והתוכן באותו מקום', Math.abs(r.a.dur - 4) < 0.25 && r.a.c === 'R' && r.a2.c === 'B', r);
    t('חיתוך 1.2–3.2: מתחיל בירוק ונגמר בכחול', Math.abs(r.c0.dur - 2) < 0.25 && r.c0.c === 'G' && r.c1.c === 'B', r);
    t('מתחיל להתנגן לפני שירד כולו', r.fast);
    t('ההתקדמות עולה עד הסוף', r.pr[0] < 0.2 && r.pr[1] === 1, r.pr);
    t('קובץ פגום וחיתוך ריק נדחים', !!r.junk && !!r.empty, r);
    /* לשונית מוסתרת באמצע: עוצרים וממשיכים, בלי קטע קפוא. הזזת הנגן קדימה
       מדמה את מה שכרום עושה — ממשיך לנגן בלי למסור פריימים */
    const hid = await p.evaluate(async () => {
      let h = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      const flip = x => { h = x; document.dispatchEvent(new Event('visibilitychange')); };
      let done = false; const at = [], job = EBVideoPrep.prepare(window.__src, { onProgress: n => at.push(n) }).then(f => { done = true; return f; });
      while (!at.length || at[at.length - 1] < 0.25) await new Promise(r => setTimeout(r, 20));
      flip(true); const v = document.querySelector('body > video'); await new Promise(r => setTimeout(r, 250));
      const still = v.paused, n = at.length; v.currentTime += 1; await new Promise(r => setTimeout(r, 900)); const quiet = at.length === n && !done;
      flip(false); const f = await job; delete document.hidden;
      const u = document.createElement('video'); u.muted = true; u.src = URL.createObjectURL(f); await new Promise(r => u.onloadeddata = r);
      return { still, quiet, dur: u.duration, n: at.length, max: Math.max(...at.slice(1).map((x, i) => x - at[i])) };
    });
    t('לשונית מוסתרת: ההכנה עוצרת וממשיכה בלי קטע חסר', hid.still && hid.quiet && Math.abs(hid.dur - 4) < 0.25 && hid.max < 0.1, hid);
    t('לא נשארים נגנים נסתרים בדף', r.left === 0, r.left);

    console.log('=== העלאה עם חיתוך ===');
    await p.evaluate(() => {
      window.__up = [];
      EBSync.enabled = () => false; EBSync.schedule = () => {}; window.save = () => {}; EBSync.user = () => ({ id: 'u1' });
      EBSync.client = () => ({ storage: { from: () => ({ upload: async (pt, f) => { __up.push({ pt, name: f.name, size: f.size, type: f.type }); return {}; },
        getPublicUrl: pt => ({ data: { publicUrl: 'https://x/' + pt } }), remove: async () => {} }) } });
      S.settings.exVideos = { '90-90 סיבובי אגן': { url: 'https://x/old.mp4', path: 'u1/all/old.mp4', size: 1 } };
      S.trainees = [];
      const F = n => new File([__src], n, { type: 'video/mp4' });
      EBVideo.openBatch([F('11 קוזאק סקוואט.mp4'), F('13 מעברי 90-90 בישיבה.mp4'), F('clip-02-smith-squat.mp4'), F('IMG_9.MOV')]);
    });
    await p.waitForSelector('[data-row="0"] video');
    await p.waitForFunction(() => /התחלה כאן/.test(document.querySelector('[data-row="0"]').innerText));
    const go = () => p.innerText('#vidBatchGo');
    t('אחד מוכן, אחד בלי תרגיל', /העלאת סרטון אחד/.test(await go()) && /1 בלי תרגיל/.test(await go()), await go());
    t('מה שלא יעלה מקופל בצד עם הסיבה', await p.evaluate(() => { const d = document.querySelector('#vidBatch details'); return d && !d.open && /2 סרטונים שלא יעלו/.test(d.innerText) && /כבר יש סרטון/.test(d.textContent) && /אנשים אחרים/.test(d.textContent); }));
    await p.evaluate(async () => { const v = document.querySelector('[data-row="0"] video'); if (v.readyState < 1) await new Promise(r => v.onloadedmetadata = r);
      v.currentTime = 1; await new Promise(r => v.onseeked = r); EBVideo.batchTrim(0, 'a'); v.currentTime = 3; await new Promise(r => v.onseeked = r); EBVideo.batchTrim(0, 'b'); });
    t('החיתוך מוצג', /0:01 עד 0:03/.test(await p.innerText('[data-row="0"]')), await p.innerText('[data-row="0"]'));
    await shot(p, 'video-trim');
    t('המסך לא רחב מהטלפון', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.click('#vidBatchGo .btn >> nth=0');
    await p.waitForFunction(() => /✓ עלה/.test(document.querySelector('[data-row="0"]').innerText), null, { timeout: 30000 });
    const u = await p.evaluate(() => ({ up: __up, map: S.settings.exVideos, src: __src.size }));
    t('עלה קובץ אחד, חתוך וקטן', u.up.length === 1 && u.up[0].size < u.src && /\.mp4$/.test(u.up[0].pt), u.up);
    t('שני התרגילים של אותה תנועה קיבלו אותו', u.map['עמידת קוזאק דינמית'] && u.map['סקוואט קוזאק'] && u.map['סקוואט קוזאק'].url === u.map['עמידת קוזאק דינמית'].url, Object.keys(u.map));
    t('הסרטון הקיים לא הוחלף', u.map['90-90 סיבובי אגן'].path === 'u1/all/old.mp4');
    /* החלפה: גם התרגיל השני, שמציג את אותו קובץ, מקבל את החדש. סרטון אחר נשאר */
    const sw = await p.evaluate(async () => {
      const A = 'עמידת קוזאק דינמית', B = 'סקוואט קוזאק', keep = S.settings.exVideos, old = keep[A].path, F = n => new File([__src], n, { type: 'video/mp4' });
      const run = async () => { EBVideo.openBatch([F('11 קוזאק סקוואט.mp4')]); EBVideo.batchForce(0); const tx = document.querySelector('[data-row="0"]').innerText; await EBVideo.batchGo(); return tx; };
      const t1 = await run(), m1 = Object.assign({}, S.settings.exVideos);
      S.settings.exVideos[B] = { url: 'https://x/mine.mp4', path: 'mine' }; const t2 = await run(), m2 = S.settings.exVideos;
      return { both: m1[A].path !== old && m1[B].path === m1[A].path, t1: /גם ל: סקוואט קוזאק/.test(t1), own: m2[B].path === 'mine', t2: !/גם ל/.test(t2) };
    });
    t('החלפה מעדכנת את שני התרגילים, ולא סרטון אחר שנבחר', sw.both && sw.t1 && sw.own && sw.t2, sw);
    /* חיתוך שנכשל: אפשר לבטל אותו ולנסות שוב */
    const bad = await p.evaluate(async () => {
      const real = EBVideoPrep.prepare; EBVideoPrep.prepare = async () => { throw new Error('x'); };
      EBVideo.openBatch([new File([__src], 'שכיבות סמיכה.mp4', { type: 'video/mp4' })]); const v = document.querySelector('[data-row="0"] video');
      if (v.readyState < 1) await new Promise(r => v.onloadedmetadata = r); v.currentTime = 1; await new Promise(r => v.onseeked = r); EBVideo.batchTrim(0, 'a');
      await EBVideo.batchGo(); const a = document.querySelector('[data-row="0"]').innerText; EBVideo.batchTrim(0, 'x'); const c = document.querySelector('[data-row="0"]').innerText;
      EBVideoPrep.prepare = real; return { a, c };
    });
    t('חיתוך שנכשל: הביטול מופיע ועובד', /לא הצליח/.test(bad.a) && /ביטול/.test(bad.a) && !/לא הצליח/.test(bad.c) && !/ביטול/.test(bad.c), bad);
    const one = await p.evaluate(async () => {
      const pick = HTMLInputElement.prototype.click, ask = window.confirm; let asked = 0; window.confirm = () => { asked++; return false; };
      HTMLInputElement.prototype.click = function () { const d = new DataTransfer(); d.items.add(new File([__src], 'clip-02-smith-squat.mp4', { type: 'video/mp4' })); this.files = d.files; this.onchange(); };
      const n = __up.length; await EBVideo.setGeneral('פלאנק'); HTMLInputElement.prototype.click = pick; window.confirm = ask; return { asked, same: __up.length === n, has: EBVideo.has('פלאנק') };
    });
    t('אנשים אחרים בפריים נבדק גם בהעלאה בודדת', one.asked === 1 && one.same && !one.has, one);
    /* סרטון אישי: סנכרון שרץ בזמן ההעלאה מחליף את רשומות המתאמנים */
    const own = await p.evaluate(async () => {
      const mk = () => [{ id: 't9', name: 'דני', status: 'active', program: { days: [{ name: 'A', exercises: [{ name: 'פלאנק', sets: '3', reps: '1' }] }] } }];
      S.trainees = mk(); const pick = HTMLInputElement.prototype.click, real = EBVideoPrep.prepare;
      HTMLInputElement.prototype.click = function () { const d = new DataTransfer(); d.items.add(new File([__src], 'a.mp4', { type: 'video/mp4' })); this.files = d.files; this.onchange(); };
      EBVideoPrep.prepare = async () => { S.trainees = mk(); return new File(['x'], 'a.mp4', { type: 'video/mp4' }); };
      await EBVideo.setOwn('t9', 'פלאנק'); HTMLInputElement.prototype.click = pick; EBVideoPrep.prepare = real;
      const v = S.trainees[0].program.days[0].exercises[0].video; S.trainees = []; return v && v.path;
    });
    t('סרטון אישי נשמר גם כשסנכרון רץ בזמן ההעלאה', /^u1\/t9\//.test(own || ''), own);
    await p.evaluate(() => { S.settings.exVideos = { '90-90 סיבובי אגן': { url: 'https://x/old.mp4', path: 'u1/all/old.mp4' } }; EBVideo.openBatch([new File([__src], '13 מעברי 90-90 בישיבה.mp4', { type: 'video/mp4' })]); });
    await p.evaluate(() => { document.querySelector('#vidBatch details').open = true; });
    await p.click('text=להחליף בכל זאת');
    t('אפשר להחליף בכוונה', /העלאת סרטון אחד/.test(await go()), await go());
  }

  console.log('=== צפייה מהספרייה ===');
  const v = await p.evaluate(() => { closeModal(); S.settings.exVideos = { 'שכיבות סמיכה': { url: 'data:video/mp4,', path: 'a' } }; const ok = EBVideo.play('שכיבות סמיכה');
    const o = document.getElementById('ebVidPlay'), tx = o ? o.innerText : '', src = o && o.querySelector('video').getAttribute('src'); EBVideo.closePlay();
    return { ok, tx, src, gone: !document.getElementById('ebVidPlay'), none: EBVideo.play('פלאנק') }; });
  t('הסרטון נפתח עם ההסבר ונסגר', v.ok && /ליבה אסופה/.test(v.tx) && v.src === 'data:video/mp4,' && v.gone, v);
  const es = await p.evaluate(() => { openModal('<div class="mb" id="under">ספרייה</div>'); EBVideo.play('שכיבות סמיכה'); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const r = { player: !!document.getElementById('ebVidPlay'), under: document.getElementById('mask').classList.contains('on') }; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); r.after = document.getElementById('mask').classList.contains('on'); return r; });
  t('Escape סוגר את הסרטון ולא את הספרייה שמתחת', !es.player && es.under && !es.after, es);
  t('בלי סרטון לא נפתח כלום', v.none === false);
  t('אין שגיאות בדף', errs.length === 0, errs);

  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
