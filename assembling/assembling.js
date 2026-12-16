/* Noticed - the Fresher chapter, assembling.
   Dots fly in from the edges of the screen and lock into the word the chapter
   already shows, then hold with a slow drift and let go when the chapter leaves.
   The word itself stays real text on the page: this only draws decoration
   underneath it. Nothing else about the chapter is touched, and with reduced
   motion the script does nothing at all. */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var TARGET_WORD = 'FRESHER';
  var TOTAL = 900;            /* ms, first dot leaving the edge to last dot locked */
  var DRIFT = 0.9;            /* css px of held drift */
  var STEP = 5;               /* device px between sampled dots */
  var HALO = 1.4;            /* the dot word is drawn a little larger than the
                                 real word so it shows around it: dots the exact
                                 size of the glyphs sit behind opaque text and vanish */
  var REASSEMBLE_AFTER = 8000;/* ms: coming back sooner just fades the settled word in */

  var canvas = null, ctx = null, W = 0, H = 0;
  var parts = [];
  var state = 'idle';         /* idle | assembling | holding | releasing */
  var raf = null, t0 = 0, tNow = 0, fadeAt = -1;
  var lastExit = -1e9, assembledOnce = false;
  var band = null;
  var cost = 0;
  /* The chapter animates its letters in, so the word's box is not where the
     word settles when the dots are first measured. Re-measure once the letters
     have landed and slide the whole dot word by that difference. */
  var corr = { x: 0, y: 0 }, corrFrom = { x: 0, y: 0 }, corrT0 = -1;
  var settleTimer = null, baseCentre = null;

  function word() {
    var wm = document.getElementById('wordmark');
    return wm ? (wm.textContent || '').replace(/\s+/g, '').toUpperCase() : '';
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

  function sizeCanvas() {
    if (!canvas) return;
    W = Math.round(window.innerWidth * DPR);
    H = Math.round(window.innerHeight * DPR);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
  }

  /* Sample the word's own glyphs into target points, at the exact place and
     size the page draws it. */
  function sample() {
    var wm = document.getElementById('wordmark');
    if (!wm) return null;
    var cs = window.getComputedStyle(wm);
    var b = wm.getBoundingClientRect();
    var txt = word();
    if (!b.width || !txt) return null;

    var fs = parseFloat(cs.fontSize);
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

    /* ink box of what we drew */
    var img = sc.getImageData(0, 0, scratch.width, scratch.height).data;
    var minX = 1e9, minY = 1e9, maxX = -1, maxY = -1, x, y, i;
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

    /* where the page actually shows the word, in device px */
    var cx0 = (b.left + b.width / 2) * DPR, cy0 = (b.top + b.height / 2) * DPR;
    var dstW = b.width * DPR * HALO;
    var capH = 0.72 * fs * DPR * HALO;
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
          pts.push([dstX + x + (Math.random() - 0.5) * 1.4, dstY + y + (Math.random() - 0.5) * 1.4]);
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

  function build(pts, quick) {
    parts = [];
    var now = performance.now();
    for (var i = 0; i < pts.length; i++) {
      var tx = pts[i][0], ty = pts[i][1];
      var s = quick ? [tx, ty] : edgeStart(tx, ty);
      parts.push({
        tx: tx, ty: ty,
        sx: s[0], sy: s[1],
        x: tx, y: ty,
        d: quick ? 0 : Math.random() * 210,
        k: quick ? 1 : 380 + Math.random() * 240,
        ph: Math.random() * Math.PI * 2,
        a: quick ? 0 : 1
      });
    }
    t0 = now;
    fadeAt = quick ? now : -1;
    state = quick ? 'holding' : 'assembling';
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }

  function draw(t) {
    var d0 = performance.now();
    if (state === 'holding' && band) {
      ctx.clearRect(band.x - 6 * DPR, band.y - 6 * DPR, band.w + 12 * DPR, band.h + 12 * DPR);
    } else {
      ctx.clearRect(0, 0, W, H);
    }
    var release = state === 'releasing' ? Math.min(1, (t - t0) / 420) : 0;
    var cx = band ? band.x + band.w / 2 : W / 2;
    var cy = band ? band.y + band.h / 2 : H / 2;
    var fade = 1;
    if (fadeAt >= 0 && state === 'holding') fade = Math.min(1, (performance.now() - fadeAt) / 200);
    var ck = corrT0 < 0 ? 1 : Math.min(1, (performance.now() - corrT0) / 320);
    var ox = corrFrom.x + (corr.x - corrFrom.x) * ck;
    var oy = corrFrom.y + (corr.y - corrFrom.y) * ck;

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], x, y, a = fade;
      if (state === 'assembling' || state === 'holding') {
        var e = p.d >= t ? 0 : Math.min(1, (t - p.d) / p.k);
        e = easeOut(e);
        x = p.sx + (p.tx - p.sx) * e;
        y = p.sy + (p.ty - p.sy) * e;
        if (state === 'holding') {
          x = p.tx + Math.sin(tNow * 0.00042 + p.ph) * DRIFT * DPR;
          y = p.ty + Math.cos(tNow * 0.00035 + p.ph * 1.7) * DRIFT * DPR;
        }
        p.x = x; p.y = y;
      } else {
        var dx = p.tx - cx, dy = p.ty - cy;
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        x = p.tx + (dx / len) * release * 220 * DPR;
        y = p.ty + (dy / len) * release * 220 * DPR;
        a = fade * (1 - release);
      }
      if (a <= 0.01) continue;
      ctx.globalAlpha = a * 0.42;
      ctx.fillRect(x + ox - 1.1, y + oy - 1.1, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
    cost = cost * 0.9 + (performance.now() - d0) * 0.1;
  }

  function frame(ts) {
    tNow = ts;
    var t = ts - t0;
    if (state === 'assembling' && t > TOTAL + 260) state = 'holding';
    if (state === 'releasing' && t > 480) { state = 'idle'; parts = []; ctx.clearRect(0, 0, W, H); raf = null; return; }
    draw(t);
    raf = requestAnimationFrame(frame);
  }

  function enter() {
    makeCanvas();
    var pts = sample();
    if (!pts || !pts.length) return;
    var quick = assembledOnce && (performance.now() - lastExit) < REASSEMBLE_AFTER;
    if (!quick) assembledOnce = true;
    corr.x = 0; corr.y = 0; corrFrom.x = 0; corrFrom.y = 0; corrT0 = -1;
    build(pts, quick);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      if (state !== 'assembling' && state !== 'holding') return;
      var wm = document.getElementById('wordmark');
      if (!wm || !baseCentre) return;
      var b2 = wm.getBoundingClientRect();
      var cx2 = (b2.left + b2.width / 2) * DPR, cy2 = (b2.top + b2.height / 2) * DPR;
      corrFrom.x = corr.x; corrFrom.y = corr.y;
      corr.x = cx2 - baseCentre.x; corr.y = cy2 - baseCentre.y;
      corrT0 = performance.now();
    }, 620);
  }

  function leave() {
    if (state === 'assembling' || state === 'holding') {
      t0 = performance.now();
      state = 'releasing';
      lastExit = performance.now();
      if (!raf) raf = requestAnimationFrame(frame);
    }
  }

  var pending = null;
  function onWordChange() {
    clearTimeout(pending);
    var w = word();
    if (w === TARGET_WORD) {
      pending = setTimeout(enter, 190);
    } else if (state === 'assembling' || state === 'holding') {
      leave();
    }
  }

  window.addEventListener('resize', function () {
    sizeCanvas();
    if (state === 'assembling' || state === 'holding') { var pts = sample(); if (pts) build(pts, true); }
  }, { passive: true });

  function start() {
    var wm = document.getElementById('wordmark');
    if (!wm) return;
    new MutationObserver(onWordChange).observe(wm, { childList: true, characterData: true, subtree: true });
    onWordChange();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
