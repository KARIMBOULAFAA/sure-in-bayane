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
      explain: 'هاد الشارة كتأكد أن هوية الشخص حقيقية. ما كتأكدش جودة أبحاثو.',
      emailLbl: 'الإيميل',
      hint: 'مؤسسة محتملة من الإيميل',
      needInfo: 'دخل ملف أو ملاحظة (رقم ORCID / رقم الهيئة...) باش نقدرو نراجعو.',
      reviewNote: 'غادي يراجع الأدمين معلوماتك، والشارة كتعطى غير بعد القبول.',
      getVerified: 'وثّق حسابك',
      requestedRole: 'نوع الحساب المطلوب توثيقه',
      doctor: 'طبيب', student: 'طالب', professor: 'أستاذ جامعي', researcher: 'باحث',
      statusPending: 'طلبك وصل للأدمين وهو دابا قيد المراجعة. تقدر تتابع الحالة هنا فالبروفايل.',
      statusApproved: 'مبروك! تم قبول طلب التوثيق وإضافة الشارة المناسبة لبروفايلك.',
      statusRejected: 'تم رفض الطلب. سبب الرفض: ',
      approvedAs: 'الشارة التي سيعتمدها الأدمين',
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
      explain: 'Ce badge confirme que l’identité est réelle. Il ne garantit pas la qualité des travaux.',
      emailLbl: 'E-mail',
      hint: 'Institution probable (d’après l’e-mail)',
      needInfo: 'Ajoutez un fichier ou une note (ORCID / n° d’ordre...) pour la vérification.',
      reviewNote: 'Un administrateur examinera vos informations ; le badge n’est donné qu’après acceptation.',
      getVerified: 'Faire vérifier mon compte',
      requestedRole: 'Catégorie à vérifier',
      doctor: 'Médecin', student: 'Étudiant', professor: 'Professeur', researcher: 'Chercheur',
      statusPending: 'Votre demande a été reçue et attend la vérification de l’administrateur. Suivez son état ici dans votre profil.',
      statusApproved: 'Félicitations ! Votre demande est acceptée et le badge correspondant est ajouté à votre profil.',
      statusRejected: 'Demande refusée. Motif : ',
      approvedAs: 'Badge à attribuer',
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
      explain: 'This badge confirms the person’s identity is real. It does not vouch for research quality.',
      emailLbl: 'Email',
      hint: 'Likely institution (from email)',
      needInfo: 'Add a file or a note (ORCID / council number...) so we can review.',
      reviewNote: 'An admin will review your details; the badge is only given after approval.',
      getVerified: 'Get verified',
      requestedRole: 'Account category to verify',
      doctor: 'Doctor', student: 'Student', professor: 'Professor', researcher: 'Researcher',
      statusPending: 'Your request was received and is awaiting admin review. Track it here in your profile.',
      statusApproved: 'Congratulations! Your request was approved and the matching badge was added to your profile.',
      statusRejected: 'Request rejected. Reason: ',
      approvedAs: 'Badge category to grant',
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

  var COLORS = { verified: '#0f9d7a' };
  var COUNTS = { verified: 1 };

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
      '.sib-vbadge{display:inline-flex;align-items:center;gap:1px;vertical-align:middle;margin-inline-start:4px;cursor:help}' +
      '.sib-vbadge svg{width:15px;height:15px;display:block}' +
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
    var wrap = el('span', { class: 'sib-vbadge', title: label, role: 'img', 'aria-label': label });
    var html = '';
    for (var i = 0; i < COUNTS[info.level]; i++) html += CHECK_SVG(COLORS[info.level]);
    wrap.innerHTML = html; // static SVG only, no user data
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

    var roleSel = el('select', { id: 'sib-v-role' });
    ['student', 'doctor', 'professor', 'researcher'].forEach(function (k) {
      roleSel.appendChild(el('option', { value: k, text: t(k) }));
    });
    var sel = el('select', { id: 'sib-v-type' });
    function setDocOptions() {
      sel.replaceChildren();
      var choices = roleSel.value === 'student' ? ['student_card', 'diploma', 'other'] :
        roleSel.value === 'doctor' ? ['medical_council', 'diploma', 'other'] :
        roleSel.value === 'professor' ? ['diploma', 'orcid', 'other'] : ['orcid', 'diploma', 'other'];
      choices.forEach(function (k) { sel.appendChild(el('option', { value: k, text: t(k) })); });
    }
    roleSel.addEventListener('change', setDocOptions);
    setDocOptions();
    var note = el('input', { type: 'text', maxlength: '200', id: 'sib-v-note' });
    var file = el('input', { type: 'file', accept: 'image/jpeg,image/png,application/pdf', id: 'sib-v-file' });
    var btn = el('button', { class: 'sib-vbtn', type: 'button', text: t('send') });
    var msg = el('div', { class: 'sib-vmsg', role: 'status' });

    box.appendChild(el('label', { 'for': 'sib-v-role', text: t('requestedRole') }));
    box.appendChild(roleSel);
    box.appendChild(el('label', { 'for': 'sib-v-type', text: t('docType') }));
    box.appendChild(sel);
    box.appendChild(el('label', { 'for': 'sib-v-note', text: t('note') }));
    box.appendChild(note);
    box.appendChild(el('label', { 'for': 'sib-v-file', text: t('file') }));
    box.appendChild(file);
    box.appendChild(el('div', { class: 'sib-vmsg', text: t('reviewNote') }));
    box.appendChild(btn);
    box.appendChild(msg);

    var formArea = el('div', { class: 'sib-vform' });
    while (box.firstChild) formArea.appendChild(box.firstChild);
    var list = el('div', {});
    box.appendChild(formArea);
    box.appendChild(list);
    container.appendChild(box);

    async function refreshList() {
      list.textContent = '';
      var r = await sb.from('verification_requests')
        .select('id, doc_type, requested_level, approved_level, status, admin_note, created_at')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(10);
      if (r.error) { list.appendChild(el('p', { class: 'sib-vmsg', text: t('error') })); return; }
      var rows = r.data || [];
      var latestPending = rows.find(function (x) { return x.status === 'pending'; });
      formArea.style.display = latestPending ? 'none' : '';
      if (!rows.length) return;
      list.appendChild(el('h3', { text: t('yourRequests') }));
      if (latestPending) list.appendChild(el('p', { class: 'sib-vmsg', text: t('statusPending') }));
      rows.forEach(function (x) {
        var line = t(x.requested_level || x.approved_level || '') + ' · ' + t(x.doc_type) + ' - ' + t(x.status) +
          (x.admin_note ? ' — ' + (x.status === 'rejected' ? t('statusRejected') : '') + x.admin_note : '');
        list.appendChild(el('div', { class: 'sib-vrow', text: line }));
        if (x.status === 'approved') list.appendChild(el('p', { class: 'sib-vmsg', text: t('statusApproved') }));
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
          user_id: user.id,
          requested_level: roleSel.value,
          doc_type: sel.value,
          file_path: path,
          note: note.value.slice(0, 200) || null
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
      left.appendChild(el('div', { text: t('requestedRole') + ': ' + t(x.requested_level || 'student') }));
      left.appendChild(el('div', { text: t(x.doc_type) + (x.note ? ' - ' + x.note : '') }));

      var actions = el('div', { class: 'sib-vactions' });
      if (x.file_path) {
        var view = el('button', { class: 'sib-vbtn', type: 'button', text: t('view') });
        view.addEventListener('click', async function () {
          var s = await sb.storage.from('verification-docs').createSignedUrl(x.file_path, 300);
          if (s.data && s.data.signedUrl) window.open(s.data.signedUrl, '_blank', 'noopener');
        });
        actions.appendChild(view);
      }
      var approvedRole = el('select', {});
      ['doctor', 'student', 'professor', 'researcher'].forEach(function (k) {
        approvedRole.appendChild(el('option', { value: k, text: t(k) }));
      });
      approvedRole.value = x.requested_level || 'student';
      actions.appendChild(el('label', { text: t('approvedAs') }));
      actions.appendChild(approvedRole);
      var ok = el('button', { class: 'sib-vbtn', type: 'button', text: t('approve') });
      var no = el('button', { class: 'sib-vbtn alt', type: 'button', text: t('reject') });

      async function removeFile() {
        if (x.file_path) await sb.storage.from('verification-docs').remove([x.file_path]);
      }
      ok.addEventListener('click', async function () {
        ok.disabled = no.disabled = true;
        var res = await sb.rpc('sib_approve_verification', { req_id: x.id, p_level: approvedRole.value });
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
