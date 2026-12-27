/* SIB settings v3: sections list + content panel (two panes on wide screens) */
(function (w) {
  'use strict';
  var d = document, sb, opts = {}, cur = null, root, panel, listEl, toastEl, ME = null, U = null;
  function get(k, v) { try { return localStorage.getItem(k) || v; } catch (e) { return v; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var theme = get('sib_theme', 'auto'), lang = get('sib_lang', 'ar'), size = get('sib_size', '100');
  function apply() {
    var h = new Date().getHours(), dk = theme === 'dark' || (theme === 'auto' && (h >= 19 || h < 7));
    d.documentElement.setAttribute('data-theme', dk ? 'dark' : 'light');
    d.documentElement.style.zoom = size === '100' ? '' : String(size / 100);
  }
  apply(); setInterval(apply, 60000); d.addEventListener('visibilitychange', apply);
  var css = d.createElement('style');
  css.textContent =
    'html[data-theme=dark]{color-scheme:dark;--paper:#1f262e;--soft:#27303a;--line:#364250;--muted:#9fb0c0;--ink:#dce3ea;--navy:#bcd6ec;--warn:#d7b573}' +
    'html[data-theme=dark] header{background:#1f262e}' +
    'html[data-theme=dark] input,html[data-theme=dark] select,html[data-theme=dark] textarea,html[data-theme=dark] .menu{background:var(--soft);color:var(--ink)}' +
    '#sibSet{position:fixed;inset:0;z-index:9999;overflow:auto;background:var(--soft,#f5f7fa);color:var(--ink,#16466d);font-family:var(--display,system-ui),sans-serif}' +
    '#sibSet .bar{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:8px;padding:10px 14px;background:#16466d;color:#fff}' +
    '#sibSet .bar b{flex:1;font-size:19px}#sibSet .bar button{background:none;border:0;color:#fff;width:40px;height:40px;border-radius:50%;cursor:pointer}' +
    '#sibSet .bar button:hover{background:rgba(255,255,255,.15)}' +
    '#sibSet .shell{max-width:1040px;margin:auto;padding:14px;display:grid;gap:14px;grid-template-columns:1fr}' +
    '#sibSet .side,#sibSet .main{background:var(--paper,#fcfdfe);border:1px solid var(--line,#d5dee8);border-radius:16px;overflow:hidden}' +
    '#sibSet .main{padding:18px 18px 8px}#sibSet .main h2{margin:0 0 4px;font-size:22px;color:var(--navy,#16466d)}' +
    '#sibSet .sub{margin:0 0 16px;color:var(--muted,#526477);font-size:14px}' +
    '#sibSet .it{display:flex;align-items:center;gap:12px;width:100%;padding:13px 14px;border:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer;border-inline-start:4px solid transparent}' +
    '#sibSet .it+.it{border-top:1px solid var(--line,#d5dee8)}#sibSet .it:hover{background:rgba(14,124,134,.07)}' +
    '#sibSet .it.on{background:rgba(14,124,134,.12);border-inline-start-color:#16466d}#sibSet .it[disabled]{opacity:.55;cursor:default}' +
    '#sibSet .ic{flex:none;width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:#16466d;color:#fff}' +
    '#sibSet .tx{flex:1;min-width:0}#sibSet .tx b{display:block;font-size:15px}#sibSet .tx small{display:block;color:var(--muted,#526477);font-size:12.500px;line-height:1.4}' +
    '#sibSet .tag{font-size:11px;padding:2px 8px;border-radius:99px;background:var(--line,#e9eef4);color:var(--muted)}' +
    '#sibSet .fld{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--line,#d5dee8);font-size:15px}' +
    '#sibSet .fld span:first-child{color:var(--muted,#526477)}#sibSet .fld span:last-child{text-align:end;word-break:break-word}' +
    '#sibSet input[type=password],#sibSet input[type=email]{display:block;width:100%;box-sizing:border-box;padding:12px;margin:0 0 10px;border:1px solid var(--line,#d5dee8);border-radius:10px;background:var(--paper,#fcfdfe);color:inherit;font:inherit}' +
    '#sibSet .btn{display:inline-block;padding:11px 18px;margin:4px 0 14px;border:0;border-radius:10px;background:#16466d;color:#fff;font:inherit;font-weight:600;cursor:pointer}' +
    '#sibSet .btn.ghost{background:none;border:1px solid #16466d;color:#16466d}#sibSet .btn.red{background:#ca5049}' +
    '#sibSet h4{margin:20px 0 6px;font-size:14px;color:#16466d}' +
    '#sibSet .tg{display:flex;align-items:center;gap:12px;width:100%;padding:12px 0;border:0;border-top:1px solid var(--line,#d5dee8);background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}' +
    '#sibSet .sw{flex:none;width:44px;height:26px;border-radius:99px;background:var(--line,#d5dee8);position:relative;transition:background .15s}' +
    '#sibSet .sw:after{content:"";position:absolute;top:3px;inset-inline-start:3px;width:20px;height:20px;border-radius:50%;background:#fcfdfe;transition:inset-inline-start .15s}' +
    '#sibSet .tg[aria-checked=true] .sw{background:#16466d}#sibSet .tg[aria-checked=true] .sw:after{inset-inline-start:21px}' +
    '#sibSet .rd{display:flex;align-items:center;gap:12px;width:100%;padding:12px 0;border:0;border-top:1px solid var(--line,#d5dee8);background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}' +
    '#sibSet .rd i{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--muted,#367f83)}#sibSet .rd.on i{border:6px solid #16466d}' +
    '#sibSet .toast{position:sticky;top:60px;z-index:4;margin:0 0 12px;padding:11px 14px;border-radius:12px;background:#16466d;color:#fff}' +
    '#sibSet .av{width:72px;height:72px;border-radius:50%;object-fit:cover;background:#16466d;color:#fff;display:grid;place-items:center;font:700 28px var(--display,sans-serif)}' +
    '#sibSet .only-m{display:inline}#sibSet .back{transform:none}#sibSet[dir=rtl] .back{transform:scaleX(-1)}' +
    '#sibSet button:focus-visible,#sibSet input:focus-visible{outline:2px solid #16466d;outline-offset:2px}' +
    '@media(min-width:820px){#sibSet .shell{grid-template-columns:330px 1fr;align-items:start}#sibSet .only-m{display:none}}' +
    '@media(max-width:819px){#sibSet.pick .main{display:none}#sibSet:not(.pick) .side{display:none}}';
  d.head.appendChild(css);

  var S = {
    title:'الإعدادات|Paramètres|Settings', back:'رجوع|Retour|Back', close:'إغلاق|Fermer|Close', soon:'قريباً|Bientôt|Soon', done:'تم|Fait|Done',
    account:'الحساب|Compte|Account', accountS:'الاسم، اسم المستخدم، رقم SIB، الإيميل|Nom, identifiant, numéro SIB, e-mail|Name, username, SIB number, email',
    prof:'الملف المهني|Profil professionnel|Professional profile', profS:'المهنة، التخصص، الجامعة، ORCID|Profession, spécialité, université, ORCID|Profession, specialty, university, ORCID',
    sec:'الخصوصية والأمان|Confidentialité et sécurité|Privacy & security', secS:'كلمة السر، الإيميل، من يشوف ملفي|Mot de passe, e-mail, visibilité du profil|Password, email, who sees my profile',
    notif:'الإشعارات|Notifications|Notifications', notifS:'الرسائل، الدعوات، الشهادات|Messages, invitations, certificats|Messages, invitations, certificates',
    subs:'الاشتراكات والفواتير|Abonnements et factures|Subscriptions & invoices', subsS:'اشتراك SIB، الاعتماد، المدفوعات|Abonnement SIB, accréditation, paiements|SIB subscription, accreditation, payments',
    langr:'اللغة والمنطقة|Langue et région|Language & region', langrS:'العربية، Français، English|العربية, Français, English|العربية, Français, English',
    look:'المظهر|Apparence|Appearance', lookS:'الوضع الليلي والنهاري، حجم العرض|Mode sombre ou clair, taille|Dark or light mode, display size',
    comm:'التواصل|Communication|Communication', commS:'الرسائل والتعاون|Messages et collaboration|Messages and collaboration',
    groups:'المجموعات|Groupes|Groups', groupsS:'إعدادات المجموعات والدعوات|Paramètres des groupes et invitations|Group settings and invitations',
    certs:'الشهادات والوثائق|Certificats et documents|Certificates & documents', certsS:'التحقق من الشهادات وأرقامها|Vérification et numéros|Verify certificates and their numbers',
    data:'البيانات والحساب|Données et compte|Data & account', dataS:'تنزيل بياناتك، تسجيل الخروج|Télécharger vos données, déconnexion|Download your data, sign out',
    help:'المساعدة والدعم|Aide et assistance|Help & support', helpS:'حول السيت وشروط الاستعمال|À propos et conditions|About and terms',
    admin:'إدارة SIB|Administration SIB|SIB admin', adminS:'طلبات التحقق، الشهادات|Demandes de vérification, certificats|Verification requests, certificates',
    login:'سجل الدخول باش تشوف هاد القسم|Connectez-vous pour voir cette section|Sign in to see this section',
    email:'الإيميل|E-mail|Email', name:'الاسم|Nom|Name', user:'اسم المستخدم|Identifiant|Username', sib:'رقم SIB|Numéro SIB|SIB number',
    editProf:'تعديل الملف الشخصي|Modifier le profil|Edit profile', role:'الصفة|Statut|Role', level:'المستوى|Niveau|Level', spec:'التخصص|Spécialité|Specialty', uni:'الجامعة|Université|University', fac:'الكلية|Faculté|Faculty', place:'الدولة والمدينة|Pays et ville|Country and city',
    empty:'غير محدد|Non renseigné|Not set',
    privacy:'الخصوصية|Confidentialité|Privacy', pDir:'أظهر في دليل الباحثين|Apparaître dans l’annuaire|Show me in the researchers directory', pCollab:'منفتح على التعاون فالأبحاث|Ouvert à la collaboration|Open to research collaboration', pSib:'أظهر رقم SIB للعموم|Afficher mon numéro SIB|Show my SIB number publicly',
    newEmail:'إيميل جديد|Nouvel e-mail|New email', chEmail:'تبديل الإيميل|Changer l’e-mail|Change email', mailSent:'شوف الإيميل باش تأكد التبديل|Consultez vos e-mails pour confirmer|Check your email to confirm',
    pass:'كلمة السر|Mot de passe|Password', newPass:'كلمة سر جديدة (8 حروف على الأقل)|Nouveau mot de passe (8 car. min.)|New password (8 characters min.)', conf:'أكد كلمة السر|Confirmer|Confirm password', chPass:'تبديل كلمة السر|Changer le mot de passe|Change password', bad:'كلمة السر قصيرة أو ما متطابقاش|Mot de passe trop court ou différent|Password too short or not matching',
    allOut:'الخروج من جميع الأجهزة|Déconnexion de tous les appareils|Sign out of all devices', sure:'اضغط مرة أخرى للتأكيد|Appuyez encore pour confirmer|Tap again to confirm',
    soonTxt:'هاد القسم كيتبنى فالمرحلة الجاية.|Cette section arrive prochainement.|This section is coming next.',
    theme:'السمة|Thème|Theme', auto:'تلقائي|Automatique|Automatic', autoS:'غامق من 19:00 حتى 07:00|Sombre de 19h à 7h|Dark from 19:00 to 07:00', light:'فاتح|Clair|Light', dark:'غامق|Sombre|Dark',
    size:'حجم العرض|Taille d’affichage|Display size', small:'صغير|Petit|Small', normal:'عادي|Normal|Normal', large:'كبير|Grand|Large',
    langNote:'كتبدل لغة الإعدادات دابا. ترجمة باقي السيت جاية من بعد، وتقدر تستعمل ترجمة المتصفح.|Seuls les paramètres changent de langue pour l’instant. Le reste suivra.|Only settings change language for now. The rest of the site comes later.',
    dl:'تنزيل بياناتي|Télécharger mes données|Download my data', dlS:'ملف JSON فيه ملفك وأبحاثك|Un fichier JSON avec votre profil et vos recherches|A JSON file with your profile and research', out:'تسجيل الخروج|Se déconnecter|Sign out',
    delNote:'حذف الحساب خاصو سيرفر، غادي نزيدوه من بعد.|La suppression du compte arrive plus tard.|Account deletion comes later.', openAbout:'حل «حول السيت وشروط الاستعمال»|Ouvrir « À propos et conditions »|Open “About and terms”',
    openCert:'حل الشهادات|Ouvrir les certificats|Open certificates', openAdmin:'مراجعة الطلبات|Examiner les demandes|Review submissions', openCertAdmin:'إدارة الشهادات|Gérer les certificats|Certification administration'
  };
  var LI = { ar: 0, fr: 1, en: 2 };
  function t(k) { var a = (S[k] || k).split('|'); return a[LI[lang]] || a[0]; }
  var P = { account:'M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-4 0-7 2-7 4v2h14v-2c0-2-3-4-7-4z', prof:'M3 8h18v12H3zM9 8V5h6v3M12 12v4M10 14h4', sec:'M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5l8-3z', notif:'M6 16V11a6 6 0 1112 0v5l2 2H4l2-2zm4 4h4', subs:'M3 6h18v12H3zM3 10h18', langr:'M12 3a9 9 0 100 18 9 9 0 000-18zm0 0c-3 3-3 15 0 18m0-18c3 3 3 15 0 18M3 12h18', look:'M12 3a9 9 0 100 18c1.500 0 2-1 2-2 0-1.500-1-1.500-1-3 0-1 1-2 2-2h2a4 4 0 004-4c0-4-4-7-9-7z', comm:'M4 4h16v12H8l-4 4V4z', groups:'M9 11a3 3 0 100-6 3 3 0 000 6zm7 0a2.500 2.500 0 100-5M3 19c0-3 3-5 6-5s6 2 6 5M16 14c3 0 5 1.500 5 4', certs:'M6 3h9l4 4v14H6zM14 3v5h5M9 14l2 2 4-4', data:'M12 4c4 0 7 1 7 2.500S16 9 12 9 5 8 5 6.500 8 4 12 4zM5 6.500v11C5 19 8 20 12 20s7-1 7-2.500v-11M5 12c0 1.500 3 2.500 7 2.500s7-1 7-2.500', help:'M12 3a9 9 0 100 18 9 9 0 000-18zm0 13v.01M9.500 9.500a2.500 2.500 0 114 2c-1 .7-1.500 1-1.500 2', admin:'M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5zM9 12l2 2 4-4' };
  function ic(n) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + P[n] + '"/></svg>'; }
  var BACK = '<svg class="back" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"><path d="M19 12H5m6-6l-6 6 6 6"/></svg>';
  function el(tag, parent, o) { var e = d.createElement(tag); if (o) Object.keys(o).forEach(function (k) { if (k === 'html') e.innerHTML = o[k]; else e[k] = o[k]; }); if (parent) parent.appendChild(e); return e; }
  function toast(m) { if (toastEl) toastEl.remove(); toastEl = el('div', null, { className: 'toast', textContent: m }); toastEl.setAttribute('role', 'status'); panel.prepend(toastEl); root.scrollTop = 0; }
  function fld(p, label, val) { var f = el('div', p, { className: 'fld' }); el('span', f, { textContent: label }); el('span', f, { textContent: val || t('empty') }); }
  function btn(p, text, fn, cls) { return el('button', p, { type: 'button', className: 'btn ' + (cls || ''), textContent: text, onclick: fn }); }
  function head(p, k, s) { el('h2', p, { textContent: t(k) }); el('p', p, { className: 'sub', textContent: t(s) }); }
  function toggle(p, label, on, fn) {
    var b = el('button', p, { type: 'button', className: 'tg' }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!on));
    el('span', b, { textContent: label }).style.flex = '1'; el('span', b, { className: 'sw' });
    b.onclick = async function () { var n = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(n)); var ok = await fn(n); if (!ok) b.setAttribute('aria-checked', String(!n)); };
  }
  function radios(p, items, val, fn) { items.forEach(function (i) { var b = el('button', p, { type: 'button', className: 'rd' + (val === i[0] ? ' on' : '') }); el('i', b); var x = el('span', b); x.textContent = i[1]; if (i[2]) { var s = el('small', x); s.textContent = ' · ' + i[2]; s.style.color = 'var(--muted)'; } b.onclick = function () { fn(i[0]); }; }); }
  function pick(sel) { return function (r) { return r; }; }

  var SECS = [
    ['account','account','accountS',1], ['prof','prof','profS',1], ['sec','sec','secS',1],
    ['notif','notif','notifS',0], ['subs','subs','subsS',0],
    ['langr','langr','langrS',1], ['look','look','lookS',1], ['comm','comm','commS',0], ['groups','groups','groupsS',0], ['certs','certs','certsS',1],
    ['data','data','dataS',1], ['help','help','helpS',1]
  ];
  var V = {
    account: function (p) {
      head(p, 'account', 'accountS'); if (!U) return el('p', p, { textContent: t('login') });
      var me = ME || {}, nm = me.full_name || U.email;
      if (me.avatar_url) el('img', p, { className: 'av', src: me.avatar_url, alt: '' }); else el('div', p, { className: 'av', textContent: (nm[0] || '?').toUpperCase() });
      fld(p, t('name'), me.full_name); fld(p, t('user'), me.username ? '@' + me.username : ''); fld(p, t('email'), U.email);
      var f = el('div', p, { className: 'fld' }); el('span', f, { textContent: t('sib') }); var v = el('span', f, { textContent: '…' });
      sb.rpc('sib_my_number').then(function (r) { v.textContent = (r.data && r.data[0] && r.data[0].code) || t('empty'); });
      el('div', p).style.height = '10px'; if (opts.openProfile) btn(p, t('editProf'), function () { close(); opts.openProfile(); });
    },
    prof: function (p) {
      head(p, 'prof', 'profS'); if (!U) return el('p', p, { textContent: t('login') });
      var m = ME || {}; fld(p, t('role'), m.role); fld(p, t('level'), m.study_level); fld(p, t('spec'), m.specialty); fld(p, t('uni'), m.university); fld(p, t('fac'), m.faculty);
      fld(p, t('place'), [m.country, m.city].filter(Boolean).join(' · ')); fld(p, 'ORCID', m.orcid);
      el('div', p).style.height = '10px'; if (opts.openProfile) btn(p, t('editProf'), function () { close(); opts.openProfile(); });
    },
    sec: function (p) {
      head(p, 'sec', 'secS'); if (!U) return el('p', p, { textContent: t('login') });
      el('h4', p, { textContent: t('privacy') });
      var m = ME || {};
      toggle(p, t('pDir'), m.show_in_directory, async function (n) { var r = await sb.from('profiles').update({ show_in_directory: n }).eq('id', U.id); if (r.error) { toast(r.error.message); return false; } if (ME) ME.show_in_directory = n; return true; });
      toggle(p, t('pCollab'), m.open_to_collab, async function (n) { var r = await sb.from('profiles').update({ open_to_collab: n }).eq('id', U.id); if (r.error) { toast(r.error.message); return false; } if (ME) ME.open_to_collab = n; return true; });
      var holder = el('div', p); sb.rpc('sib_my_number').then(function (r) { var row = r.data && r.data[0]; if (row) toggle(holder, t('pSib'), row.show_public, async function (n) { var x = await sb.rpc('sib_set_show', { v: n }); if (x.error) { toast(x.error.message); return false; } return true; }); });
      el('h4', p, { textContent: t('email') });
      var em = el('input', p, { type: 'email', placeholder: t('newEmail'), autocomplete: 'email' });
      btn(p, t('chEmail'), async function () { if (!em.value.trim() || !em.checkValidity()) return em.focus(); var r = await sb.auth.updateUser({ email: em.value.trim() }); toast(r.error ? r.error.message : t('mailSent')); });
      el('h4', p, { textContent: t('pass') });
      var a = el('input', p, { type: 'password', placeholder: t('newPass'), autocomplete: 'new-password' }), b = el('input', p, { type: 'password', placeholder: t('conf'), autocomplete: 'new-password' });
      btn(p, t('chPass'), async function () { if (a.value.length < 8 || a.value !== b.value) return toast(t('bad')); var r = await sb.auth.updateUser({ password: a.value }); if (!r.error) a.value = b.value = ''; toast(r.error ? r.error.message : t('done')); });
      var o = btn(p, t('allOut'), async function () { if (o.dataset.s !== '1') { o.dataset.s = '1'; o.textContent = t('sure'); return; } var r = await sb.auth.signOut({ scope: 'global' }); if (r.error) toast(r.error.message); else location.reload(); }, 'red');
    },
    langr: function (p) { head(p, 'langr', 'langrS'); radios(p, [['ar','العربية'],['fr','Français'],['en','English']], lang, function (v) { lang = v; put('sib_lang', v); draw(); }); el('p', p, { className: 'sub', textContent: t('langNote') }).style.marginTop = '14px'; },
    look: function (p) {
      head(p, 'look', 'lookS'); el('h4', p, { textContent: t('theme') });
      radios(p, [['auto', t('auto'), t('autoS')], ['light', t('light')], ['dark', t('dark')]], theme, function (v) { theme = v; put('sib_theme', v); apply(); draw(); });
      el('h4', p, { textContent: t('size') });
      radios(p, [['90', t('small')], ['100', t('normal')], ['110', t('large')]], size, function (v) { size = v; put('sib_size', v); apply(); draw(); });
    },
    certs: function (p) { head(p, 'certs', 'certsS'); if (opts.openCerts) btn(p, t('openCert'), function () { close(); opts.openCerts(); }); },
    data: function (p) {
      head(p, 'data', 'dataS'); if (!U) return el('p', p, { textContent: t('login') });
      el('p', p, { className: 'sub', textContent: t('dlS') });
      btn(p, t('dl'), async function () {
        var out = { exported_at: new Date().toISOString(), email: U.email, profile: ME };
        try { var n = await sb.rpc('sib_my_number'); out.sib_number = n.data && n.data[0]; var r = await sb.from('researches').select('*').eq('author_id', U.id); out.researches = r.data || []; } catch (e) {}
        var a = el('a', d.body, { href: URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })), download: 'sib-my-data.json' }); a.click(); a.remove();
      });
      el('p', p, { className: 'sub', textContent: t('delNote') });
      btn(p, t('out'), async function () { await sb.auth.signOut(); close(); if (opts.afterSignOut) opts.afterSignOut(); }, 'red');
    },
    help: function (p) { head(p, 'help', 'helpS'); if (opts.openAbout) btn(p, t('openAbout'), function () { close(); opts.openAbout(); }); }
  };
  function close() { if (root) root.remove(); root = null; }
  async function draw() {
    var keep = cur; if (!root) return;
    root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr'); root.setAttribute('lang', lang); root.replaceChildren();
    var bar = el('div', root, { className: 'bar' });
    el('button', bar, { type: 'button', html: BACK, onclick: function () { if (cur && matchMedia('(max-width:819px)').matches) { cur = null; draw(); } else close(); } }).setAttribute('aria-label', t('back'));
    el('b', bar, { textContent: t('title') });
    root.classList.toggle('pick', !cur);
    var shell = el('div', root, { className: 'shell' }), side = el('div', shell, { className: 'side' }); listEl = side;
    var all = SECS.slice(); if (opts.isAdmin && opts.isAdmin()) all.push(['admin','admin','adminS',1]);
    all.forEach(function (s) {
      var b = el('button', side, { type: 'button', className: 'it' + (cur === s[0] ? ' on' : '') }); b.disabled = !s[3] && false;
      el('span', b, { className: 'ic', html: ic(s[0]) }); var x = el('span', b, { className: 'tx' }); el('b', x, { textContent: t(s[1]) }); el('small', x, { textContent: t(s[2]) });
      if (!s[3]) el('span', b, { className: 'tag', textContent: t('soon') });
      b.onclick = function () { cur = s[0]; draw(); root.scrollTop = 0; };
    });
    panel = el('div', shell, { className: 'main' }); toastEl = null;
    if (!cur && !matchMedia('(max-width:819px)').matches) cur = 'account', root.classList.remove('pick'), side.querySelector('.it').classList.add('on');
    var p = panel;
    if (!cur) return;
    if (cur === 'admin') { head(p, 'admin', 'adminS'); if (opts.openAdmin) btn(p, t('openAdmin'), function () { close(); opts.openAdmin(); }); if (opts.openCertAdmin) btn(p, t('openCertAdmin'), function () { close(); opts.openCertAdmin(); }, 'ghost'); return; }
    if (V[cur]) V[cur](p); else { head(p, cur, cur + 'S'); el('p', p, { textContent: t('soonTxt') }); }
  }
  async function open() {
    close(); try { U = (await sb.auth.getSession()).data.session.user; } catch (e) { U = null; }
    ME = (opts.getMe && opts.getMe()) || null;
    root = el('div', d.body, { id: 'sibSet', className: 'notranslate' }); root.setAttribute('translate', 'no');
    cur = null; draw();
  }
  w.SIBSettings = { init: function (c, o) { sb = c; opts = o || {}; }, open: open };
})(window);
