/* SIB settings v2: list of sections, each opens its own page */
(function (w) {
  'use strict';
  var d = document, sb, opts = {}, stack = [];
  function get(k, v) { try { return localStorage.getItem(k) || v; } catch (e) { return v; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var theme = get('sib_theme', 'auto'), lang = get('sib_lang', 'ar'), size = get('sib_size', '100');
  function apply() {
    var h = new Date().getHours();
    var dark = theme === 'dark' || (theme === 'auto' && (h >= 19 || h < 7));
    d.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    d.documentElement.style.zoom = size === '100' ? '' : String(size / 100);
  }
  apply(); setInterval(apply, 60000); d.addEventListener('visibilitychange', apply);

  var css = d.createElement('style');
  css.textContent =
    'html[data-theme=dark]{color-scheme:dark;--paper:#0f1b21;--soft:#172a32;--line:#2b444e;--muted:#9db5bd;--ink:#e3eff2;--navy:#bfe3ea;--warn:#f0bd5a}' +
    'html[data-theme=dark] header{background:#082a35}' +
    'html[data-theme=dark] input,html[data-theme=dark] select,html[data-theme=dark] textarea,html[data-theme=dark] .menu{background:var(--soft);color:var(--ink)}' +
    '#sibSet{position:fixed;inset:0;z-index:9999;overflow:auto;background:var(--paper,#fff);color:var(--ink,#0f2e3d);font-family:var(--display,system-ui),sans-serif}' +
    '#sibSet .bar{position:sticky;top:0;display:flex;align-items:center;gap:8px;padding:10px 12px;background:var(--navy-bar,#0b3b4a);color:#fff;z-index:2}' +
    'html[data-theme=dark] #sibSet .bar{background:#082a35}' +
    '#sibSet .bar b{flex:1;font-size:18px}#sibSet .bar button{background:none;border:0;color:#fff;width:40px;height:40px;border-radius:50%;cursor:pointer}' +
    '#sibSet .bar button:hover{background:rgba(255,255,255,.15)}' +
    '#sibSet .wrap{max-width:560px;margin:auto;padding:14px 14px 40px}' +
    '#sibSet .card{background:var(--soft,#eef7f6);border:1px solid var(--line,#d3e3e6);border-radius:16px;overflow:hidden;margin-bottom:14px}' +
    '#sibSet .row{display:flex;align-items:center;gap:14px;width:100%;padding:13px 14px;border:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}' +
    '#sibSet .row+.row{border-top:1px solid var(--line,#d3e3e6)}#sibSet .row:hover{background:rgba(14,124,134,.08)}' +
    '#sibSet .ic{flex:none;width:38px;height:38px;border-radius:11px;display:grid;place-items:center;color:#fff}' +
    '#sibSet .tx{flex:1;min-width:0}#sibSet .tx b{display:block;font-size:16px}#sibSet .tx small{color:var(--muted,#546d79);font-size:13px}' +
    '#sibSet .chev{opacity:.5}[dir=rtl] #sibSet .chev,#sibSet[dir=rtl] .chev,#sibSet[dir=rtl] .back{transform:scaleX(-1)}' +
    '#sibSet h4{margin:18px 6px 8px;font-size:14px;color:var(--teal,#0e7c86)}' +
    '#sibSet .note{margin:0 6px 14px;font-size:13px;color:var(--muted,#546d79)}' +
    '#sibSet input{display:block;width:100%;box-sizing:border-box;padding:13px;margin:0;border:0;border-top:1px solid var(--line,#d3e3e6);background:transparent;color:inherit;font:inherit}' +
    '#sibSet input:first-child{border-top:0}' +
    '#sibSet .btn{display:block;width:100%;box-sizing:border-box;padding:13px;border:0;border-radius:12px;background:var(--teal,#0e7c86);color:#fff;font:inherit;font-weight:600;cursor:pointer;margin-bottom:14px}' +
    '#sibSet .red{color:#d6453d}#sibSet .dot{width:20px;height:20px;border-radius:50%;border:2px solid var(--muted,#546d79);flex:none}' +
    '#sibSet .on .dot{border:6px solid var(--teal,#0e7c86)}' +
    '#sibSet .toast{position:sticky;top:60px;margin:0 0 12px;padding:11px 14px;border-radius:12px;background:var(--navy,#0b3b4a);color:#fff;z-index:3}' +
    '#sibSet .who{display:flex;align-items:center;gap:14px;padding:6px 6px 18px}#sibSet .who img,#sibSet .who i{width:64px;height:64px;border-radius:50%;object-fit:cover;background:var(--teal,#0e7c86);color:#fff;display:grid;place-items:center;font:700 26px var(--display,sans-serif);font-style:normal}' +
    '#sibSet button:focus-visible,#sibSet input:focus-visible{outline:2px solid var(--teal,#0e7c86);outline-offset:-2px}';
  d.head.appendChild(css);

  var L = {
    ar: { title:'الإعدادات', close:'إغلاق', back:'رجوع', account:'الحساب', accountS:'الإيميل، الملف الشخصي', sec:'الخصوصية والأمان', secS:'كلمة السر، الإيميل، الأجهزة', look:'المظهر', lookS:'غامق وفاتح، حجم العرض', lang:'اللغة', langS:'العربية · Français · English', msgs:'الرسائل', msgsS:'المحادثات والمكالمات', about:'حول السيت وشروط الاستعمال', aboutS:'المعلومات والخصوصية', out:'تسجيل الخروج',
      email:'الإيميل', editProfile:'تعديل ملفي الشخصي', newEmail:'إيميل جديد', changeEmail:'تبديل الإيميل', pass:'كلمة السر', newPass:'كلمة سر جديدة (8 حروف على الأقل)', confPass:'أكد كلمة السر', changePass:'تبديل كلمة السر', allOut:'الخروج من جميع الأجهزة', allOutS:'غادي يتسد حسابك فكل التيليفونات والمتصفحات', sure:'اضغط مرة أخرى للتأكيد',
      theme:'السمة', auto:'تلقائي', autoS:'غامق من 19:00 حتى 07:00', light:'فاتح', dark:'غامق', size:'حجم العرض', small:'صغير', normal:'عادي', large:'كبير', langNote:'كتبدل لغة الإعدادات دابا. ترجمة باقي السيت جاية من بعد. وإلا بغيتي، استعمل ترجمة المتصفح.',
      done:'تم', mailSent:'شوف الإيميل باش تأكد التبديل', bad:'كلمة السر قصيرة أو ما متطابقاش', signin:'سجل الدخول باش تشوف الإعدادات', needLogin:'الحساب والأمان كيحتاجو تسجيل الدخول' },
    fr: { title:'Paramètres', close:'Fermer', back:'Retour', account:'Compte', accountS:'E-mail, profil', sec:'Confidentialité et sécurité', secS:'Mot de passe, e-mail, appareils', look:'Apparence', lookS:'Sombre ou clair, taille', lang:'Langue', langS:'العربية · Français · English', msgs:'Messages', msgsS:'Discussions et appels', about:'À propos et conditions', aboutS:'Informations et confidentialité', out:'Se déconnecter',
      email:'E-mail', editProfile:'Modifier mon profil', newEmail:'Nouvel e-mail', changeEmail:'Changer l’e-mail', pass:'Mot de passe', newPass:'Nouveau mot de passe (8 caractères min.)', confPass:'Confirmer le mot de passe', changePass:'Changer le mot de passe', allOut:'Déconnexion de tous les appareils', allOutS:'Votre compte sera fermé sur tous les téléphones et navigateurs', sure:'Appuyez encore pour confirmer',
      theme:'Thème', auto:'Automatique', autoS:'Sombre de 19h à 7h', light:'Clair', dark:'Sombre', size:'Taille d’affichage', small:'Petit', normal:'Normal', large:'Grand', langNote:'Seuls les paramètres changent de langue pour l’instant. Le reste du site suivra. Vous pouvez utiliser la traduction du navigateur.',
      done:'Fait', mailSent:'Consultez vos e-mails pour confirmer', bad:'Mot de passe trop court ou différent', signin:'Connectez-vous pour voir les paramètres', needLogin:'Le compte et la sécurité demandent une connexion' },
    en: { title:'Settings', close:'Close', back:'Back', account:'Account', accountS:'Email, profile', sec:'Privacy & security', secS:'Password, email, devices', look:'Appearance', lookS:'Dark or light, display size', lang:'Language', langS:'العربية · Français · English', msgs:'Messages', msgsS:'Chats and calls', about:'About and terms', aboutS:'Information and privacy', out:'Sign out',
      email:'Email', editProfile:'Edit my profile', newEmail:'New email', changeEmail:'Change email', pass:'Password', newPass:'New password (8 characters min.)', confPass:'Confirm password', changePass:'Change password', allOut:'Sign out of all devices', allOutS:'Closes your account on every phone and browser', sure:'Tap again to confirm',
      theme:'Theme', auto:'Automatic', autoS:'Dark from 19:00 to 07:00', light:'Light', dark:'Dark', size:'Display size', small:'Small', normal:'Normal', large:'Large', langNote:'Only settings change language for now. The rest of the site comes later. You can use your browser’s translation.',
      done:'Done', mailSent:'Check your email to confirm', bad:'Password too short or not matching', signin:'Sign in to see settings', needLogin:'Account and security need you to be signed in' }
  };
  function t(k) { return (L[lang] || L.ar)[k]; }
  var P = { account:'M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-4 0-7 2-7 4v2h14v-2c0-2-3-4-7-4z', sec:'M12 2l8 3v6c0 5-3.5 9-8 11-4.500-2-8-6-8-11V5l8-3z', look:'M12 3a9 9 0 100 18c1.500 0 2-1 2-2 0-1.500-1-1.500-1-3 0-1 1-2 2-2h2a4 4 0 004-4c0-4-4-7-9-7z', lang:'M12 3a9 9 0 100 18 9 9 0 000-18zm0 0c-3 3-3 15 0 18m0-18c3 3 3 15 0 18M3 12h18', msgs:'M4 4h16v12H8l-4 4V4z', about:'M12 3a9 9 0 100 18 9 9 0 000-18zm0 8v6m0-9v1', out:'M9 4H5v16h4m5-4l4-4-4-4m4 4H9' };
  var C = { account:'#1e88e5', sec:'#43a047', look:'#8e5bd1', lang:'#ec8a1d', msgs:'#0e7c86', about:'#546d79', out:'#d6453d' };
  function icon(n) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + P[n] + '"/></svg>'; }
  var CHEV = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>';
  var BACK = '<svg class="back" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"><path d="M19 12H5m6-6l-6 6 6 6"/></svg>';

  function el(tag, parent, o) { var e = d.createElement(tag); if (o) Object.keys(o).forEach(function (k) { if (k === 'html') e.innerHTML = o[k]; else if (k === 'text') e.textContent = o[k]; else e[k] = o[k]; }); if (parent) parent.appendChild(e); return e; }
  function row(parent, o) {
    var b = el('button', parent, { type: 'button', className: 'row' + (o.on ? ' on' : '') });
    if (o.ic) el('span', b, { className: 'ic', html: icon(o.ic) }).style.background = C[o.ic];
    if (o.radio) el('span', b, { className: 'dot' });
    var x = el('span', b, { className: 'tx' }); el('b', x, { text: o.title }); if (o.sub) el('small', x, { text: o.sub });
    if (o.chev) b.insertAdjacentHTML('beforeend', CHEV);
    if (o.red) b.classList.add('red');
    b.onclick = o.fn; return b;
  }
  var root, sbody, ttl, toastEl;
  function toast(m) { if (toastEl) toastEl.remove(); toastEl = el('div', null, { className: 'toast', text: m }); toastEl.setAttribute('role', 'status'); sbody.prepend(toastEl); root.scrollTop = 0; }
  function close() { if (root) root.remove(); root = null; stack = []; }
  function go(v) { stack.push(v); draw(); }
  function back() { if (stack.length > 1) { stack.pop(); draw(); } else close(); }
  async function user() { try { return (await sb.auth.getSession()).data.session.user; } catch (e) { return null; } }

  var V = {
    home: async function (p) {
      var u = await user(), me = (opts.getMe && opts.getMe()) || {};
      var name = me.full_name || (u && u.email) || '';
      if (u) { var w1 = el('div', p, { className: 'who' }); me.avatar_url ? el('img', w1, { src: me.avatar_url, alt: '' }) : el('i', w1, { text: (name[0] || '?').toUpperCase() }); var tx = el('div', w1); el('b', tx, { text: name }); el('div', tx, { text: u.email }).style.cssText = 'font-size:13px;color:var(--muted)'; }
      var c = el('div', p, { className: 'card' });
      row(c, { ic: 'account', title: t('account'), sub: t('accountS'), chev: 1, fn: function () { go('account'); } });
      row(c, { ic: 'sec', title: t('sec'), sub: t('secS'), chev: 1, fn: function () { go('security'); } });
      var c2 = el('div', p, { className: 'card' });
      row(c2, { ic: 'look', title: t('look'), sub: t('lookS'), chev: 1, fn: function () { go('look'); } });
      row(c2, { ic: 'lang', title: t('lang'), sub: t('langS'), chev: 1, fn: function () { go('lang'); } });
      var c3 = el('div', p, { className: 'card' });
      if (u && opts.openInbox) row(c3, { ic: 'msgs', title: t('msgs'), sub: t('msgsS'), chev: 1, fn: function () { close(); opts.openInbox(); } });
      if (opts.openAbout) row(c3, { ic: 'about', title: t('about'), sub: t('aboutS'), chev: 1, fn: function () { close(); opts.openAbout(); } });
      if (u) { var c4 = el('div', p, { className: 'card' }); row(c4, { ic: 'out', title: t('out'), red: 1, fn: async function () { await sb.auth.signOut(); close(); if (opts.afterSignOut) opts.afterSignOut(); } }); }
    },
    account: async function (p) {
      var u = await user(); if (!u) { el('p', p, { className: 'note', text: t('needLogin') }); return; }
      var c = el('div', p, { className: 'card' }); var r = row(c, { title: t('email'), sub: u.email }); r.style.cursor = 'default'; r.querySelector('small').dir = 'ltr';
      if (opts.openProfile) row(c, { title: t('editProfile'), chev: 1, fn: function () { close(); opts.openProfile(); } });
    },
    security: async function (p) {
      var u = await user(); if (!u) { el('p', p, { className: 'note', text: t('needLogin') }); return; }
      el('h4', p, { text: t('email') });
      var c = el('div', p, { className: 'card' }); var m = el('input', c, { type: 'email', placeholder: t('newEmail'), autocomplete: 'email' });
      el('button', p, { type: 'button', className: 'btn', text: t('changeEmail'), onclick: async function () {
        if (!m.value.trim() || !m.checkValidity()) { m.focus(); return; }
        var r = await sb.auth.updateUser({ email: m.value.trim() }); toast(r.error ? r.error.message : t('mailSent')); } });
      el('h4', p, { text: t('pass') });
      var c2 = el('div', p, { className: 'card' });
      var a = el('input', c2, { type: 'password', placeholder: t('newPass'), autocomplete: 'new-password' });
      var b = el('input', c2, { type: 'password', placeholder: t('confPass'), autocomplete: 'new-password' });
      el('button', p, { type: 'button', className: 'btn', text: t('changePass'), onclick: async function () {
        if (a.value.length < 8 || a.value !== b.value) { toast(t('bad')); return; }
        var r = await sb.auth.updateUser({ password: a.value }); if (!r.error) a.value = b.value = ''; toast(r.error ? r.error.message : t('done')); } });
      var c3 = el('div', p, { className: 'card' });
      var o = row(c3, { title: t('allOut'), sub: t('allOutS'), red: 1, fn: async function () {
        if (o.dataset.s !== '1') { o.dataset.s = '1'; o.querySelector('small').textContent = t('sure'); return; }
        var r = await sb.auth.signOut({ scope: 'global' }); if (r.error) toast(r.error.message); else location.reload(); } });
    },
    look: function (p) {
      el('h4', p, { text: t('theme') });
      var c = el('div', p, { className: 'card' });
      [['auto', t('auto'), t('autoS')], ['light', t('light')], ['dark', t('dark')]].forEach(function (i) { row(c, { radio: 1, on: theme === i[0], title: i[1], sub: i[2], fn: function () { theme = i[0]; put('sib_theme', theme); apply(); draw(); } }); });
      el('h4', p, { text: t('size') });
      var c2 = el('div', p, { className: 'card' });
      [['90', t('small')], ['100', t('normal')], ['110', t('large')]].forEach(function (i) { row(c2, { radio: 1, on: size === i[0], title: i[1], fn: function () { size = i[0]; put('sib_size', size); apply(); draw(); } }); });
    },
    lang: function (p) {
      var c = el('div', p, { className: 'card' });
      [['ar', 'العربية', 'Arabic'], ['fr', 'Français', 'French'], ['en', 'English', 'English']].forEach(function (i) { row(c, { radio: 1, on: lang === i[0], title: i[1], sub: i[2], fn: function () { lang = i[0]; put('sib_lang', lang); draw(); } }); });
      el('p', p, { className: 'note', text: t('langNote') });
    }
  };
  var titles = { home: 'title', account: 'account', security: 'sec', look: 'look', lang: 'lang' };
  async function draw() {
    var v = stack[stack.length - 1];
    root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr'); root.setAttribute('lang', lang);
    root.replaceChildren();
    var bar = el('div', root, { className: 'bar' });
    el('button', bar, { type: 'button', html: BACK, onclick: back }).setAttribute('aria-label', t('back'));
    el('b', bar, { text: t(titles[v]) });
    sbody = el('div', root, { className: 'wrap' }); toastEl = null;
    await V[v](sbody);
  }
  function open(view) {
    close();
    root = el('div', d.body, { id: 'sibSet' });
    root.setAttribute('translate', 'no'); root.className = 'notranslate';
    stack = ['home']; if (view && V[view]) stack.push(view);
    draw();
  }
  w.SIBSettings = { init: function (c, o) { sb = c; opts = o || {}; }, open: open };
})(window);
