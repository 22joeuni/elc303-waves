/* ELC303 revision site — gate, tabs, per-code local profile */
(function () {
  'use strict';

  var K_ACTIVE = 'elc303.v1.active';
  var K_PREFIX = 'elc303.v1.p.';
  var TOTAL = document.querySelectorAll('.q').length;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var code = null;
  var prof = null;
  var saveTimer = null;

  function blank() { return { star: {}, wrong: {}, notes: {}, opened: {}, notice: false }; }

  function loadProfile(c) {
    try {
      var raw = localStorage.getItem(K_PREFIX + c);
      if (!raw) return null;
      var p = JSON.parse(raw);
      return {
        star: p.star || {}, wrong: p.wrong || {}, notes: p.notes || {},
        opened: p.opened || {}, notice: !!p.notice
      };
    } catch (e) { return null; }
  }

  function save() {
    if (!code || !prof) return;
    try { localStorage.setItem(K_PREFIX + code, JSON.stringify(prof)); } catch (e) {}
  }

  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 250);
  }

  /* ---------- gate ---------- */

  function normalize(v) { return String(v || '').replace(/\s+/g, '').toUpperCase(); }

  function showApp() {
    $('#gate').hidden = true;
    $('#app').hidden = false;
    $('#codeChip').textContent = 'كود ' + code;
    if (!prof.notice) {
      $('#notice').hidden = false;
      prof.notice = true;
      save();
    } else {
      $('#notice').hidden = true;
    }
    paint();
    window.scrollTo(0, 0);
  }

  function showGate(prefill) {
    $('#app').hidden = true;
    $('#gate').hidden = false;
    $('#gateInput').value = prefill || '';
    $('#gateErr').hidden = true;
    setTimeout(function () { try { $('#gateInput').focus(); } catch (e) {} }, 60);
  }

  $('#gateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var c = normalize($('#gateInput').value);
    if (c.length < 3) { $('#gateErr').hidden = false; return; }
    code = c;
    prof = loadProfile(c) || blank();
    save();
    try { localStorage.setItem(K_ACTIVE, c); } catch (err) {}
    showApp();
  });

  /* ---------- tabs ---------- */

  function tab(name) {
    $$('.tab').forEach(function (b) {
      var on = b.dataset.tab === name;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['q', 'f', 'p', 'me'].forEach(function (n) { $('#pane-' + n).hidden = n !== name; });
    if (name === 'me') paintMe();
    window.scrollTo(0, 0);
  }

  $$('.tab').forEach(function (b) {
    b.addEventListener('click', function () { tab(b.dataset.tab); });
  });
  $('#codeChip').addEventListener('click', function () { tab('me'); });

  /* ---------- questions ---------- */

  function openCard(art, open) {
    var head = $('.qhead', art);
    var body = $('.qbody', art);
    head.setAttribute('aria-expanded', open ? 'true' : 'false');
    body.hidden = !open;
    if (open) {
      prof.opened[art.dataset.id] = 1;
      saveSoon();
    }
  }

  $$('.q').forEach(function (art) {
    var head = $('.qhead', art);
    head.addEventListener('click', function () {
      openCard(art, $('.qbody', art).hidden);
    });

    var rev = $('.reveal', art);
    rev.addEventListener('click', function () {
      var sol = $('.solution', art);
      var opening = sol.hidden;
      sol.hidden = !opening;
      rev.setAttribute('aria-expanded', opening ? 'true' : 'false');
      rev.textContent = opening ? 'اقفل الإجابة' : 'اعرض الإجابة';
    });

    $$('.act', art).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = art.dataset.id;
        var kind = b.dataset.act;
        var on = !prof[kind][id];
        if (on) { prof[kind][id] = 1; } else { delete prof[kind][id]; }
        save();
        paintCard(art);
        paintCounts();
        if ($('#pane-me').hidden === false) paintMe();
      });
    });

    var note = $('.note', art);
    note.addEventListener('input', function () {
      var v = note.value;
      if (v.trim()) { prof.notes[art.dataset.id] = v; } else { delete prof.notes[art.dataset.id]; }
      saveSoon();
      paintCard(art);
      paintCounts();
    });
  });

  function paintCard(art) {
    var id = art.dataset.id;
    art.classList.toggle('is-star', !!prof.star[id]);
    art.classList.toggle('is-wrong', !!prof.wrong[id]);
    var st = $('.act.star', art), wr = $('.act.wrong', art);
    st.setAttribute('aria-pressed', prof.star[id] ? 'true' : 'false');
    wr.setAttribute('aria-pressed', prof.wrong[id] ? 'true' : 'false');
    $('.ico', st).textContent = prof.star[id] ? '★' : '☆';
    st.classList.toggle('on', !!prof.star[id]);
    wr.classList.toggle('on', !!prof.wrong[id]);
    var n = $('.note', art);
    if (document.activeElement !== n) n.value = prof.notes[id] || '';
  }

  function counts() {
    return {
      star: Object.keys(prof.star).length,
      wrong: Object.keys(prof.wrong).length,
      note: Object.keys(prof.notes).filter(function (k) { return (prof.notes[k] || '').trim(); }).length,
      opened: Object.keys(prof.opened).length
    };
  }

  function paintCounts() {
    var c = counts();
    $$('.cnt[data-c="star"]').forEach(function (e) { e.textContent = c.star; });
    $$('.cnt[data-c="wrong"]').forEach(function (e) { e.textContent = c.wrong; });
    $$('.cnt[data-c="note"]').forEach(function (e) { e.textContent = c.note; });
  }

  /* ---------- filters ---------- */

  var filter = 'all';
  $$('.chip').forEach(function (b) {
    b.addEventListener('click', function () {
      filter = b.dataset.filter;
      $$('.chip').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      applyFilter();
    });
  });

  function matches(id) {
    if (filter === 'star') return !!prof.star[id];
    if (filter === 'wrong') return !!prof.wrong[id];
    if (filter === 'note') return !!(prof.notes[id] || '').trim();
    return true;
  }

  function applyFilter() {
    var any = false;
    $$('.sec').forEach(function (sec) {
      var shown = 0;
      $$('.q', sec).forEach(function (art) {
        var ok = matches(art.dataset.id);
        art.hidden = !ok;
        if (ok) shown++;
      });
      sec.hidden = shown === 0;
      if (shown) any = true;
    });
    $('#qEmpty').hidden = any;
  }

  /* ---------- my data ---------- */

  function chipFor(id) {
    var art = document.getElementById('q-' + id);
    var t = art ? $('.qtitle', art).textContent : id;
    return { id: id, t: t };
  }

  function listInto(el, ids, emptyMsg) {
    el.innerHTML = '';
    if (!ids.length) {
      var li = document.createElement('li');
      li.className = 'meempty';
      li.textContent = emptyMsg;
      el.appendChild(li);
      return;
    }
    ids.forEach(function (id) {
      var info = chipFor(id);
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'melink';
      b.innerHTML = '<span class="meid">' + id + '</span><span class="met">' + info.t + '</span>';
      b.addEventListener('click', function () { jumpTo(id); });
      li.appendChild(b);
      el.appendChild(li);
    });
  }

  function jumpTo(id) {
    tab('q');
    filter = 'all';
    $$('.chip').forEach(function (x) { x.classList.toggle('is-on', x.dataset.filter === 'all'); });
    applyFilter();
    var art = document.getElementById('q-' + id);
    openCard(art, true);
    setTimeout(function () { art.scrollIntoView({ block: 'start' }); }, 40);
  }

  function paintMe() {
    if (!prof) return;
    var c = counts();
    $('#meCode').textContent = code;
    $('#meOpened').textContent = c.opened + ' من ' + TOTAL;
    $('#meWrong').textContent = c.wrong;
    $('#meStar').textContent = c.star;
    $('#meNotes').textContent = c.note;
    listInto($('#listWrong'), Object.keys(prof.wrong), 'لسه مفيش أسئلة متعلّمة كغلط.');
    listInto($('#listStar'), Object.keys(prof.star), 'لسه مفيش أسئلة منجّمة.');
    var box = $('#listNotes');
    box.innerHTML = '';
    var ids = Object.keys(prof.notes).filter(function (k) { return (prof.notes[k] || '').trim(); });
    if (!ids.length) {
      var p = document.createElement('p');
      p.className = 'meempty';
      p.textContent = 'لسه مفيش ملاحظات. افتح أي سؤال واكتب تحتيه.';
      box.appendChild(p);
      return;
    }
    ids.forEach(function (id) {
      var info = chipFor(id);
      var d = document.createElement('div');
      d.className = 'menote';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'melink';
      b.innerHTML = '<span class="meid">' + id + '</span><span class="met">' + info.t + '</span>';
      b.addEventListener('click', function () { jumpTo(id); });
      var t = document.createElement('p');
      t.className = 'menotetext';
      t.textContent = prof.notes[id];
      d.appendChild(b);
      d.appendChild(t);
      box.appendChild(d);
    });
  }

  $('#btnReset').addEventListener('click', function () {
    if (!window.confirm('هيتصفّر ملفك على الجهاز ده: النجوم والأخطاء والملاحظات. الكود نفسه هيفضل. متأكد؟')) return;
    prof = blank();
    prof.notice = true;
    save();
    $$('.q').forEach(function (art) {
      openCard(art, false);
      var sol = $('.solution', art);
      if (!sol.hidden) { $('.reveal', art).click(); }
      paintCard(art);
    });
    paintCounts();
    paintMe();
    applyFilter();
  });

  $('#btnSwitch').addEventListener('click', function () {
    try { localStorage.removeItem(K_ACTIVE); } catch (e) {}
    code = null; prof = null;
    showGate('');
  });

  $('#noticeX').addEventListener('click', function () { $('#notice').hidden = true; });

  /* ---------- proofs ---------- */

  $$('.proof').forEach(function (art) {
    var head = $('.phead', art);
    head.addEventListener('click', function () {
      var body = $('.pbody', art);
      var open = body.hidden;
      head.setAttribute('aria-expanded', open ? 'true' : 'false');
      body.hidden = !open;
    });
  });

  /* ---------- boot ---------- */


  function paint() {
    $$('.q').forEach(paintCard);
    paintCounts();
    applyFilter();
    paintMe();
  }

  var active = null;
  try { active = localStorage.getItem(K_ACTIVE); } catch (e) {}
  if (active) {
    code = active;
    prof = loadProfile(active) || blank();
    showApp();
  } else {
    showGate('');
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
