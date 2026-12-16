/* Noticed — the first chapter, built from his six questions in his own order and
   his own labels. Only chapter 01 changes: the orb and the wordmark stay exactly
   where they are, and the panel below them now carries the questions. Chapters 02
   to 09 are untouched. */
(function () {
  'use strict';

  /* PROVISIONAL COPY, written to fill the gap until he writes his own.
     It is his to replace, word for word. Nothing in it names an employer,
     a person or a place, and it is deliberately not dressed as a founding story. */
  var PROVISIONAL_WHO = 'Noticed is built by someone who has spent years on both sides of a hiring desk, ' +
    'hiring sales teams and being interviewed for them. The thing that kept coming back is that the best ' +
    'work people do never gets written down anywhere. So this is a place to keep it, one line a day.';

  var QUESTIONS = [
    ['who are we', 'PROVISIONAL'],
    ['what are we', 'A private record of your work, turned into a score a hiring manager can open.'],
    ['what we do', 'You write the line in your own words. We keep it, and hand it back when it counts, with the entry it came from under every line we write for you.'],
    ['how we do', 'One line a day, in a minute, or a 30 second voice note. No forms, no templates, and nothing to rebuild at the end of the year.'],
    ['why do we exist', 'NUMBERS'],
    ['how we are solving it', 'By making the proof exist before it is needed, and keeping it with you. The employer sets the task, you keep the record of it, and the score stays yours to hand over.']
  ];

  var SECTIONS = [
    ['Fresher', 'No experience to show yet. The record starts on day one.', ['the work test']],
    ['Switcher', 'Years in, and no proof of any of it.', ['the work test']],
    ['Being seen', 'One entry a week becomes a post in your voice.', []],
    ['Year in review', 'The appraisal written from your own entries.', ['the log']]
  ];

  var CSS = [
    '#pLeft.fxi{padding-right:8px;pointer-events:auto}',
    '#pLeft.fxi .fxi-lead{font-family:var(--sans),system-ui,sans-serif;font-weight:600;letter-spacing:-.02em;',
    '  font-size:15px;line-height:1.25;color:var(--ink);margin:0 0 14px}',
    '#pLeft.fxi .fxi-q{font-family:var(--mono),monospace;font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;',
    '  color:var(--line);margin:16px 0 5px}',
    '#pLeft.fxi .fxi-a{font-size:13.5px;line-height:1.38;margin:0;color:var(--ink)}',
    '#pLeft.fxi .fxi-num{margin:8px 0 0;padding:0;list-style:none}',
    '#pLeft.fxi .fxi-num li{padding:7px 0;border-top:1px solid var(--hair,rgba(236,233,227,.16))}',
    '#pLeft.fxi .fxi-num b{display:block;font-size:22px;line-height:1;letter-spacing:-.03em;color:var(--line)}',
    '#pLeft.fxi .fxi-num span{display:block;font-size:12.5px;line-height:1.35;margin-top:4px}',
    '#pLeft.fxi .fxi-num i{display:block;font-family:var(--mono),monospace;font-style:normal;font-size:9.5px;',
    '  line-height:1.5;color:var(--dim);margin-top:4px}',
    '#pLeft.fxi .fxi-gap{border:1px dashed var(--line);border-radius:3px;padding:10px 11px;margin:0}',
    '#pLeft.fxi .fxi-gap b{display:block;font-family:var(--mono),monospace;font-size:9.5px;letter-spacing:.12em;',
    '  text-transform:uppercase;color:var(--line);margin-bottom:4px}',
    '#pLeft.fxi .fxi-gap span{display:block;font-size:12px;line-height:1.35;color:var(--dim)}',
    '#pLeft.fxi .fxi-h{font-family:var(--mono),monospace;font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;',
    '  color:var(--line);margin:22px 0 8px}',
    '#pLeft.fxi ul.fxi-sec{list-style:none;margin:0;padding:0}',
    '#pLeft.fxi ul.fxi-sec li{padding:8px 0;border-top:1px solid var(--hair,rgba(236,233,227,.16))}',
    '#pLeft.fxi ul.fxi-sec b{display:block;font-size:13.5px;letter-spacing:-.01em}',
    '#pLeft.fxi ul.fxi-sec span{display:block;font-size:11.5px;line-height:1.35;color:var(--dim);margin-top:2px}',
    '#pLeft.fxi ul.fxi-sec em{display:block;font-family:var(--mono),monospace;font-style:normal;font-size:9.5px;',
    '  letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin-top:4px;opacity:.8}'
  ].join('');

  function numbers() {
    return '<ul class="fxi-num">' +
      '<li><b>1.09 crore</b><span>students passed out of Indian higher education in a single year</span>' +
      '<i>AISHE 2023-24, Ministry of Education. Pass-outs at all levels: UG, PG, PhD, MPhil and diplomas.</i></li>' +
      '<li><b>56.35%</b><span>of them are considered employable</span>' +
      '<i>India Skills Report 2026. Read from the CII summary page, not the report PDF.</i></li>' +
      '</ul>';
  }

  function placeholder() {
    return '<div class="fxi-gap"><b>Gap, not copy</b>' +
      '<span>His founding story. Not written yet, and not invented here. Nothing ships in this block until he says the words.</span></div>';
  }

  function body() {
    var h = '';
    for (var i = 0; i < QUESTIONS.length; i++) {
      h += '<p class="fxi-q">' + QUESTIONS[i][0] + '</p>';
      if (QUESTIONS[i][1] === 'PROVISIONAL') h += '<p class="fxi-a">' + PROVISIONAL_WHO + '</p>';
      else if (QUESTIONS[i][1] === 'NUMBERS') h += numbers();
      else h += '<p class="fxi-a">' + QUESTIONS[i][1] + '</p>';
    }
    h += '<p class="fxi-h">Four sections</p><ul class="fxi-sec">';
    for (var s = 0; s < SECTIONS.length; s++) {
      h += '<li><b>' + SECTIONS[s][0] + '</b><span>' + SECTIONS[s][1] + '</span>';
      if (SECTIONS[s][2].length) {
        h += '<em>' + SECTIONS[s][2].join(' &middot; ') + ' sits inside this one</em>';
      }
      h += '</li>';
    }
    h += '</ul>';
    return h;
  }

  function apply() {
    var wm = document.getElementById('wordmark');
    var word = (wm && wm.textContent || '').replace(/\s+/g, '').toUpperCase();
    var pL = document.getElementById('pLeft');
    var pR = document.getElementById('pRight');
    if (!pL) return;
    if (word !== 'NOTICED') {
      if (pL.classList.contains('fxi')) { pL.classList.remove('fxi'); pL.style.maxHeight = ''; pL.style.overflowY = ''; }
      return;
    }
    if (pL.getAttribute('data-fxi') === 'done') return;
    pL.setAttribute('data-fxi', 'done');
    pL.classList.add('fxi');
    pL.style.maxHeight = '33vh';
    pL.style.overflowY = 'auto';
    pL.style.webkitOverflowScrolling = 'touch';
    pL.innerHTML = body();
    if (pR) pR.innerHTML = '';
  }

  function start() {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    var wm = document.getElementById('wordmark');
    if (wm) {
      new MutationObserver(function () {
        var pL = document.getElementById('pLeft');
        if (pL) pL.removeAttribute('data-fxi');
        apply();
      }).observe(wm, { childList: true, characterData: true, subtree: true });
    }
    apply();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
