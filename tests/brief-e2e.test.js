/* =====================================================================
   דוח מצב — בדפדפן אמיתי
   ---------------------------------------------------------------------
   התסריט נבדק ב-brief.test.js. כאן נבדק המסך: הכפתור בלוח הבקרה, הדוח
   שרץ עד הסוף, לחיצה על שורה שמגיעה לתיק, והקול — מול מנוע דיבור מדומה,
   כי בדפדפן של הבדיקות אין קולות.

   שלושה דברים שנשברים בלי שרואים:
   * ביטול דיבור מפעיל גם onend וגם onerror. משפט אחד שמקדם את הדוח
     פעמיים מדלג על משפט, ואף אחד לא שם לב.
   * מכשיר בלי קול עברי: הדוח חייב להמשיך בכתוביות ולא לחכות לקול.
   * סגירה באמצע משאירה את הדף נעול לגלילה או ממשיכה לדבר.

   הנתונים מומצאים לגמרי, ואין פנייה לשרת.
   ===================================================================== */
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('דילוג: playwright לא מותקן'); process.exit(0); }

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
                '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

let pass = 0, fail = 0;
function t(name, ok, info) { ok ? pass++ : fail++; if (!ok) console.log('FAIL  ' + name + (info ? '\n      ' + info : '')); }
const sec = name => console.log('=== ' + name + ' ===');

/* רץ בתוך הדף: מתאמנים מומצאים שמפעילים את כל הנושאים בדוח */
function seed() {
  const iso = b => addDays(todayISO(), -b);
  const prog = () => ({ days: [{ name: 'יום A', exercises: [{ name: 'סקוואט', sets: '4', reps: '8' }] }, { name: 'יום B', exercises: [{ name: 'לחיצת חזה במוט', sets: '4', reps: '8' }] }] });
  const mk = (id, name, gender, o) => Object.assign({ id, name, gender, status: 'active', joined: iso(120), height: 175, birth: '1996-05-14',
    phone: '0500000000', goal: 'חיטוב', program: prog(), meals: [], weighins: [], pkg: { k: 'coach', price: 987 } }, o || {});
  /* payDay שלילי: "אחרי יום התשלום" נכון בכל יום בחודש, כדי שהבדיקה לא תלויה בתאריך שבו היא רצה */
  S.settings.trainer = 'מאמן בדיקה'; S.settings.business = 'עסק בדיקה'; S.settings.biz = { payDay: -1 };
  S.trainees = [mk('a1', 'דנה בדיקה', 'נקבה'), mk('b1', 'יוסי בדיקה', 'זכר'), mk('c1', 'רון בדיקה', 'זכר'),
                mk('d1', 'מאיה בדיקה', 'נקבה'), mk('e1', 'תומר בדיקה', 'זכר')];
  S.trainees[1].program.planStart = iso(70); S.trainees[1].program.planWeeks = 8;   // הסתיימה
  S.payments = [{ id: 'p', traineeId: 'a1', date: todayISO(), amount: 987, method: 'ביט', category: 'ליווי אונליין חודשי' }];
  S.sessions = [{ id: 's', traineeId: 'a1', date: todayISO(), time: '23:59', type: 'אימון אישי', status: 'scheduled' },
                { id: 'sx', traineeId: 'c1', date: todayISO(), time: '08:00', type: 'אימון אישי', status: 'cancelled' }];
  S.prs = []; S.measures = []; S.daily = [];
  const logs = [];
  [0, 2, 4].forEach(b => logs.push({ trainee_id: 'a1', date: iso(b), created_at: iso(b) + 'T18:00:00+00', day_name: 'יום A', entries: [1, 2], feel: 'בסדר', note: '' }));
  [1, 3].forEach(b => logs.push({ trainee_id: 'c1', date: iso(b), created_at: iso(b) + 'T18:00:00+00', day_name: 'יום A', entries: [1], feel: 'בסדר', note: '' }));
  logs.push({ trainee_id: 'd1', date: iso(1), created_at: iso(1) + 'T19:00:00+00', day_name: 'יום B', entries: [1], feel: 'קשה', note: 'כואבת לי הכתף' });
  logs.push({ trainee_id: 'e1', date: iso(13), created_at: iso(13) + 'T19:00:00+00', day_name: 'יום A', entries: [1], feel: 'בסדר', note: '' });
  DASH.logs = logs; DASH.at = Date.now() + 1e9;
}

/* מנוע דיבור מדומה. he=false — רשימת קולות בלי עברית. משפט "נאמר" בזמן שתלוי באורכו
   (מהיר מדיבור אמיתי, אבל לא עד כדי להיראות כמו קול שאינו עברי).
   cancel מודיע גם onend וגם onerror, כמו שדפדפנים אמיתיים עושים. */
