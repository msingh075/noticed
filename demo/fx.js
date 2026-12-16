/* Noticed — motion layer for the live page. Additive only: nothing in the page is
   rewritten, no copy, layout, type or colour changes. Three things are added:
   1. letters pushed away from the finger and sprung back
   2. text blocks arriving as scrambled glyphs that resolve
   3. a soft cross-fade when a chapter flips the page between his two treatments
   Loaded after site.js so the chapter markup it renders gets the same treatment. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=/<>[]{}';
  var DEVA = '\u0915\u0916\u0917\u0918\u091a\u091b\u091c\u091d\u091f\u0920\u0921\u0922\u0924\u0925\u0926\u0927\u0928\u092a\u092b\u092c\u092d\u092e\u092f\u0930\u0932\u0935\u0936\u0937\u0938\u0939\u093e\u093f\u0940\u0941\u0942\u0943\u0947\u0948\u094b\u094c\u094d\u0902\u0901\u0966\u0967\u0968\u0969\u096a\u096b\u096c\u096d\u096e\u096f';
  var pick = function (s) { return s[(Math.random() * s.length) | 0]; };
  var glyph = function () { return Math.random() < 0.74 ? pick(LATIN) : pick(DEVA); };

  var TARGETS = ['#wordmark', '#pLeft', '#pRight', '#pills', '#cue'];
  var letters = [];
  var busy = false;

  /* Anything that draws a line of its own (an underline, a border, a rule painted as a
     background) or that is a control is left as plain text. Splitting it into inline
     blocks breaks the line into segments, which is what put a gap in the "Next: Switcher"
     underline. This is decided per element, not per line of copy. */
  var SKIP_TAGS = /^(A|BUTTON|INPUT|TEXTAREA|SELECT|SUMMARY|LABEL)$/;
  function drawsALine(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS.test(el.tagName)) return true;
    var cs = window.getComputedStyle(el);
    if (cs.textDecorationLine && cs.textDecorationLine !== 'none') return true;
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
    var b = ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'];
    for (var i = 0; i < b.length; i++) if (parseFloat(cs[b[i]]) > 0) return true;
    return false;
  }

  /* ---------- split text nodes into word and letter spans, keeping markup ---------- */
  function splitNode(root, chars) {
    var walk = function (node) {
      var kids = [].slice.call(node.childNodes);
      for (var i = 0; i < kids.length; i++) {
        var n = kids[i];
        if (n.nodeType === 3) {
          var text = n.nodeValue;
          if (!text || !text.replace(/\s/g, '')) continue;
          var blocked = false;
          for (var up = n.parentNode; up; up = up.parentNode) {
            if (drawsALine(up)) { blocked = true; break; }
          }
          if (blocked) continue;
          var frag = document.createDocumentFragment();
          var parts = text.split(/(\s+)/);
          for (var p = 0; p < parts.length; p++) {
            var part = parts[p];
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
            /* leave decorative runs (rules, dashes, dots) as plain text: splitting them
               breaks the line they draw */
            if (!/[0-9A-Za-z\u0900-\u097F]/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
            var w = document.createElement('span');
            w.className = 'fxn-w';
            for (var c = 0; c < part.length; c++) {
              var s = document.createElement('span');
              s.className = 'fxn-c';
              s.textContent = part.charAt(c);
              s.setAttribute('data-ch', part.charAt(c));
              w.appendChild(s);
              chars.push(s);
            }
            frag.appendChild(w);
          }
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && !n.className.match(/fxn-/)) {
          walk(n);
        }
      }
    };
    walk(root);
  }

  function fixWidths(chars) {
    for (var i = 0; i < chars.length; i++) {
      var c = chars[i], cur = c.textContent;
      c.style.width = '';
      if (cur !== c.getAttribute('data-ch')) c.textContent = c.getAttribute('data-ch');
      var w = c.getBoundingClientRect().width;
      c.style.width = w.toFixed(2) + 'px';
      if (c.textContent !== cur) c.textContent = cur;
    }
  }

  /* ---------- effect 2: scrambled arrival ---------- */
  function resolve(chars) {
    if (reduce || !chars.length) {
      for (var k = 0; k < chars.length; k++) chars[k].textContent = chars[k].getAttribute('data-ch');
      return;
    }
    var n = chars.length;
    var stagger = Math.min(13, 640 / n);
    var span = 200;
    var seeds = [];
    for (var i = 0; i < n; i++) seeds.push(Math.random());
    var t0 = performance.now();
    var end = stagger * n + span + 120;
    var step = function (now) {
      var t = now - t0;
      for (var i = 0; i < n; i++) {
        var c = chars[i], at = i * stagger + seeds[i] * 110, real = c.getAttribute('data-ch');
        if (t >= at + span) { if (c.textContent !== real) c.textContent = real; }
        else if (t >= at) { c.textContent = glyph(); }
      }
      if (t < end) requestAnimationFrame(step);
      else for (var j = 0; j < n; j++) if (chars[j].textContent !== chars[j].getAttribute('data-ch')) chars[j].textContent = chars[j].getAttribute('data-ch');
    };
    requestAnimationFrame(step);
  }

  /* ---------- effect 1: letters under the finger ---------- */
  var px = -9999, py = -9999, pt = 0, raf = null, R = 92, R2 = R * R, STRENGTH = 15;

  function measure() {
    letters.length = 0;
    for (var t = 0; t < TARGETS.length; t++) {
      var root = document.querySelector(TARGETS[t]);
      if (!root) continue;
      var cs = root.querySelectorAll('.fxn-c');
      for (var i = 0; i < cs.length; i++) {
        var r = cs[i].getBoundingClientRect();
        if (!r.width || !r.height) continue;
        letters.push({ c: cs[i], x: r.left + r.width / 2, y: r.top + r.height / 2, ox: 0, oy: 0, vx: 0, vy: 0, dirty: false });
      }
    }
  }

  function tick(now) {
    var alive = false, warm = now - pt < 1500;
    for (var i = 0; i < letters.length; i++) {
      var L = letters[i];
      var dx = L.x - px, dy = L.y - py, d2 = dx * dx + dy * dy, tx = 0, ty = 0;
      if (warm && d2 < R2) {
        var d = Math.sqrt(d2) || 0.001, f = 1 - d / R, force = f * f * STRENGTH;
        tx = (dx / d) * force; ty = (dy / d) * force;
      }
      L.vx = (L.vx + (tx - L.ox) * 0.17) * 0.8;
      L.vy = (L.vy + (ty - L.oy) * 0.17) * 0.8;
      L.ox += L.vx; L.oy += L.vy;
      if (Math.abs(L.ox) > 0.08 || Math.abs(L.oy) > 0.08) {
        L.c.style.transform = 'translate3d(' + L.ox.toFixed(1) + 'px,' + L.oy.toFixed(1) + 'px,0) rotate(' + (L.ox * 0.16).toFixed(2) + 'deg)';
        L.dirty = true; alive = true;
      } else if (L.dirty) { L.c.style.transform = ''; L.dirty = false; }
    }
    raf = (alive || warm) ? requestAnimationFrame(tick) : null;
  }

  function pointAt(e) {
    var t = e.touches && e.touches[0] ? e.touches[0] : e;
    if (typeof t.clientX !== 'number') return;
    px = t.clientX; py = t.clientY; pt = performance.now();
    if (!raf && !reduce) raf = requestAnimationFrame(tick);
  }

  /* ---------- run the two effects over whatever the chapter renderer wrote ---------- */
  function dress(root) {
    if (drawsALine(root)) return;
    var fresh = [];
    splitNode(root, fresh);
    if (!fresh.length) return;
    if (!reduce) for (var i = 0; i < fresh.length; i++) fresh[i].textContent = glyph();
    fixWidths(fresh);
    resolve(fresh);
    measure();
  }

  function watch(el) {
    if (!el) return;
    var timer = null;
    var obs = new MutationObserver(function () {
      if (busy) return;
      clearTimeout(timer);
      timer = setTimeout(function () {
        busy = true;
        try { dress(el); } finally { setTimeout(function () { busy = false; }, 60); }
      }, 90);
    });
    obs.observe(el, { childList: true, characterData: true, subtree: true });
  }

  function start() {
    var style = document.createElement('style');
    style.textContent = [
      '.fxn-w{display:inline-block;white-space:nowrap}',
      '.fxn-c{display:inline-block;transform-origin:50% 62%;backface-visibility:hidden;will-change:transform}',
      'body{transition:background-color .55s cubic-bezier(.2,.7,.1,1),color .55s cubic-bezier(.2,.7,.1,1)}',
      'body *{transition:background-color .55s cubic-bezier(.2,.7,.1,1),border-color .55s cubic-bezier(.2,.7,.1,1),color .55s cubic-bezier(.2,.7,.1,1)}'
    ].join('');
    document.head.appendChild(style);

    for (var i = 0; i < TARGETS.length; i++) {
      var el = document.querySelector(TARGETS[i]);
      if (!el) continue;
      watch(el);
      dress(el);
    }
    window.addEventListener('pointermove', pointAt, { passive: true });
    window.addEventListener('touchmove', pointAt, { passive: true });
    var rt = null;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(measure, 200); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
