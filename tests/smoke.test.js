/* =====================================================================
   בדיקת עשן — האפליקציה ודף המתאמן בדפדפן אמיתי
   ---------------------------------------------------------------------
   הבדיקות האחרות רצות על מודולים בודדים ב-node. תקלות שנשברו בפועל
   (פונקציה שנמחקה בספריית התרגילים, חלון שלא נפתח, ציור מחדש שמחק
   הקלדה) נתפסו רק בבדיקה ידנית בדפדפן. כאן כל המסכים והחלונות העיקריים
   נפתחים בכרומיום, וכל שגיאה בדף מכשילה את הבדיקה.

   הנתונים מומצאים לגמרי — הריפו ציבורי, ומידע של מתאמנים לא נכנס לכאן.
   אין פנייה לשרת: כל קריאה ל-Supabase נענית כאן בתשובה מדומה.

   דורש playwright (כבר ב-package.json). אם הדפדפן לא מותקן — הבדיקה
   מדלגת ומודיעה, ולא נכשלת.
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

const iso = b => { const d = new Date(); d.setDate(d.getDate() - b); return d.toISOString().slice(0, 10); };
const PROGRAM = { days: [
  { name: 'יום A — חזה', exercises: [{ name: 'לחיצת חזה במוט', sets: '4', reps: '8-10', rest: '90' },
                                    { name: 'פרפר', sets: '3', reps: '12', rest: '60 שנ׳' }] },
  { name: 'יום B — רגליים', exercises: [{ name: 'סקוואט', sets: '4', reps: '6-8', weight: '60' }] }] };
const TRAINEE_DATA = {
  name: 'מתאמן בדיקה', goal: 'ירידה במשקל', trainer_name: 'מאמן בדיקה', height: 175, weight: 80,
  program: Object.assign({ targets: { kcal: 2200, protein: 150 } }, PROGRAM),
  meals: [{ id: 'm1', name: 'חביתה וסלט', type: 'breakfast', kcal: '420', protein: '28' }],
  meals_self: [], exercises_self: [], weighins: [{ date: iso(3), weight: 80.4 }], files: [], health: null
};

(async () => {
  await new Promise(r => server.listen(0, r));
  const BASE = 'http://localhost:' + server.address().port;
  let browser;
  try { browser = await chromium.launch(); }
  catch (e) { try { browser = await chromium.launch({ channel: 'chrome' }); }
              catch (e2) { console.log('דילוג: אין דפדפן ל-playwright'); server.close(); process.exit(0); } }

  // כל קריאה לשרת נענית כאן — שום דבר לא יוצא מהמחשב
  const fakeServer = async page => {
    await page.route(/supabase\.co/, route => {
      const u = route.request().url();
      const fn = (u.split('/rpc/')[1] || '').split('?')[0];
      let body = '[]';
      if (fn === 'trainee_program') body = JSON.stringify([TRAINEE_DATA]);
      else if (fn === 'trainee_extras') body = JSON.stringify([{ logs: [{ date: iso(2), day_name: 'יום A — חזה',
          entries: [{ ex: 'לחיצת חזה במוט', done: true, weight: 60, reps: 10 }], feel: 'בסדר' }],
          weighins: [], session_state: { terms: { at: new Date().toISOString(), version: '3' } } }]);
      else if (fn) body = 'null';
      route.fulfill({ status: 200, contentType: 'application/json', body });
    });
  };

  /* ================= האפליקציה של המאמן ================= */
  {
    /* serviceWorkers: 'block' — ה-Service Worker מרענן את הדף רגע אחרי
       שהוא עולה (גרסה חדשה), והבדיקה נקטעה באמצע. הוא לא מה שנבדק כאן. */
    const actx = await browser.newContext({ serviceWorkers: 'block' });
    const page = await actx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await fakeServer(page);
    await page.goto(BASE + '/index.html');
    // לא זמן קבוע — ממתינים שהאפליקציה באמת עלתה (במחשב עמוס זה לוקח יותר)
    await page.waitForFunction(() => typeof vDash === 'function' && window.EBExUI && window.EBLibUI && window.EBMeals && window.EBTeam, null, { timeout: 30000 });
    const r = await page.evaluate(async (P) => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      const out = { views: {}, nav: {}, tabs: [], modals: {} };
      if (window.EBSync) { EBSync.enabled = () => false; EBSync.schedule = () => {}; }
      window.save = () => {};
      const iso = b => addDays(todayISO(), -b);
      S.trainees = [
        { id: 'a1', name: 'דנה בדיקה', gender: 'נקבה', height: 165, birth: '1995-01-01', status: 'active',
          program: JSON.parse(JSON.stringify(P)), meals: [{ id: 'm', name: 'שקשוקה', type: 'breakfast', kcal: '559' }],
          weighins: [{ date: iso(2), weight: 62 }], phone: '0500000000',
          habitsLog: { marks: { [iso(1)]: { meals: { 'breakfast|שקשוקה': true } } } },
          foodLog: { [iso(0)]: [{ id: 'q', name: 'פיצה', k: 285 }] } },
        { id: 'b1', name: 'יוסי בדיקה', gender: 'זכר', status: 'active', program: { days: [] }, meals: [] }];
      S.payments = [{ id: 'p', traineeId: 'a1', date: iso(5), amount: 250, method: 'ביט', note: 'תוכנית אימונים' }];
      S.measures = [{ id: 'ms', traineeId: 'a1', date: iso(9), weight: 63 }];
      DASH.logs = [{ trainee_id: 'a1', date: iso(1), day_name: 'יום A — חזה', entries: [1, 2], feel: 'קשה', note: 'כואבת לי הכתף' }];
      DASH.at = Date.now() + 1e9;
      const V = document.getElementById('view');
      const views = { dash: vDash, trainees: vTrainees, schedule: vSchedule, money: vMoney, settings: vSettings,
                      progress: vProgress, lab: vLab, team: () => EBTeam.view() };
      for (const k in views) { try { VIEW = k; V.innerHTML = views[k](); out.views[k] = V.innerText.length > 20; }
                               catch (e) { out.views[k] = 'ERR ' + e.message; } }
      /* כל מסך שבתפריט, דרך render — לא רק רשימה שנכתבה ביד. מסך "ספריית הדמיות"
         הציג את המילה false במשך 19 יום (12-31.12.2026) כי הוא לא היה ברשימה. */
      /* בודקים את הכותרת של המסך עצמו, לא רק "יש טקסט": כך גם מסך אחר שנפתח במקומו,
         הודעת שגיאה, או false באמצע העמוד נתפסים. וכל המסכים עוברים, גם אלה שברשימה למעלה. */
      const BAD = /false|undefined|null|NaN/;   /* גם כשזה דבוק: NaN%, ₪undefined, (null) */
      NAV.forEach(n => { if (n.id === 'custom') return;
        try { VIEW = n.id; ARG = null; window.render(); const tx = V.innerText.trim(), h1 = V.querySelector('h1');
          out.nav[n.id] = !!h1 && (n.id === 'dash' || h1.textContent.trim() === n.t) && !BAD.test(tx); }
        catch (e) { out.nav[n.id] = 'ERR ' + e.message; } });
      out.navCount = NAV.filter(n => n.id !== 'custom').length;
      for (const tb of ['details', 'program', 'measures', 'history', 'pay', 'meals', 'nutri', 'health', 'metrics', 'report', 'track', 'cardio']) {
        try { VIEW = 'trainee'; ARG = 'a1'; SUBTAB = tb; V.innerHTML = vTrainee('a1'); }
        catch (e) { out.tabs.push(tb + ': ' + e.message); }
      }
      const tryM = async (n, f) => { try { await f(); out.modals[n] = 'ok'; } catch (e) { out.modals[n] = 'ERR ' + e.message; } try { closeModal(); } catch (e) {} };
      /* הצוות שלי: כל שולחן נפתח, שאלה מהירה נענית בלי רשת, חלונות נפתחים,
         ושליחה חופשית בלי מפתח לא עושה כלום (אין זיוף ל-api.anthropic.com) */
      await tryM('teamDesks', async () => { VIEW = 'team'; for (const w of EBTeam.WORKERS) { EBTeam.open(w.id); if (!V.innerText.includes(w.t + ' — מה מחכה לך')) throw new Error('שולחן ' + w.id); } });
      await tryM('teamQuick', async () => { VIEW = 'team'; EBTeam.open('finance'); EBTeam.quick('ytd'); if (!document.querySelector('#tmChat .msg.bot')) throw new Error('אין תשובה'); EBTeam.draft('שאלה'); EBTeam.send(); if (document.querySelectorAll('#tmChat .msg').length !== 2) throw new Error('נשלח בלי מפתח'); EBTeam.clear(); });
      await tryM('teamSettings', async () => { EBTeam.settings(); if (!document.getElementById('tb_type')) throw new Error('אין טופס'); });
      await tryM('teamReport', async () => { VIEW = 'team'; EBTeam.open('finance'); EBTeam.act('finance', 'fin_setup'); if (!document.getElementById('tb_type')) throw new Error('הפעולה לא פתחה את פרטי העסק'); });
      VIEW = 'dash';
      await tryM('editTrainee', () => editTrainee('a1'));
      await tryM('openPay', () => openPay('a1'));
      await tryM('editPay', () => openPay(null, 'p'));
      await tryM('mealEdit', () => EBMeals.edit('a1'));
      await tryM('weekly', () => { openWeekly('a1'); if (!/סיכום השבוע/.test(document.getElementById('wa_t').value)) throw new Error('empty summary'); });
      await tryM('waMsg', () => waMsg('a1'));
      await tryM('animFix', () => {
        const days = tById('a1').program.days, keep = JSON.stringify(days);
        /* שם בלי שום הדמיה. עד דצמבר 2026 זה היה "דאמבלים לכשל" — עכשיו יש לו (כפיפת מרפקים) */
        days[0].exercises.push({ name: 'משהו לגמרי אחר', sets: '3', reps: '12', weight: '10' });
        const ei = days[0].exercises.length - 1;
        VIEW = 'dash'; V.innerHTML = vDash();
        if (!/תרגיל אחד בלי הדמיה/.test(V.textContent)) throw new Error('no dashboard alert');
        if (!/אין הדמיה/.test(noAnimBtn('a1', 0, ei, days[0].exercises[ei]))) throw new Error('no row marker');
        animFix('a1', 0, ei);
        const b = document.querySelector('[data-n]'); if (!b) throw new Error('no suggestions');
        b.click();
        const e = tById('a1').program.days[0].exercises[ei];
        if (!EBAnim.has(e.name) || e.weight !== '10') throw new Error('not replaced: ' + e.name);
        tById('a1').program.days = JSON.parse(keep);
      });
      await tryM('noPlanCard', () => {
        VIEW = 'dash'; V.innerHTML = vDash();
        const card = [].find.call(V.querySelectorAll('.card'), c => /חסרה תקופת מעקב/.test(c.textContent));
        if (!card || !/יוסי בדיקה/.test(card.textContent)) throw new Error('no card');
        const t = tById('b1'), keep = JSON.stringify(t.program);
        t.joined = '2026-09-04'; quickPlan('b1', 2);
        if (t.program.planStart !== '2026-09-04' || t.program.planMonths !== 2 || !planOf(t)) throw new Error('not set ' + JSON.stringify(t.program));
        V.innerHTML = vDash();
        const again = [].find.call(V.querySelectorAll('.card'), c => /חסרה תקופת מעקב/.test(c.textContent));
        if (again && /יוסי בדיקה/.test(again.textContent)) throw new Error('still listed');
        t.program = JSON.parse(keep); delete t.joined;
      });
      await tryM('packages', () => {
        const t = tById('b1'), keepP = JSON.stringify(S.payments), keepT = JSON.stringify(t);
        const mon = todayISO().slice(0, 7);
        setPkg('b1', 'coach');
        if (!t.pkg || t.pkg.price !== 350 || t.pkg.months !== 3) throw new Error('coach pkg ' + JSON.stringify(t.pkg));
        if (!planOf(t) || t.program.planMonths !== 3) throw new Error('plan not set');
        setPkgPrice('b1', 500); if (t.pkg.price !== 450) throw new Error('max price ' + t.pkg.price);
        setPkgPrice('b1', 400); setPkgMonths('b1', 6);
        if (t.program.planMonths !== 6) throw new Error('months not on plan');
        VIEW = 'money'; V.innerHTML = vMoney();
        if (!/מי שילם ב/.test(V.textContent) || !/יוסי בדיקה/.test(V.textContent)) throw new Error('no month card');
        /* דצמבר 2026: ההכנסות במסך התשלומים סגורות עד שלוחצים, ונסגרות שוב ביציאה מהמסך */
        if (PAY_INC || V.querySelector('.pay-inc-b') || /הכנסות החודש|סה״כ הכנסות|נגבה /.test(V.textContent)) throw new Error('income shown before the tap');
        if (!V.querySelector('.pay-inc-h')) throw new Error('no income row');
        PAY_INC = true; V.innerHTML = vMoney();
        if (V.querySelectorAll('.pay-inc-b .stat').length !== 4 || !/הכנסות החודש/.test(V.textContent) || !/הכנסות ב־6 חודשים/.test(V.textContent) || !/נגבה /.test(V.textContent)) throw new Error('income did not open');
        VIEW = 'dash'; window.render(); if (PAY_INC) throw new Error('income stays open after leaving the screen');
        VIEW = 'money'; V.innerHTML = vMoney();
        if (!unpaidThisMonth().some(o => o.t.id === 'b1')) throw new Error('should be unpaid');
        payToggle('b1');
        const pay = S.payments.find(x => x.traineeId === 'b1' && x.date.slice(0, 7) === mon);
        if (!pay || pay.amount !== 400 || pay.category !== 'ליווי אונליין חודשי' || !pay.auto) throw new Error('pay ' + JSON.stringify(pay));
        if (unpaidThisMonth().some(o => o.t.id === 'b1')) throw new Error('still unpaid after pay');
        payToggle('b1');
        if (S.payments.some(x => x.id === pay.id)) throw new Error('toggle did not cancel');
        /* תוכנית חד-פעמית ששולמה בחודש קודם — כבר לא "לא שילם" */
        setPkg('b1', 'trainfood');
        S.payments.push({ id: 'old1', traineeId: 'b1', date: addDays(todayISO(), -45), amount: 400, category: 'אימונים + תזונה' });
        if (unpaidThisMonth().some(o => o.t.id === 'b1')) throw new Error('one-time paid shows unpaid');
        V.innerHTML = vMoney();
        /* העתקה לווטסאפ: החודש, מי שילם, וכל התשלומים לפי חודש עם סה"כ */
        const wa = payWaText();
        if (!/^\*תשלומים — /.test(wa) || !/📒 \*כל התשלומים\*/.test(wa) || !/\*סה״כ: /.test(wa)) throw new Error('wa text ' + wa.slice(0, 120));
        if (!/יוסי בדיקה — ₪400 · אימונים \+ תזונה/.test(wa)) throw new Error('wa row missing');
        openPayWa(); if (!document.getElementById('wa_t') || !/כל התשלומים/.test(document.getElementById('wa_t').value)) throw new Error('wa modal'); closeModal();
        S.payments = JSON.parse(keepP); Object.assign(t, JSON.parse(keepT)); delete t.pkg;
      });
      await tryM('dashPro', () => {
        VIEW = 'dash'; V.innerHTML = vDash();
        if (!/דופק העסק/.test(V.textContent)) throw new Error('no pulse card');
        if (V.querySelectorAll('.kpi-spark').length !== 3) throw new Error('sparks ' + V.querySelectorAll('.kpi-spark').length);
        /* דצמבר 2026: ההכנסות ירדו ממסך הפתיחה — לא במספרים למעלה ולא ב"דופק העסק" */
        if (V.querySelectorAll('.dkpis > .kpi').length !== 3) throw new Error('kpis ' + V.querySelectorAll('.dkpis > .kpi').length);
        const top = V.querySelector('.dkpis').textContent + V.querySelector('.pulse').textContent;
        if (/הכנסות|₪/.test(top)) throw new Error('income on the opening screen: ' + top.match(/.{0,20}(הכנסות|₪).{0,20}/)[0]);
        if (V.querySelectorAll('.pulse-ring').length !== 3) throw new Error('rings');
        const se = dashSeries();
        if (se.wo.length !== 8 || se.inc.length !== 6) throw new Error('series');
        for (const k of ['renew', 'ended', 'risk', 'ck']) { dashList(k); if (!document.querySelector('.mh')) throw new Error('list ' + k); closeModal(); }
      });
      /* מראה הלוח (נובמבר 2026): אייקוני קו בלבד — בלי אימוג'י; שתי עמודות במחשב;
         כאב ראשון ב"דורש טיפול"; ובטלפון כרטיס פתיחה ואריחים בלי אריח שנשאר לבד בשורה */
      await tryM('dashLook', () => {
        const EMOJI = /[\u{1F000}-\u{1FAFF}☀-⛿✎⌛⏳]/u;
        VIEW = 'dash'; DASH.tile = ''; V.innerHTML = vDash();
        if (EMOJI.test(V.innerHTML)) throw new Error('emoji in desktop dashboard: ' + V.innerHTML.match(EMOJI)[0]);
        if (/NaN|undefined/.test(V.innerHTML)) throw new Error('NaN/undefined in dashboard html');
        if (V.querySelectorAll('.dgrid > .dcol').length !== 2) throw new Error('two columns');
        const first = V.querySelector('.dash-alerts .al-row');
        if (!first || !first.classList.contains('bad') || !/כואבת לי הכתף/.test(first.textContent)) throw new Error('pain alert is not first');
        if (!V.querySelector('.dcol .dash-feed .ev-kind svg') || !V.querySelector('.wb-plot .wb.cur')) throw new Error('feed/chart missing');
        if (!/השלימה אימון/.test(V.querySelector('.dash-feed').textContent)) throw new Error('feed wording not by gender');
        if (document.querySelectorAll('#rail .nav i svg').length < 10) throw new Error('nav icons are not svg');
        const keep = window.dashPhone; window.dashPhone = () => true;
        try {
          DASH.tile = ''; V.innerHTML = vDash();
          if (EMOJI.test(V.innerHTML)) throw new Error('emoji in phone dashboard: ' + V.innerHTML.match(EMOJI)[0]);
          if (/NaN|undefined/.test(V.innerHTML)) throw new Error('NaN/undefined in phone dashboard html');
          if (!V.querySelector('.dhero .theme-sw svg') || V.querySelectorAll('.dhero .dh-acts .btn').length !== 2) throw new Error('hero');
          const tiles = V.querySelectorAll('.dtiles > .dtile'), small = V.querySelectorAll('.dtiles > .dtile:not(.wide)');
          if (tiles.length < 4 || !tiles[0].classList.contains('wide')) throw new Error('tiles ' + tiles.length);
          if (/הכנסות|₪/.test(tiles[0].textContent) || !/ביצוע התוכנית/.test(tiles[0].textContent)) throw new Error('wide tile: ' + tiles[0].textContent);
          if (small.length % 2 && !small[small.length - 1].classList.contains('span')) throw new Error('odd tile left alone');
          if (V.querySelector('.dpanel')) throw new Error('panel open by default');
          DASH.tile = 'week'; V.innerHTML = vDash();
          if (!V.querySelector('.dpanel .wk-row') || !V.querySelector('.dtile.on')) throw new Error('week tile did not open');
          DASH.tile = '';
        } finally { window.dashPhone = keep; }
      });
      await tryM('unpaidCard', () => {
        VIEW = 'dash'; V.innerHTML = vDash();
        const card = [].find.call(V.querySelectorAll('.card'), c => /לא שילמו ב/.test(c.textContent));
        if (!card) throw new Error('no unpaid card');
        if (!/יוסי בדיקה/.test(card.textContent) || !/עוד לא נרשם תשלום/.test(card.textContent)) throw new Error('trainee without payment missing');
        payRemind('b1');
        if (!/היי יוסי, תזכורת קטנה לתשלום של חודש/.test(document.getElementById('wa_t').value)) throw new Error('no reminder text');
        closeModal(); S.settings.payLink = 'https://paybox.example/erel'; S.settings.phone = '0542687313'; delete S.settings.bitPhone;
        payRemind('b1');
        const txt = document.getElementById('wa_t').value;
        if (!/לתשלום בלחיצה: https:[/][/]paybox.example[/]erel/.test(txt) || !/או בביט למספר 054-268-7313/.test(txt)) throw new Error('no pay link: ' + txt);
        delete S.settings.payLink;
      });
      await tryM('diets', async () => {
        const t = tById('a1'); t.height = 165; t.birth = '1995-01-01';
        const base = EBMetrics.compute(t);
        for (const k of ['keto', 'keto_hp', 'keto_cyc', 'med', 'if16']) {
          t.diet = k; const m = EBMetrics.compute(t);
          if (m.kcal !== base.kcal) throw new Error(k + ': calories changed');
          if (Math.abs(m.protein * 4 + m.carbs * 4 + m.fatG * 9 - m.kcal) > 20) throw new Error(k + ': macros do not add up');
          if (/^keto/.test(k) && m.carbs > 30) throw new Error(k + ': carbs ' + m.carbs);
          if (k === 'keto_cyc' && !m.refeed) throw new Error('no refeed day');
          EBLibUI.browse('a1'); EBLibUI.setType('sec:' + k);
          if (!document.querySelector('[data-mid]')) throw new Error('no ' + k + ' meals');
          closeModal();
        }
        delete t.diet;
        /* בחירת הדיאטה יושבת ב"הגדרות התוכנית" — פס שנפתח בלחיצה (נובמבר 2026) */
        PROG_SET_OPEN.a1 = true;
        VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'nutri'; V.innerHTML = vTrainee('a1');
        if (!/קיטו עתיר חלבון/.test(V.textContent)) throw new Error('no diet picker');
      });
      await tryM('splits', async () => {
        const bad = [];
        for (const k of Object.keys(EBBuild.SPLIT_TYPES)) {
          for (const lvl of ['מתחיל', 'בינוני', 'מתקדם']) {
            const d = EBBuild.build({ split: k, days: 3, goal: 'mass', level: lvl, eq: 'gym', limits: [] });
            const want = EBBuild.SPLIT_TYPES[k].d.length;
            if (d.days.length !== want) bad.push(k + ': ' + d.days.length + ' ימים');
            d.days.forEach(day => {
              const n = day.exercises.map(e => e.name);
              if (n.length < 6) bad.push(k + '/' + lvl + ' ' + day.name + ': ' + n.length + ' תרגילים');
              if (new Set(n).size !== n.length) bad.push(k + ' ' + day.name + ': כפילות');
              if (/יד אחורית/.test(day.name) && !n.some(x => /פשיטת מרפק|צרפתי|ליד אחורית|קיקבק|אחיזה צרה/.test(x))) bad.push(day.name + ': אין יד אחורית');
              if (/יד קדמית/.test(day.name) && !n.some(x => /כפיפת מרפקים|פטישים/.test(x))) bad.push(day.name + ': אין יד קדמית');
              if (!EBBuild.SPLIT_TYPES[k].fixed && !/^[A-F] · /.test(day.name)) bad.push(day.name + ': בלי אות');
            });
          }
        }
        if (bad.length) throw new Error(bad.slice(0, 6).join(' | '));
        /* התוכנית הקבועה של אראל: ברירת המחדל, 5 ימים, וכל תרגיל קיים בספרייה ויש לו הדמיה */
        const eb = EBBuild.build({ split: 'EB5', days: 3, goal: 'mass', level: 'בינוני', eq: 'gym', limits: [] });
        const n5 = eb.days.map(d => d.exercises.length).join(',');
        if (n5 !== '12,10,9,15,10') throw new Error('EB5 days ' + n5);
        eb.days.flatMap(d => d.exercises).forEach(e => {
          if (!EBEx.ALL.some(x => x.n === e.name)) bad.push('לא בספרייה: ' + e.name);
          if (!EBAnim.has(e.name) && !EBAnim.noDemo(e.name)) bad.push('בלי הדמיה: ' + e.name);
        });
        if (eb.days.filter(d => d.exercises.some(e => e.name === 'דדליפט קלאסי במוט')).length !== 2) bad.push('דדליפט לא בשני הימים');
        const one = eb.days[2].exercises.find(e => e.name === 'פשיטת ברך במכונה רגל-רגל');
        if (!one || one.reps !== '20' || !/משקל נמוך/.test(one.note)) bad.push('פשיטת ברך במכונה רגל-רגל');
        if (bad.length) throw new Error(bad.slice(0, 6).join(' | '));
        EBBuild.open('a1');
        if (document.getElementById('bd_split').value !== 'EB5' || document.getElementById('bd_days').value !== '5') throw new Error('default is not EB5');
        const s = document.getElementById('bd_split'); s.value = 'ABC'; EBBuild.splitChange();
        if (document.getElementById('bd_days').value !== '3' || !/חזה ויד אחורית/.test(document.getElementById('bd_split_info').textContent)) throw new Error('split picker');
        closeModal();
      });
      await tryM('periodCard', async () => {
        const t = tById('a1'), T0 = addDays(todayISO(), -40);
        t.program.planStart = T0; t.program.planMonths = 1;
        const logs = [0, 7, 14, 21].map((d, i) => ({ date: addDays(T0, d), entries: [{ ex: 'לחיצת חזה במוט', done: true, setLog: [{ w: 50 + i * 5, r: 8 }] }] }));
        const keepW = t.weighins; t.weighins = [{ date: addDays(T0, 1), weight: 64 }, { date: addDays(T0, 20), weight: 61.5 }];
        const d = EBPeriod.compute(t, 'plan', logs);
        if (!d.weight || d.weight.d !== -2.5) throw new Error('weight ' + JSON.stringify(d.weight));
        if (d.workouts !== 4 || d.records !== 1 || d.gains[0].b !== 65) throw new Error('logs ' + d.workouts + '/' + d.records);
        const cv = EBPeriod.draw(d, null);
        if (cv.width !== 1080 || cv.height !== 1350) throw new Error('size');
        VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'program';
        if (!/סיכום תקופה/.test(vTrainee('a1'))) throw new Error('no button');
        t.weighins = keepW; delete t.program.planStart; delete t.program.planMonths;
      });
      await tryM('quickEB5', async () => {
        const t = tById('b1'), keep = JSON.stringify(t.program);
        t.program = { days: [] };
        VIEW = 'trainee'; ARG = 'b1'; SUBTAB = 'program'; V.innerHTML = vTrainee('b1');
        if (!/5 הימים שלי/.test(V.textContent)) throw new Error('no button');
        EBBuild.quick('b1');
        if (t.program.days.length !== 5) throw new Error('empty: ' + t.program.days.length);
        EBBuild.quick('b1');
        if (!/כבר יש 5 ימים/.test(document.querySelector('.mb').textContent)) throw new Error('no choice for existing');
        EBBuild.apply(1);
        if (t.program.days.length !== 10) throw new Error('append: ' + t.program.days.length);
        EBBuild.quick('b1'); EBBuild.apply(0, true);
        if (t.program.days.length !== 5) throw new Error('replace: ' + t.program.days.length);
        /* הימים הנוספים: כל תרגיל בספרייה ועם הדמיה, נכנסים בסוף, ממוספרים */
        V.innerHTML = vTrainee('b1');
        if (!/כוח מתפרץ/.test(V.textContent) || !/מבחן מקסימום/.test(V.textContent)) throw new Error('no extra buttons');
        EBBuild.extra('b1', 'power'); EBBuild.extra('b1', 'legs'); EBBuild.extra('b1', 'max');
        const ds = t.program.days, bad = [];
        if (ds.length !== 8 || ds[5].exercises.length !== 7) throw new Error('extra: ' + ds.length + '/' + (ds[5] || {exercises: []}).exercises.length);
        if (!/^יום 6 · כוח מתפרץ/.test(ds[5].name) || !/^יום 8 · מבחן מקסימום/.test(ds[7].name)) throw new Error('names ' + ds[5].name);
        ds.slice(5).flatMap(d => d.exercises).forEach(e => {
          if (!EBEx.ALL.some(x => x.n === e.name)) bad.push('לא בספרייה: ' + e.name);
          if (!EBAnim.has(e.name) && !EBAnim.noDemo(e.name)) bad.push('בלי הדמיה: ' + e.name);
        });
        if (!ds[7].exercises.every(e => /רק עם אראל/.test(e.note))) bad.push('max note');
        for (const lvl of ['מתחיל', 'מתקדם']) {
          const m = EBBuild.build({ extra: 'max', goal: 'power', level: lvl, eq: 'gym', limits: [] }).days[0].exercises;
          const p = EBBuild.build({ extra: 'power', goal: 'power', level: lvl, eq: 'gym', limits: [] }).days[0].exercises;
          if (lvl === 'מתחיל' && (m[0].reps !== '3' || p.some(e => e.name === 'פאוור קלין במוט'))) bad.push('beginner gets 1RM/clean');
          if (lvl === 'מתקדם' && (m[0].reps !== '1' || p[0].name !== 'פאוור קלין במוט')) bad.push('advanced');
        }
        if (bad.length) throw new Error(bad.slice(0, 6).join(' | '));
        t.program = JSON.parse(keep);
      });
      await tryM('autoMenu', async () => {
        const t = tById('a1'), keep = JSON.stringify(t.meals || []);
        t.height = 165; t.birth = '1995-01-01';
        for (const d of ['', 'keto', 'keto_hp', 'med', 'if16']) {
          if (d) t.diet = d; else delete t.diet;
          t.meals = [];
          EBMenu.open('a1');
          if (!/תפריט אוטומטי/.test(document.querySelector('.mh').textContent)) throw new Error(d + ': no menu');
          EBMenu.swap(0); EBMenu.apply();
          const k = t.meals.reduce((a, m) => a + Number(m.kcal), 0), goal = EBMetrics.compute(t).kcal;
          if (!t.meals.length || Math.abs(k - goal) / goal > 0.12) throw new Error(d + ': ' + k + ' vs ' + goal);
        }
        t.diet = 'keto_cyc'; t.meals = []; EBMenu.open('a1', true); EBMenu.apply();
        if (!/יום טעינה/.test(t.meals[0].name)) throw new Error('no refeed day');
        delete t.diet; t.meals = JSON.parse(keep);
      });
      await tryM('mealLibrary', async () => { EBLibUI.browse('a1'); EBLibUI.setType('sec:thai');
        if (!document.querySelector('[data-mid]')) throw new Error('no thai meals'); });
      await tryM('exerciseLibrary', async () => {
        VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'program'; V.innerHTML = vTrainee('a1');
        EBExUI.open('a1', 0);
        const q = document.getElementById('ex_q'); if (!q) throw new Error('library did not open');
        q.value = 'סקוו'; q.dispatchEvent(new Event('input', { bubbles: true })); await wait(250);
        if (document.getElementById('ex_q') !== q) throw new Error('search box was rebuilt');
        const add = document.querySelector('#ex_list [data-exadd]:not([disabled])');
        if (!add) throw new Error('no add button'); add.click();
        const n = tById('a1').program.days[0].exercises.length; if (n !== 3) throw new Error('not added: ' + n);
      });
      await tryM('dayPlace', async () => {
        VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'program'; V.innerHTML = vTrainee('a1');
        const btn = [].find.call(V.querySelectorAll('button'), b => /מכון אגרוף/.test(b.textContent));
        if (!btn) throw new Error('no place buttons');
        btn.click();
        if (tById('a1').program.days[0].place !== 'box') throw new Error('place not saved');
        if (!/מכון אגרוף/.test(V.innerText)) throw new Error('place not shown on day');
        // הספרייה נפתחת מסוננת למכון: אגרוף כן, מכונות לא
        EBExUI.open('a1', 0);
        const txt = document.getElementById('ex_list').innerText;
        if (!/שק —/.test(txt)) throw new Error('no boxing exercises');
        if (/פרפר במכונה/.test(txt)) throw new Error('machine exercise in boxing gym');
        closeModal();
        V.innerHTML = vTrainee('a1');
        [].find.call(V.querySelectorAll('button'), b => /מכון אגרוף/.test(b.textContent)).click();
        if (tById('a1').program.days[0].place) throw new Error('place not cleared on second click');
      });
      /* הוספה ומחיקה של יום ותרגיל נשמרות בלי עריכה נוספת. עד v191 הן
         רק ציירו מחדש, והשינוי אבד אם האפליקציה נסגרה לפני העריכה הבאה.
         save מדומה כאן (למעלה), ולכן בודקים מה הוא קיבל ולא את האחסון. */
      await tryM('programAutosave', async () => {
        const R1 = window.render, C = window.confirm, S1 = window.save;
        let last = null;
        window.save = () => { last = JSON.parse(JSON.stringify(tById('a1').program)); };
        window.render = () => { V.innerHTML = vTrainee('a1'); };
        window.confirm = () => true;
        try {
          VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'program'; window.render();
          const n0 = tById('a1').program.days.length;
          addDay('a1'); await wait(800);
          if (!last || last.days.length !== n0 + 1) throw new Error('יום שנוסף לא נשמר');
          addEx('a1', n0); await wait(800);
          if (last.days[n0].exercises.length !== 1) throw new Error('תרגיל שנוסף לא נשמר');
          delEx('a1', n0, 0); await wait(800);
          if (last.days[n0].exercises.length !== 0) throw new Error('מחיקת תרגיל לא נשמרה');
          delDay('a1', n0); await wait(800);
          if (last.days.length !== n0) throw new Error('מחיקת יום לא נשמרה');
          if (hasUnsavedProgram()) throw new Error('נשאר "שינוי שלא נשמר"');
        } finally { window.render = R1; window.confirm = C; window.save = S1; }
      });
      /* חלון פרטי המתאמן שומר רק שדות שנערכו. עד v196 הוא כתב הכול
         מערכי הפתיחה, ותאריך לידה שהגיע מהשרת בזמן שהחלון פתוח נמחק. */
      await tryM('editWindowKeepsServerValue', async () => {
        const type = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
        const b0 = tById('b1').birth;
        editTrainee('b1'); await wait(100);
        tById('b1').birth = '2001-02-03';          // הגיע מהשרת בזמן שהחלון פתוח
        type('tf_notes', 'בדיקה'); await wait(700);
        const kept = tById('b1').birth, notes = tById('b1').notes;
        closeModal(); tById('b1').birth = b0;
        if (kept !== '2001-02-03') throw new Error('תאריך הלידה נדרס: ' + kept);
        if (notes !== 'בדיקה') throw new Error('השדה שנערך לא נשמר');
      });
      await tryM('traineeReports', async () => {
        const en = EBSync.enabled, lf = EBSync.logsFor;
        EBSync.enabled = () => true;
        EBSync.logsFor = async () => [{ date: iso(1), day_name: 'יום A — חזה', feel: 'קשה', note: 'כואבת לי הכתף',
          entries: [{ ex: 'לחיצת חזה במוט', done: true, weight: 62.5, reps: 8, setLog: [{ w: 60, r: 10 }, { w: 62.5, r: 8 }] }] }];
        const R1 = window.render; window.render = () => { V.innerHTML = vTrainee('a1'); };
        VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'history'; window.render();
        await wait(400); window.render();
        const txt = V.innerText; window.render = R1; EBSync.enabled = en; EBSync.logsFor = lf;
        if (!/כואבת לי הכתף/.test(txt)) throw new Error('note missing');
        if (!/60×10 · 62.5×8/.test(txt)) throw new Error('sets missing: ' + txt.slice(0, 200));
      });
      await tryM('progressChart', async () => {
        const en = EBSync.enabled, lf = EBSync.logsFor;
        delete TLOGS['a1'];   // אחרת נשארים הדיווחים מהבדיקה הקודמת
        EBSync.enabled = () => true;
        EBSync.logsFor = async () => [
          { date: iso(16), entries: [{ ex: 'לחיצת חזה במוט', done: true, setLog: [{ w: 55, r: 10 }, { w: 55, r: 9 }] }] },
          { date: iso(9),  entries: [{ ex: 'לחיצת חזה במוט', done: true, setLog: [{ w: 60, r: 9 }, { w: 60, r: 8 }] }] },
          { date: iso(2),  entries: [{ ex: 'לחיצת חזה במוט', done: true, setLog: [{ w: 62.5, r: 8 }, { w: 62.5, r: 8 }] }] }];
        const R1 = window.render; window.render = () => { V.innerHTML = vTrainee('a1'); };
        VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'history'; window.render();
        await wait(400); window.render();
        const pc = V.querySelector('.pc'); if (!pc) throw new Error('no chart');
        if (!pc.querySelector('.pc-svg')) throw new Error('no svg');
        if (pc.querySelectorAll('.pc-dot').length !== 3) throw new Error('dots: ' + pc.querySelectorAll('.pc-dot').length);
        if (!/\+\d+%/.test(pc.querySelector('.pc-sum').innerText)) throw new Error('no gain: ' + pc.querySelector('.pc-sum').innerText);
        // מעבר למדד אחר ולטבלה
        pc.querySelector('[data-pcmk="vol"]').click();
        if (!V.querySelector('.pc-svg')) throw new Error('volume chart missing');
        V.querySelector('[data-pctab]').click();
        const tbl = V.querySelector('.pc-table'); if (!tbl) throw new Error('no table view');
        if (!/62.5×8/.test(tbl.innerText)) throw new Error('table sets missing');
        V.querySelector('[data-pctab]').click();
        window.render = R1; EBSync.enabled = en; EBSync.logsFor = lf;
      });
      await tryM('importProgram', () => EBImport.fromText('<table><tr><th>תרגיל</th><th>סטים</th></tr><tr><td>מתח</td><td>3</td></tr></table>', 't.html', 'b1'));
      // ציור מסנכרון באמצע הקלדה — אסור
      VIEW = 'trainee'; ARG = 'a1'; SUBTAB = 'program'; let renders = 0;
      const R0 = window.render; window.render = () => { renders++; V.innerHTML = vTrainee('a1'); };
      window.render();
      renders = 0;
      const cell = V.querySelector('td input.f'); cell.focus(); cell.value = '9'; cell.dispatchEvent(new Event('input', { bubbles: true }));
      window.renderFromSync();
      out.noRenderWhileTyping = renders === 0 && cell.isConnected;
      window.render = R0;
      // תשלום: רישום בלי כפתור שמירה, ואז עריכה — בלי רשומה כפולה
      await tryM('payFlow', async () => {
        const set = (id, v) => { const el = document.getElementById(id); if (!el) throw new Error('אין שדה ' + id);
          el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
        const n0 = S.payments.length;
        openPay('a1');
        set('p_t', 'a1'); set('p_amt', '400'); set('p_cat', 'תוכנית אימונים'); set('p_m', 'ביט'); set('p_note', 'בדיקה');
        await wait(800);
        const p = S.payments.filter(x => Number(x.amount) === 400);
        if (p.length !== 1) throw new Error('נשמרו ' + p.length + ' רשומות');
        if (p[0].category !== 'תוכנית אימונים' || p[0].method !== 'ביט' || p[0].note !== 'בדיקה') throw new Error('שדות חסרים');
        closeModal();
        openPay(null, p[0].id);
        if (document.getElementById('p_amt').value !== '400') throw new Error('העריכה לא טענה את הסכום');
        set('p_amt', '450'); await wait(800);
        if (S.payments.filter(x => x.id === p[0].id).length !== 1) throw new Error('העריכה שכפלה');
        if (Number(S.payments.filter(x => x.id === p[0].id)[0].amount) !== 450) throw new Error('העריכה לא נשמרה');
        if (S.payments.length !== n0 + 1) throw new Error('מספר התשלומים השתנה ביותר מאחד');
        closeModal();
      });
      // גיבוי ושחזור: הכל חוזר כמו שהיה
      await tryM('backupRestore', async () => {
        const C = window.confirm; window.confirm = () => true;   // השחזור שואל לפני שהוא דורס
        const snap = JSON.parse(JSON.stringify(S));
        const nT = S.trainees.length, nP = S.payments.length;
        const days = ((tById('a1').program || {}).days || []).length;
        S.trainees = []; S.payments = []; S.measures = [];
        applyBackup(snap, () => {});
        await wait(300);
        if (S.trainees.length !== nT) throw new Error('חזרו ' + S.trainees.length + ' מתוך ' + nT);
        if (S.payments.length !== nP) throw new Error('תשלומים: ' + S.payments.length + ' מתוך ' + nP);
        const t = tById('a1');
        if (!t || ((t.program || {}).days || []).length !== days) throw new Error('התוכנית לא חזרה');
        if (!t.meals || !t.meals.length) throw new Error('הארוחות לא חזרו');
        window.confirm = C;
      });
      return out;
    }, PROGRAM);
    for (const k in r.views) t('מסך ' + k, r.views[k] === true, String(r.views[k]));
    for (const k in r.nav) t('מסך מהתפריט: ' + k, r.nav[k] === true, String(r.nav[k]));
    t('כל מסכי התפריט נבדקו', r.navCount >= 13 && Object.keys(r.nav).length === r.navCount, Object.keys(r.nav).length + ' מתוך ' + r.navCount);
    t('כל הלשוניות בתיק', !r.tabs.length, r.tabs.join(' | '));
    for (const k in r.modals) t('חלון ' + k, r.modals[k] === 'ok', r.modals[k]);
    t('אין ציור מחדש באמצע הקלדה', r.noRenderWhileTyping);
    t('אין שגיאות באפליקציה', !errs.length, errs.slice(0, 3).join(' | '));
    await actx.close();
  }

  /* ================= דף המתאמן ================= */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await fakeServer(page);
    await page.goto(BASE + '/t.html#smoke-test-token');
    await page.waitForFunction(() => { const h = document.getElementById('hTitle'); return h && h.textContent === 'מתאמן בדיקה'
      && document.querySelector('.category-tile'); }, null, { timeout: 30000 });
    await page.waitForTimeout(600);   // loadExtras — אישור התקנון והיסטוריה
    t('דף המתאמן נטען', (await page.textContent('#hTitle')) === 'מתאמן בדיקה');
    t('הכותרת לא מציגה זבל', !/[)/]\s*·/.test(await page.textContent('#hSub')));
    t('אין מסך תקנון למי שאישר', !(await page.$('#termsGate')));
    // תזכורת "עברו X ימים" — הדיווח האחרון כאן לפני יומיים, אז אין
    t('אין תזכורת למי שדיווח לפני יומיים', !(await page.$('[data-nudge-go]')));
    /* הצהרת בריאות: למתאמן כאן אין הצהרה, ולכן היא נפתחת לפני התוכנית —
       עם השאלות עצמן. עד אוקטובר 2026 הטופס זרק שגיאה (esc חסר ב-privacy.js)
       ונפתח ריק, ואף מתאמן לא חתם. */
    const hg = await page.evaluate(() => {
      const g = document.getElementById('healthGate');
      return g ? g.querySelectorAll('[onclick*="hPick"]').length : -1;
    });
    t('הצהרת הבריאות נפתחת עם 7 השאלות', hg === 14, 'כפתורי כן/לא: ' + hg);
    for (const cat of ['יומן', 'אימון', 'תזונה', 'גוף', 'מעקב', 'הרגלים', 'מדריכים']) {
      const ok = await page.evaluate(async c => {
        document.querySelector('#categoryModal')?.remove();
        const b = [...document.querySelectorAll('.category-tile')].find(e => e.innerText.includes(c));
        if (!b) return 'no tile';
        b.click(); await new Promise(x => setTimeout(x, 400));
        const m = document.querySelector('#categoryModal');
        return m && m.innerText.length > 30 ? true : 'empty';
      }, cat);
      t('קטגוריה ' + cat, ok === true, String(ok));
    }
    // תזונה: "אכלתי?" נספר, הרישום החופשי נספר
    const food = await page.evaluate(async () => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      document.querySelector('#categoryModal')?.remove();
      [...document.querySelectorAll('.category-tile')].find(e => e.innerText.includes('תזונה')).click(); await wait(400);
      const sum = () => { const t = document.querySelector('#categoryModal').innerText; const i = t.indexOf('אכלתי היום'); return t.slice(i, i + 40); };
      const s0 = sum();
      document.querySelector('#categoryModal [data-habkind="meals"]').click(); await wait(300);
      const s1 = sum();
      /* ההסתייגות היא details מדצמבר 2026 — מחפשים את טופס ההוספה */
      const det = [...document.querySelectorAll('#categoryModal details')].find(d => d.querySelector('[data-qf]')); det.open = true;
      det.querySelector('[data-qf="n"]').value = 'תפוח'; det.querySelector('[data-qf="k"]').value = '80';
      det.querySelector('[data-qfadd]').click(); await wait(300);
      return { s0, s1, s2: sum() };
    });
    t('בהתחלה אכלתי היום = 0', /אכלתי היום\s*0/.test(food.s0), food.s0);
    t('"אכלתי?" נספר', /420/.test(food.s1), food.s1);
    t('רישום חופשי נספר', /500/.test(food.s2), food.s2);
    /* ארוחה משלי: מתא "צהריים" — חיפוש, גרמים, מוצר מהתווית, שמירה —
       והארוחה מופיעה בצהריים עם הערכים, לא ב"נוספות" */
    const mk = await page.evaluate(async () => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      const M = () => document.querySelector('#categoryModal');
      const lunch = [...M().querySelectorAll('[data-slot]')].find(b => b.innerText.includes('צהריים'));
      lunch.click(); await wait(300);
      const open = M().querySelector('[data-mkopen="lunch"]'); if (!open) return 'no maker button in lunch';
      open.click(); await wait(300);
      if (!document.querySelector('[data-btype="lunch"]')) return 'maker did not open';
      if (!/background:\s*var\(--or\)/.test(document.querySelector('[data-btype="lunch"]').getAttribute('style'))) return 'lunch not preselected';
      const nm = document.querySelector('[data-bname]'); nm.value = 'עוף ואורז שלי'; nm.dispatchEvent(new Event('input', { bubbles: true }));
      const q = document.getElementById('mq'); q.value = 'חזה עוף'; q.dispatchEvent(new Event('input', { bubbles: true }));
      if (document.getElementById('mq') !== q) return 'search box was rebuilt';
      const add = [...document.querySelectorAll('[data-madd]')].find(b => b.dataset.madd === 'חזה עוף בגריל');
      if (!add) return 'no suggestion'; add.click(); await wait(100);
      const g = document.querySelector('[data-bg="0"]'); g.value = '200'; g.dispatchEvent(new Event('input', { bubbles: true }));
      const det = document.querySelector('details'); det.open = true;
      det.querySelector('[data-mf="n"]').value = 'רוטב מהתווית'; det.querySelector('[data-mf="k"]').value = '70';
      det.querySelector('[data-mf="p"]').value = '1';
      det.querySelector('[data-mman]').click(); await wait(100);
      const total = document.querySelector('[data-bsave]').previousElementSibling.innerText;   // 330 + 70
      document.querySelector('[data-bsave]').click(); await wait(500);
      if (!M()) return 'did not return to nutrition';
      const txt = M().innerText;
      const i = txt.indexOf('צהריים');
      return { total, ok: /עוף ואורז שלי/.test(txt), inLunch: txt.indexOf('עוף ואורז שלי') > i,
               vals: /400 קק״ל/.test(txt) && /חלבון 63/.test(txt), what: /חזה עוף בגריל 200 גר׳/.test(txt) };
    });
    t('ארוחה משלי נפתחת ונשמרת', typeof mk === 'object' && mk.ok, JSON.stringify(mk));
    t('ארוחה משלי: סיכום חי', typeof mk === 'object' && /400/.test(mk.total), JSON.stringify(mk));
    t('ארוחה משלי בתא שנבחר עם הערכים', typeof mk === 'object' && mk.inLunch && mk.vals && mk.what, JSON.stringify(mk));
    // תצוגת סטים/חזרות/מנוחה
    const spec = await page.evaluate(async () => {
      document.querySelector('#categoryModal')?.remove();
      [...document.querySelectorAll('.category-tile')].find(e => e.innerText.includes('אימון')).click();
      await new Promise(x => setTimeout(x, 400));
      return document.querySelector('#categoryModal').innerText;
    });
    t('מנוחה בלי יחידה כפולה', !/שנ׳שנ|שנ'שנ/.test(spec));
    /* מדצמבר 2026 מנוחה במספרים כתובה פעם אחת — על כפתור המנוחה, בדקות */
    t('מנוחה מקבלת יחידה', /מנוחה 1:30/.test(spec) && !/מנוחה 90 שנ׳/.test(spec));
    t('אין undefined או NaN', !/undefined|NaN/.test(spec));
    /* כרטיס הפתיחה: כפתור "להתחיל את האימון" פותח את האימון ביום שבתור */
    const go = await page.evaluate(async () => {
      document.querySelector('#categoryModal')?.remove();
      const b = document.querySelector('.th-hero [data-go-day]'); if (!b) return 'no button';
      const want = +b.dataset.goDay; b.click(); await new Promise(x => setTimeout(x, 400));
      const m = document.querySelector('#categoryModal'); if (!m) return 'no modal';
      const day = m.querySelector('.dayc.on'); const r = day && +day.dataset.d === want ? true : 'day ' + (day && day.dataset.d) + ' != ' + want;
      m.querySelector('[data-category-close]').click(); await new Promise(x => setTimeout(x, 200)); return r;
    });
    t('"להתחיל את האימון" פותח את היום שבתור', go === true, String(go));
    /* צבעים ודמות: שלוש ערכות, ובחירת גבר/אישה עוברת להדמיות ונשמרת */
    const pers = await page.evaluate(async () => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      document.querySelector('.top .theme-sw').click(); await wait(200);
      const w = document.getElementById('thmSheet'); if (!w) return 'no sheet';
      if (w.querySelectorAll('.thm-opt').length !== 3) return 'opts';
      if (w.querySelectorAll('[data-thmfig]').length !== 2) return 'figs';
      w.querySelector('[data-thm="mono"]').click(); await wait(50);
      if (document.documentElement.getAttribute('data-theme') !== 'mono') return 'mono';
      const other = EBTheme.figure.get() === 'f' ? 'm' : 'f';
      document.querySelector('#thmSheet [data-thmfig="' + other + '"]').click(); await wait(50);
      if (EBAnim.figure() !== other || EBTheme.figure.get() !== other) return 'fig ' + EBAnim.figure();
      document.querySelector('#thmSheet [data-thm="dark"]').click(); document.querySelector('#thmSheet [data-thm-close]').click(); await wait(50);
      return document.getElementById('thmSheet') ? 'open' : true;
    });
    t('צבעים ודמות בדף המתאמן', pers === true, String(pers));
    t('אין שגיאות בדף המתאמן', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ================= פתיחה בלי רשת =================
     מאמן שכבר התחבר פעם חייב להיכנס לאפליקציה גם כשאין חיבור: הנתונים
     במכשיר, והבדיקה מול השרת תיסגר כשתחזור הרשת. עד ספטמבר 2026 כישלון
     רשת בהפעלה הציג מסך התחברות, והמאמן חשב שהאפליקציה נתקעה ואיבדה
     את התוכניות. */
  {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.route(/supabase\.co/, route => {
      const fn = (route.request().url().split('/rpc/')[1] || '').split('?')[0];
      let body = '[]';
      if (fn === 'admin_login')   body = JSON.stringify([{ token: 'tok', admin_id: 'adm1', email: 'c@x.com' }]);
      if (fn === 'admin_session') body = JSON.stringify([{ admin_id: 'adm1', email: 'c@x.com' }]);
      route.fulfill({ status: 200, contentType: 'application/json', body });
    });
    await page.goto(BASE + '/index.html');
    await page.waitForFunction(() => window.EBSync && typeof vTrainee === 'function', null, { timeout: 30000 });
    await page.evaluate(async () => {
      await EBSync.signIn('c@x.com', 'pw');
      S.trainees = [{ id: 'a1', name: 'דנה', status: 'active', meals: [],
                      program: { days: [{ name: 'יום A', exercises: [{ name: 'סקוואט גבי במוט', sets: '3', reps: '8' }] }] } }];
      save();
    });
    t('הזהות נשמרת במכשיר בהתחברות', await page.evaluate(() => !!localStorage.getItem('ebfit_admin_user')));

    await page.unroute(/supabase\.co/);
    await page.route(/supabase\.co/, route => route.abort('failed'));
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll('#rail .nav').length > 0
      || /כניסה למערכת|בודק הרשאות/.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {});
    const off = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const V = document.getElementById('view');
      const out = { login: /כניסה למערכת/.test(document.body.innerText),
                    checking: /בודק הרשאות/.test(document.body.innerText),
                    nav: document.querySelectorAll('#rail .nav').length };
      go('trainee', 'a1'); SUBTAB = 'program'; render();
      out.screen = V.innerText.length;
      EBExUI.open('a1', 0);
      const b = document.querySelector('#ex_list [data-exadd]:not([disabled])');
      if (b) b.click();
      await wait(300);
      EBExUI.close(); commitProgram(); render();
      out.exercises = tById('a1').program.days[0].exercises.length;
      out.after = V.innerText.length;
      return out;
    });
    t('בלי רשת — לא מסך התחברות', !off.login);
    t('בלי רשת — לא נתקע על "בודק הרשאות"', !off.checking);
    t('בלי רשת — התפריט נטען', off.nav > 0, String(off.nav));
    t('בלי רשת — מסך התוכנית נפתח', off.screen > 500, off.screen + ' תווים');
    t('בלי רשת — אפשר להוסיף תרגיל', off.exercises === 2, 'יש ' + off.exercises);
    t('בלי רשת — המסך לא נעלם אחרי הוספה', off.after > 500, off.after + ' תווים');
    t('אין שגיאות במצב לא מקוון', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  await browser.close();
  server.close();
  console.log(fail ? '\n' + fail + ' נכשלו  |  עברו: ' + pass : '\nהכל עבר  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL  ' + e.message); server.close(); process.exit(1); });
