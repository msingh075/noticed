/* Noticed / flicker preview.
 *
 * The chapter text decodes: each word flickers through random digits and
 * symbols, then locks into its real letters, one word after another. This is
 * version A of wordmock/a.html, run on the chapter text only.
 *
 * Kept from A: the glyph set, the deterministic tick (the same tick always
 * yields the same glyphs), the box frozen at the real word's width, dim glyphs
 * while scrambling and ink when locked.
 *
 * Changed for a page: a whole block settles in about half a second at every
 * width, and the chapter drives the run. No replay button.
 *
 * Runs on: the chapter headline, the paragraph, the list lines and the small
 * labels. Not on the numeral, not on the chapter word, not on the hero, the
 * nav or the rail.
 */
(function () {
  'use strict';

  var GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ#$%&@*+=/<>';

  /* One block settles in about half a second: the last word starts at
     BUDGET - DUR, so a short label gets a wide stagger and a long paragraph a
     tight wave, and neither runs past the budget. The same numbers at every
     width, so a phone and a laptop run the same timing. */
  var BUDGET = 480;      /* ms from the first word to the last lock */
  var DUR = 170;         /* ms each word flickers before it locks */
  var MIN_STAG = 8;      /* ms between one word starting and the next */
  var MAX_STAG = 46;
  var TICK = 26;         /* ms between glyph changes inside one word */

  /* A chapter that flips the page from dark to light (or back) repaints the
     background over .6s while the text takes its new colour at once, so for
     the first moment the words sit close to the background. The live page
     hides that by fading the text in; the decode waits it out instead, and
     starts where the site's own text would start arriving. */
  var TONE_DELAY = 320;

  var SEL = '.role, .lead, .work, .team, .label, .did > li, .projects .act, .projects .tag';
  var PANELS = ['pLeft', 'pRight'];

  var units = [];        /* live word boxes for the chapter on screen */
  var touched = [];      /* elements we wrapped, and their plain text */
  var raf = null;
  var t0 = 0;
  var endAt = 0;
  var fontsReady = false;
  var waitTimer = null;
  var lastTone = null;
  var run = 0;

  function reduce() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* deterministic noise, from A */
  function hash(n) {
    n = (n ^ 61) ^ (n >>> 16);
    n = n + (n << 3);
    n = n ^ (n >>> 4);
    n = Math.imul(n, 0x27d4eb2d);
    n = n ^ (n >>> 15);
    return n >>> 0;
  }
  function glyph(seed) {
    return GLYPHS.charAt(seed % GLYPHS.length);
  }
  function scramble(text, idx, tick) {
    var out = '', k, ch;
    for (k = 0; k < text.length; k++) {
      ch = text.charAt(k);
      out += (ch === ' ') ? ' ' : glyph(hash(idx * 7919 + tick * 104729 + k * 31));
    }
    return out;
  }

  /* the panel is a live region; keep the glyphs out of it and hand it back
     when the words have locked */
  function setLive(on) {
    var pL = document.getElementById('pLeft');
    if (!pL) return;
    pL.setAttribute('aria-live', on ? 'polite' : 'off');
  }

  function stop() {
    if (raf !== null) {
      cancelAnimationFrame(raf);
      raf = null;
    }
  }

  /* plain text back, for a resize or a rebuild */
  function unwrap() {
    var i;
    for (i = 0; i < touched.length; i++) touched[i].el.textContent = touched[i].text;
    touched = [];
    units = [];
    endAt = 0;
  }

  function paint(t) {
    var i, u, local, tk;
    for (i = 0; i < units.length; i++) {
      u = units[i];
      local = t - u.start;
      if (local < 0) {
        if (u.mode !== 'pre') {
          u.el.textContent = u.text;
          u.el.className = 'fx-u';
          u.el.style.visibility = 'hidden';
          u.mode = 'pre';
          u.tick = -1;
        }
      } else if (local < DUR) {
        tk = Math.floor(local / TICK);
        if (u.mode === 'pre') u.el.style.visibility = '';
        if (u.mode !== 'run' || u.tick !== tk) {
          u.el.textContent = scramble(u.text, u.idx, tk);
          u.el.className = 'fx-u fx-s';
          u.mode = 'run';
          u.tick = tk;
        }
      } else if (u.mode !== 'lock') {
        u.el.textContent = u.text;
        u.el.className = 'fx-u';
        u.el.style.visibility = '';
        u.mode = 'lock';
        u.tick = -1;
      }
    }
  }

  /* When the last word locks, hand the real text back. The boxes were only
     there to hold the width still while the glyphs changed; with them gone the
     settled page is the live page, glyph for glyph. */
  function settle() {
    stop();
    unwrap();
    setLive(true);
  }

  function loop(now) {
    if (t0 === null) t0 = now;
    var t = now - t0;
    paint(t);
    if (t >= endAt) {
      settle();
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function play() {
    stop();
    t0 = null;
    raf = requestAnimationFrame(loop);
  }

  /* Wrap one element's words. Every word goes in an inline-block frozen at
     the width it has right now, and the real spaces stay as text between
     them, so the line breaks and the positions are the ones the browser had
     before we touched it and the glyphs cannot move them. */
  function wrap(el, from) {
    var text = el.textContent;
    if (!/\S/.test(text)) return from;

    var parts = text.split(/(\s+)/);
    var frag = document.createDocumentFragment();
    var spans = [];
    var i, p, s;

    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      if (p === '') continue;
      if (/^\s+$/.test(p)) {
        frag.appendChild(document.createTextNode(p));
        continue;
      }
      s = document.createElement('span');
      s.className = 'fx-u';
      s.textContent = p;
      frag.appendChild(s);
      spans.push(s);
    }
    if (!spans.length) return from;

    el.textContent = '';
    el.appendChild(frag);
    touched.push({ el: el, text: text });

    /* one layout, then every width in it */
    var widths = [];
    for (i = 0; i < spans.length; i++) widths.push(spans[i].getBoundingClientRect().width);

    var stag = spans.length > 1
      ? Math.max(MIN_STAG, Math.min(MAX_STAG, (BUDGET - DUR) / (spans.length - 1)))
      : 0;

    for (i = 0; i < spans.length; i++) {
      spans[i].style.width = widths[i] + 'px';
      spans[i].style.visibility = 'hidden';
      units.push({
        el: spans[i],
        text: spans[i].textContent,
        idx: from + i,
        start: i * stag,
        mode: 'pre',
        tick: -1
      });
    }
    return from + spans.length;
  }

  /* The hero holds the chapter panels at opacity 0 until the page is
     scrolled past it, so a decode started then would run where nobody can
     see it. Wait for the panels to be on screen, then decode. */
  function panelsOnScreen() {
    if (document.body.classList.contains('wordscreen')) return false;
    var pL = document.getElementById('pLeft');
    if (!pL) return true;
    return parseFloat(getComputedStyle(pL).opacity) >= 0.999;
  }

  function waitForPanels() {
    if (waitTimer) return;
    var tries = 0;
    waitTimer = setInterval(function () {
      tries++;
      if (panelsOnScreen() || tries > 30) {
        clearInterval(waitTimer);
        waitTimer = null;
        build();
      }
    }, 60);
  }

  function build() {
    /* already wrapped for this chapter (a second call for the same chapter):
       the boxes on screen are the ones we want, so leave them, and leave the
       run that is using them, alone */
    var r;
    for (r = 0; r < PANELS.length; r++) {
      var panel = document.getElementById(PANELS[r]);
      if (panel && panel.querySelector('.fx-u')) return;
    }

    stop();
    units = [];
    touched = [];
    endAt = 0;

    /* reduced motion: the text is already settled, leave the page alone */
    if (reduce()) {
      setLive(true);
      return;
    }
    if (!fontsReady) return;
    if (!panelsOnScreen()) {
      waitForPanels();
      return;
    }

    var els = [], i;
    for (r = 0; r < PANELS.length; r++) {
      var root = document.getElementById(PANELS[r]);
      if (!root) continue;
      var found = root.querySelectorAll(SEL);
      for (i = 0; i < found.length; i++) {
        /* leaf text only: a word box inside a word box would fight itself,
           and nothing on this screen (a phone hides the meta line) */
        if (found[i].querySelector('*')) continue;
        if (!found[i].getClientRects().length) continue;
        els.push(found[i]);
      }
    }

    var idx = 0;
    for (i = 0; i < els.length; i++) idx = wrap(els[i], idx);
    if (!units.length) return;

    for (i = 0; i < units.length; i++) {
      if (units[i].start + DUR > endAt) endAt = units[i].start + DUR;
    }

    var q = /[?&]t=(\d+)/.exec(location.search);
    if (q) {                 /* a still of one moment, for the capture */
      stop();
      paint(Number(q[1]));
      return;
    }

    /* the words are in their boxes and hidden; start them, later if the page
       is still changing tone under them */
    var tone = document.body.getAttribute('data-tone');
    var flipped = lastTone !== null && lastTone !== tone;
    lastTone = tone;
    var mine = ++run;
    if (flipped) {
      setTimeout(function () {
        if (mine !== run) return;      /* another chapter arrived meanwhile */
        setLive(false);
        play();
      }, TONE_DELAY);
    } else {
      setLive(false);
      play();
    }
  }

  function schedule() {
    if (schedule.pending) return;
    schedule.pending = true;
    requestAnimationFrame(function () {
      schedule.pending = false;
      build();
    });
  }

  /* the engine rewrites both panels for every chapter, so a new chapter is a
     new set of child nodes on the panels */
  function watch() {
    var targets = [], r, root;
    for (r = 0; r < PANELS.length; r++) {
      root = document.getElementById(PANELS[r]);
      if (root) targets.push(root);
    }
    if (!targets.length) return;
    var mo = new MutationObserver(schedule);
    for (r = 0; r < targets.length; r++) mo.observe(targets[r], { childList: true });
  }

  /* a frozen width is only right for the font size it was measured at */
  var rt = null;
  window.addEventListener('resize', function () {
    if (rt) clearTimeout(rt);
    rt = setTimeout(function () {
      stop();
      unwrap();
      setLive(true);
    }, 120);
  });

  /* test seam: seek to a moment of the decode, or replay the chapter on screen */
  window.__flicker = {
    seek: function (ms) { stop(); paint(Number(ms) || 0); },
    replay: function () { stop(); unwrap(); build(); },
    settle: settle,
    get state() {
      var i, last = 0;
      for (i = 0; i < units.length; i++) {
        if (units[i].start + DUR > last) last = units[i].start + DUR;
      }
      return { words: units.length, endAt: last, running: raf !== null };
    }
  };

  /* the widths are only right once the real faces are in, so measure after
     they load and re-measure if a run had already started on fallbacks */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      fontsReady = true;
      stop();
      unwrap();
      build();
    });
  } else {
    fontsReady = true;
  }

  watch();
  /* the first chapter is written by the engine on DOMContentLoaded; the
     observer catches it. If the engine has already run, build once now. */
  if (document.getElementById('pLeft') && document.getElementById('pLeft').children.length) build();
})();
