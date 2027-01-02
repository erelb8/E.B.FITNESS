/* =====================================================================
   E.B FIT — הכנת סרטון לפני ההעלאה
   ---------------------------------------------------------------------
   סרטון מהטלפון שוקל 20–500MB. בלי הקטנה 40 סרטונים ממלאים את האחסון
   החינמי (1GB), והמתאמן מוריד 25MB כדי לראות תרגיל אחד. כאן חותכים
   התחלה וסוף, מקטינים ל-720p ומורידים את הקול — הכול בדפדפן של המאמן,
   שום קובץ לא נשלח לשירות חיצוני.

   איך: מנגנים את הסרטון מושתק, כל פריים מצויר על קנבס ונשלח למקודד
   של הדפדפן (WebCodecs, H.264), והפריימים נארזים כאן לקובץ MP4 רגיל.
   לא MediaRecorder: הוא מוציא בכרום קובץ מקוטע או WebM, שלא מתנגן
   בכל אייפון.

   הלשונית צריכה להישאר פתוחה מלפנים: דפדפן עוצר ניגון בלשונית מוסתרת.
   כשזה קורה ההכנה ממתינה וממשיכה כשחוזרים.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['videoPrep'] = 'v323';

  var LONG = 1280, SHORT = 720, FPS = 30;
  var TARGET = 3.5 * 1024 * 1024;          // לכאן מכוונים את גודל הקובץ
  var RATE_MIN = 700000, RATE_MAX = 1600000;
  var CODECS = ['avc1.4d001f', 'avc1.42001f', 'avc1.640028', 'avc1.4d0028'];

  /* ---------- אריזה ל-MP4 ----------
     רצועת וידאו אחת, moov לפני mdat — הסרטון מתחיל להתנגן לפני שירד כולו. */
  function u32(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; }
  function u16(n) { return [(n >>> 8) & 255, n & 255]; }
  function str(s) { return s.split('').map(function (c) { return c.charCodeAt(0); }); }
  function flat(a, out) {
    for (var i = 0; i < a.length; i++) {
      if (typeof a[i] === 'number') out.push(a[i]); else flat(a[i], out);
    }
    return out;
  }
  function box(type) {
    var body = flat(Array.prototype.slice.call(arguments, 1), []);
    return u32(body.length + 8).concat(str(type), body);
  }
  function full(type, ver, flags) {
    return box.apply(null, [type, [ver, 0, 0, flags]].concat(Array.prototype.slice.call(arguments, 3)));
  }
  var MATRIX = [u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000)];
  var SCALE = 90000;

  /* o = { w, h, avcC:Uint8Array, samples:[{data:Uint8Array, t:מיקרו-שניות, key:bool}], end:מיקרו-שניות } */
  function mux(o) {
    var S = o.samples, n = S.length, i;
    if (!n) throw new Error('no frames');
    var t0 = S[0].t, dts = S.map(function (s) { return Math.round((s.t - t0) * SCALE / 1e6); });
    for (i = 1; i < n; i++) if (dts[i] <= dts[i - 1]) throw new Error('reordered frames');
    var last = n > 1 ? dts[n - 1] - dts[n - 2] : SCALE / FPS;
    if (o.end) last = Math.max(1, Math.min(Math.round((o.end - t0) * SCALE / 1e6) - dts[n - 1], last * 2)) || last;
    var total = dts[n - 1] + last, ms = Math.round(total * 1000 / SCALE);

    var stts = [], keys = [], sizes = [], bytes = 0;
    for (i = 0; i < n; i++) {
      var d = i < n - 1 ? dts[i + 1] - dts[i] : last, top = stts[stts.length - 1];
      if (top && top[1] === d) top[0]++; else stts.push([1, d]);
      if (S[i].key) keys.push(u32(i + 1));
      sizes.push(u32(S[i].data.byteLength)); bytes += S[i].data.byteLength;
    }
    var avc1 = box('avc1', [0, 0, 0, 0, 0, 0], u16(1), u16(0), u16(0), u32(0), u32(0), u32(0), u16(o.w), u16(o.h),
      u32(0x480000), u32(0x480000), u32(0), u16(1), new Array(32).fill(0), u16(24), [255, 255],
      box('avcC', Array.prototype.slice.call(o.avcC)));
    var moov = function (offset) {
      return box('moov',
        full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(ms), u32(0x10000), u16(0x100), u16(0), u32(0), u32(0), MATRIX,
          u32(0), u32(0), u32(0), u32(0), u32(0), u32(0), u32(2)),
        box('trak',
          full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(ms), u32(0), u32(0), u16(0), u16(0), u16(0), u16(0), MATRIX,
            u32(o.w * 65536), u32(o.h * 65536)),
          box('mdia',
            full('mdhd', 0, 0, u32(0), u32(0), u32(SCALE), u32(total), u16(0x55c4), u16(0)),
            full('hdlr', 0, 0, u32(0), str('vide'), u32(0), u32(0), u32(0), str('video'), [0]),
            box('minf',
              full('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)),
              box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
              box('stbl',
                full('stsd', 0, 0, u32(1), avc1),
                full('stts', 0, 0, u32(stts.length), stts.map(function (x) { return [u32(x[0]), u32(x[1])]; })),
                full('stss', 0, 0, u32(keys.length), keys),
                full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)),
                full('stsz', 0, 0, u32(0), u32(n), sizes),
                full('stco', 0, 0, u32(1), u32(offset)))))));
    };
    var ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
    var head = ftyp.length + moov(0).length;
    return new Blob([new Uint8Array(ftyp), new Uint8Array(moov(head + 8)), new Uint8Array(u32(bytes + 8).concat(str('mdat')))]
      .concat(S.map(function (s) { return s.data; })), { type: 'video/mp4' });
  }

  /* ---------- מידות וקצב ---------- */
  function fit(w, h) {
    var k = Math.min(1, LONG / Math.max(w, h), SHORT / Math.min(w, h));
    var even = function (x) { return Math.max(2, Math.round(x * k / 2) * 2); };
    return { w: even(w), h: even(h) };
  }
  function rateFor(sec) { return Math.round(Math.max(RATE_MIN, Math.min(RATE_MAX, TARGET * 8 / Math.max(1, sec)))); }

  async function pickConfig(size, rate) {
    for (var i = 0; i < CODECS.length; i++) {
      var c = { codec: CODECS[i], width: size.w, height: size.h, bitrate: rate, framerate: FPS,
                latencyMode: 'quality', avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (e) {}
    }
    return null;
  }
  var CAN = null;
  /* האם הדפדפן הזה יודע לעשות את זה. בלי — מעלים את הקובץ המקורי, כמו קודם */
  function supported() {
    if (CAN) return CAN;
    CAN = (async function () {
      if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return false;
      if (!('requestVideoFrameCallback' in HTMLVideoElement.prototype)) return false;
      return !!(await pickConfig({ w: 720, h: 1280 }, RATE_MAX));
    })().catch(function () { return false; });
    return CAN;
  }

  function wait(el, ev, ms) {
    return new Promise(function (ok, no) {
      var tm = setTimeout(function () { off(); no(new Error('timeout ' + ev)); }, ms || 20000);
      var good = function () { off(); ok(); }, bad = function () { off(); no(new Error('cannot read video')); };
      function off() { clearTimeout(tm); el.removeEventListener(ev, good); el.removeEventListener('error', bad); }
      el.addEventListener(ev, good); el.addEventListener('error', bad);
    });
  }
  function hiddenVideo(url) {
    var v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
    v.src = url;
    document.body.appendChild(v);
    return v;
  }

  /* מחזיר File מוכן להעלאה. opt = { start, end (שניות), onProgress(0..1) } */
  async function prepare(file, opt) {
    opt = opt || {};
    if (!(await supported())) throw new Error('unsupported');
    var url = URL.createObjectURL(file), v = hiddenVideo(url), enc = null, stop = null;
    try {
      if (v.readyState < 1) await wait(v, 'loadedmetadata');
      var dur = isFinite(v.duration) ? v.duration : 0;
      var a = Math.max(0, +opt.start || 0), b = Math.min(dur || 1e9, +opt.end > 0 ? +opt.end : (dur || 1e9));
      if (!(b - a > 0.3)) throw new Error('too short');
      var size = fit(v.videoWidth, v.videoHeight);
      var cfg = await pickConfig(size, rateFor(b - a));
      if (!cfg) throw new Error('unsupported');

      var samples = [], avcC = null, failed = null;
      enc = new VideoEncoder({
        output: function (chunk, meta) {
          var dc = meta && meta.decoderConfig;
          if (dc && dc.description) {
            var ds = dc.description;
            avcC = new Uint8Array(ds.buffer ? ds.buffer.slice(ds.byteOffset, ds.byteOffset + ds.byteLength) : ds.slice(0));
          }
          var data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
          samples.push({ data: data, t: chunk.timestamp, key: chunk.type === 'key' });
        },
        error: function (e) { failed = e; }
      });
      enc.configure(cfg);

      var cv = document.createElement('canvas'); cv.width = size.w; cv.height = size.h;
      var cx = cv.getContext('2d', { alpha: false });
      cx.imageSmoothingQuality = 'high';

      /* באייפון לא מחכים ל-loadeddata: ספארי לא טוען תמונה לפני ניגון או
         קפיצה, והאירוע לא היה מגיע. הפריים הראשון מגיע אחרי play */
      if (a > 0.01) { v.currentTime = a; await wait(v, 'seeked'); }

      var lastT = -1, lastKey = -1e9, gap = 1 / FPS * 0.8;
      await new Promise(function (ok, no) {
        var done = false, idle = null;
        function finish(e) {
          if (done) return; done = true;
          clearTimeout(idle); document.removeEventListener('visibilitychange', vis);
          v.pause(); if (e) no(e); else ok();
        }
        /* אם שום פריים לא הגיע זמן רב והלשונית גלויה — לא נתקעים לנצח. זו
           תקלה ולא סוף: סרטון שנקטע באמצע לא עולה */
        function arm() { clearTimeout(idle); idle = setTimeout(function () { if (document.hidden) arm(); else finish(new Error('stalled')); }, 15000); }
        /* לשונית מוסתרת: כרום ממשיך לנגן סרטון שיש בו קול, אבל לא מוסר
           פריימים — והתוצאה הייתה סרטון עם קטע קפוא. עוצרים בעצמנו, וכשחוזרים
           ממשיכים מהפריים האחרון שנקלט */
        function vis() {
          if (done) return;
          if (document.hidden) { clearTimeout(idle); v.pause(); return; }
          arm();
          if (lastT >= 0 && v.currentTime > lastT + 0.1) {
            v.addEventListener('seeked', play, { once: true }); v.currentTime = lastT;
          } else play();
        }
        function play() { if (done || document.hidden) return; var p = v.play(); if (p && p.catch) p.catch(function (e) { if (!document.hidden && e && e.name !== 'AbortError') finish(e); }); }
        function frame(now, m) {
          if (done) return;
          if (failed) return finish(failed);
          if (document.hidden) { v.requestVideoFrameCallback(frame); return; }
          arm();
          var t = m.mediaTime;
          if (t >= b - 0.001) return finish();
          if (t >= a - 0.02 && t - lastT >= gap) {
            cx.drawImage(v, 0, 0, size.w, size.h);
            var f = new VideoFrame(cv, { timestamp: Math.max(0, Math.round((t - a) * 1e6)) });
            var key = t - lastKey >= 2;
            try { enc.encode(f, { keyFrame: key }); } catch (e) { f.close(); return finish(e); }
            f.close();
            lastT = t; if (key) lastKey = t;
            if (opt.onProgress) opt.onProgress(Math.min(1, (t - a) / (b - a)));
          }
          v.requestVideoFrameCallback(frame);
          /* המקודד מפגר — עוצרים רגע את הניגון ולא מאבדים פריימים */
          if (enc.encodeQueueSize > 12 && !v.paused) {
            v.pause();
            (function again() { if (done) return; if (enc.encodeQueueSize > 3) setTimeout(again, 30); else play(); })();
          }
        }
        stop = finish;
        document.addEventListener('visibilitychange', vis);
        v.addEventListener('ended', function () { finish(); });
        v.requestVideoFrameCallback(frame);
        arm(); play();
      });
      await enc.flush();
      if (failed) throw failed;
      if (!samples.length || !avcC) throw new Error('no frames');
      for (var i = 1; i < samples.length; i++) if (samples[i].t - samples[i - 1].t > 1e6) throw new Error('frames missing');
      /* אורך שהדפדפן לא יודע מראש (סרטון שצולם בדפדפן) — לפי הפריים האחרון */
      var sec = b < 1e6 ? b - a : lastT - a + 1 / FPS;
      var blob = mux({ w: size.w, h: size.h, avcC: avcC, samples: samples, end: Math.round(sec * 1e6) });
      await check(blob, sec, size);
      if (opt.onProgress) opt.onProgress(1);
      return new File([blob], String(file.name || 'video').replace(/\.[^.]+$/, '') + '.mp4', { type: 'video/mp4' });
    } finally {
      if (stop) stop();
      try { if (enc && enc.state !== 'closed') enc.close(); } catch (e) {}
      v.removeAttribute('src'); v.load(); v.remove();
      URL.revokeObjectURL(url);
    }
  }

  /* הקובץ המוכן נפתח בדפדפן לפני שהוא עולה. קובץ שלא נפתח או שאורכו לא
     נכון לא מחליף את המקור */
  async function check(blob, sec, size) {
    var url = URL.createObjectURL(blob), v = hiddenVideo(url);
    try {
      if (v.readyState < 1) await wait(v, 'loadedmetadata', 10000);
      if (Math.abs(v.duration - sec) > Math.max(0.5, sec * 0.1)) throw new Error('bad length ' + v.duration);
      if (v.videoWidth !== size.w || v.videoHeight !== size.h) throw new Error('bad size');
      /* קפיצה לאמצע מוכיחה שהפריימים נפתחים, גם באייפון */
      v.currentTime = sec / 2; await wait(v, 'seeked', 10000);
    } finally { v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url); }
  }

  window.EBVideoPrep = { supported: supported, prepare: prepare, _mux: mux, _fit: fit, _rate: rateFor };
})();
