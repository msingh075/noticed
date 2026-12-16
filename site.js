/* Noticed prototype. One file, no build, no server. */
(function () {
  'use strict';

  var LIMIT_SECONDS = 20 * 60;
  var PASS = 70;

  /* ---------- the test ---------- */
  var QUESTIONS = [
    {
      part: 1, type: 'choice', points: 10, tag: 'Opening and reason for the call',
      text: 'Priya is HR head at a 200 person company. You are selling payroll software. What are your first 15 seconds?',
      note: 'Pick the one you would actually say on the call.',
      options: [
        { t: 'Hi Priya, this is Rahul from PayrollPro. We are a leading payroll platform with AI features. Do you have two minutes?', p: 0 },
        { t: 'Hi Priya, this is Rahul from PayrollPro. I am calling because payroll for 200 people usually means month end runs late. Is that true for you?', p: 10 },
        { t: 'Hi Priya, how are you today? Sorry to disturb you, is this a good time?', p: 3 },
        { t: 'Hi Priya, we cut payroll costs by 40 percent. Can I send you a deck?', p: 1 }
      ]
    },
    {
      part: 1, type: 'choice', points: 8, tag: 'Handling a brush off',
      text: 'She says: I am busy, send me an email. What do you say next?',
      note: 'You have about five seconds before she is gone.',
      options: [
        { t: 'Sure, I will send it today.', p: 0 },
        { t: 'Of course. One quick question so the email is short: who else handles payroll with you, or is it just you?', p: 8 },
        { t: 'It will take only two minutes.', p: 3 },
        { t: 'No problem. When should I call you back?', p: 4 }
      ]
    },
    {
      part: 1, type: 'choice', points: 9, tag: 'Asking the right question',
      text: 'Which question tells you most about whether payroll is a real problem for her?',
      note: '',
      options: [
        { t: 'Do you use any payroll software today?', p: 4 },
        { t: 'How many people are on payroll, and how many days does month end take your team?', p: 9 },
        { t: 'What is your budget for payroll this year?', p: 1 },
        { t: 'Would you like to see a demo?', p: 0 }
      ]
    },
    {
      part: 1, type: 'write', points: 8, tag: 'Opening, in your own words',
      text: 'Write the first 30 seconds of that call to Priya. Two or three sentences, the way you would say them.',
      note: 'Give her a reason for the call and ask her something. Your words, not a script.',
      checks: [
        { label: 'names her or her company', p: 2, re: /(priya|hr|your team|200)/i },
        { label: 'gives a reason for the call', p: 3, re: /(because|since|saw|noticed|calling|reason|payroll|month end|hiring|busy|team)/i },
        { label: 'asks a question', p: 3, re: /\?/ }
      ]
    },
    {
      part: 2, type: 'write', points: 15, tag: 'A short follow up',
      text: 'Write the email you send after she says she is busy. Under 100 words.',
      note: 'One ask, one next step, and something from the call.',
      checks: [
        { label: 'under 100 words', p: 4, fn: function (t) { return words(t) > 0 && words(t) <= 100; } },
        { label: 'ends with one clear ask', p: 3, re: /\?/ },
        { label: 'offers a specific next step', p: 3, re: /(call|meeting|min|minutes|monday|tuesday|wednesday|thursday|friday|tomorrow|morning|evening|slot|calendar|demo|time)/i },
        { label: 'refers to her situation', p: 3, re: /(payroll|200|month end|busy|hr|team)/i },
        { label: 'opens with her name', p: 2, re: /^\s*(hi|hello|dear|hey)?\s*priya/i }
      ]
    },
    {
      part: 2, type: 'choice', points: 10, tag: 'Getting the email opened',
      text: 'Which subject line gets opened?',
      note: '',
      options: [
        { t: 'Payroll software for your company', p: 2 },
        { t: 'Priya, following up on payroll for 200 people', p: 10 },
        { t: 'Quick call', p: 1 },
        { t: 'Leading payroll platform, 40 percent savings, free demo inside', p: 0 }
      ]
    },
    {
      part: 2, type: 'choice', points: 10, tag: 'Follow up, after the email',
      text: 'You sent the email yesterday. What next?',
      note: '',
      options: [
        { t: 'Wait for her reply.', p: 1 },
        { t: 'Call again in ten minutes.', p: 0 },
        { t: 'Wait two days, then call once at a different time of day and mention the email in one line.', p: 10 },
        { t: 'Send the same email again every morning for a week.', p: 0 }
      ]
    },
    {
      part: 3, type: 'choice', points: 12, tag: 'We already use another vendor',
      text: 'She says: we already use another vendor. What do you say?',
      note: '',
      options: [
        { t: 'We are better and cheaper than them.', p: 0 },
        { t: 'What do you like about them, and what would you change if you could?', p: 12 },
        { t: 'Okay. When does your contract end?', p: 5 },
        { t: 'Most companies switch to us. Can I send a comparison?', p: 3 }
      ]
    },
    {
      part: 3, type: 'choice', points: 10, tag: 'No budget',
      text: 'She says: there is no budget this year. What do you say?',
      note: '',
      options: [
        { t: 'We can give you a discount.', p: 1 },
        { t: 'Understood. If budget opens in April, what would need to be true for payroll to be on that list?', p: 10 },
        { t: 'Everyone says that, but it usually pays for itself.', p: 0 },
        { t: 'Can I speak to your finance head?', p: 3 }
      ]
    },
    {
      part: 3, type: 'write', points: 8, tag: 'Closing for a next step',
      text: 'She says: send the details, I will look at it later. Write one line that gets a real next step.',
      note: 'One line. Ask for one small thing, with a day in it.',
      checks: [
        { label: 'asks her something', p: 3, re: /\?/ },
        { label: 'names a day or a time', p: 3, re: /(monday|tuesday|wednesday|thursday|friday|today|tomorrow|morning|evening|\d{1,2}\s?(am|pm|:\d\d))/i },
        { label: 'offers one concrete thing', p: 2, re: /(call|demo|show|walk|send|share|min|minutes|meeting|slot)/i }
      ]
    }
  ];

  var PARTS = {
    1: { name: 'The call', out: 35, hint: 'Opening, the brush off, the question you ask' },
    2: { name: 'The email', out: 35, hint: 'A short follow up that gets a reply' },
    3: { name: 'The objections', out: 30, hint: 'Vendor, budget, and the close' }
  };

  var FIXES = {
    'Opening and reason for the call': 'Open with why you called, in her words, in the first sentence. Payroll for 200 people usually means month end runs late beats any feature you can name.',
    'Handling a brush off': 'A brush off is not a no. Ask one short question before you agree to send anything, so the email has something in it.',
    'Asking the right question': 'Ask about the work, not the budget or the demo. How many people, how long month end takes, who does it now.',
    'Opening, in your own words': 'Say her name, give one reason for the call, then ask. Three sentences is enough, and the question is the part people skip.',
    'A short follow up': 'Keep it under 100 words, put her name first, and end with one ask. One email, one next step.',
    'Getting the email opened': 'The subject line should look like a person wrote it to her, not like a campaign. Her name and her problem, nothing else.',
    'Follow up, after the email': 'One call two days later, at a different time of day, and mention the email in one line. Then let it be.',
    'We already use another vendor': 'Ask what she likes about them and what she would change. That answer is your whole pitch, and you cannot guess it.',
    'No budget': 'Do not discount on the first no. Ask what would have to be true for it to make the list next quarter.',
    'Closing for a next step': 'Ask for one small thing with a day in it. Ten minutes on Thursday at 11 beats let me know.'
  };

  var SAMPLE = [
    {
      rank: 1, name: 'Sneha R', score: 84, parts: [30, 29, 25],
      why: 'Opened with month end, not with the product, and asked about it in the same breath. Best objection answer in the set: she asked what Priya likes about the current vendor before saying anything about hers.',
      writing: 'Hi Priya, this is Sneha from PayrollPro. I called because payroll for 200 people usually means the last week of the month is chaos. Is that how it runs for your team?',
      mail: 'Under 100 words, one ask, a time in it.',
      meta: ['Email 92 words', 'Call opening 41 seconds', 'Objection: vendor']
    },
    {
      rank: 2, name: 'Imran K', score: 81, parts: [29, 27, 25],
      why: 'Strong on the call and the writing, and he did not fold when she said she was busy. He lost two points by asking for the demo instead of asking how month end works.',
      writing: 'Priya, Imran here from PayrollPro. Before I send anything, one question: who runs payroll today, your HR team or finance?',
      mail: 'Clean, 78 words, asks for Thursday.',
      meta: ['Email 78 words', 'Call opening 38 seconds', 'Objection: budget']
    },
    {
      rank: 3, name: 'Arjun M', score: 78, parts: [27, 27, 24],
      why: 'Right shape throughout and clear writing. He answered the vendor objection by talking about his product first, which is the one thing that would have moved him above Imran.',
      writing: 'Hi Priya, Arjun from PayrollPro. I saw your team is hiring in three cities, so payroll is probably getting messier, not simpler. How many people are on it now?',
      mail: '89 words, one ask, no time offered.',
      meta: ['Email 89 words', 'Call opening 45 seconds', 'Objection: vendor']
    },
    {
      rank: 4, name: 'Divya P', score: 76, parts: [26, 28, 22],
      why: 'The best email of the five: short, one ask, her name first. She opened the call with a feature and never asked a question in the first 30 seconds, which cost her the call part.',
      writing: 'Hi Priya, Divya from PayrollPro. We handle payroll for teams of 150 to 400 people in Bengaluru. Can I ask how many days month end takes you today?',
      mail: '64 words, asks for 15 minutes on Friday.',
      meta: ['Email 64 words', 'Call opening 52 seconds', 'Objection: budget']
    },
    {
      rank: 5, name: 'Rohit S', score: 74, parts: [24, 26, 24],
      why: 'Just over the bar. Good instinct on the brush off and the follow up, but he accepted the email request and asked nothing, so the email had nothing to work with.',
      writing: 'Hi Priya, this is Rohit from PayrollPro. I wanted to show you how our payroll tool can save your team time every month. Do you have two minutes?',
      mail: '96 words, one ask, no specific time.',
      meta: ['Email 96 words', 'Call opening 30 seconds', 'Objection: vendor']
    }
  ];

  var JOBS = [
    { role: 'SDR and inside sales', city: 'Bengaluru', geo: '105214831' },
    { role: 'SDR and inside sales', city: 'Mumbai', geo: '106164952' },
    { role: 'SDR and inside sales', city: 'Pune', geo: '112419263' },
    { role: 'SDR and inside sales', city: 'Hyderabad', geo: '105556991' }
  ];

  /* ---------- helpers ---------- */
  function words(t) { return (String(t || '').trim().match(/\S+/g) || []).length; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- state ---------- */
  var state = { i: 0, answers: [], started: false, deadline: 0, done: false, result: null };
  var timerId = null;

  function save() {
    try { sessionStorage.setItem('noticed.test', JSON.stringify(state)); } catch (e) {}
  }
  function load() {
    try {
      var raw = sessionStorage.getItem('noticed.test');
      if (!raw) return false;
      var s = JSON.parse(raw);
      if (!s || !s.started || s.done) return false;
      state = s;
      return true;
    } catch (e) { return false; }
  }

  /* ---------- scoring ---------- */
  function scoreQuestion(q, answer) {
    if (q.type === 'choice') {
      if (answer == null || answer === '') return 0;
      var o = q.options[Number(answer)];
      return o ? o.p : 0;
    }
    var text = String(answer || '');
    if (!text.trim()) return 0;
    var got = 0;
    q.checks.forEach(function (c) {
      var ok = c.fn ? c.fn(text) : c.re.test(text);
      if (ok) got += c.p;
    });
    return Math.min(got, q.points);
  }

  function computeResult() {
    var total = 0, parts = { 1: 0, 2: 0, 3: 0 }, rows = [];
    QUESTIONS.forEach(function (q, i) {
      var got = scoreQuestion(q, state.answers[i]);
      total += got;
      parts[q.part] += got;
      rows.push({ q: q, got: got, of: q.points, ok: got >= q.points * 0.6 });
    });
    var weakest = rows.slice().sort(function (a, b) { return (a.got / a.of) - (b.got / b.of); })[0];
    return { total: Math.round(total), parts: parts, rows: rows, weakest: weakest };
  }

  function band(score) {
    if (score >= 85) return {
      v: 'You can sell. You opened with a reason, asked before you pitched, and did not fold at the first no.',
      m: 'At this level the work goes to hiring managers as it is. They will listen to the call opening first, so keep it as sharp as it is here.',
      pass: true
    };
    if (score >= PASS) return {
      v: 'You can hold a sales conversation. The shape is right and one part is soft.',
      m: 'You clear the bar. Fix the part marked below before Friday, because a hiring manager hears the weak part first.',
      pass: true
    };
    if (score >= 55) return {
      v: 'You have the shape of it, but you lose the call in one place.',
      m: 'Under the bar this time. The fix below is worth more than the score. Practise it, then take the test again.',
      pass: false
    };
    return {
      v: 'This is early, and that is fine. The test is the work, not a verdict on you.',
      m: 'Read the fix below and take it again. Nobody sees this result unless you choose to show it.',
      pass: false
    };
  }

  /* ---------- test flow ---------- */
  function startTest() {
    state = { i: 0, answers: [], started: true, deadline: Date.now() + LIMIT_SECONDS * 1000, done: false, result: null };
    save();
    document.body.classList.add('focus');
    $('intro').hidden = true;
    $('qbox').hidden = false;
    $('qfoot').hidden = false;
    renderQuestion();
    tick();
    if (timerId) clearInterval(timerId);
    timerId = setInterval(tick, 1000);
  }

  function tick() {
    var left = Math.max(0, Math.round((state.deadline - Date.now()) / 1000));
    var m = Math.floor(left / 60), s = left % 60;
    var txt = m + ':' + (s < 10 ? '0' + s : s);
    $('clockText').textContent = txt;
    var hero = $('heroClock');
    if (hero) hero.textContent = txt;
    var bar = $('testbar');
    bar.classList.toggle('warn', left <= 300 && left > 60);
    bar.classList.toggle('crit', left <= 60);
    if (left === 0) { clearInterval(timerId); timerId = null; finish(true); }
  }

  function renderQuestion() {
    var q = QUESTIONS[state.i];
    var p = PARTS[q.part];
    $('partLabel').innerHTML = 'Part ' + q.part + ' of 3 &nbsp;/&nbsp; ' + p.name.toLowerCase();
    $('qNum').textContent = (state.i + 1 < 10 ? '0' : '') + (state.i + 1);
    $('qOf').textContent = '/ ' + QUESTIONS.length;
    $('qWhat').textContent = q.tag;
    $('qText').textContent = q.text;
    $('qNote').textContent = q.note || '';
    $('qNote').style.display = q.note ? 'block' : 'none';
    $('railFill').style.width = Math.round((state.i / QUESTIONS.length) * 100) + '%';

    var box = $('opts'), write = $('writeWrap');
    box.innerHTML = '';
    var isChoice = q.type === 'choice';
    box.hidden = !isChoice;
    write.hidden = isChoice;

    if (isChoice) {
      q.options.forEach(function (o, k) {
        var b = el('button', 'opt');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(state.answers[state.i] === k));
        b.appendChild(el('span', 'k', String(k + 1)));
        b.appendChild(el('span', 't', o.t));
        b.style.animationDelay = (k * 26) + 'ms';
        b.addEventListener('click', function () {
          state.answers[state.i] = k;
          save();
          Array.prototype.forEach.call(box.children, function (c) { c.setAttribute('aria-pressed', 'false'); });
          b.setAttribute('aria-pressed', 'true');
          updateNext();
        });
        box.appendChild(b);
      });
    } else {
      var ta = $('writeBox');
      ta.value = state.answers[state.i] || '';
      ta.placeholder = q.part === 2 ? 'Write the email, the way you would send it.' : 'Write it the way you would say it.';
      $('writeHint').textContent = q.part === 2 ? 'Under 100 words. One ask.' : 'Plain words. Short is fine.';
      countWords();
    }
    $('footHint').textContent = isChoice ? 'Pick one, then press enter' : 'Write it, then press enter';
    $('nextBtn').textContent = state.i === QUESTIONS.length - 1 ? 'Submit' : 'Next';
    updateNext();
  }

  function countWords() {
    var n = words($('writeBox').value);
    $('wordCount').textContent = n + (n === 1 ? ' word' : ' words');
  }

  function answered() {
    var q = QUESTIONS[state.i], a = state.answers[state.i];
    if (q.type === 'choice') return a != null && a !== '';
    return words(a) >= 2;
  }

  function updateNext() { $('nextBtn').disabled = !answered(); }

  function next() {
    if (!answered()) return;
    if (state.i < QUESTIONS.length - 1) {
      goTo(state.i + 1);
    } else {
      finish(false);
    }
  }

  /* one question to the next: out, swap, in. about 300ms end to end */
  function goTo(i) {
    var b = $('qblock');
    if (!b) { state.i = i; save(); renderQuestion(); return; }
    b.classList.remove('in');
    b.classList.add('out');
    setTimeout(function () {
      state.i = i;
      save();
      renderQuestion();
      b.classList.remove('out');
      void b.offsetWidth;
      b.classList.add('in');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 120);
  }

  function finish(auto) {
    state.done = true;
    state.result = computeResult();
    save();
    document.body.classList.remove('focus');
    if (timerId) { clearInterval(timerId); timerId = null; }
    location.hash = '#/result';
    if (auto) setTimeout(function () { renderResult(); }, 30);
  }

  function renderResult() {
    var r = state.result || computeResult();
    var b = band(r.total);
    $('scoreNum').textContent = '0';
    $('passBadge').classList.toggle('no', !b.pass);
    $('passText').textContent = b.pass ? 'Past the bar of 70' : 'Bar is 70';
    $('verdictLine').textContent = b.v;
    $('meaningLine').textContent = b.m;

    var parts = $('partsBox');
    parts.innerHTML = '';
    [1, 2, 3].forEach(function (k, idx) {
      var p = PARTS[k], got = r.parts[k];
      var row = el('div', 'part-row');
      var tl = el('div', 'top-line');
      var nm = el('span', 'name', p.name);
      nm.appendChild(el('span', 'hint', p.hint));
      tl.appendChild(nm);
      tl.appendChild(el('span', 'val', got + ' of ' + p.out));
      var bar = el('div', 'bar b' + (idx + 1));
      var fill = el('i');
      bar.appendChild(fill);
      row.appendChild(tl);
      row.appendChild(bar);
      parts.appendChild(row);
      setTimeout(function () { fill.style.width = Math.round((got / p.out) * 100) + '%'; }, 260 + idx * 130);
    });

    var skills = $('skillBox');
    skills.innerHTML = '';
    r.rows.forEach(function (row) {
      var li = el('li', row.ok ? 'hit' : 'miss');
      li.appendChild(el('span', 'sname', row.q.tag));
      li.appendChild(el('span', 'sval', row.got + ' / ' + row.of));
      skills.appendChild(li);
    });

    $('fixText').textContent = FIXES[r.weakest.q.tag] || '';

    var pct = Math.max(0, Math.min(100, r.total));
    var dot = $('scaleDot'), fill = $('scaleFill');
    dot.classList.toggle('under', r.total < PASS);
    setTimeout(function () {
      fill.style.width = pct + '%';
      dot.style.left = pct + '%';
    }, 60);

    var jobs = $('jobsBox');
    jobs.innerHTML = '';
    JOBS.forEach(function (j) {
      var a = el('a', 'job');
      a.href = 'https://www.linkedin.com/jobs/search/?keywords=' + encodeURIComponent(j.role) + '&location=' + encodeURIComponent(j.city) + '&geoId=' + j.geo;
      a.target = '_blank';
      a.rel = 'noopener';
      var d = el('div');
      d.appendChild(el('div', 'jn', j.role));
      d.appendChild(el('div', 'jc', j.city));
      a.appendChild(d);
      a.appendChild(el('span', 'go', 'Open'));
      jobs.appendChild(a);
    });

    var left = Math.max(0, Math.round(((state.deadline || Date.now()) - Date.now()) / 1000));
    var used = LIMIT_SECONDS - left;
    if (state.deadline && used > 0) {
      $('meaningLine').textContent = b.m + ' You finished in ' + Math.floor(used / 60) + ' min ' + (used % 60) + ' s.';
    }
    animateScore(r.total);
  }

  function animateScore(target) {
    var node = $('scoreNum');
    if (!node) return;
    node.textContent = String(target);
    node.classList.remove('stamp');
    void node.offsetWidth;
    node.classList.add('stamp');
  }


  /* ---------- hiring view ---------- */
  function renderHiring() {
    var box = $('rankBox');
    if (box.dataset.done) return;
    box.dataset.done = '1';
    SAMPLE.forEach(function (c) {
      var card = el('div', 'cand');
      card.appendChild(el('span', 'rk', String(c.rank).padStart(2, '0')));
      var body = el('div');
      var who = el('div', 'who');
      who.appendChild(el('span', 'nm', c.name));
      who.appendChild(el('span', 'sc', c.score + ' / 100'));
      body.appendChild(who);
      body.appendChild(el('p', 'why-line', c.why));
      var meta = el('div', 'meta');
      c.meta.forEach(function (m) { meta.appendChild(el('span', null, m)); });
      body.appendChild(meta);

      var open = el('div', 'open');
      var more = el('button', 'mini', 'See the test');
      more.type = 'button';
      var call = el('button', 'mini', 'Ask to call');
      call.type = 'button';
      open.appendChild(more);
      open.appendChild(call);
      body.appendChild(open);

      var detail = el('div', 'more');
      var dl = document.createElement('dl');
      [['Call', c.parts[0] + ' / 35'], ['Email', c.parts[1] + ' / 35'], ['Objections', c.parts[2] + ' / 30'], ['Opening, as written', c.writing], ['Email', c.mail]].forEach(function (pair) {
        dl.appendChild(el('dt', null, pair[0]));
        dl.appendChild(el('dd', null, pair[1]));
      });
      detail.appendChild(dl);
      body.appendChild(detail);

      var note = el('p', 'note-inline');
      note.hidden = true;
      note.textContent = 'In the real product this asks the candidate first. Their phone number reaches you only after they say yes. Not built in this prototype.';
      body.appendChild(note);

      more.addEventListener('click', function () {
        card.classList.toggle('expanded');
        more.textContent = card.classList.contains('expanded') ? 'Hide the test' : 'See the test';
      });
      call.addEventListener('click', function () { note.hidden = !note.hidden; });

      card.appendChild(body);
      box.appendChild(card);
    });
  }

  /* ---------- routing ---------- */
  var VIEWS = { '': 'view-home', '#/': 'view-home', '#/test': 'view-test', '#/result': 'view-result', '#/hiring': 'view-hiring' };

  function route() {
    var h = location.hash || '#/';
    var anchor = '';
    if (h.indexOf('#jobs') === 0) { anchor = 'jobs'; h = '#/result'; }
    if (h.indexOf('#how') === 0) { anchor = 'how'; h = '#/'; }
    var id = VIEWS[h] || 'view-home';
    document.body.classList.toggle('focus', id === 'view-test' && state.started && !state.done);
    document.body.classList.toggle('home', id === 'view-home');
    ['view-home', 'view-test', 'view-result', 'view-hiring'].forEach(function (v) {
      var n = $(v);
      if (n) n.hidden = v !== id;
    });
    document.body.style.overflow = '';
    if (id === 'view-result') {
      if (!state.done) { location.hash = '#/test'; return; }
      renderResult();
    }
    if (id === 'view-test') {
      if (state.done) { location.hash = '#/result'; return; }
      if (state.started) {
        $('intro').hidden = true;
        $('qbox').hidden = false;
        $('qfoot').hidden = false;
        renderQuestion();
        if (!timerId) timerId = setInterval(tick, 1000);
      } else {
        $('intro').hidden = false;
        $('qbox').hidden = true;
        $('qfoot').hidden = true;
        $('clockText').textContent = '20:00';
        $('railFill').style.width = '0%';
      }
    }
    if (id === 'view-hiring') renderHiring();
    if (anchor) {
      var t = $(anchor);
      if (t) setTimeout(function () { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    } else {
      window.scrollTo(0, 0);
    }
  }

  /* ---------- hero dot field ---------- */
  function field() {
    var c = $('field');
    if (!c || !c.getContext) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var ctx = c.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var dots = [], w = 0, h = 0, raf = null, px = -999, py = -999;

    function build() {
      var rect = c.getBoundingClientRect();
      w = rect.width; h = rect.height;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      var gap = w < 620 ? 26 : 34;
      for (var y = gap / 2; y < h; y += gap) {
        for (var x = gap / 2; x < w; x += gap) {
          dots.push({ x: x, y: y, ph: Math.random() * Math.PI * 2 });
        }
      }
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        var wob = reduce ? 0 : Math.sin(t / 2600 + d.ph) * 2.2;
        var dx = d.x - px, dy = d.y - py;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var near = Math.max(0, 1 - dist / 170);
        var a = 0.14 + near * 0.72;
        var r = 1 + near * 1.5;
        ctx.beginPath();
        ctx.fillStyle = near > 0.35 ? 'rgba(245,183,0,' + a.toFixed(3) + ')' : 'rgba(236,237,241,' + (a * 0.8).toFixed(3) + ')';
        ctx.arc(d.x, d.y + wob, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    }

    build();
    draw(0);
    if (reduce) { draw(0); return; }
    window.addEventListener('resize', function () { build(); });
    window.addEventListener('pointermove', function (e) {
      var rect = c.getBoundingClientRect();
      px = e.clientX - rect.left; py = e.clientY - rect.top;
    }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = null; }
      else if (!raf) raf = requestAnimationFrame(draw);
    });
  }

  /* ---------- reveal ---------- */
  function reveal() {
    var nodes = document.querySelectorAll('.rv');
    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(nodes, function (n) { n.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    Array.prototype.forEach.call(nodes, function (n) { io.observe(n); });
  }

  /* ---------- wiring ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    load();
    field();
    reveal();
    buildStack();
    revealDoors();
    tiltEntry();
    initScene();

    /* scroll progress */
    var prog = $('prog');
    function onScroll() {
      var d = document.documentElement;
      var max = d.scrollHeight - d.clientHeight;
      prog.style.width = (max > 0 ? Math.min(100, (d.scrollTop / max) * 100) : 0) + '%';
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* if the observer never fires, show everything anyway */
    setTimeout(function () {
      Array.prototype.forEach.call(document.querySelectorAll('.rv'), function (n) { n.classList.add('in'); });
    }, 1600);

    if (state.started && !state.done) {
      var left = Math.max(0, Math.round((state.deadline - Date.now()) / 1000));
      var hero = $('heroClock');
      if (hero) hero.textContent = Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
    }
    $('startBtn').addEventListener('click', startTest);
    $('nextBtn').addEventListener('click', next);
    $('writeBox').addEventListener('input', function () {
      state.answers[state.i] = $('writeBox').value;
      save();
      countWords();
      updateNext();
    });
    $('againBtn').addEventListener('click', function () {
      try { sessionStorage.removeItem('noticed.test'); } catch (e) {}
      state = { i: 0, answers: [], started: false, deadline: 0, done: false, result: null };
      location.hash = '#/test';
      route();
    });
    document.addEventListener('keydown', function (e) {
      if (location.hash !== '#/test' || !state.started) return;
      if (document.activeElement && document.activeElement.tagName === 'TEXTAREA') {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); next(); }
        return;
      }
      var q = QUESTIONS[state.i];
      if (q.type === 'choice' && /^[1-4]$/.test(e.key)) {
        var k = Number(e.key) - 1;
        if (k < q.options.length) {
          state.answers[state.i] = k; save();
          var box = $('opts');
          Array.prototype.forEach.call(box.children, function (c, idx) { c.setAttribute('aria-pressed', String(idx === k)); });
          updateNext();
        }
      }
      if (e.key === 'Enter' && !$('nextBtn').disabled) { e.preventDefault(); next(); }
    });
    window.addEventListener('hashchange', route);
    route();
  });


  /* ---------- landing: the stack of entries ---------- */
  function buildStack() {
    var stage = $('stage'), stack = $('stack'), label = $('stackLabel');
    if (!stage || !stack || stack.dataset.built) return;
    stack.dataset.built = '1';
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var narrow = window.innerWidth < 700;
    var n = narrow ? 7 : 14;
    var yStep = narrow ? 13 : 21, zStep = narrow ? 9 : 11;
    var lift = narrow ? -34 : 0;
    for (var i = 0; i < n; i++) {
      var c = document.createElement('div');
      c.className = 'card';
      c.style.transform = 'translate3d(' + (i * 1.5) + 'px,' + (-i * yStep) + 'px,' + (i * zStep) + 'px) rotateZ(' + (i * 0.22) + 'deg)';
      c.style.opacity = String(0.4 + (i / n) * 0.6);
      if (i === n - 1) {
        var b = document.createElement('b'); b.textContent = '27 NOV'; c.appendChild(b);
      }
      var l1 = document.createElement('i');
      var l2 = document.createElement('i'); l2.className = 's';
      var l3 = document.createElement('i'); l3.className = 't';
      c.appendChild(l1); c.appendChild(l2); c.appendChild(l3);
      stack.appendChild(c);
    }
    if (label) label.textContent = n + ' entries, one a day';
    if (reduce) { stack.style.transform = 'rotateX(16deg) rotateY(-22deg) translate3d(0,' + lift + 'px,0)'; return; }
    var rx = 16, ry = -22, tx = 16, ty = -22;
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - 0.5;
      var dy = (e.clientY - r.top) / r.height - 0.5;
      tx = 16 - dy * 14; ty = -22 + dx * 18;
    }, { passive: true });
    stage.addEventListener('pointerleave', function () { tx = 16; ty = -22; });
    (function loop() {
      rx += (tx - rx) * 0.08; ry += (ty - ry) * 0.08;
      var sc = Math.min(1, window.scrollY / 500);
      stack.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + (ry - sc * 12).toFixed(2) + 'deg) translate3d(0,' + lift + 'px,0)';
      requestAnimationFrame(loop);
    })();
  }

  function revealDoors() {
    var doors = document.querySelectorAll('.door');
    if (!doors.length) return;
    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(doors, function (d) { d.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var i = Number(e.target.dataset.i || 0);
        e.target.style.transitionDelay = (i * 90) + 'ms';
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.15 });
    Array.prototype.forEach.call(doors, function (d) { io.observe(d); });
  }

  function tiltEntry() {
    var card = $('entryCard');
    if (!card) return;
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - 0.5;
      var dy = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = 'perspective(800px) rotateX(' + (-dy * 6).toFixed(2) + 'deg) rotateY(' + (dx * 8).toFixed(2) + 'deg)';
    });
    card.addEventListener('pointerleave', function () { card.style.transform = ''; });
  }

