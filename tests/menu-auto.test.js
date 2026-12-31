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
    const RARE = /ארוחה חופשית|(פעם|פעמיים) בשבוע|לא כל יום|מדי פעם|ארוחת שבת|סוף שבוע/;
    const rare = m => RARE.test(m.name + ' ' + (m.note || ''));
    /* אילו ארוחות מתאימות למשבצת: כשרות, לכל יום, מהחלק של הדיאטה ומהסוג של המשבצת */
    const poolOf = (plan, sl) => { let all = []; plan.pools.forEach(pl => { all = all.concat(EBLib.MEALS.filter(m => EBLib.kosherOf(m) === 'ok' && !rare(m) && (pl ? m.section === pl : !m.section))); });
      const o = []; sl[1].forEach(ty => all.forEach(m => { if (m.type === ty && o.indexOf(m) < 0 && (!sl[2] || sl[2].test(m.name))) o.push(m); })); return (o.length ? o : all).map(m => m.name); };
    /* מה שהמאמן רואה בחלון */
    const isOpen = () => document.getElementById('mask').classList.contains('on');
    const win = () => { const mb = document.querySelector('#modal .mb'), txt = mb.innerText;
      const rows = [...mb.querySelectorAll('.line-item')].map(li => ({ slot: li.querySelector('.muted').innerText, name: li.querySelector('div[style*="font-weight:700"]').innerText, swap: !!li.querySelector('button') }));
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
      const t = set(id, ''), goal = EBMetrics.compute(t).kcal;
      const row = { who: id, goal, open: 0, swap1: 0, swapAll: 0, count: {}, types: {}, dup: 0, rare: [], scale: [], gapNotes: 0, moreWrong: 0, used: {}, days: {}, shownVsSaved: 0 };
      for (let i = 0; i < REPS; i++) {
        t.meals = []; EBMenu.open(id); const w = win(); row.scale.push(w.scale); if (w.gap) row.gapNotes++;
        if (!!w.more !== (w.rows.length > 4) || (w.more && w.more.indexOf(w.rows.length + ' ארוחות') < 0)) row.moreWrong++;
        EBMenu.apply();
        row.count[t.meals.length] = 1; row.types[t.meals.map(m => m.type).join(',')] = 1;
        row.open = Math.max(row.open, off(t, goal)); row.shownVsSaved = Math.max(row.shownVsSaved, Math.abs(kcalOf(t) - w.kcal));
        if (new Set(t.meals.map(m => m.libId)).size !== t.meals.length) row.dup++;
        t.meals.forEach(m => { row.used[m.name] = (row.used[m.name] || 0) + 1; if (rare(byId[m.libId])) row.rare.push(m.name); });
        row.days[w.day] = 1;
        t.meals = []; EBMenu.open(id); EBMenu.swap(0); EBMenu.apply(); row.swap1 = Math.max(row.swap1, off(t, goal));
        t.meals = []; EBMenu.open(id); const n = win().rows.length; for (let j = 0; j < n; j++) EBMenu.swap(j); EBMenu.apply(); row.swapAll = Math.max(row.swapAll, off(t, goal));
      }
      /* "הצעה אחרת": עשר לחיצות, כמה ימים שונים */
      t.meals = []; EBMenu.open(id); const seen = {}; seen[win().day] = 1; for (let i = 0; i < 10; i++) { EBMenu.again(); seen[win().day] = 1; } row.again = Object.keys(seen).length; closeModal();
      row.distinct = Object.keys(row.used).length; row.top = Object.entries(row.used).sort((a, b) => b[1] - a[1])[0]; row.dayCount = Object.keys(row.days).length;
      delete row.used; delete row.days; out.reg.push(row);
    }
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
          if (!/זה (המקסימום|המינימום)/.test(w.scaleLine) || /כדי להגיע ליעד/.test(w.scaleLine)) row.lineWrong++; }
        if (new Set(t.meals.map(m => m.libId)).size !== t.meals.length) row.dup++;
        if (t.meals.some(m => rare(byId[m.libId]))) row.rare++;
        if (refeed !== t.meals.every(m => /\(יום טעינה\)$/.test(m.name)) || refeed !== /יום טעינה/.test(w.title)) row.tagWrong++;
      }
      /* "החלפה": כל משבצת עוברת על כל הארוחות האחרות שלה */
      for (let j = 0; j < plan.slots.length; j++) { t.meals = []; EBMenu.open(id, refeed); row.swap.push(swapRound(j, poolOf(plan, plan.slots[j]))); }
      /* "הצעה אחרת": לא אותו יום פעמיים ברצף, אלא אם זה היום היחיד — ואז יש הודעה */
      EBMenu.open(id, refeed); const days = {}; let prev = win().day; days[prev] = 1;
      for (let i = 0; i < 10; i++) { const tn = toasts.length; EBMenu.again(); const now = win().day; days[now] = 1;
        if (now === prev) { if (toasts.length > tn && /היום היחיד/.test(toasts[toasts.length - 1])) row.lone++; else row.repeat++; } prev = now; }
      row.again = Object.keys(days).length; closeModal();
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
      return { err, opened, goal: w && w.goal, kcal: w && w.kcal, rows: w && w.rows.length, cells, saved, toast: toasts.slice(tn2).join(' | '),
        calc: m && m.kcal ? Math.round(m.kcal) : null, refeedCarbs: m && m.refeed ? Math.round(m.refeed.carbs) : null }; };
    S.trainees.push({ id: 'x1', name: 'בלי חישוב', status: 'active', program: { days: [] }, meals: [] });
    out.typed = {
      kcal: typedOf('s4', { kcal: 2200 }), up: typedOf('s2', { kcal: 2800 }), range: typedOf('s4', { kcal: '2100-2300' }),
      protein: typedOf('s4', { protein: 200 }), junk: typedOf('s4', { kcal: 'abc', protein: 0, carbs: '', fat: null }),
      noCalc: typedOf('x1', { kcal: 1800 }), noKcal: typedOf('x1', { protein: 150 }),
      refeed: typedOf('s1', { kcal: 1500, carbs: 20 }, 'keto_cyc', true)
    };
    return out;
  }, { SEED, REPS });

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
    t('מה שנכנס לתפריט הוא מה שהוצג בחלון: ' + w, x.shownVsSaved <= 4, x.shownVsSaved);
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
    t('אף ארוחה לא חוזרת ביותר מ-40% מהימים: ' + w, x.top[1] <= REPS * 0.4, x.top);
    t('"הצעה אחרת" נותנת בכל לחיצה יום חדש: ' + w, x.again >= 10, x.again + ' ימים שונים ב-10 לחיצות');
  }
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
  }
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
  t('יעד גבוה מדי: "להוסיף עוד ארוחה". יעד נמוך מדי: "למחוק ארוחה"', /להוסיף עוד ארוחה בכפתור ״\+ ארוחה״/.test(N.wayUnder.note) && /למחוק ארוחה אחת/.test(N.wayOver.note), [N.wayUnder.note, N.wayOver.note]);
  /* וכשיש יום כזה — ההערה שולחת אליו, והוא באמת שם */
  t('המאמן החליף ארוחות והתרחק מהיעד: ההערה שולחת ל"הצעה אחרת"', N.back.off > 0.05 && /או ״הצעה אחרת״, יביאו יום שמגיע ליעד/.test(N.back.note), N.back);
  t('ו"הצעה אחרת" באמת מחזירה יום שמגיע ליעד, בלי הערה', !!N.back.after && N.back.after.note === '' && N.back.after.off <= 0.05, N.back);
  t('תפריט רגיל ליעד עצום: שש ארוחות, והערה שעדיין חסר', N.regUnder.slots === 6 && /חסרות כ-\d+ קק״ל/.test(N.regUnder.note), N.regUnder);
  t('יעד רגיל: בלי הערה', N.none === '', N.none);

  t('תפריט ראשון: בלי תיבת "להחליף"; כשכבר יש ארוחות — יש', r.replace.first === false && r.replace.second === true, r.replace);
  t('בלי סימון הארוחות נוספות, עם סימון הן מחליפות, והחלון נסגר', r.replace.n1 === 4 && r.replace.n2 === 8 && r.replace.n3 === 4 && r.replace.ids === 4 && r.replace.closed, r.replace);
  t('הגרמים בתפריט מעוגלים ל-5, ולכל ארוחה כתוב לאיזו שעה ביום', r.replace.by5 === true && r.replace.desc.join(',') === 'בוקר,צהריים,ערב,ביניים', r.replace);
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
