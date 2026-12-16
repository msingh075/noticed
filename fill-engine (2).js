/* Noticed - the NOTICED word filling the first screen, drawn in particles.
   Two layouts, same engine and motion:
     line  - one line, wider than the phone, N and D bleeding off both edges
     stack - NOT over ICED, two lines, together filling the screen
   Copy below the fold is his page, untouched. Reduced motion draws nothing. */
(function () {
  'use strict';

  /* His roaming dot cloud (canvas #cloud) sat above and behind the word. He asked
     for it gone, so it is hidden here, in the build, on every screen. The faint
     grid and the small stars stay. */
  (function hideCloud() {
    var s = document.createElement('style');
    s.textContent = '#cloud{display:none!important}';
    (document.head || document.documentElement).appendChild(s);
  })();

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function pickLayout() { return window.innerWidth >= 700 ? 'line' : 'stack'; }
  var LAYOUT = window.NOTICED_LAYOUT || pickLayout();
  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var STEP = 4.2;               /* device px between particles, same grain as the hero */
  var DOTFIX = 3.2;             /* device px dot, same as the hero */              /* particles across the whole word */
  var DRIFT = 0.5, PUSH_R = 78, PUSH_F = 26, DOT = 3.0;

  var mark, canvas, ctx, W = 0, H = 0, raf = null, t0 = 0, tNow = 0;
  var parts = [], state = 'idle', dead = false, hidden = false;
  var pointer = { x: -9999, y: -9999, on: false };
  var keep = /[?&]keep=1/.test(location.search);   /* debug: skip the frame rate fallback */
  var fps = [], fpsDone = keep, ink = '#ece9e3', scripted = true, sweepBox = [0, 0, 0, 0];

  function fontOf(px) {
    var st = mark ? getComputedStyle(mark) : null;
    var fam = st ? st.fontFamily : 'Archivo, "Helvetica Neue", Helvetica, Arial, sans-serif';
    var wt = st ? st.fontWeight : '800';
    return wt + ' ' + Math.round(px) + 'px ' + fam;
  }

  /* draw the type into a mask canvas at the size the layout wants, and return
     the ink box plus a sampler that maps mask pixels to screen pixels */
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

  /* sample one mask into a device rect, at a given device step */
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

  /* the two layouts, each mapped into its own device rect */
  function build() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var W2 = vw * DPR, H2 = vh * DPR, rects = [], px, i, m;

    LAYOUT = window.NOTICED_LAYOUT || pickLayout();
    rects = [];

    /* size one line so its ink is exactly this wide, letterforms true */
    function fitLine(txt, targetW) {
      var px = 200, mm = mask([txt], px), guard = 0;
      while (mm && Math.abs(mm.inkW - targetW) > 0.5 && guard++ < 24) {
        px = px * (targetW / mm.inkW);
        mm = mask([txt], px);
      }
      return mm;
    }

    var margin = H2 * 0.075;            /* top and bottom air */
    var lineW = W2 * 0.98;              /* edge to edge, nothing cropped */

    if (LAYOUT === 'stack') {
      var a = fitLine('NOT', lineW), b = fitLine('ICED', lineW);
      if (!a || !b) return;
      var hA = lineW * (a.inkH / a.inkW), hB = lineW * (b.inkH / b.inkW);
      /* the leftover height goes into the gap between the lines, never into
         stretching the letters */
      var gap = Math.max(H2 * 0.02, (H2 - margin * 2) - hA - hB);
      var top = margin + ((H2 - margin * 2) - hA - hB - gap) / 2;
      rects.push({ m: a, x: W2 / 2 - lineW / 2, y: top, w: lineW, h: hA });
      rects.push({ m: b, x: W2 / 2 - lineW / 2, y: top + hA + gap, w: lineW, h: hB });
    } else {
      var l = fitLine('NOTICED', W2 * 0.90);
      if (!l) return;
      var lh = (W2 * 0.90) * (l.inkH / l.inkW);
      rects.push({ m: l, x: W2 / 2 - (W2 * 0.90) / 2, y: H2 * 0.48 - lh / 2, w: W2 * 0.90, h: lh });
    }

    var step = STEP;   /* STEP is already in device px: 4.2 device px grain, as on the hero */
    var pts = fit(step, rects);
    DOT = DOTFIX;
    window.__n = pts.length;
    sweepBox = [rects[0].x, rects[0].y, rects[0].w, rects[0].h];
    window.__dbgFill = { layout: LAYOUT, step: +step.toFixed(2), dot: +DOT.toFixed(2), n: pts.length, gap: +((rects.length > 1 ? (rects[1].y - rects[0].y - rects[0].h) : 0) / DPR).toFixed(1) };

    var st = mark ? getComputedStyle(mark) : null;
    ink = (st && st.color) || '#ece9e3';

    parts = [];
    for (i = 0; i < pts.length; i++) {
      var tx = pts[i][0], ty = pts[i][1];
      var side = (Math.random() * 4) | 0, off = (70 + Math.random() * 280) * DPR;
      var sx0, sy0;
      if (side === 0) { sx0 = tx + (Math.random() - 0.5) * 260 * DPR; sy0 = -off; }
      else if (side === 1) { sx0 = W + off; sy0 = ty + (Math.random() - 0.5) * 260 * DPR; }
      else if (side === 2) { sx0 = tx + (Math.random() - 0.5) * 260 * DPR; sy0 = H + off; }
      else { sx0 = -off; sy0 = ty + (Math.random() - 0.5) * 260 * DPR; }
      parts.push({
        tx: tx, ty: ty, sx: sx0, sy: sy0,
        d: Math.random() * 260, k: 360 + Math.random() * 260,
        ph: Math.random() * Math.PI * 2, a: 0.78 + Math.random() * 0.22,
        vx: 0, vy: 0
      });
    }
    t0 = performance.now();
    state = 'arriving';
    scripted = true;
    mark.style.opacity = '0';
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }

  function frame(ts) {
    tNow = ts;
    var t = ts - t0;
    if (state === 'arriving' && t > 1400) state = 'holding';
    if (!hidden && !dead) draw(t);
    if (!fpsDone && state === 'holding') checkFps(ts);
    raf = requestAnimationFrame(frame);
  }

  function checkFps(ts) {
    fps.push(ts);
    if (fps.length > 44) {
      var dt = fps[fps.length - 1] - fps[0];
      var v = dt > 0 ? (fps.length - 1) / (dt / 1000) : 60;
      fpsDone = true;
      if (v < 30) {
        dead = true;
        canvas.style.opacity = '0';
        mark.style.opacity = '';
        if (raf) { cancelAnimationFrame(raf); raf = null; }
      }
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = ink;
    var scale = Math.max(1, DOT / 3);
    var pr = PUSH_R * DPR * Math.min(1.6, scale * 0.6), pf = PUSH_F * DPR * Math.min(1.9, scale * 0.7), holding = state === 'holding';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var e = p.d >= t ? 0 : Math.min(1, (t - p.d) / p.k);
      e = easeOut(e);
      var bx = p.sx + (p.tx - p.sx) * e, by = p.sy + (p.ty - p.sy) * e;
      var x = bx, y = by;
      if (holding) {
        x += Math.sin(tNow * 0.00040 + p.ph) * DRIFT * DPR;
        y += Math.cos(tNow * 0.00033 + p.ph * 1.7) * DRIFT * DPR;
        var gx = bx, gy = by;
        if (scripted && t < 2600) {
          var spx = sweepBox[0] + sweepBox[2] * (0.5 + 0.46 * Math.sin(t / 620));
          var spy = sweepBox[1] + sweepBox[3] * (0.5 + 0.12 * Math.sin(t / 410));
          var qdx = x - spx, qdy = y - spy, qd2 = qdx * qdx + qdy * qdy;
          if (qd2 < pr * pr) {
            var qd = Math.sqrt(qd2) || 1, qf = 1 - qd / pr;
            gx += (qdx / qd) * qf * qf * pf * 0.7; gy += (qdy / qd) * qf * qf * pf * 0.7;
          }
        } else if (pointer.on) {
          var dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
          if (d2 < pr * pr) {
            var d = Math.sqrt(d2) || 1, f = 1 - d / pr;
            gx += (dx / d) * f * f * pf * 0.7; gy += (dy / d) * f * f * pf * 0.7;
          }
        }
        p.vx += (gx - x) * 0.20; p.vy += (gy - y) * 0.20;
        p.vx *= 0.74; p.vy *= 0.74;
        x += p.vx; y += p.vy;
      }
      ctx.globalAlpha = p.a;
      ctx.fillRect(x - DOT / 2, y - DOT / 2, DOT, DOT);
    }
    ctx.globalAlpha = 1;
  }

  function size() {
    W = Math.round(window.innerWidth * DPR);
    H = Math.round(window.innerHeight * DPR);
    canvas.width = W; canvas.height = H;
  }

  function onScroll() {
    var far = window.scrollY > window.innerHeight * 0.35;
    if (far === hidden) return;
    hidden = far;
    canvas.style.opacity = hidden || dead ? '0' : '1';
    mark.style.opacity = hidden || dead ? '' : '0';
    document.body.classList.toggle('wordscreen', !hidden && !dead);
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
    var css = document.createElement('style');
    css.textContent = 'body.wordscreen #pLeft,body.wordscreen #pRight,body.wordscreen #pills,body.wordscreen #cue,body.wordscreen #rail{opacity:0;pointer-events:none}'
      + '#pLeft,#pRight,#pills,#cue,#rail{transition:opacity .35s}';
    document.head.appendChild(css);
    document.body.classList.add('wordscreen');
    onScroll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
