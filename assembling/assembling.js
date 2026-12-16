/* Noticed - the Fresher chapter, assembling.
   Dots fly in from the edges of the screen and assemble the word the chapter
   is about to show. As they land, the real word fades up over them and the dots
   dissolve away, so the page ends exactly as it is today: the word, crisp, with
   nothing left behind. With reduced motion the script does nothing at all. */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var TARGET_WORD = 'FRESHER';
  var ASSEMBLE = 800;         /* ms, first dot leaving the edge to last dot landed */
  var HAND = 300;             /* ms, dots dissolving while the word fades up */
  var WORD_LEAD = 140;        /* ms before the end that the word starts fading up */
  var STEP = 6;               /* device px between sampled dots: fewer, bigger */
  var DOT = 2.6;              /* device px, dot size */
  var ALPHA = 0.66;
  var SKIP_WITHIN = 1400;     /* ms after a finish: coming straight back just shows the word */

  var canvas = null, ctx = null, W = 0, H = 0;
  var parts = [];
  var state = 'idle';         /* idle | assembling | handover */
  var raf = null, t0 = 0, tNow = 0;
  var band = null, cost = 0;
  var corr = { x: 0, y: 0 }, corrFrom = { x: 0, y: 0 }, corrT0 = -1;
  var settleTimer = null, safetyTimer = null, startTimer = null, baseCentre = null;
  var finishedAt = -1e9;
  var wordEl = null;

  function word() {
    var wm = document.getElementById('wordmark');
    return wm ? (wm.textContent || '').replace(/\s+/g, '').toUpperCase() : '';
  }

  /* The page's own word is hidden only while the dots are forming it, and is
     handed straight back: no class, no attribute, no inline style left over. */
  function hideWord() {
    wordEl = document.getElementById('wordmark');
    if (!wordEl) return;
    wordEl.style.transition = 'none';
    wordEl.style.opacity = '0';
  }

  function fadeWordUp() {
    if (!wordEl) return;
    wordEl.style.transition = 'opacity ' + HAND + 'ms linear';
    wordEl.style.opacity = '1';
  }

  function showWord() {
    if (!wordEl) wordEl = document.getElementById('wordmark');
    if (!wordEl) return;
    wordEl.style.transition = '';
    wordEl.style.opacity = '';
  }

  function makeCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.id = 'asm';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;z-index:2;pointer-events:none;';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    sizeCanvas();
  }

  function dropCanvas() {
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = null; ctx = null; parts = []; band = null;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
  }

  function sizeCanvas() {
    if (!canvas) return;
    W = Math.round(window.innerWidth * DPR);
    H = Math.round(window.innerHeight * DPR);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
  }

  /* The glyph image is built once, off the chapter's critical path, and reused:
     drawing and reading it back is the slow part, mapping it is cheap. */
  var glyphCache = null;

  function glyphs(txtOverride) {
    var wm = document.getElementById('wordmark');
    if (!wm) return null;
    var cs = window.getComputedStyle(wm);
    var txt = txtOverride || word();
    if (!txt) return null;
    var fs = parseFloat(cs.fontSize);
    if (glyphCache && glyphCache.txt === txt && glyphCache.fs === fs) return glyphCache;
    var fam = cs.fontFamily.split(',')[0].replace(/['"]/g, '').trim();
    var scratch = document.createElement('canvas');
    var sc = scratch.getContext('2d');
    var fpx = Math.round(fs * DPR * 1.6);
    sc.font = cs.fontWeight + ' ' + fpx + 'px ' + fam;
    if ('fontStretch' in sc) { try { sc.fontStretch = '75%'; } catch (e) {} }
    var m = sc.measureText(txt);
    var pad = 12;
    scratch.width = Math.ceil(m.width) + pad * 2;
    scratch.height = Math.ceil(fpx * 1.6);
    sc = scratch.getContext('2d');
    sc.font = cs.fontWeight + ' ' + fpx + 'px ' + fam;
    if ('fontStretch' in sc) { try { sc.fontStretch = '75%'; } catch (e) {} }
    sc.fillStyle = '#fff';
    sc.textBaseline = 'alphabetic';
    sc.fillText(txt, pad, Math.round(fpx));

    var img = sc.getImageData(0, 0, scratch.width, scratch.height).data;
    var minX = 1e9, minY = 1e9, maxX = -1, maxY = -1, x, y;
    for (y = 0; y < scratch.height; y++) {
      for (x = 0; x < scratch.width; x++) {
        if (img[(y * scratch.width + x) * 4 + 3] > 40) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;
    var inkW = maxX - minX + 1, inkH = maxY - minY + 1;
    glyphCache = { txt: txt, fs: fs, img: img, sw: scratch.width, sh: scratch.height,
      minX: minX, minY: minY, maxX: maxX, maxY: maxY, inkW: inkW, inkH: inkH, fpx: fpx };
    return glyphCache;
  }

  /* Sample the word's own glyphs into target points, at the exact place and
     size the page draws it. */
  function sample() {
    var wm = document.getElementById('wordmark');
    if (!wm) return null;
    var b = wm.getBoundingClientRect();
    var g = glyphs();
    if (!b.width || !g) return null;
    var fs = g.fs, img = g.img, scratch = { width: g.sw, height: g.sh };
    var minX = g.minX, minY = g.minY, inkW = g.inkW, inkH = g.inkH, x, y;

    /* where the page draws the word, in device px, at its own size */
    var cx0 = (b.left + b.width / 2) * DPR, cy0 = (b.top + b.height / 2) * DPR;
    var dstW = b.width * DPR;
    var capH = 0.72 * fs * DPR;
    var dstX = cx0 - dstW / 2;
    var dstY = cy0 - capH / 2;

    var pts = [];
    for (y = 0; y < capH; y += STEP) {
      for (x = 0; x < dstW; x += STEP) {
        var sx = minX + (x / dstW) * inkW;
        var sy = minY + (y / capH) * inkH;
        var px = Math.round(sx), py = Math.round(sy);
        if (px < 0 || py < 0 || px >= scratch.width || py >= scratch.height) continue;
        if (img[(py * scratch.width + px) * 4 + 3] > 96) {
          pts.push([dstX + x + (Math.random() - 0.5) * 1.6, dstY + y + (Math.random() - 0.5) * 1.6]);
        }
      }
    }
    band = { x: dstX - 30, y: dstY - 30, w: dstW + 60, h: capH + 60 };
    baseCentre = { x: cx0, y: cy0 };
    return pts;
  }

  function edgeStart(tx, ty) {
    var side = (Math.random() * 4) | 0;
    var off = (60 + Math.random() * 260) * DPR;
    if (side === 0) return [tx + (Math.random() - 0.5) * 240 * DPR, -off];
    if (side === 1) return [W + off, ty + (Math.random() - 0.5) * 240 * DPR];
    if (side === 2) return [tx + (Math.random() - 0.5) * 240 * DPR, H + off];
    return [-off, ty + (Math.random() - 0.5) * 240 * DPR];
  }

  function build(pts) {
    parts = [];
    for (var i = 0; i < pts.length; i++) {
      var tx = pts[i][0], ty = pts[i][1];
      var s = edgeStart(tx, ty);
      parts.push({
        tx: tx, ty: ty, sx: s[0], sy: s[1],
        x: s[0], y: s[1],
        d: Math.random() * 260,
        k: 380 + Math.random() * 240,
        ph: Math.random() * Math.PI * 2
      });
    }
    t0 = performance.now();
    state = 'assembling';
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }

  function draw(t) {
    var d0 = performance.now();
    ctx.clearRect(0, 0, W, H);
    var out = 0;
    if (state === 'handover') out = Math.min(1, (t - (ASSEMBLE)) / HAND);
    var ck = corrT0 < 0 ? 1 : Math.min(1, (performance.now() - corrT0) / 200);
    var ox = corrFrom.x + (corr.x - corrFrom.x) * ck;
    var oy = corrFrom.y + (corr.y - corrFrom.y) * ck;

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var e = p.d >= t ? 0 : Math.min(1, (t - p.d) / p.k);
      e = easeOut(e);
      var x = p.sx + (p.tx - p.sx) * e;
      var y = p.sy + (p.ty - p.sy) * e;
      var a = ALPHA * (1 - out);
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillRect(x + ox - DOT / 2, y + oy - DOT / 2, DOT, DOT);
    }
    ctx.globalAlpha = 1;
    cost = cost * 0.9 + (performance.now() - d0) * 0.1;
  }

  function finish() {
    state = 'idle';
    dropCanvas();
    showWord();
    finishedAt = performance.now();
    clearTimeout(safetyTimer); safetyTimer = null;
  }

  function frame(ts) {
    tNow = ts;
    var t = ts - t0;
    if (state === 'assembling' && t > ASSEMBLE - WORD_LEAD) {
      fadeWordUp();
      state = 'handover';
    }
    if (state === 'handover' && t > ASSEMBLE + HAND) { finish(); return; }
    draw(t);
    raf = requestAnimationFrame(frame);
  }

  function enter() {
    if (!wordEl) hideWord();
    makeCanvas();
    var pts = sample();
    if (!pts || !pts.length) { finish(); return; }
    corr.x = 0; corr.y = 0; corrFrom.x = 0; corrFrom.y = 0; corrT0 = -1;
    build(pts);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      if (state !== 'assembling' && state !== 'handover') return;
      var wm = document.getElementById('wordmark');
      if (!wm || !baseCentre) return;
      var b2 = wm.getBoundingClientRect();
      corrFrom.x = corr.x; corrFrom.y = corr.y;
      corr.x = (b2.left + b2.width / 2) * DPR - baseCentre.x;
      corr.y = (b2.top + b2.height / 2) * DPR - baseCentre.y;
      corrT0 = performance.now();
    }, 500);
    clearTimeout(safetyTimer);
    safetyTimer = setTimeout(finish, ASSEMBLE + HAND + 700);
  }

  function leave() {
    clearTimeout(startTimer); clearTimeout(settleTimer);
    if (state === 'assembling' || state === 'handover' || canvas) finish();
    else showWord();
  }

  function onWordChange() {
    clearTimeout(startTimer);
    var w = word();
    if (w === TARGET_WORD) {
      if (performance.now() - finishedAt < SKIP_WITHIN) { showWord(); return; }
      hideWord();
      startTimer = setTimeout(enter, 120);
    } else {
      leave();
    }
  }

  window.addEventListener('resize', function () {
    if (!canvas) return;
    sizeCanvas();
    if (state === 'assembling') { var pts = sample(); if (pts) build(pts); }
  }, { passive: true });

  function precompute() {
    if (word() === TARGET_WORD) { glyphs(); return; }
    glyphs(TARGET_WORD);
  }

  function start() {
    var wm = document.getElementById('wordmark');
    if (!wm) return;
    new MutationObserver(onWordChange).observe(wm, { childList: true, characterData: true, subtree: true });
    onWordChange();
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 900); };
    idle(function () { if (document.fonts && document.fonts.ready) document.fonts.ready.then(precompute); else precompute(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
