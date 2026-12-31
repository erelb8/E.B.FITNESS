/* תפריט אוטומטי: היום שהמאמן מקבל מגיע ליעד הקלוריות של המתאמן, בלי ארוחות
   שחוזרות על עצמן ובלי ארוחות שלא מתאימות לכל יום.

   31.12.2026 — כל סעיף כאן היה תקלה אמיתית:
   · גבר של 92 ק״ג (יעד 2,919 קק״ל): שליש מהתפריטים יצאו יותר מ-12% מתחת ליעד.
   · לבחור רק ארוחות גדולות שם פיצה ב-75% מהימים של מתאמן של 110 ק״ג. ליעד
     גבוה מוסיפים ארוחה (אחרי אימון, לפני אימון), לא מנפחים מנות.
   · "ארוחה חופשית" ו"פעם בשבוע" (המבורגר, פיצה, פלאפל, כבד) נכנסו לתפריט היומי.
   · "החלפה" בדיאטה עם מעט ארוחות קפצה בין שתיים והסתירה את השלישית.
   · "הצעה אחרת" החזירה שוב ושוב את אותו יום.
   · הערה שהציעה "להחליף לארוחה גדולה יותר" כשאין כזאת.
   ובסיבוב שני, אחרי קריאה של בודק שלא כתב את הקוד:
   · 48 שורות "לפני/אחרי אימון" בספרייה נוצרו מתבנית של 120 ו-160 גרם לכל מזון:
     דבש 120 ג׳, שיבולת שועל יבשה 160 ג׳. אחרי הגדלה: 170 ג׳ סילאן בארוחה אחת.
   · הסימון "להחליף את הארוחות שכבר בתפריט" נמחק בכל "החלפה" — ו"הוספה" הכפילה
     את התפריט (12 ארוחות, 7,988 קק״ל).
   · יום שעיגול הגרמים הזיז אותו ליותר מ-5% מהיעד הוצג בלי הערה, ו"אין כאן יום
     שמגיע ליעד" נכתב כשהיה כזה. "מגיע ליעד" נמדד עכשיו על מה שנשמר.
   · בטלפון החלון נפתח גלול למטה וקפץ בכל "החלפה".
   · ארוחה אחת של יותר מ-40% מהיום (צהריים של 1,300 קק״ל ביום של 2,300).

   התפריט אקראי בכוונה. כאן האקראיות קבועה (SEED), כך שכישלון חוזר בדיוק
   באותו מקום:  SEED=7 node tests/menu-auto.test.js */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0].split('#')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; if (!ok) console.log('FAIL  ' + n + (i !== undefined ? '\n      ' + (typeof i === 'string' ? i : JSON.stringify(i)) : '')); };
