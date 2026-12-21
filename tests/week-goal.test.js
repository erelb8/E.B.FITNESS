/* אימונים בשבוע, המטרה הכתובה ותאריך לידה משוער (דצמבר 2026, "תשפר הכל").
   - מספר הימים בתוכנית אינו מספר האימונים בשבוע: היעד הקלורי והטבעת של המתאמן
     סופרים ימי כוח ואירובי, בלי מוביליטי, מתיחות ומבחן מקסימום.
   - המטרה מזוהה מהמטרה הכתובה בלבד (לא מההערות), וגם "העלאת משקל" ו"מסת השריר".
   - 1 בינואר הוא תאריך משוער: בלי ברכת יום הולדת עד שהמאמן מאשר.
   - הסינון הבריאותי קורא את הגיל גם מתאריך הלידה שבטופס. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const { chromium } = require(ROOT + '/node_modules/playwright');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

let pass = 0, fail = 0;
const t = (n, ok, i) => { ok ? pass++ : fail++; console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : '  → ' + i)); };

const win = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'workout-log.js'), 'utf8'))(win);
const W = win.EBWLog;
const ex = n => ({ name: n, sets: '3', reps: '10' });
const P = names => ({ days: names.map(n => ({ name: n, exercises: /^אירובי/.test(n) ? [{ name: 'אירובי · הליכה', sets: '1', reps: '30 דק׳' }] : [ex('סקוואט גבי במוט')] })) });
const EB5 = ['יום 1 · גב, כתפיים ויד קדמית', 'יום 2 · חזה ויד אחורית', 'יום 3 · רגליים', 'יום 4 · מוביליטי', 'יום 5 · מתיחות'];
const CYC = Array.from({ length: 13 }, (_, i) => 'מחזור ' + (1 + Math.floor(i / 4)) + ' · אימון ' + 'ABCDE'[i % 5]);
const CARDIO7 = ['דחיפה', 'משיכה', 'רגליים', 'דחיפה', 'אירובי · אירובי בסיס — Z2', 'אירובי · אינטרוולים — Z4', 'אירובי · הליכה ארוכה — Z1–Z2', 'אירובי · אירובי בסיס — Z2', 'אירובי · אינטרוולים — Z4', 'אירובי · הליכה ארוכה', 'אירובי · אירובי בסיס — Z2'];

console.log('=== אימונים בשבוע ===');
t('התוכנית של אראל (3 + מוביליטי + מתיחות) = 3', W.weekSessions(P(EB5)).n === 3, JSON.stringify(W.weekSessions(P(EB5))));
t('מבחן מקסימום והתאוששות לא נספרים', W.weekSessions(P(EB5.concat(['יום 6 · מבחן מקסימום · עם אראל', 'התאוששות פעילה']))).n === 3);
t('אירובי נספר, עד 2 ימים', W.weekSessions(P(CARDIO7)).n === 6 && W.weekSessions(P(CARDIO7)).cardio === 7, JSON.stringify(W.weekSessions(P(CARDIO7))));
t('יום שכל התרגילים בו אירובי הוא יום אירובי גם בלי השם', W.dayKind({ name: 'יום ה', exercises: [{ name: 'אירובי · ריצה', sets: '1', reps: '20 דק׳' }] }) === 'cardio');
t('לכל היותר 7 (13 ימים בשלושה מחזורים)', W.weekSessions(P(CYC)).n === 7);
t('יום ריק לא נספר', W.weekSessions({ days: [{ name: 'יום A', exercises: [] }, { name: 'יום B', exercises: [ex('סקוואט גבי במוט')] }] }).n === 1);
t('מה שנענה בשאלון קודם לתוכנית', W.weekSessions(P(CYC), '4').n === 4 && W.weekSessions(P(CYC), '4').src === 'intake');
t('תשובה ריקה או לא הגיונית — לפי התוכנית', W.weekSessions(P(EB5), '').n === 3 && W.weekSessions(P(EB5), '40').n === 3 && W.weekSessions(P(EB5), 'כמה שאפשר').n === 3);
t('בלי תוכנית — 0 (מי שקורא מחליט על ברירת מחדל)', W.weekSessions({ days: [] }).n === 0 && W.weekSessions(null).n === 0);

console.log('=== המטרה הכתובה ===');
[['חיטוב', 'cut'], ['חיטוב וירידה במשקל', 'cut'], ['לרדת במשקל', 'cut'], ['דיאטה', 'cut'], ['העלאת מסת שריר ומשקל', 'mass'], ['עליה במסת שריר', 'mass'],
 ['העלאת משקל וכושר', 'mass'], ['העלעת מסת שירי', 'mass'], ['בניית שריר', 'mass'], ['שיקום', 'keep'], ['מטרה עיקרית זה כוח מתפרץ', 'keep'],
 ['להיראות טוב ולראות שרירים, בלי להוסיף משקל', 'keep'], ['להעלות את הכושר', 'keep'], ['', 'keep']]
  .forEach(([g, e]) => t('"' + g + '" → ' + e, W.goalKind(g).kind === e && !W.goalKind(g).mixed, JSON.stringify(W.goalKind(g))));
t('שתי מטרות: לא מנחשים כיוון, מסומן mixed', W.goalKind('חיטוב והגדלת מסת שריר').kind === 'keep' && W.goalKind('חיטוב והגדלת מסת שריר').mixed === true);
t('"עלייה במסת השריר, ולאחריה מיני־קאט להפחתת אחוז שומן" → שתי מטרות', W.goalKind('עלייה איכותית במסת השריר, ולאחריה תקופת מיני־קאט להפחתת אחוז שומן').mixed === true);

(async () => {
  await new Promise(r => srv.listen(0, r));
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const base = 'http://localhost:' + srv.address().port;

  console.log('=== אצל המאמן: יעד קלורי, יום הולדת, גיל ===');
  { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase\.co/, rt => rt.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await p.goto(base + '/index.html'); await p.waitForTimeout(1500);
    const r = await p.evaluate(({ CARDIO7, EB5, CYC }) => {
      const ex = n => ({ name: n, sets: '3', reps: '10' });
      const P = names => ({ days: names.map(n => ({ name: n, exercises: /^אירובי/.test(n) ? [{ name: 'אירובי · הליכה', sets: '1', reps: '30 דק׳' }] : [ex('סקוואט גבי במוט')] })) });
      const mk = (o) => Object.assign({ id: 'x' + Math.random(), gender: 'זכר', height: 180, birth: '1996-05-05', weighins: [{ date: '2026-11-20', weight: 80 }] }, o);
      const C = o => EBMetrics.compute(mk(o));
      const a = C({ goal: 'חיטוב', program: P(CARDIO7) }), bq = C({ goal: 'חיטוב', program: P(EB5) }), cy = C({ goal: 'חיטוב', program: P(CYC), intake: { answers: { daysPerWeek: '4' } } });
      const notes = C({ goal: 'כוח', notes: 'ירידה בגב התחתון, שומן בכבד', program: P(EB5) });
      const mass = C({ goal: 'העלאת משקל וכושר', program: P(EB5) }), mixed = C({ goal: 'חיטוב והגדלת מסת שריר', program: P(EB5) }), picked = C({ goal: 'חיטוב והגדלת מסת שריר', macroGoal: 'cut', program: P(EB5) });
      const trT = mk({ id: 'trk1', goal: 'חיטוב', notes: 'לעלות במשקל זה לא המטרה', program: P(CARDIO7) });
      (window.S.measures = window.S.measures || []).push({ traineeId: 'trk1', date: '2026-11-20', weight: 80 });
      const tr = window.EBTrack && EBTrack.targets ? EBTrack.targets(trT) : null;
      /* לשונית המעקב מציגה את מה שנשלח למתאמן */
      const sh = mk({ id: 'trk2', goal: 'חיטוב', program: P(CARDIO7) });
      window.S.trainees.push(sh); window.S.measures.push({ traineeId: 'trk2', date: '2026-11-20', weight: 80 });
      refreshTargets();
      const shT = EBTrack.targets(sh), shPub = (sh.program.targets || {}).kcal;
      sh.program.targetsOverride = { kcal: 2222 }; refreshTargets();
      const shOv = EBTrack.targets(sh);
      sh.targets = { kcal: 1999 };
      const shLegacy = EBTrack.targets(sh);
      delete sh.targets; delete sh.program.targetsOverride; refreshTargets();
      const track = { same: shT.kcal === shPub && !!shPub, shared: shT.shared, manual0: !!shT.manual, ov: [shOv.kcal, !!shOv.manual, !!shOv.localOnly], legacy: [shLegacy.kcal, !!shLegacy.localOnly, shLegacy.pubKcal] };
      window.S.trainees = window.S.trainees.filter(x => x.id !== 'trk2');
      const today = todayISO(), jan = today.slice(0, 4) + '-01-01';
      const hasWlogTag = [...document.scripts].some(s => /workout-log\.js/.test(s.src));
      return { a: [a.days, a.act.f, a.daysSrc], b: [bq.days, bq.act.f], cy: [cy.days, cy.daysSrc], notes: notes.goal, mass: mass.goal, mixed: [mixed.goal, mixed.goalMixed, mixed.kcal, mixed.tdee], picked: [picked.goal, picked.goalMixed],
        tr: tr ? [tr.goal, tr.act && tr.act.f] : null, hasWlogTag, track,
        guess: [birthGuess({ birth: '1999-01-01' }), birthGuess({ birth: '1999-01-01', birthExact: true }), birthGuess({ birth: '1999-03-04', birthApprox: true }), birthGuess({ birth: '1999-03-04' }), birthGuess({})],
        isB: isBirthday(jan.replace(/^\d{4}/, '1999'), jan),
        age: [EBHealth.screen({ birth: '1960-02-02', gender: 'זכר' }, null), EBHealth.screen({ gender: 'זכר' }, null)].map(x => JSON.stringify(x).length) };
    }, { CARDIO7, EB5, CYC });
    t('index.html טוען את workout-log.js', r.hasWlogTag);
    t('11 ימים בתוכנית (4 כוח + שבוע אירובי): 6 אימונים, ולא "פעמיים ביום"', r.a[0] === 6 && r.a[1] === 1.725 && r.a[2] === 'מהתוכנית', JSON.stringify(r.a));
    t('3 ימי כוח + מוביליטי + מתיחות: 3 אימונים', r.b[0] === 3 && r.b[1] === 1.55, JSON.stringify(r.b));
    t('השאלון קודם: 13 ימים בתוכנית, 4 בשבוע', r.cy[0] === 4 && r.cy[1] === 'מהשאלון', JSON.stringify(r.cy));
    t('ההערות של המאמן לא קובעות מטרה ("ירידה בגב התחתון")', r.notes === 'keep', r.notes);
    t('"העלאת משקל" → מסה', r.mass === 'mass', r.mass);
    t('שתי מטרות בלי בחירה: באמצע (96% מהתחזוקה) + סימון למאמן; עם בחירה ידנית אין סימון', r.mixed[0] === 'keep' && r.mixed[1] === true && r.mixed[2] === Math.round(r.mixed[3] * 0.96) && r.picked[0] === 'cut' && r.picked[1] === false, JSON.stringify([r.mixed, r.picked]));
    t('גם המעקב (tracking.js) סופר אותו דבר ולא קורא הערות', !!r.tr && r.tr[0] === 'cut' && r.tr[1] === 1.725, JSON.stringify(r.tr));
    t('לשונית המעקב מציגה את היעד שנשלח למתאמן', r.track.same && r.track.shared && !r.track.manual0, JSON.stringify(r.track));
    t('דריסה של המאמן מופיעה במעקב כידנית, ולא כ"רק אצלך"', r.track.ov[0] === 2222 && r.track.ov[1] && !r.track.ov[2], JSON.stringify(r.track.ov));
    t('יעד ידני ישן (רק אצל המאמן) מסומן, עם מה שהמתאמן רואה', r.track.legacy[0] === 1999 && r.track.legacy[1] && r.track.legacy[2] === 2222, JSON.stringify(r.track.legacy));
    t('1 בינואר = משוער; מאושר = אמיתי; תאריך רגיל = אמיתי', JSON.stringify(r.guess) === '[true,false,true,false,false]', JSON.stringify(r.guess));
    t('isBirthday עצמו לא השתנה (1.1 הוא יום הולדת, רק לא מוצג כשמשוער)', r.isB === true);
    t('הסינון הבריאותי קורא גיל מתאריך הלידה שבטופס', r.age[0] !== r.age[1], JSON.stringify(r.age));
    const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    t('שורת יום ההולדת בלוח מדלגת על תאריך משוער', /isBirthday\(x\.birth,t\) && !birthGuess\(x\)/.test(src));
    t('בלי workout-log.js היעדים לא נכתבים', /if\(window\.EBMetrics && !\(window\.EBWLog && EBWLog\.weekSessions && EBWLog\.goalKind\)\) return;/.test(src));
    t('ערכים מחושבים נשלחים רק כש-wlog בגרסה הנכונה', /'analysis', 'wlog'\]\.every/.test(fs.readFileSync(path.join(ROOT, 'sync.js'), 'utf8')));
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close(); }

  console.log('=== אצל המתאמן: הטבעת של השבוע ===');
  for (const [names, want] of [[CYC, 7], [EB5, 3], [CARDIO7, 6]]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const D = { name: 'דני בדיקה', goal: 'כוח', health: { signedAt: '2026-08-01', answers: {} }, program: P(names), meals: [], meals_self: [], exercises_self: [], files: [] };
    await p.route(/supabase\.co/, rt => { const fn = (rt.request().url().split('/rpc/')[1] || '').split('?')[0]; let body = 'null';
      if (fn === 'trainee_program') body = JSON.stringify([D]);
      if (fn === 'trainee_extras') body = JSON.stringify([{ logs: [], weighins: [], session_state: { terms: { at: '2026-10-01T10:00:00.000Z', version: '3' } } }]);
      rt.fulfill({ status: 200, contentType: 'application/json', body }); });
    await p.goto(base + '/t.html?coach=1#tok-week' + want); await p.waitForSelector('.category-tile'); await p.waitForTimeout(1200);
    const ring = await p.evaluate(() => (document.querySelector('.th-ring b') || {}).textContent || '');
    t(names.length + ' ימים בתוכנית → הטבעת "0/' + want + '"', ring.replace(/\s/g, '') === '0/' + want, ring);
    t('אין שגיאות', !errs.length, errs.join(' | ')); await c.close();
  }

  await b.close(); srv.close();
  console.log('\n' + (fail ? '### נכשלו: ' + fail : 'הכל עבר') + '  |  עברו: ' + pass);
  process.exit(fail ? 1 : 0);
})();
