/* Noticed motion demo — three effects on the Lumen base.
   1. Letters that move under the finger (spring physics, works with touch).
   2. Every text block arrives as scrambled glyphs that resolve into the words.
   3. Each chapter carries its own tone, so the page flips dark to light as you scroll.
   Base template: Lumen by Vantle, MIT licensed. https://github.com/MiddleSugar7000/lumen-saas-landing-page-template
*/
(() => {
  'use strict';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Glyph pools for the scramble: blocky Latin, digits, symbols, and Devanagari
     marks so it reads like a machine decoding rather than a font glitch. */
  const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=/<>[]{}';
  const DEVA = 'कखगघचछजझटठडढतथदधनपफबभमयरलवशषसहािीुूृेैोौ्ंँ०१२३४५६७८९';
  const pick = (s) => s[(Math.random() * s.length) | 0];
  const glyph = () => (Math.random() < 0.74 ? pick(LATIN) : pick(DEVA));

  /* ---------- split text into word and letter spans, keeping inline markup ---------- */
  const blocks = []; // { el, chars }

  function splitNode(el) {
    const chars = [];
    const walk = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          const text = n.textContent;
          if (!text) continue;
          const frag = document.createDocumentFragment();
          for (const part of text.split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
            const w = document.createElement('span');
            w.className = 'w';
            for (const ch of part) {
              const s = document.createElement('span');
              s.className = 'c';
              s.textContent = ch;
              s.dataset.ch = ch;
              w.appendChild(s);
              chars.push(s);
            }
            frag.appendChild(w);
          }
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) {
          walk(n);
        }
      }
    };
    walk(el);
    return chars;
  }

  /* ---------- per-letter widths, so a scramble never reflows the line ---------- */
  function fixWidths(chars) {
    for (const c of chars) {
      const cur = c.textContent;
      c.style.width = '';
      if (cur !== c.dataset.ch) c.textContent = c.dataset.ch;
      const w = c.getBoundingClientRect().width;
      c.style.width = w.toFixed(2) + 'px';
      if (c.textContent !== cur) c.textContent = cur;
    }
  }

  /* ---------- effect 2: scramble in ---------- */
  function scrambleIn(block) {
    if (block.done) return;
    block.done = true;
    const { el, chars } = block;
    const n = chars.length;
    if (!n) return;
    if (reduce) {
      for (const c of chars) c.textContent = c.dataset.ch;
      return;
    }
    const stagger = Math.min(13, 640 / n);
    const span = 200;
    const seeds = chars.map(() => Math.random());
    const t0 = performance.now();
    const end = stagger * n + span + 120;
    el.classList.add('decoding');
    const step = (now) => {
      const t = now - t0;
      for (let i = 0; i < n; i++) {
        const c = chars[i];
        const startAt = i * stagger + seeds[i] * 110;
        if (t >= startAt + span) {
          if (c.textContent !== c.dataset.ch) c.textContent = c.dataset.ch;
        } else if (t >= startAt) {
          c.textContent = glyph();
        }
      }
      if (t < end) requestAnimationFrame(step);
      else {
        for (const c of chars) if (c.textContent !== c.dataset.ch) c.textContent = c.dataset.ch;
        el.classList.remove('decoding');
      }
    };
    requestAnimationFrame(step);
  }

  /* ---------- effect 1: letters pushed away by the pointer ---------- */
  const letters = [];
  let px = -9999, py = -9999, pt = 0, raf = null;
  const R = 78, R2 = R * R, STRENGTH = 15;

  function measureLetters() {
    letters.length = 0;
    const sy = scrollY;
    for (const el of $$('[data-letters]')) {
      for (const c of el.querySelectorAll('.c')) {
        const r = c.getBoundingClientRect();
        if (!r.width) continue;
        letters.push({ c, x: r.left + r.width / 2, y: r.top + sy + r.height / 2, ox: 0, oy: 0, vx: 0, vy: 0, dirty: false });
      }
    }
  }

  function tick(now) {
    const sy = scrollY;
    let alive = false;
    const warm = now - pt < 1500;
    for (const L of letters) {
      const dx = L.x - px;
      const dy = L.y - sy - py;
      const d2 = dx * dx + dy * dy;
      let tx = 0, ty = 0;
      if (warm && d2 < R2) {
        const d = Math.sqrt(d2) || 0.001;
        const f = 1 - d / R;
        const force = f * f * STRENGTH;
        tx = (dx / d) * force;
        ty = (dy / d) * force;
      }
      L.vx = (L.vx + (tx - L.ox) * 0.17) * 0.8;
      L.vy = (L.vy + (ty - L.oy) * 0.17) * 0.8;
      L.ox += L.vx;
      L.oy += L.vy;
      if (Math.abs(L.ox) > 0.08 || Math.abs(L.oy) > 0.08) {
        L.c.style.transform = 'translate3d(' + L.ox.toFixed(1) + 'px,' + L.oy.toFixed(1) + 'px,0) rotate(' + (L.ox * 0.16).toFixed(2) + 'deg)';
        L.dirty = true;
        alive = true;
      } else if (L.dirty) {
        L.c.style.transform = '';
        L.dirty = false;
      }
    }
    raf = alive || warm ? requestAnimationFrame(tick) : null;
  }

  function pointAt(e) {
    const t = e.touches && e.touches[0] ? e.touches[0] : e;
    if (typeof t.clientX !== 'number') return;
    px = t.clientX;
    py = t.clientY;
    pt = performance.now();
    if (!raf && !reduce) raf = requestAnimationFrame(tick);
  }

  /* ---------- effect 3: the page tone follows the chapter in the middle ---------- */
  function initTone() {
    const secs = $$('[data-tone], .hero, .close');
    const chNum = $('#chNum'), chBar = $('#chBar');
    const setTone = (sec) => {
      const tone = sec.dataset.tone || 'dark';
      if (document.documentElement.dataset.tone !== tone) document.documentElement.dataset.tone = tone;
      const id = sec.id || '';
      const num = sec.dataset.num || (id.startsWith('ch-') ? id.slice(3) : '00');
      if (chNum) chNum.textContent = num === '0' ? '00' : num.padStart(2, '0');
    };
    const mid = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setTone(e.target);
    }, { rootMargin: '-50% 0px -50% 0px', threshold: 0 });
    for (const s of secs) if (s.id !== 'ch-0') mid.observe(s);
    if (secs[0]) setTone(secs[0]);

    const bar = document.getElementById('chapterbar');
    const progress = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      if (chBar) chBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (bar) bar.classList.toggle('on', scrollY > innerHeight * 0.55);
    };
    addEventListener('scroll', progress, { passive: true });
    progress();
  }

  /* ---------- chrome: nav tint, smooth scroll ---------- */
  function initChrome() {
    const nav = $('#nav');
    let lastY = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY;
      nav.classList.toggle('scrolled', y > 40);
      nav.classList.toggle('hide', y > 600 && y > lastY + 6);
      if (y < lastY - 6) nav.classList.remove('hide');
      lastY = y;
    }, { passive: true });

    let lenis = null;
    if (!reduce && window.Lenis) {
      lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95 });
      if (window.gsap && window.ScrollTrigger) {
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add((t) => lenis.raf(t * 1000));
        gsap.ticker.lagSmoothing(0);
      } else {
        const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
        requestAnimationFrame(raf);
      }
    }
    for (const a of $$('a[href^="#"]')) {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href');
        if (!id || id.length < 2) return;
        const el = $(id);
        if (!el) return;
        e.preventDefault();
        if (lenis) lenis.scrollTo(el, { offset: id === '#top' ? 0 : -20, duration: 1.4 });
        else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      });
    }
  }

  /* ---------- the 3D scene: intro, and scroll-linked pose ---------- */
  function initScene() {
    const start = () => {
      if (window.LUMEN && window.LUMEN.intro) window.LUMEN.intro();
      if (!(window.gsap && window.ScrollTrigger)) return;
      gsap.registerPlugin(ScrollTrigger);
      const S = window.LUMEN && window.LUMEN.S;
      if (!S) return;
      ScrollTrigger.create({
        trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true,
        onUpdate: (self) => { S.hero = self.progress; }
      });
      ScrollTrigger.create({
        trigger: '.close', start: 'top bottom', end: 'top 25%', scrub: true,
        onUpdate: (self) => { S.cta = self.progress; }
      });
    };
    if (window.LUMEN) start();
    else addEventListener('lumen:ready', start, { once: true });
  }

  /* ---------- boot ---------- */
  function boot() {
    for (const el of $$('[data-scramble], [data-letters]')) {
      const chars = splitNode(el);
      if (!chars.length) continue;
      el.classList.add('split');
      const block = { el, chars, done: false };
      blocks.push(block);
      if (el.hasAttribute('data-scramble') && !reduce) {
        for (const c of chars) c.textContent = glyph();
      }
    }

    const relayout = () => {
      for (const b of blocks) fixWidths(b.chars);
      measureLetters();
    };
    relayout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(relayout, 30));
    addEventListener('load', () => setTimeout(relayout, 60));
    let rt = null;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relayout, 220); }, { passive: true });

    /* The blocks in view on first paint wait for the page to settle, so the
       first thing anyone sees is the hero decoding rather than finished text. */
    let gate = false;
    const queued = [];
    const open = () => {
      if (gate) return;
      gate = true;
      for (const b of queued.splice(0)) scrambleIn(b);
    };
    if (document.readyState === 'complete') setTimeout(open, 260);
    else addEventListener('load', () => setTimeout(open, 260), { once: true });

    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const block = blocks.find((b) => b.el === e.target);
        if (block) { if (gate) scrambleIn(block); else queued.push(block); }
        seen.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.05 });
    for (const b of blocks) seen.observe(b.el);

    if (!('IntersectionObserver' in window)) for (const b of blocks) scrambleIn(b);

    addEventListener('pointermove', pointAt, { passive: true });
    addEventListener('touchmove', pointAt, { passive: true });

    initTone();
    initChrome();
    initScene();
  }

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot);
  else boot();
})();