const SEED = Number(process.env.SEED || 20261231), REPS = Number(process.env.REPS || 20);

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const c = await b.newContext({ serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  /* שום דבר לא יוצא מהמחשב */
  await p.route(/supabase\.co/, rt => { const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; rt.fulfill({ status: 200, contentType: 'application/json', body: fn ? 'null' : '[]' }); });
  await p.route(/fonts\.(googleapis|gstatic)\.com/, rt => rt.abort());
  await p.goto('http://localhost:' + srv.address().port + '/index.html');
  await p.waitForFunction(() => typeof vDash === 'function' && window.EBLib && window.EBMenu && window.EBMetrics && window.EBMeals, null, { timeout: 30000 });

  const r = await p.evaluate(({ SEED, REPS }) => {
    if (window.EBSync) { EBSync.enabled = () => false; EBSync.schedule = () => {}; } window.save = () => {};
    let sd = SEED >>> 0;   // mulberry32
    const reseed = v => { sd = v >>> 0; };
    Math.random = () => { sd = sd + 0x6D2B79F5 | 0; let x = Math.imul(sd ^ sd >>> 15, 1 | sd); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
    const toasts = []; window.toast = m => { toasts.push(String(m)); };

    const iso = n => addDays(todayISO(), -n);
    const mk = (id, g, h, y, w, extra) => Object.assign({ id, name: 'בדיקה ' + id, gender: g, height: h, birth: y + '-01-01', status: 'active', program: { days: [] }, meals: [], weighins: [{ date: iso(2), weight: w }] }, extra || {});
    const people = [mk('c1', 'נקבה', 158, 1975, 52, { macroGoal: 'cut' }), mk('s1', 'נקבה', 158, 1975, 52), mk('s2', 'נקבה', 165, 1995, 62), mk('s3', 'זכר', 176, 1992, 78),
      mk('s4', 'זכר', 182, 1990, 92), mk('s5', 'זכר', 190, 1998, 110), mk('x6', 'זכר', 195, 2000, 120, { macroGoal: 'mass', program: { days: [{}, {}, {}, {}, {}, {}] } })];
    S.trainees = people; VIEW = 'trainee';
    const who = id => people.find(x => x.id === id);
    const set = (id, diet) => { const t = who(id); if (diet) t.diet = diet; else delete t.diet; t.meals = []; return t; };
    const kcalOf = t => t.meals.reduce((a, m) => a + Number(m.kcal), 0);
    const off = (t, goal) => Math.abs(kcalOf(t) - goal) / goal;
    const byId = {}; EBLib.MEALS.forEach(m => { byId[m.id] = m; });
    /* מה שהספרייה מסמנת כ"לא לכל יום" */
    const RARE = /ארוחה חופשית|(פעם|פעמיים) בשבוע|לא ל?כל יום|מי?די פעם|ארוחת שבת|סוף שבוע|צ[׳']יט/;
    const rare = m => RARE.test(m.name + ' ' + (m.note || ''));
    /* אילו ארוחות מתאימות למשבצת: כשרות, לכל יום, מהחלק של הדיאטה ומהסוג של המשבצת */
    const poolM = (plan, sl) => { let all = []; plan.pools.forEach(pl => { all = all.concat(EBLib.MEALS.filter(m => EBLib.kosherOf(m) === 'ok' && !rare(m) && (pl ? m.section === pl : !m.section))); });
      const o = []; sl[1].forEach(ty => all.forEach(m => { if (m.type === ty && o.indexOf(m) < 0 && (!sl[2] || sl[2].test(m.name))) o.push(m); })); return o.length ? o : all; };
    const poolOf = (plan, sl) => poolM(plan, sl).map(m => m.name);
    const kOfM = m => EBLib.calc(m.items).total.k, mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    /* מנה הגיונית: כמה גרם לכל היותר ממזון מרוכז בארוחה אחת בספרייה. בתפריט, אחרי הגדלה: עד פי 1.5 */
    const CAPS = [[/^(דבש|סילאן|ריבה|מייפל|סוכר)/, 30], [/^(תמרים|תמר מג׳הול)/, 80], [/^(שיבולת שועל|גרנולה|קורנפלקס|דגני בוקר)/, 80], [/^(קרקר|מצה|פריכי)/, 60],
      [/^(לחם|טוסט|פיתה|בגט|לחמני|טורטייה)/, 110], [/^(חמאת (בוטנים|שקדים|קשיו)|טחינה גולמית|קרם אגוזים)/, 30], [/^שמן /, 20], [/^אבקת /, 40]];
    const capOf = food => { const c = CAPS.find(c => c[0].test(food)); return c ? c[1] : 0; };
    /* האם היום מגיע ליעד, כמו שהמאמן יקבל אותו: המנות ביחס אחד בין 0.7 ל-1.5 (עם כיוונון של עד 6%
       באחוז בכל פעם), הגרמים מעוגלים ל-5, והקלוריות — סכום המספרים שכתובים ליד הארוחות — עד 5%
       מהיעד. מחזיר את המרחק מהיעד */
    const distOf = (ms, goal) => { const cl = v => Math.min(1.5, Math.max(0.7, v)); let base = 0; ms.forEach(m => { base += kOfM(m); }); const s0 = cl(goal / (base || 1)); let gap = Infinity;
      for (let i = -6; i <= 6; i++) { const sc = cl(s0 * (1 + i * 0.01)); let k = 0; ms.forEach(m => { k += Math.round(EBLib.calc(m.items.map(x => [x[0], Math.max(5, Math.round(x[1] * sc / 5) * 5)])).total.k); }); gap = Math.min(gap, Math.abs(k - goal)); }
      return gap / goal; };
    /* מה שהמאמן רואה בחלון */
    const isOpen = () => document.getElementById('mask').classList.contains('on');
    const win = () => { const mb = document.querySelector('#modal .mb'), txt = mb.innerText;
      const rows = [...mb.querySelectorAll('.line-item')].map(li => ({ slot: li.querySelector('.muted').innerText, name: li.querySelector('div[style*="font-weight:700"]').innerText, swap: !!li.querySelector('button'),
        kc: Number((li.innerText.match(/(\d+) קק״ל/) || [])[1] || 0) }));
      const cell = mb.querySelector('.row div[style*="font-family:Heebo"]').innerText.match(/(\d+)\s*\/\s*(\d+)/);
      return { rows, names: rows.map(x => x.name), day: rows.map(x => x.name).join('|'), kcal: Number(cell[1]), goal: Number(cell[2]),
        gap: (mb.querySelector('[data-mn-gap]') || {}).innerText || '', more: (mb.querySelector('[data-mn-more]') || {}).innerText || '',
        scale: Number((txt.match(/(?:הוגדלו|הוקטנו) פי ([\d.]+)/) || [])[1] || 1), scaleLine: (txt.match(/המנות (?:הוגדלו|הוקטנו)[^\n]*/) || [''])[0],
        title: document.querySelector('#modal .mh h3').innerText, replace: !!document.getElementById('mn_replace') }; };
    /* "החלפה" במשבצת j: לוחצים כמספר הארוחות האחרות שמתאימות לה. כל אחת צריכה להופיע פעם אחת */
    const swapRound = (j, pool) => { const w = win(); if (!w.rows[j]) return { button: false, others: -1 };   // אין משבצת כזאת
      const others = pool.filter(n => w.names.indexOf(n) < 0), seen = {}; let stuck = 0, prev = w.names[j];
      if (w.rows[j].swap !== (others.length > 0)) return { button: false, others: others.length };
      for (let k = 0; k < others.length; k++) { EBMenu.swap(j); const nm = win().names[j]; if (nm === prev) stuck++; seen[nm] = (seen[nm] || 0) + 1; prev = nm; }
      if (!others.length) { EBMenu.swap(j); if (win().names[j] !== prev) stuck++; }   // אין כפתור — וגם לחיצה לא משנה כלום
      return { button: true, others: others.length, stuck, missing: others.filter(n => !seen[n]).length, twice: Object.values(seen).filter(v => v > 1).length }; };
    const out = { rare: EBLib.MEALS.filter(m => rare(m) && EBLib.kosherOf(m) === 'ok').map(m => (m.section ? m.section + ': ' : '') + m.name).sort(), reg: [], diet: [], notes: {}, toasts };

    /* ---------- תפריט רגיל: מיעד נמוך עד גבוה מאוד ---------- */
    for (const id of ['c1', 's1', 's2', 's3', 's4', 's5', 'x6']) {
      const t = set(id, ''), M = EBMetrics.compute(t), goal = M.kcal;
      const row = { who: id, goal, open: 0, swap1: 0, swapAll: 0, count: {}, types: {}, dup: 0, rare: [], scale: [], gapNotes: 0, moreWrong: 0, used: {}, days: {}, shownVsSaved: 0,
        over: [], big: 0, bigMeal: 0 };
      const E = { k: [], p: [], c: [], f: [] }, sum = key => t.meals.reduce((a, m) => a + Number(m[key]), 0);
      for (let i = 0; i < REPS; i++) {
        t.meals = []; EBMenu.open(id); const w = win(); row.scale.push(w.scale); if (w.gap) row.gapNotes++;
        if (!!w.more !== (w.rows.length > 4) || (w.more && w.more.indexOf(w.rows.length + ' ארוחות') < 0)) row.moreWrong++;
        EBMenu.apply();
        row.count[t.meals.length] = 1; row.types[t.meals.map(m => m.type).join(',')] = 1;
        row.open = Math.max(row.open, off(t, goal)); row.shownVsSaved = Math.max(row.shownVsSaved, Math.abs(kcalOf(t) - w.kcal));
        E.k.push(off(t, goal)); E.p.push(Math.abs(sum('protein') - M.protein) / M.protein); E.c.push(Math.abs(sum('carbs') - M.carbs) / Math.max(40, M.carbs)); E.f.push(Math.abs(sum('fat') - M.fatG) / Math.max(30, M.fatG));
        const top = Math.max(...t.meals.map(m => Number(m.kcal))); row.bigMeal = Math.max(row.bigMeal, top); if (top > 0.4 * kcalOf(t)) row.big++;
        if (Math.abs(top - Math.max(...w.rows.map(x => x.kc))) > 1) row.rowKcalWrong = (row.rowKcalWrong || 0) + 1;
        t.meals.forEach(m => m.items.forEach(x => { const cap = capOf(x[0]); if (cap && x[1] > Math.ceil(cap * 1.5 / 5) * 5) row.over.push(m.name + ': ' + x[0] + ' ' + x[1] + ' ג׳'); }));
        if (new Set(t.meals.map(m => m.libId)).size !== t.meals.length) row.dup++;
        t.meals.forEach(m => { row.used[m.name] = (row.used[m.name] || 0) + 1; if (rare(byId[m.libId])) row.rare.push(m.name); });
        row.days[w.day] = 1;
        t.meals = []; EBMenu.open(id); EBMenu.swap(0); EBMenu.apply(); row.swap1 = Math.max(row.swap1, off(t, goal));
        t.meals = []; EBMenu.open(id); const n = win().rows.length; for (let j = 0; j < n; j++) EBMenu.swap(j); EBMenu.apply(); row.swapAll = Math.max(row.swapAll, off(t, goal));
      }
      /* "הצעה אחרת": עשר לחיצות, כמה ימים שונים */
      t.meals = []; EBMenu.open(id); const seen = {}; seen[win().day] = 1; for (let i = 0; i < 10; i++) { EBMenu.again(); seen[win().day] = 1; } row.again = Object.keys(seen).length; closeModal();
      row.distinct = Object.keys(row.used).length; row.dayCount = Object.keys(row.days).length;
      /* כמה ארוחה אחת חוזרת: נספר על פי שלושה ימים (עוד פתיחות, בלי לשמור), שהמספר לא יהיה עניין של מזל */
      for (let i = 0; i < REPS * 2; i++) { EBMenu.open(id); const w = win(); w.names.forEach(n => { row.used[n] = (row.used[n] || 0) + 1; });
        const top = Math.max(...w.rows.map(x => x.kc)); row.bigMeal = Math.max(row.bigMeal, top); if (top > 0.4 * w.kcal) row.big++; } closeModal();
      row.top = Object.entries(row.used).sort((a, b) => b[1] - a[1])[0]; row.opens = REPS * 3;
      row.mean = { k: mean(E.k), p: mean(E.p), c: mean(E.c), f: mean(E.f) };
      delete row.used; delete row.days; out.reg.push(row);
    }
    /* אין בספרייה מנה לא הגיונית ממזון מרוכז (כל הארוחות, כל הדיאטות) */
    out.caps = { over: [], checked: 0 };
    EBLib.MEALS.forEach(m => m.items.forEach(x => { const cap = capOf(x[0]); if (!cap) return; out.caps.checked++; if (x[1] > cap) out.caps.over.push(m.id + ' ' + m.name + ': ' + x[0] + ' ' + x[1] + ' ג׳'); }));
    /* "החלפה" בתפריט רגיל עוברת על כל המאגר: ארוחת הביניים (כמאה ארוחות), וארוחת אחרי האימון */
    set('s4', ''); EBMenu.open('s4'); const P0 = EBMenu.PLANS[''];
    out.regSwap = { snack: swapRound(3, poolOf(P0, P0.slots[3])), post: swapRound(4, poolOf(P0, (P0.more || [[0, ['post']]])[0])), slots: win().rows.map(x => x.slot) }; closeModal();

    /* ---------- דיאטות: מאגרים קטנים ---------- */
    for (const id of ['c1', 's1', 's4', 's5']) for (const d of ['keto', 'keto_hp', 'med', 'if16', 'keto_cyc', 'refeed']) {
      const refeed = d === 'refeed', t = set(id, refeed ? 'keto_cyc' : d), goal = EBMetrics.compute(t).kcal;
      const plan = refeed ? EBMenu.PLANS.keto_cyc.refeed : EBMenu.PLANS[d];
      const row = { who: id, diet: d, goal, silent: 0, noteNear: 0, dup: 0, rare: 0, scale: [], swap: [], repeat: 0, lone: 0, tagWrong: 0, lineWrong: 0, numWrong: 0, best: 1, note: '' };
      for (let i = 0; i < 6; i++) {
        t.meals = []; EBMenu.open(id, refeed); const w = win(); row.scale.push(w.scale);
        EBMenu.apply(); const g = off(t, goal); row.best = Math.min(row.best, g);
        if (g > 0.055 && !w.gap) row.silent++;          // רחוק מהיעד בלי לומר
        if (w.gap && g < 0.045) row.noteNear++;         // הערה כשהיום דווקא קרוב
        if (w.gap) { row.note = w.gap; const num = Number((w.gap.match(/כ-(\d+) קק״ל/) || [])[1]); if (!(Math.abs(num - Math.abs(goal - kcalOf(t))) <= 12)) row.numWrong++;
          if (/כדי להגיע ליעד/.test(w.scaleLine) || (!/זה (המקסימום|המינימום)/.test(w.scaleLine) && !/^אחרי עיגול הגרמים/.test(w.gap))) row.lineWrong++; }
        if (new Set(t.meals.map(m => m.libId)).size !== t.meals.length) row.dup++;
        if (t.meals.some(m => rare(byId[m.libId]))) row.rare++;
        if (refeed !== t.meals.every(m => /\(יום טעינה\)$/.test(m.name)) || refeed !== /יום טעינה/.test(w.title)) row.tagWrong++;
      }
      /* "החלפה": כל משבצת עוברת על כל הארוחות האחרות שלה */
      for (let j = 0; j < plan.slots.length; j++) { t.meals = []; EBMenu.open(id, refeed); row.swap.push(swapRound(j, poolOf(plan, plan.slots[j]))); }
      /* "הצעה אחרת": לא אותו יום פעמיים ברצף, אלא אם אין יום אחר — ואז יש הודעה */
      EBMenu.open(id, refeed); const days = {}; let prev = win().day; days[prev] = 1;
      for (let i = 0; i < 10; i++) { const tn = toasts.length; EBMenu.again(); const now = win().day; days[now] = 1;
        if (now === prev) { if (toasts.length > tn && /אין כאן יום אחר שקרוב ליעד/.test(toasts[toasts.length - 1])) row.lone++; else row.repeat++; } prev = now; }
      row.again = Object.keys(days).length; closeModal();
      /* כל הימים האפשריים בדיאטה (עשרות), ומי מהם מגיע ליעד — נספר כאן, בלי לשאול את התפריט.
         החלון צריך להציג רק ימים כאלה כשיש, לעבור על כולם ב"הצעה אחרת", ולומר "אין" רק כשבאמת אין */
      const pools = plan.slots.map(sl => poolM(plan, sl)), dist = {}; let nearest = Infinity, combos = 0;
      (function rec(j, acc) { if (j === pools.length) { if (new Set(acc).size !== acc.length) return; combos++; const d = distOf(acc, goal); dist[acc.map(m => m.name).join('|')] = d; nearest = Math.min(nearest, d); return; }
        pools[j].forEach(m => rec(j + 1, acc.concat([m]))); })(0, []);
      const land = Object.keys(dist).filter(k => dist[k] <= 0.05), n = land.length;
      EBMenu.open(id, refeed); const walk = [win()]; for (let i = 0; i < Math.max(n, 1); i++) { EBMenu.again(); walk.push(win()); } closeModal();
      const firstN = walk.slice(0, Math.max(n, 1));
      /* וגם כל יום שמגיעים אליו ב"החלפה": הערה אם ורק אם הוא רחוק מהיעד ביותר מ-5% */
      const sw = []; for (let j = 0; j < pools.length; j++) { EBMenu.open(id, refeed); for (let k = 0; k < pools[j].length; k++) { EBMenu.swap(j); sw.push(win()); } } closeModal();
      const edge = () => false;   // אין "כמעט": המדידה כאן והמדידה בתפריט הן אותה מדידה
      row.oracle = { combos, keys: Object.keys(dist).length, lands: n, nearest: Math.round(nearest * 1000) / 10,
        unknown: walk.filter(w => dist[w.day] === undefined).length,
        shownLand: firstN.every(w => dist[w.day] <= 0.05), allShown: new Set(firstN.map(w => w.day)).size === firstN.length,
        noteOnLanding: walk.filter(w => dist[w.day] <= 0.05 && w.gap).length, silent: walk.filter(w => dist[w.day] > 0.05 && !w.gap).length,
        swapDays: sw.length, swapFar: sw.filter(w => dist[w.day] > 0.05).length, swapUnknown: sw.filter(w => dist[w.day] === undefined).length,
        swapSilent: sw.filter(w => dist[w.day] > 0.05 && !w.gap && !edge(w)).length, swapNoteNear: sw.filter(w => dist[w.day] <= 0.05 && w.gap && !edge(w)).length,
        swapWrongAdvice: sw.filter(w => w.gap && (n > 0) !== /״הצעה אחרת״ תביא יום שמגיע ליעד/.test(w.gap)).length,
        saysNone: walk.filter(w => /ואין כאן יום שמגיע אליו/.test(w.gap)).length, walk: walk.length,
        farthest: Math.round(Math.max(...walk.map(w => dist[w.day] === undefined ? 9 : dist[w.day])) * 1000) / 10,
        shownVsOracle: Math.max(...walk.map(w => dist[w.day] === undefined ? 9 : Math.abs(Math.abs(w.kcal - goal) / goal - dist[w.day]))) };
      out.diet.push(row);
    }
    /* לדיאטת המחזורים יש בחלון מעבר בין יום קיטו ליום טעינה */
    set('s1', 'keto_cyc'); EBMenu.open('s1'); out.cycButtons = [...document.querySelectorAll('#modal .mb button')].map(x => x.innerText).filter(x => /^יום (קיטו|טעינה)$/.test(x)); closeModal();

    /* ---------- יעד שאי אפשר להגיע אליו: מה כתוב, והאם אפשר לעשות את מה שכתוב ---------- */
    const real = EBMetrics.compute;
    const probe = (diet, goal) => { EBMetrics.compute = () => ({ kcal: goal, protein: goal * 0.05, carbs: goal * 0.1, fatG: goal * 0.04 });
      /* אותו זרע — אותו יום בכל פתיחה, כך שאפשר לנסות החלפה בכל משבצת מאותה נקודת התחלה */
      const same = () => { reseed(SEED + goal); EBMenu.open('s5'); return win(); };
      set('s5', diet); const w = same(), o = { note: w.gap, line: w.scaleLine, kcal: w.kcal, goal: w.goal, slots: w.rows.length, closest: Math.abs(w.kcal - goal) / goal, moved: 0 };
      /* כמה קרוב ליעד מביאה החלפה של ארוחה אחת */
      for (let j = 0; j < w.rows.length; j++) { if (!w.rows[j].swap) continue; if (same().day !== w.day) o.moved++;
        for (let k = 0; k < 8; k++) { EBMenu.swap(j); o.closest = Math.min(o.closest, Math.abs(win().kcal - goal) / goal); } }
      /* וגם "הצעה אחרת" */
      same(); for (let k = 0; k < 6; k++) { EBMenu.again(); o.closest = Math.min(o.closest, Math.abs(win().kcal - goal) / goal); }
      o.closest = Math.round(o.closest * 1000) / 10; closeModal(); EBMetrics.compute = real; return o; };
    out.notes.wayUnder = probe('med', 9000);        // גם היום הכי גדול רחוק מאוד
    out.notes.wayOver = probe('if16', 600);         // גם היום הכי קטן גדול מדי
    out.notes.regUnder = probe('', 9000);           // תפריט רגיל עם שש ארוחות, ועדיין לא מספיק
    out.notes.medUnder = probe('med', 3337);        // חסר, אבל לא הרבה
    out.notes.ketoUnder = probe('keto_hp', 3400);
    /* דיאטה שכן מגיעה ליעד, אבל המאמן החליף ארוחות עד שהתרחק ממנו: ההערה שולחת ל"הצעה אחרת", והיא באמת מחזירה ליעד */
    set('s5', 'keto'); EBMenu.open('s5'); let far = null;
    for (let j = 0; j < 4 && !far; j++) for (let k = 0; k < 4 && !far; k++) { EBMenu.swap(j); if (win().gap) far = win(); }
    out.notes.back = { note: far ? far.gap : '', off: far ? Math.abs(far.kcal - far.goal) / far.goal : 0 };
    if (far) { EBMenu.again(); const w = win(); out.notes.back.after = { note: w.gap, off: Math.abs(w.kcal - w.goal) / w.goal }; } closeModal();
    /* יעד רגיל: בלי הערה */
    set('s4', ''); EBMenu.open('s4'); out.notes.none = win().gap; closeModal();

    /* ---------- "להחליף את הארוחות שכבר בתפריט" ---------- */
    const tr = set('s2', ''); EBMenu.open('s2'); const first = win().replace; EBMenu.apply(); const n1 = tr.meals.length;
    EBMenu.open('s2'); const second = win().replace; EBMenu.apply(); const n2 = tr.meals.length;
    EBMenu.open('s2'); document.getElementById('mn_replace').checked = true; EBMenu.apply(); const n3 = tr.meals.length;
    out.replace = { first, second, n1, n2, n3, ids: new Set(tr.meals.map(m => m.id)).size, closed: !isOpen(),
      by5: tr.meals.every(m => m.items.every(x => x[1] % 5 === 0 && x[1] >= 5)), desc: tr.meals.map(m => m.desc.split(' · ')[0]) };

    /* ---------- מה שהמתאמן כתב בשאלון מוצג בראש החלון ---------- */
    const heedOf = (ans, act) => { const tq = set('s2'); if (ans) tq.intake = { answers: ans }; else delete tq.intake; EBMenu.open('s2'); if (act) act();
      const el = document.querySelector('#modal [data-mn-heed]'); const o = el ? { txt: el.innerText, tags: el.querySelectorAll('i, script, img').length } : null; closeModal(); delete tq.intake; return o; };
    out.heed = {
      none: heedOf(null), empty: heedOf({ diet: '', medical: '  ' }), odd: heedOf({ diet: { a: 1 }, medical: null }),
      neg: ['אין', 'לא', 'ללא', '-', 'אין.', 'אין מגבלות', 'אין מגבלות תזונתיות', 'אין מגבלות תזונתיות בכלל', 'ללא מגבלות', 'אוכל הכל', 'אוכלת הכל', 'הכל', 'כלום']
        .map(v => heedOf({ diet: v, medical: 'בריא לחלוטין' })).filter(Boolean).length,
      diet: heedOf({ diet: 'צמחונית, בלי לקטוז', medical: 'אין' }),
      med: heedOf({ diet: 'אין', medical: 'סוכרת סוג 2' }),
      both: heedOf({ diet: 'אלרגיה לבוטנים', medical: 'לחץ דם גבוה' }),
      butNot: heedOf({ diet: 'אין אלרגיות חוץ מבוטנים', medical: 'לא נוטל תרופות, אבל יש כולסטרול גבוה' }),
      html: heedOf({ diet: '<i>טבעוני</i><img src=x onerror=alert(1)>' }),
      long: heedOf({ diet: 'א'.repeat(400) }),
      afterSwap: heedOf({ diet: 'ללא גלוטן' }, () => { EBMenu.swap(0); EBMenu.again(); })
    };

    /* שורות מהשאלון שהקליטה לא זיהתה (intake.extra), והערות הבריאות שבכרטיס המתאמן. בודק עצמאי, 31.12.2026:
       "אלרגיות: בוטנים" בשורה משלה לא הוצגה בכלל, וגם לא מה שהמאמן עצמו כתב בכרטיס */
    const heedMore = mut => { const tq = set('s2'); mut(tq); EBMenu.open('s2'); const el = document.querySelector('#modal [data-mn-heed]');
      const o = el ? { txt: el.innerText, tags: el.querySelectorAll('b b, i, script, img').length } : null; closeModal(); delete tq.intake; delete tq.healthNote; return o; };
    out.heedMore = {
      extra: heedMore(tq => { tq.intake = { answers: {}, extra: [{ label: 'אלרגיות', value: 'בוטנים' }, { label: '', value: 'תזונה, אורח חיים והתאוששות' },
        { label: 'האם מבוצע שימוש בתוספי תזונה', value: 'קריאטין' }, { label: '', value: 'מרגיש טוב בדרך כלל' }, { label: '', value: 'רגישות ללקטוז' },
        { label: 'אלרגיה לתרופות', value: 'אין' }, null, { label: 'x' }] }; }),
      many: heedMore(tq => { tq.intake = { extra: [1, 2, 3, 4, 5].map(i => ({ label: '', value: 'אלרגיה מספר ' + i })) }; }),
      note: heedMore(tq => { tq.intake = { answers: { injuries: 'ברך ימין', medical: 'אסתמה', pain: 'אין' } }; tq.healthNote = 'פציעות: ברך ימין\nרקע רפואי: אסתמה\nאלרגי לאגוזים'; }),
      noteOnly: heedMore(tq => { tq.healthNote = 'נוטל תרופה לבלוטת התריס'; }),
      copyOnly: heedMore(tq => { tq.intake = { answers: { injuries: 'ברך ימין' } }; tq.healthNote = 'פציעות:  ברך   ימין'; }),
      edited: heedMore(tq => { tq.intake = { answers: { injuries: 'ברך ימין' } }; tq.healthNote = 'פציעות: ברך ימין, וגם רגיש לגלוטן'; }),
      noneNote: heedMore(tq => { tq.healthNote = ' אין. '; }),
      html: heedMore(tq => { tq.intake = { extra: [{ label: '<b>אלרגיות</b>', value: '<img src=x onerror=alert(1)>בוטנים' }] }; tq.healthNote = '<i>צליאק</i>'; })
    };

    /* המתאמן נמחק (במכשיר אחר) בזמן שהחלון פתוח: כל כפתור סוגר את החלון, בלי שגיאה */
    out.gone = ['swap', 'again', 'apply'].map(fn => { const o = { fn, threw: '' }; const tmp = Object.assign({}, who('s2'), { id: 'gone1', meals: [] }); S.trainees.push(tmp);
      const drop = () => { const ix = S.trainees.indexOf(tmp); if (ix >= 0) S.trainees.splice(ix, 1); }, tn = toasts.length;   // מוחקים מאותו מערך: שאר הבדיקה מחזיקה אותו
      try { EBMenu.open('gone1'); o.opened = isOpen(); drop(); EBMenu[fn](0); } catch (e) { o.threw = e.message; }
      o.openAfter = isOpen(); o.toast = toasts.slice(tn).join(' | '); o.saved = tmp.meals.length; if (isOpen()) closeModal(); drop(); return o; });

    /* ---------- בלי נתונים אין תפריט, ואין שגיאה ---------- */
    const bare = { id: 'x0', name: 'חסר', status: 'active', program: { days: [] }, meals: [] }; S.trainees.push(bare);
    const tn = toasts.length; let threw = ''; try { EBMenu.open('x0'); } catch (e) { threw = e.message; }
    out.bare = { threw, toast: toasts.slice(tn).join(' | '), open: isOpen(), meals: bare.meals.length };

    /* ---------- יעד שהמאמן הקליד ביד (program.targetsOverride) הוא היעד של התפריט ---------- */
    const typedOf = (id, ov, diet, refeed) => { const tq = set(id, diet), keep = tq.program; tq.program = Object.assign({}, keep, { targetsOverride: ov });
      let m = null; try { m = EBMetrics.compute(tq); } catch (e) {}
      const tn2 = toasts.length; let err = ''; try { EBMenu.open(id, refeed); } catch (e) { err = e.message; }
      const opened = isOpen(), w = opened ? win() : null;
      const cells = opened ? [...document.querySelectorAll('#modal .mb .row div[style*="font-family:Heebo"]')].map(x => x.innerText.replace(/\s+/g, ' ').trim()) : [];
      let saved = null; if (opened) { EBMenu.apply(); saved = { n: tq.meals.length, kcal: kcalOf(tq) }; }
      tq.program = keep; tq.meals = []; if (diet) delete tq.diet;
      return { err, opened, goal: w && w.goal, kcal: w && w.kcal, rows: w && w.rows.length, slots: w && w.rows.map(x => x.slot).join(','), cells, saved, toast: toasts.slice(tn2).join(' | '),
        calc: m && m.kcal ? Math.round(m.kcal) : null, refeedCarbs: m && m.refeed ? Math.round(m.refeed.carbs) : null }; };
    /* לשונית התפריט אחרי "הוספה": הסיכום מול היעד שהמתאמן רואה, לא מול החישוב */
    const tabOf = (id, ov) => { const tq = set(id), keep = tq.program; tq.program = Object.assign({}, keep, ov ? { targetsOverride: ov } : {});
      const calc = Math.round(EBMetrics.compute(tq).kcal), day = EBTargets.daily(tq); EBMenu.open(id); const w = win(); EBMenu.apply();
      const en = EBSync.enabled, us = EBSync.user; EBSync.enabled = () => true; EBSync.user = () => ({ id: 'u-test' });
      let html = ''; try { html = EBMeals.tab(tq); } finally { EBSync.enabled = en; EBSync.user = us; }
      const box = document.createElement('div'); box.innerHTML = html; const txt = box.innerText || box.textContent;
      const bars = [...box.querySelectorAll('div[style*="min-width:120px"]')].map(b => ({ txt: b.textContent.replace(/\s+/g, ' ').trim(), red: /var\(--bad\)/.test(b.innerHTML) }));
      const sum = kcalOf(tq); tq.program = keep; tq.meals = [];
      return { calc, daily: day, winGoal: w.goal, sum, bars, shows: g => new RegExp('(^|\\D)' + sum + ' / ' + g + '(\\D|$)').test(txt.replace(/\s+/g, ' ')) }; };
    const tabTyped = tabOf('s2', { kcal: '2700-2900', protein: 180 }), tabPlain = tabOf('s2', null);
    out.tab = { typed: { calc: tabTyped.calc, daily: tabTyped.daily, winGoal: tabTyped.winGoal, sum: tabTyped.sum, bars: tabTyped.bars, showsTyped: tabTyped.shows(2800), showsCalc: tabTyped.shows(tabTyped.calc) },
      plain: { calc: tabPlain.calc, daily: tabPlain.daily, winGoal: tabPlain.winGoal, sum: tabPlain.sum, bars: tabPlain.bars, showsCalc: tabPlain.shows(tabPlain.calc) } };

    /* ההערה לא מבטיחה מה שהלחיצה הבאה לא מקיימת. ביעד בקצה (4,900–5,200 קק״ל) הדגימה האקראית מוצאת
       יום שמגיע ליעד פעם כן ופעם לא; בלי לזכור את מה שנמצא, "הצעה אחרת תביא יום שמגיע ליעד" נשבר */
    out.promise = (() => { const o = { made: 0, kept: 0, tries: 0, presses: [], bad: [] }; const tq = set('x6'), keep = tq.program, rnd = Math.random;
      [4500, 4700, 4900, 5000].forEach((kc, ix) => { tq.program = Object.assign({}, keep, { targetsOverride: { kcal: kc } }); let made = 0;
        for (let a = 0; a < 14 && made < 2; a++) { o.tries++; reseed(SEED + 9000 + ix * 100 + a); EBMenu.open('x6');
          if (win().gap) { closeModal(); continue; }   // צריך יום פתיחה שמגיע ליעד: כך ידוע שיש כזה
          const n = win().rows.length; let k = 0, found = false;
          for (; k < 400 && !found; k++) { EBMenu.swap(k % n); found = /תביא יום שמגיע ליעד/.test(win().gap); }   // מחליפים עד שהיום יוצא מהיעד וההערה מבטיחה
          if (!found) { closeModal(); continue; }
          made++; o.made++; o.presses.push(k);
          Math.random = () => 0;   // הדגימה הבאה "עיוורת": כל ההגרלות נותנות אותו יום, שלא מגיע ליעד
          try { EBMenu.again(); } finally { Math.random = rnd; }
          const w = win(); if (!w.gap && Math.abs(w.kcal - w.goal) / w.goal <= 0.05) o.kept++; else if (o.bad.length < 3) o.bad.push(kc + ': ' + w.kcal + '/' + w.goal + ' · ' + w.gap.slice(0, 70));
          closeModal(); } });
      tq.program = keep; tq.meals = []; return o; })();

    /* יעדים שהוקלדו ביד ולא מסתדרים זה עם זה (מתאמן אמיתי, 31.12.2026: 2,200 קק״ל לצד 120/140/60 = 1,580):
       התרעה בכרטיס היעדים ובחלון התפריט, ורק שם */
    out.mix = (() => { const tq = set('s4'), keep = tq.program, o = {};
      const card = () => { const d = document.createElement('div'); d.innerHTML = targetsCard(tq); const g = d.querySelector('[data-tg-gap]'); return g ? g.textContent.replace(/\s+/g, ' ').trim() : null; };
      const winMix = (diet, refeed) => { if (diet) tq.diet = diet; EBMenu.open('s4', refeed); const g = document.querySelector('#modal [data-mn-mix]'); const r = g ? g.innerText.replace(/\s+/g, ' ').trim() : null;
        closeModal(); if (diet) delete tq.diet; return r; };
      o.plainCard = card(); o.plainWin = winMix();
      tq.program = Object.assign({}, keep, { targetsOverride: { kcal: 2200, protein: 120, carbs: 140, fat: 60 } });
      o.badCard = card(); o.badWin = winMix();
      EBMenu.open('s4'); EBMenu.swap(0); EBMenu.again(); o.badAfter = !!document.querySelector('#modal [data-mn-mix]'); const w = win(); o.kcal = w.kcal; o.goal = w.goal; closeModal();
      tq.program = Object.assign({}, keep, { targetsOverride: { kcal: 2200, protein: 150, carbs: 240, fat: 70 } });   // 600 + 960 + 630 = 2,190
      o.okCard = card(); o.okWin = winMix();
      tq.program = Object.assign({}, keep, { targetsOverride: { kcal: 1500, carbs: 20 } });   // קיטו: השומן המחושב שייך ליעד קלוריות אחר
      o.ketoWin = winMix('keto_cyc', false); o.refeedWin = winMix('keto_cyc', true);
      tq.program = keep; tq.meals = []; return o; })();

    /* אותו יעד מוקלד גם בסיכום השבועי שנשלח למתאמן, בפיד של המאמן ובקובץ התוכנית */
    out.typedElsewhere = (() => { const tq = set('s2'), keep = tq.program; tq.program = Object.assign({}, keep, { targetsOverride: { kcal: '2700-2900', protein: 180 } });
      tq.foodLog = {}; tq.foodLog[todayISO()] = [{ name: 'בדיקה', k: 2750 }];
      const o = { calc: Math.round(EBMetrics.compute(tq).kcal) };
      try { o.summary = weeklySummary(tq).split('\n').filter(l => /תזונה/.test(l))[0] || ''; } catch (e) { o.summary = 'ERR ' + e.message; }
      try { const ev = dashEvents().filter(e => e.t === tq && e.kind === 'food')[0]; o.feed = ev ? ev.what + ' | ' + ev.delta : ''; } catch (e) { o.feed = 'ERR ' + e.message; }
      try { const d = document.createElement('div'); d.innerHTML = EBExport.build(tq).replace(/<script[\s\S]*?<\/script>/g, ''); o.pills = [...d.querySelectorAll('.pill')].map(x => x.textContent.replace(/\s+/g, ' ').trim()); } catch (e) { o.pills = ['ERR ' + e.message]; }
      tq.program = keep; o.pillsPlain = (() => { try { const d = document.createElement('div'); d.innerHTML = EBExport.build(tq).replace(/<script[\s\S]*?<\/script>/g, ''); return [...d.querySelectorAll('.pill')].map(x => x.textContent.replace(/\s+/g, ' ').trim()); } catch (e) { return ['ERR ' + e.message]; } })();
      delete tq.foodLog; return o; })();

    S.trainees.push({ id: 'x1', name: 'בלי חישוב', status: 'active', program: { days: [] }, meals: [] });
    out.typed = {
      kcal: typedOf('s4', { kcal: 2200 }), up: typedOf('s2', { kcal: 2800 }), range: typedOf('s4', { kcal: '2100-2300' }),
      protein: typedOf('s4', { protein: 200 }), junk: typedOf('s4', { kcal: 'abc', protein: 0, carbs: '', fat: null }),
      noCalc: typedOf('x1', { kcal: 1800 }), noKcal: typedOf('x1', { protein: 150 }),
      refeed: typedOf('s1', { kcal: 1500, carbs: 20 }, 'keto_cyc', true)
    };

    /* ---------- כמה ארוחות ביום: הארוחה נוספת בדיוק כשיום של ארוחות רגילות היה צריך יותר מפי 1.5 ---------- */
    const medK = ms => { const ks = ms.map(kOfM).sort((a, b) => a - b); return ks[Math.floor((ks.length - 1) / 2)]; };   // הארוחה האמצעית במשבצת
    const PR = EBMenu.PLANS[''], u4 = PR.slots.reduce((a, sl) => a + medK(poolM(PR, sl)), 0), uPost = medK(poolM(PR, PR.more[0]));
    const th5 = u4 * 1.5, th6 = (u4 + uPost) * 1.5;
    out.steps = { th5: Math.round(th5), th6: Math.round(th6), below5: typedOf('s4', { kcal: Math.floor(th5) - 5 }), above5: typedOf('s4', { kcal: Math.ceil(th5) + 5 }),
      below6: typedOf('s4', { kcal: Math.floor(th6) - 5 }), above6: typedOf('s4', { kcal: Math.ceil(th6) + 5 }) };

    /* ---------- הסימון "להחליף את הארוחות" נשאר אחרי "החלפה" ו"הצעה אחרת" ---------- */
    const box = () => document.getElementById('mn_replace'), label = () => (document.querySelector('#modal .mb label') || {}).innerText || '';
    const tk = set('s3', ''); EBMenu.open('s3'); EBMenu.apply(); const k0 = tk.meals.length;
    EBMenu.open('s3'); const kDef = box().checked; box().checked = true; EBMenu.swap(0); const kSwap = box().checked; EBMenu.again(); const kAgain = box().checked; EBMenu.swap(2); EBMenu.apply(); const k1 = tk.meals.length;
    EBMenu.open('s3'); box().checked = true; EBMenu.swap(1); box().checked = false; EBMenu.again(); const kOff = box().checked; EBMenu.apply(); const k2 = tk.meals.length;
    EBMenu.open('s3'); box().checked = true; closeModal(); EBMenu.open('s3'); const kReopen = box().checked; const lblMany = label(); closeModal();
    tk.meals = tk.meals.slice(0, 1); EBMenu.open('s3'); const lblOne = label(); closeModal(); tk.meals = [];
    /* דיאטת מחזורים: מעבר ליום טעינה באותו חלון לא מוחק את הסימון */
    const tc = set('s1', 'keto_cyc'); EBMenu.open('s1'); EBMenu.apply(); const c0 = tc.meals.length;
    EBMenu.open('s1'); box().checked = true; [...document.querySelectorAll('#modal .mb button')].find(x => x.innerText === 'יום טעינה').click(); const cKeep = !!box() && box().checked; EBMenu.apply();
    out.tick = { k0, kDef, kSwap, kAgain, k1, kOff, k2, kReopen, lblMany, lblOne, c0, cKeep, c1: tc.meals.length, cTag: tc.meals.every(m => /\(יום טעינה\)$/.test(m.name)) };
    delete tc.diet; tc.meals = [];

    /* ---------- דיאטה שאין לה משבצות בתפריט האוטומטי, או ערך לא מוכר: תפריט רגיל, גם בכותרת ---------- */
    EBMetrics.DIETS.zz_test = Object.assign({}, EBMetrics.DIETS.med, { he: 'דיאטת בדיקה' });
    const odd = d => { const tq = set('s2', d); let err = ''; try { EBMenu.open('s2'); } catch (e) { err = e.message; }
      const o = { err, open: isOpen(), title: isOpen() ? win().title : '', regular: isOpen() && win().names.every(nm => EBLib.MEALS.some(m => m.name === nm && !m.section)) }; closeModal(); delete tq.diet; return o; };
    out.odd = { noPlan: odd('zz_test'), proto: odd('constructor'), unknown: odd('אין דיאטה כזאת') }; delete EBMetrics.DIETS.zz_test;

    /* ---------- "לא לכל יום" בכל ניסוח: ארוחה כזאת לא נכנסת לתפריט לבד ---------- */
    const keepMeals = EBLib.MEALS.slice(), restore = () => { EBLib.MEALS.length = 0; keepMeals.forEach(m => EBLib.MEALS.push(m)); };
    const phrase = (note, inName) => { EBLib.MEALS.length = 0; keepMeals.forEach(m => { if (m.section || m.type !== 'snack') EBLib.MEALS.push(m); });
      EBLib.MEALS.push({ id: 'zzA', name: 'ביניים רגילה לבדיקה', type: 'snack', items: [['בננה', 120], ['יוגורט 0%', 150]], note: 'כל יום' });
      EBLib.MEALS.push({ id: 'zzB', name: 'ביניים אחרת לבדיקה' + (inName ? ' ' + note : ''), type: 'snack', items: [['בננה', 120], ['קוטג׳ 1%', 100]], note: inName ? '' : note });
      set('s2', ''); let other = 0, btn = 0; for (let i = 0; i < 5; i++) { EBMenu.open('s2'); const sn = win().rows.find(x => x.slot === 'ביניים'); if (sn.name !== 'ביניים רגילה לבדיקה') other++; if (sn.swap) btn++; }
      closeModal(); restore(); return { note, other, btn }; };
    out.phrases = ['ארוחה חופשית', 'פעם בשבוע', 'עד פעמיים בשבוע', 'לא כל יום', 'לא לכל יום', 'מדי פעם', 'מידי פעם', 'ארוחת שבת', 'לסוף שבוע', 'ארוחת צ׳יט'].map(x => phrase(x));
    out.phraseName = phrase('ארוחה חופשית', true); out.phraseOk = phrase('מתאים לכל יום, גם בשבת');

    /* ---------- משבצת שאין לה ארוחות מהסוג שלה מקבלת את כל ארוחות הדיאטה — ואותה ארוחה עדיין לא חוזרת באותו יום ---------- */
    EBLib.MEALS.length = 0; keepMeals.forEach(m => { if (!(m.section === 'keto' && m.type === 'snack')) EBLib.MEALS.push(m); });
    set('s3', 'keto'); let dupDays = 0, seenDays = 0; for (let i = 0; i < 8; i++) { EBMenu.open('s3'); for (let k = 0; k < 8; k++) { const w = win(); seenDays++; if (new Set(w.names).size !== w.names.length) dupDays++; EBMenu.again(); } }
    out.fallback = { dupDays, seenDays, pool: poolOf(EBMenu.PLANS.keto, EBMenu.PLANS.keto.slots[3]).length }; closeModal(); restore(); delete who('s3').diet; who('s3').meals = [];
    out.mealsBack = EBLib.MEALS.length === keepMeals.length;
    return out;
  }, { SEED, REPS });

  /* ---------- בטלפון: החלון נפתח מלמעלה, לא קופץ ב"החלפה", ובלי כפתור "שחזור" ---------- */
  await p.setViewportSize({ width: 390, height: 640 });
  const ph = await p.evaluate(async () => {
    const wait = ms => new Promise(res => setTimeout(res, ms));
    const t = S.trainees.find(x => x.id === 's5'); delete t.diet; t.meals = [];
    EBMenu.open('s5'); EBMenu.apply();                 // שש ארוחות בתפריט: בחלון הבא יש תיבת סימון
    EBMenu.open('s5'); await wait(200);
    const mb = document.querySelector('#modal .mb'), mask = document.getElementById('mask'), foot = [...document.querySelectorAll('#modal .mf .btn')];
    const o = { focus: (document.activeElement || {}).id || '', top0: mb.scrollTop, revert: !!document.querySelector('#modal .revert-btn'), box: !!document.getElementById('mn_replace'),
      buttons: foot.map(x => x.innerText).join(','), oneRow: new Set(foot.map(x => x.offsetTop)).size === 1, tall: mb.scrollHeight - mb.clientHeight, wide: document.documentElement.scrollWidth };
    mb.scrollTop = 90; mask.scrollTop = 40; const m1 = mask.scrollTop;
    EBMenu.swap(4); await wait(120); o.afterSwap = document.querySelector('#modal .mb').scrollTop; o.sameBox = document.querySelector('#modal .mb') === mb;
    o.focusSwap = document.activeElement === document.querySelectorAll('#modal .mb .line-item')[4].querySelector('button');
    EBMenu.again(); await wait(120); o.afterAgain = document.querySelector('#modal .mb').scrollTop; o.maskKept = document.getElementById('mask').scrollTop === m1; o.focus2 = (document.activeElement || {}).id || '';
    closeModal(); t.meals = []; return o;
  });

  const pc = x => Math.round(x * 1000) / 10 + '%';
  /* הרשימה נעולה בכוונה. ההחלטה מי "לא לכל יום" נקבעת לפי ההערה של הארוחה בספרייה, ומילה כמו
     "פעמיים בשבוע" יכולה להיות גם המלצה ("דג — מומלץ פעמיים בשבוע"). אם הרשימה השתנתה — לבדוק
     שהארוחה שנכנסה או יצאה באמת לא מתאימה לכל יום, ואז לעדכן כאן. */
  const RARE_LIST = ['בורקס עם ביצה וסלט', 'בורקס תפוחי אדמה עם ביצה וסלט', 'גלידה כארוחה חופשית', 'המבורגר עם צ׳יפס וסלט', 'חמין', 'כבד בקר עם בצל ואורז', 'כבד עוף עם אורז ובצל מטוגן',
    'כבד עוף עם פתיתים ובצל', 'מרגז עם קוסקוס', 'פיצה מרגריטה', 'פלאפל בפיתה עם חומוס', 'פלאפל בפיתה עם סלט', 'שווארמה בקר בלאפה'].sort();
  t('הארוחות שלא נכנסות לתפריט היומי לבד: בדיוק הרשימה המוכרת', r.rare.join(' | ') === RARE_LIST.join(' | '), r.rare.filter(x => !RARE_LIST.includes(x)).concat(RARE_LIST.filter(x => !r.rare.includes(x)).map(x => 'חסר: ' + x)));

  const goals = r.reg.map(x => x.goal);
  t('המתאמנים בבדיקה מכסים יעד נמוך וגבוה', Math.min(...goals) < 1500 && Math.max(...goals) > 3800, goals);
  /* כמה ארוחות ביום: ארבע, עד שהמנות היו צריכות לגדול ביותר מפי 1.5 — ואז חמש ושש */
  const WANT = { c1: 4, s1: 4, s2: 4, s3: 5, s4: 5, s5: 6, x6: 6 };
  const TYPES = { 4: 'breakfast,lunch,dinner,snack', 5: 'breakfast,lunch,dinner,snack,post', 6: 'breakfast,lunch,dinner,snack,pre,post' };
  for (const x of r.reg) {
    const w = x.who + ' · יעד ' + x.goal, n = WANT[x.who];
    t('תפריט שנפתח מגיע ליעד הקלוריות (עד 5%): ' + w, x.open <= 0.05, pc(x.open));
    t('גם אחרי החלפה של ארוחה אחת: ' + w, x.swap1 <= 0.05, pc(x.swap1));
    t('גם אחרי החלפה של כל הארוחות: ' + w, x.swapAll <= 0.05, pc(x.swapAll));
    t('מה שנכנס לתפריט הוא בדיוק מה שהוצג בחלון: ' + w, x.shownVsSaved === 0, x.shownVsSaved);
    t(n + ' ארוחות ביום: ' + w, Object.keys(x.count).join() === String(n), x.count);
    t('הארוחות הנוספות הן לפני ואחרי אימון: ' + w, Object.keys(x.types).join('|') === TYPES[n], x.types);
    t('כשנוספה ארוחה — כתוב למה, וכשלא — לא: ' + w, x.moreWrong === 0, x.moreWrong);
    t('אין הערה על יעד רחוק: ' + w, x.gapNotes === 0, x.gapNotes);
    t('אותה ארוחה לא מופיעה פעמיים באותו יום: ' + w, x.dup === 0, x.dup);
    t('ארוחה חופשית או "פעם בשבוע" לא נכנסת לתפריט היומי: ' + w, x.rare.length === 0, x.rare);
    t('המנות בין פי 0.7 לפי 1.5: ' + w, x.scale.every(s => s >= 0.7 && s <= 1.5), [Math.min(...x.scale), Math.max(...x.scale)]);
    t('כל פתיחה נותנת יום אחר: ' + w, x.dayCount >= REPS - 1, x.dayCount + ' מתוך ' + REPS);
    /* אותן ארוחות לא חוזרות יום אחרי יום: הרבה ארוחות שונות, ואף אחת לא ברוב הימים */
    t('מגוון ארוחות: ' + w, x.distinct >= REPS * 2.5, x.distinct + ' ארוחות שונות ב-' + REPS + ' ימים');
    /* ביעד גבוה מאוד מעט ארוחות גדולות מספיק, ואותן רואים יותר */
    t('אף ארוחה לא חוזרת ביותר מ-40% מהימים: ' + w, x.top[1] <= x.opens * (x.who === 'x6' ? 0.55 : 0.4), x.top.concat(['מתוך ' + x.opens]));
    t('אין בתפריט מנה לא הגיונית (דבש, תמרים, שיבולת שועל יבשה, לחם): ' + w, x.over.length === 0, x.over.slice(0, 5));
    t('הקלוריות קרובות ליעד גם בממוצע (עד 1%): ' + w, x.mean.k <= 0.01, pc(x.mean.k));
    /* x6: ביעד של כ-4,000 קק״ל שש ארוחות מגיעות לקלוריות אבל לא לחלוקה — החלון מסמן את זה באחוזים */
    if (x.who !== 'x6') t('גם החלבון, הפחמימה והשומן קרובים ליעד (בממוצע עד 8%, 8% ו-12%): ' + w, x.mean.p <= 0.08 && x.mean.c <= 0.08 && x.mean.f <= 0.12, [pc(x.mean.p), pc(x.mean.c), pc(x.mean.f)]);
    t('ארוחה אחת היא לא יותר מ-40% מהיום (לכל היותר ב-15% מהימים): ' + w, x.big <= x.opens * 0.15 && !x.rowKcalWrong, x.big + ' מתוך ' + x.opens + ' · הארוחה הגדולה ביותר ' + x.bigMeal + ' קק״ל');
    t('"הצעה אחרת" נותנת בכל לחיצה יום חדש: ' + w, x.again >= 10, x.again + ' ימים שונים ב-10 לחיצות');
  }
  const bigAll = r.reg.reduce((a, x) => a + x.big, 0), opensAll = r.reg.reduce((a, x) => a + x.opens, 0);
  t('…ובכל המתאמנים יחד: לכל היותר ב-4% מהימים', bigAll <= opensAll * 0.04, bigAll + ' מתוך ' + opensAll);
  t('אין בספרייה מנה לא הגיונית ממזון מרוכז (דבש עד 30 ג׳, תמרים ושיבולת שועל עד 80, לחם עד 110…)', r.caps.over.length === 0 && r.caps.checked > 300, r.caps.over.slice(0, 8).concat(['נבדקו ' + r.caps.checked]));
  const okSwap = s => s.button && s.stuck === 0 && s.missing === 0 && s.twice === 0;
  t('תפריט רגיל, 5 ארוחות: הסדר במסך', r.regSwap.slots.join(',') === 'בוקר,צהריים,ערב,ביניים,אחרי אימון', r.regSwap.slots);
  t('"החלפה" עוברת על כל ארוחות הביניים, כל אחת פעם אחת', okSwap(r.regSwap.snack) && r.regSwap.snack.others > 80, r.regSwap.snack);
  t('"החלפה" עוברת על כל ארוחות אחרי האימון', okSwap(r.regSwap.post) && r.regSwap.post.others > 50, r.regSwap.post);

  for (const x of r.diet) {
    const w = x.who + ' · ' + x.diet + ' · יעד ' + x.goal;
    t('יום רחוק מהיעד לא מוצג בלי הערה: ' + w, x.silent === 0, x);
    t('אין הערה כשהיום קרוב ליעד: ' + w, x.noteNear === 0, x);
    t('המספר בהערה הוא הפער האמיתי: ' + w, x.numWrong === 0, x.note);
    t('כשיש הערה, השורה על המנות אומרת מקסימום או מינימום: ' + w, x.lineWrong === 0, x);
    t('אותה ארוחה לא מופיעה פעמיים באותו יום: ' + w, x.dup === 0 && x.rare === 0, x);
    t('המנות בין פי 0.7 לפי 1.5: ' + w, x.scale.every(s => s >= 0.7 && s <= 1.5), x.scale);
    t('כפתור "החלפה" רק במשבצת שיש לה ארוחה אחרת: ' + w, x.swap.every(s => s.button), x.swap);
    t('"החלפה" עוברת על כל הארוחות של המשבצת, בלי להיתקע ובלי לדלג: ' + w, x.swap.every(okSwap), x.swap);
    t('"הצעה אחרת" לא מחזירה את אותו יום בלי לומר: ' + w, x.repeat === 0, x);
    t('יום טעינה מסומן בשמות הארוחות ובכותרת, ורק הוא: ' + w, x.tagWrong === 0, x);
    /* מול ספירה עצמאית של כל הימים האפשריים בדיאטה */
    const o = x.oracle;
    t('כל יום שהוצג מוכר לבדיקה, והמרחק שלו מהיעד כמו שהיא חישבה: ' + w, o.unknown === 0 && o.keys === o.combos && o.shownVsOracle < 1e-9, o);
    if (o.lands) t('יש ימים שמגיעים ליעד (' + o.lands + '): מוצגים רק הם, כולם אחד אחרי השני ב"הצעה אחרת", ובלי הערה: ' + w, o.shownLand && o.allShown && o.noteOnLanding === 0 && o.saysNone === 0 && o.silent === 0, o);
    else t('אין יום שמגיע ליעד: הערה שאומרת את זה, והיום מהקרובים ביותר ליעד: ' + w, o.silent === 0 && o.saysNone === o.walk && o.farthest <= o.nearest + 2.05, o);
    t('גם אחרי "החלפה": הערה אם ורק אם היום רחוק מהיעד ביותר מ-5%, ו"הצעה אחרת" מוצעת רק כשיש לה מה להביא: ' + w, o.swapUnknown === 0 && o.swapSilent === 0 && o.swapNoteNear === 0 && o.swapWrongAdvice === 0, o);
  }
  t('הבדיקה ראתה ימים רחוקים מהיעד אחרי "החלפה" בדיאטה שכן מגיעה ליעד', r.diet.some(x => x.oracle.lands > 0 && x.oracle.swapFar > 0), r.diet.map(x => x.oracle.swapFar).join(' '));
  t('הבדיקה ראתה דיאטות שמגיעות ליעד וכאלה שלא', r.diet.some(x => x.oracle.lands > 5) && r.diet.some(x => x.oracle.lands === 1) && r.diet.some(x => x.oracle.lands === 0), r.diet.map(x => x.oracle.lands).join(' '));
  const D = (id, d) => r.diet.find(x => x.who === id && x.diet === d);
  t('"החלפה" בדיאטות נבדקה על משבצות עם שלוש ארוחות ויותר, ועל משבצות עם ארוחה אחת', r.diet.some(x => x.swap.some(s => s.others >= 2)) && r.diet.some(x => x.swap.some(s => s.others === 0)), r.diet.map(x => x.swap.map(s => s.others).join('')).join(' '));
  /* יעדים שהמאגר של הדיאטה מגיע אליהם */
  for (const [id, d] of [['c1', 'keto'], ['c1', 'keto_hp'], ['c1', 'med'], ['c1', 'if16'], ['c1', 'keto_cyc'], ['s1', 'keto'], ['s1', 'keto_hp'], ['s1', 'med'], ['s1', 'if16'], ['s1', 'refeed'],
    ['s4', 'keto'], ['s4', 'if16'], ['s4', 'refeed'], ['s5', 'keto'], ['s5', 'refeed']])
    t('הדיאטה מגיעה ליעד: ' + id + ' · ' + d, D(id, d).best <= 0.05 && !D(id, d).note, D(id, d));
  /* ויעדים שלא: מתאמנת קטנה ביום טעינה (הארוחות גדולות מדי), מתאמן של 110 ק״ג (קטנות מדי) */
  t('יום טעינה למתאמנת של 52 ק״ג: כתוב שיש עודף', /קק״ל מעל היעד/.test(D('c1', 'refeed').note), D('c1', 'refeed'));
  t('ים תיכונית למתאמן של 110 ק״ג: כתוב שחסר', /חסרות כ-\d+ קק״ל/.test(D('s5', 'med').note), D('s5', 'med'));
  t('קיטו עתיר חלבון למתאמן של 110 ק״ג: כתוב שחסר', /חסרות כ-\d+ קק״ל/.test(D('s5', 'keto_hp').note), D('s5', 'keto_hp'));
  /* "הצעה אחרת" בדיאטה עם מעט ארוחות: פעם זה היה יום אחד בעשר לחיצות */
  for (const [id, d] of [['s1', 'keto_hp'], ['s1', 'keto'], ['s1', 'med'], ['c1', 'keto_hp'], ['s4', 'keto']])
    t('"הצעה אחרת" נותנת ימים שונים בדיאטה: ' + id + ' · ' + d, D(id, d).again >= 6, D(id, d).again + ' ימים שונים ב-10 לחיצות');
  t('דיאטת מחזורים: כפתורי יום קיטו ויום טעינה', r.cycButtons.length === 2, r.cycButtons);

  const N = r.notes;
  t('יעד גבוה מדי למאגר: כתוב כמה חסר', /חסרות כ-\d{4} קק״ל ליעד/.test(N.wayUnder.note) && Math.abs(Number((N.wayUnder.note.match(/כ-(\d+)/) || [])[1]) - (N.wayUnder.goal - N.wayUnder.kcal)) <= 10, N.wayUnder);
  t('יעד גבוה מדי למאגר: "זה המקסימום", לא "כדי להגיע ליעד"', /הוגדלו פי 1\.5 — זה המקסימום/.test(N.wayUnder.line) && !/כדי להגיע/.test(N.wayUnder.line), N.wayUnder.line);
  t('יעד נמוך מדי למאגר: כתוב כמה עודף, "זה המינימום"', /יש כ-\d+ קק״ל מעל היעד/.test(N.wayOver.note) && /הוקטנו פי 0\.7 — זה המינימום/.test(N.wayOver.line), N.wayOver);
  /* ההערה אומרת אמת: "אין כאן יום שמגיע ליעד" — ואכן שום החלפה ושום הצעה אחרת לא מגיעות ל-5% ממנו */
  for (const k of ['wayUnder', 'wayOver', 'regUnder', 'medUnder', 'ketoUnder'])
    t('כשאין יום שמגיע ליעד, ההערה אומרת את זה ומציעה להוסיף או למחוק ארוחה: ' + k, N[k].moved === 0 && /ואין כאן יום שמגיע אליו/.test(N[k].note) && !/הצעה אחרת/.test(N[k].note) && N[k].closest > 5, N[k]);
  t('יעד גבוה מדי: "להוסיף עוד ארוחה". יעד נמוך מדי: "למחוק ארוחה"', /להוסיף עוד ארוחה מ״ספריית ארוחות״/.test(N.wayUnder.note) && /למחוק ארוחה אחת/.test(N.wayOver.note), [N.wayUnder.note, N.wayOver.note]);
  /* וכשיש יום כזה — ההערה שולחת אליו, והוא באמת שם */
  t('המאמן החליף ארוחות והתרחק מהיעד: ההערה שולחת ל"הצעה אחרת"', N.back.off > 0.05 && /״הצעה אחרת״ תביא יום שמגיע ליעד/.test(N.back.note), N.back);
  t('ו"הצעה אחרת" באמת מחזירה יום שמגיע ליעד, בלי הערה', !!N.back.after && N.back.after.note === '' && N.back.after.off <= 0.05, N.back);
  t('תפריט רגיל ליעד עצום: שש ארוחות, והערה שעדיין חסר', N.regUnder.slots === 6 && /חסרות כ-\d+ קק״ל/.test(N.regUnder.note), N.regUnder);
  t('יעד רגיל: בלי הערה', N.none === '', N.none);

  t('תפריט ראשון: בלי תיבת "להחליף"; כשכבר יש ארוחות — יש', r.replace.first === false && r.replace.second === true, r.replace);
  t('בלי סימון הארוחות נוספות, עם סימון הן מחליפות, והחלון נסגר', r.replace.n1 === 4 && r.replace.n2 === 8 && r.replace.n3 === 4 && r.replace.ids === 4 && r.replace.closed, r.replace);
  t('הגרמים בתפריט מעוגלים ל-5, ולכל ארוחה כתוב לאיזו שעה ביום', r.replace.by5 === true && r.replace.desc.join(',') === 'בוקר,צהריים,ערב,ביניים', r.replace);
  /* הסימון "להחליף" */
  const K = r.tick;
  t('הסימון "להחליף את הארוחות" לא מסומן מעצמו', K.kDef === false && K.kReopen === false, K);
  t('…ונשאר מסומן אחרי "החלפה" ואחרי "הצעה אחרת"', K.kSwap === true && K.kAgain === true, K);
  t('…ו"הוספה" אחריהן מחליפה את התפריט ולא מכפילה אותו', K.k0 === 5 && K.k1 === 5, K);
  t('…וסימון שהוסר נשאר מוסר: הארוחות נוספות', K.kOff === false && K.k2 === 10, K);
  t('…וגם במעבר מיום קיטו ליום טעינה באותו חלון', K.cKeep === true && K.c0 === 4 && K.c1 === 4 && K.cTag === true, K);
  t('"להחליף את 10 הארוחות", ובארוחה אחת: "להחליף את הארוחה"', /להחליף את 10 הארוחות שכבר בתפריט/.test(K.lblMany) && /להחליף את הארוחה שכבר בתפריט/.test(K.lblOne), [K.lblMany, K.lblOne]);
  /* כמה ארוחות ביום */
  const ST = r.steps;
  t('ארבע ארוחות עד שיום רגיל היה צריך יותר מפי 1.5 (' + ST.th5 + ' קק״ל), ומשם חמש', ST.below5.rows === 4 && ST.above5.rows === 5 && ST.above5.slots === 'בוקר,צהריים,ערב,ביניים,אחרי אימון', [ST.th5, ST.below5.rows, ST.above5.rows, ST.above5.slots]);
  t('…ושש כשגם חמש לא מספיקות (' + ST.th6 + ' קק״ל): לפני אימון ואחרי אימון', ST.below6.rows === 5 && ST.above6.rows === 6 && ST.above6.slots === 'בוקר,צהריים,ערב,ביניים,לפני אימון,אחרי אימון', [ST.th6, ST.below6.rows, ST.above6.rows, ST.above6.slots]);
  t('הספים הגיוניים: חמש ארוחות בין 2,200 ל-2,500 קק״ל, שש בין 2,800 ל-3,200', ST.th5 > 2200 && ST.th5 < 2500 && ST.th6 > 2800 && ST.th6 < 3200, [ST.th5, ST.th6]);
  /* דיאטה לא מוכרת */
  const O = r.odd;
  t('דיאטה שאין לה משבצות בתפריט האוטומטי: תפריט רגיל, גם בכותרת', O.noPlan.err === '' && O.noPlan.open && /תפריט רגיל/.test(O.noPlan.title) && !/דיאטת בדיקה/.test(O.noPlan.title) && O.noPlan.regular, O.noPlan);
  t('ערך דיאטה לא מוכר לא שובר כלום', O.proto.err === '' && O.unknown.err === '' && O.unknown.open && /תפריט רגיל/.test(O.unknown.title) && (!O.proto.open || /תפריט רגיל/.test(O.proto.title)), O);
  /* ניסוחים של "לא לכל יום" */
  for (const x of r.phrases) t('הערה "' + x.note + '": הארוחה לא נכנסת לתפריט לבד', x.other === 0 && x.btn === 0, x);
  t('גם כשזה כתוב בשם הארוחה', r.phraseName.other === 0 && r.phraseName.btn === 0, r.phraseName);
  t('הערה רגילה ("מתאים לכל יום") לא חוסמת: יש "החלפה" לארוחה השנייה', r.phraseOk.btn === 5, r.phraseOk);
  t('משבצת בלי ארוחות מהסוג שלה: כל ארוחות הדיאטה, ואף ארוחה לא פעמיים באותו יום', r.fallback.pool > 6 && r.fallback.seenDays === 64 && r.fallback.dupDays === 0, r.fallback);
  t('הספרייה חזרה למצבה אחרי הבדיקות', r.mealsBack === true, r.mealsBack);
  /* בטלפון */
  t('בטלפון: החלון נפתח מלמעלה, והמיקוד לא קופץ לתיבת הסימון שבתחתית', ph.box && ph.top0 === 0 && ph.focus !== 'mn_replace' && ph.focus2 !== 'mn_replace', ph);
  t('בטלפון: "החלפה" ו"הצעה אחרת" לא מזיזות את הגלילה', ph.tall >= 90 && ph.afterSwap === 90 && ph.afterAgain === 90 && ph.sameBox && ph.maskKept, ph);
  t('אחרי "החלפה" המיקוד נשאר על כפתור ההחלפה של אותה ארוחה (מקלדת)', ph.focusSwap === true, ph);
  t('בטלפון: שלושה כפתורים בשורה אחת, בלי "שחזור", ובלי גלילה לצדדים', ph.buttons === 'הוספה לתפריט,הצעה אחרת,סגירה' && ph.oneRow && !ph.revert && ph.wide <= 390, ph);
  const H = r.heed;
  t('בלי שאלון, שאלון ריק, או ערך שאינו טקסט: אין תזכורת', H.none === null && H.empty === null && H.odd === null, H);
  t('"אין", "ללא מגבלות", "אוכל הכל", "בריא לחלוטין": אין תזכורת', H.neg === 0, H.neg);
  t('מגבלה תזונתית מהשאלון מוצגת בראש החלון, במילים של המתאמן', !!H.diet && /תזונה ומגבלות: צמחונית, בלי לקטוז/.test(H.diet.txt) && !/רקע רפואי/.test(H.diet.txt), H.diet);
  t('רקע רפואי מהשאלון מוצג', !!H.med && /רקע רפואי: סוכרת סוג 2/.test(H.med.txt) && !/תזונה ומגבלות/.test(H.med.txt), H.med);
  t('שניהם יחד, ועם ההסבר שהתפריט לא מסנן', !!H.both && /אלרגיה לבוטנים/.test(H.both.txt) && /לחץ דם גבוה/.test(H.both.txt) && /לא מסנן לפי זה/.test(H.both.txt), H.both);
  t('משפט שמתחיל ב"אין" או "לא" אבל אומר משהו — מוצג', !!H.butNot && /חוץ מבוטנים/.test(H.butNot.txt) && /כולסטרול גבוה/.test(H.butNot.txt), H.butNot);
  t('מה שנכתב מוצג כטקסט, לא כקוד', !!H.html && H.html.tags === 0 && /<i>טבעוני<\/i>/.test(H.html.txt), H.html);
  t('תשובה ארוכה מאוד מקוצרת', !!H.long && /א{140}…/.test(H.long.txt) && !/א{141}/.test(H.long.txt), H.long && H.long.txt.length);
  t('התזכורת נשארת אחרי "החלפה" ו"הצעה אחרת"', !!H.afterSwap && /ללא גלוטן/.test(H.afterSwap.txt), H.afterSwap);
  const HM = r.heedMore;
  t('שורה מהשאלון שלא זוהתה ("אלרגיות: בוטנים", "רגישות ללקטוז") מוצגת בתזכורת', !!HM.extra && /מהשאלון של המתאמן/.test(HM.extra.txt) && /אלרגיות: בוטנים/.test(HM.extra.txt) && /רגישות ללקטוז/.test(HM.extra.txt), HM.extra);
  t('…וכותרת של השאלון, תשובה על תוספים, "מרגיש טוב" ותשובת "אין" — לא', !!HM.extra && !/אורח חיים|קריאטין|מרגיש|אלרגיה לתרופות/.test(HM.extra.txt), HM.extra);
  t('…לכל היותר שלוש שורות כאלה', !!HM.many && /אלרגיה מספר 3/.test(HM.many.txt) && !/אלרגיה מספר 4/.test(HM.many.txt), HM.many);
  t('הערות הבריאות שבכרטיס מוצגות, בלי לחזור על מה שהועתק מהשאלון', !!HM.note && (HM.note.txt.match(/אסתמה/g) || []).length === 1 && /הערות בריאות בכרטיס: אלרגי לאגוזים/.test(HM.note.txt) && !/פציעות|ברך/.test(HM.note.txt), HM.note);
  t('רק הערה בכרטיס, בלי שאלון: "מהכרטיס של המתאמן"', !!HM.noteOnly && /מהכרטיס של המתאמן/.test(HM.noteOnly.txt) && !/מהשאלון/.test(HM.noteOnly.txt) && /נוטל תרופה לבלוטת התריס/.test(HM.noteOnly.txt) && /לא מסנן לפי זה/.test(HM.noteOnly.txt), HM.noteOnly);
  t('הערה שהיא רק העתק של תשובת הפציעות, או "אין": אין תזכורת', HM.copyOnly === null && HM.noneNote === null, [HM.copyOnly, HM.noneNote]);
  t('שורה שהמאמן הוסיף לה משהו מוצגת כולה', !!HM.edited && /פציעות: ברך ימין, וגם רגיש לגלוטן/.test(HM.edited.txt), HM.edited);
  t('גם השורות האלה מוצגות כטקסט, לא כקוד', !!HM.html && HM.html.tags === 0 && /<b>אלרגיות<\/b>: <img/.test(HM.html.txt) && /<i>צליאק<\/i>/.test(HM.html.txt), HM.html);
  t('המתאמן נמחק כשהחלון פתוח: "החלפה", "הצעה אחרת" ו"הוספה" סוגרות את החלון, בלי שגיאה ובלי לשמור',
    r.gone.length === 3 && r.gone.every(o => o.opened && o.threw === '' && !o.openAfter && /כבר לא ברשימה/.test(o.toast) && o.saved === 0), r.gone);
  const TB = r.tab;
  t('לשונית התפריט מסכמת מול היעד שהוקלד (2,800), לא מול החישוב', TB.typed.winGoal === 2800 && TB.typed.daily.kcal === 2800 && TB.typed.daily.protein === 180 && TB.typed.calc < 2300 && TB.typed.showsTyped && !TB.typed.showsCalc, TB.typed);
  t('…ובלי פס אדום כשהתפריט על היעד', TB.typed.bars.length === 4 && !TB.typed.bars[0].red && / \/ 2800/.test(TB.typed.bars[0].txt) && / \/ 180 /.test(TB.typed.bars[1].txt), TB.typed.bars);
  t('…ובלי הקלדה — מול החישוב, כמו קודם', TB.plain.winGoal === TB.plain.calc && TB.plain.daily.kcal === TB.plain.calc && TB.plain.showsCalc && !TB.plain.bars[0].red, TB.plain);
  t('כשההערה מבטיחה ש"הצעה אחרת" תביא יום שמגיע ליעד — הלחיצה הבאה מביאה אותו (גם ב-5,000 קק״ל)', r.promise.made >= 6 && r.promise.kept === r.promise.made, r.promise);
  const MX = r.mix, mixTxt = '120 ג׳ חלבון, 140 ג׳ פחמימה ו-60 ג׳ שומן הם כ-1,580 קק״ל, ויעד הקלוריות הוא 2,200: פער של כ-620 קק״ל';
  t('יעדים שהוקלדו ולא מסתדרים: התרעה בכרטיס היעדים, עם המספרים', !!MX.badCard && MX.badCard.indexOf('המספרים לא מסתדרים. ' + mixTxt + '. המתאמן רואה את כולם') === 0, MX.badCard);
  t('…ובחלון התפריט, עם ההסבר שהתפריט נבנה לקלוריות', !!MX.badWin && MX.badWin.indexOf('היעדים שהוקלדו ביד לא מסתדרים: ' + mixTxt + '. התפריט נבנה ליעד הקלוריות') === 0, MX.badWin);
  t('…היא נשארת אחרי "החלפה" ו"הצעה אחרת", והתפריט עדיין על יעד הקלוריות', MX.badAfter === true && MX.goal === 2200 && Math.abs(MX.kcal - 2200) / 2200 <= 0.05, MX);
  t('בלי הקלדה, או כשהמספרים מסתדרים: אין התרעה', MX.plainCard === null && MX.plainWin === null && MX.okCard === null && MX.okWin === null, MX);
  t('ביום טעינה ההתרעה לא מוצגת (הפחמימה והשומן שם אחרים), וביום קיטו רגיל כן', MX.refeedWin === null && !!MX.ketoWin, [MX.ketoWin, MX.refeedWin]);
  const TE = r.typedElsewhere, calcTxt = TE.calc.toLocaleString('he-IL');
  t('הסיכום השבועי למתאמן מזכיר את היעד שהוקלד (2,800), לא את החישוב', /היעד 2,800\)/.test(TE.summary) && TE.summary.indexOf(calcTxt) < 0 && TE.calc < 2300, TE);
  t('בפיד של המאמן: "2,750 מתוך 2,800", ובלי סימון חריגה', /2,750 מתוך 2,800 קק״ל \| ok$/.test(TE.feed), TE.feed);
  t('בקובץ התוכנית: היעד כמו שהוקלד, גם כטווח', TE.pills.some(x => /^יעד יומי ?2700–2900 קק״ל$/.test(x)) && TE.pills.some(x => /^חלבון ?180 ג׳$/.test(x)), TE.pills);
  t('…ובלי הקלדה — החישוב, כמו קודם', TE.pillsPlain.some(x => new RegExp('^יעד יומי ?' + TE.calc + ' קק״ל$').test(x)), TE.pillsPlain);
  t('מתאמן בלי משקל וגובה: הודעה, בלי חלון ובלי שגיאה', r.bare.threw === '' && /אין יעד קלורי/.test(r.bare.toast) && !r.bare.open && r.bare.meals === 0, r.bare);
  /* 31.12.2026: התפריט נבנה לחישוב האוטומטי גם כשהמאמן הקליד יעד אחר, והמתאמן ראה בדף שלו מספר אחד ותפריט של מספר אחר */
  const Y = r.typed, within = (o, g) => !!o.saved && Math.abs(o.saved.kcal - g) / g <= 0.04;
  t('יעד קלוריות שהוקלד ביד: התפריט נבנה אליו ולא לחישוב', Y.kcal.goal === 2200 && Y.kcal.calc > 2700 && within(Y.kcal, 2200), Y.kcal);
  t('…וגם מספר הארוחות לפיו: 2,200 — ארבע ארוחות, לא חמש', Y.kcal.rows === 4 && Y.kcal.saved.n === 4, Y.kcal);
  t('יעד מוקלד גבוה מהחישוב מוסיף ארוחה', Y.up.goal === 2800 && Y.up.calc < 2300 && Y.up.rows === 5 && within(Y.up, 2800), Y.up);
  t('טווח ("2100-2300") — לאמצע שלו', Y.range.goal === 2200 && within(Y.range, 2200), Y.range);
  t('רק חלבון הוקלד: הקלוריות מהחישוב, החלבון מהמוקלד', Y.protein.goal === Y.protein.calc && /\/ 200 ג׳/.test(Y.protein.cells[1]), Y.protein);
  t('ערך מוקלד לא תקין לא משנה כלום', Y.junk.goal === Y.junk.calc && Y.junk.calc > 2700, Y.junk);
  t('בלי משקל וגובה אבל עם קלוריות מוקלדות: יש תפריט, ובלי "/ 0" ליעדים שאין', Y.noCalc.err === '' && Y.noCalc.opened && Y.noCalc.goal === 1800 && Y.noCalc.calc === null
    && Y.noCalc.cells.length === 4 && Y.noCalc.cells.slice(1).every(c => /^\d+ ג׳$/.test(c)) && within(Y.noCalc, 1800), Y.noCalc);
  t('בלי משקל וגובה ורק חלבון מוקלד: הודעה, בלי חלון', Y.noKcal.err === '' && !Y.noKcal.opened && /אין יעד קלורי/.test(Y.noKcal.toast), Y.noKcal);
  t('יום טעינה: קלוריות מוקלדות נכנסות, והפחמימה נשארת של הטעינה', Y.refeed.goal === 1500 && Y.refeed.refeedCarbs > 20 && Y.refeed.cells[2].indexOf('/ ' + Y.refeed.refeedCarbs + ' ') >= 0, Y.refeed);
  t('אין שגיאות בדף', errs.length === 0, errs);

  if (process.env.EB_VERBOSE) { r.reg.forEach(x => console.log(JSON.stringify(x))); r.diet.forEach(x => console.log(JSON.stringify(x))); console.log(JSON.stringify(r.regSwap), JSON.stringify(r.notes), JSON.stringify(r.replace)); }
  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
