/* Research Vault preview: shop, cart, cart agent, Gemma and support routing.
   Reads /next/data.json (a read-only snapshot). Nothing here talks to researchvault.io. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var SIDE = window.RV_SIDE || 'next', NEXT = SIDE === 'next';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var money = function (x) { return '$' + Number(x || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var when = function (d) { if (!d) return ''; var a = d.split('-'); return MON[+a[1] - 1] + ' ' + (+a[2]) + ', ' + a[0]; };
  var disp = function (n) { return NEXT ? String(n).replace(/retatrutide|\breta\b/ig, 'GLP-3 RT').replace(/([a-z])\d+(?:\.\d+)?\s*mg$/i, '$1') : n; };   // "Acadesine50mg" reads as Acadesine
  var mg = function (s) { var m = /([\d.]+)/.exec(s || ''); return m ? parseFloat(m[1]) : 9e9; };
  var IMG = function (u) { return u || ''; };
  var store = { get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  var toast = function (m) { (window.RVToast || alert)(m); };
  var DATA = null, V = {}, ITEMS = [], GROUPS = [];
  var PV = 'm';                                 // cards lead with the price you pay: official, or your member price once signed in
  var MEMBER = false;                          // set in load(): a signed-in member (preview: demo sign-in on this device)
  var ACCT = false, GATED = false;            // a signed-in free account; a members-area page seen by a visitor

  function load() {
    ACCT = !NEXT || document.documentElement.classList.contains('rv-acct');
    GATED = NEXT && !ACCT && !!document.querySelector('.n-gated');
    // visitors get no catalog and no prices; the live build serves the catalog only after sign-in
    return fetch(ACCT ? '/next/catalog.json' : '/next/data.json').then(function (r) { return r.json(); }).then(function (d) {
      DATA = d;
      d.vendors.forEach(function (v) { V[v[0]] = { slug: v[0], name: v[1], score: v[2], coas: v[3], since: v[4], whs: v[5] }; });
      ITEMS = d.items.map(function (r) { return { sku: r[0], n: r[1], s: r[2], v: r[3], p: r[4], sp: r[5], st: r[6], wh: r[7], nw: !!r[8], img: r[9], coa: r[10], cx: !!r[11] }; });
      var g = {};
      ITEMS.forEach(function (i) { var k = i.n.toLowerCase().trim(); (g[k] = g[k] || { key: k, n: i.n, items: [] }).items.push(i); });
      GROUPS = Object.keys(g).sort().map(function (k) { var x = g[k]; x.sizes = Array.from(new Set(x.items.map(function (i) { return i.s; }))).sort(function (a, b) { return mg(a) - mg(b); }); x.img = (x.items.find(function (i) { return i.img; }) || {}).img; return x; });
      MEMBER = NEXT && document.documentElement.classList.contains('rv-member');
      if (!NEXT || !ACCT) return d;
      // member prices: members pay them; free accounts only see what membership would save (live build: from the server)
      return fetch('/next/members.json').then(function (r) { return r.json(); }).then(function (m) {
        ITEMS.forEach(function (i) { if (m.items && m.items[i.sku] != null) { i.mp = m.items[i.sku]; if (MEMBER) i.p = i.mp; } });
        if (MEMBER) (d.offers || []).forEach(function (o, k) { if (m.offers && m.offers[k] != null) o[3] = m.offers[k]; });
        return d;
      }).catch(function () { return d; });
    });
  }

  /* ---------------- cart (separate per side; never leaves the browser) ---------------- */
  var CK = 'rv-cart-' + SIDE, cart = store.get(CK, []);
  var FAV = store.get('rv-favs', []);          // saved compounds (group keys), this browser only
  function favPaint() {
    $$('[data-fav]').forEach(function (b) { var on = FAV.indexOf(b.dataset.fav) > -1; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    $$('[data-fav-count]').forEach(function (e) { e.textContent = FAV.length; });
  }
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3l-1.2-1.1C6.1 15 3 12.2 3 8.8 3 6.1 5.1 4 7.8 4c1.6 0 3.1.8 4.2 2 1.1-1.2 2.6-2 4.2-2C18.9 4 21 6.1 21 8.8c0 3.4-3.1 6.2-7.8 10.4L12 20.3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  function save() { store.set(CK, cart); paint(); }
  function add(sku, q) {
    var it = ITEMS.find(function (i) { return i.sku === sku; }); if (!it) return;
    var l = cart.find(function (x) { return x.sku === sku; });
    if (l) l.q += q || 1; else cart.push({ sku: sku, q: q || 1 });
    save(); toast('Added: ' + disp(it.n) + ' ' + it.s + ' · ' + (V[it.v] || {}).name);
  }
  function fallbackCopy(u) { var ta = document.createElement('textarea'); ta.value = u; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;left:-9999px'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { } ta.remove(); }
  function lines() { return cart.map(function (l) { var it = ITEMS.find(function (i) { return i.sku === l.sku; }); return it ? { it: it, q: l.q } : null; }).filter(Boolean); }
  function totals(member) { var t = 0, std = 0; lines().forEach(function (l) { t += (member ? l.it.p : l.it.sp) * l.q; std += l.it.sp * l.q; }); return { t: t, std: std }; }
  function paint() {
    var n = cart.reduce(function (a, l) { return a + l.q; }, 0);
    $$('[data-cart-count]').forEach(function (e) { e.textContent = n; });
    var list = $('[data-cart-list]'), foot = $('[data-cart-foot]'); if (!list || !DATA) return;
    var L = lines();
    list.innerHTML = L.length ? L.map(function (l) {
      return '<div class="cl"><div><b>' + esc(disp(l.it.n)) + '</b> <small>' + esc(l.it.s) + '</small><span>' + esc((V[l.it.v] || {}).name) + ' · ' + (l.it.wh === 'US' ? 'USA warehouse' : 'International') + '</span></div>' +
        '<div class="cl-q"><button type="button" data-q="-1" data-sku="' + esc(l.it.sku) + '" aria-label="One less">−</button><b>' + l.q + '</b><button type="button" data-q="1" data-sku="' + esc(l.it.sku) + '" aria-label="One more">+</button></div><b class="cl-p">' + money((NEXT ? l.it.p : l.it.sp) * l.q) + '</b></div>';
    }).join('') : '<p class="cl-empty">Your cart is empty. Add kits from the shop, or let the cart agent build it.</p>';
    var t = totals(NEXT);      // today's site shows non-members the standard price
    var ptsEarn = Math.floor(t.t), mem = NEXT && t.std > t.t ? '<div class="cf-mem"><div><span>Official price</span><s>' + money(t.std) + '</s></div><div><span>Your member price</span><b>' + money(t.t) + '</b></div><p>Save ' + money(t.std - t.t) + ' and earn ' + ptsEarn + ' points (' + money(ptsEarn * (+DATA.points.POINTS_VALUE_PER_POINT || .1)) + ') on this order. ' + (t.std - t.t >= 29.99 ? '<b>Membership pays for itself on this cart.</b>' : '') + '</p></div>' : '';
    var lock = '';
    if (NEXT && ACCT && !MEMBER) { var mm = 0, ss = 0; L.forEach(function (l) { mm += (l.it.mp || l.it.sp) * l.q; ss += l.it.sp * l.q; });
      if (ss - mm > .005) lock = '<div class="cf-up"><b>Psst! Members would pay ' + money(mm) + '</b><span>That’s ' + money(ss - mm) + ' off this cart, plus ' + Math.floor(mm) + ' Vault Points. <a href="/next/members/#plans">See membership</a></span></div>'; }
    foot.innerHTML = L.length ? mem + lock + '<div class="cf-row"><span>' + (NEXT && MEMBER ? 'Your member price' : 'Subtotal') + '</span><b>' + money(t.t) + '</b></div>' +
      '<a class="' + (NEXT ? 'n-btn n-btn-navy n-wide' : 'c-btn c-btn-gold c-wide') + '" href="' + (NEXT ? '/next/checkout/' : '#') + '" ' + (NEXT ? '' : 'data-demo-co') + '>Checkout</a>' + (NEXT ? '<button type="button" class="cf-share" data-cart-share>Copy a link to this cart</button>' : '') : '';
  }
  document.addEventListener('click', function (e) {
    var q = e.target.closest('[data-q]'); if (q) { var l = cart.find(function (x) { return x.sku === q.dataset.sku; }); if (l) { l.q += +q.dataset.q; if (l.q < 1) cart.splice(cart.indexOf(l), 1); save(); co(); } return; }
    var a = e.target.closest('[data-add]'); if (a) { add(a.dataset.add, 1); return; }
    var fv = e.target.closest('[data-fav]'); if (fv) { e.preventDefault(); var fk = fv.dataset.fav, fi = FAV.indexOf(fk); if (fi > -1) FAV.splice(fi, 1); else FAV.push(fk); store.set('rv-favs', FAV); favPaint();
      toast(fi > -1 ? 'Removed from your saved list' : 'Saved. Find it under ♥ Saved in the shop'); document.dispatchEvent(new Event('rv-favs')); return; }
    if (e.target.closest('[data-cart-share]')) {
      var u = location.origin + '/next/shop/?cart=' + cart.map(function (l) { return encodeURIComponent(l.sku) + '*' + l.q; }).join(','), done = function () { toast('Link copied. Whoever opens it gets these kits in their cart.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, function () { fallbackCopy(u); done(); }); else { fallbackCopy(u); done(); }
      return; }
    var d = e.target.closest('[data-add-deal]'); if (d) { var x = JSON.parse(d.dataset.addDeal), it = ITEMS.find(function (i) { return i.n === x[0] && i.s === x[1] && i.v === x[2]; }); if (it) add(it.sku, 1); else toast('That offer is shown for the preview; pick it in the shop.'); return; }
    if (e.target.closest('[data-cart-open]')) { var c = $('#cart'); if (c) { c.classList.add('open'); c.setAttribute('aria-hidden', 'false'); } return; }
    if (e.target.closest('[data-cart-close]')) { var c2 = $('#cart'); if (c2) { c2.classList.remove('open'); c2.setAttribute('aria-hidden', 'true'); } return; }
    if (e.target.closest('[data-demo-co]')) { e.preventDefault(); toast('Preview: today’s checkout continues on researchvault.io. Nothing is sent from here.'); }
  });

  /* ---------------- shop grid (both sides) ---------------- */
  var match = function (i, f) { return (!f.v || i.v === f.v) && (!f.vs || !f.vs.length || f.vs.indexOf(i.v) > -1) && (!f.wh || i.wh === f.wh) && (!f.coa || i.coa) && (!f.stock || i.st > 0); };
  var LOGO = function (slug, cls) { var v = V[slug] || {}; return v.logo ? '<span class="v-logo has-logo ' + (cls || '') + '" data-v="' + esc(slug) + '"><img src="' + esc(v.logo) + '" alt=""></span>'
    : '<span class="v-logo ' + (cls || '') + '" data-v="' + esc(slug) + '" aria-hidden="true"><i>' + esc(String(v.name || slug).charAt(0)) + '</i>' + (/usa/.test(slug) ? '<em>US</em>' : '') + '</span>'; };
  window.RVLogo = LOGO;
  function card(g, f) {
    f = f || {};
    var pool = (f && f.v) ? g.items.filter(function (i) { return i.v === f.v; }) : g.items;        // on a vendor's page, only its own sizes
    var sizes = (f && f.v) ? Array.from(new Set(pool.map(function (i) { return i.s; }))).sort(function (a, b) { return mg(a) - mg(b); }) : g.sizes;
    var sz = (f && f.size && sizes.indexOf(f.size) > -1) ? f.size : sizes[0];
    var offers = g.items.filter(function (i) { return i.s === sz && match(i, f); }).sort(function (a, b) { return ((a.st > 0 ? 0 : 1) - (b.st > 0 ? 0 : 1)) || a.p - b.p; });
    var vend = Array.from(new Set(g.items.map(function (i) { return i.v; })));
    var hasCoa = g.items.some(function (i) { return i.coa; }), isNew = g.items.some(function (i) { return i.nw; });
    if (NEXT) {
      var lo = offers.filter(function (o) { return o.st > 0; })[0] || offers[0];
      var ppm = function (o) { var m = /^([\d.]+)\s*mg$/i.exec(o.s || ''); return m ? (PV === 'n' ? o.sp : o.p) / (+m[1] * 10) : null; };   // 10-vial kit
      var loP = lo ? ppm(lo) : null, PPM = loP != null ? ' · ' + money(loP) + '/mg' : '', bestSz = null, bestV = 9e9;
      var szMg = parseFloat(sz) || 0;   // suggest a step up (up to 4x), not a bulk jump
      sizes.forEach(function (s) { if (szMg && parseFloat(s) > szMg * 4) return; g.items.forEach(function (i) { if (i.s === s && i.st > 0 && match(i, f)) { var x = ppm(i); if (x != null && x < bestV - 1e-9) { bestV = x; bestSz = s; } } }); });
      var VALH = bestSz && bestSz !== sz && loP != null && bestV < loP * 0.97 ? '<p class="pc-val">Better value at <button type="button" data-sz="' + esc(bestSz) + '">' + esc(bestSz) + '</button> ' + money(bestV) + '/mg</p>' : '';
      var isFav = FAV.indexOf(g.key) > -1;
      return '<article class="n-glass n-pc" data-key="' + esc(g.key) + '"><div class="pc-img">' + (g.img ? '<img loading="lazy" src="' + IMG(g.img) + '" alt="">' : '<img class="pc-ph" src="/next/mark.svg" alt="">') + (isNew ? '<span class="pc-new">New</span>' : '') + (hasCoa ? '<span class="pc-coa">COA on file</span>' : '') +
        '<button type="button" class="pc-fav' + (isFav ? ' on' : '') + '" data-fav="' + esc(g.key) + '" aria-pressed="' + isFav + '" aria-label="Save ' + esc(disp(g.n)) + '">' + HEART + '</button></div>' +
        '<div class="pc-b"><p class="pc-m">' + vend.length + ' vendor' + (vend.length === 1 ? '' : 's') + ' · ' + sizes.length + ' size' + (sizes.length === 1 ? '' : 's') + '</p><h3>' + esc(disp(g.n)) + '</h3>' +
        (lo ? (PV === 'n'
          ? '<p class="pc-from">from <b>' + money(lo.sp) + '</b> <span>non-member · 10-vial kit' + PPM + '</span>' + (lo.sp > lo.p ? '<em class="pc-mem">Members pay ' + money(lo.p) + ' · save ' + money(lo.sp - lo.p) + '</em>' : '') + '</p>'
          : '<p class="pc-from">from <b>' + money(lo.p) + '</b>' + (lo.sp > lo.p ? ' <s>' + money(lo.sp) + '</s>' : '') + ' <span>' + (MEMBER ? 'your member price · ' : '') + '10-vial kit' + PPM + '</span></p>') : '') +
        '<div class="pc-sz">' + sizes.slice(0, 6).map(function (s) { return '<button type="button" data-sz="' + esc(s) + '"' + (s === sz ? ' class="on"' : '') + '>' + esc(s) + '</button>'; }).join('') + '</div>' +
        VALH + '<div class="pc-offers">' + (offers.length ? offers.slice(0, 4).map(function (o, k) {
          var out = o.st <= 0;
          return '<div class="pc-o' + (out ? ' out' : '') + '">' + LOGO(o.v, 'sm') + '<span>' + esc((V[o.v] || {}).name) + (k === 0 && !out ? ' <em>Best</em>' : '') + '<small>' + (o.wh === 'US' ? 'USA' : 'Intl') + (o.coa ? ' · COA' : '') + '</small></span><span class="pc-pr"><b>' + money(PV === 'n' ? o.sp : o.p) + '</b>' + (o.sp > o.p ? (PV === 'n' ? '<small class="pc-m2">member ' + money(o.p) + '</small>' : '<s>' + money(o.sp) + '</s>') : '') + '</span>' +
            (out ? '<span class="pc-out">Sold out</span>' : '<button type="button" class="pc-add" data-add="' + esc(o.sku) + '" aria-label="Add ' + esc(disp(o.n) + ' ' + o.s) + ' from ' + esc((V[o.v] || {}).name) + ' to cart">+</button>') + '</div>';
        }).join('') : '<p class="pc-none">No seller matches these filters at this size.</p>') + '</div>' +
        '<div class="pc-acts"><a href="/next/compare/?c=' + encodeURIComponent(g.key) + '">' + 'Compare prices</a><button type="button" class="pc-bell" data-notify="' + esc(disp(g.n)) + '" aria-label="Notify me about ' + esc(disp(g.n)) + '"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>Notify me</button></div></div></article>';
    }
    return '<article class="c-pc" data-key="' + esc(g.key) + '"><div class="c-pc-img">' + (g.img ? '<img loading="lazy" src="' + IMG(g.img) + '" alt="">' : '<img class="c-pc-ph" src="/current/rv-logo.png" alt="">') + (isNew ? '<span class="c-pc-new">NEW</span>' : '') + '</div>' +
      '<div class="c-pc-b"><small class="c-sku">' + esc(g.items[0].sku) + '</small><h3>' + esc(g.n) + '</h3><span class="c-pc-v">' + esc((V[g.items[0].v] || {}).name) + ' ›</span><p class="c-pc-ship">Ships from our ' + (g.items[0].wh === 'US' ? 'USA' : 'China') + ' warehouse</p><span class="c-kit">10-vial kit</span>' +
      '<div class="c-pc-sz">' + sizes.slice(0, 5).map(function (s) { return '<button type="button" data-sz="' + esc(s) + '"' + (s === sz ? ' class="on"' : '') + '>' + esc(s) + '</button>'; }).join('') + '</div>' +
      '<div class="c-pc-sel"><small>' + offers.length + ' SELLERS · ' + esc(String(sz).toUpperCase()) + '</small>' + offers.slice(0, 4).map(function (o, k) { return '<div><span>' + esc((V[o.v] || {}).name) + (k === 0 && o.st > 0 ? ' <em>BEST</em>' : '') + '</span><b>' + (o.st > 0 ? money(o.sp) : 'Sold out') + '</b>' + (o.st > 0 ? '<button type="button" data-add="' + esc(o.sku) + '">Add</button>' : '<span></span>') + '</div>'; }).join('') + '</div></div></article>';
  }
  function shop(host) {
    var cur = !NEXT, limit = +host.dataset.shopLimit || 24, shown = limit, fixed = host.dataset.shopV || '';
    var f = { q: '', v: fixed, vs: [], wh: '', coa: false, nw: false, stock: false, fav: false, sort: 'name' };
    var scope = host.closest('[data-panel]') || document;
    var qs = new URLSearchParams(location.search); if (!fixed && qs.get('v')) f.vs = [qs.get('v')]; if (qs.get('q')) f.q = qs.get('q');
    var q = fixed ? null : $('[data-f-q]'), vs = fixed ? null : $('[data-f-v]'), wh = $('[data-f-wh]'), coa = $('[data-f-coa]'), nw = $('[data-f-new]'), stock = $('[data-f-stock]'), sort = $('[data-f-sort]'), cnt = fixed ? null : $('[data-f-count]'), more = $('[data-shop-more]', scope);
    if (fixed) { coa = nw = stock = sort = wh = null; }
    if (q && f.q) q.value = f.q; if (vs && f.vs[0]) vs.value = f.vs[0];
    if (!fixed && qs.get('new') && nw) { f.nw = true; if (nw.type === 'checkbox') nw.checked = true; else { nw.setAttribute('aria-pressed', 'true'); nw.classList.add('on'); } }
    var favB = fixed ? null : $('[data-f-fav]');
    var favSet = function (on) { f.fav = on; if (favB) { favB.classList.toggle('on', on); favB.setAttribute('aria-pressed', on ? 'true' : 'false'); } };
    if (favB) { if (qs.get('saved')) favSet(true); favB.addEventListener('click', function () { favSet(!f.fav); shown = limit; render(); }); document.addEventListener('rv-favs', function () { if (f.fav) render(); }); }
    if (!fixed) $$('[data-f-vc]').forEach(function (c) { c.checked = f.vs.indexOf(c.value) > -1; c.addEventListener('change', function () { f.vs = $$('[data-f-vc]').filter(function (x) { return x.checked; }).map(function (x) { return x.value; }); shown = limit; render(); }); });
    if (!fixed) $$('[data-wh]').forEach(function (b) { b.addEventListener('click', function () { f.wh = b.dataset.wh; $$('[data-wh]').forEach(function (x) { x.classList.toggle('on', x === b); }); shown = limit; render(); }); });
    var sizes = {};
    function list() {
      var t = f.q.toLowerCase();
      return GROUPS.filter(function (g) {
        if (f.fav && FAV.indexOf(g.key) < 0) return false;
        if (t && (g.n + ' ' + disp(g.n)).toLowerCase().indexOf(t) < 0 && !g.items.some(function (i) { return i.sku.toLowerCase().indexOf(t) > -1 || ((V[i.v] || {}).name || '').toLowerCase().indexOf(t) > -1; })) return false;
        return g.items.some(function (i) { return match(i, f) && (!f.nw || i.nw) && (!cur || i.v !== 'uther'); });
      });
    }
    function low(g) { var m = 9e9; g.items.forEach(function (i) { if (match(i, f) && i.p < m) m = i.p; }); return m; }
    function render() {
      var L = list();
      if (f.sort === 'price') L.sort(function (a, b) { return low(a) - low(b); });
      else if (f.sort === 'sellers') L.sort(function (a, b) { return new Set(b.items.map(function (i) { return i.v; })).size - new Set(a.items.map(function (i) { return i.v; })).size; });
      else if (f.sort === 'new') L.sort(function (a, b) { return (b.items.some(function (i) { return i.nw; }) ? 1 : 0) - (a.items.some(function (i) { return i.nw; }) ? 1 : 0); });
      host.innerHTML = L.slice(0, shown).map(function (g) { return card(g, Object.assign({}, f, { size: sizes[g.key] })); }).join('') || (f.fav && !FAV.length ? '<p class="n-empty">Tap the ♥ on any compound to save it here.</p>' : '') || '<p class="n-empty">Nothing matches. <button type="button" class="linkbtn" data-reset>Clear filters</button></p>';
      if (cnt) cnt.textContent = L.length + ' compound' + (L.length === 1 ? '' : 's');
      if (more) more.hidden = L.length <= shown;
    }
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sz]'); if (b) { var k = b.closest('[data-key]').dataset.key; sizes[k] = b.dataset.sz; var g = GROUPS.find(function (x) { return x.key === k; }); var el = b.closest('[data-key]'); var tmp = document.createElement('div'); tmp.innerHTML = card(g, Object.assign({}, f, { size: sizes[k] })); el.replaceWith(tmp.firstChild); return; }
    });
    function reset() { f = { q: '', v: fixed, vs: [], wh: '', coa: false, nw: false, stock: false, fav: false, sort: f.sort }; if (typeof favSet === 'function') favSet(false); if (q) q.value = ''; if (vs) vs.value = ''; if (wh && wh.tagName === 'SELECT') wh.value = '';
      [coa, nw, stock].forEach(function (x) { if (x) { if (x.type === 'checkbox') x.checked = false; else { x.setAttribute('aria-pressed', 'false'); x.classList.remove('on'); } } });
      $$('[data-f-vc]').forEach(function (c) { c.checked = false; }); $$('[data-wh]').forEach(function (x) { x.classList.toggle('on', !x.dataset.wh); }); shown = limit; render(); }
    if (!fixed) document.addEventListener('click', function (e) { if (e.target.closest('[data-reset]')) reset(); });
    if (sort) sort.addEventListener('change', function () { f.sort = sort.value; render(); });
    $$('[data-pv]').forEach(function (b) { b.classList.toggle('on', b.dataset.pv === PV); b.addEventListener('click', function () { PV = b.dataset.pv; store.set('rv-pv', PV); $$('[data-pv]').forEach(function (x) { x.classList.toggle('on', x.dataset.pv === PV); }); render(); }); });
    if (q) q.addEventListener('input', function () { f.q = q.value.trim(); shown = limit; render(); });
    if (vs) vs.addEventListener('change', function () { f.vs = vs.value ? [vs.value] : []; shown = limit; render(); });
    if (wh && wh.tagName === 'SELECT') wh.addEventListener('change', function () { f.wh = wh.value; shown = limit; render(); });
    [[coa, 'coa'], [nw, 'nw'], [stock, 'stock']].forEach(function (p) { if (!p[0]) return;
      if (p[0].type === 'checkbox') p[0].addEventListener('change', function () { f[p[1]] = p[0].checked; shown = limit; render(); });
      else p[0].addEventListener('click', function () { f[p[1]] = !f[p[1]]; p[0].setAttribute('aria-pressed', String(f[p[1]])); p[0].classList.toggle('on', f[p[1]]); render(); }); });
    if (more) more.addEventListener('click', function () { shown += limit; render(); });
    render();
  }

  /* ---------------- the cart agent ---------------- */
  function plan(rows, rules) {
    var picks = [], missing = [];
    rows.forEach(function (r) {
      var every = ITEMS.filter(function (i) { return i.n.toLowerCase().trim() === r.key && i.s === r.size && i.st > 0; });     // every vendor that carries it
      var c = every.filter(function (i) { return (!rules.coa || i.coa) && (!rules.us || i.wh === 'US') && (!rules.score || (V[i.v] || {}).score >= 85); });
      c.sort(function (a, b) { return (rules.member ? a.p - b.p : a.sp - b.sp); });
      if (c.length) picks.push({ r: r, opts: c, every: every }); else missing.push({ key: r.key, size: r.size, q: r.q, every: every });
    });
    var choose = function (p) { return p.opts[0]; };
    if (rules.few && picks.length > 1) {      // prefer the vendor that can fill the most rows, then the cheapest
      var cover = {}; picks.forEach(function (p) { Array.from(new Set(p.opts.map(function (o) { return o.v; }))).forEach(function (v) { cover[v] = (cover[v] || 0) + 1; }); });
      choose = function (p) { var best = p.opts.slice().sort(function (a, b) { return (cover[b.v] - cover[a.v]) || ((rules.member ? a.p - b.p : a.sp - b.sp)); }); return best[0]; };
    }
    var out = picks.map(function (p) { var o = choose(p); return { r: p.r, o: o, alt: p.opts.filter(function (x) { return x !== o; }).slice(0, 2), every: p.every }; });
    return { lines: out, missing: missing };
  }
  function builder(box) {
    var rows = [], host = $('[data-b-rows]', box), out = $('[data-b-out]', box), rules = { member: true, coa: false, score: false, us: false, few: false };
    var opts = GROUPS.map(function (g) { return '<option value="' + esc(g.key) + '">' + esc(disp(g.n)) + '</option>'; }).join('');
    function row(key, size, q) {
      var g = GROUPS.find(function (x) { return x.key === key; }) || GROUPS[0];
      rows.push({ key: g.key, size: size && g.sizes.indexOf(size) > -1 ? size : g.sizes[0], q: q || 1 }); draw();
    }
    function draw() {
      host.innerHTML = rows.map(function (r, k) {
        var g = GROUPS.find(function (x) { return x.key === r.key; });
        return '<div class="nb-row" data-i="' + k + '"><select data-b-c aria-label="Compound">' + opts.replace('value="' + esc(r.key) + '"', 'value="' + esc(r.key) + '" selected') + '</select>' +
          '<select data-b-s aria-label="Size">' + g.sizes.map(function (s) { return '<option' + (s === r.size ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' +
          '<div class="nb-q"><button type="button" data-b-q="-1" aria-label="One less">−</button><b>' + r.q + '</b><button type="button" data-b-q="1" aria-label="One more">+</button></div>' +
          '<button type="button" class="nb-x" data-b-x aria-label="Remove">×</button></div>';
      }).join('');
    }
    host.addEventListener('change', function (e) {
      var i = +e.target.closest('[data-i]').dataset.i;
      if (e.target.matches('[data-b-c]')) { var g = GROUPS.find(function (x) { return x.key === e.target.value; }); rows[i].key = g.key; rows[i].size = g.sizes[0]; draw(); }
      if (e.target.matches('[data-b-s]')) rows[i].size = e.target.value;
    });
    host.addEventListener('click', function (e) {
      var w = e.target.closest('[data-i]'); if (!w) return; var i = +w.dataset.i;
      var qb = e.target.closest('[data-b-q]'); if (qb) { rows[i].q = Math.max(1, Math.min(50, rows[i].q + +qb.dataset.bQ)); draw(); }
      if (e.target.closest('[data-b-x]')) { rows.splice(i, 1); draw(); }
    });
    $('[data-b-add]', box).addEventListener('click', function () { row(GROUPS[0].key); });
    $$('[data-rule]', box).forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.rule; rules[k] = !rules[k]; b.classList.toggle('on', rules[k]); b.setAttribute('aria-pressed', String(rules[k])); }); });
    $('[data-b-run]', box).addEventListener('click', function () {
      if (!rows.length) { toast('Add at least one compound first.'); return; }
      var P = plan(rows, rules), t = 0, std = 0, vs = {};
      P.lines.forEach(function (l) { t += (rules.member ? l.o.p : l.o.sp) * l.r.q; std += l.o.sp * l.r.q; vs[l.o.v] = 1; });
      if (!MEMBER) rules.member = false;
      var on = Object.keys(rules).filter(function (k) { return rules[k]; }).map(function (k) { return { member: 'member prices', coa: 'COA on file', score: 'COA coverage 85%+', us: 'USA warehouse', few: 'fewest vendors' }[k]; });
      if (window.RVPick) { out.innerHTML = '<div class="nb-res"><p class="nb-trace">' + (window.RVGemmaFace || '') + 'Checked ' + rows.length + ' line' + (rows.length === 1 ? '' : 's') + ' against ' + DATA.n.n_items.toLocaleString() + ' listings · rules: ' + on.join(', ') + '. Every vendor that carries each line is below, best price first: tap one to switch.</p>' + window.RVPick(P, rules) + '</div>'; return; }
      out.innerHTML = '<div class="nb-res"><p class="nb-trace">' + (window.RVGemmaFace || '') + 'Checked ' + rows.length + ' line' + (rows.length === 1 ? '' : 's') + ' against ' + DATA.n.n_items.toLocaleString() + ' listings · rules: ' + on.join(', ') + '</p>' +
        P.lines.map(function (l) {
          return '<div class="nb-line"><div><b>' + l.r.q + ' × ' + esc(disp(l.o.n)) + ' ' + esc(l.o.s) + '</b><span>' + esc(V[l.o.v].name) + ' · ' + (l.o.wh === 'US' ? 'USA warehouse' : 'International') + (l.o.coa ? ' · COA on file' : '') + ' · COA coverage ' + V[l.o.v].score + '%</span>' +
            (l.alt.length ? '<small>Also: ' + l.alt.map(function (a) { return esc(V[a.v].name) + ' ' + money(rules.member ? a.p : a.sp); }).join(' · ') + '</small>' : '') + '</div><b>' + money((rules.member ? l.o.p : l.o.sp) * l.r.q) + '</b></div>';
        }).join('') +
        (P.missing.length ? '<p class="nb-miss">No listing meets your rules for: ' + P.missing.map(function (m) { return esc(disp(GROUPS.find(function (g) { return g.key === m.key; }).n)) + ' ' + esc(m.size); }).join(', ') + '. Loosen a rule to include ' + (P.missing.length === 1 ? 'it' : 'them') + '.</p>' : '') +
        (P.lines.length ? '<div class="nb-tot"><span>' + Object.keys(vs).length + ' vendor' + (Object.keys(vs).length === 1 ? '' : 's') + (rules.member && std > t ? ' · members save ' + money(std - t) : '') + '</span><b>' + money(t) + '</b></div><button type="button" class="n-btn n-btn-navy" data-b-cart>Add all to cart</button>' : '') + '</div>';
      var ab = $('[data-b-cart]', out); if (ab) ab.addEventListener('click', function () { P.lines.forEach(function (l) { var x = cart.find(function (c) { return c.sku === l.o.sku; }); if (x) x.q += l.r.q; else cart.push({ sku: l.o.sku, q: l.r.q }); }); save(); toast('Cart updated: ' + P.lines.length + ' line' + (P.lines.length === 1 ? '' : 's')); var c = $('#cart'); if (c) { c.classList.add('open'); c.setAttribute('aria-hidden', 'false'); } });
    });
    var start = [['retatrutide', '10mg', 2], ['bpc-157', '10mg', 1]];
    start.forEach(function (s) { if (GROUPS.find(function (g) { return g.key === s[0]; })) row(s[0], s[1], s[2]); });
    if (!rows.length) row(GROUPS[0].key);
  }

  /* ---------------- checkout (demo) with Vault Points ---------------- */
  /* checkout: one order, split by vendor. Each vendor is paid directly with a method it accepts; Research Vault never takes
     payment for products (membership is the only thing Research Vault bills). Matches the vault's own FAQ: pay, upload the
     confirmation, the vendor verifies it, tracking follows. Preview: nothing is sent or charged; state lives in this browser. */
  var PAYORD = ['Bitcoin', 'USDT', 'USDC', 'PYUSD', 'Ethereum', 'Alibaba invoice', 'PayPal', 'Alipay', 'Zelle', 'Venmo', 'Cash App'];
  var payOf = function (slug) { return ((DATA.pay || {})[slug] || []).slice().sort(function (a, b) { return (PAYORD.indexOf(a[0]) + 99) % 99 - (PAYORD.indexOf(b[0]) + 99) % 99; }); };
  var factOf = function (slug, label) { var f = ((DATA.vfacts || {})[slug] || []).find(function (x) { return x[0] === label; }); return f ? f[1] : ''; };
  var byVendor = function (L) { var g = {}, order = []; L.forEach(function (l) { var v = l.it.v; if (!g[v]) { g[v] = []; order.push(v); } g[v].push(l); }); return order.map(function (v) { return { v: v, lines: g[v] }; }); };
  var LOGO2 = function (v, c) { return window.RVLogo ? window.RVLogo(v, c || 'md') : ''; };
  function sampleOrder() {
    var pick = function (n, s, not) { return ITEMS.filter(function (i) { return i.n.toLowerCase().trim() === n && i.s === s && i.st > 0 && i.v !== not; }).sort(function (a, b) { return a.p - b.p; })[0]; };
    var a = pick('retatrutide', '10mg'), b = pick('bpc-157', '10mg', a && a.v);
    [[a, 2], [b, 1]].forEach(function (x) { if (x[0]) cart.push({ sku: x[0].sku, q: x[1] }); }); save();
  }
  function co() {
    var box = $('[data-checkout]'); if (!box || !DATA) return;
    var placed = store.get('rv-order', null); if (placed && placed.groups) return coPay(box, placed);
    var L = lines(), pts = DATA.points, val = +pts.POINTS_VALUE_PER_POINT || .1, maxPct = +pts.POINTS_MAX_DISCOUNT_PERCENT || 10, maxPts = +pts.POINTS_MAX_PER_ORDER || 900, minBal = +pts.POINTS_MIN_REDEEM_BALANCE || 250;
    if (!L.length) { box.innerHTML = '<div class="n-glass n-co-empty"><p>Your cart is empty.</p><div class="n-acts"><a class="n-btn n-btn-navy" href="/next/shop/">Go to the shop</a><button type="button" class="n-btn n-btn-glass" data-co-sample>Preview with a sample order</button></div></div>'; return; }
    var G = byVendor(L), t = totals(true), bal = store.get('rv-points', 640), use = MEMBER && store.get('rv-use', true);
    var can = MEMBER && bal >= minBal ? Math.min(bal, maxPts, Math.floor(t.t * maxPct / 100 / val)) : 0, off = use ? can * val : 0;
    var ack = store.get('rv-ack', {});
    box.innerHTML = '<div class="n-co-l">' + G.map(function (g) {
        var sub = g.lines.reduce(function (a, l) { return a + l.it.p * l.q; }, 0), wh = Array.from(new Set(g.lines.map(function (l) { return l.it.wh === 'US' ? 'USA warehouse' : 'International'; }))).join(' + ');
        return '<div class="n-glass co-v"><div class="co-vh">' + LOGO2(g.v) + '<div><b>' + esc(V[g.v].name) + '</b><small>' + wh + '</small></div><span>' + money(sub) + '</span></div>' +
          g.lines.map(function (l) { return '<div class="cl"><div><b>' + esc(disp(l.it.n)) + '</b> <small>' + esc(l.it.s) + '</small></div><div class="cl-q"><button type="button" data-q="-1" data-sku="' + esc(l.it.sku) + '" aria-label="One less">−</button><b>' + l.q + '</b><button type="button" data-q="1" data-sku="' + esc(l.it.sku) + '" aria-label="One more">+</button></div><b class="cl-p">' + money(l.it.p * l.q) + '</b></div>'; }).join('') +
          '<p class="co-ship">' + esc(factOf(g.v, 'Shipping') || 'Shipping is set by ' + V[g.v].name + ' and shown when you pay.') + '</p></div>';
      }).join('') + '</div>' +
      '<div class="n-glass n-co-r"><div class="cf-row"><span>' + (MEMBER ? 'Members’ price' : 'Subtotal') + '</span><b>' + money(t.t) + '</b></div>' +
      (MEMBER && t.std > t.t ? '<div class="cf-row save"><span>Member savings</span><b>−' + money(t.std - t.t) + '</b></div>' : '') +
      (MEMBER && can ? '<label class="co-pts"><input type="checkbox" data-use' + (use ? ' checked' : '') + '><span><b>Use ' + can + ' Vault Points</b><small>Balance ' + bal + '</small></span><b>−' + money(can * val) + '</b></label>' : '') +
      '<div class="cf-row tot"><span>Total</span><b>' + money(t.t - off) + '</b></div>' +
      '<div class="co-how"><b>' + G.length + ' vendor' + (G.length === 1 ? '' : 's') + ', paid directly</b><span>You pay each vendor with a method it accepts. Research Vault never takes payment for products.</span></div>' +
      '<label class="co-ack"><input type="checkbox" data-ack="ruo"' + (ack.ruo ? ' checked' : '') + '><span>For laboratory research use only. Not for human or veterinary use.</span></label>' +
      '<label class="co-ack"><input type="checkbox" data-ack="ship"' + (ack.ship ? ' checked' : '') + '><span>International orders can be delayed or held at customs.</span></label>' +
      '<button type="button" class="n-btn n-btn-navy n-wide" data-place' + (ack.ruo && ack.ship ? '' : ' disabled') + '>Place order</button><p class="n-demo-note">Preview: nothing is sent or charged.</p></div>';
    var u = $('[data-use]', box); if (u) u.addEventListener('change', function () { store.set('rv-use', u.checked); co(); });
    $$('[data-ack]', box).forEach(function (c) { c.addEventListener('change', function () { var a = store.get('rv-ack', {}); a[c.dataset.ack] = c.checked; store.set('rv-ack', a); $('[data-place]', box).disabled = !(a.ruo && a.ship); }); });
    $('[data-place]', box).addEventListener('click', function () {
      var id = 'RV-' + String(Date.now()).slice(-6);
      var f = t.t ? (t.t - off) / t.t : 1, left = Math.round((t.t - off) * 100);          // points come off each vendor's share pro rata, to the cent
      var order = { id: id, at: new Date().toISOString(), groups: G.map(function (g, k) { var sub = g.lines.reduce(function (a, l) { return a + l.it.p * l.q; }, 0), c = k === G.length - 1 ? left : Math.round(sub * f * 100); left -= c;
        return { v: g.v, ref: id + '-' + String.fromCharCode(65 + k), amt: c / 100, pts: Math.round((sub - c / 100) * 100) / 100, lines: g.lines.map(function (l) { return [disp(l.it.n) + ' ' + l.it.s, l.q]; }), pay: '', proof: '' }; }) };
      store.set('rv-order', order); store.set('rv-ack', {}); cart = []; save(); co(); window.scrollTo({ top: 0, behavior: 'smooth' });
      if (window.RVBuddy && window.RVBuddy.say) window.RVBuddy.say('Order placed! Now pay each vendor.', 'c-checkout', { force: true, mood: 'cheer' });
    });
  }
  function coPay(box, o) {
    var paidAll = o.groups.every(function (g) { return g.proof; });
    var steps = ['Placed', 'Pay vendors', 'Verified', 'Processing', 'Shipped'], at = paidAll ? 2 : 1;
    var how = function (g) {
      if (!g.pay) return '';
      var m = payOf(g.v).find(function (x) { return x[0] === g.pay; }) || [g.pay, 'other', []];
      if (m[1] === 'crypto') return '<ol class="co-steps"><li>Send exactly <b>' + money(g.amt) + '</b> in ' + esc(m[0]) + (m[2].length ? ' on ' + esc(m[2].join(' or ')) : '') + '.</li><li>Screenshot the payment.</li><li>Upload it below.</li></ol><div class="co-addr">' + LOGO2(g.v, 'sm') + '<span>' + esc(V[g.v].name) + '’s address and QR code appear here on the live site.</span></div>';
      if (/alibaba/i.test(m[0])) return '<ol class="co-steps"><li>' + esc(V[g.v].name) + ' emails an Alibaba invoice for <b>' + money(g.amt) + '</b>.</li><li>Pay it on Alibaba.</li><li>Upload the confirmation below.</li></ol>';
      return '<ol class="co-steps"><li>Pay <b>' + money(g.amt) + '</b> by ' + esc(m[0]) + '.</li><li>Upload the confirmation below.</li></ol>';
    };
    box.innerHTML = '<div class="n-glass co-top"><div><span class="n-tag">Order ' + esc(o.id) + '</span><h2 class="n-h2">' + (paidAll ? 'Payment sent. ' + (o.groups.length > 1 ? 'Vendors verify it next.' : 'The vendor verifies it next.') : 'Now pay each vendor.') + '</h2></div>' +
      '<ol class="co-track">' + steps.map(function (s, k) { return '<li class="' + (k < at ? 'done' : k === at ? 'now' : '') + '"><i></i><span>' + s + '</span></li>'; }).join('') + '</ol></div>' +
      '<div class="co-pays">' + o.groups.map(function (g, k) {
        var ms = payOf(g.v);
        return '<div class="n-glass co-pay" data-g="' + k + '"><div class="co-vh">' + LOGO2(g.v) + '<div><b>' + esc(V[g.v].name) + '</b><small>' + esc(g.ref) + ' · ' + g.lines.map(function (l) { return l[1] + ' × ' + esc(l[0]); }).join(', ') + '</small></div><span>' + money(g.amt) + (g.pts > 0 ? '<small class="co-pts-off">after ' + money(g.pts) + ' in points</small>' : '') + '</span></div>' +
          (g.proof ? '<p class="co-ok">' + 'Confirmation sent: ' + esc(g.proof) + '. ' + esc(V[g.v].name) + ' verifies it, then ships.</p>' :
          '<p class="co-k">Pay with</p><div class="co-ms">' + (ms.length ? ms.map(function (m) { return '<button type="button" data-pay="' + esc(m[0]) + '" class="' + (g.pay === m[0] ? 'on' : '') + '">' + esc(m[0]) + (m[2].length ? '<small>' + esc(m[2].join(' · ')) + '</small>' : '') + '</button>'; }).join('') : '<span class="muted">Methods appear when the vendor confirms the order.</span>') + '</div>' +
          how(g) + (g.pay ? '<label class="co-proof"><input type="file" accept="image/*,.pdf" data-proof><span>' + (window.RVIcon ? '' : '') + 'Upload payment confirmation</span></label><details class="co-what"><summary>What it should show</summary><p>Coin, amount, recipient address, transaction ID, date and time, status.</p></details>' : '')) + '</div>';
      }).join('') + '</div>' +
      '<div class="co-foot"><p>Unpaid orders may be cancelled after 24 hours. Tracking appears 2–4 business days after payment is verified.</p><div class="n-acts"><a class="n-btn n-btn-navy" href="/next/track/">Track this order</a><button type="button" class="n-btn n-btn-glass" data-co-new>Start a new order</button></div><p class="n-demo-note">Preview: nothing is sent or charged.</p></div>';
    $$('[data-pay]', box).forEach(function (b) { b.addEventListener('click', function () { var k = +b.closest('[data-g]').dataset.g; o.groups[k].pay = b.dataset.pay; store.set('rv-order', o); coPay(box, o); }); });
    $$('[data-proof]', box).forEach(function (f) { f.addEventListener('change', function () { var file = f.files && f.files[0]; if (!file) return; var k = +f.closest('[data-g]').dataset.g; o.groups[k].proof = file.name.slice(0, 60); store.set('rv-order', o); coPay(box, o); toast('Confirmation attached (preview: it stays on this device).'); }); });
    var nw = $('[data-co-new]', box); if (nw) nw.addEventListener('click', function () { store.set('rv-order', null); co(); });
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-co-sample]')) { sampleOrder(); co(); } });

  /* ---------------- Gemma ---------------- */
  var VN = function () { return Object.keys(V).map(function (k) { return V[k]; }); };
  function findVendors(t) {
    var out = [];
    if (/tom.{0,6}(usa|us warehouse|united states)/.test(t)) out.push(V['tom-usa-warehouse']);
    VN().forEach(function (v) {
      if (v.slug === 'tom-usa-warehouse') return;              // only when the USA warehouse is named (above)
      var nm = v.name.toLowerCase().replace(/\s*\(.*\)/, '');
      if (new RegExp('\\b' + nm.replace(/[^a-z]/g, '') + '\\b').test(t) && out.indexOf(v) < 0 && !(v.slug === 'tom' && out.length && out[0].slug === 'tom-usa-warehouse')) out.push(v);
    });
    return out;
  }
  function findGroup(t) {
    var tt = t.replace(/glp-?3\s*rt|\breta\b/g, 'retatrutide'), best = null;
    GROUPS.forEach(function (g) { var k = g.key; if (tt.indexOf(k) > -1 && (!best || k.length > best.key.length)) best = g; });
    return best;
  }
  function sizeOf(t) { var m = /(\d+(?:\.\d+)?)\s*(mg|mcg|iu|ml)/.exec(t); return m ? m[1] + m[2] : ''; }
  function tbl(head, rows) { return '<div class="g-tbl"><table><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
  var src = function (label, href) { return '<a class="g-src" href="' + href + '">' + label + ' ↗</a>'; };
  function answer(q) {
    var t = q.toLowerCase(), vs = findVendors(t), g = findGroup(t), sz = sizeOf(t);
    if (/\b(dose|dosing|dosage|how much (should|do) i|inject|take it|protocol|cycle it|stack it|for (my|human)|units? per)\b/.test(t))
      return '<p>I can’t help with dosing or anything about using these on people or animals. Everything in the vault is sold for laboratory research only.</p><p>I can show you a COA, compare vendors or build a research cart.</p>';
    if (/charg(ed|e) (me )?(twice|double)|double charg|refund|cancel (my )?membership|billing|subscription|can.?t (log|sign) ?in|password|my account|my points/.test(t))
      return '<p><b>That’s an account issue</b>, so it goes to the Research Vault team, not a vendor.</p><div class="g-route acct"><b>Account support · Research Vault admin</b><span>I’ve drafted the ticket with your account and the charges attached. For a double membership charge you can choose now:</span><div class="g-chips"><button type="button" data-gemma-ask="Refund the extra charge">Refund the extra charge</button><button type="button" data-gemma-ask="Give me an extra month instead">Extend my membership a month</button></div></div><p class="g-note">Preview: nothing is sent.</p>';
    if (/refund the extra|extra month|extend my membership/.test(t))
      return '<p>Done. In the live version an admin confirms it, usually within a business day, and you get a note here and by email. <span class="g-note">Preview: nothing is sent.</span></p>';
    if (/damaged|broken|cracked|missing|wrong (item|product)|never arrived|not arrived|tracking|stuck|customs|order (#|number|problem|issue)|my order/.test(t))
      return '<p><b>That’s an order issue</b>, so it goes to the vendor that shipped it.</p><div class="g-route"><b>Order support · sent to the vendor</b><span>What’s the order number? I’ll attach the items and any photos and open the case with the vendor. You’ll see their reply here.</span></div><p class="g-note">Preview: nothing is sent. <a href="/next/support/"><u>Open support</u></a></p>';
    if (/build|cart|×|\bx\s*\d|\d\s*x\b|\d+\s*(kits?|of)/.test(t) && g) {
      var parts = q.split(/,|\band\b|\s\+\s|;|:|\bplus\b/i), rows = [];
      parts.forEach(function (p) { var pl = p.toLowerCase(), gg = findGroup(pl); if (!gg) return; var s = sizeOf(pl),
        n = /(\d{1,2})\s*(?:×|x\b|kits?\b|of\b|boxes?\b)/i.exec(p) || /(?:×|\bx)\s*(\d{1,2})\b/i.exec(p) || /^\s*(?:add|get|i need|i want|me)?\s*(\d{1,2})\s+(?=[a-z])/i.exec(p); rows.push({ key: gg.key, size: (s && gg.sizes.indexOf(s) > -1) ? s : gg.sizes[0], q: n ? Math.min(50, +n[1]) : 1 }); });
      if (!rows.length) rows.push({ key: g.key, size: g.sizes[0], q: 1 });
      var P = plan(rows, { member: true }), tot = 0;
      P.lines.forEach(function (l) { tot += l.o.p * l.r.q; });
      window.__gemmaPlan = P;
      if (window.RVPick) return '<p>Here’s the cheapest way to fill that list at ' + (MEMBER ? 'your member prices' : 'today’s prices') + '. Every vendor that carries each line is listed, best price first: tap one to switch.</p>' + window.RVPick(P, { member: true });
      return '<p>Here’s the cheapest way to fill that list at ' + (MEMBER ? 'your member prices' : 'today’s prices') + ':</p>' + tbl(['Line', 'Vendor', 'Price'], P.lines.map(function (l) { return [l.r.q + ' × ' + esc(disp(l.o.n)) + ' ' + esc(l.o.s), esc(V[l.o.v].name) + (l.o.coa ? ' · COA' : ''), money(l.o.p * l.r.q)]; })) +
        '<p><b>Total ' + money(tot) + '</b>' + (P.missing.length ? ' · couldn’t find ' + P.missing.length + ' line' + (P.missing.length === 1 ? '' : 's') : '') + '</p><div class="g-chips"><button type="button" data-gemma-cart>Add to my cart</button><a href="/next/shop/#builder">Adjust in the cart builder</a></div>';
    }
    if (/(new|latest|recent|upload).{0,20}(coa|test|report)|(coa|test|report)s?.{0,20}(new|latest|recent|this month|uploaded)/.test(t) && vs.length) {
      var v = vs[0], tests = DATA.tests.filter(function (x) { return x[2] === v.name || (v.slug === 'tom-usa-warehouse' && x[2] === 'Tom'); }).sort(function (a, b) { return a[4] < b[4] ? 1 : -1; });
      var docs = ITEMS.filter(function (i) { return i.v === v.slug && DATA.coaDate[i.sku]; }).sort(function (a, b) { return DATA.coaDate[a.sku] < DATA.coaDate[b.sku] ? 1 : -1; });
      var since = new Date(); since.setDate(since.getDate() - 31); var cut = since.toISOString().slice(0, 10);
      var recentDocs = docs.filter(function (i) { return DATA.coaDate[i.sku] >= cut; }), recentTests = tests.filter(function (x) { return x[4] >= cut; });
      var h = '<p><b>' + esc(v.name) + '</b>: ' + (recentDocs.length || recentTests.length ? recentDocs.length + ' product' + (recentDocs.length === 1 ? '' : 's') + ' got a new COA in the last 31 days' + (recentTests.length ? ', and ' + recentTests.length + ' vault test' + (recentTests.length === 1 ? '' : 's') + ' finished' : '') + '.' : 'no new COAs in the last 31 days.') + ' COA coverage ' + v.score + '%, ' + v.coas + ' COAs on file.</p>';
      if (recentDocs.length) h += tbl(['Product', 'COA dated'], recentDocs.slice(0, 6).map(function (i) { return [esc(disp(i.n)) + ' ' + esc(i.s), when(DATA.coaDate[i.sku])]; }));
      else if (docs.length) h += '<p>Most recent: ' + esc(disp(docs[0].n)) + ' ' + esc(docs[0].s) + ', ' + when(DATA.coaDate[docs[0].sku]) + '.</p>';
      if (tests.length) h += '<p>Latest vault test: ' + esc(disp(tests[0][0])) + ' ' + esc(tests[0][1]) + ' at ' + esc(tests[0][3]) + ', passed ' + when(tests[0][4]) + (tests[0][5] ? ' · <a href="' + esc(tests[0][5]) + '" target="_blank" rel="noopener">COA ↗</a>' : '') + '</p>';
      return h + src(v.name + '’s profile', '/next/vendors/' + v.slug + '/');
    }
    if (/compare|versus|\bvs\b/.test(t) && vs.length >= 2) {
      return '<p>Side by side:</p>' + tbl(['', vs.map(function (v) { return esc(v.name); })].flat(), [
        ['COA coverage'].concat(vs.map(function (v) { return v.score + '%'; })),
        ['COAs on file'].concat(vs.map(function (v) { return v.coas; })),
        ['Listings'].concat(vs.map(function (v) { return ITEMS.filter(function (i) { return i.v === v.slug; }).length; })),
        ['Warehouse'].concat(vs.map(function (v) { var w = Array.from(new Set(ITEMS.filter(function (i) { return i.v === v.slug; }).map(function (i) { return i.wh; }))); return w.map(function (x) { return x === 'US' ? 'USA' : 'Intl'; }).join(' + '); })),
        ['Vault tests'].concat(vs.map(function (v) { return DATA.tests.filter(function (x) { return x[2] === v.name; }).length + ' passed'; }))]) + vs.map(function (v) { return src(v.name, '/next/vendors/' + v.slug + '/'); }).join(' ');
    }
    if (/score|85|best vendor|top vendor|most tested|highest/.test(t) && !g) {
      var r = VN().sort(function (a, b) { return b.score - a.score; });
      var hi = r.filter(function (v) { return v.score >= 85; });
      return '<p>' + (hi.length ? '<b>' + hi.map(function (v) { return esc(v.name); }).join(', ') + '</b> ' + (hi.length === 1 ? 'scores' : 'score') + ' 85 or more.' : 'No vendor scores 85+ yet.') + ' COA coverage (the Testing Score) is the share of a vendor’s listings with a COA on file.</p>' +
        tbl(['Vendor', 'COA coverage', 'COAs'], r.map(function (v) { return ['<a href="/next/vendors/' + v.slug + '/">' + esc(v.name) + '</a>', v.score, v.coas]; })) + src('All vendors', '/next/vendors/');
    }
    if (/usa|united states|domestic|us warehouse|ship(s)? from (the )?us/.test(t) && !g) {
      var us = VN().filter(function (v) { return ITEMS.some(function (i) { return i.v === v.slug && i.wh === 'US'; }); });
      return '<p>' + us.length + ' vendor' + (us.length === 1 ? '' : 's') + ' ship from the USA warehouse:</p>' + tbl(['Vendor', 'USA listings', 'COA coverage'], us.map(function (v) { return ['<a href="/next/vendors/' + v.slug + '/">' + esc(v.name) + '</a>', ITEMS.filter(function (i) { return i.v === v.slug && i.wh === 'US'; }).length, v.score]; })) +
        '<p class="g-note">Tip: tick “USA warehouse only” in the cart builder to keep a whole cart domestic.</p>';
    }
    if (/point|reward|membership|member|plan|join/.test(t)) {
      var p = DATA.points;
      return '<p><b>Vault Points</b> come off your next order: each point is worth ' + money(+p.POINTS_VALUE_PER_POINT) + ', you can redeem from ' + p.POINTS_MIN_REDEEM_BALANCE + ' points, up to ' + p.POINTS_MAX_DISCOUNT_PERCENT + '% of an order (' + p.POINTS_MAX_PER_ORDER + ' points max). Members earn on every purchase plus double on their birthday and anniversary; uploading an independent lab test earns points for everyone.</p>' +
        tbl(['Plan', 'Price'], DATA.plans.map(function (x) { return [esc(x.name), money(x.price) + (x.mode === 'one_time' ? ' / year' : ' / month') + (x.bonus ? ' · ' + x.bonus + ' bonus pts' : '')]; })) + src('Members & rewards', '/next/members/');
    }
    if (g) {
      var sizes = g.sizes, s = sz && sizes.indexOf(sz) > -1 ? sz : null, offers = g.items.filter(function (i) { return (!s || i.s === s) && (!vs.length || vs.some(function (v) { return v.slug === i.v; })); }).sort(function (a, b) { return mg(a.s) - mg(b.s) || a.p - b.p; });
      if (/cheap|least|lowest|best price|price|cost/.test(t)) offers.sort(function (a, b) { return a.p - b.p; });
      var best = offers[0];
      return '<p><b>' + esc(disp(g.n)) + '</b>' + (s ? ' ' + esc(s) : '') + ': ' + offers.length + ' listing' + (offers.length === 1 ? '' : 's') + (best ? '. Lowest ' + (MEMBER ? 'member ' : '') + 'price: <b>' + money(best.p) + '</b> from ' + esc(V[best.v].name) + ' (' + esc(best.s) + ', ' + (best.wh === 'US' ? 'USA warehouse' : 'international') + ')' : '') + '.</p>' +
        (MEMBER ? tbl(['Vendor', 'Size', 'Member', 'Standard', 'COA'], offers.slice(0, 8).map(function (o) { return ['<a href="/next/vendors/' + o.v + '/">' + esc(V[o.v].name) + '</a>', esc(o.s), money(o.p), money(o.sp), o.coa ? '✓' : '—']; })) : tbl(['Vendor', 'Size', 'Price', 'COA'], offers.slice(0, 8).map(function (o) { return ['<a href="/next/vendors/' + o.v + '/">' + esc(V[o.v].name) + '</a>', esc(o.s), money(o.sp), o.coa ? '✓' : '—']; }))) +
        '<div class="g-chips"><a href="/next/shop/?q=' + encodeURIComponent(g.n) + '">See it in the shop</a></div>';
    }
    if (vs.length) {
      var v1 = vs[0];
      return '<p><b>' + esc(v1.name) + '</b>: COA coverage ' + v1.score + '%, ' + v1.coas + ' COAs on file, ' + ITEMS.filter(function (i) { return i.v === v1.slug; }).length + ' listings, on the vault since ' + when(v1.since) + '.</p>' + src(v1.name + '’s profile', '/next/vendors/' + v1.slug + '/');
    }
    return '<p>I can answer from the vault’s records: vendors, prices, COAs, vault tests, deals, points and your support issues. Try one of these:</p><div class="g-chips"><button type="button" data-gemma-ask="Did Uther upload any new COAs this month?">New COAs from Uther?</button><button type="button" data-gemma-ask="Who sells BPC-157 10mg for the least?">Cheapest BPC-157 10mg</button><button type="button" data-gemma-ask="Which vendors score 85+?">Vendors scoring 85+</button></div>';
  }
  window.RVGemma = { answer: function (q, el) { if (!DATA) return '…'; var h = answer(q); if (el) { setTimeout(function () { el.innerHTML = h; }, 0); } return ''; } };
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-gemma-cart]') && window.__gemmaPlan) { window.__gemmaPlan.lines.forEach(function (l) { var x = cart.find(function (c) { return c.sku === l.o.sku; }); if (x) x.q += l.r.q; else cart.push({ sku: l.o.sku, q: l.r.q }); }); save(); toast('Added to your cart'); }
  });

  /* ---------------- support triage ---------------- */
  function triage(box) {
    var th = $('[data-tr-thread]', box), pick = $('[data-tr-pick]', box), form = $('[data-tr-form]', box), mode = null, step = 0;
    var say = function (cls, html) { var p = document.createElement('div'); p.className = cls; p.innerHTML = html; th.appendChild(p); th.scrollTop = th.scrollHeight; };
    pick.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tr]'); if (!b) return; mode = b.dataset.tr; pick.hidden = true; form.hidden = false; say('g-me', esc(b.textContent.trim()));
      say('g-msg', mode === 'order' ? 'Sorry about that. What’s the order number, and what went wrong?' : mode === 'account' ? 'I can help. What happened with your account or membership?' : 'Tell me what you need and I’ll find the right person.');
      $('input', form).focus();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); var i = $('input', form), v = i.value.trim(); if (!v) return; i.value = ''; say('g-me', esc(v)); step++;
      var t = v.toLowerCase();
      if (mode === 'other') mode = /charg|refund|membership|account|login|password|points/.test(t) ? 'account' : /order|ship|track|vial|kit|package|damag|missing/.test(t) ? 'order' : 'other';
      setTimeout(function () {
        if (mode === 'order') {
          var m = /([a-z]{0,3}-?\d{3,})/i.exec(v);
          say('g-msg', '<div class="g-route"><b>Order support · sent to the vendor</b><span>' + (m ? 'Order <b>' + esc(m[1]) + '</b>: ' : '') + 'I’ve opened a case with the vendor that shipped it, with your items and message attached. They usually reply within a day; you’ll see it here and by email.</span></div><p class="g-note">Preview: nothing is sent.</p>');
        } else if (mode === 'account') {
          say('g-msg', /twice|double/.test(t) ? '<div class="g-route acct"><b>Account support · Research Vault admin</b><span>I can see this needs the team. I’ve flagged the duplicate charge to an admin. Want the extra charge refunded, or an extra month added instead?</span><div class="g-chips"><button type="button" data-tr-x>Refund it</button><button type="button" data-tr-x>Extra month</button></div></div><p class="g-note">Preview: nothing is sent.</p>'
            : '<div class="g-route acct"><b>Account support · Research Vault admin</b><span>Flagged to a Research Vault admin with your account details. Vendors never see account issues.</span></div><p class="g-note">Preview: nothing is sent.</p>');
        } else say('g-msg', 'Got it. I’ve passed this to the Research Vault team. <span class="g-note">Preview: nothing is sent.</span>');
      }, 400);
    });
    th.addEventListener('click', function (e) { if (e.target.closest('[data-tr-x]')) say('g-msg', 'Done: an admin confirms it, usually within a business day. <span class="g-note">Preview: nothing is sent.</span>'); });
  }

  load().then(function () {
    if (!GATED) { $$('[data-shop]').forEach(shop); var b = $('[data-builder]'); if (b) builder(b); }
    var tr = $('[data-triage]'); if (tr) triage(tr);
    var tq = $('[data-t-q]'), tb = $('[data-tests]'); if (tq && tb) tq.addEventListener('input', function () { var t = tq.value.toLowerCase(); $$('tbody tr', tb).forEach(function (r) { r.hidden = t && r.dataset.t.indexOf(t) < 0; }); });
    var sc = NEXT && new URLSearchParams(location.search).get('cart');
    if (sc) {
      var got = 0;
      sc.split(',').forEach(function (p) { var m = /^(.+)\*(\d{1,2})$/.exec(p); if (!m || !ITEMS.some(function (i) { return i.sku === m[1]; })) return;
        var l = cart.find(function (x) { return x.sku === m[1]; }); if (l) l.q = Math.max(l.q, +m[2]); else cart.push({ sku: m[1], q: Math.max(1, +m[2]) }); got++; });
      if (got) { store.set(CK, cart); setTimeout(function () { toast('Loaded ' + got + ' kit line' + (got === 1 ? '' : 's') + ' from a shared cart'); var c = $('#cart'); if (c) { c.classList.add('open'); c.setAttribute('aria-hidden', 'false'); } }, 400); }
      try { var u2 = new URL(location.href); u2.searchParams.delete('cart'); history.replaceState(null, '', u2.pathname + u2.search + u2.hash); } catch (e) { }
    }
    paint(); co(); favPaint();
    if (MEMBER) $$('[data-mp]').forEach(function (el) { var it = ITEMS.find(function (i) { return i.sku === el.dataset.mp; }); if (it) el.textContent = money(it.p); });
    window.RV = { member: MEMBER, acct: ACCT, gated: GATED, DATA: DATA, V: V, ITEMS: ITEMS, GROUPS: GROUPS, plan: plan, add: add, money: money, esc: esc, disp: disp, when: when, mg: mg, store: store, toast: toast, answer: answer,
      addPlan: function (P) { P.lines.forEach(function (l) { var x = cart.find(function (c) { return c.sku === l.o.sku; }); if (x) x.q += l.r.q; else cart.push({ sku: l.o.sku, q: l.r.q }); }); save(); } };
    document.dispatchEvent(new Event('rv-ready'));
  });
})();
