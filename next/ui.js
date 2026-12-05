/* Research Vault preview: menus, the Gemma panel, demo forms and the sticky header. No framework. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // the brand intro: draws the mark and the wordmark, then splits open onto the page (once per visit)
  var intro = $('.rv-int');
  if (intro && document.documentElement.classList.contains('rv-intro')) {
    var ended = false, end = function () {
      if (ended) return; ended = true; intro.classList.add('open');
      try { sessionStorage.setItem('rv-intro', '1'); } catch (e) { }
      setTimeout(function () { document.documentElement.classList.remove('rv-intro'); }, 1400);
    };
    // ?intro=5 or ?intro=6 picks the length; 6 seconds by default
    var want = (/[?&]intro=(\d)/.exec(location.search) || [])[1], f = want === '6' ? 1.8 : want === '4' ? 1.2 : 1.5;   // 5 seconds by default
    intro.style.setProperty('--f', f);
    var t = setTimeout(end, 3300 * f);
    intro.addEventListener('click', function () { clearTimeout(t); end(); });
    document.addEventListener('keydown', function k() { clearTimeout(t); end(); document.removeEventListener('keydown', k); });
  }

  // phone menu (both sides)
  $$('[data-menu]').forEach(function (b) {
    var nav = $('.n-nav') || $('.c-nav');
    b.addEventListener('click', function () { var o = nav.classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); b.focus(); } });
  });

  // light (Figma) / dark (Research Vault navy and gold) switch, remembered on this device
  function setTheme(d) {
    if (d) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem('rv-theme', d ? 'dark' : 'light'); } catch (e) { }
    $$('[data-theme-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!d)); });
    var m = $('meta[name=theme-color]'); if (m) m.setAttribute('content', d ? '#0B101C' : '#EEF0FB');
    window.dispatchEvent(new Event('resize'));        // redraw the globe in the new colours
  }
  // design option on the redesign side: the designer's Figma look or our Studio look, remembered per browser
  var skinPaint = function () { if (!document.body.classList.contains('next')) return; var s = document.documentElement.getAttribute('data-skin') === 'studio' ? 'studio' : 'figma';
    $$('[data-skin-set]').forEach(function (a) { var on = a.dataset.skinSet === s; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); };
  document.addEventListener('click', function (e) { var a = e.target.closest('[data-skin-set]'); if (!a || !document.body.classList.contains('next')) return; e.preventDefault();
    var s = a.dataset.skinSet; try { localStorage.setItem('rv-skin', s); } catch (x) { }
    if (s === 'studio') document.documentElement.setAttribute('data-skin', 'studio'); else document.documentElement.removeAttribute('data-skin');
    skinPaint(); document.dispatchEvent(new Event('rv-skin')); });
  skinPaint();
  $$('[data-theme-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(document.documentElement.getAttribute('data-theme') === 'dark'));
    b.addEventListener('click', function () { setTheme(document.documentElement.getAttribute('data-theme') !== 'dark'); }); });

  // sticky header gets its glass once you scroll
  var head = $('.n-head');
  if (head) { var st = function () { head.classList.toggle('stuck', scrollY > 10); }; addEventListener('scroll', st, { passive: true }); st(); }

  // demo forms: never send anything
  $$('[data-demo-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); toast('Preview only: nothing was sent.'); });
  });
  // preview accounts on this device: a visitor, a free account (rv-acct) or a member (rv-member)
  var setAcct = function (who) { try { if (who === 'visitor') { localStorage.removeItem('rv-acct'); localStorage.removeItem('rv-member'); } else { localStorage.setItem('rv-acct', '1'); if (who === 'member') localStorage.setItem('rv-member', '1'); else localStorage.removeItem('rv-member'); } } catch (x) { } };
  $$('[data-enter]').forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); if (f.hasAttribute('data-signin') && !document.documentElement.classList.contains('rv-member')) setAcct('acct'); location.href = f.dataset.enter; }); });
  document.addEventListener('click', function (e) {
    var si = e.target.closest('button[data-signin]'); if (si) { e.preventDefault(); if (!document.documentElement.classList.contains('rv-member')) setAcct('acct'); location.href = '/next/shop/?welcome=acct'; return; }
    if (e.target.closest('[data-signout]')) { e.preventDefault(); setAcct('visitor'); location.href = '/next/'; return; }
    if (e.target.closest('[data-upgrade]')) { e.preventDefault(); if (document.documentElement.classList.contains('rv-member')) { toast('You’re already a member (preview).'); return; } setAcct('member'); location.href = '/next/shop/?welcome=member'; return; }
    var pv = e.target.closest('[data-preview-as]'); if (pv) { e.preventDefault(); var w = pv.dataset.previewAs; setAcct(w); location.href = w === 'visitor' ? '/next/' : '/next/shop/?welcome=' + w; }
  });
  var WELCOME = (location.search.match(/[?&]welcome=(\w+)/) || [])[1] || '';
  var IS_ACCT = document.documentElement.classList.contains('rv-acct'), IS_MEM = document.documentElement.classList.contains('rv-member');
  if (IS_ACCT) {
    $$('[data-acct]').forEach(function (a) { a.textContent = IS_MEM ? 'My vault' : 'My account'; a.href = '/next/members/'; a.title = IS_MEM ? 'Signed in as a member (preview)' : 'Signed in with a free account (preview)'; });
    if (WELCOME) setTimeout(function () { toast(IS_MEM ? 'You’re a member. Member prices are on.' : 'Signed in. Welcome to the vault.'); try { history.replaceState(null, '', location.pathname); } catch (x) { } }, 700);
  }
  $$('[data-preview-as]').forEach(function (b) { b.classList.toggle('on', b.dataset.previewAs === (IS_MEM ? 'member' : IS_ACCT ? 'acct' : 'visitor')); });
  $$('[data-demo]').forEach(function (b) { b.addEventListener('click', function () { toast('Preview only: sign-in with ' + (b.textContent.indexOf('Apple') > -1 ? 'Apple' : 'Google') + ' connects in the build.'); }); });

  // ---------------- the Research Vault card: tilts toward the pointer, flips on tap, previews each tier ----------------
  $$('[data-rvc-wrap]').forEach(function (wrap) {
    var card = $('[data-rvc]', wrap), T = []; try { T = JSON.parse(wrap.dataset.rvcTiers || '[]'); } catch (x) { }
    var flip = function () { var on = !card.classList.contains('flip'); card.classList.toggle('flip', on); card.setAttribute('aria-pressed', String(on)); };
    card.addEventListener('click', flip);
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      card.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.classList.add('tilting'); card.style.setProperty('--ry', ((x - .5) * 16).toFixed(2) + 'deg'); card.style.setProperty('--rx', ((.5 - y) * 12).toFixed(2) + 'deg');
        card.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); card.style.setProperty('--my', (y * 100).toFixed(1) + '%'); });
      card.addEventListener('pointerleave', function () { card.classList.remove('tilting'); card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
    }
    $$('[data-rvc-t]', wrap).forEach(function (b) { b.addEventListener('click', function () {
      var t = T[+b.dataset.rvcT]; if (!t) return; $$('[data-rvc-t]', wrap).forEach(function (x) { x.classList.toggle('on', x === b); });
      card.dataset.tier = t.k; $('[data-rvc-tier]', card).textContent = t.n; $('[data-rvc-pts]', card).textContent = t.p; $('[data-rvc-val]', card).textContent = t.v;
      $('[data-rvc-next]', card).textContent = t.next; $('[data-rvc-w]', card).style.width = t.w + '%';
      card.classList.remove('flip', 'rvc-pop'); card.setAttribute('aria-pressed', 'false'); void card.offsetWidth; card.classList.add('rvc-pop'); }); });
  });

  // Gemma panel
  var panel = $('#gemma-panel'), inline = $('[data-gemma-inline]'), thread = inline || (panel && $('[data-gemma-thread]', panel)), lastFocus = null;
  var FACE = '/next/gemma/' + (window.RV_FACE || 'gemma-1') + '.svg';
  window.RVGemmaFace = '<img class="g-face" src="' + FACE + '" alt="">';
  function openG(q) {
    if (inline) { if (q) ask(q); return; }
    if (!panel) return;
    lastFocus = document.activeElement; panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false');
    var inp = $('input', panel); setTimeout(function () { inp && inp.focus(); }, 60);
    if (q) ask(q);
  }
  function closeG() { if (!panel) return; panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function bubble(cls, txt) { var p = document.createElement(cls === 'g-msg' ? 'div' : 'p'); p.className = cls; p.textContent = txt; thread.appendChild(p); thread.scrollTop = thread.scrollHeight; return p; }
  // Gemma at work: status lines that fit the question, then the answer slides in (voice + chime when sound is on)
  function workLines(q) {
    var t = q.toLowerCase(), n = (window.RV && window.RV.DATA) ? window.RV.DATA.n.n_items.toLocaleString('en-US') : '900+';
    if (/cart|build|shelf|stock|×|\d\s*x\b/.test(t)) return ['onit', ['Ooh, on it!', 'Building your cart…', 'Checking ' + n + ' listings…', 'Finding the best mix…']];
    if (/compare|versus|\bvs\b/.test(t)) return ['lineup', ['Let me line them up!', 'Comparing vendors…', 'Checking the prices they share…']];
    if (/coa|test|report|certificate|\blab\b/.test(t)) return ['findit', ['Ooh, let me find that…', 'Pulling the certificates…', 'Checking vault tests…']];
    if (/charg|refund|order|crack|damag|missing|account|sign ?in|password|where is/.test(t)) return ['gotthis', ['I got this!', 'Working out who handles it…', 'Getting the right person…']];
    if (/cheap|price|least|deal|special|cost/.test(t)) return ['onit', ['Ooh, on it!', 'Checking every vendor’s price…', 'Sorting by best value…']];
    return ['findit', ['Ooh, let me find that…', 'Checking the vault’s records…', 'Putting it together…']];
  }
  function ask(q) {
    bubble('g-me', q);
    var a = bubble('g-msg', ''), wl = workLines(q), k = 0;
    a.innerHTML = '<span class="g-work"><img class="g-face g-bob" src="' + FACE + '" alt=""><span class="g-wt">' + wl[1][0] + '</span><span class="g-typing"><i></i><i></i><i></i></span></span>';
    if (window.RVSay) window.RVSay(wl[0]); if (window.RVBuddy) window.RVBuddy.think();
    var fast = matchMedia('(prefers-reduced-motion: reduce)').matches, step = fast ? 250 : 520;
    var iv = setInterval(function () { k++; var el = a.querySelector('.g-wt'); if (el && wl[1][k]) { el.classList.remove('in'); void el.offsetWidth; el.textContent = wl[1][k]; el.classList.add('in'); } }, step);
    setTimeout(function () {
      clearInterval(iv); a.classList.add('g-in');
      a.textContent = (window.RVGemma && window.RVGemma.answer) ? window.RVGemma.answer(q, a) :
        'I’m being connected to the vault’s records for this preview. Once I am, I’ll answer this from the COAs, vendor pages and policies on file, and show you the sources.';
      if (window.RVBuddy) window.RVBuddy.done();
      if ((ask.n = (ask.n || 0) + 1) % 2 === 0 && window.RV_CLIPS && sndOn) window.RVSay('found'); else if (window.RVChime) window.RVChime();
      thread.scrollTop = thread.scrollHeight;
    }, fast ? 500 : step * Math.min(3, wl[1].length) + 150);
  }

  // sound: Gemma only ever speaks after you do something (ask, tap her); the speaker button mutes her for good
  var sndOn = true; try { sndOn = localStorage.getItem('rv-gemma-sound') !== 'off'; } catch (e) { }
  var actx = null, clips = {};
  function paintSnd() { $$('[data-g-snd]').forEach(function (b) { b.setAttribute('aria-pressed', String(sndOn)); var s = b.querySelector('span'); if (s) s.textContent = sndOn ? 'Sound on' : 'Sound off'; }); }
  window.RVSay = function (key) {        // returns roughly how long she talks, so her mouth can move with it
    if (!sndOn || !window.RV_CLIPS) return 0;
    try { var c = clips[key] || (clips[key] = new Audio('/next/gemma/voice/' + key + '.mp3')); Object.keys(clips).forEach(function (k) { if (k !== key) clips[k].pause(); });
      c.currentTime = 0; c.volume = .9; c.play().catch(function () { }); if (window.RVBuddy) window.RVBuddy.talk(c.duration ? c.duration * 1000 : 1500); return c.duration ? c.duration * 1000 : 1500; } catch (e) { return 0; }
  };

  window.RVChime = function () {
    if (!sndOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [[1318.5, 0], [1975.5, .09]].forEach(function (n) {
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + n[1];
        o.type = 'sine'; o.frequency.value = n[0]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .6);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + .65);
      });
    } catch (e) { }
  };
  $$('[data-g-snd]').forEach(function (b) { b.addEventListener('click', function () {
    sndOn = !sndOn; try { localStorage.setItem('rv-gemma-sound', sndOn ? 'on' : 'off'); } catch (e) { }
    paintSnd(); if (sndOn) { if (window.RV_CLIPS) window.RVSay('hi'); else window.RVChime(); } toast(sndOn ? (window.RV_CLIPS ? 'Gemma’s voice is on' : 'Sound on') : 'Sound off');
  }); });
  paintSnd();

  // ---------------- Gemma, full body: she follows you down every page and reacts when you tap her ----------------
  var buddy = $('[data-g-buddy]'), fig = buddy && $('[data-gb-fig]', buddy), say = buddy && $('[data-gb-say]', buddy);
  if (buddy && fig && say) {
    var RM = matchMedia('(prefers-reduced-motion: reduce)').matches, MOODS = ['wave', 'specs', 'cheer', 'giggle', 'proud', 'jump', 'think', 'yay', 'look', 'sway'];
    var REACT = [['r1', 'wave', 'Hi hi! Need a hand?'], ['r2', 'specs', 'Fun fact: I read lab reports for fun!'], ['r3', 'cheer', 'Science time!'], ['r4', 'giggle', 'Hehe, that tickles!'], ['r5', 'proud', 'I’m basically a walking spreadsheet!'], ['r6', 'jump', 'Data, data, data! I love it!']];
    var rk = 0, moodT = 0, sayT = 0, talkT = 0;
    var mood = function (m, ms) { MOODS.forEach(function (x) { buddy.classList.remove('gb-' + x); }); void buddy.offsetWidth; buddy.classList.add('gb-' + m); clearTimeout(moodT); moodT = setTimeout(function () { buddy.classList.remove('gb-' + m); }, ms || 1900); };
    var hideSay = function () { say.classList.remove('on'); setTimeout(function () { if (!say.classList.contains('on')) say.hidden = true; }, 260); };
    var talk = function (ms) { buddy.classList.add('gb-talk'); clearTimeout(talkT); talkT = setTimeout(function () { buddy.classList.remove('gb-talk'); }, ms); };
    var escH = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var lastSay = 0, saidPage = {}, rot = 0;
    var actHtml = function (a) {
      if (a.href) return '<a class="gb-go" href="' + escH(a.href) + '">' + escH(a.label) + '</a>';
      return '<button type="button" class="gb-go"' + (a.ask ? ' data-gemma-ask="' + escH(a.ask) + '"' : a.tour ? ' data-g-tour' : a.flow ? ' data-g-flow="' + a.flow + '"' : a.cart ? ' data-cart-open' : ' data-gb-open') + '>' + escH(a.label) + '</button>';
    };
    // she paces herself: a gap between remarks, most remarks once per page, and never over an open chat
    var speak = function (text, key, opt) {
      opt = opt || {};
      var now = Date.now(), chatOpen = panel && panel.classList.contains('open');
      if (!opt.force && (chatOpen || now - lastSay < (opt.gap || 6500))) return false;
      if (opt.once) { if (saidPage[opt.once]) return false; saidPage[opt.once] = 1; }
      lastSay = now;
      $('[data-gb-t]', say).textContent = text;
      $('.gb-acts', say).innerHTML = (opt.acts || [{ label: 'Ask me anything', open: 1 }]).map(actHtml).join('') + '<button type="button" class="gb-x" data-gb-x>' + (opt.acts ? 'Later' : 'OK') + '</button>';
      if (!chatOpen) { say.hidden = false; void say.offsetWidth; say.classList.add('on'); }   // reflow, then fade in (no dependence on animation frames)
      clearTimeout(sayT); sayT = setTimeout(hideSay, opt.acts ? 9000 : 6000);
      if (opt.mood) mood(opt.mood, 2000);
      if (!(key && window.RVSay && window.RVSay(key))) talk(Math.min(2800, 600 + text.length * 40));
      var n = $('[data-g-nudge]'); if (n) { n.classList.remove('on'); n.hidden = true; }
      return true;
    };
    say.addEventListener('mouseenter', function () { clearTimeout(sayT); });
    say.addEventListener('mouseleave', function () { clearTimeout(sayT); sayT = setTimeout(hideSay, 3500); });
    say.addEventListener('click', function (e) {
      if (e.target.closest('[data-gb-open]')) { openG(); hideSay(); return; }
      if (e.target.closest('[data-gb-x], .gb-go')) hideSay();
    });
    fig.addEventListener('click', function () { var r = REACT[rk++ % REACT.length]; speak(r[2], r[0], { force: true, mood: r[1] }); });
    // her eyes follow your pointer
    var eyes = $$('.gf-eye', fig), raf = 0, mx = -1, my = -1;
    var look = function () { raf = 0; eyes.forEach(function (eye) { var p = eye.querySelector('.gf-pupil'), r = eye.getBoundingClientRect(); if (!p || !r.width) return;
      var dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260) * 2.8;
      p.style.transform = 'translate(' + (dx / d * k).toFixed(2) + 'px,' + (dy / d * k).toFixed(2) + 'px)'; }); };
    if (!RM) document.addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; if (!raf) raf = requestAnimationFrame(look); }, { passive: true });
    // she leans into your scrolling, then settles
    var lastY = scrollY, lean = 0, leanT = 0;
    if (!RM) addEventListener('scroll', function () { var dy = scrollY - lastY; lastY = scrollY; lean = Math.max(-7, Math.min(7, lean + dy * .05)); buddy.style.setProperty('--lean', lean.toFixed(2) + 'deg');
      clearTimeout(leanT); leanT = setTimeout(function () { lean = 0; buddy.style.setProperty('--lean', '0deg'); }, 180); }, { passive: true });
    // little fidgets while she waits
    if (!RM) setInterval(function () { if (document.hidden || MOODS.some(function (m) { return buddy.classList.contains('gb-' + m); })) return; mood(['specs', 'look', 'sway'][Math.floor(Math.random() * 3)], 1700); }, 15000);
    // working with you: she thinks while she looks something up, then a little hop when it's found
    window.RVBuddy = { think: function () { MOODS.forEach(function (x) { buddy.classList.remove('gb-' + x); }); buddy.classList.add('gb-think'); clearTimeout(moodT); }, done: function () { buddy.classList.remove('gb-think'); mood('yay', 1300); }, talk: talk };
    window.RVBuddy.say = speak;

    // ---------------- she talks back as you use the site ----------------
    var pick2 = function (a) { return a[(rot++) % a.length]; };
    document.addEventListener('click', function (e) {
      var t = e.target, el; if (!t || !t.closest || t.closest('[data-g-buddy], .gpanel, .qs, .rv-int')) return;
      if ((el = t.closest('[data-add], [data-b-cart], [data-gemma-cart], [data-shelf]'))) { var card = el.closest('[data-key]'), up = IS_ACCT && !IS_MEM;
        var l = pick2(up ? [['c-pick', 'Ooh, good pick!'], ['c-upgrade', 'Psst! Members save on this cart.'], ['c-added', 'Added to your cart!']] : [['c-pick', 'Ooh, good pick!'], ['c-added', 'Added to your cart!']]);
        speak(l[1], l[0], { mood: 'yay', gap: 3500, acts: (l[0] === 'c-upgrade' ? [{ label: 'Open my cart', cart: 1 }, { label: 'See membership', href: '/next/members/#plans' }] : [{ label: 'Open my cart', cart: 1 }].concat(card ? [{ label: 'Compare prices', href: '/next/compare/?c=' + encodeURIComponent(card.dataset.key) }] : [])) }); return; }
      if ((el = t.closest('[data-fav]'))) { var fv = el; setTimeout(function () { if (fv.classList.contains('on')) speak('Saved it for you!', 'c-saved', { mood: 'cheer', gap: 3000, acts: [{ label: 'See my saved list', href: '/next/shop/?saved=1' }] }); }, 40); return; }
      if (t.closest('[data-cart-share]')) { speak('Link copied! Share away!', 'c-copied', { force: true, mood: 'cheer' }); return; }
      if (t.closest('[data-cart-open]')) { speak('Let’s see what you’ve got!', 'c-cart', { once: 'cart', gap: 2500 }); return; }
      if (t.closest('[data-rvc], [data-rvc-t]')) { speak('Ooh, fancy card!', 'c-card', { once: 'card', mood: 'cheer', gap: 2000 }); return; }
      if (t.closest('[data-theme-toggle]')) { setTimeout(function () { var dk = document.documentElement.getAttribute('data-theme') === 'dark'; speak(dk ? 'Ooh, dark mode!' : 'Lights on!', dk ? 'c-dark' : 'c-light', { force: true, mood: 'giggle' }); }, 60); return; }
      if (t.closest('[data-skin-set]') && document.body.classList.contains('next')) { speak('New look? Fancy!', 'c-style', { force: true, mood: 'proud' }); return; }
      if (t.closest('[data-b-run], [data-gf-run]')) { speak('Ooh, on it!', 'onit', { gap: 2000, mood: 'specs' }); return; }
      if (t.closest('[data-cmp]')) { speak('Let me line them up!', 'lineup', { once: 'cmp', mood: 'specs', gap: 2500 }); return; }
      if (t.closest('[data-f-vc], [data-wh], [data-f-coa], [data-f-new], [data-f-stock], [data-f-fav], [data-dt], [data-rule], [data-ct], [data-rv-fv]')) { speak('Narrowing it down!', 'c-filter', { once: 'filter', mood: 'specs', gap: 2500 }); return; }
      if (t.closest('[data-qs-open]')) { speak('What are we looking for?', 'c-search', { once: 'search', gap: 1500 }); return; }
      if ((el = t.closest('a[target="_blank"]')) && /coa|certificate|\.pdf/i.test((el.getAttribute('href') || '') + ' ' + el.textContent)) { speak('Ooh, a COA! Always check the batch number.', 'c-coa', { once: 'coa', mood: 'specs', gap: 2000 }); return; }
      if ((el = t.closest('a[href]')) && !el.target) { var h = el.getAttribute('href') || '';     // she picks the thread up on the next page
        if (/^\/next\/(vendors\/[^/]+\/|compare\/|shop\/\?|coas\/|reviews\/)/.test(h)) { try { sessionStorage.setItem('rv-say-next', /^\/next\/vendors\/[^/]+\//.test(h) ? 'vendor' : 'look'); } catch (x) { } } }
    });
    document.addEventListener('rv-reviews', function () { speak('Thanks for the review!', 'c-thanks', { force: true, mood: 'cheer' }); });
    // a word when each page opens: new visitors get a tour, everyone else a hint for that page
    var pg = location.pathname, pend = null, first = false, seenPg = false, vname = (($('.n-vhero h1') || {}).textContent || '').trim();
    try { pend = sessionStorage.getItem('rv-say-next'); sessionStorage.removeItem('rv-say-next'); first = !localStorage.getItem('rv-met'); localStorage.setItem('rv-met', '1');
      seenPg = !!sessionStorage.getItem('rv-said-' + pg); sessionStorage.setItem('rv-said-' + pg, '1'); } catch (x) { }
    var vActs = vname ? [{ label: 'Ask me about ' + vname, ask: 'Tell me about ' + vname }, { label: 'Read reviews', href: '#reviews' }] : null;
    var PAGE = [[/^\/next\/shop\/$/, 'c-shop', 'Want me to build your cart for you?', [{ label: 'Build my cart', flow: 'cart' }]],
      [/^\/next\/deals\//, 'c-deals', 'Bargain hunting? I love it!', [{ label: 'Watch a price for me', flow: 'prices' }]],
      [/^\/next\/reviews\//, 'c-reviews', 'Real reviews from real buyers!', [{ label: 'Write one', href: '#write' }]],
      [/^\/next\/compare\//, 'lineup', 'Let me line them up!', null], [/^\/next\/checkout\//, 'c-checkout', 'Almost there!', null],
      [/^\/next\/members\//, 'c-card', 'Ooh, fancy card! Tap it to flip it.', [{ label: 'Is membership worth it?', flow: 'plan' }]],
      [/^\/next\/support\//, 'gotthis', 'Tell me what happened. I got this!', [{ label: 'Report a problem', flow: 'order' }]],
      [/^\/next\/coas\//, 'c-coa', 'Ooh, COAs! Always check the batch number.', null],
      [/^\/next\/vendors\/$/, 'c-vendor', 'Let me pull up their records.', [{ label: 'Compare two vendors', flow: 'compare' }]],
      [/^\/next\/vendors\/[^/]+\/$/, 'c-vendor', 'Let me pull up their record.', vActs],
      [/^\/next\/$/, 'c-welcome', 'Welcome back!', IS_ACCT ? [{ label: 'What’s new?', ask: 'What’s new this week?' }] : [{ label: 'Show me around', tour: 1 }]]];
    var arrive = function () {
      if (WELCOME && IS_MEM) return speak('Member prices unlocked!', 'c-member', { force: true, mood: 'cheer', acts: [{ label: 'See my card', href: '/next/members/#card' }] });
      if (WELCOME && IS_ACCT) return speak('You’re in! Let’s go shopping.', 'c-acct', { force: true, mood: 'cheer', acts: [{ label: 'Build my cart', flow: 'cart' }, { label: 'See membership', href: '/next/members/#plans' }] });
      if (!IS_ACCT && document.querySelector('.n-gated')) return speak('Make a free account and I’ll show you everything inside!', 'c-gate', { force: true, mood: 'wave', acts: [{ label: 'Create a free account', href: '/next/join/' }, { label: 'Sign in', href: '/next/sign-in/' }] });
      if (first) return speak('Oh, you’re new here! Want a quick tour?', 'c-new', { force: true, mood: 'wave', acts: [{ label: 'Show me around', tour: 1 }] });
      if (pend === 'vendor' && vname) return speak('Let me pull up their record.', 'c-vendor', { force: true, mood: 'specs', acts: vActs });
      if (pend) return speak('Ooh, let me look into that!', 'c-look', { force: true, mood: 'specs' });
      if (seenPg) return;
      var m = PAGE.filter(function (x) { return x[0].test(pg); })[0]; if (m) speak(m[2], m[1], { force: true, mood: 'wave', acts: m[3] || undefined });
    };
    setTimeout(arrive, document.documentElement.classList.contains('rv-intro') ? 6200 : 1500);
    // if you go quiet, she checks in; reach the bottom of a long page and she pops up
    var idleT = 0, idle = function () { clearTimeout(idleT); idleT = setTimeout(function () { speak('Need a hand finding anything?', 'c-idle', { once: 'idle', mood: 'wave', acts: [{ label: 'Yes, please', open: 1 }] }); }, 45000); };
    ['pointerdown', 'keydown', 'scroll'].forEach(function (ev) { addEventListener(ev, idle, { passive: true }); }); idle();
  }
  $$('[data-gemma-open]').forEach(function (b) { b.addEventListener('click', function () { openG(); }); });
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-gemma-ask]'); if (b) { e.preventDefault(); openG(b.dataset.gemmaAsk); } });
  $$('[data-gemma-close]').forEach(function (b) { b.addEventListener('click', closeG); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel && panel.classList.contains('open')) closeG(); });
  $$('[data-gemma-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var i = $('input', f), q = (i.value || '').trim(); if (!q) return; i.value = '';
      if (inline || (panel && panel.contains(f))) ask(q); else openG(q);
    });
  });

  // tabs (vendor profile)
  $$('[data-tabs]').forEach(function (box) {
    $$('[data-tab]', box).forEach(function (b) { b.addEventListener('click', function () {
      $$('[data-tab]', box).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
      $$('[data-panel]', box).forEach(function (p) { p.hidden = p.dataset.panel !== b.dataset.tab; });
    }); });
  });
  // testing tracker filters
  var tq = $('input[data-tq]'), tv = $('select[data-tv]'), tmore = $('[data-tc-more]'), tlim = 24;
  function tf() { var t = (tq && tq.value || '').toLowerCase().trim(), v = tv && tv.value, n = 0;
    $$('[data-tcgrid] .n-tc').forEach(function (c) { var ok = (!t || c.dataset.tq.indexOf(t) > -1) && (!v || c.dataset.tv === v); if (ok) n++; c.hidden = !ok || n > tlim; });
    var cc = $('[data-tc-count]'); if (cc) cc.textContent = n; if (tmore) tmore.hidden = n <= tlim; }
  if (tq) tq.addEventListener('input', function () { tlim = 24; tf(); }); if (tv) tv.addEventListener('change', function () { tlim = 24; tf(); });
  if (tmore) tmore.addEventListener('click', function () { tlim += 24; tf(); });
  if ($('[data-tcgrid]')) tf();
  // certificate search
  var cq = $('[data-cg-q]'); if (cq) cq.addEventListener('input', function () { var t = cq.value.toLowerCase().trim(); $$('.n-cg').forEach(function (g) { g.hidden = t && g.dataset.cg.indexOf(t) < 0; }); });

  function toast(msg) {
    var t = $('.rv-toast'); if (!t) { t = document.createElement('div'); t.className = 'rv-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }
  window.RVToast = toast;
})();

/* home hero: tap a number on the example lab report */
(function () {
  var show = function (d) {
    var box = d.closest('[data-lab]'), out = box && box.querySelector('[data-lab-out]'); if (!out) return;
    box.querySelectorAll('[data-lab-tip]').forEach(function (x) { x.classList.toggle('on', x === d); x.setAttribute('aria-pressed', x === d ? 'true' : 'false'); });
    out.textContent = ''; var b = document.createElement('b'); b.textContent = d.getAttribute('data-t') + ' '; out.appendChild(b); out.appendChild(document.createTextNode(d.getAttribute('data-d')));
  };
  document.addEventListener('click', function (e) { var d = e.target.closest && e.target.closest('[data-lab-tip]'); if (d) show(d); });
  document.addEventListener('mouseover', function (e) { var d = e.target.closest && e.target.closest('[data-lab-tip]'); if (d && matchMedia('(hover: hover)').matches) show(d); });
})();
/* hero chip -> globe pin */
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest ? e.target.closest('[data-globe-pin]') : null;
  if (!b || !window.RVGlobe) return;
  var o = b.closest('.n-orb'), cv = o && o.querySelector('canvas[data-globe]');
  if (cv) window.RVGlobe.show(cv, parseInt(b.getAttribute('data-globe-pin'), 10) || 0);
});
