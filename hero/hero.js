/* Noticed / hero preview.
 *
 * The word arrives out of the depth of the room: the dots come forward from
 * the back wall and lock into NOTICED, letters forming left to right, then it
 * holds. The first scroll is a camera push: the room (its grid and its dots)
 * rushes toward the viewer and past, while the word stays pinned, crisp and
 * exactly the size it was. When the push lands, chapter 1 opens and the page
 * carries on as the live page does: nav back, panel, decode, snap, rail.
 *
 * Same room, same ink, same particle grain as the live page: the type is the
 * page's own wordmark type, sampled on the same 4.2 device px grid, drawn at
 * the same 3.2 device px dot. No fonts, no library, no build step.
 *
 * The first screen is the word and nothing else from the first paint: the
 * wordscreen rules live in the page's own <head> and the body ships with the
 * class on it, so nothing but the word is on screen before this file runs.
 */
(function () {
  'use strict';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.body.classList.remove('wordscreen');
    return;
  }

  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var STEP = 4.2;          /* device px between particles, the page's grain */
  var DOTFIX = 3.2;        /* device px dot */
  var DRIFT = 0.9, PUSH_R = 96, PUSH_F = 26, DOT = 3.0;

  /* the move: first letter starts at 0, the last letter lands about 1.2s in */
  var ARRIVE_SPREAD = 520;   /* ms from the first letter to the last */
  var ARRIVE_K = 620;        /* ms one dot takes to come forward and land */
  var ARRIVE_TAIL = 80;      /* ms of scatter after the last letter starts */

  var mark, canvas, ctx, W = 0, H = 0, raf = null, t0 = 0, tNow = 0;
  var parts = [], buckets = [], sweepBox = [0, 0, 0, 0];
  var state = 'arriving';
  var warp = null, wctx = null, wW = 0, wH = 0, stars = [];
  var pushing = false, pushed = false, pushT0 = 0, releasing = false, relT0 = 0;
  var PUSH_MS = 1250, REL_MS = 560, WARP_K = 2.25;
  var pointer = { x: -9999, y: -9999, on: false };
  var ink = '#ece9e3';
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

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }

  function build() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var W2 = vw * DPR, H2 = vh * DPR, rects = [], i;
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
    rects.push({ m: l, x: W2 / 2 - lw / 2, y: H2 * (narrow ? 0.33 : 0.44) - lh / 2, w: lw, h: lh });

    var pts = fit(STEP, rects);
    DOT = DOTFIX;
    sweepBox = [rects[0].x, rects[0].y, rects[0].w, rects[0].h];
    var st = mark ? getComputedStyle(mark) : null;
    ink = (st && st.color) || '#ece9e3';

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
        d: d, k: k,
        ph: ph0, a: a0,
        s1: Math.sin(ph0), c1: Math.cos(ph0),
        s2: Math.sin(ph0 * 1.7), c2: Math.cos(ph0 * 1.7),
        b: Math.min(7, Math.floor((a0 - 0.78) / 0.22 * 8)),
        vx: 0, vy: 0
      });
    }
    regroup();

    t0 = performance.now();
    state = 'arriving';
    mark.style.opacity = '0';
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /* alpha buckets: one fill per bucket instead of one per dot */
  function regroup() {
    buckets = [];
    for (var bi = 0; bi < 8; bi++) buckets.push([]);
    for (var pi = 0; pi < parts.length; pi += stride) buckets[parts[pi].b].push(parts[pi]);
  }

  var lastTs = 0;

  function frame(ts) {
    tNow = ts;
    if (!lastTs) lastTs = ts;
    lastTs = ts;
    var t = ts - t0;

    if (state === 'arriving' && t > ARRIVE_SPREAD + ARRIVE_K + ARRIVE_TAIL) state = 'holding';
    if (pushing) stepPush(ts);
    else if (releasing) stepRelease(ts);
    if (!dead) draw(t);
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
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = ink;
    var scale = Math.max(1, DOT / 3);
    var pr = PUSH_R * DPR * Math.min(1.6, scale * 0.6), pf = PUSH_F * DPR * Math.min(1.9, scale * 0.7);
    var dw = DRIFT * DPR;
    var sinA = Math.sin(tNow * 0.00040), cosA = Math.cos(tNow * 0.00040);
    var sinB = Math.sin(tNow * 0.00033), cosB = Math.cos(tNow * 0.00033);
    var landAll = stride > 2;        /* the frame rate gave up: finish now */
    var hx = DOT / 2;
    /* once the word has landed, a slow wave crosses it every few seconds, so
       the screen is never completely still */
    var waveOn = state === 'holding' && !pushing && !releasing;
    var waveX = ((tNow % 5200) / 5200 * 1.5 - 0.25) * W, waveW = W * 0.09, waveH = 5 * DPR;

    for (var bi = 0; bi < buckets.length; bi++) {
      var list = buckets[bi];
      if (!list.length) continue;
      ctx.globalAlpha = 0.78 + (bi + 0.5) * (0.22 / 8);
      ctx.beginPath();
      for (var j = 0; j < list.length; j++) {
        var p = list[j];
        var x, y, sz = DOT;
        var e = p.d >= t ? 0 : Math.min(1, (t - p.d) / p.k);
        if (landAll) e = 1;
        var ee = easeOut(e);
        x = p.sx + (p.tx - p.sx) * ee;
        y = p.sy + (p.ty - p.sy) * ee;
        sz = DOT * (0.34 + 0.66 * ee);        /* small far away, full size up close */
        /* the room's own drift, as on the live page */
        x += (sinA * p.c1 + cosA * p.s1) * dw;
        y += (cosB * p.c2 - sinB * p.s2) * dw;
        if (waveOn) {
          var wd = (x - waveX) / waveW;
          if (wd > -1 && wd < 1) { var wk = 1 - wd * wd; y -= wk * wk * waveH; sz += wk * wk * DOT * 0.22; }
        }
        if (pointer.on && e >= 1) {
          var dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
          if (d2 < pr * pr) {
            var d = Math.sqrt(d2) || 1, fq = 1 - d / pr;
            p.vx += (dx / d) * fq * fq * pf * 0.7;
            p.vy += (dy / d) * fq * fq * pf * 0.7;
          }
        }
        if (p.vx || p.vy) {
          p.vx *= 0.74; p.vy *= 0.74;
          x += p.vx; y += p.vy;
          if (Math.abs(p.vx) < 0.02) p.vx = 0;
          if (Math.abs(p.vy) < 0.02) p.vy = 0;
        }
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
  }

  /* ---- the camera push -------------------------------------------------
     A ring at the centre of the room and a field of streaks and dots that
     rush outward and past the viewer as the push runs. The word is drawn on
     its own canvas above this one and never moves: only the space moves. */
  function buildWarp() {
    var stage = document.querySelector('.stage');
    if (!stage) return;
    warp = document.createElement('canvas');
    warp.id = 'warp';
    warp.setAttribute('aria-hidden', 'true');
    warp.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;' +
      'pointer-events:none;opacity:0;transition:opacity .25s';
    stage.insertBefore(warp, stage.querySelector('#wordmark') || null);
    wctx = warp.getContext('2d');
    var n = window.innerWidth < 700 ? 260 : 460;
    stars = [];
    for (var i = 0; i < n; i++) {
      stars.push({
        a: Math.random() * Math.PI * 2,
        u: 0.06 + Math.pow(Math.random(), 0.7) * 1.85,   /* how far out it sits, in ring radii */
        w: 0.5 + Math.random() * 1.4,
        al: 0.16 + Math.random() * 0.62
      });
    }
    sizeWarp();
  }

  function sizeWarp() {
    if (!warp) return;
    wW = Math.round(window.innerWidth * DPR);
    wH = Math.round(window.innerHeight * DPR);
    warp.width = wW; warp.height = wH;
  }

  function ring(cx, cy, r, lw, a) {
    if (r < 1 || r > Math.max(wW, wH) * 3.2) return;
    wctx.globalAlpha = a;
    wctx.lineWidth = lw;
    wctx.beginPath();
    wctx.arc(cx, cy, r, 0, Math.PI * 2);
    wctx.stroke();
  }

  function drawWarp(p, alpha) {
    if (!wctx) return;
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.clearRect(0, 0, wW, wH);
    if (alpha <= 0.002) return;
    var cx = wW / 2, cy = wH * (window.innerWidth < 700 ? 0.5 : 0.56);
    var base = Math.min(wW, wH) * 0.13;
    var R = base * Math.exp(p * WARP_K);                 /* the ring, small then past the corners */
    var Rp = base * Math.exp((p - 0.11) * WARP_K);       /* where each dot was a moment ago */
    var grow = Math.min(1, 0.25 + p * 1.1);
    wctx.strokeStyle = ink;
    wctx.fillStyle = ink;
    var i, st, dx, dy, r, r0;
    for (i = 0; i < stars.length; i++) {
      st = stars[i];
      dx = Math.cos(st.a); dy = Math.sin(st.a);
      r = st.u * R; r0 = st.u * Rp;
      wctx.globalAlpha = Math.min(1, alpha * st.al * grow);
      wctx.lineWidth = st.w * DPR * 0.9;
      wctx.beginPath();
      wctx.moveTo(cx + dx * r0, cy + dy * r0);
      wctx.lineTo(cx + dx * r, cy + dy * r);
      wctx.stroke();
      wctx.beginPath();
      wctx.arc(cx + dx * r, cy + dy * r, st.w * DPR * 0.85, 0, Math.PI * 2);
      wctx.fill();
    }
    /* the ring itself: a soft halo under a thin bright line */
    var ra = alpha * (0.30 + 0.45 * Math.min(1, p * 1.8));
    ring(cx, cy, R, 9 * DPR, ra * 0.16);
    ring(cx, cy, R, 4 * DPR, ra * 0.30);
    ring(cx, cy, R, 1.5 * DPR, ra * 0.85);
    wctx.globalAlpha = 1;
  }

  function beginPush(e) {
    if (pushed || pushing || dead) return;
    if (e && e.cancelable) e.preventDefault();
    pushing = true;
    pushed = true;
    document.body.classList.add('hero-pushed');   /* the first-screen words step aside */
    pushT0 = 0;
    if (warp) warp.style.opacity = '1';
    if (window.scrollY) window.scrollTo(0, 0);
  }

  function stepPush(ts) {
    if (!pushT0) pushT0 = ts;
    var q = Math.min(1, (ts - pushT0) / PUSH_MS);
    var e = q * q * (3 - 2 * q);                 /* smoothstep: gather, then run */
    drawWarp(e, Math.min(1, q / 0.10));
    if (q >= 1) { pushing = false; release(); }
  }

  /* the push has landed: chapter 1 opens, the word lets go, the space keeps
     moving for the length of the hand-over */
  function release() {
    releasing = true;
    relT0 = 0;
    canvas.style.opacity = '0';
    var vh = window.innerHeight || 1;
    try { window.scrollTo({ top: vh, behavior: 'smooth' }); }
    catch (err) { window.scrollTo(0, vh); }
  }

  function stepRelease(ts) {
    if (!relT0) relT0 = ts;
    var q = Math.min(1, (ts - relT0) / REL_MS);
    drawWarp(1 + 0.6 * q, 1 - q);
    if (q >= 1) {
      releasing = false;
      if (warp) warp.style.opacity = '0';
      wctx.clearRect(0, 0, wW, wH);
    }
  }

  function onScroll() {
    var y = window.scrollY;
    /* the first screen is the word alone; from chapter 1 the live page returns */
    document.body.classList.toggle('wordscreen', !(y > window.innerHeight * 0.35) && !dead);
    if (y > window.innerHeight * 0.35) document.body.classList.remove('hero-pushed');
    if (pushing) return;
    /* the word belongs to the hero screen; it is gone once the page has left */
    var away = y > window.innerHeight * 0.5;
    canvas.style.opacity = away || dead ? '0' : '1';
    if (!away && !dead) mark.style.opacity = '0';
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
    window.addEventListener('resize', function () { size(); sizeWarp(); build(); }, { passive: true });
    window.addEventListener('pointermove', function (e) {
      pointer.x = e.clientX * DPR; pointer.y = e.clientY * DPR; pointer.on = true;
    }, { passive: true });
    window.addEventListener('pointerleave', function () { pointer.on = false; }, { passive: true });
    window.addEventListener('pointerdown', function (e) {
      pointer.x = e.clientX * DPR; pointer.y = e.clientY * DPR; pointer.on = true;
    }, { passive: true });
    buildWarp();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', beginPush, { passive: false });
    window.addEventListener('touchmove', beginPush, { passive: false });
    window.addEventListener('keydown', function (e) {
      if (pushed || dead) return;
      var k = e.key;
      if (k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Spacebar' || k === 'End') {
        e.preventDefault();
        e.stopPropagation();
        beginPush(e);
      }
    }, { capture: true, passive: false });
    onScroll();
  }

  /* test seam for the captures */
  window.__hero = {
    seek: function (ms) { t0 = performance.now() - ms; if (raf) cancelAnimationFrame(raf); raf = null; frame(performance.now()); },
    warp: function (p, a) { if (warp) warp.style.opacity = '1'; drawWarp(p, a == null ? 1 : a); },
    get state() { return { state: state, parts: parts.length, stride: stride, fpsDone: fpsDone, w: W, h: H }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
