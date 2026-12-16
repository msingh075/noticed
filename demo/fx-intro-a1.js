/* Noticed — motion layer for the live page. Additive: the page's own markup, copy,
   type and colours stay as they are. This adds:
   1. draggable display letters: only the big chapter word moves, and a letter you
      drop stays where you drop it (double tap the word puts them back)
   2. every text block arriving as scrambled glyphs that resolve, and re-scrambling
      briefly on hover; body copy is restored to plain text at rest, so it never
      stays split and never moves
   3. an about-us intro page for the first chapter, built around his six questions
   Loaded after site.js. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=/<>[]{}';
  var DEVA = '\u0915\u0916\u0917\u0918\u091a\u091b\u091c\u091d\u091f\u0920\u0921\u0922\u0924\u0925\u0926\u0927\u0928\u092a\u092b\u092c\u092d\u092e\u092f\u0930\u0932\u0935\u0936\u0937\u0938\u0939\u093e\u093f\u0940\u0941\u0942\u0943\u0947\u0948\u094b\u094c\u094d\u0902\u0901\u0966\u0967\u0968\u0969\u096a\u096b\u096c\u096d\u096e\u096f';
  var pick = function (s) { return s[(Math.random() * s.length) | 0]; };
  var glyph = function () { return Math.random() < 0.74 ? pick(LATIN) : pick(DEVA); };

  /* ------------------------------------------------------------------ *
   * 1. display letters: draggable, and they stay where they are dropped
   * ------------------------------------------------------------------ */
  var wm = document.getElementById('wordmark');
  var drag = null, lastTap = 0;
  var playable = [];

  function resetWord() {
    for (var p = 0; p < playable.length; p++) {
      var ls = playable[p].querySelectorAll('.fxd, i');
      for (var i = 0; i < ls.length; i++) {
        ls[i].style.transform = '';
        ls[i].style.zIndex = '';
        ls[i].classList.remove('fx-dropped');
      }
    }
  }

  function wireDrag(wm, sel) {
    if (!wm || wm.__fxWired) return;
    wm.__fxWired = true;
    wm.classList.add('fx-playable');
    playable.push(wm);
    if (sel !== 'i') wm.classList.add('fx-zone');

    wm.addEventListener('pointerdown', function (e) {
      var el = e.target.closest ? e.target.closest(sel) : null;
      if (!el || !wm.contains(el)) return;
      e.preventDefault();
      var m = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(el.style.transform || '');
      drag = { el: el, x: e.clientX, y: e.clientY, ox: m ? parseFloat(m[1]) : 0, oy: m ? parseFloat(m[2]) : 0, moved: false };
      el.classList.add('fx-lift');
      el.style.zIndex = 12;
      try { wm.setPointerCapture(e.pointerId); } catch (err) {}
    });

    wm.addEventListener('pointermove', function (e) {
      if (!drag) return;
      e.preventDefault();
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      var x = drag.ox + dx, y = drag.oy + dy;
      drag.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + (x * 0.12).toFixed(1) + 'deg)';
    });

    var drop = function () {
      if (!drag) return;
      drag.el.classList.remove('fx-lift');
      if (drag.moved) {
        drag.el.classList.add('fx-dropped');
        lastTap = 0;
      } else {
        /* a tap, not a drag: two quick taps on the word put every letter back */
        var now = Date.now();
        if (now - lastTap < 400) resetWord();
        lastTap = now;
      }
      drag = null;
    };
    wm.addEventListener('pointerup', drop);
    wm.addEventListener('pointercancel', drop);
  }

  function wireWord() {
    wireDrag(wm, 'i');
    wireDrag(document.getElementById('fxIntro'), '.fxd');
  }

  /* ------------------------------------------------------------------ *
   * 2. scramble: text arrives as glyphs, resolves, and is put back plain
   * ------------------------------------------------------------------ */
  var SKIP = /^(A|BUTTON|INPUT|TEXTAREA|SELECT|SUMMARY|LABEL)$/;

  function drawsALine(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP.test(el.tagName)) return true;
    var cs = window.getComputedStyle(el);
    if (cs.textDecorationLine && cs.textDecorationLine !== 'none') return true;
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
    var b = ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'];
    for (var i = 0; i < b.length; i++) if (parseFloat(cs[b[i]]) > 0) return true;
    return false;
  }

  function splitText(root, chars) {
    var walk = function (node) {
      var kids = [].slice.call(node.childNodes);
      for (var i = 0; i < kids.length; i++) {
        var n = kids[i];
        if (n.nodeType === 3) {
          var text = n.nodeValue;
          if (!text || !text.replace(/\s/g, '')) continue;
          var blocked = false;
          for (var up = n.parentNode; up; up = up.parentNode) {
            if (up === root || root.contains(up)) { if (drawsALine(up)) { blocked = true; break; } }
            if (up === document.body) break;
          }
          if (blocked) continue;
          var frag = document.createDocumentFragment();
          var parts = text.split(/(\s+)/);
          for (var p = 0; p < parts.length; p++) {
            var part = parts[p];
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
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
        } else if (n.nodeType === 1 && !/fxn-/.test(n.className)) {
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

  /* scramble a block, then hand the block back exactly as it was */
  function scrambleBlock(el, onDone) {
    if (reduce || el.__fxBusy) { if (onDone) onDone(); return; }
    el.__fxBusy = true;
    el.__fxSelf = (el.__fxSelf || 0) + 1;
    var pristine = el.__fxPristine;
    if (pristine == null) { pristine = el.innerHTML; el.__fxPristine = pristine; }
    el.innerHTML = pristine;
    var chars = [];
    splitText(el, chars);
    if (!chars.length) { el.__fxBusy = false; if (onDone) onDone(); return; }
    for (var i = 0; i < chars.length; i++) chars[i].textContent = glyph();
    fixWidths(chars);
    var n = chars.length;
    var stagger = Math.min(13, 620 / n), span = 190;
    var seeds = [];
    for (var j = 0; j < n; j++) seeds.push(Math.random());
    var t0 = performance.now(), end = stagger * n + span + 90;
    var step = function (now) {
      var t = now - t0;
      for (var k = 0; k < n; k++) {
        var c = chars[k], at = k * stagger + seeds[k] * 100, real = c.getAttribute('data-ch');
        if (t >= at + span) { if (c.textContent !== real) c.textContent = real; }
        else if (t >= at) { c.textContent = glyph(); }
      }
      if (t < end) requestAnimationFrame(step);
      else {
        if (el.querySelector && el.querySelector('.fx-dropped')) { el.__fxBusy = false; if (onDone) onDone(); return; }
        el.__fxSelf = (el.__fxSelf || 0) + 1;
        el.innerHTML = pristine;
        el.__fxBusy = false;
        if (onDone) onDone();
      }
    };
    requestAnimationFrame(step);
  }

  var BODY_TARGETS = ['#pLeft', '#pRight', '#pills', '#fxIntro'];
  var watched = [];

  function dressBody(el, hover) {
    if (!el || drawsALine(el)) return;
    el.__fxPristine = el.innerHTML;
    scrambleBlock(el);
    if (hover === false) return;
    if (!el.__fxHover) {
      el.__fxHover = true;
      el.addEventListener('pointerenter', function () {
        if (el.__fxBusy) return;
        scrambleBlock(el);
      });
    }
  }

  function watch(el) {
    if (!el || el.__fxWatch) return;
    el.__fxWatch = true;
    var timer = null;
    var obs = new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (el.__fxSelf) { el.__fxSelf = 0; return; }
        if (el.__fxBusy) return;
        el.__fxPristine = el.innerHTML;
        scrambleBlock(el);
      }, 120);
    });
    obs.observe(el, { childList: true, subtree: true, characterData: true });
    watched.push(obs);
  }

  /* ------------------------------------------------------------------ *
   * 3. the intro page: his six questions, with real numbers behind them
   * ------------------------------------------------------------------ */
  var INTRO = [
    ['Who are we',
      'A small team building the record of work that nobody taught us to keep. Not a job board, and not another resume template.'],
    ['What are we',
      'A private record of your work, turned into a score a hiring manager can open.'],
    ['What we do',
      'You write the line in your own words. We keep it, and hand it back when it counts, with the entry it came from under every line we write for you.'],
    ['How we do',
      'One line a day, in a minute, or a 30 second voice note. No forms, no templates, and nothing to rebuild at the end of the year.'],
    ['Why do we exist',
      'The degrees are not the problem. Nobody keeps the proof of what they did with them.'],
    ['How we are solving it',
      'By making the proof exist before it is needed, and keeping it with you. The employer sets the task, you keep the record of it, and the score stays yours to hand over.']
  ];

  var NUMBERS = [
    ['1.09 crore', 'students finish Indian higher education in a year', 'AISHE 2023-24'],
    ['11.2%', 'graduate unemployment, against 3.1% nationally', 'PLFS Annual Report 2025'],
    ['2 in 3', 'unemployed 20 to 29 year olds hold a degree', 'State of Working India 2026']
  ];

  var NOTTHIS = ['Not a job board', 'Not a resume template', 'No placement fee, ever', 'Your employer never gets access'];

  var DOORS = [
    ['Fresher', 'Nothing to show yet. The record starts on day one.'],
    ['Switcher', 'Three years in, and the resume still stops in the same place.']
  ];

  var STEPS = [
    'One line a day, in your own words.',
    'It comes back as a resume point and an answer you can give in an interview.',
    'The work test is the work of the role you are going for, scored, so you hand over a number instead of a claim.'
  ];

  function buildIntro() {
    if (document.getElementById('fxIntro')) return document.getElementById('fxIntro');
    var wrap = document.createElement('section');
    wrap.id = 'fxIntro';
    var letters = 'NOTICED'.split('').map(function (ch) { return '<span class="fxd">' + ch + '</span>'; }).join('');
    var h = '<p class="fx-eyebrow">About us</p>';
    h += '<h1 class="fx-display" aria-label="Noticed">' + letters + '</h1>';
    h += '<p class="fx-tagline">A private record of your work, turned into a score a hiring manager can open.</p>';
    for (var i = 0; i < INTRO.length; i++) {
      h += '<div class="fx-qa"><p class="fx-q">' + INTRO[i][0] + '</p><p class="fx-a">' + INTRO[i][1] + '</p>';
      if (INTRO[i][0] === 'Why do we exist') {
        h += '<ul class="fx-num">';
        for (var n = 0; n < NUMBERS.length; n++) {
          h += '<li><b>' + NUMBERS[n][0] + '</b><span>' + NUMBERS[n][1] + '</span><i>' + NUMBERS[n][2] + '</i></li>';
        }
        h += '</ul>';
      }
      h += '</div>';
    }
    h += '<p class="fx-src">Sources: AISHE 2023-24, Ministry of Education. PLFS Annual Report 2025, MoSPI. State of Working India 2026, Azim Premji University.</p>';

    h += '<p class="fx-eyebrow fx-gap">What this is not</p><ul class="fx-not">';
    for (var k = 0; k < NOTTHIS.length; k++) h += '<li>' + NOTTHIS[k] + '</li>';
    h += '</ul>';

    h += '<p class="fx-eyebrow fx-gap">Two doors</p><ul class="fx-four">';
    for (var d = 0; d < DOORS.length; d++) h += '<li><b>' + DOORS[d][0] + '</b><span>' + DOORS[d][1] + '</span></li>';
    h += '</ul>';

    h += '<p class="fx-eyebrow fx-gap">How it works</p><ol class="fx-steps">';
    for (var t = 0; t < STEPS.length; t++) h += '<li><span>' + STEPS[t] + '</span></li>';
    h += '</ol>';

    h += '<button type="button" class="fx-go" id="fxGo">Start with Fresher</button>';
    wrap.innerHTML = h;
    document.body.appendChild(wrap);
    var go = wrap.querySelector('#fxGo');
    if (go) go.addEventListener('click', function () {
      introVisible(false);
      window.scrollTo({ top: Math.round(window.innerHeight * 1.15), behavior: 'smooth' });
    });
    return wrap;
  }

  function introVisible(on) {
    var el = document.getElementById('fxIntro');
    if (!el) return;
    document.body.classList.toggle('fx-intro-on', on);
    el.classList.toggle('on', on);
  }

  function watchChapter() {
    if (!wm) return;
    var check = function () {
      var word = (wm.textContent || '').replace(/\s+/g, '').toUpperCase();
      introVisible(word === 'NOTICED');
    };
    new MutationObserver(check).observe(wm, { childList: true, subtree: true, characterData: true });
    check();
  }

  /* ------------------------------------------------------------------ */
  function start() {
    var style = document.createElement('style');
    style.textContent = [
      '.fxn-w{display:inline-block;white-space:nowrap}',
      '.fxn-c{display:inline-block}',
      /* the display word is the play area: letters lift, and stay where dropped */
      '#wordmark.fx-playable{touch-action:none;user-select:none;-webkit-user-select:none}',
      '.fx-playable i{display:inline-block;will-change:transform;cursor:grab}',
      '.fx-playable i.fx-lift{transition:none;cursor:grabbing}',
      '.fx-playable i.fx-dropped{z-index:12}',
      '.fx-playable i.fx-dropped{filter:drop-shadow(0 6px 18px rgba(0,0,0,.35))}',
      /* the intro page */
      '#fxIntro{position:fixed;inset:0;z-index:35;overflow-y:auto;-webkit-overflow-scrolling:touch;',
      '  padding:clamp(56px,10vh,96px) clamp(20px,6vw,40px) 72px;background:var(--bg,#0b0b0c);color:var(--ink,#ece9e3);',
      '  font-family:var(--sans,"Archivo"),system-ui,sans-serif;display:none}',
      '#fxIntro.on{display:block}',
      'body.fx-intro-on .panel,body.fx-intro-on .cue,body.fx-intro-on #pills,body.fx-intro-on #wordmark{opacity:0!important;pointer-events:none}',
      '.fx-display{touch-action:none;user-select:none;-webkit-user-select:none}',
      '.fx-display .fxd{display:inline-block;will-change:transform;cursor:grab}',
      '.fx-display .fxd.fx-lift{transition:none;cursor:grabbing}',
      '.fx-display .fxd.fx-dropped{filter:drop-shadow(0 8px 22px rgba(0,0,0,.45))}',
      '.fx-eyebrow{font-family:var(--mono,"JetBrains Mono"),monospace;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--line,#ff4a1c);margin:0 0 14px}',
      '.fx-display{font-size:clamp(44px,15vw,72px);line-height:.9;letter-spacing:-.045em;font-weight:800;margin:0 0 10px;touch-action:none}',
      '.fx-tagline{font-size:17px;line-height:1.3;margin:0 0 34px;color:var(--dim,#ece9e380)}',
      '.fx-qa{margin:0 0 24px;padding-top:16px;border-top:1px solid rgba(236,233,227,.14)}',
      '.fx-q{font-family:var(--mono,"JetBrains Mono"),monospace;font-size:12px;letter-spacing:.1em;text-transform:uppercase;margin:0 0 8px;color:var(--dim,#ece9e380)}',
      '.fx-a{font-size:17px;line-height:1.35;margin:0}',
      '.fx-src{font-family:var(--mono,"JetBrains Mono"),monospace;font-size:11px;line-height:1.6;color:var(--dim,#ece9e380);margin:6px 0 34px}',
      '.fx-gap{margin-top:8px}',
      '.fx-four{list-style:none;margin:0;padding:0}',
      '.fx-four li{padding:14px 0;border-top:1px solid rgba(236,233,227,.14)}',
      '.fx-four b{display:block;font-size:19px;letter-spacing:-.02em}',
      '.fx-four span{display:block;font-size:14px;line-height:1.4;color:var(--dim,#ece9e380);margin-top:4px}',
      '.fx-num{list-style:none;margin:16px 0 0;padding:0}',
      '.fx-num li{padding:12px 0;border-top:1px solid rgba(236,233,227,.14)}',
      '.fx-num b{display:block;font-size:30px;line-height:1;letter-spacing:-.03em;font-weight:800;color:var(--line,#ff4a1c)}',
      '.fx-num span{display:block;font-size:15px;line-height:1.35;margin-top:6px}',
      '.fx-num i{display:block;font-family:var(--mono,"JetBrains Mono"),monospace;font-style:normal;font-size:11px;color:var(--dim,#ece9e380);margin-top:6px}',
      '.fx-not{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}',
      '.fx-not li{font-family:var(--mono,"JetBrains Mono"),monospace;font-size:11px;letter-spacing:.04em;text-transform:uppercase;',
      '  padding:8px 12px;border:1px solid rgba(236,233,227,.2);border-radius:999px;color:var(--dim,#ece9e380)}',
      '.fx-steps{list-style:none;margin:0;padding:0;counter-reset:fx}',
      '.fx-steps li{counter-increment:fx;padding:12px 0 12px 34px;position:relative;border-top:1px solid rgba(236,233,227,.14);font-size:16px;line-height:1.35}',
      '.fx-steps li:before{content:counter(fx);position:absolute;left:0;top:13px;font-family:var(--mono,"JetBrains Mono"),monospace;font-size:11px;color:var(--line,#ff4a1c)}',
      '.fx-go{margin:28px 0 0;padding:15px 22px;border-radius:999px;border:1px solid var(--line,#ff4a1c);',
      '  background:transparent;color:var(--ink,#ece9e3);font-family:inherit;font-size:15px;font-weight:600;letter-spacing:-.01em}',
      '.fx-go:active{background:var(--line,#ff4a1c);color:#0b0b0c}'
    ].join('');
    document.head.appendChild(style);

    var intro = buildIntro();
    dressBody(intro, false);
    watch(intro);
    introVisible(false);
    watchChapter();

    for (var i = 0; i < BODY_TARGETS.length - 1; i++) {
      var el = document.querySelector(BODY_TARGETS[i]);
      if (el) { dressBody(el); watch(el); }
    }
    wireWord();
    var wmo = new MutationObserver(function () { wireWord(); resetWord(); });
    if (wm) wmo.observe(wm, { childList: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
