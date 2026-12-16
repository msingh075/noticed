/* Preview only: the particle hero for the Noticed home screen.
   The word is sampled from the page's own wordmark (same face, same weight,
   same size box) and drawn as particles. The wordmark itself stays in the DOM
   as text, hidden only while this is drawing. Reduced motion draws nothing. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var STEP = 3.2, DOT = 3.0, DRIFT = 0.5;
  var ASSEMBLE = 820, CYCLE = 4200, PUSH_R = 78, PUSH_F = 26;
  var COVER = 0.887;          /* the word takes this much of the phone width */

  var mark, canvas, ctx, W = 0, H = 0;
  var parts = [], raf = null, t0 = 0, tNow = 0, state = 'idle';
  var pointer = { x: -9999, y: -9999, on: false };
  var scripted = true, hidden = false, lastText = '';

  function css(el) { return el ? getComputedStyle(el) : null; }

  function setupCanvas() {
    canvas = document.createElement('canvas');
    canvas.id = 'phero';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;pointer-events:none;transition:opacity .35s';
    mark.parentNode.insertBefore(canvas, mark.nextSibling);
    ctx = canvas.getContext('2d');
    size();
  }

  function size() {
    W = Math.round(window.innerWidth * DPR);
    H = Math.round(window.innerHeight * DPR);
    canvas.width = W; canvas.height = H;
  }

  function sample() {
    var b = mark.getBoundingClientRect();
    if (!b.width) return null;
    var st = css(mark);
    var txt = (mark.textContent || '').replace(/\s+/g, '');
    if (!txt) return null;
    if (st.textTransform === 'uppercase') txt = txt.toUpperCase();
    if (st.textTransform === 'lowercase') txt = txt.toLowerCase();

    var fs = parseFloat(st.fontSize) || 56;
    var fpx = Math.round(fs * DPR * 1.6);
    var font = st.fontStyle + ' ' + st.fontWeight + ' ' + fpx + 'px ' + st.fontFamily;
    var probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    if (st.fontStretch && 'fontStretch' in probe) { try { probe.fontStretch = st.fontStretch; } catch (e) {} }
    var mw = probe.measureText(txt).width, pad = 14;

    var S = document.createElement('canvas');
    S.width = Math.ceil(mw) + pad * 2;
    S.height = Math.ceil(fpx * 1.7);
    var sc = S.getContext('2d');
    sc.font = font;
    if (st.fontStretch && 'fontStretch' in sc) { try { sc.fontStretch = st.fontStretch; } catch (e) {} }
    sc.fillStyle = '#fff';
    sc.textBaseline = 'alphabetic';
    sc.fillText(txt, pad, Math.round(fpx));

    var img = sc.getImageData(0, 0, S.width, S.height).data;
    var minX = 1e9, minY = 1e9, maxX = -1, maxY = -1, x, y;
    for (y = 0; y < S.height; y++) {
      for (x = 0; x < S.width; x++) {
        if (img[(y * S.width + x) * 4 + 3] > 40) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;

    /* the mask is drawn 1.6x css size: map its ink onto a box this wide */
    var inkW = maxX - minX + 1, inkH = maxY - minY + 1;
    var dstW = Math.min(window.innerWidth * COVER, 346) * DPR;
    var dstH = dstW * (inkH / inkW);
    var cx = (b.left + b.width / 2) * DPR;
    var cy = (b.top + b.height / 2) * DPR;
    var dstX = cx - dstW / 2, dstY = cy - dstH / 2;

    var pts = [], k = 0;
    for (y = 0; y < dstH; y += STEP) {
      for (x = 0; x < dstW; x += STEP) {
        var px = Math.round(minX + (x / dstW) * inkW);
        var py = Math.round(minY + (y / dstH) * inkH);
        if (px < 0 || py < 0 || px >= S.width || py >= S.height) continue;
        if (img[(py * S.width + px) * 4 + 3] <= 96) continue;
        pts.push([dstX + x, dstY + y]);
      }
    }
    window.__n = pts.length;
    return pts;
  }

  function edge(tx, ty) {
    var side = (Math.random() * 4) | 0, off = (70 + Math.random() * 280) * DPR;
    if (side === 0) return [tx + (Math.random() - 0.5) * 260 * DPR, -off];
    if (side === 1) return [W + off, ty + (Math.random() - 0.5) * 260 * DPR];
    if (side === 2) return [tx + (Math.random() - 0.5) * 260 * DPR, H + off];
    return [-off, ty + (Math.random() - 0.5) * 260 * DPR];
  }

  function build(pts) {
    parts = [];
    for (var i = 0; i < pts.length; i++) {
      var tx = pts[i][0], ty = pts[i][1], s = edge(tx, ty);
      parts.push({ tx: tx, ty: ty, sx: s[0], sy: s[1], d: Math.random() * 260,
        k: 360 + Math.random() * 260, ph: Math.random() * Math.PI * 2,
        a: 0.78 + Math.random() * 0.22, vx: 0, vy: 0 });
    }
    t0 = performance.now();
    state = 'assembling';
    scripted = true;
    mark.style.opacity = '0';
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }

  function pulse(cx, cy, r, f) {
    var pr = r * DPR, pf = f * DPR;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.ox == null) continue;
      var dx = p.ox - cx * DPR, dy = p.oy - cy * DPR, d2 = dx * dx + dy * dy;
      if (d2 > pr * pr) continue;
      var d = Math.sqrt(d2) || 1, k = 1 - d / pr;
      p.vx += (dx / d) * k * k * pf; p.vy += (dy / d) * k * k * pf;
    }
  }

  function frame(ts) {
    tNow = ts;
    var t = ts - t0;
    if (state === 'assembling' && t > ASSEMBLE + 240) state = 'holding';
    if (!hidden) draw(t);
    raf = requestAnimationFrame(frame);
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#ece9e3';
    var pr = PUSH_R * DPR, pf = PUSH_F * DPR;
    var markCy = mark ? (mark.getBoundingClientRect().top + mark.offsetHeight / 2) : window.innerHeight / 2;

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var e = p.d >= t ? 0 : Math.min(1, (t - p.d) / p.k);
      e = easeOut(e);
      var bx = p.sx + (p.tx - p.sx) * e, by = p.sy + (p.ty - p.sy) * e;
      var x = bx, y = by;

      if (state === 'holding') {
        x += Math.sin(tNow * 0.00040 + p.ph) * DRIFT * DPR;
        y += Math.cos(tNow * 0.00033 + p.ph * 1.7) * DRIFT * DPR;
        var gx = bx, gy = by;
        if (scripted && t < 2600) {
          var spx = W * (0.5 + 0.42 * Math.sin(t / 620));
          var spy = markCy * DPR + Math.sin(t / 410) * 14 * DPR;
          var sdx = x - spx, sdy = y - spy, sd2 = sdx * sdx + sdy * sdy;
          if (sd2 < pr * pr) {
            var sd = Math.sqrt(sd2) || 1, sf = 1 - sd / pr;
            gx += (sdx / sd) * sf * sf * pf * 0.7; gy += (sdy / sd) * sf * sf * pf * 0.7;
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
        p.ox = x; p.oy = y;
      }
      ctx.globalAlpha = p.a;
      ctx.fillRect(x - DOT / 2, y - DOT / 2, DOT, DOT);
    }
    ctx.globalAlpha = 1;
  }

  function rebuild() {
    var txt = (mark.textContent || '').trim();
    if (!txt || txt === lastText) return;
    lastText = txt;
    var pts = sample();
    if (pts && pts.length) build(pts);
  }

  function onScroll() {
    var far = window.scrollY > window.innerHeight * 0.35;
    if (far === hidden) return;
    hidden = far;
    canvas.style.opacity = hidden ? '0' : '1';
    mark.style.opacity = hidden ? '' : '0';
  }

  function start() {
    mark = document.getElementById('wordmark');
    if (!mark) return;
    var tries = 0;
    (function wait() {
      if ((mark.textContent || '').trim()) {
        setupCanvas();
        rebuild();
        window.addEventListener('resize', function () { size(); lastText = ''; rebuild(); }, { passive: true });
        window.addEventListener('pointermove', function (e) {
          pointer.x = e.clientX * DPR; pointer.y = e.clientY * DPR; pointer.on = true;
        }, { passive: true });
        window.addEventListener('pointerleave', function () { pointer.on = false; }, { passive: true });
        window.addEventListener('pointerdown', function (e) {
          pointer.x = e.clientX * DPR; pointer.y = e.clientY * DPR; pointer.on = true;
        }, { passive: true });
        window.addEventListener('scroll', onScroll, { passive: true });
        new MutationObserver(function () { setTimeout(rebuild, 60); })
          .observe(mark, { childList: true, subtree: true, characterData: true });
        setInterval(function () {
          if (state !== 'holding' || hidden) return;
          pulse(window.innerWidth * (0.25 + Math.random() * 0.5), markCyCss(), 130, 26);
        }, CYCLE);
        return;
      }
      if (tries++ > 60) return;
      setTimeout(wait, 100);
    })();
  }

  function markCyCss() {
    var b = mark.getBoundingClientRect();
    return b.top + b.height / 2;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