/* ---------- v3 home: chapters, cloud, wordmark ---------- */
  var CH = [
    {
      id: 'intro', word: 'NOTICED', numeral: '1 LINE', role: 'one a day, kept',
      lead: 'Your work, kept. Then turned into the next thing.',
      work: 'Nobody keeps a record of their own work. The fresher has none, the switcher has a stale one, and everyone goes blank at appraisal. Noticed keeps it, one line at a time, and hands it back when it counts.',
      meta: 'One line a day. Private by default.',
      tone: 'dark', shape: 'knot',
      right: [
        { label: 'What it is', items: ['One line a day, in your words', 'Kept private by default', 'Comes back as a resume point, a post or a self review', 'Or a work test score a hiring manager can open'] },
        { label: 'Start here', links: [{ t: 'Take the work test', tag: '20 min', act: 'test' }, { t: 'See the hiring view', tag: 'sample', act: 'hiring' }] }
      ],
      pills: [{ t: '27 NOV', x: 21, y: 33 }, { t: 'resume', x: 78, y: 29 }, { t: 'self review', x: 81, y: 45, hot: 1 }, { t: 'post', x: 17, y: 49 }]
    },
    {
      id: 'fresher', word: 'FRESHER', numeral: '0', role: 'years of work to show',
      lead: 'No experience to show, and a resume that looks like everyone else.',
      work: 'College projects, internships and part time work are still work. Noticed turns them into a first resume, a first answer to tell me about yourself, and a work test score a hiring manager can open.',
      meta: 'For anyone in the first two years.',
      tone: 'light', shape: 'sphere',
      right: [
        { label: 'What you get', items: ['A first resume, built from college and internship work', 'Ten answers for interviews, in your words', 'A work test score out of 100', 'The bar is 70, and you can take it again'] },
        { label: 'Next', links: [{ t: 'Take the work test', tag: 'free', act: 'test' }] }
      ],
      pills: [{ t: 'no record yet', x: 20, y: 30, hot: 1 }, { t: 'first resume', x: 78, y: 34 }, { t: 'score 78', x: 76, y: 48 }]
    },
    {
      id: 'switcher', word: 'SWITCHER', numeral: '2 — 6', role: 'years in, and no proof',
      lead: 'Your best work is two years old and you cannot prove any of it.',
      work: 'Rebuild the year in 15 minutes. Noticed asks what you did, month by month, and keeps the answers. Then it gives you the points that match the job you are going for, and two people worth a message, with the note written from your work.',
      meta: 'You send every message yourself.',
      tone: 'dark', shape: 'helix',
      right: [
        { label: 'What you get', items: ['A year rebuilt in 15 minutes', 'Resume points matched to the role', 'Two people worth a message', 'The note, written from your entries'] },
        { label: 'Cost', links: [{ t: 'Free to rebuild', tag: 'free', act: 'money' }] }
      ],
      pills: [{ t: 'jan — dec', x: 19, y: 31 }, { t: 'matched points', x: 79, y: 33, hot: 1 }, { t: 'the note', x: 76, y: 47 }]
    },
    {
      id: 'linkedin', word: 'LINKEDIN', numeral: '1 / WEEK', role: 'one entry, one post',
      lead: 'You do not know who to ask, what to write, or what to say on someone else\u2019s post.',
      work: 'One entry a week becomes a post in your own voice. Noticed also finds three people worth connecting to and a comment you can actually post. You send everything yourself, from your own account.',
      meta: 'Free connection notes, always.',
      tone: 'light', shape: 'grid',
      right: [
        { label: 'What you get', items: ['A post a week, in your voice', 'Three people worth connecting to', 'A comment you can post today', 'A public page you choose what to show on'] },
        { label: 'Next', links: [{ t: 'See a public page', tag: 'sample', act: 'hiring' }] }
      ],
      pills: [{ t: 'week 04', x: 21, y: 29 }, { t: '3 people', x: 79, y: 31, hot: 1 }, { t: 'your voice', x: 74, y: 46 }]
    },
    {
      id: 'appraisal', word: 'APPRAISAL', numeral: '1 HOUR', role: 'instead of a lost weekend',
      lead: 'You did the work and forgot all of it by the time it is written down.',
      work: 'Your self review is written from your own entries, with the source under every line. It leaves one question for you: what I want next year.',
      meta: 'March is not a memory test.',
      tone: 'dark', shape: 'box',
      right: [
        { label: 'What you get', items: ['A self review from your entries', 'The source under every line', 'Your numbers in one place', 'One pack, no monthly plan'] },
        { label: 'Cost', links: [{ t: 'A pack is \u20b9199', tag: 'one time', act: 'money' }] }
      ],
      pills: [{ t: 'q1', x: 18, y: 32 }, { t: 'source under it', x: 78, y: 30, hot: 1 }, { t: 'my review', x: 77, y: 47 }]
    },
    {
      id: 'log', word: 'THE LOG', numeral: '60 SEC', role: 'a day, that is the habit',
      lead: 'One line a day. That is the whole habit.',
      work: 'Write what you did, in your own words, in a minute, or say it as a 30 second voice note. What you did, who it helped, any number that moved. Noticed keeps it, and every later thing it writes shows which entry it came from.',
      meta: 'One line, or a voice note.',
      tone: 'light', shape: 'spiral',
      right: [
        { label: 'How it works', items: ['You log it: one line, in your words', 'It is kept: a year of entries, private', 'It comes back: a point, a post, a review', 'Each line shows its source'] },
        { label: 'Start here', links: [{ t: 'Start your record', tag: 'free', act: 'start' }] }
      ],
      pills: [{ t: '01 you log it', x: 19, y: 30 }, { t: '02 it is kept', x: 77, y: 33 }, { t: '03 it comes back', x: 74, y: 47, hot: 1 }]
    },
    {
      id: 'test', word: 'WORK TEST', numeral: '10', role: 'questions, twenty minutes, one attempt',
      lead: 'Round 1 Pass. A real work test for entry level sales.',
      work: 'Ten questions, twenty minutes, a score out of 100. Clear the bar and your work goes to hiring managers who agreed to look, with your call opening and your writing attached. No resumes.',
      meta: 'Six choices, four written answers.',
      tone: 'dark', shape: 'dial',
      right: [
        { label: 'What it is', items: ['The work, not general aptitude', 'The clock runs once', 'The bar is 70', 'Free, and you keep the score'] },
        { label: 'Take it', links: [{ t: 'Start the work test', tag: '20 min', act: 'test' }, { t: 'See the hiring view', tag: 'sample', act: 'hiring' }] }
      ],
      pills: [{ t: 'the call', x: 18, y: 31 }, { t: 'the email', x: 79, y: 30 }, { t: 'score 78', x: 77, y: 46, hot: 1 }, { t: 'bar 70', x: 21, y: 47 }]
    },
    {
      id: 'money', word: 'FREE', numeral: '\u20b90', role: 'to keep a record',
      lead: 'Free to keep a record. \u20b9199 when you need a pack.',
      work: 'No monthly plan. No placement fee. One pack, when you need it: an appraisal self review, resume points, or a month of LinkedIn posts.',
      meta: 'We do not promise a job. Ever.',
      tone: 'light', shape: 'coin',
      right: [
        { label: 'The money', items: ['Free: the record, the entries, the rebuild', 'Free: the work test, the score, the breakdown', 'Free: find and apply, with real job links', '\u20b9199: a pack, with the source under every line'] },
        { label: 'Privacy', links: [{ t: 'Only you see your record', tag: 'default', act: 'start' }] }
      ],
      pills: [{ t: 'free', x: 20, y: 31 }, { t: '\u20b9199', x: 78, y: 32, hot: 1 }, { t: 'no placement fee', x: 75, y: 47 }]
    },
    {
      id: 'start', word: 'START', numeral: 'NOW', role: 'one line is enough',
      lead: 'Start with one line.',
      work: 'Write what you did today. That is the whole first step. Nothing goes public unless you choose it, and your company never gets access.',
      meta: 'No account needed to look around.',
      tone: 'dark', shape: 'column',
      right: [
        { label: 'Start here', items: ['Log one line from today', 'Take the work test', 'Or look at the hiring view'] },
        { label: 'Contact', links: [{ t: 'Take the work test', tag: '20 min', act: 'test' }, { t: 'Back to the top', tag: '01', act: 'top' }] }
      ],
      pills: [{ t: 'today', x: 21, y: 33 }, { t: 'one line', x: 78, y: 34, hot: 1 }]
    }
  ];
  var RAIL = ['Intro', 'Fresher', 'Switcher', 'LinkedIn', 'Appraisal', 'The log', 'Work test', 'Money', 'Start'];

