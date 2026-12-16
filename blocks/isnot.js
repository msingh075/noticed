/* Noticed — the is / is not pair, added under "what are we" on the first chapter.
   Additive only: it inserts one block and changes nothing else on the page. */
(function () {
  'use strict';

  var IS = [
    'a record of your own work, one line a day',
    'private by default',
    'yours to hand over',
    'a work test a hiring manager can open'
  ];

  var ISNOT = [
    'a job board',
    'a resume builder',
    'a portfolio',
    'a placement service'
  ];

  var CSS = [
    '.fxi-isnot{display:grid;grid-template-columns:1fr 1fr;column-gap:16px;margin:16px 0 2px}',
    '.fxi-isnot .fxi-col{min-width:0}',
    '.fxi-isnot .fxi-cap{font-family:var(--mono),monospace;font-size:9px;letter-spacing:.16em;text-transform:uppercase;',
    '  margin:0 0 7px;color:var(--dim);border-top:1px solid var(--hair,rgba(236,233,227,.18));padding-top:7px}',
    '.fxi-isnot .fxi-col.not .fxi-cap{color:var(--line)}',
    '.fxi-isnot ul{list-style:none;margin:0;padding:0}',
    '.fxi-isnot li{font-family:var(--sans),system-ui,sans-serif;font-size:11.5px;line-height:1.28;',
    '  padding:6px 0;border-top:1px solid var(--hair,rgba(236,233,227,.14));color:var(--ink)}',
    '.fxi-isnot .fxi-col.not li{color:var(--dim)}',
    '.fxi-isnot .fxi-col.not li:before{content:"";display:inline-block;width:7px;height:1px;',
    '  background:var(--line);vertical-align:middle;margin-right:6px}',
    '.fxi-isnot .fxi-col.is li:before{content:"";display:inline-block;width:7px;height:1px;',
    '  background:var(--dim);vertical-align:middle;margin-right:6px;opacity:.6}'
  ].join('');

  function column(cap, items, cls) {
    var h = '<div class="fxi-col ' + cls + '"><p class="fxi-cap">' + cap + '</p><ul>';
    for (var i = 0; i < items.length; i++) h += '<li>' + items[i] + '</li>';
    return h + '</ul></div>';
  }

  function build() {
    var box = document.createElement('div');
    box.className = 'fxi-isnot';
    box.setAttribute('data-fxi-isnot', '1');
    box.innerHTML = column('what it is', IS, 'is') + column('what it is not', ISNOT, 'not');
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
