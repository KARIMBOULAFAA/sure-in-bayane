/* SIB sidebar: one navigation drawer shared by every page. */
(function (w) {
  'use strict';
  var d = document, opts = {}, st = { user: false, admin: false }, root, panel, btn;
  function get(k, v) { try { return localStorage.getItem(k) || v; } catch (e) { return v; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var P = {
    home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M21 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
    building: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01"/>',
    grad: '<path d="M22 10 12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5"/>',
    micro: '<path d="M6 18h8M3 22h18M14 22a7 7 0 1 0 0-14h-1M9 14h2M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2zM12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    book: '<path d="M2 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h8z"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    pro: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>'
  };
  function svg(n, cls) { return '<svg class="' + (cls || 'sbx-i') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + '</svg>'; }

  var css = d.createElement('style');
  css.textContent =
    '.sbx-btn{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4);width:40px;height:40px;border-radius:10px;cursor:pointer;font-size:20px;line-height:1;display:inline-grid;place-items:center;flex:none}' +
    '.sbx-btn:hover{background:rgba(255,255,255,.14)}' +
    '#sbx{position:fixed;inset:0;z-index:10000;display:none}#sbx.on{display:block}' +
    '#sbx .sbx-bg{position:absolute;inset:0;background:rgba(3,15,20,.55);opacity:0;transition:opacity .2s}' +
    '#sbx.show .sbx-bg{opacity:1}' +
    '#sbx .sbx-p{position:absolute;top:0;bottom:0;right:0;width:min(86vw,340px);background:#12395a;color:#edf3f8;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .22s ease;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;direction:rtl;box-shadow:-10px 0 40px rgba(0,0,0,.35)}' +
    '#sbx.show .sbx-p{transform:none}' +
    '#sbx .sbx-h{display:flex;align-items:center;gap:12px;padding:18px 18px 16px;background:linear-gradient(180deg,#16466d 0%,#12395a 100%);flex:none}' +
    '#sbx .sbx-logo{width:44px;height:44px;border-radius:12px;background:#367f83;display:grid;place-items:center;color:#ffffff}' +
    '#sbx .sbx-logo svg{width:24px;height:24px}' +
    '#sbx .sbx-t{flex:1;font-size:22px;font-weight:800;letter-spacing:.5px}' +
    '#sbx .sbx-x{background:none;border:0;color:#c3d5e6;width:38px;height:38px;border-radius:10px;cursor:pointer;display:grid;place-items:center}' +
    '#sbx .sbx-x:hover{background:rgba(255,255,255,.1)}#sbx .sbx-x svg{width:20px;height:20px}' +
    '#sbx .sbx-s{flex:1;overflow:auto;padding:4px 18px 24px}' +
    '#sbx .sbx-sep{height:1px;background:#2b5b83;margin:12px 0}' +
    '#sbx .sbx-it{display:flex;align-items:center;gap:14px;width:100%;padding:13px 6px;background:none;border:0;color:inherit;font:inherit;font-size:17px;text-align:start;cursor:pointer;text-decoration:none;border-radius:12px}' +
    '#sbx .sbx-it:hover{background:rgba(255,255,255,.06)}' +
    '#sbx .sbx-it.on{background:rgba(143,208,210,.16);color:#fff;font-weight:700}' +
    '#sbx .sbx-it.on .sbx-i{color:#8fd0d2}' +
    '#sbx .sbx-it[disabled]{opacity:.5;cursor:default}' +
    '#sbx .sbx-i{width:22px;height:22px;flex:none;color:#8fd0d2}' +
    '#sbx .sbx-it span.l{flex:1}' +
    '#sbx .sbx-soon{font-size:11px;background:#2b5b83;border-radius:99px;padding:1px 8px;color:#c3d5e6}' +
    '#sbx .sbx-sec{display:flex;align-items:center;gap:8px;width:100%;padding:13px 6px;background:none;border:0;color:#fff;font:inherit;font-size:18px;font-weight:800;text-align:start;cursor:pointer}' +
    '#sbx .sbx-sec span{flex:1}#sbx .sbx-sec svg{width:20px;height:20px;transition:transform .15s;color:#c3d5e6}' +
    '#sbx .sbx-sec[aria-expanded=false] svg{transform:rotate(90deg)}' +
    '#sbx .sbx-grp[hidden]{display:none}' +
    'html.sbx-docked body{padding-right:260px}html.sbx-docked .sbx-btn,html.sbx-docked #btnMenu{display:none!important}' +
    '#sbx.docked{inset:0 0 0 auto;width:260px}#sbx.docked .sbx-bg,#sbx.docked .sbx-x{display:none}' +
    '#sbx.docked .sbx-p{width:260px;transform:none;box-shadow:none;border-left:1px solid #2b5b83}' +
    '#sbx.docked .sbx-it{font-size:15px;padding:11px 6px}#sbx.docked .sbx-t{font-size:20px}#sbx.docked .sbx-h{padding:14px 16px}' +
    'html[data-theme=dark] #sbx .sbx-p{background:#1a232d}html[data-theme=dark] #sbx .sbx-h{background:#1a232d}html[data-theme=dark] #sbx .sbx-sep{background:#364250}' +
   '@media(prefers-reduced-motion:reduce){#sbx .sbx-p,#sbx .sbx-bg{transition:none}}';
  d.head.appendChild(css);

  function items() {
    var u = st.user, A = st.admin;
    var main = [
      { k: 'home', t: 'الرئيسية', i: 'home', view: 'home' },
      { k: 'search', t: 'البحث العلمي', i: 'search', view: 'search' },
      { k: 'groups', t: 'المجموعات العلمية', i: 'users', href: 'research-groups.html' },
      { k: 'clinical', t: 'الحالات السريرية', i: 'heart', href: 'clinical-cases.html' },
      { k: 'institutions', t: 'المؤسسات', i: 'building', href: 'institutions.html' }
    ];
    if (u) main.push({ k: 'dashboard', t: 'لوحتي', i: 'dash', href: 'dashboard.html' });
    var sec = [
      { k: 'formation', t: 'التعليم والتكوين', i: 'grad', href: 'formation.html' },
      { k: 'people', t: 'البحث والتعاون', i: 'micro', view: 'people' },
      { k: 'events', t: 'المؤتمرات', i: 'cal', href: 'institutions.html?tab=events' },
      { k: 'internship', t: 'التدريب الطبي', i: 'pulse', view: 'internship' },
      { k: 'anatomy', t: 'التشريح', i: 'heart', view: 'anatomy' },
      { k: 'pros', t: 'أطباء SIB الموثقون', i: 'pro', view: 'pros' },
      { k: 'journal', t: 'مجلة SIB', i: 'book', soon: true },
      { k: 'certificates', t: 'الشهادات', i: 'award', view: u ? 'certificates' : 'verify-cert' },
      { k: 'verify-cert', t: 'التحقق من شهادة', i: 'check', view: 'verify-cert' }
    ];
    var bot = [];
    if (u) { bot.push({ k: 'profile', t: 'ملفي الشخصي', i: 'user', view: 'profile' }, { k: 'inbox', t: 'الرسائل', i: 'mail', view: 'inbox' }); }
    if (A) { bot.push({ k: 'admin', t: 'مراجعة الطلبات', i: 'shield', view: 'admin' }, { k: 'cert-admin', t: 'إدارة الشهادات', i: 'award', view: 'cert-admin' }); }
    bot.push({ k: 'settings', t: 'الإعدادات', i: 'sliders', act: 'settings' }, { k: 'about', t: 'المساعدة', i: 'help', view: 'about' });
    if (!u) bot.unshift({ k: 'auth', t: 'تسجيل الدخول', i: 'login', view: 'auth' });
    return { main: main, sec: sec, bot: bot };
  }

  function activeKey() {
    if (typeof opts.active === 'function') return opts.active();
    return opts.active || '';
  }

  function go(it) {
    close();
    if (it.act === 'settings') {
      if (w.SIBSettings && w.SIBSettings.open) w.SIBSettings.open(); else location.href = 'index.html#v=settings';
      return;
    }
    if (it.view) {
      if (opts.go) opts.go(it.view); else location.href = 'index.html#v=' + it.view;
      return;
    }
    if (it.href) location.href = it.href;
  }

  function row(it, act) {
    var b = d.createElement('button');
    b.type = 'button'; b.className = 'sbx-it' + (it.k === act ? ' on' : '');
    b.innerHTML = svg(it.i) + '<span class="l"></span>' + (it.soon ? '<span class="sbx-soon">قريباً</span>' : '');
    b.querySelector('.l').textContent = it.t;
    if (it.soon) b.disabled = true; else b.onclick = function () { go(it); };
    if (it.k === act) b.setAttribute('aria-current', 'page');
    return b;
  }

  function build() {
    var I = items(), act = activeKey();
    panel.replaceChildren();
    var h = d.createElement('div'); h.className = 'sbx-h';
    h.innerHTML = '<div class="sbx-logo">' + svg('pulse') + '</div><div class="sbx-t" translate="no">SIB</div><button class="sbx-x" type="button" aria-label="إغلاق">' + svg('x') + '</button>';
    h.querySelector('.sbx-x').onclick = close;
    var s = d.createElement('nav'); s.className = 'sbx-s'; s.setAttribute('aria-label', 'القائمة الرئيسية');
    var sep = function () { var e = d.createElement('div'); e.className = 'sbx-sep'; return e; };
    I.main.forEach(function (it) { s.appendChild(row(it, act)); });
    s.appendChild(sep());
    var open = get('sib_sbx_sec', '1') === '1';
    var sb = d.createElement('button'); sb.type = 'button'; sb.className = 'sbx-sec'; sb.setAttribute('aria-expanded', String(open));
    sb.innerHTML = '<span>المجالات العلمية</span>' + svg('chev');
    var g = d.createElement('div'); g.className = 'sbx-grp'; g.hidden = !open;
    I.sec.forEach(function (it) { g.appendChild(row(it, act)); });
    sb.onclick = function () { var o = g.hidden; g.hidden = !o; sb.setAttribute('aria-expanded', String(o)); put('sib_sbx_sec', o ? '1' : '0'); };
    s.appendChild(sb); s.appendChild(g); s.appendChild(sep());
    I.bot.forEach(function (it) { s.appendChild(row(it, act)); });
    panel.appendChild(h); panel.appendChild(s);
  }

  function ensure() {
    if (root) return;
    root = d.createElement('div'); root.id = 'sbx'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'القائمة');
    var bg = d.createElement('div'); bg.className = 'sbx-bg'; bg.onclick = close;
    panel = d.createElement('div'); panel.className = 'sbx-p';
    root.appendChild(bg); root.appendChild(panel); d.body.appendChild(root);
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('on')) close(); });
  }

  function refresh() {
    if (!opts.sb) return Promise.resolve();
    return opts.sb.auth.getSession().then(function (r) {
      st.user = !!(r.data && r.data.session);
      if (!st.user) { st.admin = false; return; }
      return opts.sb.rpc('sib_is_admin').then(function (x) { st.admin = x.data === true; }, function () { st.admin = false; });
    }, function () {});
  }

  function open() {
    if (docked) return;
    ensure();
    if (typeof opts.user === 'function') { try { st.user = !!opts.user(); } catch (e) {} }
    if (typeof opts.isAdmin === 'function') { try { st.admin = !!opts.isAdmin(); } catch (e) {} }
    build();
    root.classList.add('on'); d.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { root.classList.add('show'); var f = panel.querySelector('.sbx-it.on') || panel.querySelector('.sbx-it'); if (f) f.focus(); });
    if (opts.sb && !opts.user) refresh().then(function () { if (root.classList.contains('on')) build(); });
  }
  function close() {
    if (!root || docked) return;
    root.classList.remove('show'); d.body.style.overflow = '';
    setTimeout(function () { if (!root.classList.contains('show')) root.classList.remove('on'); }, 220);
    if (btn) btn.focus();
  }

  var docked = false, mq = w.matchMedia ? w.matchMedia('(min-width:1100px)') : null;
  function layout() {
    var want = !!(mq && mq.matches) && !opts.noDock;
    if (want === docked) return;
    docked = want;
    d.documentElement.classList.toggle('sbx-docked', docked);
    if (docked) {
      ensure();
      if (typeof opts.user === 'function') { try { st.user = !!opts.user(); } catch (e) {} }
      if (typeof opts.isAdmin === 'function') { try { st.admin = !!opts.isAdmin(); } catch (e) {} }
      build(); root.classList.add('on', 'show', 'docked'); d.body.style.overflow = '';
    } else if (root) { root.classList.remove('on', 'show', 'docked'); }
  }
  function rebuild() {
    if (!root || !root.classList.contains('on')) return;
    if (typeof opts.user === 'function') { try { st.user = !!opts.user(); } catch (e) {} }
    if (typeof opts.isAdmin === 'function') { try { st.admin = !!opts.isAdmin(); } catch (e) {} }
    build();
  }

  function attach(el) {
    btn = el; el.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); });
    el.setAttribute('aria-haspopup', 'dialog');
  }

  function init(o) {
    opts = o || {};
    if (opts.button) attach(opts.button);
    else if (!opts.noButton) {
      var hd = d.querySelector('header.top') || d.querySelector('header');
      if (hd) { var b = d.createElement('button'); b.type = 'button'; b.className = 'sbx-btn'; b.setAttribute('aria-label', 'القائمة'); b.innerHTML = '&#9776;'; hd.insertBefore(b, hd.firstChild); attach(b); }
    }
    if (opts.sb && !opts.user) refresh().then(rebuild);
    setTimeout(layout, 0);
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', layout); else mq.addListener(layout); }
  }

  w.SIBSidebar = { init: init, open: open, close: close, attach: attach, rebuild: rebuild };
})(window);
