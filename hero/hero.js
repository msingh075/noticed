/* Noticed / hero preview.
 *
 * The word arrives out of the depth of the room: the dots come forward from
 * the back wall and lock into NOTICED, letters forming left to right, then it
 * holds. The first scroll breaks the word back into dots and the dots re-form
 * as chapter 1's sculpture, so the hero becomes the chapter instead of cutting
 * to it. From there the page is the page: decode, panel, nav, snap, rail.
 *
 * Same room, same ink, same particle grain as the live page: the type is the
 * page's own wordmark type, sampled on the same 4.2 device px grid, drawn at
 * the same 3 device px dot. No fonts, no library, no build step.
 */
(function () {
  'use strict';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var STEP = 4.2;          /* device px between particles, the page's grain */
  var DOTFIX = 3.2;        /* device px dot */
  var DRIFT = 0.5, PUSH_R = 78, PUSH_F = 26, DOT = 3.0;

  /* the move. Arrival: last letter lands about 1.25s after the first dot
     leaves the wall. Re-form: a shade under a second, all dots down together. */
  var ARRIVE_SPREAD = 520;   /* ms from the first letter to the last */
  var ARRIVE_K = 620;        /* ms one dot takes to come forward and land */
  var ARRIVE_TAIL = 80;      /* ms of scatter after the last letter starts */
  var MORPH_SPREAD = 260;    /* ms of stagger across the re-form */
  var MORPH_K = 700;         /* ms one dot takes to reach the sculpture */
  var FIRST_SCROLL = 6;      /* px: the first real scroll */

  var mark, canvas, ctx, W = 0, H = 0, raf = null, t0 = 0, tNow = 0;
  var parts = [], buckets = [], viewTop = 0, band = null, shrunk = false;
  var state = 'arriving', hidden = false, morphAt = 0, settleAt = 0, released = false;
  var pointer = { x: -9999, y: -9999, on: false };
  var ink = '#ece9e3', sweepBox = [0, 0, 0, 0];
  var fps = [], fpsDone = false, stride = 1, dead = false;

  function fontOf(px) {
    var st = mark ? getComputedStyle(mark) : null;
    var fam = st ? st.fontFamily : 'Archivo, "Helvetica Neue", Helvetica, Arial, sans-serif';
    var wt = st ? st.fontWeight : '800';
    return wt + ' ' + Math.round(px) + 'px ' + fam;
  }

  /* draw the type into a mask canvas and return the ink box plus the sampler */
  function mask(lines, px) {
    var font = fontOf(px);
    var probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    var st = mark ? getComputedStyle(mark) : null;
    if (st && st.fontStretch && 'fontStretch' in probe) { try { probe.fontStretch = st.fontStretch; } catch (e) {} }
    var w = 0, i;
    for (i = 0; i < lines.length; i++) w = Math.max(w, probe.measureText(lines[i]).width);
    var pad = Math.ceil(px * 0.16);
    var lh = Math.ceil(px * 0.94);
    var S = document.createElement('canvas');
    S.width = Math.ceil(w) + pad * 2;
    S.height = Math.ceil(lh * lines.length) + pad * 2;
    var sc = S.getContext('2d');
    sc.font = font;
    if (st && st.fontStretch && 'fontStretch' in sc) { try { sc.fontStretch = st.fontStretch; } catch (e) {} }
    sc.fillStyle = '#fff';
    sc.textBaseline = 'alphabetic';
    sc.textAlign = 'center';
    for (i = 0; i < lines.length; i++) {
      sc.fillText(lines[i], S.width / 2, pad + Math.round(px * 0.78) + i * lh);
    }
    var img = sc.getImageData(0, 0, S.width, S.height).data;
    var minX = 1e9, minY = 1e9, maxX = -1, maxY = -1, x, y;
    for (y = 0; y < S.height; y++) {
      for (x = 0; x < S.width; x++) {
        if (img[(y * S.width + x) * 4 + 3] > 40) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;
    return { S: S, img: img, minX: minX, minY: minY, inkW: maxX - minX + 1, inkH: maxY - minY + 1 };
  }

  function collect(m, rx, ry, rw, rh, step, out) {
    var x, y;
    for (y = 0; y < rh; y += step) {
      for (x = 0; x < rw; x += step) {
        var sx = Math.round(m.minX + (x / rw) * m.inkW);
        var sy = Math.round(m.minY + (y / rh) * m.inkH);
        if (sx < 0 || sy < 0 || sx >= m.S.width || sy >= m.S.height) continue;
        if (m.img[(sy * m.S.width + sx) * 4 + 3] <= 96) continue;
        out.push([rx + x, ry + y]);
      }
    }
    return out;
  }

  function fit(step, rects) {
    var out = [], i;
    for (i = 0; i < rects.length; i++) {
      collect(rects[i].m, rects[i].x, rects[i].y, rects[i].w, rects[i].h, step, out);
    }
    return out;
  }

  /* chapter 1's sculpture: the room's own knot, projected the way the page
     projects its dot cloud, one point per particle so the dots simply travel */
  function sculpture(n, narrow) {
    var cfg = window.__heroCfg || {};
    var cyF = cfg.cy != null ? cfg.cy : (narrow ? 0.62 : 0.58);
    var rF = cfg.r != null ? cfg.r : (narrow ? 0.42 : 0.33);
    var cx = W / 2, cy = H * cyF;
    var R = narrow ? W * rF : Math.min(W, H) * rF;
    var f = 1.75, tb = 0.42, cost = Math.cos(tb), sint = Math.sin(tb);
    var out = [];
    for (var i = 0; i < n; i++) {
      var t = i / n * Math.PI * 2, r = 0.55 + 0.3 * Math.cos(3 * t);
      var x0 = r * Math.cos(2 * t), y0 = r * Math.sin(2 * t), z0 = 0.34 * Math.sin(3 * t);
      var j = i % 14 === 0 ? 0.45 : 0.07;
      var rx = (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;
      var ry = (Math.sin(i * 269.5 + 183.3) * 43758.5453) % 1;
      var rz = (Math.sin(i * 419.2 + 371.9) * 43758.5453) % 1;
      x0 += (rx - 0.5) * j; y0 += (ry - 0.5) * j; z0 += (rz - 0.5) * j;
      var y1 = y0 * cost - z0 * sint, z2 = y0 * sint + z0 * cost;
      var sc = f / (f + z2);
      out.push([cx + x0 * R * sc, cy + y1 * R * sc]);
    }
    return out;
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function build() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var W2 = vw * DPR, H2 = vh * DPR, rects = [], i, m;
    var narrow = vw < 700;

    function fitLine(txt, targetW) {
      var px = 200, mm = mask([txt], px), guard = 0;
      while (mm && Math.abs(mm.inkW - targetW) > 0.5 && guard++ < 24) {
        px = px * (targetW / mm.inkW);
        mm = mask([txt], px);
      }
      return mm;
    }

    var lw = W2 * (narrow ? 0.96 : 0.92);
    var l = fitLine('NOTICED', lw);
    if (!l) return;
    var lh = lw * (l.inkH / l.inkW);
    /* the word sits where the live page puts it: middle of a phone, the lower
       band on a laptop */
    rects.push({ m: l, x: W2 / 2 - lw / 2, y: H2 * (narrow ? 0.5 : 0.44) - lh / 2, w: lw, h: lh });

    var pts = fit(STEP, rects);
    DOT = DOTFIX;
    sweepBox = [rects[0].x, rects[0].y, rects[0].w, rects[0].h];
    var st = mark ? getComputedStyle(mark) : null;
    ink = (st && st.color) || '#ece9e3';

    /* the sculpture the dots will become, one point per dot */
    var sc = sculpture(pts.length, narrow);

    parts = [];
    var cx = sweepBox[0] + sweepBox[2] / 2, cy = sweepBox[1] + sweepBox[3] / 2;
    for (i = 0; i < pts.length; i++) {
      var tx = pts[i][0], ty = pts[i][1];
      /* where it comes from: the same place in the word, a long way back in
         the room, so it reads as depth and not as a slide in from the edge */
      var deep = 0.05 + Math.random() * 0.10;
      var sx0 = cx + (tx - cx) * deep + (Math.random() - 0.5) * 26 * DPR;
      var sy0 = cy + (ty - cy) * deep - (30 + Math.random() * 110) * DPR;
      /* letters lock left to right */
      var across = (tx - sweepBox[0]) / sweepBox[2];
      var d = across * ARRIVE_SPREAD + Math.random() * ARRIVE_TAIL;
      var k = ARRIVE_K * (0.78 + Math.random() * 0.22);
      var ph0 = Math.random() * Math.PI * 2, a0 = 0.78 + Math.random() * 0.22;
      parts.push({
        tx: tx, ty: ty, sx: sx0, sy: sy0,
        mx: sc[i][0], my: sc[i][1],
        d: d, k: k,
        md: (i / pts.length) * MORPH_SPREAD,
        ph: ph0, a: a0,
        s1: Math.sin(ph0), c1: Math.cos(ph0),
        s2: Math.sin(ph0 * 1.7), c2: Math.cos(ph0 * 1.7),
        b: Math.min(7, Math.floor((a0 - 0.78) / 0.22 * 8)),
        vx: 0, vy: 0
      });
    }
    regroup();

    var minY = 1e9, maxY = -1e9;
    for (var ri = 0; ri < rects.length; ri++) {
      if (rects[ri].y < minY) minY = rects[ri].y;
      if (rects[ri].y + rects[ri].h > maxY) maxY = rects[ri].y + rects[ri].h;
    }
    var padY = 300;
    band = [Math.round(Math.max(0, minY - padY)), Math.round(Math.min(H, maxY + padY) - Math.max(0, minY - padY))];
    shrunk = false;
    viewTop = 0;

    t0 = performance.now();
    state = 'arriving';
    morphAt = 0;
    settleAt = 0;
    mark.style.opacity = '0';
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /* alpha buckets: one fill per bucket instead of one per dot */
  function regroup() {
    buckets = [];
    for (var bi = 0; bi < 8; bi++) buckets.push([]);
    for (var pi = 0; pi < parts.length; pi += stride) buckets[parts[pi].b].push(parts[pi]);
  }

  function shrink() {
    if (shrunk || !band || band[1] <= 0) return;
    shrunk = true;
    viewTop = band[0];
    canvas.height = band[1];
    canvas.style.top = (band[0] / DPR) + 'px';
    canvas.style.height = (band[1] / DPR) + 'px';
  }
  function unshrink() {
    if (!shrunk) return;
    shrunk = false;
    viewTop = 0;
    canvas.height = H;
    canvas.style.top = '0px';
    canvas.style.height = '100%';
  }

  var lastTs = 0, kNow = 0.20, dNow = 0.74;

  function frame(ts) {
    tNow = ts;
    if (lastTs) {
      var dt = ts - lastTs;
      if (dt > 0) {
        if (dt > 50) dt = 50; if (dt < 8) dt = 8;
        var k = dt / 16.667;
        kNow = 1 - Math.pow(0.80, k);
        dNow = Math.pow(0.74, k);
      }
    }
    lastTs = ts;
    var t = ts - t0;

    if (state === 'arriving' && t > ARRIVE_SPREAD + ARRIVE_K + ARRIVE_TAIL) {
      state = 'holding';
      settleAt = ts;
    }
    if (state === 'morphing' && morphAt && t - morphAt > MORPH_SPREAD + MORPH_K) {
      state = 'sculpture';
      released = true;          /* the move is done: the page scrolls again */
    }
    if (!hidden && !dead) draw(t);
    if (!fpsDone && state === 'holding') checkFps(ts);
    raf = requestAnimationFrame(frame);
  }

  /* a slow phone still finishes the move: drop dots first, then stop easing
     and land the rest at once, rather than grinding through the frames */
  function checkFps(ts) {
    fps.push(ts);
    if (fps.length < 40) return;
    var dt = fps[fps.length - 1] - fps[0];
    var v = dt > 0 ? (fps.length - 1) / (dt / 1000) : 60;
    fps = [];
    if (v >= 44) { fpsDone = true; return; }
    if (stride === 1) { stride = 2; regroup(); return; }   /* fewer dots */
    if (stride === 2) { stride = 3; regroup(); return; }
    fpsDone = true;
  }

  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, -viewTop);
    ctx.clearRect(0, viewTop, W, canvas.height);
    ctx.fillStyle = ink;
    var scale = Math.max(1, DOT / 3);
    var pr = PUSH_R * DPR * Math.min(1.6, scale * 0.6), pf = PUSH_F * DPR * Math.min(1.9, scale * 0.7);
    var dw = DRIFT * DPR;
    var sinA = Math.sin(tNow * 0.00040), cosA = Math.cos(tNow * 0.00040);
    var sinB = Math.sin(tNow * 0.00033), cosB = Math.cos(tNow * 0.00033);
    var moving = state === 'morphing' || state === 'sculpture', moved = false;
    var landAll = stride > 2;        /* the frame rate gave up: finish now */
    var hx = DOT / 2;

    for (var bi = 0; bi < buckets.length; bi++) {
      var list = buckets[bi];
      if (!list.length) continue;
      ctx.globalAlpha = 0.78 + (bi + 0.5) * (0.22 / 8);
      ctx.beginPath();
      for (var j = 0; j < list.length; j++) {
        var p = list[j];
        var x, y, sz = DOT;
        if (moving) {
          /* the word has broken up: every dot flies to its place on the knot */
          var mt = morphAt ? (t - morphAt - p.md) / MORPH_K : 0;
          if (mt < 0) mt = 0;
          var me = landAll || mt >= 1 ? 1 : easeInOut(mt);
          x = p.tx + (p.mx - p.tx) * me;
          y = p.ty + (p.my - p.ty) * me;
          /* a little arc, so the dots fall into the sculpture rather than slide */
          y += Math.sin(me * Math.PI) * 26 * DPR * (1 - me) * 0.6;
        } else {
          var e = p.d >= t ? 0 : Math.min(1, (t - p.d) / p.k);
          if (landAll) e = 1;
          var ee = easeOut(e);
          x = p.sx + (p.tx - p.sx) * ee;
          y = p.sy + (p.ty - p.sy) * ee;
          sz = DOT * (0.34 + 0.66 * ee);        /* small far away, full size up close */
        }
        /* the room's own drift, as on the live page */
        x += (sinA * p.c1 + cosA * p.s1) * dw;
        y += (cosB * p.c2 - sinB * p.s2) * dw;
        moved = false;
        if (pointer.on && state !== 'arriving') {
          var dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
          if (d2 < pr * pr) {
            var d = Math.sqrt(d2) || 1, fq = 1 - d / pr;
            p.vx += (dx / d) * fq * fq * pf * 0.7;
            p.vy += (dy / d) * fq * fq * pf * 0.7;
            moved = true;
          }
        }
        if (moved) { p.vx *= dNow; p.vy *= dNow; x += p.vx; y += p.vy; }
        ctx.rect(x - sz / 2, y - sz / 2, sz, sz);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function size() {
    W = Math.round(window.innerWidth * DPR);
    H = Math.round(window.innerHeight * DPR);
    canvas.width = W; canvas.height = H;
    canvas.style.top = '0px';
    canvas.style.height = '100%';
    shrunk = false;
    viewTop = 0;
  }

  function beginMorph() {
    if (state === 'morphing' || state === 'sculpture') return;
    /* if he scrolls during the arrival, land the word first */
    if (state === 'arriving') { t0 = performance.now() - (ARRIVE_SPREAD + ARRIVE_K + ARRIVE_TAIL + 10); }
    unshrink();
    state = 'morphing';
    morphAt = performance.now() - t0;
    fpsDone = true;
  }

  /* the first scroll is the move, not a jump: the page is held at the hero
     until the word has become the sculpture, then it scrolls as the page does */
  function hold(e) {
    if (released || dead) return;
    if (e && e.cancelable) e.preventDefault();
    if (state === 'arriving') {
      t0 = performance.now() - (ARRIVE_SPREAD + ARRIVE_K + ARRIVE_TAIL + 20);
      state = 'holding';
    }
    beginMorph();
    if (window.scrollY) window.scrollTo(0, 0);
  }

  function onScroll() {
    var y = window.scrollY;
    if (!released && y > 0) { window.scrollTo(0, 0); hold(null); y = 0; }
    if (y > FIRST_SCROLL) beginMorph();
    /* the first screen is the word alone; from chapter 1 the live page returns */
    document.body.classList.toggle('wordscreen', !(y > window.innerHeight * 0.35) && !dead);
    /* the sculpture is chapter 1's; past it the page is the live page again */
    var far = y > window.innerHeight * 1.35;
    if (far === hidden) return;
    hidden = far;
    canvas.style.opacity = hidden || dead ? '0' : '1';
    mark.style.opacity = hidden || dead ? '' : '0';
  }

  function start() {
    mark = document.getElementById('wordmark');
    if (!mark) return;
    canvas = document.createElement('canvas');
    canvas.id = 'fill';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;pointer-events:none;transition:opacity .3s';
    mark.parentNode.insertBefore(canvas, mark.nextSibling);
    ctx = canvas.getContext('2d');
    size();
    var tries = 0;
    (function wait() {
      if ((mark.textContent || '').trim() || tries > 40) { build(); return; }
      tries++; setTimeout(wait, 100);
    })();
    window.addEventListener('resize', function () { size(); build(); }, { passive: true });
    window.addEventListener('pointermove', function (e) {
      pointer.x = e.clientX * DPR; pointer.y = e.clientY * DPR; pointer.on = true;
    }, { passive: true });
    window.addEventListener('pointerleave', function () { pointer.on = false; }, { passive: true });
    window.addEventListener('pointerdown', function (e) {
      pointer.x = e.clientX * DPR; pointer.y = e.clientY * DPR; pointer.on = true;
    }, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', hold, { passive: false });
    window.addEventListener('touchmove', hold, { passive: false });
    window.addEventListener('keydown', function (e) {
      if (released || dead) return;
      var k = e.key;
      if (k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Spacebar' || k === 'End') hold(e);
    }, { passive: false });

    /* the first screen is the word and nothing else: no panel, no tags, no
       cue, no rail, no nav. Everything comes back from chapter 1 on. */
    var css = document.createElement('style');
    css.textContent = 'body.wordscreen #pLeft,body.wordscreen #pRight,body.wordscreen #pills,body.wordscreen #cue,body.wordscreen #rail{opacity:0;pointer-events:none}'
      + 'body.wordscreen .top{opacity:0}'
      + 'body.wordscreen .top,body.wordscreen .top a{pointer-events:none}'
      + '#pLeft,#pRight,#pills,#cue,#rail,.hud .top{transition:opacity .35s}';
    document.head.appendChild(css);
    document.body.classList.add('wordscreen');
    onScroll();
  }

  /* test seam for the capture: seek to a moment of the move */
  window.__hero = {
    seek: function (ms) { t0 = performance.now() - ms; if (raf) cancelAnimationFrame(raf); raf = null; frame(performance.now()); },
    morph: function () { beginMorph(); },
    rebuild: function () { build(); },
    get state() { return { state: state, parts: parts.length, stride: stride, fpsDone: fpsDone, w: W, h: H }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
