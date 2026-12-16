/* Noticed — the is / is not pair, added under "what are we" on the first chapter.
   Additive only: it inserts one block and changes nothing else on the page. */
(function () {
  'use strict';

  var ROWS = [
    ['a record of your own work, one line a day', 'a job board'],
    ['private by default', 'a portfolio'],
    ['yours to hand over', 'a resume builder'],
    ['a work test a hiring manager can open', 'a placement service']
  ];

  var CSS = [
    '.fxi-isnot{display:grid;grid-template-columns:1fr 1fr;column-gap:0;margin:16px 0 2px}',
    '.fxi-isnot .fxi-cap{font-family:var(--mono),monospace;font-size:9px;letter-spacing:.16em;text-transform:uppercase;',
    '  margin:0;padding:7px 10px 7px 0;color:var(--dim);border-top:1px solid var(--hair,rgba(236,233,227,.18))}',
    '.fxi-isnot .fxi-cap.not{color:var(--line);padding-right:0;padding-left:10px}',
    '.fxi-isnot .fxi-cell{font-family:var(--sans),system-ui,sans-serif;font-size:11.5px;line-height:1.3;',
    '  margin:0;padding:7px 10px 7px 0;border-top:1px solid var(--hair,rgba(236,233,227,.14));color:var(--ink);',
    '  align-self:stretch;display:flex;align-items:flex-start}',
    '.fxi-isnot .fxi-cell.not{color:var(--dim);padding-right:0;padding-left:10px}'
  ].join('');

  function build() {
    var box = document.createElement('div');
    box.className = 'fxi-isnot';
    box.setAttribute('data-fxi-isnot', '1');
    var h = '<p class="fxi-cap is">what it is</p><p class="fxi-cap not">what it is not</p>';
    for (var i = 0; i < ROWS.length; i++) {
      h += '<p class="fxi-cell is">' + ROWS[i][0] + '</p><p class="fxi-cell not">' + ROWS[i][1] + '</p>';
    }
    box.innerHTML = h;
    return box;
  }

  function place() {
    var pL = document.getElementById('pLeft');
    if (!pL || pL.querySelector('.fxi-isnot')) return;
    var qs = pL.querySelectorAll('.fxi-q');
    var anchor = null;
    for (var i = 0; i < qs.length; i++) {
      if (/what are we/i.test(qs[i].textContent || '')) anchor = qs[i];
    }
    if (!anchor) return;
    var answer = anchor.nextElementSibling;
    if (!answer) return;
    answer.parentNode.insertBefore(build(), answer.nextSibling);
  }

  function start() {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    place();
    var pL = document.getElementById('pLeft');
    if (pL) {
      new MutationObserver(function () { place(); }).observe(pL, { childList: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
