/* Noticed — the classic text-scramble decode, added to the page and nothing else.
   Every block of a section's text arrives as random characters in the real glyphs'
   own widths, then resolves left to right, digits last, all inside about 700 ms.
   Once a section has decoded it never replays. At rest the markup is exactly the
   page's own: real text, selectable, copyable, readable by assistive tech. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  var GLYPHS = '!<>-_\\/[]{}=+*^?#';
  var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' + GLYPHS;
  var DIGITS = '0123456789';
  var TOTAL = 700;          /* ms, the whole decode */
  var FRONT_AT = 0.45;      /* nothing resolves before this share of the decode */
  var BODY_DELAY = 260;     /* body starts after the heading and labels */

  var done = {};            /* chapter index -> true, once per session */
  var widths = {};          /* cached glyph widths */

  function rnd(s) { return s[(Math.random() * s.length) | 0]; }
  function isDigit(c) { return c >= '0' && c <= '9'; }
  function isWordChar(c) { return /[0-9A-Za-z\u0900-\u097F]/.test(c); }

  function skipEl(el) {
    if (!el || el.nodeType !== 1) return true;
    var tag = el.tagName;
    if (/^(A|BUTTON|INPUT|TEXTAREA|SELECT|BR|IMG|SVG|CANVAS)$/.test(tag)) return true;
    var cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    return false;
  }

  function widthOf(ch, cs) {
    var key = ch + '|' + cs.fontSize + '|' + cs.fontWeight + '|' + cs.fontFamily + '|' + cs.fontStretch;
    if (widths[key] != null) return widths[key];
    var probe = document.createElement('span');
    probe.textContent = ch;
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;white-space:pre;display:inline-block;' +
      'font:' + cs.font + ';letter-spacing:' + cs.letterSpacing + ';';
    document.body.appendChild(probe);
    var w = probe.getBoundingClientRect().width;
    document.body.removeChild(probe);
    widths[key] = w;
    return w;
  }

  /* Split one block into per-character spans with the real glyph's width, in the
     page's own order, and return the list of characters to animate. */
  function split(el) {
    var cs = window.getComputedStyle(el);
    var chars = [];
    var walk = function (node) {
      var kids = [].slice.call(node.childNodes);
      for (var i = 0; i < kids.length; i++) {
        var n = kids[i];
        if (n.nodeType === 3) {
          var text = n.nodeValue;
          if (!text) continue;
          var frag = document.createDocumentFragment();
          for (var c = 0; c < text.length; c++) {
            var ch = text.charAt(c);
            if (!isWordChar(ch)) { frag.appendChild(document.createTextNode(ch)); continue; }
            var s = document.createElement('span');
            s.className = 'fxs-c';
            s.style.display = 'inline-block';
            s.style.width = widthOf(ch, cs).toFixed(2) + 'px';
            s.textContent = ch;
            s.setAttribute('data-ch', ch);
            frag.appendChild(s);
            chars.push(s);
          }
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.className !== 'fxs-c' && !skipEl(n)) {
          walk(n);
        }
      }
    };
    walk(el);
    return chars;
  }

  /* Left to right, digits last, each settling a beat after its neighbour. */
  function plan(chars, startAt) {
    var letters = [], digits = [];
    for (var i = 0; i < chars.length; i++) {
      (isDigit(chars[i].getAttribute('data-ch')) ? digits : letters).push(chars[i]);
    }
    var order = letters.concat(digits);
    var n = order.length || 1;
    var span = TOTAL * (1 - FRONT_AT);
    for (var k = 0; k < order.length; k++) {
      order[k].__at = startAt + TOTAL * FRONT_AT + (span * k) / n;
    }
    return order;
  }

  function decode(el, startAt) {
    if (!el || !el.textContent || !el.textContent.replace(/\s/g, '')) return 0;
    var pristine = el.innerHTML;
    var real = el.textContent;
    var holder = document.createElement('span');
    holder.className = 'fxs-a';
    holder.setAttribute('aria-hidden', 'true');
    while (el.firstChild) holder.appendChild(el.firstChild);
    var sr = document.createElement('span');
    sr.className = 'fxs-sr';
    sr.textContent = real;
    el.appendChild(sr);
    el.appendChild(holder);

    var chars = split(holder);
    if (!chars.length) { el.innerHTML = pristine; return 0; }
    var order = plan(chars, startAt);
    var t0 = performance.now();
    var last = startAt + TOTAL + 30;

    var step = function (now) {
      var t = now - t0;
      for (var i = 0; i < order.length; i++) {
        var c = order[i], realCh = c.getAttribute('data-ch');
        if (t >= c.__at) {
          if (c.textContent !== realCh) c.textContent = realCh;
        } else {
          c.textContent = isDigit(realCh) ? rnd(DIGITS) : rnd(LETTERS);
        }
      }
      if (t < last) requestAnimationFrame(step);
      else el.innerHTML = pristine;   /* back to the page's own markup, untouched */
    };
    requestAnimationFrame(step);
    return TOTAL;
  }

  function blocks(section) {
    var out = [];
    var all = section.querySelectorAll('p,li,h1,h2,h3,span,b,div');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (skipEl(el)) continue;
      if (el.querySelector('p,li,h1,h2,h3')) continue;         /* leaves only */
      if (!el.textContent || !el.textContent.replace(/\s/g, '')) continue;
      if (el.closest('.rail,nav,button,a')) continue;
      out.push(el);
    }
    return out;
  }

  function tierOf(el) {
    var cls = (el.className || '') + ' ' + (el.parentNode && el.parentNode.className || '');
    if (/label|numeral|role|lead|tag|eyebrow|meta|team/.test(cls)) return 0;
    if (/^H[1-3]$/.test(el.tagName)) return 0;
    return 1;
  }

  function run(section, key) {
    if (!section) return;
    var now = (section.textContent || '').replace(/\s+/g, ' ').trim();
    if (done[key] === now) return;     /* same words: never a second pass */
    done[key] = now;
    var list = blocks(section);
    var first = true;
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.__fxs) continue;
      el.__fxs = true;
      decode(el, tierOf(el) === 0 ? 0 : BODY_DELAY);
      first = false;
    }
  }

  function keyFor() {
    var wm = document.getElementById('wordmark');
    return (wm ? (wm.textContent || '').replace(/\s+/g, '') : 'x') || 'x';
  }

  function start() {
    var style = document.createElement('style');
    style.textContent =
      '.fxs-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
      '.fxs-c{display:inline-block;white-space:pre}';
    document.head.appendChild(style);

    var pL = document.getElementById('pLeft');
    var pR = document.getElementById('pRight');
    var intro = document.getElementById('view-home') || document.body;

    var fire = function () {
      var key = keyFor();
      run(pL, key + ':L');
      run(pR, key + ':R');
    };

    fire();
    var t = 0;
    [pL, pR].forEach(function (el) {
      if (!el) return;
      new MutationObserver(function () {
        clearTimeout(t);
        t = setTimeout(fire, 30);
      }).observe(el, { childList: true });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
