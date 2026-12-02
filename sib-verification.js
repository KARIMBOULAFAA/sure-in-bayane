/*!
 * SIB Verification - badge + request form + admin review panel
 * Needs: supabase-js v2 client, and verification.sql already executed.
 *
 *   SIBVerify.init(supabase, { lang: 'ar' })          // 'ar' | 'fr' | 'en'
 *   await SIBVerify.decorate(document)                // fills <span data-sib-verify="USER_ID">
 *   await SIBVerify.renderRequestForm(el)             // member: "Get verified"
 *   await SIBVerify.renderAdminPanel(el)              // admin only
 */
(function (global) {
  'use strict';

  var sb = null;
  var lang = 'ar';
  var opts = {};
  var cache = {}; // userId -> { level, institution } | null

  var T = {
    ar: {
      verified: 'حساب موثق: الفريق راجع معلوماتو',
      doctor: 'طبيب موثق', student: 'طالب موثق', professor: 'أستاذ موثق', researcher: 'باحث موثق',
      level: 'صفة التوثيق',
      explain: 'هاد الشارة كتأكد أن هوية الشخص حقيقية. ما كتأكدش جودة أبحاثو.',
      emailLbl: 'الإيميل',
      hint: 'مؤسسة محتملة من الإيميل',
      needInfo: 'دخل ملف أو ملاحظة (رقم ORCID / رقم الهيئة...) باش نقدرو نراجعو.',
      reviewNote: 'غادي يراجع الأدمين معلوماتك، والشارة كتعطى غير بعد القبول. بطاقة الطالب ما كتخولش شارة الطبيب.',
      reviewInstruction: 'راجع الوثائق مزيان واختار غير الصفة اللي كيثبتها الدليل فعلاً.',
      getVerified: 'وثّق حسابك',
      docType: 'نوع الوثيقة',
      student_card: 'بطاقة الطالب',
      diploma: 'الدبلوم / شهادة',
      medical_council: 'رقم الهيئة الطبية / ترخيص',
      orcid: 'ORCID',
      other: 'وثيقة أخرى',
      note: 'ملاحظة (مثلا رقم ORCID)',
      file: 'الملف (JPG, PNG أو PDF، 5MB كحد أقصى)',
      send: 'إرسال الطلب',
      sending: 'جاري الإرسال...',
      sent: 'توصلنا بطلبك. غادي نراجعوه ونحذفو الوثيقة بعد القرار.',
      tooBig: 'الملف كبير بزاف (5MB كحد أقصى).',
      badType: 'نوع الملف غير مقبول.',
      noFile: 'اختار ملف.',
      login: 'خاصك تكون مسجل الدخول.',
      yourRequests: 'طلباتك',
      pending: 'قيد المراجعة',
      approved: 'مقبول',
      rejected: 'مرفوض',
      error: 'وقع خطأ. عاود مرة أخرى.',
      adminTitle: 'طلبات التوثيق',
      none: 'ما كاين حتى طلب.',
      view: 'عرض الوثيقة',
      approve: 'قبول',
      reject: 'رفض',
      reason: 'سبب الرفض (اختياري)',
      notAdmin: 'ما عندكش الصلاحية.',
      user: 'المستخدم'
    },
    fr: {
      verified: 'Compte vérifié : informations examinées par l’équipe',
      doctor: 'Médecin vérifié', student: 'Étudiant vérifié', professor: 'Professeur vérifié', researcher: 'Chercheur vérifié',
      level: 'Catégorie de vérification',
      explain: 'Ce badge confirme que l’identité est réelle. Il ne garantit pas la qualité des travaux.',
      emailLbl: 'E-mail',
      hint: 'Institution probable (d’après l’e-mail)',
      needInfo: 'Ajoutez un fichier ou une note (ORCID / n° d’ordre...) pour la vérification.',
      reviewNote: 'Un administrateur examinera vos informations ; le badge n’est donné qu’après acceptation. Une carte étudiante ne donne pas droit au badge médecin.',
      reviewInstruction: 'Vérifiez soigneusement les justificatifs et choisissez uniquement la catégorie réellement prouvée.',
      getVerified: 'Faire vérifier mon compte',
      docType: 'Type de document',
      student_card: 'Carte d’étudiant',
      diploma: 'Diplôme / attestation',
      medical_council: 'N° Ordre des médecins / autorisation',
      orcid: 'ORCID',
      other: 'Autre document',
      note: 'Note (ex. identifiant ORCID)',
      file: 'Fichier (JPG, PNG ou PDF, 5 Mo max)',
      send: 'Envoyer la demande',
      sending: 'Envoi...',
      sent: 'Demande reçue. Nous la vérifierons et supprimerons le document après décision.',
      tooBig: 'Fichier trop volumineux (5 Mo max).',
      badType: 'Type de fichier non accepté.',
      noFile: 'Choisissez un fichier.',
      login: 'Vous devez être connecté.',
      yourRequests: 'Vos demandes',
      pending: 'En cours',
      approved: 'Acceptée',
      rejected: 'Refusée',
      error: 'Une erreur est survenue. Réessayez.',
      adminTitle: 'Demandes de vérification',
      none: 'Aucune demande.',
      view: 'Voir le document',
      approve: 'Accepter',
      reject: 'Refuser',
      reason: 'Motif du refus (facultatif)',
      notAdmin: 'Accès refusé.',
      user: 'Utilisateur'
    },
    en: {
      verified: 'Verified account: details reviewed by the team',
      doctor: 'Verified Doctor', student: 'Verified Student', professor: 'Verified Professor', researcher: 'Verified Researcher',
      level: 'Verification category',
      explain: 'This badge confirms the person’s identity is real. It does not vouch for research quality.',
      emailLbl: 'Email',
      hint: 'Likely institution (from email)',
      needInfo: 'Add a file or a note (ORCID / council number...) so we can review.',
      reviewNote: 'An admin will review your details; the badge is only given after approval. A student card cannot qualify for a doctor badge.',
      reviewInstruction: 'Check the submitted evidence carefully. Select only the professional category that the evidence actually supports.',
      getVerified: 'Get verified',
      docType: 'Document type',
      student_card: 'Student card',
      diploma: 'Diploma / certificate',
      medical_council: 'Medical council number / license',
      orcid: 'ORCID',
      other: 'Other document',
      note: 'Note (e.g. ORCID iD)',
      file: 'File (JPG, PNG or PDF, 5MB max)',
      send: 'Submit request',
      sending: 'Sending...',
      sent: 'Request received. We will review it and delete the document after the decision.',
      tooBig: 'File too large (5MB max).',
      badType: 'File type not accepted.',
      noFile: 'Choose a file.',
      login: 'You must be signed in.',
      yourRequests: 'Your requests',
      pending: 'Pending',
      approved: 'Approved',
      rejected: 'Rejected',
      error: 'Something went wrong. Please try again.',
      adminTitle: 'Verification requests',
      none: 'No requests.',
      view: 'View document',
      approve: 'Approve',
      reject: 'Reject',
      reason: 'Rejection reason (optional)',
      notAdmin: 'Not allowed.',
      user: 'User'
    }
  };

  function t(key) {
    return (T[lang] && T[lang][key]) || T.en[key] || key;
  }

  var COLORS = { doctor: '#2477c8', student: '#67a9df', professor: '#2455a5', researcher: '#6674c8' };
  var ICONS = {
    doctor: '<path d="M7 4v5a5 5 0 0 0 10 0V4M12 14v2a4 4 0 0 0 8 0v-1"/><circle cx="20" cy="13" r="2"/>',
    student: '<path d="M2 9 12 4l10 5-10 5L2 9Z"/><path d="M6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',
    professor: '<path d="M3 20h18M5 20V9h14v11M3 9l9-5 9 5M9 12v5m6-5v5"/>',
    researcher: '<path d="M9 3h6M11 3v6l-5 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-5-9V3M8 15h8"/><circle cx="16.5" cy="17" r="1"/>'
  };
  var COUNTS = { doctor:1, student:1, professor:1, researcher:1 };
  var ROLE_OPTIONS = ['doctor','student','professor','researcher'];

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function injectCss() {
    if (document.getElementById('sib-verify-css')) return;
    var s = document.createElement('style');
    s.id = 'sib-verify-css';
    s.textContent =
      '.sib-vbadge{display:inline-flex;align-items:center;gap:5px;vertical-align:middle;margin-inline-start:7px;padding:4px 10px;border:1px solid currentColor;border-radius:999px;background:#f2f7fc;font:600 12px/1.2 system-ui;cursor:help}' +
      '.sib-vbadge svg{width:16px;height:16px;display:block;flex:none}' +
      '.sib-vbadge-doctor{color:#2477c8;background:#edf5fd}.sib-vbadge-student{color:#4c91c8;background:#f0f8ff}.sib-vbadge-professor{color:#2455a5;background:#eef3ff}.sib-vbadge-researcher{color:#6674c8;background:#f3f3ff}' +
      '.sib-vlevel{width:100%;max-width:260px;padding:8px;border:1px solid #c5d0d8;border-radius:8px;background:#fff;font:inherit}' +
      '.sib-vbox{border:1px solid #d5dde3;border-radius:12px;padding:16px;margin:12px 0;background:#fff;color:#1b2a33;max-width:560px}' +
      '.sib-vbox h3{margin:0 0 10px;font-size:1.05rem}' +
      '.sib-vbox label{display:block;margin:10px 0 4px;font-size:.9rem}' +
      '.sib-vbox select,.sib-vbox input[type=text],.sib-vbox input[type=file]{width:100%;box-sizing:border-box;padding:8px;border:1px solid #c5d0d8;border-radius:8px;font:inherit}' +
      '.sib-vbtn{margin-top:12px;padding:9px 16px;border:0;border-radius:8px;background:#0f9d7a;color:#fff;font:inherit;cursor:pointer}' +
      '.sib-vbtn.alt{background:#b3402f}' +
      '.sib-vbtn[disabled]{opacity:.6;cursor:default}' +
      '.sib-vmsg{margin-top:10px;font-size:.9rem}' +
      '.sib-vrow{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid #eef2f5;font-size:.9rem}' +
      '.sib-vactions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}';
    document.head.appendChild(s);
  }

  var CHECK_SVG = function (color) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="' + color +
      '"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  };

  function badgeNode(info) {
    if (!info || !COLORS[info.level]) return null;
    var label = t(info.level) + (info.institution ? ' - ' + info.institution : '') + '. ' + t('explain');
    var wrap = el('span', { class: 'sib-vbadge sib-vbadge-' + info.level, title: label, role: 'img', 'aria-label': label });
    var svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
    svg.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[info.level] + '</g>';
    wrap.appendChild(svg);
    wrap.appendChild(el('span', { text: t(info.level) }));
    return wrap;
  }

  async function loadLevels(ids) {
    var missing = ids.filter(function (id) { return id && !(id in cache); });
    if (!missing.length) return;
    var res = await sb.from('verification_levels')
      .select('user_id, level, institution').in('user_id', missing);
    missing.forEach(function (id) { cache[id] = null; });
    (res.data || []).forEach(function (r) {
      cache[r.user_id] = { level: r.level, institution: r.institution };
    });
  }

  // Fill every <span data-sib-verify="USER_ID"></span> inside root.
  async function decorate(root) {
    root = root || document;
    var nodes = Array.prototype.slice.call(root.querySelectorAll('[data-sib-verify]'));
    var ids = nodes.map(function (n) { return n.getAttribute('data-sib-verify'); });
    await loadLevels(ids);
    nodes.forEach(function (n) {
      n.textContent = '';
      var b = badgeNode(cache[n.getAttribute('data-sib-verify')]);
      if (b) n.appendChild(b);
    });
  }

  var ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

  async function renderRequestForm(container) {
    injectCss();
    container.textContent = '';
    var u = await sb.auth.getUser();
    var user = u && u.data && u.data.user;
    var box = el('div', { class: 'sib-vbox' });
    box.appendChild(el('h3', { text: t('getVerified') }));
    if (!user) {
      box.appendChild(el('p', { text: t('login') }));
      container.appendChild(box);
      return;
    }
    await loadLevels([user.id]);
    var mine = badgeNode(cache[user.id]);
    if (mine) box.appendChild(mine);

    var levelSel = el('select', { id: 'sib-v-level' });
    ROLE_OPTIONS.forEach(function (k) { levelSel.appendChild(el('option', { value: k, text: t(k) })); });
    var sel = el('select', { id: 'sib-v-type' });
    ['student_card', 'diploma', 'medical_council', 'orcid', 'other'].forEach(function (k) {
      var o = el('option', { value: k, text: t(k) });
      sel.appendChild(o);
    });
    var note = el('input', { type: 'text', maxlength: '200', id: 'sib-v-note' });
    var file = el('input', { type: 'file', accept: 'image/jpeg,image/png,application/pdf', id: 'sib-v-file' });
    var btn = el('button', { class: 'sib-vbtn', type: 'button', text: t('send') });
    var msg = el('div', { class: 'sib-vmsg', role: 'status' });

    box.appendChild(el('label', { 'for': 'sib-v-level', text: t('level') }));
    box.appendChild(levelSel);
    box.appendChild(el('label', { 'for': 'sib-v-type', text: t('docType') }));
    box.appendChild(sel);
    box.appendChild(el('label', { 'for': 'sib-v-note', text: t('note') }));
    box.appendChild(note);
    box.appendChild(el('label', { 'for': 'sib-v-file', text: t('file') }));
    box.appendChild(file);
    box.appendChild(el('div', { class: 'sib-vmsg', text: t('reviewNote') }));
    box.appendChild(btn);
    box.appendChild(msg);

    var list = el('div', {});
    box.appendChild(list);
    container.appendChild(box);

    async function refreshList() {
      list.textContent = '';
      var r = await sb.from('verification_requests')
        .select('id, doc_type, status, admin_note, created_at')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(10);
      if (!r.data || !r.data.length) return;
      list.appendChild(el('h3', { text: t('yourRequests') }));
      r.data.forEach(function (x) {
        var line = t(x.doc_type) + ' - ' + t(x.status) +
          (x.admin_note ? ' (' + x.admin_note + ')' : '');
        list.appendChild(el('div', { class: 'sib-vrow', text: line }));
      });
    }

    btn.addEventListener('click', async function () {
      msg.textContent = '';
      var f = file.files && file.files[0];
      if (!f && !note.value.trim()) { msg.textContent = t('needInfo'); return; }
      if (f && !ALLOWED[f.type]) { msg.textContent = t('badType'); return; }
      if (f && f.size > 5 * 1024 * 1024) { msg.textContent = t('tooBig'); return; }
      btn.disabled = true; btn.textContent = t('sending');
      try {
        var path = null;
        if (f) {
          var rand = Math.random().toString(36).slice(2, 10);
          path = user.id + '/' + Date.now() + '-' + rand + '.' + ALLOWED[f.type];
          var up = await sb.storage.from('verification-docs').upload(path, f, { contentType: f.type, upsert: false });
          if (up.error) throw up.error;
        }
        var ins = await sb.from('verification_requests').insert({
          requested_level: levelSel.value, doc_type: sel.value, file_path: path, note: note.value.slice(0, 200) || null
        });
        if (ins.error) {
          if (path) await sb.storage.from('verification-docs').remove([path]);
          throw ins.error;
        }
        msg.textContent = t('sent');
        file.value = ''; note.value = '';
        await refreshList();
      } catch (e) {
        msg.textContent = t('error');
      } finally {
        btn.disabled = false; btn.textContent = t('send');
      }
    });

    await refreshList();
  }

  async function renderAdminPanel(container) {
    injectCss();
    container.textContent = '';
    var box = el('div', { class: 'sib-vbox' });
    box.appendChild(el('h3', { text: t('adminTitle') }));
    box.appendChild(el('p', { class: 'sib-vmsg', text: t('reviewInstruction') }));
    container.appendChild(box);

    var adm = await sb.rpc('sib_is_admin');
    if (adm.error || adm.data !== true) {
      box.appendChild(el('p', { text: t('notAdmin') }));
      return;
    }

    async function load() {
      var old = box.querySelectorAll('.sib-vitem');
      old.forEach(function (n) { n.remove(); });
      var r = await sb.rpc('sib_pending_requests');
      var rows = r.data || [];
      if (!rows.length) {
        box.appendChild(el('div', { class: 'sib-vitem sib-vmsg', text: t('none') }));
        return;
      }
      for (var i = 0; i < rows.length; i++) {
        box.appendChild(await itemNode(rows[i]));
      }
    }

    async function itemNode(x) {
      var label = t('user') + ': ' + x.user_id;
      if (typeof opts.getUserLabel === 'function') {
        try { label = (await opts.getUserLabel(x.user_id)) || label; } catch (e) { /* ignore */ }
      }
      var item = el('div', { class: 'sib-vitem sib-vrow' });
      var left = el('div', {});
      left.appendChild(el('div', { text: label }));
      if (x.email) left.appendChild(el('div', { text: t('emailLbl') + ': ' + x.email }));
      if (x.institution_hint) left.appendChild(el('div', { text: t('hint') + ': ' + x.institution_hint }));
      left.appendChild(el('div', { text: t(x.doc_type) + (x.note ? ' - ' + x.note : '') }));
      var levelPick = el('select', { class: 'sib-vlevel' });
      ROLE_OPTIONS.forEach(function (k) { levelPick.appendChild(el('option', { value: k, text: t(k) })); });
      levelPick.value = ROLE_OPTIONS.indexOf(x.requested_level) >= 0 ? x.requested_level : 'researcher';
      left.appendChild(el('label', { text: t('level') })); left.appendChild(levelPick);

      var actions = el('div', { class: 'sib-vactions' });
      if (x.file_path) {
        var view = el('button', { class: 'sib-vbtn', type: 'button', text: t('view') });
        view.addEventListener('click', async function () {
          var s = await sb.storage.from('verification-docs').createSignedUrl(x.file_path, 300);
          if (s.data && s.data.signedUrl) window.open(s.data.signedUrl, '_blank', 'noopener');
        });
        actions.appendChild(view);
      }
      var ok = el('button', { class: 'sib-vbtn', type: 'button', text: t('approve') });
      var no = el('button', { class: 'sib-vbtn alt', type: 'button', text: t('reject') });

      async function removeFile() {
        if (x.file_path) await sb.storage.from('verification-docs').remove([x.file_path]);
      }
      ok.addEventListener('click', async function () {
        ok.disabled = no.disabled = true;
        var res = await sb.rpc('sib_approve_verification', { req_id: x.id, p_level: levelPick.value });
        if (!res.error) { await removeFile(); await load(); } else { ok.disabled = no.disabled = false; }
      });
      no.addEventListener('click', async function () {
        var reason = window.prompt(t('reason'), '');
        if (reason === null) return;
        ok.disabled = no.disabled = true;
        var res = await sb.rpc('sib_reject_verification', { req_id: x.id, reason: reason || null });
        if (!res.error) { await removeFile(); await load(); } else { ok.disabled = no.disabled = false; }
      });
      actions.appendChild(ok);
      actions.appendChild(no);
      left.appendChild(actions);
      item.appendChild(left);
      return item;
    }

    await load();
  }

  global.SIBVerify = {
    init: function (client, options) {
      sb = client;
      opts = options || {};
      if (opts.lang && T[opts.lang]) lang = opts.lang;
      injectCss();
    },
    setLang: function (l) { if (T[l]) lang = l; },
    clearCache: function () { cache = {}; },
    loadLevels: loadLevels,
    badge: badgeNode,
    levelOf: function (id) { return cache[id] || null; },
    decorate: decorate,
    renderRequestForm: renderRequestForm,
    renderAdminPanel: renderAdminPanel
  };
})(window);
