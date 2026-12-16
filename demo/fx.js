/* Noticed — proximity lift for the display word only.
   Nothing else on the page changes: no new sections, no split body copy, no drag,
   no drop-and-stay. A letter near the pointer lifts straight up, further the closer
   the pointer is, floats while the pointer stays, and settles back when it leaves.
   Motion is an exponential damp with no velocity term, lambda 4, frame delta
   clamped at 50 ms, with a distance falloff from the pointer. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LAMBDA = 4;          /* their pointer response constant */
  var MAX_DT = 0.05;       /* their frame clamp */
  var NEAR = 10;           /* px: full lift inside this */
  var FAR = 58;            /* px: no lift beyond this, about two letter widths on a phone */
  var LIFT = 0.50;         /* of the font size */
  var SCALE = 0.12;
  var TILT = 3.0;          /* degrees, toward the side the pointer is on */

  var wm = document.getElementById('wordmark');
  if (!wm) return;

  var letters = [];
  var pointer = null;
  var raf = 0, last = 0, fontSize = 64;

  function smoothstep(a, b, x) {
    if (x <= a) return 0;
    if (x >= b) return 1;
    var t = (x - a) / (b - a);
    return t * t * (3 - 2 * t);
  }

  function measure() {
    var cs = window.getComputedStyle(wm);
    fontSize = parseFloat(cs.fontSize) || 64;
    letters = [].map.call(wm.querySelectorAll('span'), function (el) {
      el.style.willChange = 'transform, filter';
      return { el: el, x: 0, y: 0, y2: 0, s: 1, r: 0 };
    });
    cacheRects();
  }

  function cacheRects() {
    for (var i = 0; i < letters.length; i++) {
      var r = letters[i].el.getBoundingClientRect();
      letters[i].x = r.left + r.width / 2;
      letters[i].y = r.top + r.height / 2;
      letters[i].w = r.width || 1;
    }
  }

  function frame(now) {
    var dt = last ? Math.min(MAX_DT, (now - last) / 1000) : 0.016;
    last = now;
    var k = 1 - Math.exp(-LAMBDA * dt);
    var busy = false;
    var maxLift = fontSize * LIFT;

    for (var i = 0; i < letters.length; i++) {
      var L = letters[i];
      var inf = 0, side = 0;
      if (pointer) {
        var dx = pointer.x - L.x, dy = pointer.y - L.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        inf = 1 - smoothstep(NEAR, FAR, d);
        side = Math.max(-1, Math.min(1, dx / (L.w * 1.6)));
      }
      var ty = -maxLift * inf, ts = 1 + SCALE * inf, tr = TILT * inf * side;

      L.y2 += (ty - L.y2) * k;
      L.s += (ts - L.s) * k;
      L.r += (tr - L.r) * k;

      if (Math.abs(ty - L.y2) > 0.05 || Math.abs(ts - L.s) > 0.0005 || Math.abs(tr - L.r) > 0.02) busy = true;

      var lift = L.y2;
      L.el.style.transform = lift === 0 && L.s === 1 && L.r === 0 ? '' :
        'translate3d(0,' + lift.toFixed(2) + 'px,0) scale(' + L.s.toFixed(4) + ') rotate(' + L.r.toFixed(2) + 'deg)';
      var glow = Math.max(0, Math.min(1, -lift / (maxLift || 1)));
      L.el.style.filter = glow > 0.02 ?
        'drop-shadow(0 ' + (6 + 10 * glow).toFixed(1) + 'px ' + (8 + 8 * glow).toFixed(1) + 'px rgba(0,0,0,' + (0.35 * glow).toFixed(2) + ')) ' +
        'drop-shadow(0 0 ' + (12 + 16 * glow).toFixed(1) + 'px rgba(255,74,28,' + (0.45 * glow).toFixed(2) + '))' : '';
    }

    if (busy || pointer) { raf = requestAnimationFrame(frame); }
    else { raf = 0; last = 0; }
  }

  function kick() {
    if (reduce) return;
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  }

  function onMove(e) {
    if (e.pointerType === 'touch' && e.type === 'pointerup') { pointer = null; kick(); return; }
    pointer = { x: e.clientX, y: e.clientY };
    kick();
  }

  function clear() { pointer = null; kick(); }

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onMove, { passive: true });
  window.addEventListener('pointerup', onMove, { passive: true });
  window.addEventListener('pointercancel', clear, { passive: true });
  document.addEventListener('mouseleave', clear);
  window.addEventListener('blur', clear);
  window.addEventListener('scroll', function () { cacheRects(); kick(); }, { passive: true });
  window.addEventListener('resize', function () { measure(); kick(); });

  /* the site redraws the word on every chapter change: re-measure then */
  var pending = 0;
  new MutationObserver(function () {
    clearTimeout(pending);
    pending = setTimeout(function () { measure(); kick(); }, 40);
  }).observe(wm, { childList: true });

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); });
  setTimeout(function () { measure(); kick(); }, 600);
  setTimeout(cacheRects, 2000);
})();
