/* Research Vault preview, round 2: Gemma that follows you (guides, popular asks, nudges), compare, reviews,
   deals with alerts, the membership calculator and the team demos. Builds on window.RV from app.js.
   Nothing here talks to researchvault.io; anything a viewer "saves" stays in this browser. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var path = location.pathname;

  document.addEventListener('rv-ready', function () {
    var R = window.RV, D = R.DATA, V = R.V, money = R.money, esc = R.esc, disp = R.disp, when = R.when, store = R.store, toast = R.toast;
    var VAL = +D.points.POINTS_VALUE_PER_POINT || 0.1;
    var vlist = Object.keys(V).map(function (k) { return V[k]; });
    var groupBy = function (key) { return R.GROUPS.find(function (g) { return g.key === key; }); };
    var sel = function (attrs, opts, cur) { return '<select class="n-sel" ' + attrs + '>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    var compOpts = R.GROUPS.map(function (g) { return [g.key, disp(g.n)]; });
    var vendOpts = vlist.map(function (v) { return [v.slug, v.name]; });
    var perMg = function (i) { var m = /^([\d.]+)\s*mg$/i.exec(i.s || ''); return m ? i.p / (+m[1] * 10) : null; };    // 10-vial kit

    /* ---------------- shared builders (compare page, Gemma guides) ---------------- */
    function vendorTable(slugs) {
      var vs = slugs.map(function (s) { return V[s]; }).filter(Boolean); if (vs.length < 2) return '<p class="muted">Pick at least two vendors.</p>';
      var items = function (v) { return R.ITEMS.filter(function (i) { return i.v === v.slug; }); };
      var tests = function (v) { return D.tests.filter(function (t) { return t[2] === v.name; }).length; };
      var whs = function (v) { var w = Array.from(new Set(items(v).map(function (i) { return i.wh; }))); return w.map(function (x) { return x === 'US' ? 'USA' : 'Intl'; }).join(' + '); };
      var reviews = function (v) { var r = store.get('rv-reviews-' + v.slug, []); return r.length ? (r.reduce(function (a, x) { return a + x.s; }, 0) / r.length).toFixed(1) + ' ★ (' + r.length + ', this device)' : 'None yet'; };
      var best = function (f, hi) { var vals = vs.map(f); var b = hi ? Math.max.apply(null, vals) : Math.min.apply(null, vals); return function (v) { return f(v) === b && vs.length > 1 ? ' class="win"' : ''; }; };
      var rows = [['COA coverage', function (v) { return v.score + '%'; }, best(function (v) { return v.score; }, true)], ['COAs on file', function (v) { return v.coas; }, best(function (v) { return v.coas; }, true)],
        ['Vault tests passed', function (v) { return tests(v) || '—'; }, best(tests, true)], ['Listings', function (v) { return items(v).length; }, best(function (v) { return items(v).length; }, true)],
        ['Compounds', function (v) { return new Set(items(v).map(function (i) { return i.n.toLowerCase(); })).size; }, function () { return ''; }],
        ['Warehouses', whs, function () { return ''; }], ['On the vault since', function (v) { return when(v.since); }, function () { return ''; }], ['Reviews', reviews, function () { return ''; }]];
      var h = '<div class="n-tablewrap"><table class="n-table cmp-t"><thead><tr><th></th>' + vs.map(function (v) { return '<th><a class="v-th" href="/next/vendors/' + v.slug + '/">' + (window.RVLogo ? window.RVLogo(v.slug, 'md') : '') + '<span>' + esc(v.name) + '</span></a></th>'; }).join('') + '</tr></thead><tbody>' +
        rows.map(function (r) { return '<tr><td>' + r[0] + '</td>' + vs.map(function (v) { return '<td' + r[2](v) + '>' + r[1](v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
      // the prices they share, head to head
      var shared = R.GROUPS.map(function (g) {
        return g.sizes.map(function (s) {
          var cells = vs.map(function (v) { var o = g.items.filter(function (i) { return i.v === v.slug && i.s === s && i.st > 0; }).sort(function (a, b) { return a.p - b.p; })[0]; return o ? o.p : null; });
          return cells.every(function (c) { return c != null; }) ? { n: disp(g.n), s: s, cells: cells } : null;
        });
      }).flat().filter(Boolean);
      var wins = vs.map(function () { return 0; });
      shared.forEach(function (r) { var m = Math.min.apply(null, r.cells); r.cells.forEach(function (c, k) { if (c === m) wins[k]++; }); });
      h += '<h3 class="cmp-h">Prices they share <small class="muted">' + shared.length + ' compound sizes · members’ prices per kit</small></h3>';
      if (shared.length) {
        h += '<p class="cmp-sum">' + vs.map(function (v, k) { return '<span><b>' + esc(v.name) + '</b> is cheapest on ' + wins[k] + '</span>'; }).join('') + '</p>' +
          '<div class="n-tablewrap"><table class="n-table"><thead><tr><th>Compound</th><th>Size</th>' + vs.map(function (v) { return '<th><span class="v-th">' + (window.RVLogo ? window.RVLogo(v.slug, 'sm') : '') + '<span>' + esc(v.name) + '</span></span></th>'; }).join('') + '</tr></thead><tbody>' +
          shared.slice(0, 25).map(function (r) { var m = Math.min.apply(null, r.cells); return '<tr><td>' + esc(r.n) + '</td><td>' + esc(r.s) + '</td>' + r.cells.map(function (c) { return '<td' + (c === m ? ' class="win"' : '') + '>' + money(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
          (shared.length > 25 ? '<p class="muted">Showing 25 of ' + shared.length + '.</p>' : '');
      } else h += '<p class="muted">They don’t sell any of the same compound sizes right now.</p>';
      return h;
    }
    function priceTable(key, member) {
      var g = groupBy(key); if (!g) return ''; member = member && R.member;
      if (!R.member) {      // public view: one official price, no member column
        var rs = g.items.slice().sort(function (a, b) { return R.mg(a.s) - R.mg(b.s) || a.sp - b.sp; }), pp = rs.map(function (i) { var m = /^([\d.]+)\s*mg$/i.exec(i.s || ''); return m ? i.sp / (+m[1] * 10) : null; });
        var bp = Math.min.apply(null, pp.filter(function (x, k) { return x != null && rs[k].st > 0; }).concat([9e9]));
        return '<p class="cmp-sum"><span><b>' + esc(disp(g.n)) + '</b>: ' + rs.length + ' listings from ' + new Set(rs.map(function (i) { return i.v; })).size + ' vendors · official prices</span>' + (bp < 9e9 ? '<span>Best per mg <b>' + money(bp) + '</b></span>' : '') + '<span>Members save more: <a href="/next/members/#plans">see membership</a></span></p>' +
          '<div class="n-tablewrap"><table class="n-table"><thead><tr><th>Vendor</th><th>Size</th><th>Price</th><th>Per mg</th><th>Warehouse</th><th>COA</th><th></th></tr></thead><tbody>' +
          rs.map(function (i, k) { var out = i.st <= 0; return '<tr' + (out ? ' class="out"' : '') + '><td><a href="/next/vendors/' + i.v + '/">' + esc(V[i.v].name) + '</a></td><td>' + esc(i.s) + '</td><td><b>' + money(i.sp) + '</b></td><td' + (pp[k] != null && pp[k] === bp ? ' class="win"' : '') + '>' + (pp[k] != null ? '$' + pp[k].toFixed(2) : '—') + '</td><td>' + (i.wh === 'US' ? 'USA' : 'Intl') + '</td><td>' + (i.coa ? '✓' : '—') + '</td><td>' + (out ? '<span class="pc-out">Sold out</span>' : '<button type="button" class="n-btn n-btn-navy n-btn-xs" data-add="' + esc(i.sku) + '">Add</button>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      }
      var rows = g.items.slice().sort(function (a, b) { return R.mg(a.s) - R.mg(b.s) || (member ? a.p - b.p : a.sp - b.sp); });
      var pm = rows.map(function (i) { var x = perMg(i); return x == null ? null : (member ? x : i.sp / (R.mg(i.s) * 10)); });
      var bestPm = Math.min.apply(null, pm.filter(function (x) { return x != null && rows[pm.indexOf(x)].st > 0; }).concat([9e9]));
      return '<p class="cmp-sum"><span><b>' + esc(disp(g.n)) + '</b>: ' + rows.length + ' listings from ' + new Set(rows.map(function (i) { return i.v; })).size + ' vendors</span>' + (bestPm < 9e9 ? '<span>Best per mg <b>' + money(bestPm).replace(/\.(\d\d)$/, '.$1') + '</b></span>' : '') + '</p>' +
        '<div class="n-tablewrap"><table class="n-table"><thead><tr><th>Vendor</th><th>Size</th><th>' + (member ? 'Member' : 'Non-member') + '</th><th>' + (member ? 'Non-member' : 'Member') + '</th><th>Per mg</th><th>Warehouse</th><th>COA</th><th></th></tr></thead><tbody>' +
        rows.map(function (i, k) { var a = member ? i.p : i.sp, b = member ? i.sp : i.p, out = i.st <= 0;
          return '<tr' + (out ? ' class="out"' : '') + '><td><a href="/next/vendors/' + i.v + '/">' + esc(V[i.v].name) + '</a></td><td>' + esc(i.s) + '</td><td><b>' + money(a) + '</b></td><td>' + money(b) + '</td><td' + (pm[k] != null && pm[k] === bestPm ? ' class="win"' : '') + '>' + (pm[k] != null ? '$' + pm[k].toFixed(2) : '—') + '</td><td>' + (i.wh === 'US' ? 'USA' : 'Intl') + '</td><td>' + (i.coa ? '✓' : '—') + '</td><td>' + (out ? '<span class="pc-out">Sold out</span>' : '<button type="button" class="n-btn n-btn-navy n-btn-xs" data-add="' + esc(i.sku) + '">Add</button>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    function planCalc(kits, key) {
      var g = groupBy(key) || R.GROUPS[0], o = g.items.filter(function (i) { return i.st > 0; }).sort(function (a, b) { return (a.mp || a.p) - (b.mp || b.p); })[0] || g.items[0];
      var std = o.sp * kits, mem = (o.mp || o.p) * kits, save = std - mem, pts = Math.floor(mem), ptsV = pts * VAL;
      var monthly = D.plans.find(function (p) { return p.mode === 'recurring_monthly' && p.tier !== 'business'; }), yearly = D.plans.find(function (p) { return p.mode === 'one_time'; });
      var netM = monthly ? save + ptsV - monthly.price : null, netY = yearly ? save + ptsV - yearly.price / 12 : null;
      var pick = netY != null && netY >= (netM || -9e9) ? yearly : monthly, net = pick === yearly ? netY : netM;
      return '<div class="mc-res"><div><span>Non-member</span><b>' + money(std) + '</b><small>/ month</small></div><div><span>Member</span><b>' + money(mem) + '</b><small>/ month</small></div><div><span>Points earned</span><b>' + pts + '</b><small>worth ' + money(ptsV) + '</small></div></div>' +
        '<p class="mc-say">' + (window.RVGemmaFace || '') + '<span>' + (net > 0 ? 'With ' + kits + ' kit' + (kits === 1 ? '' : 's') + ' of ' + esc(disp(g.n)) + ' ' + esc(o.s) + ' a month, the <b>' + esc(pick.name) + '</b> pays for itself: you come out about <b>' + money(net) + '</b> a month ahead after the fee.' :
          'At ' + kits + ' kit' + (kits === 1 ? '' : 's') + ' a month the fee is more than you’d save on ' + esc(disp(g.n)) + '. Upload a lab test or review a vendor to earn points without a membership, or join when you order more.') + '</span></p>';
    }

    /* ---------------- Gemma: tabs, context chips, guides, nudge ---------------- */
    var panel = $('#gemma-panel'), thread = $('[data-gemma-inline]') || (panel && $('[data-gp="chat"]', panel));
    function tab(name) { if (!panel) return; $$('[data-gt]', panel).forEach(function (b) { b.classList.toggle('on', b.dataset.gt === name); }); $$('[data-gp]', panel).forEach(function (p) { p.hidden = p.dataset.gp !== name; }); }
    function openPanel() { if (!panel) return; panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); }
    if (panel) $$('[data-gt]', panel).forEach(function (b) { b.addEventListener('click', function () { tab(b.dataset.gt); }); });
    document.addEventListener('click', function (e) { if (e.target.closest('[data-gemma-ask]') && panel && !$('[data-gemma-inline]')) tab('chat'); }, true);
    var vendorHere = (/^\/next\/vendors\/([^/]+)\//.exec(path) || [])[1];
    var CTX = path.indexOf('/next/shop') === 0 ? [['flow', 'cart', 'Build a cart for me'], ['ask', 'Who sells BPC-157 10mg for the least?'], ['flow', 'plan', 'Is membership worth it?']]
      : vendorHere && V[vendorHere] ? [['flow', 'compare', 'Compare ' + V[vendorHere].name + ' with…'], ['ask', 'Did ' + V[vendorHere].name.replace(/\s*\(.*\)/, '') + ' upload any new COAs this month?'], ['ask', 'Tell me about ' + V[vendorHere].name]]
      : path.indexOf('/next/coas') === 0 || path.indexOf('/next/testing') === 0 ? [['flow', 'coa', 'Find a COA'], ['ask', 'Show the latest vault tests'], ['flow', 'earn', 'Earn points for a test']]
      : path.indexOf('/next/deals') === 0 ? [['ask', 'What’s on special this week?'], ['flow', 'prices', 'Compare prices for a compound'], ['flow', 'cart', 'Build the cheapest cart']]
      : path.indexOf('/next/members') === 0 ? [['flow', 'plan', 'Is membership worth it?'], ['flow', 'earn', 'Earn points without a membership'], ['ask', 'How do Vault Points work?']]
      : path.indexOf('/next/support') === 0 || path.indexOf('/next/track') === 0 ? [['flow', 'order', 'Problem with an order'], ['flow', 'account', 'Account or membership'], ['ask', 'Where is my order?']]
      : [['flow', 'start', 'Not sure where to start?'], ['flow', 'cart', 'Build a cart'], ['flow', 'compare', 'Compare vendors']];
    $$('[data-g-ctx]').forEach(function (h) { h.innerHTML = CTX.map(function (c) { return c[0] === 'flow' ? '<button type="button" data-g-flow="' + c[1] + '">' + esc(c[2]) + '</button>' : '<button type="button" data-gemma-ask="' + esc(c[1]) + '">' + esc(c[1]) + '</button>'; }).join(''); });

    function bubble(html, cls) { if (!thread) return null; var d = document.createElement('div'); d.className = cls || 'g-msg'; d.innerHTML = html; thread.appendChild(d); thread.scrollTop = thread.scrollHeight; return d; }
    function card(title, inner) { return '<div class="g-flow"><b class="gf-t">' + title + '</b>' + inner + '</div>'; }
    var FLOWS = {
      cart: function (box) {
        box.innerHTML = card('Build a cart', '<div class="gf-rows" data-gf-rows></div><button type="button" class="gf-add" data-gf-add>+ Add a compound</button>' +
          '<div class="gf-rules"><label><input type="checkbox" data-gf-r="coa"> COA on file</label><label><input type="checkbox" data-gf-r="score"> COA coverage 85%+</label><label><input type="checkbox" data-gf-r="us"> USA warehouse</label></div>' +
          '<button type="button" class="n-btn n-btn-navy n-btn-sm" data-gf-run>Find the best cart</button><div data-gf-out></div>');
        var rowsEl = $('[data-gf-rows]', box), add = function (key, size, q) {
          var g = groupBy(key) || R.GROUPS[0], d = document.createElement('div'); d.className = 'gf-row';
          d.innerHTML = sel('data-c', compOpts, g.key) + sel('data-s', g.sizes.map(function (s) { return [s, s]; }), size || g.sizes[0]) + '<input type="number" min="1" max="50" value="' + (q || 1) + '" aria-label="Kits" data-q><button type="button" aria-label="Remove" data-x>×</button>';
          rowsEl.appendChild(d);
        };
        rowsEl.addEventListener('change', function (e) { if (e.target.matches('[data-c]')) { var g = groupBy(e.target.value); e.target.nextElementSibling.outerHTML = sel('data-s', g.sizes.map(function (s) { return [s, s]; }), g.sizes[0]); } });
        rowsEl.addEventListener('click', function (e) { if (e.target.matches('[data-x]')) e.target.parentNode.remove(); });
        $('[data-gf-add]', box).addEventListener('click', function () { add(R.GROUPS[0].key); });
        add('retatrutide', '10mg', 2);
        $('[data-gf-run]', box).addEventListener('click', function () {
          var rows = $$('.gf-row', box).map(function (r) { return { key: $('[data-c]', r).value, size: $('[data-s]', r).value, q: Math.max(1, +$('[data-q]', r).value || 1) }; });
          var rules = { member: true }; $$('[data-gf-r]', box).forEach(function (c) { rules[c.dataset.gfR] = c.checked; });
          var P = R.plan(rows, rules), t = 0, std = 0; P.lines.forEach(function (l) { t += l.o.p * l.r.q; std += l.o.sp * l.r.q; });
          if (window.RVPick) { $('[data-gf-out]', box).innerHTML = '<p class="gf-sub">Every vendor that carries each line, best price first. Tap one to switch.</p>' + window.RVPick(P, rules); return; }
          $('[data-gf-out]', box).innerHTML = (P.lines.length ? '<div class="g-tbl"><table><tbody>' + P.lines.map(function (l) { return '<tr><td>' + l.r.q + ' × ' + esc(disp(l.o.n)) + ' ' + esc(l.o.s) + '</td><td>' + esc(V[l.o.v].name) + '</td><td>' + money(l.o.p * l.r.q) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
            '<p><b>' + money(t) + '</b> for members' + (std > t ? ' · non-members ' + money(std) : '') + '</p><button type="button" class="n-btn n-btn-navy n-btn-sm" data-gf-cart>Add to my cart</button>' : '') +
            (P.missing.length ? '<p class="nb-miss">Nothing meets your rules for ' + P.missing.length + ' line' + (P.missing.length === 1 ? '' : 's') + '. Untick a rule and try again.</p>' : '');
          var b = $('[data-gf-cart]', box); if (b) b.addEventListener('click', function () { R.addPlan(P); toast('Added to your cart'); });
        });
      },
      compare: function (box) {
        var pre = vendorHere && V[vendorHere] ? vendorHere : vlist[0].slug, other = vlist.find(function (v) { return v.slug !== pre; }).slug;
        box.innerHTML = card('Compare vendors', '<div class="gf-row two">' + sel('data-a', vendOpts, pre) + sel('data-b', vendOpts, other) + '</div><div data-gf-out></div>');
        var run = function () { var a2 = $('[data-a]', box).value, b2 = $('[data-b]', box).value; $('[data-gf-out]', box).innerHTML = vendorTable([a2, b2]) + (a2 !== b2 ? '<a class="g-src g-full" href="/next/compare/?v=' + a2 + ',' + b2 + '">Open the full comparison ↗</a>' : ''); };
        $$('select', box).forEach(function (s) { s.addEventListener('change', run); }); run();
      },
      prices: function (box) {
        box.innerHTML = card('Compare prices', sel('data-c', compOpts, 'bpc-157') + '<div data-gf-out></div>');
        var run = function () { $('[data-gf-out]', box).innerHTML = priceTable($('[data-c]', box).value, true); };
        $('[data-c]', box).addEventListener('change', run); run();
      },
      coa: function (box) {
        box.innerHTML = card('Find a COA', sel('data-c', compOpts, 'bpc-157') + '<div data-gf-out></div>');
        var run = function () {
          var g = groupBy($('[data-c]', box).value), docs = g.items.filter(function (i) { return D.coaUrl[i.sku]; }).sort(function (a, b) { return (D.coaDate[b.sku] || '') < (D.coaDate[a.sku] || '') ? -1 : 1; });
          var tests = D.tests.filter(function (t) { return t[0].toLowerCase().trim() === g.key; });
          $('[data-gf-out]', box).innerHTML = (docs.length || tests.length ? '<ul class="gf-docs">' + docs.slice(0, 6).map(function (i) { return '<li><a href="' + esc(D.coaUrl[i.sku]) + '" target="_blank" rel="noopener">' + esc(V[i.v].name) + ' · ' + esc(i.s) + '</a><small>' + when(D.coaDate[i.sku]) + '</small></li>'; }).join('') +
            tests.slice(0, 4).map(function (t) { return '<li>' + (t[5] ? '<a href="' + esc(t[5]) + '" target="_blank" rel="noopener">' : '<span>') + 'Vault test · ' + esc(t[2]) + ' · ' + esc(t[1]) + (t[5] ? '</a>' : '</span>') + '<small>Passed ' + when(t[4]) + '</small></li>'; }).join('') + '</ul>' : '<p class="muted">No COA on file for this compound yet.</p>') +
            '<a class="g-src" href="/next/coas/">All certificates ↗</a>';
        };
        $('[data-c]', box).addEventListener('change', run); run();
      },
      order: function (box) {
        box.innerHTML = card('Problem with an order', '<label>What happened?' + sel('data-i', [['damaged', 'Damaged or cracked vial'], ['missing', 'Something is missing'], ['wrong', 'Wrong item'], ['late', 'Hasn’t arrived / tracking'], ['customs', 'Stuck in customs']]) + '</label>' +
          '<label>Which vendor?' + sel('data-v', vendOpts) + '</label><label>Order number<input class="n-sel" placeholder="e.g. RV-10432" data-o></label><button type="button" class="n-btn n-btn-navy n-btn-sm" data-go>Send to the vendor</button><div data-gf-out></div>');
        $('[data-go]', box).addEventListener('click', function () {
          var v = V[$('[data-v]', box).value], o = $('[data-o]', box).value.trim() || 'your order', i = $('[data-i]', box);
          $('[data-gf-out]', box).innerHTML = '<div class="g-route"><b>Order support · sent to ' + esc(v.name) + '</b><span>Case opened for ' + esc(o) + ': “' + esc(i.options[i.selectedIndex].text) + '”. ' + esc(v.name) + ' sees the order and items; you’ll get their reply here and by email. ' + (i.value === 'damaged' ? 'Add a photo of the vial to speed it up.' : '') + '</span></div><p class="g-note">Preview: nothing is sent.</p>';
        });
      },
      account: function (box) {
        box.innerHTML = card('Account or membership', '<label>What’s wrong?' + sel('data-i', [['double', 'I was charged twice'], ['cancel', 'Cancel or pause my membership'], ['points', 'My points are missing'], ['signin', 'I can’t sign in']]) + '</label><button type="button" class="n-btn n-btn-navy n-btn-sm" data-go>Get help</button><div data-gf-out></div>');
        $('[data-go]', box).addEventListener('click', function () {
          var k = $('[data-i]', box).value, msg = { double: 'Flagged to an admin with both charges attached. Pick a fix and it’s done once they confirm:', cancel: 'You can pause for a month instead of cancelling and keep your points. Or cancel now:', points: 'I’ve asked an admin to check your last orders against your balance. Usually sorted within a day.', signin: 'I’ve sent a reset link to your email. If it doesn’t arrive, an admin will verify you and reset it.' }[k];
          var chips = { double: ['Refund the extra charge', 'Add a free month instead'], cancel: ['Pause for a month', 'Cancel at the end of this period'] }[k] || [];
          $('[data-gf-out]', box).innerHTML = '<div class="g-route acct"><b>Account support · Research Vault admin</b><span>' + msg + '</span>' + (chips.length ? '<div class="g-chips">' + chips.map(function (c) { return '<button type="button" data-gemma-ask="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div>' : '') + '</div><p class="g-note">Preview: nothing is sent.</p>';
        });
      },
      plan: function (box) {
        if (!R.acct) { box.innerHTML = card('Is membership worth it?', '<p>Make a free account and I’ll run the numbers on your own orders. Here’s what membership adds:</p><ul class="gf-docs"><li>Member pricing at every vetted vendor</li><li>1 Vault Point per $1 on every order</li><li>Double points on your birthday and membership anniversary</li><li>Members-only deals and early access</li></ul><div class="g-chips"><a href="/next/sign-in/">Sign in to see your prices</a><a href="/next/members/">Membership plans</a></div>'); return; }
        box.innerHTML = card('Is membership worth it?', '<label>Kits a month <input type="range" min="1" max="30" value="4" data-k> <b data-kv>4</b></label>' + sel('data-c', compOpts, 'retatrutide') + '<div data-gf-out></div>');
        var run = function () { $('[data-kv]', box).textContent = $('[data-k]', box).value; $('[data-gf-out]', box).innerHTML = planCalc(+$('[data-k]', box).value, $('[data-c]', box).value); };
        $$('input,select', box).forEach(function (x) { x.addEventListener('input', run); x.addEventListener('change', run); }); run();
      },
      earn: function (box) {
        box.innerHTML = card('Earn Vault Points', '<ul class="gf-docs"><li><span>Upload an independent lab test</span><small>+250 · everyone</small></li><li><span>Review a vendor you ordered from</span><small>+50 · everyone</small></li><li><span>Every purchase</span><small>1 per $1 · members</small></li><li><span>Refer a researcher</span><small>+250 · members</small></li></ul>' +
          '<div class="g-chips"><a href="/next/coas/#upload">Upload a test</a><a href="/next/reviews/#write">Review a vendor</a><a href="/next/members/">See rewards</a></div><p class="g-note">Earning amounts are proposals for the redesign.</p>');
      }
    };

    /* ---------------- "not sure where to start": goal-first guide, research use only ---------------- */
    var AREAS = [['Metabolic & Weight', 'Glucose, appetite and energy-balance research, including the GLP-1 family'], ['Healing & Recovery', 'Tissue, tendon, skin and gut repair models'],
      ['Growth Hormone Secretagogues', 'Research on the growth-hormone and IGF-1 axis'], ['Cognitive & Longevity', 'Neuroprotection, sleep and aging pathways'],
      ['Immune & Anti-inflammatory', 'Immune signaling and inflammation models'], ['Sexual & Neuroendocrine', 'Hormone-axis, pigmentation and neuroendocrine research'],
      ['Cosmetic', 'Skin and expression-line research'], ['Support & Other', 'Supplies and support compounds']].filter(function (a) { return D.lib.some(function (l) { return l[1] === a[0] && l[3]; }); });
    var pickFor = function (key, pref) {
      var g = groupBy(key); if (!g) return null;
      var c = g.items.filter(function (i) { return i.st > 0 && (pref !== 'us' || i.wh === 'US'); });
      if (pref === 'test') c.sort(function (a, b) { return (b.coa ? 1 : 0) - (a.coa ? 1 : 0) || V[b.v].score - V[a.v].score || a.p - b.p; });
      else c.sort(function (a, b) { return a.p - b.p; });
      return c[0] || null;
    };
    FLOWS.start = function (box, pre) {
      var st = { who: (pre && pre.who) || '', area: (pre && pre.area) || '', pref: '' };
      var step = function () {
        var h = '';
        if (!st.who) h = '<p><b>Happy to help.</b> Who are you shopping for?</p><div class="gs-opts"><button type="button" data-w="own">My own lab research</button><button type="button" data-w="biz">My business or my customers</button></div>';
        else if (!st.area) h = '<p>What area of research are you working in? Here’s what each one covers:</p><div class="gs-areas">' + AREAS.map(function (a) { return '<button type="button" data-a="' + esc(a[0]) + '"><b>' + esc(a[0]) + '</b><small>' + esc(a[1]) + '</small></button>'; }).join('') + '</div>';
        else if (!st.pref) h = '<p>Got it: <b>' + esc(st.area) + '</b>. What matters most to you?</p><div class="gs-opts"><button type="button" data-p="price">Lowest price</button><button type="button" data-p="test">Most lab testing</button><button type="button" data-p="us">Ships from the USA</button></div>';
        else {
          var lib = D.lib.filter(function (l) { return l[1] === st.area && l[3]; }).map(function (l) { return { l: l, g: groupBy(l[3]), o: pickFor(l[3], st.pref) }; }).filter(function (x) { return x.g && x.o; })
            .sort(function (a, b) { return new Set(b.g.items.map(function (i) { return i.v; })).size - new Set(a.g.items.map(function (i) { return i.v; })).size; }).slice(0, 5);
          var by = { price: R.member ? 'lowest member price' : 'lowest price', test: 'COA on file and vendor COA coverage', us: 'USA-warehouse stock' }[st.pref];
          h = '<p>Here’s where I’d start in <b>' + esc(st.area) + '</b> research' + (st.who === 'biz' ? ' for your customers' : '') + ', picked by ' + by + ':</p>' +
            (lib.length ? '<div class="gs-res">' + lib.map(function (x) { return '<div class="gs-c"><b>' + esc(disp(x.l[0])) + '</b><p>' + esc(disp(x.l[2])) + '</p><div class="gs-pick"><span>' + esc(V[x.o.v].name) + ' · ' + esc(x.o.s) + ' · <b>' + money(x.o.p) + '</b>' + (x.o.coa ? ' · COA ✓' : '') + (x.o.wh === 'US' ? ' · USA' : '') + '</span>' +
              '<span class="gs-btns"><button type="button" class="n-btn n-btn-navy n-btn-xs" data-add="' + esc(x.o.sku) + '">Add</button><a href="/next/compare/?c=' + encodeURIComponent(x.g.key) + '">Compare</a></span></div></div>'; }).join('') + '</div>'
              : '<p class="muted">Nothing in stock matches that yet. Try another preference.</p>') +
            (st.who === 'biz' && lib.length ? '<div class="gs-shelf"><b>A starter shelf for your customers</b><span>5 kits of each pick: <b data-shelf-t></b> at ' + (R.member ? 'your member prices' : 'official prices') + '.</span><button type="button" class="n-btn n-btn-navy n-btn-sm" data-shelf>Add the shelf to my cart</button><small>Stocking for a store? The RV Business Elite plan adds partner pricing. Product pages for your customers must stay research-use-only, with no health or dosing claims.</small></div>' : '') +
            '<p class="g-note">For laboratory research only. I can’t advise on personal use, dosing or health goals.</p><div class="g-chips"><button type="button" data-restart>Start over</button><button type="button" data-p2>Change preference</button></div>';
          setTimeout(function () {
            var sb = $('[data-shelf]', box); if (!sb) return;
            var rows = lib.map(function (x) { return { key: x.g.key, size: x.o.s, q: 5 }; }), P = R.plan(rows, { member: R.member, us: st.pref === 'us' }), tot = 0; P.lines.forEach(function (l) { tot += l.o.p * l.r.q; });
            $('[data-shelf-t]', box).textContent = money(tot); sb.addEventListener('click', function () { R.addPlan(P); toast('Starter shelf added to your cart'); });
          }, 0);
        }
        box.innerHTML = '<div class="g-flow">' + h + '</div>';
      };
      box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-w],[data-a],[data-p],[data-restart],[data-p2]'); if (!b) return;
        if (b.dataset.w) st.who = b.dataset.w; else if (b.dataset.a) st.area = b.dataset.a; else if (b.dataset.p) st.pref = b.dataset.p;
        else if (b.hasAttribute('data-restart')) st = { who: '', area: '', pref: '' }; else st.pref = '';
        step(); box.scrollIntoView({ block: 'nearest' });
      });
      step();
    };

    function flow(name, pre) {
      if (!FLOWS[name]) return;
      if (panel && !$('[data-gemma-inline]')) { openPanel(); tab('chat'); }
      var lastMsg = thread && thread.lastElementChild, box;
      if (lastMsg && lastMsg.dataset.flow === name) { box = lastMsg; box.innerHTML = ''; } else { box = bubble('', 'g-msg g-flowbox g-in'); if (box) box.dataset.flow = name; }   // don't stack copies of the same guide
      if (box) { FLOWS[name](box, pre); if (window.RVSay) window.RVSay(name === 'compare' ? 'lineup' : name === 'order' || name === 'account' ? 'gotthis' : 'onit'); setTimeout(function () { box.scrollIntoView({ block: 'nearest' }); }, 30); }
    }
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-g-flow]'); if (b) { e.preventDefault(); flow(b.dataset.gFlow, { area: b.dataset.gArea || '', who: b.dataset.gWho || '' }); } });
    // visitors: Gemma explains what's inside, then points to a free account
    var JOIN = '<div class="g-chips"><a href="/next/join/">Create a free account</a><a href="/next/sign-in/">Sign in</a></div>';
    Object.keys(FLOWS).forEach(function (k) { if (k === 'order' || k === 'account') return; var f0 = FLOWS[k];
      FLOWS[k] = function (box, pre) { if (R.acct) return f0(box, pre);
        box.innerHTML = card('Inside the vault', '<p>' + (k === 'start' ? 'Here’s what’s waiting inside: every vetted vendor with their COAs, prices and deals, verified reviews, and me building carts for you.' : 'I can do that as soon as you’re signed in.') + ' A free account takes a minute, and you can shop without a membership.</p>' + JOIN); }; });
    window.RVGemmaFlow = flow;

    // the nudge: one friendly tip per page visit, after a few seconds
    var nudge = $('[data-g-nudge]'), TIP = { '/next/shop/': ['Want me to build your cart? Pick from a list, no typing.', 'cart'], '/next/deals/': ['I can watch a price for you and tell you when it drops.', 'prices'], '/next/members/': ['Want to see what membership adds for you?', 'plan'], '/next/support/': ['Tell me what happened and I’ll send it to the right person.', 'order'] }[path]
      || (vendorHere ? ['Want to compare ' + ((V[vendorHere] || {}).name || 'this vendor') + ' with another vendor?', 'compare'] : ['New here? Tell me what you’re researching and I’ll point you to the right compounds and vendors.', 'start']);
    var seen = false; try { seen = sessionStorage.getItem('rv-nudge-' + path) === '1'; } catch (e) { }
    if (nudge && !seen && !window.RVBuddy && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTimeout(function () { if (panel && panel.classList.contains('open')) return; $('[data-g-nudge-t]', nudge).textContent = TIP[0]; nudge.hidden = false; requestAnimationFrame(function () { nudge.classList.add('on'); }); }, 6000);
      var hide = function () { nudge.classList.remove('on'); setTimeout(function () { nudge.hidden = true; }, 300); try { sessionStorage.setItem('rv-nudge-' + path, '1'); } catch (e) { } };
      $('[data-g-nudge-x]', nudge).addEventListener('click', hide);
      $('[data-g-nudge-go]', nudge).addEventListener('click', function () { hide(); flow(TIP[1]); });
    }

    // more answers for the popular questions; everything else falls through to the core engine
    var core = window.RVGemma.answer;
    var GOALS = [[/(los(e|ing)|drop|shed|burn)\s+(some\s+)?(weight|fat|pounds|lbs)|weight ?loss|fat ?loss|slim down|appetite|\bdiet\b|\bobes/, 'Metabolic & Weight', 'weight loss'],
      [/\bheal|injur|recover|tendon|ligament|joint|\bgut\b/, 'Healing & Recovery', 'an injury or recovery'], [/sleep|insomnia|memory|focus|brain|anxiety|stress|longevity|anti-?aging|\baging/, 'Cognitive & Longevity', 'sleep, focus or aging'],
      [/muscle|bulk|strength|growth hormone/, 'Growth Hormone Secretagogues', 'muscle or growth'], [/\bskin\b|wrinkle|collagen/, 'Cosmetic', 'skin'], [/\btan\b|tanning|libido|\bsex/, 'Sexual & Neuroendocrine', 'that'],
      [/immun|inflamm|\bsick/, 'Immune & Anti-inflammatory', 'immunity']];
    function extra(q) {
      var t = q.toLowerCase();
      var biz = /customer|client|my (store|shop|business)|resell|stock (up|my)|what should i stock/.test(t);
      var goal = GOALS.find(function (g) { return g[0].test(t); });
      if (goal && !biz) { var area = AREAS.some(function (a) { return a[0] === goal[1]; }) ? goal[1] : '';
        return '<p>I can’t recommend anything for you to take, or say how much or how fast. Everything in the vault is sold for laboratory research only, and I don’t give medical or dosing advice. If ' + goal[2] + ' is a goal for you personally, a doctor is the right person: they can talk you through approved options.</p>' +
          '<p>If you’re exploring this as <b>research</b>, I can show you what’s studied in that area, who has it tested and what it costs:</p><div class="g-chips"><button type="button" data-g-flow="start" data-g-who="own" data-g-area="' + esc(area) + '">Explore ' + esc(area || 'research areas') + '</button></div>'; }
      if (biz) return { flow: 'start', pre: { who: 'biz', area: goal && AREAS.some(function (a) { return a[0] === goal[1]; }) ? goal[1] : '' } };
      if (/don.?t know|not sure|where (do i|to) start|beginner|new (here|to (this|peptides))|what should i (buy|get)|what do people research|what.?s popular|recommend/.test(t)) return { flow: 'start' };
      if (/special|deal|on sale|discount/.test(t)) { var o = D.offers.slice().sort(function (a, b) { return (b[4] - b[3]) / b[4] - (a[4] - a[3]) / a[4]; }).slice(0, 5);
        return '<p>This week’s warehouse specials, biggest saving first:</p><div class="g-tbl"><table><tbody>' + o.map(function (x) { return '<tr><td>' + esc(disp(x[0])) + ' ' + esc(x[1]) + '</td><td>' + esc(V[x[2]].name) + '</td><td>' + money(x[3]) + ' <s>' + money(x[4]) + '</s></td></tr>'; }).join('') + '</tbody></table></div><a class="g-src" href="/next/deals/">All deals ↗</a>'; }
      if (/latest (vault )?tests|recent tests|new tests/.test(t)) { var ts = D.tests.slice().sort(function (a, b) { return a[4] < b[4] ? 1 : -1; }).slice(0, 5);
        return '<p>The latest vault tests, all passed:</p><div class="g-tbl"><table><tbody>' + ts.map(function (x) { return '<tr><td>' + esc(disp(x[0])) + ' ' + esc(x[1]) + '</td><td>' + esc(x[2]) + '</td><td>' + when(x[4]) + '</td></tr>'; }).join('') + '</tbody></table></div><a class="g-src" href="/next/testing/">Testing tracker ↗</a>'; }
      if (/testing score|coa coverage|how.*score/.test(t)) return '<p>A vendor’s <b>COA coverage</b> (the Testing Score) is the share of its listings with a certificate on file, straight from Research Vault’s own records. It updates itself whenever a COA or a vault test is added. Uther leads at ' + V.uther.score + '%.</p><a class="g-src" href="/next/vendors/">See every vendor ↗</a>';
      if (/worth it|membership.*(pay|worth)|should i (join|be a member)/.test(t)) return { flow: 'plan' };
      if (/without (a )?membership|non-?member.*points|earn points/.test(t)) return '<p>You don’t need a membership to earn. <b>Upload an independent lab test</b> for something you bought (+250 once approved) or <b>review a vendor</b> you ordered from (+50). Members also earn on every purchase.</p><div class="g-chips"><a href="/next/coas/#upload">Upload a test</a><a href="/next/reviews/#write">Review a vendor</a></div>';
      if (/where.*(my )?order|track/.test(t)) return '<p>Put your order number in the tracker and I’ll show every checkpoint. If something looks wrong I’ll open a case with the vendor.</p><div class="g-chips"><a href="/next/track/">Track an order</a><button type="button" data-g-flow="order">Report a problem</button></div>';
      // small talk
      if (/^\s*(hi|hey|hello|hiya|yo|good (morning|afternoon|evening))\b[\s!.,]*(gemma|there)?[\s!.?]*$/.test(t))
        return '<p>Hi! I’m Gemma. I can find the best price, check a COA, compare vendors or build your cart. What are you looking for today?</p><div class="g-chips"><button type="button" data-g-flow="start">Not sure where to start?</button><button type="button" data-g-flow="cart">Build a cart</button><button type="button" data-g-flow="compare">Compare vendors</button></div>';
      if (/^\s*(thanks|thank you|thx|ty|cheers|appreciate (it|that))\b[\s!.,]*(gemma|so much|a lot|again)?[\s!.]*$/.test(t))
        return '<p>Anytime! Want me to look anything else up?</p><div class="g-chips"><button type="button" data-gemma-ask="What’s new this week?">What’s new?</button><button type="button" data-gemma-ask="Any deals today?">Today’s deals</button><button type="button" data-gemma-ask="Who has the best COAs?">Best-tested vendors</button></div>';
      var named = R.GROUPS.some(function (x) { return t.replace(/glp-?3\s*rt/, 'retatrutide').indexOf(x.key) > -1; });
      // "who has the best COAs?" → the vendor ranking
      var vNamed = vlist.some(function (v) { return new RegExp('\\b' + v.name.toLowerCase().split(' ')[0] + '\\b').test(t); });
      if (!named && !vNamed && /(best|most|top|highest|good|reliable|trust\w*).{0,25}(coas?|tested|testing|lab reports?)|(coas?|testing).{0,15}(best|leader|highest)/.test(t)) return { core: 'Which vendor has the highest score?' };
      // what's new
      if (/what.?s new|new (this week|arrivals|listings|products|in)\b|anything new|latest (products|listings|arrivals)|just (added|arrived|landed)/.test(t)) {
        var nwG = {}; R.ITEMS.forEach(function (i) { if (!i.nw || i.st <= 0) return; var k = i.n.toLowerCase().trim(); if (!nwG[k] || i.p < nwG[k].p) nwG[k] = i; });
        var nwL = Object.keys(nwG).map(function (k) { return nwG[k]; }), cut = new Date(); cut.setDate(cut.getDate() - 14); cut = cut.toISOString().slice(0, 10);
        var fresh = Object.keys(D.coaDate).filter(function (s) { return D.coaDate[s] >= cut; }).length;
        if (!nwL.length) return '<p>Nothing new in stock right now. Want me to tell you when something lands? Turn on a price alert in Deals.</p><a class="g-src" href="/next/deals/">Deals ↗</a>';
        return '<p><b>' + nwL.length + ' compound' + (nwL.length === 1 ? '' : 's') + '</b> have new listings in stock' + (fresh ? ', and <b>' + fresh + '</b> listing' + (fresh === 1 ? '' : 's') + ' got a fresh COA in the last two weeks' : '') + '. A few to start with:</p><div class="g-tbl"><table><tbody>' +
          nwL.slice(0, 6).map(function (i) { return '<tr><td>' + esc(disp(i.n)) + ' ' + esc(i.s) + '</td><td>' + esc(V[i.v].name) + '</td><td>' + money(i.p) + '</td></tr>'; }).join('') + '</tbody></table></div><a class="g-src" href="/next/shop/?new=1">All new listings ↗</a>';
      }
      // reviews: what verified buyers say, and how to leave one
      var vHit = vlist.filter(function (v) { return t.indexOf(v.name.toLowerCase()) > -1; })[0] || vlist.filter(function (v) { return new RegExp('\\b' + v.name.toLowerCase().split(' ')[0] + '\\b').test(t); })[0];
      if (/(how|where|can i|want to|let me|i.?d like to).{0,30}\b(review|rate)\b|(write|leave|post|add) (a )?review/.test(t))
        return '<p>Only verified buyers can review, so the ratings mean something. <b>Members</b> with an order from that vendor review straight away; anyone else <b>uploads a receipt</b> or order confirmation, and it’s matched to the order before it posts. Each verified review earns +50 Vault Points.</p><div class="g-chips"><a href="/next/reviews/#write">Write a review</a>' + (vHit ? '<a href="/next/vendors/' + vHit.slug + '/#reviews">' + esc(vHit.name) + ' reviews</a>' : '<a href="/next/reviews/">Read reviews</a>') + '</div>';
      if (/\breviews?\b|\bratings?\b|\brated\b|feedback|reputation|what (do|are) (people|others|members|buyers|researchers) (say|saying|think)/.test(t)) {
        if (vHit) { var rs = rstat(vHit.slug), last2 = revs(vHit.slug).slice(-2).reverse();
          return '<p><b>' + esc(vHit.name) + '</b>: ' + (rs.n ? stars(rs.avg) + ' <b>' + rs.avg.toFixed(1) + '</b> from ' + rs.n + ' verified review' + (rs.n === 1 ? '' : 's') : 'no verified reviews yet') + '. COA coverage ' + vHit.score + '%, ' + vHit.coas + ' COAs on file.</p>' +
            last2.map(function (x) { return '<p class="g-q">“' + esc(x.text.slice(0, 140)) + '”</p>'; }).join('') + '<div class="g-chips"><a href="/next/vendors/' + vHit.slug + '/#reviews">All ' + esc(vHit.name) + ' reviews</a><a href="/next/reviews/#write">Write a review</a></div>'; }
        return '<p>Every review on the vault comes from a verified buyer: a member with the order on their account, or someone who uploaded a receipt. Here’s where each vendor stands:</p><div class="g-tbl"><table><tbody>' +
          vlist.map(function (v) { var s2 = rstat(v.slug); return '<tr><td>' + esc(v.name) + '</td><td>' + (s2.n ? s2.avg.toFixed(1) + ' ★ (' + s2.n + ')' : 'No reviews yet') + '</td><td>COA ' + v.score + '%</td></tr>'; }).join('') + '</tbody></table></div><a class="g-src" href="/next/reviews/">All reviews ↗</a>';
      }
      // "how do I upload a lab test?"
      if (/\b(i|i.?d|how (do|can) i|can i|where (do|can) i|want to)\b.{0,30}(upload|submit|send|share|post)/.test(t) && /test|coa|report|result/.test(t))
        return '<p>Thanks for helping keep vendors honest. Upload the independent lab report for something you bought, with the batch or order number. Once an admin approves it you get <b>+250 points</b>, member or not, and the result shows on that vendor’s profile.</p><div class="g-chips"><a href="/next/coas/#upload">Upload a lab test</a><a href="/next/testing/">See vault tests</a></div>';
      // returns are the vendor's call
      if (/\breturn(s|ed|ing)?\b|exchange|send (it|them) back|restocking/.test(t) && !/return(ing)? (to )?(the )?(site|page|home|shop)/.test(t))
        return '<p>Returns are set by the vendor you bought from, so it depends on their policy. Where a vendor has shared one, it’s on their profile under <b>About</b>.</p><p>If something arrived damaged or wrong, give me the order number and I’ll open a case with the vendor for you.</p><div class="g-chips"><button type="button" data-g-flow="order">Report a problem with an order</button><a href="/next/vendors/">Vendor profiles</a></div>';
      // "what is BPC-157?" → the vault's research summary, then where to buy it
      if (/^\s*(what('?s| is| are)|tell me (more )?about|explain|info(rmation)? (on|about)|describe|what does)\b/.test(t) && !/cheap|price|cost|lowest|deal|how much|in stock|who sells|where|vendor|coa|usa|ship/.test(t)) {
        var tq = t.replace(/glp-?3\s*rt/, 'retatrutide'), lb = D.lib.filter(function (l) { return tq.indexOf(l[0].toLowerCase()) > -1 || (l[3] && tq.indexOf(l[3]) > -1); }).sort(function (a, b) { return b[0].length - a[0].length; })[0];
        if (lb) {
          var lg = lb[3] && groupBy(lb[3]), lo = lg && lg.items.filter(function (i) { return i.st > 0; }).sort(function (a, b) { return a.p - b.p; })[0];
          return '<p><b>' + esc(disp(lb[0])) + '</b> <span class="g-cat">' + esc(lb[1]) + '</span></p><p>' + esc(disp(lb[2])) + '</p>' +
            (lo ? '<p>' + new Set(lg.items.map(function (i) { return i.v; })).size + ' vendors list it, from <b>' + money(lo.p) + '</b> (' + (R.member ? 'your member price' : 'official price') + ', ' + esc(lo.s) + ' kit from ' + esc(V[lo.v].name) + ').</p>' : '') +
            '<p class="g-note">For laboratory research only. I can’t advise on personal use or dosing.</p>' + (lg ? '<div class="g-chips"><a href="/next/compare/?c=' + encodeURIComponent(lg.key) + '">Compare prices</a><a href="/next/shop/?q=' + encodeURIComponent(lg.n) + '">See it in the shop</a></div>' : '');
        }
      }
      var usa = /usa|united states|us warehouse/.test(t), g = R.GROUPS.find(function (x) { return t.replace(/glp-?3\s*rt/, 'retatrutide').indexOf(x.key) > -1; });
      if (usa && g) { var m = /(\d+)\s*mg/.exec(t), s = m ? m[1] + 'mg' : null, us = g.items.filter(function (i) { return i.wh === 'US' && (!s || i.s === s) && i.st > 0; }).sort(function (a, b) { return a.p - b.p; });
        return us.length ? '<p>Cheapest from the USA warehouse: <b>' + money(us[0].p) + '</b> for ' + esc(disp(g.n)) + ' ' + esc(us[0].s) + ' from ' + esc(V[us[0].v].name) + '.</p><div class="g-tbl"><table><tbody>' + us.slice(0, 5).map(function (i) { return '<tr><td>' + esc(V[i.v].name) + '</td><td>' + esc(i.s) + '</td><td>' + money(i.p) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p>No USA-warehouse stock for that right now. Want the international options instead?</p>'; }
      return null;
    }
    var visitorGate = function (q) {
      var t = q.toLowerCase();
      if (/^\s*(hi|hey|hello|hiya|yo|good (morning|afternoon|evening)|thanks|thank you|thx|ty|cheers)\b/.test(t)) return null;                       // small talk
      if (/order|track|refund|charg|account|sign ?in|log ?in|password|support|damag|missing|cracked|broken|never arrived|customs/.test(t)) return null;   // help is for everyone
      if (/\b(dose|dosing|dosage|inject|how much (should|do) i|protocol|cycle it|stack it)\b/.test(t)) return null;
      if (GOALS.some(function (g) { return g[0].test(t); })) return null;
      if (/(how|where|can i|want to).{0,30}\b(review|rate)\b|(write|leave|post) (a )?review/.test(t)) return null;
      if (/member|points?|reward|plan|join|free account|sign ?up/.test(t)) return '<p>Membership gets you better pricing at every vetted vendor, points on every order, and members-only deals. Start with a <b>free account</b>: you can shop right away, and your cart shows what membership would save you.</p>' + JOIN;
      return '<p>I can pull up vendors, prices, COAs and verified reviews as soon as you’re signed in. A free account takes a minute, and you can shop without a membership.</p>' + JOIN;
    };
    window.RVGemma.answer = function (q, el) {
      if (!R.acct) { var vg = visitorGate(q); if (vg) { if (el) setTimeout(function () { el.innerHTML = vg; }, 0); return ''; } }
      var h = extra(q);
      if (h && h.core) return core(h.core, el);
      if (h && h.flow) { if (el) setTimeout(function () { el.classList.add('g-flowbox'); el.dataset.flow = h.flow; FLOWS[h.flow](el, h.pre); }, 0); return ''; }   // the guide answers in place
      if (h) { if (el) setTimeout(function () { el.innerHTML = h; }, 0); return ''; } return core(q, el);
    };

    /* ---------------- compare page + compare tray ---------------- */
    var cv = $$('[data-cv]');
    if (cv.length) {
      var qs = new URLSearchParams(location.search), pre = (qs.get('v') || '').split(',').filter(function (s) { return V[s]; });
      if (pre.length < 2) pre = (store.get('rv-cmp', []).length >= 2 ? store.get('rv-cmp', []) : ['uther', 'tom']);
      cv.forEach(function (s, k) { if (pre[k]) s.value = pre[k]; else if (k === 1) s.value = vlist[1].slug; });
      var runV = function () { $('[data-cv-out]').innerHTML = vendorTable(cv.map(function (s) { return s.value; }).filter(function (v, k, a) { return v && a.indexOf(v) === k; })); };
      cv.forEach(function (s) { s.addEventListener('change', runV); }); runV();
      var cc = $('[data-cc]'), ccm = $('[data-cc-m]'); if (qs.get('c') && groupBy(qs.get('c'))) cc.value = qs.get('c'); else cc.value = 'bpc-157';
      var runC = function () { $('[data-cc-out]').innerHTML = priceTable(cc.value, ccm.checked); };
      cc.addEventListener('change', runC); ccm.addEventListener('change', runC); runC();
      $$('[data-ct]').forEach(function (b) { b.addEventListener('click', function () { $$('[data-ct]').forEach(function (x) { x.classList.toggle('on', x === b); }); $$('[data-cp]').forEach(function (p) { p.hidden = p.dataset.cp !== b.dataset.ct; }); }); });
      if (qs.get('c')) $('[data-ct="c"]').click();
    }
    var tray = null;
    function paintTray() {
      var sel2 = store.get('rv-cmp', []).filter(function (s) { return V[s]; });
      $$('[data-cmp]').forEach(function (c) { c.checked = sel2.indexOf(c.dataset.cmp) > -1; });
      if (!$$('[data-cmp]').length) return;
      if (!tray) { tray = document.createElement('div'); tray.className = 'n-tray'; document.body.appendChild(tray); }
      tray.hidden = !sel2.length;
      tray.innerHTML = '<span>' + sel2.map(function (s) { return '<b>' + (window.RVLogo ? window.RVLogo(s, 'sm') : '') + esc(V[s].name) + '</b>'; }).join('') + '</span>' + (sel2.length >= 2 ? '<a class="n-btn n-btn-navy n-btn-sm" href="/next/compare/?v=' + sel2.join(',') + '">Compare ' + sel2.length + ' →</a>' : '<small>Pick one more to compare</small>') + '<button type="button" aria-label="Clear" data-tray-x>×</button>';
    }
    document.addEventListener('change', function (e) { var c = e.target.closest('[data-cmp]'); if (!c) return; var s = store.get('rv-cmp', []); if (c.checked) { s = s.filter(function (x) { return x !== c.dataset.cmp; }).concat([c.dataset.cmp]).slice(-3); } else s = s.filter(function (x) { return x !== c.dataset.cmp; }); store.set('rv-cmp', s); paintTray(); });
    document.addEventListener('click', function (e) { if (e.target.closest('[data-tray-x]')) { store.set('rv-cmp', []); paintTray(); } });
    paintTray();

    /* ---------------- verified reviews: members with an order, or anyone with a receipt ---------------- */
    var CHK = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    var UPL = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>';
    var RTAGS = ['Fast shipping', 'Matches the COA', 'Good packaging', 'Helpful support', 'Slow shipping', 'Customs trouble'];
    var revs = function (slug) { return store.get('rv-reviews-' + slug, []); };
    var rstat = function (slug) { var r = revs(slug), n = r.length; return { n: n, avg: n ? r.reduce(function (a, x) { return a + x.s; }, 0) / n : 0 }; };
    var stars = function (s) { var k = Math.round(s); return '<span class="rv-stars" aria-label="' + s.toFixed(1) + ' out of 5">' + '★★★★★'.slice(0, k) + '<i>' + '☆☆☆☆☆'.slice(0, 5 - k) + '</i></span>'; };
    var revCard = function (x, slug, showV) {
      return '<article class="n-glass n-rev"><div class="rv-h">' + stars(x.s) + '<span class="rv-ver ' + (x.via === 'receipt' ? 'rc' : 'mb') + '">' + CHK + (x.via === 'receipt' ? 'Verified receipt' : 'Verified member') + '</span>' +
        (showV ? '<a class="rv-v" href="/next/vendors/' + slug + '/#reviews">' + esc(V[slug].name) + '</a>' : '') + '</div>' + (x.what ? '<p class="rv-what">Ordered ' + esc(x.what) + '</p>' : '') +
        (x.tags && x.tags.length ? '<div class="rv-tg">' + x.tags.map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('') + '</div>' : '') +
        '<p>' + esc(x.text) + '</p><small>You · ' + (x.d ? when(x.d) : 'today') + ' · saved on this device (preview)</small></article>';
    };
    var allRevs = function () { var out = []; vlist.forEach(function (v) { revs(v.slug).forEach(function (x) { out.push({ slug: v.slug, x: x }); }); }); return out.sort(function (a, b) { return (b.x.ts || 0) - (a.x.ts || 0); }); };
    function reviewForm(host, fixed) {
      var pick = 0, FILE0 = UPL + 'Add the receipt (photo or PDF)';
      var whats = function (s) { return Array.from(new Set(R.ITEMS.filter(function (i) { return i.v === s; }).map(function (i) { return disp(i.n.trim()); }))).sort(function (a, b) { return a.localeCompare(b); }).slice(0, 80); };
      host.innerHTML = '<form class="rvf" novalidate>' +
        (fixed ? '' : '<label class="rvf-l">Vendor<select class="n-sel" data-rvf-v>' + vlist.map(function (v) { return '<option value="' + v.slug + '">' + esc(v.name) + '</option>'; }).join('') + '</select></label>') +
        '<fieldset><legend>1 · Show you bought from them</legend><div class="rvf-opts">' +
        '<label class="rvf-opt"><input type="radio" name="via" value="member"' + (R.member ? ' checked' : '') + '><span><b>I’m a member</b><small>We check your order history with this vendor.</small></span></label>' +
        '<label class="rvf-opt"><input type="radio" name="via" value="receipt"' + (R.member ? '' : ' checked') + '><span><b>I have a receipt</b><small>Order confirmation, invoice or receipt. Member or not.</small></span></label></div>' +
        '<div data-rvf-mem>' + (R.member ? '<p class="rvf-ok">' + CHK + 'Signed in as a member (preview). Your orders with this vendor are checked automatically.</p>' : '<p class="rvf-need">Members review straight away. <a href="/next/sign-in/">Sign in</a>, or pick “I have a receipt”.</p>') + '</div>' +
        '<div class="rvf-rc" data-rvf-rc><label class="rvf-l">Order number<input class="n-sel" data-rvf-order placeholder="e.g. RV-104233" autocomplete="off" maxlength="40"></label>' +
        '<label class="rvf-file"><input type="file" accept="image/*,application/pdf" data-rvf-file><span data-rvf-fname>' + FILE0 + '</span></label><small class="muted">Only used to confirm the order. Never shown publicly.</small></div></fieldset>' +
        '<fieldset><legend>2 · Your review</legend><div class="rv-pick" role="radiogroup" aria-label="Your rating">' + [1, 2, 3, 4, 5].map(function (k) { return '<button type="button" data-rvf-star="' + k + '" aria-label="' + k + ' star' + (k > 1 ? 's' : '') + '">★</button>'; }).join('') + '</div>' +
        '<label class="rvf-l">What did you order?<select class="n-sel" data-rvf-what></select></label>' +
        '<div class="rv-tags">' + RTAGS.map(function (g) { return '<label><input type="checkbox" value="' + g + '"><span>' + g + '</span></label>'; }).join('') + '</div>' +
        '<label class="rvf-l">Your review<textarea rows="3" class="n-sel" data-rvf-text maxlength="800" placeholder="How was the order, the shipping and the product against its COA?"></textarea></label></fieldset>' +
        '<button type="submit" class="n-btn n-btn-navy" data-rvf-go>Post verified review · +50 points</button>' +
        '<p class="n-demo-note">Preview: saved on this device only. In the live build every review is checked before it posts, and everyone sees it.</p></form>';
      var f = $('form', host), vsel = $('[data-rvf-v]', f), slug = function () { return fixed || vsel.value; };
      var fillWhat = function () { $('[data-rvf-what]', f).innerHTML = (whats(slug()).map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('')) + '<option>Something else</option>'; };
      var via = function () { var c = $('input[name=via]:checked', f); return c ? c.value : 'receipt'; };
      var syncVia = function () { $('[data-rvf-mem]', f).hidden = via() !== 'member'; $('[data-rvf-rc]', f).hidden = via() !== 'receipt'; };
      var clearFile = function () { $('[data-rvf-fname]', f).innerHTML = FILE0; $('.rvf-file', f).classList.remove('on'); };
      fillWhat(); syncVia();
      if (vsel) vsel.addEventListener('change', fillWhat);
      $$('input[name=via]', f).forEach(function (r) { r.addEventListener('change', syncVia); });
      $('[data-rvf-file]', f).addEventListener('change', function (e) { var fl = e.target.files && e.target.files[0]; if (!fl) { clearFile(); return; } $('[data-rvf-fname]', f).innerHTML = CHK + esc(fl.name); $('.rvf-file', f).classList.add('on'); });
      $$('[data-rvf-star]', f).forEach(function (b) { b.addEventListener('click', function () { pick = +b.dataset.rvfStar; $$('[data-rvf-star]', f).forEach(function (x) { x.classList.toggle('on', +x.dataset.rvfStar <= pick); }); }); });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var s = slug(), text = $('[data-rvf-text]', f).value.trim(), how = via(), btn = $('[data-rvf-go]', f);
        if (how === 'member' && !R.member) { toast('Sign in as a member first, or choose “I have a receipt”.'); return; }
        if (how === 'receipt') { var fl = $('[data-rvf-file]', f).files; if ($('[data-rvf-order]', f).value.trim().length < 4) { toast('Add the order number from your receipt.'); return; } if (!fl || !fl.length) { toast('Attach the receipt so the order can be confirmed.'); return; } }
        if (!pick) { toast('Pick a star rating first.'); return; }
        if (text.length < 15) { toast('Add a sentence or two about your order.'); return; }
        var rec = { s: pick, text: text, what: $('[data-rvf-what]', f).value, tags: $$('.rv-tags input:checked', f).map(function (c) { return c.value; }), d: new Date().toLocaleDateString('en-CA'), ts: Date.now(), via: how, mine: true };
        var post = function () {
          var list = revs(s), had = list.some(function (x) { return x.mine; }); list = list.filter(function (x) { return !x.mine; }); list.push(rec); store.set('rv-reviews-' + s, list);
          f.reset(); pick = 0; $$('[data-rvf-star]', f).forEach(function (x) { x.classList.remove('on'); }); fillWhat(); syncVia(); clearFile();
          btn.disabled = false; btn.textContent = 'Post verified review · +50 points';
          toast((how === 'receipt' ? 'Receipt matched to the order. ' : '') + (had ? 'Your review is updated' : 'Verified review posted · +50 Vault Points') + ' (preview)');
          document.dispatchEvent(new Event('rv-reviews'));
        };
        if (how === 'receipt') { btn.disabled = true; btn.textContent = 'Checking your receipt…'; setTimeout(post, 1100); } else post();
      });
      return { setVendor: function (s) { if (vsel) { vsel.value = s; fillWhat(); } } };
    }
    var paintVendorRevs = function (box) {
      var slug = box.dataset.reviews, r = revs(slug), st = rstat(slug), n = st.n;
      $('[data-rv-avg]', box).textContent = n ? st.avg.toFixed(1) : '—';
      $('[data-rv-n]', box).textContent = n ? n + ' verified review' + (n === 1 ? '' : 's') : 'No reviews yet';
      $('[data-rv-stars]', box).innerHTML = n ? stars(st.avg) : '';
      $('[data-rv-bars]', box).innerHTML = [5, 4, 3, 2, 1].map(function (k) { var c = r.filter(function (x) { return x.s === k; }).length; return '<div><span>' + k + '★</span><i><b style="width:' + (n ? c / n * 100 : 0) + '%"></b></i><small>' + c + '</small></div>'; }).join('');
      $('[data-rv-list]', box).innerHTML = n ? r.slice().reverse().map(function (x) { return revCard(x, slug, false); }).join('') : '<p class="muted rv-empty">No verified reviews for ' + esc(V[slug].name) + ' yet. Bought from them? Be the first.</p>';
    };
    var paintRates = function () { $$('[data-vrate]').forEach(function (el) { var s = el.dataset.vrate, st = rstat(s), here = path.indexOf('/next/vendors/' + s + '/') === 0, href = here ? '#reviews' : '/next/vendors/' + s + '/#reviews';
      el.innerHTML = st.n ? stars(st.avg) + '<b>' + st.avg.toFixed(1) + '</b><a href="' + href + '">' + st.n + ' verified review' + (st.n === 1 ? '' : 's') + '</a>' : '<span>No reviews yet</span><a href="' + href + '">Be the first to review</a>'; }); };
    var board = $('[data-rv-board]'), feed = $('[data-rv-feed]'), fsel = $('[data-rv-fv]'), pageForm = null;
    var paintBoard = function () {
      if (!board) return;
      board.innerHTML = vlist.map(function (v) { return { v: v, st: rstat(v.slug) }; }).sort(function (a, b) { return b.st.avg - a.st.avg || b.st.n - a.st.n || b.v.score - a.v.score; }).map(function (o) {
        var last = revs(o.v.slug).slice(-1)[0];
        return '<div class="n-glass rvb"><span class="rvb-l">' + esc(o.v.name.charAt(0)) + '</span><div class="rvb-m"><a href="/next/vendors/' + o.v.slug + '/#reviews"><b>' + esc(o.v.name) + '</b></a><span class="rvb-s">' + (o.st.n ? stars(o.st.avg) + ' <b>' + o.st.avg.toFixed(1) + '</b> · ' + o.st.n + ' verified' : 'No reviews yet') + ' · COA coverage ' + o.v.score + '%</span>' +
          (last ? '<span class="rvb-q">“' + esc(last.text.slice(0, 90)) + (last.text.length > 90 ? '…' : '') + '”</span>' : '') + '</div><button type="button" class="n-btn n-btn-glass n-btn-sm" data-rv-write="' + o.v.slug + '">Review</button></div>'; }).join('');
    };
    var paintFeed = function () { if (!feed) return; var L = allRevs().filter(function (o) { return !fsel || !fsel.value || o.slug === fsel.value; });
      feed.innerHTML = L.length ? L.slice(0, 30).map(function (o) { return revCard(o.x, o.slug, true); }).join('') : '<div class="n-glass rv-empty"><b>No verified reviews on this device yet.</b><span class="muted">In the live build this feed shows every approved review from every buyer. Write one above to see how it appears here.</span></div>'; };
    var tabCount = function () { var box = $('[data-reviews]'), t = $('[data-tab="r"]'); if (box && t) { var n = rstat(box.dataset.reviews).n; t.textContent = 'Reviews' + (n ? ' (' + n + ')' : ''); } };
    $$('[data-rvf-host]').forEach(function (h) { var api = reviewForm(h, h.dataset.rvfHost); if (!h.dataset.rvfHost) pageForm = api; });
    var paintAllRev = function () { $$('[data-reviews]').forEach(paintVendorRevs); paintBoard(); paintFeed(); paintRates(); tabCount(); };
    document.addEventListener('rv-reviews', paintAllRev); if (fsel) fsel.addEventListener('change', paintFeed);
    document.addEventListener('click', function (e) { var w = e.target.closest('[data-rv-write]'); if (w && pageForm) { pageForm.setVendor(w.dataset.rvWrite); var wr = $('#write'); if (wr) wr.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
    paintAllRev();
    var openRevTab = function () { if (location.hash !== '#reviews') return; var t = $('[data-tab="r"]'); if (t) { t.click(); setTimeout(function () { t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 80); } };
    openRevTab(); addEventListener('hashchange', openRevTab);

    /* ---------------- deals ---------------- */
    var dg = $('[data-dgrid]');
    if (dg) {
      var lowest = {}; R.ITEMS.forEach(function (i) { var k = i.n.toLowerCase().trim() + '|' + i.s; if (i.st > 0 && !i.cx && (!lowest[k] || i.p < lowest[k].p)) lowest[k] = i; });
      var SETS = {
        special: D.offers.map(function (o) { return { n: o[0], s: o[1], v: o[2], p: o[3], was: o[4], wh: o[5], tag: o[5] === 'US' ? 'USA warehouse' : 'International', item: R.ITEMS.find(function (i) { return i.v === o[2] && i.n === o[0] && i.s === o[1]; }) }; }),
        member: R.ITEMS.filter(function (i) { return i.sp > i.p && i.st > 0; }).map(function (i) { return { n: i.n, s: i.s, v: i.v, p: i.p, was: i.sp, wh: i.wh, tag: 'Members save ' + money(i.sp - i.p), item: i }; }),
        'new': R.ITEMS.filter(function (i) { return i.nw; }).map(function (i) { return { n: i.n, s: i.s, v: i.v, p: i.p, was: i.sp, wh: i.wh, tag: 'New arrival', item: i }; }),
        crypto: R.ITEMS.filter(function (i) { var l = lowest[i.n.toLowerCase().trim() + '|' + i.s]; return i.st > 0 && !i.cx && l && l.p < i.p; }).map(function (i) { var l = lowest[i.n.toLowerCase().trim() + '|' + i.s]; return { n: i.n, s: i.s, v: i.v, p: l.p, was: i.p, wh: i.wh, tag: 'Pay with crypto: matches ' + V[l.v].name, item: i }; })
      };
      var NOTE = { special: R.member ? 'Warehouse specials at your member price, against the official price.' : 'Warehouse specials for members. Become a member to see the special prices.', member: R.member ? 'Where membership saves the most on a single kit.' : 'Member savings show once you’re a member.', 'new': 'Just added to the vault.', crypto: 'Research Vault matches the lowest vendor’s price when you pay with crypto. Here’s what that saves at each vendor.' };
      var cur = 'special', lim = 16, f = { q: '', v: '', w: '', s: 'pct' };
      var draw = function () {
        var L = SETS[cur].filter(function (d) { return (!f.q || (d.n + ' ' + disp(d.n)).toLowerCase().indexOf(f.q) > -1) && (!f.v || d.v === f.v) && (!f.w || d.wh === f.w); });
        L.sort(function (a, b) { return f.s === 'low' ? a.p - b.p : f.s === 'usd' ? (b.was - b.p) - (a.was - a.p) : (b.was - b.p) / (b.was || 1) - (a.was - a.p) / (a.was || 1); });
        $('[data-dnote]').innerHTML = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 12V4h8l10 10-8 8z"/></svg>' + NOTE[cur] + ' ' + L.length + ' deal' + (L.length === 1 ? '' : 's') + '.';
        dg.innerHTML = L.slice(0, lim).map(function (d) { var pct = d.was > d.p ? Math.round((d.was - d.p) / d.was * 100) : 0;
          return '<div class="n-glass n-deal">' + (pct ? '<span class="nd-pct">−' + pct + '%</span>' : '') + '<span class="nd-v">' + esc(V[d.v].name) + '</span><h3>' + esc(disp(d.n)) + ' <small>' + esc(d.s) + '</small></h3><div class="nd-p"><b>' + money(d.p) + '</b>' + (d.was > d.p ? '<s>' + money(d.was) + '</s>' : '') + '</div><span class="nd-wh">' + esc(d.tag) + '</span>' +
            '<div class="nd-acts">' + (d.item ? '<button type="button" class="n-btn n-btn-glass n-btn-sm" data-add="' + esc(d.item.sku) + '">+ Add</button>' : '') + '<button type="button" class="pc-bell" data-notify="' + esc(disp(d.n)) + '"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg></button></div></div>'; }).join('') || '<p class="n-empty">No deals match. Try another tab or clear the filters.</p>';
        $('[data-dmore]').hidden = L.length <= lim;
        if (!R.member && (cur === 'special' || cur === 'member')) dg.insertAdjacentHTML('afterbegin', '<div class="n-glass n-deal nd-lock"><span class="n-ic">' + '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>' + '</span><h3>' + (cur === 'special' ? 'Member specials' : 'Member savings') + '</h3><p class="muted">Become a member to see these prices.</p><a class="n-btn n-btn-navy n-btn-sm" href="/next/members/#plans">See membership</a></div>');
      };
      $$('[data-dt]').forEach(function (b) { b.addEventListener('click', function () { cur = b.dataset.dt; lim = 16; $$('[data-dt]').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }); });
      $('[data-dq]').addEventListener('input', function (e) { f.q = e.target.value.toLowerCase().trim(); draw(); });
      $('[data-dv]').addEventListener('change', function (e) { f.v = e.target.value; draw(); }); $('[data-dw]').addEventListener('change', function (e) { f.w = e.target.value; draw(); }); $('[data-ds]').addEventListener('change', function (e) { f.s = e.target.value; draw(); });
      $('[data-dmore]').addEventListener('click', function () { lim += 16; draw(); });
      draw();
    }
    // price alerts and "notify me" (this device only)
    var paintAlerts = function () { var l = $('[data-al-list]'); if (!l) return; var a = store.get('rv-alerts', []); l.innerHTML = a.length ? '<ul class="gf-docs">' + a.map(function (x, k) { return '<li><span>' + esc(x.c) + (x.p ? ' at or below ' + money(x.p) : ' · restock or price drop') + '</span><button type="button" class="linkbtn" data-al-x="' + k + '">Remove</button></li>'; }).join('') + '</ul>' : ''; };
    var af = $('[data-alert]'); if (af) { af.addEventListener('submit', function (e) { e.preventDefault(); var a = store.get('rv-alerts', []); a.push({ c: $('[data-al-c]').value, p: +$('[data-al-p]').value || 0 }); store.set('rv-alerts', a); paintAlerts(); toast('Alert set. Gemma will message you (preview).'); }); paintAlerts(); }
    document.addEventListener('click', function (e) {
      var n = e.target.closest('[data-notify]'); if (n) { var a = store.get('rv-alerts', []); if (!a.some(function (x) { return x.c === n.dataset.notify && !x.p; })) a.push({ c: n.dataset.notify, p: 0 }); store.set('rv-alerts', a); paintAlerts(); toast('Gemma will tell you when ' + n.dataset.notify + ' drops or restocks (preview).'); return; }
      var x = e.target.closest('[data-al-x]'); if (x) { var b = store.get('rv-alerts', []); b.splice(+x.dataset.alX, 1); store.set('rv-alerts', b); paintAlerts(); return; }
      var cp = e.target.closest('[data-copy]'); if (cp) { var inp = cp.parentNode.querySelector('input'); try { navigator.clipboard.writeText(inp.value); } catch (er) { } toast('Link copied (preview)'); return; }
      if (e.target.closest('[data-onb-drop]')) { e.preventDefault(); var res = $('[data-onb-res]'); if (res) { res.hidden = false; $$('.onb-steps li').forEach(function (li, k) { setTimeout(function () { li.classList.add('on'); }, 350 * k); }); } return; }
      if (e.target.closest('[data-onb-pub]')) { toast('Preview: nothing is published.'); }
    });

    /* ---------------- quick search: ⌘K, Ctrl+K or / from any page ---------------- */
    var PAGES = [['Shop all compounds', '/next/shop/'], ['Vendors', '/next/vendors/'], ['Vendor reviews', '/next/reviews/'], ['Write a review', '/next/reviews/#write'], ['Compare prices and vendors', '/next/compare/'], ['COA library', '/next/coas/'], ['Upload a lab test', '/next/coas/#upload'],
      ['Vault testing', '/next/testing/'], ['Deals and price alerts', '/next/deals/'], ['Members and membership plans', '/next/members/'], ['Rewards and Vault Points', '/next/members/#rewards'], ['Join', '/next/join/'], ['Sign in', '/next/sign-in/'], ['Track an order', '/next/track/'],
      ['Support', '/next/support/'], ['Ask Gemma', '/next/gemma/'], ['Saved compounds', '/next/shop/?saved=1'], ['New listings', '/next/shop/?new=1']];
    var qsEl = null, qsSel = 0, qsRes = [];
    var nv = function (g) { return new Set(g.items.map(function (i) { return i.v; })).size; };
    var flat = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, ''); };
    function qsFind(q) {
      var t = q.trim().toLowerCase(), n = flat(t.replace(/glp-?3\s*rt/, 'retatrutide')), out = [];
      if (!n) { ['retatrutide', 'tirzepatide', 'bpc-157', 'semaglutide', 'tb-500', 'ghk-cu'].map(groupBy).filter(Boolean).forEach(function (g) { out.push(['c', g, 0]); }); PAGES.slice(0, 6).forEach(function (p) { out.push(['p', p]); }); return out; }
      R.GROUPS.forEach(function (g) { var a = flat(g.n).indexOf(n), b = flat(disp(g.n)).indexOf(n), i = Math.min(a < 0 ? 99 : a, b < 0 ? 99 : b); if (i < 99) out.push(['c', g, i]); });
      out.sort(function (x, y) { return x[2] - y[2] || x[1].n.length - y[1].n.length; }); out = out.slice(0, 6);
      vlist.forEach(function (v) { if (flat(v.name).indexOf(n) > -1) out.push(['v', v]); });
      PAGES.forEach(function (p) { if (flat(p[0]).indexOf(n) > -1) out.push(['p', p]); });
      out.push(['g', q.trim()]);
      return out;
    }
    function qsRow(r, k) {
      var cls = 'qs-r' + (k === qsSel ? ' on' : ''), a = ' role="option" id="qs-' + k + '" aria-selected="' + (k === qsSel) + '"';
      if (r[0] === 'c') { var g = r[1], o = g.items.filter(function (i) { return i.st > 0; }).sort(function (x, y) { return x.p - y.p; })[0], c = nv(g);
        return '<a class="' + cls + '"' + a + ' href="/next/shop/?q=' + encodeURIComponent(g.n) + '"><span class="qs-ic">' + (g.img ? '<img src="' + esc(g.img) + '" alt="">' : '<b>' + esc(disp(g.n).charAt(0)) + '</b>') + '</span><span class="qs-t"><b>' + esc(disp(g.n)) + '</b><small>' + c + ' vendor' + (c === 1 ? '' : 's') + ' · ' + g.sizes.length + ' size' + (g.sizes.length === 1 ? '' : 's') + (g.items.some(function (i) { return i.coa; }) ? ' · COA on file' : '') + '</small></span><span class="qs-p">' + (o ? 'from <b>' + money(o.p) + '</b>' : 'Sold out') + '</span></a>'; }
      if (r[0] === 'v') return '<a class="' + cls + '"' + a + ' href="/next/vendors/' + r[1].slug + '/"><span class="qs-ic"><b>' + esc(r[1].name.charAt(0)) + '</b></span><span class="qs-t"><b>' + esc(r[1].name) + '</b><small>Vendor · COA coverage ' + r[1].score + '%</small></span><span class="qs-p">Profile</span></a>';
      if (r[0] === 'p') return '<a class="' + cls + '"' + a + ' href="' + r[1][1] + '"><span class="qs-ic"><b>↗</b></span><span class="qs-t"><b>' + esc(r[1][0]) + '</b><small>Page</small></span></a>';
      return '<button type="button" class="' + cls + ' qs-g"' + a + ' data-qs-ask="' + esc(r[1]) + '"><span class="qs-ic">' + (window.RVGemmaFace || '<b>G</b>') + '</span><span class="qs-t"><b>Ask Gemma: “' + esc(r[1]) + '”</b><small>She answers from the vault’s records</small></span></button>';
    }
    function qsPaint() {
      var inp = $('input', qsEl), typed = !!inp.value.trim(), last = '', h = '', L = { c: typed ? 'Compounds' : 'Popular', v: 'Vendors', p: 'Pages', g: 'Gemma' };
      qsRes.forEach(function (r, k) { if (r[0] !== last) { h += '<p class="qs-h">' + L[r[0]] + '</p>'; last = r[0]; } h += qsRow(r, k); });
      var box = $('.qs-res', qsEl); box.innerHTML = h; var on = $('.qs-r.on', box); if (on) on.scrollIntoView({ block: 'nearest' });
      inp.setAttribute('aria-activedescendant', 'qs-' + qsSel);
    }
    function qsClose() { if (!qsEl || qsEl.hidden) return; qsEl.classList.remove('open'); document.documentElement.classList.remove('qs-lock'); setTimeout(function () { qsEl.hidden = true; }, 180); }
    function qsOpen() {
      if (!qsEl) {
        qsEl = document.createElement('div'); qsEl.className = 'qs'; qsEl.hidden = true;
        qsEl.innerHTML = '<div class="qs-bg" data-qs-x></div><div class="qs-box" role="dialog" aria-modal="true" aria-label="Search the vault"><label class="qs-in"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>' +
          '<input type="search" placeholder="Search compounds, vendors, pages…" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="qs-list" aria-label="Search"><button type="button" class="qs-esc" data-qs-x>Esc</button></label>' +
          '<div class="qs-res" id="qs-list" role="listbox"></div><p class="qs-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>/</kbd> or <kbd>⌘K</kbd> search from any page</span></p></div>';
        document.body.appendChild(qsEl);
        var inp = $('input', qsEl);
        inp.addEventListener('input', function () { qsSel = 0; qsRes = qsFind(inp.value); qsPaint(); });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); qsSel = (qsSel + (e.key === 'ArrowDown' ? 1 : -1) + qsRes.length) % qsRes.length; qsPaint(); }
          else if (e.key === 'Enter') { e.preventDefault(); var el = $('.qs-r.on', qsEl); if (el) el.click(); }
          else if (e.key === 'Escape') { e.preventDefault(); qsClose(); }
        });
        qsEl.addEventListener('click', function (e) {
          if (e.target.closest('[data-qs-x]')) { qsClose(); return; }
          var g = e.target.closest('[data-qs-ask]'); if (g) { qsClose(); var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute('data-gemma-ask', g.dataset.qsAsk); document.body.appendChild(b); b.click(); b.remove(); }
        });
        qsEl.addEventListener('mousemove', function (e) { var r = e.target.closest('.qs-r'); if (!r) return; var k = +r.id.slice(3); if (k !== qsSel) { qsSel = k; $$('.qs-r', qsEl).forEach(function (x) { x.classList.toggle('on', x === r); x.setAttribute('aria-selected', x === r ? 'true' : 'false'); }); } });
      }
      qsEl.hidden = false; document.documentElement.classList.add('qs-lock'); requestAnimationFrame(function () { qsEl.classList.add('open'); });
      var i2 = $('input', qsEl); i2.value = ''; qsSel = 0; qsRes = qsFind(''); qsPaint(); setTimeout(function () { i2.focus(); }, 30);
    }
    window.RVSearch = qsOpen;
    document.addEventListener('keydown', function (e) {
      var ae = document.activeElement || {}, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName || '') || ae.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (qsEl && !qsEl.hidden) qsClose(); else qsOpen(); }
      else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); qsOpen(); }
    });
    document.addEventListener('click', function (e) { if (e.target.closest('[data-qs-open]')) { e.preventDefault(); qsOpen(); } });

    /* ---------------- membership calculator ---------------- */
    var mc = $('[data-mcalc]');
    if (mc && R.GROUPS.length) {
      var cs = $('[data-mc-c]', mc); cs.innerHTML = compOpts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === 'retatrutide' ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
      var k = $('[data-mc-k]', mc), run = function () { $('[data-mc-kv]', mc).textContent = k.value; $('[data-mc-out]', mc).innerHTML = planCalc(+k.value, cs.value); };
      k.addEventListener('input', run); cs.addEventListener('change', run); run();
    }
  });
})();
