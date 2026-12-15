/* SIB settings: account, security, language, appearance */
(function (w) {
  'use strict';
  var d = document, sb, opts = {};
  function get(k, def) { try { return localStorage.getItem(k) || def; } catch (e) { return def; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var theme = get('sib_theme', 'auto'), lang = get('sib_lang', 'ar');
  function applyTheme() {
    var h = new Date().getHours();
    var dark = theme === 'dark' || (theme === 'auto' && (h >= 19 || h < 7));
    d.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
  var css = d.createElement('style');
  css.textContent =
    'html[data-theme=dark]{color-scheme:dark;--paper:#0f1b21;--soft:#172a32;--line:#2b444e;--muted:#9db5bd;--ink:#e3eff2;--navy:#bfe3ea;--warn:#f0bd5a}' +
    'html[data-theme=dark] header{background:#082a35}' +
    'html[data-theme=dark] input,html[data-theme=dark] select,html[data-theme=dark] textarea,html[data-theme=dark] .menu{background:var(--soft);color:var(--ink)}' +
    '#sibSet{position:fixed;inset:0;z-index:9999;overflow:auto;background:var(--paper,#fff);color:var(--ink,#0f2e3d);padding:16px}' +
    '#sibSet .in{max-width:520px;margin:auto}#sibSet h3{margin:24px 0 8px}' +
    '#sibSet input,#sibSet select,#sibSet button{width:100%;box-sizing:border-box;padding:11px;margin:4px 0;border:1px solid var(--line,#ccc);border-radius:8px;font:inherit}' +
    '#sibSet button{cursor:pointer}';
  d.head.appendChild(css);
  applyTheme();
  setInterval(applyTheme, 60000);
  d.addEventListener('visibilitychange', applyTheme);

  var T = {
    ar: ['الإعدادات','إغلاق','الحساب','تعديل ملفي الشخصي','الأمان','إيميل جديد','تبديل الإيميل','كلمة سر جديدة (8 حروف على الأقل)','تأكيد كلمة السر','تبديل كلمة السر','الخروج من جميع الأجهزة','اللغة','المظهر','تلقائي (غامق من 19:00 حتى 07:00)','فاتح','غامق','تم','شوف الإيميل باش تأكد التبديل','كلمة السر قصيرة أو ما متطابقاش','سجل الدخول باش تشوف الحساب والأمان','ترجمة باقي صفحات السيت جاية من بعد','أكد الخروج'],
    fr: ['Paramètres','Fermer','Compte','Modifier mon profil','Sécurité','Nouvel e-mail','Changer l’e-mail','Nouveau mot de passe (8 caractères min.)','Confirmer le mot de passe','Changer le mot de passe','Se déconnecter de tous les appareils','Langue','Apparence','Automatique (sombre de 19h à 7h)','Clair','Sombre','C’est fait','Consultez vos e-mails pour confirmer','Mot de passe trop court ou différent','Connectez-vous pour voir le compte et la sécurité','La traduction du reste du site viendra ensuite','Confirmer la déconnexion'],
    en: ['Settings','Close','Account','Edit my profile','Security','New email','Change email','New password (8 characters min.)','Confirm password','Change password','Sign out of all devices','Language','Appearance','Automatic (dark from 19:00 to 07:00)','Light','Dark','Done','Check your email to confirm','Password too short or not matching','Sign in to see account and security','Translation of the rest of the site comes later','Confirm sign out']
  };
  function el(tag, text, parent, props) {
    var e = d.createElement(tag);
    if (text) e.textContent = text;
    Object.assign(e, props || {});
    if (parent) parent.appendChild(e);
    return e;
  }
  function select(parent, items, value, onChange) {
    var s = el('select', '', parent);
    items.forEach(function (i) { el('option', i[1], s, { value: i[0] }); });
    s.value = value;
    s.onchange = function () { onChange(s.value); };
    return s;
  }
  function close() { var o = d.getElementById('sibSet'); if (o) o.remove(); }

  async function open() {
    close();
    var t = T[lang] || T.ar;
    var box = el('div', '', d.body, { id: 'sibSet', dir: lang === 'ar' ? 'rtl' : 'ltr', lang: lang });
    var p = el('div', '', box, { className: 'in' });
    el('button', t[1], p, { type: 'button', onclick: close });
    el('h2', t[0], p);
    var msg = el('p', '', p);
    msg.setAttribute('role', 'status');
    var account = el('div', '', p);
    el('h3', t[11], p);
    select(p, [['ar','العربية'],['fr','Français'],['en','English']], lang, function (v) { lang = v; put('sib_lang', v); open(); });
    el('p', t[20], p);
    el('h3', t[12], p);
    select(p, [['auto',t[13]],['light',t[14]],['dark',t[15]]], theme, function (v) { theme = v; put('sib_theme', v); applyTheme(); });

    var user = null;
    try { user = (await sb.auth.getSession()).data.session.user; } catch (e) {}
    if (!user) { el('p', t[19], account); return; }
    function say(r, ok) { msg.textContent = r.error ? r.error.message : ok; box.scrollTop = 0; }

    el('h3', t[2], account);
    el('p', user.email, account, { dir: 'ltr' });
    if (opts.openProfile) el('button', t[3], account, { type: 'button', onclick: function () { close(); opts.openProfile(); } });
    el('h3', t[4], account);
    var mail = el('input', '', account, { type: 'email', placeholder: t[5], autocomplete: 'email' });
    el('button', t[6], account, { type: 'button', onclick: async function () {
      if (!mail.value.trim() || !mail.checkValidity()) { mail.focus(); return; }
      say(await sb.auth.updateUser({ email: mail.value.trim() }), t[17]);
    } });
    var p1 = el('input', '', account, { type: 'password', placeholder: t[7], autocomplete: 'new-password' });
    var p2 = el('input', '', account, { type: 'password', placeholder: t[8], autocomplete: 'new-password' });
    el('button', t[9], account, { type: 'button', onclick: async function () {
      if (p1.value.length < 8 || p1.value !== p2.value) { msg.textContent = t[18]; box.scrollTop = 0; return; }
      var r = await sb.auth.updateUser({ password: p1.value });
      if (!r.error) p1.value = p2.value = '';
      say(r, t[16]);
    } });
    var out = el('button', t[10], account, { type: 'button', onclick: async function () {
      if (out.dataset.sure !== '1') { out.dataset.sure = '1'; out.textContent = t[21]; return; }
      var r = await sb.auth.signOut({ scope: 'global' });
      if (r.error) say(r); else location.reload();
    } });
  }
  w.SIBSettings = { init: function (client, o) { sb = client; opts = o || {}; }, open: open };
})(window);