/* ---------- v3 home engine ---------- */
  function initScene() {
    var stage = $('stage'), wm = $('wordmark'), pL = $('pLeft'), pR = $('pRight'),
      rail = $('rail'), cue = $('cue'), cueText = $('cueText'), rules = $('rules'),
      pillsBox = $('pills'), space = $('space'), canvas = $('cloud'), goStart = $('goStart');
    if (!stage || !wm || !rail || !canvas) return;

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var idx = -1;

    /* room rules */
    (function () {
      var h = '', i;
      for (i = 1; i < 5; i++) h += '<i class="v" style="left:' + (i * 20) + '%"></i>';
      for (i = 1; i < 7; i++) h += '<i class="h" style="top:' + (i * 100 / 7).toFixed(2) + '%"></i>';
      rules.innerHTML = h;
    })();

    /* rail */
    RAIL.forEach(function (name, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'stop';
      b.innerHTML = '<b>' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</b><i>' + name + '</i>';
      b.addEventListener('click', function () { go(i); });
      rail.appendChild(b);
    });
    space.style.height = (CH.length * 100) + 'vh';

    function setWord(word) {
      var out = '', i;
      for (i = 0; i < word.length; i++) {
        var c = word[i] === ' ' ? '&nbsp;' : word[i];
        out += '<span><i style="animation-delay:' + (reduce ? 0 : i * 0.035) + 's">' + c + '</i></span>';
      }
      wm.innerHTML = out;
    }

    function block(b) {
      var h = '<p class="label">' + b.label + '</p>';
      if (b.items) {
        h += '<ul class="did">' + b.items.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
      } else {
        h += '<ul class="projects">' + b.links.map(function (l) {
          return '<li><button class="act" type="button" data-act="' + l.act + '">' + l.t + '</button>' +
            (l.tag ? '<span class="tag">' + l.tag + '</span>' : '') + '</li>';
        }).join('') + '</ul>';
      }
      return h;
    }

    function set(i) {
      i = Math.max(0, Math.min(CH.length - 1, i));
      if (i === idx) return;
      idx = i;
      var ch = CH[i];

      document.body.setAttribute('data-tone', ch.tone);
      setWord(ch.word);

      pL.innerHTML =
        '<p class="numeral">' + ch.numeral + '</p>' +
        '<p class="role">' + ch.role + '</p>' +
        '<p class="lead">' + ch.lead + '</p>' +
        '<p class="work">' + ch.work + '</p>' +
        '<p class="team">' + ch.meta + '</p>';
      pR.innerHTML = ch.right.map(block).join('');

      pL.classList.remove('go'); pR.classList.remove('go');
      void pL.offsetWidth; void pR.offsetWidth;
      pL.classList.add('go'); pR.classList.add('go');

      var narrow = window.innerWidth < 760;
      pillsBox.innerHTML = ch.pills.map(function (p, k) {
        var px = 50 + (p.x - 50) * (narrow ? 1 : 0.6);
        var top = p.y + '%';
        if (narrow) top = (8 + Math.max(0, Math.min(1, (p.y - 29) / 20)) * 16).toFixed(1) + '%';
        return '<span class="pill' + (p.hot ? ' hot' : '') + '" style="left:' + px.toFixed(1) + '%;top:' + top + ';animation-delay:' + (k * 0.7) + 's">' + p.t + '</span>';
      }).join('');
      requestAnimationFrame(function () {
        Array.prototype.forEach.call(pillsBox.children, function (n) { n.setAttribute('data-on', ''); });
      });

      Array.prototype.forEach.call(rail.children, function (n, k) {
        n.setAttribute('aria-current', k === i ? 'true' : 'false');
      });

      var nx = CH[i + 1];
      cueText.textContent = nx ? 'Next: ' + RAIL[i + 1] : 'Back to the top';
      cloud.shape(i);
    }

    function go(i) {
      i = Math.max(0, Math.min(CH.length - 1, i));
      set(i);
      window.scrollTo({ top: i * window.innerHeight, behavior: reduce ? 'auto' : 'smooth' });
    }

    cue.addEventListener('click', function (e) {
      e.preventDefault();
      go(idx + 1 >= CH.length ? 0 : idx + 1);
    });
    if (goStart) goStart.addEventListener('click', function (e) { e.preventDefault(); go(8); });

    pR.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var a = b.getAttribute('data-act');
      if (a === 'test') location.hash = '#/test';
      else if (a === 'hiring') location.hash = '#/hiring';
      else if (a === 'money') go(7);
      else if (a === 'start') go(8);
      else if (a === 'top') go(0);
    });

    /* scroll drives the chapter */
    var ticking = false, snapTimer = null;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        if (!document.body.classList.contains('home')) return;
        var vh = window.innerHeight || 1;
        var i = Math.round(window.scrollY / vh);
        if (i !== idx) set(i);
      });
      if (snapTimer) clearTimeout(snapTimer);
      snapTimer = setTimeout(function () {
        snapTimer = null;
        if (!document.body.classList.contains('home')) return;
        var vh = window.innerHeight || 1;
        var y = Math.round(window.scrollY / vh) * vh;
        if (Math.abs(window.scrollY - y) < 2) return;
        window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
      }, 120);
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (!document.body.classList.contains('home')) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); go(idx + 1); }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(idx - 1); }
    });

    /* ---------- the dot cloud ---------- */
    var cloud = (function () {
      var ctx = canvas.getContext('2d');
      var N = 0, cur = [], tgt = [], W = 0, H = 0, dpr = 1, raf = null;
      var rot = 0, tilt = 0, tx = 0, ty = 0, col = [236, 233, 227], want = 0;
      var narrow = window.innerWidth < 760;

      function rnd(i, s) { var x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }

      var S = {
        knot: function (i, n) {
          var t = i / n * Math.PI * 2, r = 0.55 + 0.3 * Math.cos(3 * t);
          return [r * Math.cos(2 * t), r * Math.sin(2 * t), 0.34 * Math.sin(3 * t)];
        },
        sphere: function (i, n) {
          var y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.399963;
          return [Math.cos(th) * r * 0.86, y * 0.86, Math.sin(th) * r * 0.86];
        },
        helix: function (i, n) {
          var t = i / n * Math.PI * 7;
          return [0.42 * Math.cos(t), (i / n - 0.5) * 1.55, 0.42 * Math.sin(t)];
        },
        grid: function (i, n) {
          var k = Math.ceil(Math.sqrt(n)), c = i % k, r = Math.floor(i / k);
          return [(c / (k - 1) - 0.5) * 1.7, (r / (k - 1) - 0.5) * 1.7, (rnd(i, 3) - 0.5) * 0.07];
        },
        box: function (i, n) {
          var f = i % 6, a = rnd(i, 1) - 0.5, b = rnd(i, 2) - 0.5, s = 0.62;
          if (f === 0) return [a * 2 * s, b * 2 * s, -s];
          if (f === 1) return [a * 2 * s, b * 2 * s, s];
          if (f === 2) return [-s, a * 2 * s, b * 2 * s];
          if (f === 3) return [s, a * 2 * s, b * 2 * s];
          if (f === 4) return [a * 2 * s, -s, b * 2 * s];
          return [a * 2 * s, s, b * 2 * s];
        },
        spiral: function (i, n) {
          var t = i / n * Math.PI * 9, r = 0.12 + 0.86 * (i / n);
          return [r * Math.cos(t), (rnd(i, 4) - 0.5) * 0.05, r * Math.sin(t)];
        },
        dial: function (i, n) {
          var a = i / n * Math.PI * 2, r = 0.86 + (i % 9) * 0.004;
          return [r * Math.cos(a), r * Math.sin(a), (rnd(i, 5) - 0.5) * 0.04];
        },
        coin: function (i, n) {
          if (i % 3 === 0) {
            var r = Math.sqrt(rnd(i, 6)) * 0.85, a = rnd(i, 7) * Math.PI * 2;
            return [r * Math.cos(a), r * Math.sin(a), (i % 2 ? 1 : -1) * 0.09];
          }
          var ang = i / n * Math.PI * 2;
          return [0.85 * Math.cos(ang), 0.85 * Math.sin(ang), (rnd(i, 9) - 0.5) * 0.2];
        },
        column: function (i, n) {
          var a = i / n * Math.PI * 6;
          return [0.42 * Math.cos(a), (i / n - 0.5) * 1.5, 0.42 * Math.sin(a)];
        }
      };
      var ORDER = ['knot', 'sphere', 'helix', 'grid', 'box', 'spiral', 'dial', 'coin', 'column'];

      function tone() {
        var v = getComputedStyle(document.body).getPropertyValue('--dot').trim();
        if (v.charAt(0) === '#') {
          var h = v.slice(1);
          if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
          col = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
        }
      }

      function build() {
        var r = canvas.getBoundingClientRect();
        W = r.width || window.innerWidth; H = r.height || window.innerHeight;
        dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        narrow = window.innerWidth < 760;
        N = narrow ? 2600 : 6000;
        cur = []; tgt = [];
        var name = ORDER[want] || 'knot';
        for (var i = 0; i < N; i++) {
          var p = S[name](i, N);
          var j = i % 14 === 0 ? 0.85 : 0.075;
          tgt.push([p[0] + (rnd(i, 11) - 0.5) * j, p[1] + (rnd(i, 12) - 0.5) * j, p[2] + (rnd(i, 13) - 0.5) * j]);
          cur.push([tgt[i][0], tgt[i][1], tgt[i][2]]);
        }
      }

      function shape(i) {
        want = i;
        var name = ORDER[i] || 'knot';
        tgt = [];
        for (var k = 0; k < N; k++) {
          var p = S[name](k, N);
          var j = k % 14 === 0 ? 0.85 : 0.075;
          tgt.push([p[0] + (rnd(k, 11) - 0.5) * j, p[1] + (rnd(k, 12) - 0.5) * j, p[2] + (rnd(k, 13) - 0.5) * j]);
        }
      }

      function draw() {
        ctx.clearRect(0, 0, W, H);
        var cx = W / 2, cy = narrow ? H * 0.185 : H * 0.385;
        var R = narrow ? W * 0.26 : Math.min(W, H) * 0.225;
        var rr = rot + ty * 0.6;
        var tb = tilt + 0.42;
        var f = 1.75, cosr = Math.cos(rr), sinr = Math.sin(rr), cost = Math.cos(tb), sint = Math.sin(tb);
        var rgb = col[0] + ',' + col[1] + ',' + col[2];
        for (var i = 0; i < N; i++) {
          var c = cur[i], t = tgt[i];
          if (!reduce) {
            c[0] += (t[0] - c[0]) * 0.05;
            c[1] += (t[1] - c[1]) * 0.05;
            c[2] += (t[2] - c[2]) * 0.05;
          } else { c[0] = t[0]; c[1] = t[1]; c[2] = t[2]; }
          var x1 = c[0] * cosr + c[2] * sinr;
          var z1 = -c[0] * sinr + c[2] * cosr;
          var y1 = c[1] * cost - z1 * sint;
          var z2 = c[1] * sint + z1 * cost;
          var sc = f / (f + z2);
          var sx = cx + x1 * R * sc, sy = cy + y1 * R * sc;
          var a = 0.18 + 0.62 * Math.max(0, Math.min(1, (sc - 0.58) / 0.78));
          var s = Math.min(2, 1.2 * sc);
          ctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')';
          ctx.fillRect(sx, sy, s, s);
        }
        if (!reduce) { rot += 0.0022; }
        raf = requestAnimationFrame(draw);
      }

      build();
      tone();
      draw();

      window.addEventListener('resize', function () { build(); tone(); });
      window.addEventListener('pointermove', function (e) {
        var nx = (e.clientX / window.innerWidth - 0.5);
        var ny = (e.clientY / window.innerHeight - 0.5);
        tx = ny * 0.34; ty = nx * 0.5;
      }, { passive: true });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = null; }
        else if (!raf) { raf = requestAnimationFrame(draw); }
      });
      (function loop() {
        tilt += (tx - tilt) * 0.06;
        requestAnimationFrame(loop);
      })();

      return {
        shape: function (i) { shape(i); tone(); }
      };
    })();

    set(0);
    setTimeout(function () { set(0); }, 30);
    window.addEventListener('hashchange', function () {
      if (location.hash === '' || location.hash === '#/') { setTimeout(function () { set(0); }, 40); }
    });
  }

  /* test seam, used by the automated page check */
  window.__noticed = {
    start: startTest,
    finish: finish,
    answer: function (i, v) { state.answers[i] = v; save(); },
    get state() { return state; }
  };
})();
