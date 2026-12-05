/* Research Vault preview, round 11: Gemma gets smarter. Builds on window.RV (app.js) and window.RVGemma (more.js).
   - research answers anyone can ask, signed in or not: reading a COA, HPLC, mass spec, endotoxin, storage, RUO, the community
   - she remembers what you were just talking about ("and the 20mg?", "who sells it cheapest?") and forgives typos
   - answers stream in; comparisons open her wide view and fit without sideways scrolling
   - "Show me around": a spotlight tour of whatever page you're on
   - COA x-ray: an example certificate you tap through, line by line (clearly labelled as an example)
   - talk to her, where the browser supports speech recognition
   - cart answers list every vendor that carries each line, the top three first
   - the shop headline types itself
   Nothing here talks to researchvault.io; it all runs in this browser. Research use only: no dosing, no personal-use advice. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches, path = location.pathname, html = document.documentElement;
  var escH = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var FACE = '/next/gemma/' + (window.RV_FACE || 'gemma-head') + '.svg';
  var toast = function (m) { if (window.RVToast) window.RVToast(m); };
  var panel = $('#gemma-panel');
  var closePanel = function () { if (panel && panel.classList.contains('open')) { var x = $('[data-gemma-close]', panel); if (x) x.click(); } };
  var chips = function (list) { return '<div class="g-chips">' + list.map(function (c) { return c[0] === 'tour' ? '<button type="button" data-g-tour>' + escH(c[1]) + '</button>' : c[0] === 'href' ? '<a href="' + escH(c[2]) + '">' + escH(c[1]) + '</a>' : c[0] === 'xray' ? '<button type="button" data-gemma-ask="Show me an example COA">' + escH(c[1]) + '</button>' : '<button type="button" data-gemma-ask="' + escH(c[1]) + '">' + escH(c[1]) + '</button>'; }).join('') + '</div>'; };

  /* ================= the shop headline types itself ================= */
  (function typer() {
    var a = $('[data-type-a]'), b = $('[data-type-b]'); if (!a || !b) return;
    var h1 = a.closest('h1'), caret = $('.n-caret', h1), A = a.getAttribute('data-type-a'), W = b.getAttribute('data-type-b').split('|');
    a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true');
    if (RM) { if (caret) caret.remove(); return; }
    h1.classList.add('typing'); a.textContent = ''; b.textContent = '';
    var i = 0, j = 0, wi = 0, mode = 'a';
    var at = function (el) { if (caret && caret.previousSibling !== el) el.parentNode.insertBefore(caret, el.nextSibling); };
    var tick = function () {
      if (mode === 'a') { a.textContent = A.slice(0, ++i); at(a); if (i >= A.length) { mode = 'b'; return setTimeout(tick, 300); } return setTimeout(tick, 48 + Math.random() * 46); }
      var w = W[wi];
      if (mode === 'b') { b.textContent = w.slice(0, ++j); at(b); if (j >= w.length) { mode = 'del'; return setTimeout(tick, wi === 0 ? 2800 : 2100); } return setTimeout(tick, 58 + Math.random() * 50); }
      b.textContent = w.slice(0, --j); if (j <= 0) { wi = (wi + 1) % W.length; mode = 'b'; return setTimeout(tick, 340); } return setTimeout(tick, 30);
    };
    setTimeout(tick, 450);
  })();

  /* ================= her chat gets a wide view ================= */
  var userWide = false;
  function setWide(on) {
    if (!panel) return; panel.classList.toggle('wide', on);
    $$('[data-g-wide]').forEach(function (b) { b.setAttribute('aria-pressed', String(on)); var s = $('span', b); if (s) s.textContent = on ? 'Smaller' : 'Bigger'; b.title = on ? 'Make the chat smaller' : 'Make the chat bigger'; });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-g-wide]'); if (b) { userWide = true; setWide(!panel.classList.contains('wide')); } });
  var thread = panel && $('[data-gp="chat"]', panel);
  if (thread && window.MutationObserver) new MutationObserver(function () {        // a comparison or a multi-vendor cart lands: give it room
    if (userWide || panel.classList.contains('wide') || innerWidth < 900) return;
    var t = $$('.cmp-t, .n-tablewrap table, .pk, .cx', thread).filter(function (x) { return !x.hasAttribute('data-seen'); });
    if (!t.length) return; t.forEach(function (x) { x.setAttribute('data-seen', ''); }); setWide(true);
  }).observe(thread, { childList: true, subtree: true });

  /* ================= talk to her ================= */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
  if (SR) $$('[data-g-mic]').forEach(function (b) { b.hidden = false; });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-g-mic]'); if (!b || !SR) return;
    if (rec) { try { rec.stop(); } catch (x) { } return; }
    var f = b.closest('form'), inp = $('input', f), said = '', ph = inp.placeholder;
    try { rec = new SR(); } catch (x) { rec = null; return; }
    rec.lang = navigator.language || 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
    b.classList.add('on'); b.setAttribute('aria-label', 'Stop listening'); inp.placeholder = 'Listening… say your question'; f.classList.add('listening');
    rec.onresult = function (ev) { said = Array.prototype.map.call(ev.results, function (r) { return r[0].transcript; }).join(''); inp.value = said; };
    rec.onerror = function (ev) { if (/not-allowed|service-not-allowed/.test(ev.error)) toast('The microphone is blocked for this page. You can still type to me.'); else if (ev.error === 'no-speech') toast('I didn’t catch that. Tap the mic and try again?'); };
    rec.onend = function () {
      b.classList.remove('on'); b.setAttribute('aria-label', 'Talk to Gemma'); inp.placeholder = ph; f.classList.remove('listening'); rec = null;
      if (said.trim()) { if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true })); }
    };
    try { rec.start(); } catch (x) { rec = null; b.classList.remove('on'); }
  });

  /* ================= "Show me around": a spotlight tour of this page ================= */
  var TOURS = [
    [/^\/next\/$/, [
      ['.n-hero-l h1, .st-hero h1', 'Welcome to Research Vault', 'A research community first: vetted vendors, open lab reports, and people who test what they buy.'],
      ['.n-lab-card', 'Read a lab report', 'Tap the numbers on this example: lot, purity and identity, the three things to check on any COA.'],
      ['.n-stats, .st-ledger', 'The vault in numbers', 'Researchers in 100+ countries and every COA on file, open to anyone with a free account.'],
      ['.n-why-list, .st-std ol', 'Why researchers trust it', 'Every vendor is vetted before it’s listed, then scored on the lab reports it publishes.'],
      ['.n-gemma-card', 'That’s me!', 'Ask me about research topics, lab testing or the community. I show where my answers come from.'],
      ['.n-build-card', 'The cart agent', 'Pick compounds from lists, set your rules, and it finds the best mix across every vendor.'],
      ['.n-map', 'A global community', 'Researchers across the world, with a USA warehouse for domestic orders.'],
      ['.n-bento', 'Inside the vault', 'Discussions, vendor profiles, COAs and research guides.'],
      ['.n-faq-list', 'Questions, answered', 'The basics in one place. Or just ask me anything.']]],
    [/^\/next\/shop\/$/, [
      ['.n-typed', 'The shop', 'Every vetted vendor in one catalog, and every kit is 10 vials.'],
      ['[data-builder]', 'The cart agent', 'Add compounds, set how many, tick your rules, then run it. It shows every vendor that carries each line.'],
      ['.n-shop-side, .n-filters, aside', 'Filters', 'Narrow by vendor, warehouse, COA on file or saved compounds.'],
      ['.n-pc, .pc', 'A product card', 'Sizes, the sellers for that size, price per mg and the COA when there is one.']]],
    [/^\/next\/vendors\/[^/]+\/$/, [
      ['.n-vhero', 'A vendor’s record', 'Their name, warehouses and how long they’ve been in the vault.'],
      ['.n-gauge, .vh-gauge, [class*="gauge"]', 'COA coverage', 'The share of their listings with a certificate on file. Higher is better.'],
      ['[data-tabs]', 'Everything in one place', 'Products, COAs, vault tests, policies and verified reviews, a tab each.']]],
    [/^\/next\/coas\//, [
      ['.n-ph h1', 'Every certificate on file', 'Searchable by compound, vendor and lab.'],
      ['[data-cg-q]', 'Search', 'Type a compound to jump straight to its reports.'],
      ['.n-cg', 'Grouped by compound', 'Each report links to the original PDF. Always match the batch number to your vial.']]],
    [/^\/next\/members\//, [
      ['.n-ph h1', 'Membership', 'Free accounts see official prices; members get better pricing at every vendor.'],
      ['.rvc, [data-rvcard], .n-card3d', 'Your Research Vault card', 'Tap it to flip it.']]]
  ];
  var TAIL = [
    ['.n-gate .ng-card', 'Members area', 'This part of the vault opens with a free account. It takes a minute.'],
    ['.n-nav', 'Find your way', 'Every part of the vault is one click from here.'],
    ['[data-qs-open]', 'Search anything', 'Press / or ⌘K from any page to find a compound, vendor or page.'],
    ['.n-head .n-theme:not(.n-qsbtn):not(.n-cartbtn)', 'Light or dark', 'Pick the look you like. I’ll remember it.'],
    ['[data-acct]', 'Your account', 'Sign in with Google, Apple or email. It’s free.'],
    ['.gb-fig', 'And me', 'Tap me any time: I follow you around the whole site.']];
  var shown = function (el) { if (!el) return false; var r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  var first = function (sel) { return $$(sel).filter(shown)[0] || null; };
  var tourOn = null;
  function tour() {
    if (tourOn) return; closePanel();
    var say = $('[data-gb-say]'); if (say) { say.classList.remove('on'); say.hidden = true; }
    var m = TOURS.filter(function (t) { return t[0].test(path); })[0];
    var steps = (m ? m[1] : []).concat(TAIL).map(function (s) { return { el: first(s[0]), t: s[1], d: s[2] }; }).filter(function (s) { return s.el; });
    var seen = []; steps = steps.filter(function (s) { if (seen.indexOf(s.el) > -1) return false; seen.push(s.el); return true; }).slice(0, 9);
    if (!steps.length) return;
    var ov = document.createElement('div'); ov.className = 'g-tour'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'A tour of this page with Gemma');
    ov.innerHTML = '<div class="gt-hole"></div><div class="gt-card"><div class="gt-h"><img src="' + FACE + '" alt=""><span class="gt-n"></span><button type="button" class="gt-x" aria-label="End the tour">×</button></div>' +
      '<b class="gt-t"></b><p class="gt-d" aria-live="polite"></p><div class="gt-dots"></div><div class="gt-acts"><button type="button" class="gt-back">Back</button><button type="button" class="gt-next">Next</button></div></div>';
    document.body.appendChild(ov); html.classList.add('g-touring');
    var hole = $('.gt-hole', ov), card = $('.gt-card', ov), k = 0, back = $('.gt-back', ov), next = $('.gt-next', ov), last = document.activeElement;
    $('.gt-dots', ov).innerHTML = steps.map(function () { return '<i></i>'; }).join('');
    var place = function () {
      var s = steps[k]; if (!s) return; var r = s.el.getBoundingClientRect(), pad = 10, vw = innerWidth, vh = innerHeight;
      var top = Math.max(8, r.top - pad), bot = Math.min(vh - 8, r.bottom + pad), left = Math.max(8, r.left - pad), right = Math.min(vw - 8, r.right + pad);
      if (bot - top < 40) { top = Math.max(8, Math.min(vh - 48, r.top - pad)); bot = top + 40; }
      hole.style.top = top + 'px'; hole.style.left = left + 'px'; hole.style.width = (right - left) + 'px'; hole.style.height = (bot - top) + 'px';
      var cw = card.offsetWidth, ch = card.offsetHeight, cy, cx = Math.min(Math.max(12, left + (right - left) / 2 - cw / 2), vw - cw - 12);
      var mid = Math.min(Math.max(12, top + (bot - top) / 2 - ch / 2), vh - ch - 12);
      if (vh - bot >= ch + 20) cy = bot + 14; else if (top >= ch + 20) cy = top - ch - 14;
      else if (left >= cw + 28) { cy = mid; cx = left - cw - 14; } else if (vw - right >= cw + 28) { cy = mid; cx = right + 14; }   // tall blocks: beside them
      else cy = vh - ch - 14;
      card.style.top = Math.max(12, cy) + 'px'; card.style.left = cx + 'px';
    };
    var show = function (i) {
      k = Math.max(0, Math.min(steps.length - 1, i)); var s = steps[k];
      $('.gt-n', ov).textContent = (k + 1) + ' of ' + steps.length; $('.gt-t', ov).textContent = s.t; $('.gt-d', ov).textContent = s.d;
      $$('.gt-dots i', ov).forEach(function (d, n) { d.classList.toggle('on', n === k); });
      back.disabled = k === 0; next.textContent = k === steps.length - 1 ? 'Done' : 'Next';
      card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
      var r = s.el.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 40) s.el.scrollIntoView({ block: r.height > innerHeight * .7 ? 'start' : 'center', behavior: RM ? 'auto' : 'smooth' });
      place(); setTimeout(place, 380); setTimeout(function () { var q = s.el.getBoundingClientRect(); if (steps[k] === s && (q.bottom < 40 || q.top > innerHeight - 40)) s.el.scrollIntoView({ block: 'center', behavior: 'instant' }); place(); }, 800);   // if smooth scrolling stalls, jump
      var b = $('[data-g-buddy]'); if (b) { b.classList.remove('gb-look'); void b.offsetWidth; b.classList.add('gb-look'); setTimeout(function () { b.classList.remove('gb-look'); }, 1700); }
    };
    var end = function (done) {
      ov.remove(); html.classList.remove('g-touring'); removeEventListener('scroll', place, true); removeEventListener('resize', place); document.removeEventListener('keydown', keys, true); tourOn = null;
      if (last && last.focus) try { last.focus(); } catch (x) { }
      if (done && window.RVBuddy && window.RVBuddy.say) window.RVBuddy.say('That’s the tour! Ask me anything, any time.', null, { force: true, mood: 'cheer', acts: [{ label: 'Ask me something', open: 1 }] });
    };
    var keys = function (e) { if (e.key === 'Escape') { e.preventDefault(); end(false); } else if (e.key === 'ArrowRight') { e.preventDefault(); if (k < steps.length - 1) show(k + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); show(k - 1); } };
    back.addEventListener('click', function () { show(k - 1); });
    next.addEventListener('click', function () { if (k >= steps.length - 1) end(true); else show(k + 1); });
    $('.gt-x', ov).addEventListener('click', function () { end(false); });
    addEventListener('scroll', place, true); addEventListener('resize', place); document.addEventListener('keydown', keys, true);
    tourOn = end; show(0); setTimeout(function () { next.focus(); }, 60);
    if (window.RVSay) window.RVSay('hi');
  }
  window.RVTour = tour;
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-g-tour]'); if (b) { e.preventDefault(); setTimeout(tour, panel && panel.classList.contains('open') ? 260 : 0); } });

  /* ================= COA x-ray: an example certificate, tapped through line by line ================= */
  var CX = [['Sample', 'Example peptide · 10 mg', 'What was tested', 'The compound and the amount. It should match the label on your vial exactly.'],
    ['Batch / lot', 'EX-2611-04', 'The batch number', 'The most important match of all: the lot on the certificate must be the lot on your vial. A COA for a different batch tells you nothing about yours.'],
    ['Tested', 'Nov 12, 2026', 'The test date', 'When this batch was tested. Recent is reassuring; an old date on a fresh batch is a question worth asking the vendor.'],
    ['Identity · LC-MS', 'Conforms · 1,419.5 Da', 'Is it the right molecule?', 'Mass spectrometry weighs the molecule. “Conforms” means the measured mass matched the expected one, so it’s the compound on the label.'],
    ['Purity · HPLC', '99.2%', 'How pure is it?', 'HPLC separates the sample and measures how much of it is the target peptide. Many research suppliers aim for 98% or higher. Purity says how clean it is, not what it is: that’s identity’s job.'],
    ['Verify', 'Report ID + QR code', 'Can you check it?', 'A real report can be verified on the lab’s own site, by report ID, QR code or link. If it can’t be verified, treat it with caution.']];
  function xray() {
    return '<div class="cx" data-cx-k="0"><div class="cx-doc" role="group" aria-label="An example certificate of analysis">' +
      '<div class="cx-hd"><span class="cx-lab"><b>Example Analytical Lab</b><small>Certificate of analysis · example only</small></span><span class="cx-seal" aria-hidden="true">EX</span></div>' +
      CX.map(function (c, k) { return '<button type="button" class="cx-r' + (k === 0 ? ' on' : '') + '" data-cx="' + k + '"><i>' + (k + 1) + '</i><span>' + escH(c[0]) + '</span><b>' + escH(c[1]) + '</b>' + (k === 4 ? '<em class="cx-bar"><s style="width:99.2%"></s></em>' : '') + '</button>'; }).join('') +
      '</div><div class="cx-note"><b data-cx-t>1 · ' + escH(CX[0][2]) + '</b><p data-cx-d>' + escH(CX[0][3]) + '</p></div>' +
      '<div class="cx-nav"><button type="button" data-cx-step="-1" disabled>Back</button><span data-cx-n>1 of ' + CX.length + '</span><button type="button" data-cx-step="1">Next</button></div>' +
      '<p class="g-note">An example layout for learning, not a real certificate. Real COAs for every vault product are on the COAs page.</p></div>';
  }
  var cxGo = function (box, k) {
    k = Math.max(0, Math.min(CX.length - 1, k)); box.setAttribute('data-cx-k', k);
    $$('.cx-r', box).forEach(function (r, n) { r.classList.toggle('on', n === k); });
    $('[data-cx-t]', box).textContent = (k + 1) + ' · ' + CX[k][2]; $('[data-cx-d]', box).textContent = CX[k][3]; $('[data-cx-n]', box).textContent = (k + 1) + ' of ' + CX.length;
    $('[data-cx-step="-1"]', box).disabled = k === 0; var nx = $('[data-cx-step="1"]', box); nx.disabled = false; nx.textContent = k === CX.length - 1 ? 'Got it' : 'Next';
    var note = $('.cx-note', box); note.classList.remove('in'); void note.offsetWidth; note.classList.add('in');
  };
  document.addEventListener('click', function (e) {
    var r = e.target.closest && e.target.closest('[data-cx]'); if (r) { cxGo(r.closest('.cx'), +r.getAttribute('data-cx')); return; }
    var s = e.target.closest && e.target.closest('[data-cx-step]'); if (!s) return;
    var box = s.closest('.cx'), k = +box.getAttribute('data-cx-k'), d = +s.getAttribute('data-cx-step');
    if (d > 0 && k === CX.length - 1) { s.disabled = true; s.textContent = 'Nice!'; if (window.RVBuddy && window.RVBuddy.say) window.RVBuddy.say('You can read a COA now. Science!', 'r3', { force: true, mood: 'cheer' }); return; }
    cxGo(box, k + d);
  });

  /* ================= carts: every vendor that carries each line, top three first ================= */
  var PK = {}, pkN = 0;
  window.RVPick = function (P, rules) {
    var R = window.RV; if (!R) return ''; rules = rules || {};
    var pr = function (o) { return R.member ? o.p : o.sp; }, V = R.V, money = R.money, esc = R.esc, disp = R.disp;
    var ok = function (o) { return (!rules.coa || o.coa) && (!rules.us || o.wh === 'US') && (!rules.score || (V[o.v] || {}).score >= 85); };
    var mk = function (r, every, sel) {
      var opts = (every || []).slice().sort(function (a, b) { return (ok(b) ? 1 : 0) - (ok(a) ? 1 : 0) || pr(a) - pr(b); });
      var seen = {}; opts = opts.filter(function (o) { if (seen[o.sku]) return false; seen[o.sku] = 1; return true; });
      return { q: r.q, key: r.key, size: r.size, opts: opts, sel: sel };
    };
    var st = { lines: P.lines.map(function (l) { return mk(l.r, l.every || [l.o].concat(l.alt || []), l.o.sku); })
      .concat((P.missing || []).filter(function (m) { return m.every && m.every.length; }).map(function (m) { return mk(m, m.every, null); })), rules: rules };
    var id = 'pk' + (++pkN); PK[id] = st;
    var none = (P.missing || []).filter(function (m) { return !m.every || !m.every.length; });
    var nm = function (L) { var g = (R.GROUPS || []).find(function (x) { return x.key === L.key; }); return disp(g ? g.n : L.key); };
    var opt = function (L, o, k) {
      var on = o.sku === L.sel, best = k === 0 && ok(o);
      return '<button type="button" class="pk-o' + (on ? ' on' : '') + (ok(o) ? '' : ' off') + '" data-pk-o="' + esc(o.sku) + '" aria-pressed="' + on + '"' + (k > 2 ? ' data-pk-x hidden' : '') + '>' +
        (window.RVLogo ? window.RVLogo(o.v, 'md') : '') + '<span class="pk-v"><b>' + esc(V[o.v] ? V[o.v].name : o.v) + '</b><small>' + (o.wh === 'US' ? 'USA warehouse' : 'International') + (o.coa ? ' · COA on file' : '') + ' · ' + (V[o.v] ? V[o.v].score : 0) + '% coverage</small></span>' +
        '<span class="pk-p"><b>' + money(pr(o) * L.q) + '</b>' + (L.q > 1 ? '<small>' + money(pr(o)) + ' each</small>' : '') + '</span>' +
        (best ? '<em class="pk-tag">Best price</em>' : '') + (ok(o) ? '' : '<em class="pk-tag off">Outside your rules</em>') + '</button>';
    };
    var h = '<div class="pk" data-pk="' + id + '">' + st.lines.map(function (L, i) {
      var vs = new Set(L.opts.map(function (o) { return o.v; })).size;
      return '<div class="pk-l" data-pl="' + i + '"><div class="pk-h"><b>' + L.q + ' × ' + esc(nm(L)) + ' ' + esc(L.size) + '</b><span>' + vs + ' vendor' + (vs === 1 ? '' : 's') + ' carr' + (vs === 1 ? 'ies' : 'y') + ' it' + (L.sel ? '' : ' · none meets your rules, pick one if you like') + '</span></div>' +
        '<div class="pk-os">' + L.opts.map(function (o, k) { return opt(L, o, k); }).join('') + '</div>' +
        (L.opts.length > 3 ? '<button type="button" class="pk-more" data-pk-more>Show all ' + L.opts.length + ' listings</button>' : '') + '</div>';
    }).join('') +
      (none.length ? '<p class="nb-miss">Nobody lists ' + none.map(function (m) { return esc(nm(m)) + ' ' + esc(m.size); }).join(', ') + ' in stock right now.</p>' : '') +
      '<div class="pk-tot"><span data-pk-s></span><b data-pk-t></b></div><div class="g-chips pk-acts"><button type="button" class="pk-add" data-pk-add>Add to my cart</button>' + (path.indexOf('/next/shop') === 0 ? '' : '<a href="/next/shop/#builder">Open the cart builder</a>') + '</div></div>';
    var tries = 0, fill = function () { var els = $$('[data-pk="' + id + '"]'); if (els.length) els.forEach(pkSum); else if (tries++ < 40) setTimeout(fill, 50); };   // the HTML lands a tick after we return it
    setTimeout(fill, 0);
    return h;
  };
  function pkSum(box) {
    var R = window.RV, st = PK[box.getAttribute('data-pk')]; if (!st || !R) return;
    var t = 0, std = 0, vs = {}, n = 0;
    st.lines.forEach(function (L) { var o = L.opts.find(function (x) { return x.sku === L.sel; }); if (!o) return; n++; t += (R.member ? o.p : o.sp) * L.q; std += o.sp * L.q; vs[o.v] = 1; });
    var nv = Object.keys(vs).length;
    $('[data-pk-t]', box).textContent = R.money(t);
    $('[data-pk-s]', box).textContent = n + ' of ' + st.lines.length + ' line' + (st.lines.length === 1 ? '' : 's') + ' · ' + nv + ' vendor' + (nv === 1 ? '' : 's') + (R.member && std > t ? ' · members save ' + R.money(std - t) : '');
    var add = $('[data-pk-add]', box); if (add) add.disabled = !n;
  }
  document.addEventListener('click', function (e) {
    var o = e.target.closest && e.target.closest('[data-pk-o]');
    if (o) { var box = o.closest('[data-pk]'), st = PK[box.getAttribute('data-pk')], L = st.lines[+o.closest('[data-pl]').getAttribute('data-pl')];
      L.sel = o.getAttribute('data-pk-o'); $$('[data-pk-o]', o.parentNode).forEach(function (b) { var on = b === o; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); pkSum(box); return; }
    var m = e.target.closest && e.target.closest('[data-pk-more]');
    if (m) { var l = m.closest('.pk-l'); $$('[data-pk-x]', l).forEach(function (b) { b.hidden = false; }); m.remove(); return; }
    var a = e.target.closest && e.target.closest('[data-pk-add]');
    if (a) { var bx = a.closest('[data-pk]'), s2 = PK[bx.getAttribute('data-pk')], R = window.RV;
      var lines = s2.lines.filter(function (L) { return L.sel; }).map(function (L) { return { o: { sku: L.sel }, r: { q: L.q } }; }); if (!lines.length || !R) return;
      R.addPlan({ lines: lines }); toast('Added ' + lines.length + ' line' + (lines.length === 1 ? '' : 's') + ' to your cart');
      var c = $('#cart'); if (c) { c.classList.add('open'); c.setAttribute('aria-hidden', 'false'); }
      if (window.RVBuddy && window.RVBuddy.say) window.RVBuddy.say('Cart’s ready!', 'c-cart', { force: true, mood: 'jump' }); }
  });

  /* ================= smarter answers ================= */
  document.addEventListener('rv-ready', function () {
    var R = window.RV, D = R.DATA, inner = window.RVGemma && window.RVGemma.answer; if (!inner) return;
    var money = R.money, disp = R.disp, when = R.when, V = R.V, vlist = Object.keys(V).map(function (k) { return V[k]; });
    var LIB = D.lib || [], AREAS = []; LIB.forEach(function (l) { if (AREAS.indexOf(l[1]) < 0) AREAS.push(l[1]); });
    var GK = (R.GROUPS || []).map(function (g) { return g.key; });
    var known = function (k) { return GK.indexOf(k) > -1 || LIB.some(function (l) { return l[3] === k || l[0].toLowerCase() === k; }); };

    // visitors: research chips in her greeting instead of catalog ones
    if (!R.acct) $$('[data-gp="popular"]').forEach(function (h) {       // visitors: research questions, nothing about prices or orders
      var POP = [['Getting started', ['How do I read a COA?', 'What does HPLC purity mean?', 'What does research use only mean?']], ['Research areas', ['What is the community researching?', 'What is studied in Healing & Recovery?', 'What is BPC-157 studied for?']],
        ['Lab testing', ['What is mass spec for?', 'Third-party vs in-house testing?', 'How do I upload my lab test?']], ['Just for fun', ['Show me around', 'Tell me a joke', 'What can you do?']]];
      h.innerHTML = POP.map(function (g) { return '<div class="g-pop"><span class="ns-k">' + escH(g[0]) + '</span>' + g[1].map(function (q) { return q === 'Show me around' ? '<button type="button" data-g-tour>' + q + '</button>' : '<button type="button" data-gemma-ask="' + escH(q) + '">' + escH(q) + '</button>'; }).join('') + '</div>'; }).join('');
    });
    if (!R.acct) $$('[data-g-ctx]').forEach(function (h) { h.innerHTML = '<button type="button" data-g-tour>Show me around</button><button type="button" data-gemma-ask="How do I read a COA?">How do I read a COA?</button><button type="button" data-gemma-ask="What is the community researching?">What is the community researching?</button>'; });

    // understanding: nicknames, typos, and what you were just talking about
    var ALIAS = [[/\bglp-?3(\s*rt)?\b|\breta\b|\bretatrutid\w*|\bretatrut\w*/g, 'retatrutide'], [/\btirz\b|\btirzep\w*|\btirzap\w*/g, 'tirzepatide'], [/\bsema\b|\bsemaglu\w*|\bsemiglu\w*/g, 'semaglutide'],
      [/\bbpc\s*-?\s*157\b|\bbpc\b(?!\s*\+)/g, 'bpc-157'], [/\btb\s*-?\s*500\b/g, 'tb-500'], [/\bghk\b(?![\s-]*cu)(?!\s*\()/g, 'ghk-cu'], [/\bipa\b/g, 'ipamorelin'], [/\bmots\b(?!-)/g, 'mots-c'], [/\bcagri\b(?!\+)/g, 'cagrilintide'], [/\bepitalon\b/g, 'epithalon']];
    var NAMES = GK.concat(LIB.map(function (l) { return l[0].toLowerCase(); })).filter(function (k, i, a) { return k && a.indexOf(k) === i && k.length >= 5 && /^[a-z0-9-+ ]+$/.test(k); });
    var lev = function (a, b) { if (Math.abs(a.length - b.length) > 2) return 9; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
      for (i = 1; i <= a.length; i++) { var c = [i]; for (j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
    var findC = function (t) {                                                     // the longest compound name in the text
      var best = null; NAMES.forEach(function (k) { if (t.indexOf(k) > -1 && (!best || k.length > best.length)) best = k; });
      if (!best) LIB.forEach(function (l) { var k = l[0].toLowerCase(); if (k.length < 5 && new RegExp('(^|[^a-z0-9])' + k.replace(/[+]/g, '\\+') + '([^a-z0-9]|$)').test(t)) best = l[3] || k; });
      return best;
    };
    var findV = function (t) { return vlist.filter(function (v) { var f = v.name.toLowerCase().split(/[\s(]/)[0]; return f.length > 2 && new RegExp('\\b' + f + '\\b').test(t); })[0] || null; };
    var AKA = []; LIB.forEach(function (l) { (l[4] || '').split(/\s*[,/;]\s*|\s+or\s+/).forEach(function (a) { a = a.toLowerCase().trim(); if (a.length >= 4 && !/agonist|analog|blend|peptide$|with|without/.test(a)) AKA.push([a, l[3] || l[0].toLowerCase()]); }); });
    AKA.sort(function (a, b) { return b[0].length - a[0].length; });
    var MEM = { c: null, v: null, cAt: 0, vAt: 0, n: 0 }, fixedNote = '';
    function understand(q) {
      var t = q.toLowerCase(), raw = t; fixedNote = '';
      ALIAS.forEach(function (a) { t = t.replace(a[0], function (m) { return known(a[1]) ? a[1] : m; }); });
      AKA.forEach(function (a) { if (t.indexOf(a[0]) > -1 && known(a[1])) { t = t.replace(a[0], a[1]); fixedNote = fixedNote || disp(LIBN(a[1])); } });
      var c = findC(t);
      if (!c) {                                                                     // a typo? the closest name within two letters
        var toks = t.match(/[a-z0-9][a-z0-9-]{5,}/g) || [], hit = null;
        toks.forEach(function (w) { if (hit) return; NAMES.forEach(function (k) { if (hit || k.indexOf(' ') > -1) return; var d = lev(w, k); if (d > 0 && d <= (k.length >= 9 ? 2 : 1)) hit = [w, k]; }); });
        if (hit) { t = t.replace(hit[0], hit[1]); c = hit[1]; fixedNote = disp(LIBN(hit[1])); }
      }
      var v = findV(t), follow = /^(and|what about|how about|ok(ay)?|cool|nice|also|now|same|then)\b|\b(it|its|that one|this one|that|them|they|their|those)\b|^\s*(the\s+)?\d+\s*(mg|mcg)\b|^\s*(who|where|cheapest|any|is there|do they|does it|show me)\b/.test(raw);
      var ctx = '';
      var general = /\b(join|free|members?|membership|account|sign ?(in|up)|log ?in|site|website|vault|gemma|you|your|order|support|refund|tour|page|joke|hplc)\b/.test(raw);
      var vPro = /\b(they|them|their|this vendor|that vendor|this seller)\b/.test(raw);
      if (!v && !c && MEM.v && vPro && (!MEM.c || MEM.vAt >= MEM.cAt)) { t += ' ' + MEM.v.name.toLowerCase(); v = MEM.v; ctx = MEM.v.name; }      // "they" = the vendor you just mentioned
      else if (!c && MEM.c && follow && !general && raw.length < 70 && !v) { t += ' ' + MEM.c; c = MEM.c; ctx = disp(LIBN(MEM.c)); }   // "it" = the compound
      MEM.n++; if (c) { MEM.c = c; MEM.cAt = MEM.n; } if (v) { MEM.v = v; MEM.vAt = MEM.n; }
      return { t: t, c: c, v: v, ctx: ctx };
    }
    var LIBN = function (k) { var l = LIB.filter(function (x) { return x[3] === k || x[0].toLowerCase() === k; })[0]; if (l) return l[0]; var g = (R.GROUPS || []).find(function (x) { return x.key === k; }); return g ? g.n : k; };
    var libOf = function (k) { return LIB.filter(function (x) { return x[3] === k || x[0].toLowerCase() === k || (x[3] && k && k.indexOf(x[3]) === 0); }).sort(function (a, b) { return (b[3] === k) - (a[3] === k); })[0] || null; };

    // research knowledge anyone can ask (no catalog, no prices)
    var JOIN = chips([['href', 'Create a free account', '/next/join/'], ['href', 'Sign in', '/next/sign-in/']]);
    var KB = [
      [/(how (do i|to|can i|should i)|help me|teach me) .{0,20}(read|check|understand|interpret)\b.{0,25}\bcoa|read(ing)? a coa|understand(ing)? a coa|what('?s| is) (a|an) (coa|certificate of analysis)|\bcoa\b.{0,12}\b(mean|explained)|(example|sample) (of a )?coa|coa x-?ray|walk me through a coa|show me (a|an|the)( example)? coa/, function () {
        return '<p>A <b>COA</b> (certificate of analysis) is a lab’s report on one batch. Here are the six things I check, in order. Tap any line, or step through:</p>' + xray(); }],
      [/\bhplc\b|purity (mean|percent|%)|what does purity|how pure|99(\.\d)?\s*%/, function () {
        return '<p><b>HPLC</b> (high-performance liquid chromatography) pushes a sample through a column that separates it into its parts, then measures each one. <b>99.2% purity</b> means 99.2% of what the detector saw was the target peptide; the rest is impurities such as shorter, incomplete sequences.</p><p>It tells you how <i>clean</i> a batch is, not what it is. That’s the job of mass spectrometry.</p>' +
          chips([['ask', 'What is mass spec for?'], ['xray', 'Show me an example COA']]); }],
      [/mass spec|\blc-?ms\b|\bms\b (test|result)|identity (test|check)|molecular weight|what is mass/, function () {
        return '<p><b>Mass spectrometry</b> weighs the molecule. If the measured mass matches the expected molecular weight, the identity is confirmed: it’s the compound on the label.</p><p>Purity (HPLC) and identity (MS) together are the core of a good COA. One without the other leaves a question open.</p>' +
          chips([['ask', 'What does HPLC purity mean?'], ['xray', 'Show me an example COA']]); }],
      [/endotoxin|\blal\b|sterility|sterile|bacteri|heavy metal/, function () {
        return '<p><b>Endotoxin</b> testing (usually the LAL test) looks for fragments of bacteria; <b>sterility</b> testing looks for live microbes; some labs also screen for <b>heavy metals</b>. Not every COA includes these. When one does, each test is a separate line with its own method and limit.</p>' +
          chips([['ask', 'Third-party vs in-house testing?'], ['xray', 'Show me an example COA']]); }],
      [/third.?party|independent (lab|test)|in.?house|who (did|does) the test|trust (a|the) coa|fake coa/, function () {
        return '<p>An <b>in-house</b> COA comes from the seller. An <b>independent</b> (third-party) lab has no stake in the result, so its report carries more weight. The vault favours independent reports, shows which lab tested each batch, and members can upload their own tests so everyone sees more results.</p><p>Either way, check the report can be <b>verified</b> on the lab’s own site.</p>' + chips([['xray', 'How do I read a COA?']]); }],
      [/\bhow (do|should|to|can) (i |you |we |labs? )?store\b|\bstorage\b|\bstor(e|ing) (it|them|peptides?|the (vials?|powder|peptides?))\b|fridge|freez|lyophili[sz]|shelf.?life|how long (does|do|will) (it|they) last|keep (it|them) (cold|fresh)/, function () {
        return '<p>Research peptides usually ship <b>lyophilized</b>: freeze-dried into a powder, which is their most stable form. Labs generally keep them cold, dry and out of the light, and follow the storage on the supplier’s label or COA.</p><p class="g-note">That’s general lab handling. I can’t help with preparing anything for use in people or animals.</p>'; }],
      [/research use only|\bruo\b|why (is|are) (it|everything|they) (for )?research|not for human/, function () {
        return '<p><b>RUO</b> means <b>research use only</b>: sold for laboratory research, not for human or veterinary use, and not a medicine or supplement. That’s why I never give dosing or personal-use advice, and why the vault focuses on lab reports and testing.</p>'; }],
      [/what (is|are) (a )?peptides?\b|peptides? (are|101)|amino acid/, function () {
        return '<p><b>Peptides</b> are short chains of amino acids, the same building blocks as proteins, just smaller (typically 2 to 50 links). Many act as signalling molecules, which is why researchers study them.</p><p>The vault’s research library covers ' + LIB.length + ' of them across ' + AREAS.length + ' research areas.</p>' + chips([['ask', 'What is the community researching?']]); }],
      [/research (log|notebook|journal|notes)|keep (track|notes|a log)|start(ing)? (my |a )?research|get(ting)? started|how (do|should) i (start|begin)|build(ing)? (my )?(research|a lab)/, function () {
        return '<p>Good research starts with good notes. A simple research log covers:</p><ul class="g-list"><li>What you’re studying, and why</li><li>The compound, size and <b>batch / lot number</b></li><li>The COA you checked (save the PDF)</li><li>Where and when you bought it, and how it’s stored</li><li>Your observations, with dates</li></ul><p>Inside the vault, your saved compounds, COAs and orders sit in one place, so the log mostly writes itself.</p>' +
          chips([['xray', 'How do I read a COA?'], ['ask', 'What is the community researching?']]); }],
      [/(how (do|can) i|can i|i want to|where (do|can) i|let me)\s.{0,15}(upload|contribute|share|submit)|(upload|contribute|submit) (my|our|a|an) (own |independent )?(lab|test|coa|result|report)/, function () {
        return '<p>Thank you, that’s the heart of the vault. Upload the <b>independent lab report</b> for something you bought, with the batch or order number. Once the team checks it, it shows on that vendor’s profile for everyone and counts toward their testing record.</p>' +
          (R.acct ? chips([['href', 'Upload a lab test', '/next/coas/#upload'], ['href', 'See vault tests', '/next/testing/']]) : '<p>You’ll need a free account so the report is tied to you.</p>' + JOIN); }],
      [/communit|discussion|forum|what (are|is|do) (people|everyone|members|researchers) (research|study|work|talk)|what('?s| is) (popular|trending)|researching (most|right now|these days)|what is the community/, function () {
        var cnt = AREAS.map(function (a) { return [a, LIB.filter(function (l) { return l[1] === a; })]; }).sort(function (a, b) { return b[1].length - a[1].length; }), max = cnt[0] ? cnt[0][1].length : 1;
        return '<p>Researchers in <b>100+ countries</b> use the vault. Here’s what its research library covers, by area:</p><div class="g-areas">' + cnt.map(function (c) {
          return '<button type="button" class="g-area" data-gemma-ask="What is studied in ' + escH(c[0]) + '?"><span><b>' + escH(c[0]) + '</b><small>' + escH(c[1].slice(0, 3).map(function (l) { return disp(l[0]); }).join(', ')) + (c[1].length > 3 ? '…' : '') + '</small></span><em style="--w:' + Math.round(c[1].length / max * 100) + '%"><s></s></em><i>' + c[1].length + '</i></button>'; }).join('') + '</div>' +
          '<p>Members also trade findings, lab results and vendor experiences in the discussions.</p>' + (R.acct ? '' : JOIN); }]
    ];
    var PAYORD = ['Bitcoin', 'USDT', 'USDC', 'PYUSD', 'Ethereum', 'Alibaba invoice', 'PayPal'];
    var payOf = function (slug) { return ((D.pay || {})[slug] || []).slice().sort(function (a, b) { return (PAYORD.indexOf(a[0]) + 99) % 99 - (PAYORD.indexOf(b[0]) + 99) % 99; }); };
    var payTxt = function (slug) { return payOf(slug).map(function (m) { return m[0] + (m[2].length ? ' (' + m[2].join('/') + ')' : ''); }).join(', '); };
    var FAQSRC = '<span class="g-faq">From the vault’s FAQ</span>';
    var support = '<div class="g-chips"><button type="button" data-g-flow="order">Open a support ticket</button><a href="/next/track/">Track an order</a></div>';
    var FAQ = [            // [pattern, signed-in only?, answer]: written from Research Vault's own FAQ (pulled read-only), in Gemma's words
      [/(is|are) (research vault|rv|the vault|you|this site|this) (a )?(vendor|seller|store|shop|pharmacy|supplier)|does (research vault|rv|the vault) (sell|make|ship)/, 0, function () {
        return '<p><b>No.</b> Research Vault is an educational community. Vetted vendors sell and ship; the vault checks their testing and keeps the records open.</p>' + FAQSRC; }],
      [/stand for|your (values|mission)|what is research vault\b|what('?s| is) rv\b/, 0, function () {
        return '<p>Transparency, quality, third-party testing, education and community. Vendors earn their place on the record.</p>' + FAQSRC; }],
      [/\b(batch|lot) (number|no|#)|why .{0,12}(batch|lot)/, 0, function () {
        return '<p>A batch (lot) number identifies one production run. The lot on a COA must match the lot on your vial, or the report isn’t about your vial.</p>' + chips([['xray', 'Show me on an example COA']]); }],
      [/how (do i|to|can i|does one) (place an? )?order|how does (ordering|checkout) work|place an order/, 1, function () {
        return '<ol class="g-list"><li>Add to your cart, then check out.</li><li>Pay each vendor with a method it accepts.</li><li>Upload your payment confirmation.</li><li>The vendor verifies it and ships. Tracking follows in 2–4 business days.</li></ol><p class="g-note">Unpaid orders may be cancelled after 24 hours.</p>' + FAQSRC + chips([['href', 'Go to checkout', '/next/checkout/']]); }],
      [/pay(ment)? (methods?|options)|how (do|can) i pay|what (payment|methods)|accept (crypto|cards?|credit|paypal|bitcoin)|pay (with|by|using) (a |my )?(card|credit|debit|paypal|crypto|apple|google|visa|mastercard)|(they|you|vendors?) (take|accept) (cards?|credit|debit|paypal)|credit card|debit card/, 1, function (u) {
        var list = u.v ? [u.v] : vlist;
        return '<p>Each vendor is paid directly; Research Vault never takes payment for products.</p><div class="g-tbl"><table><tbody>' + list.map(function (v) { return '<tr><td>' + (window.RVLogo ? window.RVLogo(v.slug, 'sm') + ' ' : '') + escH(v.name) + '</td><td>' + escH(payTxt(v.slug) || 'Shown at payment') + '</td></tr>'; }).join('') + '</tbody></table></div><p class="g-note">Membership is billed separately by Research Vault.</p>'; }],
      [/(payment|crypto) (confirmation|screenshot|proof|receipt)|what should (my|the) (screenshot|confirmation|proof)/, 1, function () {
        return '<p>For crypto, the screenshot should show:</p><ul class="g-list"><li>Coin and amount</li><li>Recipient address</li><li>Transaction ID (hash)</li><li>Date, time and status</li></ul>' + FAQSRC; }],
      [/\bi (paid|sent|have paid|already paid)|after (i )?pay|what happens (next|after)|payment (verified|pending|confirmed)/, 1, function () {
        return '<p>The vendor verifies your payment, then the order goes into processing. Tracking appears in your account 2–4 business days after verification.</p>' + FAQSRC; }],
      [/new to crypto|never used crypto|how (do i|to|can i) pay with crypto|first time (paying )?(with )?crypto|what is (usdt|usdc|pyusd)/, 1, function () {
        return '<ol class="g-list"><li>Pick the coin and network shown, and send on that network only.</li><li>Send the exact amount to the address shown (copy it or scan the QR).</li><li>Upload a screenshot and wait for confirmation.</li></ol><p class="g-note">Crypto payments may not be reversible: check coin, network, address and amount first. Several vendors also take an Alibaba invoice.</p>' + FAQSRC; }],
      [/how long (does|will|do) (it|shipping|delivery|orders?) (take|ship|arrive)|shipping (time|times|speed)|delivery time|when will (it|my order|my package) (arrive|ship|come)/, 1, function (u) {
        var f = u.v && (D.vfacts || {})[u.v.slug];
        return '<p>About <b>6–12 business days</b> once it ships. Tracking arrives 2–4 business days after payment is verified. Customs and holidays can add time.</p>' +
          (f ? '<div class="g-tbl"><table><tbody>' + f.map(function (x) { return '<tr><td>' + escH(x[0]) + '</td><td>' + escH(x[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') + FAQSRC; }],
      [/tracking (hasn.?t|has not|not|isn.?t|is not) (updat|mov|chang)|no (tracking )?updates?|stuck in transit|tracking (stuck|frozen)/, 1, function () {
        return '<p>That’s normal for international parcels: they can go several days without an update while they move through customs or between carriers.</p><p>If it’s been much longer, I’ll open a ticket for you.</p>' + support; }],
      [/customs|seized|confiscat|held at (the )?border/, 1, function () {
        return '<p>It depends on the vendor:</p><ul class="g-list"><li><b>Tom</b>: one free replacement if a package is confirmed stuck in customs over 7 days.</li><li><b>Uther</b>: a re-ship when it went by FedEx or DHL (not USPS).</li></ul><p>Open a ticket with your order number and I’ll take it from there.</p>' + support; }],
      [/contact (the )?vendor|talk to (the )?vendor|vendor('?s)? (email|phone|number|whatsapp|telegram)|message (the |a )?vendor|reach (the )?vendor/, 1, function () {
        return '<p>Start with a support ticket. I attach your order and send it to the vendor, and their reply lands here.</p>' + support; }],
      [/testing (rates?|price|prices|cost|fee)|how much (is|does|for) (testing|a test|it cost to test)|cost (of|to) test/, 1, function () {
        return '<p><b>$80 per SKU</b>, or <b>$50</b> for Business Elite members. The program currently includes 5× testing at no extra cost.</p>' + FAQSRC; }],
      [/\baxiom\b/, 1, function () {
        return '<p>Research Vault has a private testing partnership with Axiom Analytics. Testing questions and pricing go to the vault, not to Axiom.</p>' + FAQSRC; }]
    ];
    function myOrder() {
      var o = R.store.get('rv-order', null); if (!o || !o.groups) return '<p>No open order on this device yet.</p><div class="g-chips"><a href="/next/track/">Track by order number</a><a href="/next/checkout/">Go to checkout</a></div>';
      var todo = o.groups.filter(function (g) { return !g.proof; });
      return '<p>Order <b>' + escH(o.id) + '</b>: ' + (todo.length ? 'waiting for your payment to ' + todo.map(function (g) { return escH(V[g.v].name) + ' (' + money(g.amt) + ')'; }).join(' and ') + '.' : 'payment sent; ' + (o.groups.length > 1 ? 'the vendors are' : 'the vendor is') + ' verifying it. Tracking follows in 2–4 business days.') + '</p><div class="g-chips"><a href="/next/checkout/">Open the order</a><a href="/next/track/">Track</a></div>';
    }
    function myCart() {
      var c = R.store.get('rv-cart-next', []).map(function (l) { var it = (R.ITEMS || []).find(function (i) { return i.sku === l.sku; }); return it ? { it: it, q: l.q } : null; }).filter(Boolean);
      if (!c.length) return '<p>Your cart is empty.</p>' + chips([['ask', 'Build me a cart'], ['href', 'Go to the shop', '/next/shop/']]);
      var t = 0, vs = {}; c.forEach(function (l) { t += l.it.p * l.q; vs[l.it.v] = 1; });
      return '<div class="g-tbl"><table><tbody>' + c.map(function (l) { return '<tr><td>' + l.q + ' × ' + escH(disp(l.it.n)) + ' ' + escH(l.it.s) + '</td><td>' + escH(V[l.it.v].name) + '</td><td>' + money(l.it.p * l.q) + '</td></tr>'; }).join('') + '</tbody></table></div><p><b>' + money(t) + '</b> from ' + Object.keys(vs).length + ' vendor' + (Object.keys(vs).length === 1 ? '' : 's') + '.</p><div class="g-chips"><a href="/next/checkout/">Check out</a>' + (R.member ? '' : '<button type="button" data-g-flow="plan">Would membership pay off?</button>') + '</div>';
    }
    var JOKES = ['Never trust an atom. They make up everything.', 'I tried to write a joke about sodium, but… Na.', 'Why are chemists great at solving problems? They have all the solutions.', 'I’d tell you a chemistry joke, but I know I wouldn’t get a reaction.'];
    var jk = 0;

    function brief(c) {
      var l = libOf(c); if (!l) return null;
      var key = l[3] || c, g = (R.GROUPS || []).find(function (x) { return x.key === key; }), rel = LIB.filter(function (x) { return x[1] === l[1] && x !== l; }).slice(0, 4);
      var h = '<div class="g-brief"><div class="gbr-h"><b>' + escH(disp(l[0])) + '</b><span class="g-cat">' + escH(l[1]) + '</span></div><p>' + escH(disp(l[2])) + '</p>';
      if (R.acct && g) {
        var vs = new Set(g.items.map(function (i) { return i.v; })).size, coas = g.items.filter(function (i) { return D.coaUrl[i.sku]; }).length;
        var tests = D.tests.filter(function (x) { return x[0].toLowerCase().trim() === key; }).sort(function (a, b) { return a[4] < b[4] ? 1 : -1; });
        var lo = g.items.filter(function (i) { return i.st > 0; }).sort(function (a, b) { return a.p - b.p; })[0];
        h += '<div class="gbr-s"><div><b>' + vs + '</b><small>vendors</small></div><div><b>' + coas + '</b><small>with a COA</small></div><div><b>' + tests.length + '</b><small>vault tests</small></div>' + (lo ? '<div><b>' + money(lo.p) + '</b><small>' + (R.member ? 'member price' : 'from') + '</small></div>' : '') + '</div>' +
          (tests[0] ? '<p class="g-note">Latest vault test: ' + escH(tests[0][1]) + ' from ' + escH(tests[0][2]) + ', passed ' + when(tests[0][4]) + '.</p>' : '') +
          chips([['ask', 'Who sells ' + disp(g.n) + ' for the least?'], ['href', 'Compare prices', '/next/compare/?c=' + encodeURIComponent(g.key)], ['href', 'See it in the shop', '/next/shop/?q=' + encodeURIComponent(g.n)]]);
      } else if (!R.acct) h += '<p class="g-note">A free account shows who carries it, the COAs on file and prices.</p>' + JOIN;
      if (rel.length) h += '<div class="gbr-rel"><span>Also studied in ' + escH(l[1]) + ':</span>' + rel.map(function (x) { return '<button type="button" data-gemma-ask="What is ' + escH(disp(x[0])) + ' studied for?">' + escH(disp(x[0])) + '</button>'; }).join('') + '</div>';
      return h + '<p class="g-note">For laboratory research only. I can’t advise on personal use or dosing.</p></div>';
    }
    function area(t) {
      var a = AREAS.filter(function (x) { return t.indexOf(x.toLowerCase()) > -1 || t.indexOf(x.toLowerCase().split(' ')[0]) > -1 && /studied in|research(ed)? in|area/.test(t); })[0]; if (!a) return null;
      var L = LIB.filter(function (l) { return l[1] === a; });
      return '<p><b>' + escH(a) + '</b>: ' + L.length + ' compounds in the vault’s research library.</p><div class="g-libl">' + L.map(function (l) { return '<button type="button" data-gemma-ask="What is ' + escH(disp(l[0])) + ' studied for?"><b>' + escH(disp(l[0])) + '</b><small>' + escH(disp(l[2])) + '</small></button>'; }).join('') + '</div><p class="g-note">Research summaries only. Nothing here is medical advice.</p>';
    }

    var put = function (el, h) { if (el) setTimeout(function () { el.innerHTML = h; }, 0); return ''; };
    window.RVGemma.answer = function (q, el) {
      var u = understand(q), t = u.t, raw = q.toLowerCase(), out = null;
      if (/\b(dose|dosing|dosage|inject|how much (should|do|can) i|protocol|cycle it|stack it|for (my|human)|units? per|reconstitut)\b/.test(raw)) return inner(q, el);   // the refusal lives in the core
      if (/show me around|give me (a|the) tour|take (me on )?(a|the) tour|^\s*tour\b|what('?s| is) on this page|how does this (page|site) work/.test(raw)) { setTimeout(tour, 900); out = '<p>Let’s go! Follow the spotlight. Use Next, or the arrow keys.</p>'; }
      else if (/^\s*(who|what) are you|are you (a |an )?(bot|robot|ai|real|human)|what can you do|how can you help|what do you do\b|^\s*help\s*$/.test(raw))
        out = '<p>I’m Gemma, the vault’s research assistant. I can:</p><ul class="g-list"><li>Explain research topics and lab testing in plain words</li><li>Teach you to read a COA, line by line</li><li>Show you around any page</li>' + (R.acct ? '<li>Compare vendors and prices, and build a cart across every vendor</li><li>Send order problems to the vendor and account problems to the team</li>' : '<li>Open the catalog, vendors and prices once you have a free account</li>') + '<li>Listen, if you tap the mic</li></ul>' +
          chips([['tour', 'Show me around'], ['xray', 'How do I read a COA?'], ['ask', 'Tell me a joke']]);
      else if (!R.acct && /^\s*(hi|hey|hello|hiya|yo|good (morning|afternoon|evening))\b/.test(raw)) out = '<p>Hi! I’m Gemma, the vault’s research assistant. Ask me about a research topic, how lab testing works, or what the community is working on.</p>' + chips([['tour', 'Show me around'], ['xray', 'How do I read a COA?'], ['ask', 'What is the community researching?']]);
      else if (/is it free|free to join|cost to join|do i (have|need) to pay|how much (is|does) (it|membership|an account) cost/.test(raw))
        out = !R.acct ? '<p><b>Yes.</b> A free account opens the whole vault: vendor profiles, lab reports, research guides, the community and everything I can do. Membership is optional.</p>' + JOIN
          : R.member ? '<p>You’re a member already, so member prices apply at every vendor automatically.</p>' + chips([['href', 'See my card', '/next/members/#card']])
          : '<p>You’re in: your free account is already open, with official prices on everything. Membership is optional and adds member pricing at every vendor. Your cart shows what it would save you.</p><div class="g-chips"><button type="button" data-g-flow="plan">Is membership worth it for me?</button><a href="/next/members/#plans">See the plans</a></div>';
      else if (R.acct && u.v && !u.c && /\b(usa|united states|domestic|warehouses?)\b|ships? from|where .{0,12}from/.test(raw) && !/how long|when will|shipping time|deliver/.test(raw)) {
        var wh = {}; (R.ITEMS || []).forEach(function (i) { if (i.v === u.v.slug) wh[i.wh] = (wh[i.wh] || 0) + 1; });
        var us = wh.US || 0, intl = Object.keys(wh).filter(function (k) { return k !== 'US'; }).reduce(function (a, k) { return a + wh[k]; }, 0);
        out = '<p><b>' + escH(u.v.name) + '</b> ' + (us && intl ? 'ships from both: ' + us + ' listings from the <b>USA warehouse</b> and ' + intl + ' international.' : us ? 'ships from the <b>USA warehouse</b> (' + us + ' listings).' : 'ships internationally only (' + intl + ' listings), not from the USA warehouse.') + '</p>' +
          (us ? '' : chips([['ask', 'Which vendors ship from the USA warehouse?']])) + '<a class="g-src" href="/next/vendors/' + u.v.slug + '/">' + escH(u.v.name) + '’s profile ↗</a>';
      }
      else if (/joke|make me laugh|something funny/.test(raw)) out = '<p>' + escH(JOKES[jk++ % JOKES.length]) + '</p>' + chips([['ask', 'Another one'], ['ask', 'What is the community researching?']]);
      else if (/^\s*another( one)?\s*[.!]?\s*$/.test(raw) && jk) out = '<p>' + escH(JOKES[jk++ % JOKES.length]) + '</p>';
      else {
        var kb = KB.filter(function (k) { return k[0].test(raw); })[0], fq = FAQ.filter(function (k) { return k[0].test(raw) && (!k[1] || R.acct); })[0];
        if (R.acct && /where('?s| is) my (order|package|stuff)|(my )?order status|status of my order|did my order|my (open )?order\b/.test(raw)) out = myOrder();
        else if (R.acct && /what('?s| is) in my cart|my cart|cart total|show (me )?my cart/.test(raw)) out = myCart();
        else if (fq) out = fq[2](u);
        else if (kb) out = kb[1]();
        else if (/studied in|research(ed)? in|what('?s| is) in (the )?[a-z]/.test(raw)) out = area(raw);
        if (!out && u.c && /^\s*(what('?s| is| are)|tell me (more )?about|explain|info(rmation)? (on|about)|describe|brief me|research brief)\b|studied for|used in research|research on\b/.test(t) && !/cheap|price|cost|lowest|deal|how much|in stock|who sells|where|vendor|usa|ship|coa/.test(t)) out = brief(u.c);
      }
      var note = (fixedNote ? '<span class="g-ctx">I read that as ' + escH(fixedNote) + '</span>' : '') + (u.ctx && !fixedNote ? '<span class="g-ctx">About ' + escH(u.ctx) + '</span>' : '');
      if (out != null) { put(el, note + out); if (el) setTimeout(function () { stream(el); }, 20); return ''; }
      var r = inner(u.t !== raw ? u.t : q, el);
      if (el) setTimeout(function () { if (note && !el.classList.contains('g-flowbox')) el.insertAdjacentHTML('afterbegin', note); fit(el, raw); stream(el); }, 30);
      return r;
    };

    // in the chat, a comparison opens the full page too
    function fit(el, q) {
      if ($('.g-full', el) || el.classList.contains('g-flowbox') || !$('table', el) || !(/compare|versus|\bvs\b|side by side/.test(q) || $('.cmp-t', el))) return;
      var names = $$('a[href*="/next/vendors/"]', el).map(function (a) { return (/\/vendors\/([^/]+)\//.exec(a.getAttribute('href')) || [])[1]; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 3);
      if (names.length > 1) el.insertAdjacentHTML('beforeend', '<a class="g-src g-full" href="/next/compare/?v=' + names.join(',') + '">Open the full comparison ↗</a>');
    }
  });

  // answers stream in: words of the first paragraph, then each block
  function stream(el) {
    if (RM || !el || el.classList.contains('g-flowbox') || el.classList.contains('g-stream')) return;
    el.classList.add('g-stream');
    var kids = Array.prototype.slice.call(el.children), p = kids.filter(function (c) { return c.tagName === 'P'; })[0], n = 0;
    if (p) {
      var walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null), nodes = [], x; while ((x = walk.nextNode())) nodes.push(x);
      nodes.forEach(function (tn) {
        var parts = tn.nodeValue.split(/(\s+)/), frag = document.createDocumentFragment();
        parts.forEach(function (w) { if (!w) return; if (/^\s+$/.test(w) || n > 70) { frag.appendChild(document.createTextNode(w)); return; } var s = document.createElement('span'); s.className = 'gw'; s.style.setProperty('--w', n++); s.textContent = w; frag.appendChild(s); });
        tn.parentNode.replaceChild(frag, tn);
      });
    }
    var base = n * 0.024;
    kids.forEach(function (c, k) { if (c === p) return; c.style.setProperty('--sd', (kids.indexOf(p) > -1 && k > kids.indexOf(p) ? base : 0) + k * 0.07 + 's'); c.classList.add('g-blk'); });
    setTimeout(function () { el.classList.remove('g-stream'); $$('.gw', el).forEach(function (s) { s.replaceWith(document.createTextNode(s.textContent)); }); $$('.g-blk', el).forEach(function (c) { c.classList.remove('g-blk'); }); }, 1000 + n * 26 + kids.length * 80);
  }
})();