function fakeSpeech(he) {
  const log = window.__said = [];
  let cur = null, timers = [];
  window.SpeechSynthesisUtterance = function (text) { this.text = text; this.volume = 1; };
  const sy = {
    getVoices: () => he ? [{ lang: 'en-US', name: 'English', localService: true }, { lang: 'he-IL', name: 'Carmit', localService: true }]
                        : [{ lang: 'en-US', name: 'English', localService: true }],
    addEventListener() {}, removeEventListener() {},
    speak(u) {
      if (u.volume === 0) return;                    // משפט הפתיחה השקט
      if (window.__blocked) { window.__dropped = (window.__dropped || 0) + 1; return; }   // דפדפן שחוסם דיבור: שום אירוע לא מגיע
      log.push(u.text); cur = u; window.__speaks = (window.__speaks || 0) + 1;
      timers.push(setTimeout(() => { if (cur === u && u.onstart) u.onstart({}); }, 15));
      timers.push(setTimeout(() => { if (cur === u) { cur = null; if (u.onend) u.onend({}); } }, 150 + 20 * u.text.length));
    },
    cancel() {
      const u = cur; cur = null; timers.forEach(clearTimeout); timers = [];
      window.__cancels = (window.__cancels || 0) + 1;
      if (u) setTimeout(() => { if (u.onend) u.onend({}); if (u.onerror) u.onerror({ error: 'interrupted' }); }, 5);
    }
  };
  Object.defineProperty(window, 'speechSynthesis', { value: sy, configurable: true });
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const BASE = 'http://localhost:' + server.address().port;
  let browser;
  try { browser = await chromium.launch(); }
  catch (e) { try { browser = await chromium.launch({ channel: 'chrome' }); }
              catch (e2) { console.log('דילוג: אין דפדפן ל-playwright'); server.close(); process.exit(0); } }

  const boot = async (viewport, speech) => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.route(/supabase\.co/, route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    if (speech !== undefined) await page.addInitScript(fakeSpeech, speech);
    await page.goto(BASE + '/index.html');
    await page.waitForFunction(() => typeof vDash === 'function' && window.EBTeam && window.EBBrief, null, { timeout: 30000 });
    await page.evaluate(() => { if (window.EBSync) { EBSync.enabled = () => false; EBSync.schedule = () => {}; } window.save = () => {}; window.EB_AUTH_READY = true;
      try { localStorage.removeItem('eb_brief_mute'); } catch (e) {} });
    await page.evaluate(seed);
    await page.evaluate(() => { VIEW = 'dash'; render(); });
    return { ctx, page, errs };
  };

  /* ================= טלפון: הכפתור, הדוח עד הסוף, ניווט ================= */
  {
    sec('טלפון');
    const { ctx, page, errs } = await boot({ width: 390, height: 844 }, true);
    const btn = await page.evaluate(() => { const b = document.querySelector('.dhero .dh-brief .bf-go'); return b ? b.textContent : ''; });
    t('הכפתור בכרטיס הפתיחה', /דוח מצב/.test(btn), btn);
    t('שתי הפעולות הקיימות נשארו כמו שהן', await page.evaluate(() => document.querySelectorAll('.dhero .dh-acts .btn').length) === 2);

    /* מצב מיידי: בלי השהיות ובלי קול — רץ עד הסוף בתוך רגע */
    await page.evaluate(() => EBBrief.open({ instant: true }));
    await page.waitForFunction(() => EBBrief.state() && EBBrief.state().ended, null, { timeout: 8000 });
    const r = await page.evaluate(() => {
      const st = EBBrief.state(), root = document.getElementById('bf');
      return { ids: st.ids.join(','), panels: [].map.call(document.querySelectorAll('#bfPanels .bf-p'), p => p.getAttribute('data-id')).join(','),
               text: root.innerText, cap: document.getElementById('bfCap').innerText.trim(), lock: document.body.style.overflow,
               segs: document.querySelectorAll('#bfProg i').length, said: (window.__said || []).length,
               week: document.querySelector('.bf-p[data-id="week"] .bf-num b').innerText.replace(/\s/g, '') };
    });
    t('כל הנושאים בדוח', r.ids === 'intro,week,today,body,risk,plans,pay,wins,end', r.ids);
    t('פאנל לכל נושא חוץ מהפתיחה', r.panels === 'week,today,body,risk,plans,pay,wins,end', r.panels);
    t('פס התקדמות לכל סצנה', r.segs === 9, String(r.segs));
    t('הכתובית האחרונה', /^זה הדוח\./.test(r.cap), r.cap);
    t('אין סכומים על המסך', !/₪|987/.test(r.text));
    t('המספר בפאנל השבוע', r.week === '3/5', r.week);
    t('הדף נעול לגלילה כשהדוח פתוח', r.lock === 'hidden', r.lock);
    t('במצב מיידי לא נאמר כלום', r.said === 0, String(r.said));
    t('ההערה על הכאב מוצגת', /כואבת לי הכתף/.test(r.text));
    t('אימון שבוטל לא נספר ביומן של היום', await page.evaluate(() => document.querySelectorAll('.bf-p[data-id="today"] .bf-time').length) === 1);

    /* חזרה אחורה מסירה את הפאנלים שאחרי */
    await page.evaluate(() => { EBBrief.toggle(); EBBrief.jump(2); EBBrief.toggle(); });   // קופצים לסצנה 2 ועוצרים עליה
    const back = await page.evaluate(() => [].map.call(document.querySelectorAll('#bfPanels .bf-p'), p => p.getAttribute('data-id')).join(','));
    t('חזרה אחורה משאירה רק את הפאנלים עד הסצנה', back === 'week,today', back);
    await page.evaluate(() => { EBBrief.toggle(); });
    await page.waitForFunction(() => EBBrief.state().ended, null, { timeout: 8000 });
    const fwd = await page.evaluate(() => [].map.call(document.querySelectorAll('#bfPanels .bf-p'), p => p.getAttribute('data-id')).join(','));
    t('והמשך משלים אותם לפי הסדר', fwd === 'week,today,body,risk,plans,pay,wins,end', fwd);
    await page.evaluate(() => { EBBrief.toggle(); });   // "שוב מההתחלה"
    await page.waitForFunction(() => EBBrief.state().ended, null, { timeout: 8000 });
    t('אחרי הפעלה חוזרת הלוח שלם', await page.evaluate(() => document.querySelectorAll('#bfPanels .bf-p').length) === 8);

    /* לחיצה על שורה: הדוח נסגר ונפתח התיק */
    await page.evaluate(() => document.querySelector('.bf-p[data-id="body"] .bf-row').click());
    const nav = await page.evaluate(() => ({ open: EBBrief.isOpen(), view: VIEW, arg: ARG, lock: document.body.style.overflow, dom: !!document.getElementById('bf') }));
    t('שורה סוגרת את הדוח', nav.open === false && nav.dom === false);
    t('ומגיעה לתיק המתאמן', nav.view === 'trainee' && nav.arg === 'd1', nav.view + ' ' + nav.arg);
    t('הגלילה חזרה', nav.lock === '', nav.lock);

    /* הכפתור בפאנל התשלומים מגיע למסך התשלומים */
    await page.evaluate(() => { EBBrief.open({ instant: true }); });
    await page.waitForFunction(() => EBBrief.state() && EBBrief.state().ended, null, { timeout: 8000 });
    await page.evaluate(() => document.querySelector('.bf-p[data-id="pay"] .bf-btn').click());
    t('למסך התשלומים', await page.evaluate(() => VIEW) === 'money');

    /* Escape סוגר, ופתיחה כפולה לא משאירה שני מסכים */
    await page.evaluate(() => { VIEW = 'dash'; render(); EBBrief.open({ instant: true }); EBBrief.open({ instant: true }); });
    t('מסך אחד בלבד', await page.evaluate(() => document.querySelectorAll('.bf').length) <= 2 && await page.evaluate(() => document.querySelectorAll('#bf').length) === 1);
    await page.keyboard.press('Escape');
    t('Escape סוגר', await page.evaluate(() => EBBrief.isOpen()) === false);

    /* הכפתור האמיתי פותח */
    await page.click('.dhero .bf-go');
    t('לחיצה על הכפתור פותחת', await page.evaluate(() => EBBrief.isOpen() && !!document.getElementById('bf')));
    await page.evaluate(() => EBBrief.close());

    /* גם במסך "הצוות שלי" */
    await page.evaluate(() => { VIEW = 'team'; render(); });
    t('כפתור במסך הצוות', await page.evaluate(() => !!document.querySelector('.page-head .bf-go')));

    /* מערכת ריקה: דוח קצר וכפתור מתאמן חדש */
    await page.evaluate(() => { S.trainees = []; S.sessions = []; S.payments = []; DASH.logs = []; VIEW = 'dash'; render(); EBBrief.open({ instant: true }); });
    await page.waitForFunction(() => EBBrief.state() && EBBrief.state().ended, null, { timeout: 8000 });
    const em = await page.evaluate(() => ({ ids: EBBrief.state().ids.join(','), btn: (document.querySelector('.bf-btn.main') || {}).innerText }));
    t('מערכת ריקה', em.ids === 'intro,end' && em.btn === 'מתאמן חדש', JSON.stringify(em));
    await page.evaluate(() => EBBrief.close());

    t('טלפון: בלי שגיאות', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  /* ================= מחשב ================= */
  {
    sec('מחשב');
    const { ctx, page, errs } = await boot({ width: 1280, height: 800 }, true);
    t('הכפתור בכותרת הלוח', await page.evaluate(() => !!document.querySelector('.page-head .bf-go.sm')));
    await page.evaluate(() => EBBrief.open({ instant: true }));
    await page.waitForFunction(() => EBBrief.state() && EBBrief.state().ended, null, { timeout: 8000 });
    const cols = await page.evaluate(() => getComputedStyle(document.getElementById('bfPanels')).gridTemplateColumns.split(' ').length);
    t('הפאנלים נפרסים לרשת', cols >= 2, String(cols));
    await page.evaluate(() => EBBrief.close());
    t('מחשב: בלי שגיאות', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  /* ================= קול: כל משפט נאמר פעם אחת, לפי הסדר ================= */
  {
    sec('קול');
    const { ctx, page, errs } = await boot({ width: 390, height: 844 }, true);
    /* דוח קצר, כדי שהבדיקה לא תארך: יום שקט עם שלושה מתאמנים */
    const facts = { coach: 'בדיקה', hour: 9, today: '2026-12-31', n: 3, total: 3, trained: 3, workouts: 8, workoutsPrev: 8, planned: 9, weeks: [5, 8], logsReady: true };
    const want = await page.evaluate(F => { const out = []; EBBrief.script(F).scenes.forEach(s => s.say.forEach(x => out.push(EBBrief.sayFix(x)))); return out; }, facts);
    await page.evaluate(F => { window.__said.length = 0; EBBrief.open({ facts: F }); }, facts);
    await page.waitForFunction(() => EBBrief.state() && EBBrief.state().ended, null, { timeout: 40000 });
    const got = await page.evaluate(() => ({ said: window.__said.slice(), st: EBBrief.state() }));
    t('כל המשפטים נאמרו, פעם אחת ולפי הסדר', JSON.stringify(got.said) === JSON.stringify(want), got.said.length + ' מתוך ' + want.length + ': ' + got.said.join(' / '));
    t('הקול לא נפל לכתוביות', got.st.silent === false && got.st.muted === false);
    await page.evaluate(() => EBBrief.close());

    /* דילוג באמצע משפט: הביטול מודיע פעמיים, והדוח ממשיך מהסצנה הבאה בלי לדלג */
    await page.evaluate(F => { window.__said.length = 0; EBBrief.open({ facts: F }); }, facts);
    await page.waitForFunction(() => window.__said.length === 1, null, { timeout: 10000 });
    await page.waitForTimeout(150);
    await page.evaluate(() => EBBrief.next());
    await page.waitForFunction(() => EBBrief.state() && EBBrief.state().ended, null, { timeout: 40000 });
    const sk = await page.evaluate(() => window.__said.slice());
    const introN = await page.evaluate(F => EBBrief.script(F).scenes[0].say.length, facts);
    t('אחרי דילוג: המשפט הראשון ואז כל השאר, בלי כפילות ובלי חור',
      JSON.stringify(sk) === JSON.stringify([want[0]].concat(want.slice(introN))), sk.join(' / '));

    /* עצירה והמשך: המשפט שנקטע נאמר שוב מההתחלה */
    await page.evaluate(F => { EBBrief.close(); window.__said.length = 0; EBBrief.open({ facts: F }); }, facts);
    await page.waitForFunction(() => window.__said.length === 2, null, { timeout: 10000 });
    await page.waitForTimeout(120);
    await page.evaluate(() => EBBrief.toggle());
    await page.waitForTimeout(700);
    const paused = await page.evaluate(() => ({ n: window.__said.length, st: EBBrief.state() }));
    t('בעצירה לא נאמר עוד משפט', paused.n === 2 && paused.st.playing === false, JSON.stringify(paused));
    await page.evaluate(() => EBBrief.toggle());
    await page.waitForFunction(() => EBBrief.state().ended, null, { timeout: 40000 });
    const rs = await page.evaluate(() => window.__said.slice());
    t('בהמשך: המשפט שנקטע חוזר, והשאר לפי הסדר', JSON.stringify(rs) === JSON.stringify(want.slice(0, 2).concat(want.slice(1))), rs.join(' / '));

    /* השתקה נשמרת, והדוח ממשיך בכתוביות */
    await page.evaluate(F => { EBBrief.close(); window.__said.length = 0; EBBrief.open({ facts: F }); }, facts);
    await page.waitForFunction(() => window.__said.length === 1, null, { timeout: 10000 });
    await page.evaluate(() => EBBrief.mute());
    await page.waitForFunction(() => EBBrief.state().ended, null, { timeout: 60000 });
    const mu = await page.evaluate(() => ({ n: window.__said.length, key: localStorage.getItem('eb_brief_mute'), st: EBBrief.state() }));
    t('אחרי השתקה לא נאמר כלום, והדוח הגיע לסוף', mu.n === 1 && mu.st.ended, JSON.stringify(mu));
    t('ההשתקה נשמרת לפעם הבאה', mu.key === '1');
    /* סגירה באמצע מפסיקה את הדיבור */
    await page.evaluate(F => { EBBrief.close(); localStorage.removeItem('eb_brief_mute'); window.__said.length = 0; window.__cancels = 0; EBBrief.open({ facts: F }); }, facts);
    await page.waitForFunction(() => window.__said.length === 1, null, { timeout: 10000 });
    await page.evaluate(() => EBBrief.close());
    await page.waitForTimeout(900);
    const cl = await page.evaluate(() => ({ n: window.__said.length, c: window.__cancels }));
    t('סגירה באמצע מפסיקה את הדיבור', cl.n === 1 && cl.c >= 1, JSON.stringify(cl));

    /* דפדפן שחסם את הדיבור: הדוח לא נתקע, עובר לכתוביות, ולחיצה על כפתור הקול מנסה שוב */
    await page.evaluate(F => { EBBrief.close(); localStorage.removeItem('eb_brief_mute'); window.__said.length = 0; window.__blocked = true; EBBrief.open({ facts: F }); }, facts);
    await page.waitForFunction(() => EBBrief.state() && EBBrief.state().silent, null, { timeout: 15000 });
    const bl = await page.evaluate(() => ({ hint: document.getElementById('bfHint').textContent, said: window.__said.length, st: EBBrief.state() }));
    t('דיבור חסום: עובר לכתוביות בלי להיתקע', bl.st.silent && bl.said === 0 && !bl.st.ended, JSON.stringify(bl.st));
    t('ומסביר שאפשר לנסות שוב', /אפשר לנסות שוב בכפתור הקול/.test(bl.hint), bl.hint);
    await page.waitForFunction(() => EBBrief.state().i >= 1, null, { timeout: 20000 });
    t('הכתוביות ממשיכות להתקדם', true);
    await page.evaluate(() => { window.__blocked = false; EBBrief.mute(); });
    await page.waitForFunction(() => EBBrief.state().ended, null, { timeout: 40000 });
    const rt = await page.evaluate(() => ({ said: window.__said.length, st: EBBrief.state(), key: localStorage.getItem('eb_brief_mute') }));
    t('אחרי לחיצה על כפתור הקול הדיבור חוזר', rt.said >= 2 && rt.st.silent === false && rt.st.muted === false, JSON.stringify(rt));
    t('והלחיצה הזאת לא נשמרת כהשתקה', rt.key === null, String(rt.key));
    t('קול: בלי שגיאות', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  /* ================= מכשיר בלי קול עברי ================= */
  {
    sec('בלי קול עברי');
    const { ctx, page, errs } = await boot({ width: 390, height: 844 }, false);
    const facts = { coach: 'בדיקה', hour: 9, today: '2026-12-31', n: 0, total: 0 };
    await page.evaluate(F => { window.__speaks = 0; EBBrief.open({ facts: F }); }, facts);
    await page.waitForFunction(() => EBBrief.state() && EBBrief.state().ended, null, { timeout: 40000 });
    const r = await page.evaluate(() => ({ st: EBBrief.state(), speaks: window.__speaks, hint: document.getElementById('bfHint').textContent, cap: document.getElementById('bfCap').innerText.trim() }));
    t('עובר לכתוביות', r.st.silent === true);
    t('לא מנסה לדבר בקול שאינו עברי', r.speaks === 0, String(r.speaks));
    t('מודיע למה אין קול', /אין במכשיר הזה קול בעברית/.test(r.hint), r.hint);
    t('הדוח הגיע לסוף גם בלי קול', r.st.ended && r.cap.length > 5, r.cap);
    t('בלי קול: בלי שגיאות', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  await browser.close(); server.close();
  console.log('\n' + (fail ? 'נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL  הבדיקה קרסה: ' + (e && e.stack || e)); try { server.close(); } catch (x) {} process.exit(1); });
