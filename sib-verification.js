/*!
 * SIB Verification v2 - badges (10 types), request form, admin panel (approve / reject / revoke with reason),
 * verification section, report button, colored profile cards and professionals directory.
 * Needs: supabase-js v2 client + the sib_verification_v2 database migration.
 *
 *   SIBVerify.init(supabase, { lang:'ar', makeAvatar:(url,name,size)=>Node, onOpenAuthor:(id)=>{} })
 *   await SIBVerify.decorate(root)               // fills <span data-sib-verify="USER_ID">
 *   await SIBVerify.renderRequestForm(el)        // member: "Get verified"
 *   await SIBVerify.renderAdminPanel(el)         // admin only
 *   await SIBVerify.renderSection(el, userId)    // "Verification" section of a profile
 *   await SIBVerify.renderDirectory(el)          // "Our Professionals" page
 *   SIBVerify.reportButton(userId)               // returns a button node
 *   SIBVerify.isVerified(userId)                 // after decorate/loadLevels: can this user be followed?
 */
(function (global) {
  'use strict';

  var sb = null, lang = 'ar', opts = {}, cache = {};

  var TYPES = ['doctor','student','professor','researcher','director','resident','pharmacist','dentist','nurse','biologist'];
  var SPECIALTIES = ['Internal Medicine','Surgery','Cardiology','Neurology','Pediatrics','Radiology','Laboratory','Psychiatry','Psychology','Dentistry','Pharmacy','Nursing','Genetics','Other'];

  var T = {
    ar: {
      verified: 'حساب موثق: الفريق راجع معلوماتو',
      doctor: 'طبيب موثق', student: 'طالب موثق', professor: 'أستاذ موثق', researcher: 'باحث موثق',
      director: 'مدير موثق', resident: 'طبيب مقيم موثق', pharmacist: 'صيدلي موثق', dentist: 'طبيب أسنان موثق', nurse: 'ممرض موثق', biologist: 'بيولوجي موثق',
      n_doctor: 'طبيب', n_student: 'طالب طب', n_professor: 'أستاذ', n_researcher: 'باحث', n_director: 'مدير', n_resident: 'طبيب مقيم', n_pharmacist: 'صيدلي', n_dentist: 'طبيب أسنان', n_nurse: 'ممرض / تقني صحة', n_biologist: 'بيولوجي',
      level: 'صفة التوثيق', specialty: 'التخصص', institution: 'المؤسسة (جامعة، مستشفى، مختبر...)',
      explain: 'هاد الشارة كتأكد أن هوية الشخص حقيقية. ما كتأكدش جودة أبحاثو.',
      emailLbl: 'الإيميل', hint: 'مؤسسة محتملة من الإيميل',
      needInfo: 'دخل ملف أو ملاحظة (رقم ORCID / رقم الهيئة...) باش نقدرو نراجعو.',
      reviewNote: 'غادي يراجع الأدمين معلوماتك، والشارة كتعطى غير بعد القبول. بطاقة الطالب ما كتخولش شارة الطبيب. الوثائق كتبقى سرية ومحفوظة عند الإدارة فقط.',
      reviewInstruction: 'راجع الوثائق مزيان واختار غير الصفة اللي كيثبتها الدليل فعلاً.',
      getVerified: 'وثّق حسابك', docType: 'نوع الوثيقة',
      student_card: 'بطاقة الطالب', diploma: 'الدبلوم / شهادة', medical_council: 'رقم الهيئة الطبية / ترخيص', orcid: 'ORCID', other: 'وثيقة أخرى',
      note: 'ملاحظة (مثلا رقم ORCID)', file: 'الملف (JPG, PNG أو PDF، 15MB كحد أقصى)',
      send: 'إرسال الطلب', sending: 'جاري الإرسال...', sent: 'توصلنا بطلبك. غادي نراجعوه والوثيقة كتبقى محفوظة وسرية عندنا.',
      alreadyPending: 'عندك طلب قيد المراجعة. تسنى القرار قبل ما ترسل طلب جديد.',
      tooBig: 'الملف كبير بزاف (15MB كحد أقصى).', badType: 'نوع الملف غير مقبول.', noFile: 'اختار ملف.',
      login: 'خاصك تكون مسجل الدخول.', yourRequests: 'طلباتك',
      pending: 'قيد المراجعة', approved: 'مقبول', rejected: 'مرفوض', revoked: 'مسحوبة',
      error: 'وقع خطأ. عاود مرة أخرى.',
      adminTitle: 'طلبات التوثيق', none: 'ما كاين حتى طلب.', view: 'عرض الوثيقة',
      approve: 'قبول', reject: 'رفض', reason: 'سبب الرفض (إجباري)', reasonRequired: 'السبب إجباري.',
      notAdmin: 'ما عندكش الصلاحية.', user: 'المستخدم',
      verifiedUsers: 'الحسابات الموثقة', revoke: 'سحب الشارة', revokePrompt: 'سبب سحب الشارة (إجباري)',
      reportsTitle: 'البلاغات', reviewed: 'تمت المراجعة', dismiss: 'تجاهل', logTitle: 'سجل القرارات',
      verifySection: 'التوثيق', verifiedBy: 'تم التحقق من طرف إدارة SIB', verifiedOn: 'تاريخ التوثيق', verifCode: 'رقم التوثيق (ID)', expires: 'ينتهي التوثيق في',
      citations: 'الاقتباسات', changeType: 'طلب تغيير الصفة',
      report: 'إبلاغ', reportPrompt: 'علاش كتشك فهاد الحساب؟ (5 حروف على الأقل)', reportSent: 'توصلنا بالبلاغ. شكرا.', reportDup: 'سبق ليك بلغتي على هاد الحساب.',
      dirTitle: 'المهنيون', dirSearch: 'ابحث بالاسم أو التخصص...', all: 'الكل', type: 'النوع', country: 'البلد',
      followers: 'المتابعون', researches: 'الأبحاث', collab: 'منفتح على التعاون', noResults: 'ما كاين حتى واحد بهاد الاختيار.',
      sortFollowers: 'الأكثر متابعة', sortResearches: 'الأكثر أبحاثا', sortNewest: 'آخر الموثقين', sortBy: 'الترتيب'
    },
    fr: {
      verified: 'Compte vérifié : informations examinées par l’équipe',
      doctor: 'Médecin vérifié', student: 'Étudiant vérifié', professor: 'Professeur vérifié', researcher: 'Chercheur vérifié',
      director: 'Directeur vérifié', resident: 'Médecin résident vérifié', pharmacist: 'Pharmacien vérifié', dentist: 'Dentiste vérifié', nurse: 'Infirmier vérifié', biologist: 'Biologiste vérifié',
      n_doctor: 'Médecin', n_student: 'Étudiant en médecine', n_professor: 'Professeur', n_researcher: 'Chercheur', n_director: 'Directeur', n_resident: 'Médecin résident', n_pharmacist: 'Pharmacien', n_dentist: 'Dentiste', n_nurse: 'Infirmier / technicien de santé', n_biologist: 'Biologiste',
      level: 'Catégorie de vérification', specialty: 'Spécialité', institution: 'Établissement (université, hôpital, laboratoire...)',
      explain: 'Ce badge confirme que l’identité est réelle. Il ne garantit pas la qualité des travaux.',
      getVerified: 'Faire vérifier mon compte', send: 'Envoyer la demande',
      approve: 'Accepter', reject: 'Refuser', reason: 'Motif du refus (obligatoire)', reasonRequired: 'Le motif est obligatoire.',
      revoke: 'Retirer le badge', verifySection: 'Vérification', verifiedBy: 'Vérifié par l’administration SIB',
      report: 'Signaler', dirTitle: 'Professionnels', all: 'Tous', type: 'Type', country: 'Pays'
    },
    en: {
      verified: 'Verified account: details reviewed by the team',
      doctor: 'Verified Doctor', student: 'Verified Student', professor: 'Verified Professor', researcher: 'Verified Researcher',
      director: 'Verified Director', resident: 'Verified Resident Doctor', pharmacist: 'Verified Pharmacist', dentist: 'Verified Dentist', nurse: 'Verified Nurse', biologist: 'Verified Biologist',
      n_doctor: 'Doctor', n_student: 'Medical Student', n_professor: 'Professor', n_researcher: 'Researcher', n_director: 'Director', n_resident: 'Resident Doctor', n_pharmacist: 'Pharmacist', n_dentist: 'Dentist', n_nurse: 'Nurse / Health Technician', n_biologist: 'Biologist',
      level: 'Verification category', specialty: 'Specialty', institution: 'Institution (university, hospital, lab...)',
      explain: 'This badge confirms the person’s identity is real. It does not vouch for research quality.',
      emailLbl: 'Email', hint: 'Likely institution (from email)',
      needInfo: 'Add a file or a note (ORCID / council number...) so we can review.',
      reviewNote: 'An admin will review your details; the badge is only given after approval. A student card cannot qualify for a doctor badge. Documents stay private and are kept securely by the administration only.',
      reviewInstruction: 'Check the submitted evidence carefully. Select only the professional category that the evidence actually supports.',
      getVerified: 'Get verified', docType: 'Document type',
      student_card: 'Student card', diploma: 'Diploma / certificate', medical_council: 'Medical council number / license', orcid: 'ORCID', other: 'Other document',
      note: 'Note (e.g. ORCID iD)', file: 'File (JPG, PNG or PDF, 15MB max)',
      send: 'Submit request', sending: 'Sending...', sent: 'Request received. We will review it, and the document stays stored privately with us.',
      alreadyPending: 'You already have a pending request. Please wait for the decision.',
      tooBig: 'File too large (15MB max).', badType: 'File type not accepted.', noFile: 'Choose a file.',
      login: 'You must be signed in.', yourRequests: 'Your requests',
      pending: 'Pending', approved: 'Approved', rejected: 'Rejected', revoked: 'Revoked',
      error: 'Something went wrong. Please try again.',
      adminTitle: 'Verification requests', none: 'No requests.', view: 'View document',
      approve: 'Approve', reject: 'Reject', reason: 'Rejection reason (required)', reasonRequired: 'A reason is required.',
      notAdmin: 'Not allowed.', user: 'User',
      verifiedUsers: 'Verified accounts', revoke: 'Withdraw badge', revokePrompt: 'Reason for withdrawing the badge (required)',
      reportsTitle: 'Reports', reviewed: 'Reviewed', dismiss: 'Dismiss', logTitle: 'Decision log',
      verifySection: 'Verification', verifiedBy: 'Verified by SIB administration', verifiedOn: 'Verified on', verifCode: 'Verification ID', expires: 'Verification expires',
      citations: 'Citations', changeType: 'Request a category change',
      report: 'Report', reportPrompt: 'Why do you doubt this account? (at least 5 characters)', reportSent: 'Report received. Thank you.', reportDup: 'You already reported this account.',
      dirTitle: 'Our Professionals', dirSearch: 'Search by name or specialty...', all: 'All', type: 'Type', country: 'Country',
      followers: 'Followers', researches: 'Researches', collab: 'Open to collaboration', noResults: 'No one matches this selection.',
      sortFollowers: 'Most followed', sortResearches: 'Most researches', sortNewest: 'Newly verified', sortBy: 'Sort by'
    }
  };
  var CRED_TYPES = ['baccalaureate','licence','master','doctorate','other_diploma','professional_certificate','professional_accreditation'];
  Object.assign(T.ar, {
    credType: 'نوع الشهادة (اختياري)', credTitle: 'اسم الشهادة (مثلا: دكتوراه في الطب)', credYear: 'سنة الحصول عليها',
    cred_baccalaureate: 'البكالوريا', cred_licence: 'الإجازة', cred_master: 'الماستر', cred_doctorate: 'الدكتوراه',
    cred_other_diploma: 'دبلوم آخر', cred_professional_certificate: 'شهادة مهنية', cred_professional_accreditation: 'اعتماد مهني',
    credBadYear: 'السنة غير صحيحة.', credsTitle: 'الشهادات الموثقة',
    kindLbl: 'نوع التوثيق', kind_sib: 'توثيق SIB: راجعت الإدارة الوثيقة', kind_official: 'اعتماد رسمي: جهة مختصة أكدت الشهادة',
    kindShortSib: 'توثيق SIB', kindShortOfficial: 'اعتماد رسمي', accBody: 'الجهة المعتمِدة', accBodyRequired: 'اسم الجهة المعتمِدة إجباري.',
    requestedCred: 'الشهادة المطلوبة',
    accBy: 'موثّق من طرف', accWord: 'معتمد', accProfession: 'المهنة', accLevel: 'المستوى', accDegrees: 'الشهادات', accUniversity: 'الجامعة', accFaculty: 'الكلية', accAllResearch: 'عرض جميع أبحاثي',
    docsBtn: 'الوثائق المحفوظة', noDocs: 'ما كاين حتى وثيقة محفوظة.'
  });
  Object.assign(T.en, {
    credType: 'Certificate type (optional)', credTitle: 'Certificate name (e.g. Doctor of Medicine)', credYear: 'Year obtained',
    cred_baccalaureate: 'Baccalaureate', cred_licence: 'Licence', cred_master: 'Master', cred_doctorate: 'Doctorate',
    cred_other_diploma: 'Other diploma', cred_professional_certificate: 'Professional certificate', cred_professional_accreditation: 'Professional accreditation',
    credBadYear: 'The year is not valid.', credsTitle: 'Verified certificates',
    kindLbl: 'Verification type', kind_sib: 'SIB verification: the admin reviewed the document', kind_official: 'Official accreditation: a competent body confirmed the certificate',
    kindShortSib: 'SIB verification', kindShortOfficial: 'Official accreditation', accBody: 'Accrediting body', accBodyRequired: 'The accrediting body name is required.',
    requestedCred: 'Requested certificate',
    accBy: 'Verified by', accWord: 'Accredited', accProfession: 'Profession', accLevel: 'Level', accDegrees: 'Degrees', accUniversity: 'University', accFaculty: 'Faculty', accAllResearch: 'View all my research',
    docsBtn: 'Stored documents', noDocs: 'No stored document.'
  });
  function t(key) { return (T[lang] && T[lang][key]) || T.en[key] || key; }

  var COLORS = { doctor:'#3b82f6', student:'#0ea5e9', professor:'#1d4ed8', researcher:'#7c3aed', director:'#0f766e', resident:'#6366f1', pharmacist:'#059669', dentist:'#0891b2', nurse:'#db2777', biologist:'#b45309' };
  var ICONS = {
    doctor: '<path d="M7 4v5a5 5 0 0 0 10 0V4M12 14v2a4 4 0 0 0 8 0v-1"/><circle cx="20" cy="13" r="2"/>',
    student: '<path d="M2 9 12 4l10 5-10 5L2 9Z"/><path d="M6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',
    professor: '<path d="M3 20h18M5 20V9h14v11M3 9l9-5 9 5M9 12v5m6-5v5"/>',
    researcher: '<path d="M9 3h6M11 3v6l-5 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-5-9V3M8 15h8"/><circle cx="16.5" cy="17" r="1"/>',
    director: '<path d="M4 21V5l8-2 8 2v16M9 21v-4h6v4M8 9h2m4 0h2M8 13h2m4 0h2"/>',
    resident: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    pharmacist: '<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-35 12 12)"/><path d="M10.5 8.5l5 5"/>',
    dentist: '<path d="M7 4c-2 0-3 2-3 4 0 3 2 4 2 8 0 2 1 4 2 4s1-3 2-4h2c1 1 1 4 2 4s2-2 2-4c0-4 2-5 2-8 0-2-1-4-3-4-2 0-3 1-5 1S9 4 7 4Z"/>',
    nurse: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z"/><path d="M12 9v5M9.5 11.5h5"/>',
    biologist: '<path d="M7 3c0 6 10 6 10 12M17 3c0 6-10 6-10 12"/><path d="M8 7h8M8 17h8"/>'
  };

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
  function svgIcon(level, size) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    if (size) { svg.setAttribute('width', size); svg.setAttribute('height', size); }
    svg.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[level] || '') + '</g>';
    return svg;
  }
  function tickNode() {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<circle cx="12" cy="12" r="11" fill="#367f83"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#e9eef4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
    return s;
  }
  function fmtDate(d) { try { return new Date(d).toISOString().slice(0, 10); } catch (e) { return ''; } }

  function injectCss() {
    injectHeroCss();
    if (document.getElementById('sib-verify-css')) return;
    var s = document.createElement('style');
    s.id = 'sib-verify-css';
    s.textContent =
      '.sib-vbadge{display:inline-flex;align-items:center;gap:5px;vertical-align:middle;margin-inline-start:7px;padding:4px 10px;border:1px solid var(--c);border-radius:999px;color:var(--c);background:color-mix(in srgb,var(--c) 12%,#fcfdfe);font:600 12px/1.2 system-ui;cursor:pointer}' +
      '.sib-vbadge svg{width:16px;height:16px;display:block;flex:none}' +
      '.sib-vbox{border:1px solid #d5dee8;border-radius:12px;padding:16px;margin:12px 0;background:#fcfdfe;color:#263746;max-width:640px}' +
      '.sib-vbox h3{margin:0 0 10px;font-size:1.05rem}' +
      '.sib-vbox h4{margin:16px 0 6px;font-size:.98rem}' +
      '.sib-vbox label{display:block;margin:10px 0 4px;font-size:.9rem}' +
      '.sib-vbox select,.sib-vbox input[type=text],.sib-vbox input[type=file],.sib-vlevel{width:100%;box-sizing:border-box;padding:8px;border:1px solid #d5dee8;border-radius:8px;background:#fcfdfe;font:inherit}' +
      '.sib-vbtn{margin-top:12px;padding:9px 16px;border:0;border-radius:8px;background:#16466d;color:#fff;font:inherit;cursor:pointer}' +
      '.sib-vbtn.alt{background:#b3402f}.sib-vbtn.ghost{background:#f5f7fa;color:#263746}' +
      '.sib-vbtn[disabled]{opacity:.6;cursor:default}' +
      '.sib-vmsg{margin-top:10px;font-size:.9rem}' +
      '.sib-vrow{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid #e9eef4;font-size:.9rem}' +
      '.sib-vactions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}' +
      '.sib-vsec dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0}.sib-vsec dt{color:#526477}.sib-vsec dd{margin:0;font-weight:600}' +
      '.sib-dir{display:grid;grid-template-columns:210px 1fr;gap:14px;align-items:start}' +
      '.sib-side{background:#fcfdfe;border:1px solid #d5dee8;border-radius:18px;padding:12px}' +
      '.sib-side h4{margin:10px 0 6px;font-size:.92rem}.sib-side h4:first-child{margin-top:0}' +
      '.sib-chip{display:block;width:100%;text-align:start;margin-bottom:5px;padding:6px 10px;border:1px solid #d5dee8;border-radius:10px;background:#fcfdfe;color:#16466d;font:inherit;font-size:.9rem;cursor:pointer}' +
      '.sib-chip[aria-pressed=true]{background:#367f83;border-color:#367f83;color:#fff}' +
      '.sib-side input,.sib-side select{width:100%;box-sizing:border-box;padding:8px;border:1px solid #d5dee8;border-radius:10px;font:inherit;background:#fcfdfe;margin-bottom:6px}' +
      '.sib-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}' +
      '.sib-card{--c:#3b82f6;direction:ltr;text-align:left;overflow:hidden;border:1px solid #d5dee8;border-radius:22px;background:linear-gradient(135deg,color-mix(in srgb,var(--c) 12%,#fcfdfe),#fcfdfe 60%);box-shadow:0 6px 22px rgba(30,79,216,.08);cursor:pointer}' +
      '.sib-card .top{display:flex;gap:12px;padding:12px}' +
      '.sib-card .av{position:relative;flex:none;width:64px;height:64px;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 40%,#fcfdfe));color:#fff;display:grid;place-items:center;font-weight:700;font-size:1.2rem}' +
      '.sib-card .nm{display:flex;align-items:center;gap:6px;font-weight:700;color:#16466d}' +
      '.sib-card .pill{display:inline-flex;align-items:center;gap:6px;margin:6px 0 4px;padding:3px 12px;border-radius:999px;font-weight:600;font-size:.9rem;background:color-mix(in srgb,var(--c) 18%,#fcfdfe);color:color-mix(in srgb,var(--c) 75%,#263746)}' +
      '.sib-card .pill.solid{background:var(--c);color:#fff}' +
      '.sib-card .sp{font-size:.85rem;color:#526477}' +
      '.sib-card .stats{display:flex;border-top:1px solid #d5dee8}' +
      '.sib-card .stats div{flex:1;padding:8px 4px;text-align:center;font-size:.75rem;color:#526477}' +
      '.sib-card .stats b{display:block;font-size:1.05rem;color:#16466d}' +
      '.sib-card .stats div+div{border-left:1px solid #d5dee8}' +
      '@media (max-width:700px){.sib-dir{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }

  function activeInfo(r) {
    if (r.expires_at && new Date(r.expires_at) <= new Date()) return null;
    return { level: r.level, institution: r.institution, specialty: r.specialty, verified_at: r.verified_at, expires_at: r.expires_at, code: r.verif_code };
  }

  async function loadLevels(ids) {
    var missing = ids.filter(function (id) { return id && !(id in cache); });
    if (!missing.length) return;
    var res = await sb.from('verification_levels')
      .select('user_id, level, institution, specialty, verified_at, expires_at, verif_code').in('user_id', missing);
    missing.forEach(function (id) { cache[id] = null; });
    (res.data || []).forEach(function (r) { cache[r.user_id] = activeInfo(r); });
  }

  function badgeNode(info, userId) {
    if (!info || !COLORS[info.level]) return null;
    var label = t(info.level) + (info.institution ? ' - ' + info.institution : '') + '. ' + t('explain');
    var wrap = el('span', { class: 'sib-vbadge', title: label, role: 'button', tabindex: '0', 'aria-label': label });
    wrap.style.setProperty('--c', COLORS[info.level]);
    wrap.appendChild(svgIcon(info.level));
    wrap.appendChild(el('span', { text: t(info.level) }));
    if (userId) {
      var open = function () { window.dispatchEvent(new CustomEvent('sib-verify-open', { detail: { userId: userId } })); };
      wrap.addEventListener('click', open);
      wrap.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    }
    return wrap;
  }

  async function decorate(root) {
    root = root || document;
    var nodes = Array.prototype.slice.call(root.querySelectorAll('[data-sib-verify]'));
    var ids = nodes.map(function (n) { return n.getAttribute('data-sib-verify'); });
    await loadLevels(ids);
    nodes.forEach(function (n) {
      n.textContent = '';
      var id = n.getAttribute('data-sib-verify');
      var b = badgeNode(cache[id], id);
      if (b) n.appendChild(b);
    });
  }


  // ---------- Official accreditation card ----------
  function injectAccCss() {
    if (document.getElementById('sib-acc-css')) return;
    var s = document.createElement('style');
    s.id = 'sib-acc-css';
    s.textContent =
      '.sib-acc{margin:0 0 16px;border:1px solid #d5dee8;border-radius:22px;overflow:hidden;background:#fcfdfe;box-shadow:0 10px 28px rgba(11,91,99,.12)}' +
      '.sib-acc-head{position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 18px;color:#fff;background:radial-gradient(circle at 85% 20%,rgba(255,255,255,.10),transparent 55%),linear-gradient(135deg,#16466d,#16466d)}' +
      '.sib-acc-by{font-size:1.05rem;opacity:.92}' +
      '.sib-acc-body{display:flex;align-items:center;gap:8px;font-weight:700;font-size:clamp(20px,5.4vw,28px);line-height:1.25;overflow-wrap:anywhere;margin:2px 0 6px}' +
      '.sib-acc-sub{display:flex;align-items:center;gap:6px;font-size:.95rem;opacity:.95}' +
      '.sib-acc-logo{flex:none;width:104px;height:104px}.sib-acc-logo svg{width:100%;height:100%;display:block}' +
      '.sib-acc-rows{margin:12px;padding:6px 14px;border-radius:16px;background:#f5f7fa;border:1px solid #d5dee8}' +
      '.sib-acc-row{display:flex;align-items:center;gap:10px;padding:9px 0}.sib-acc-row+.sib-acc-row{border-top:1px solid #d5dee8}' +
      '.sib-acc-k{display:flex;align-items:center;gap:8px;flex:none;width:112px;color:#16466d;font-size:.9rem}.sib-acc-k svg{width:22px;height:22px;flex:none;color:#16466d}' +
      '.sib-acc-v{flex:1;min-width:0;font-weight:700;color:#16466d;overflow-wrap:anywhere}.sib-acc-v.ltr{direction:ltr;unicode-bidi:plaintext;text-align:start}' +
      '.sib-acc-btn{display:flex;align-items:center;justify-content:center;gap:10px;width:calc(100% - 24px);margin:0 12px 12px;padding:14px;border:0;border-radius:14px;background:#e9eef4;color:#16466d;font-family:inherit;font-weight:700;font-size:1rem;line-height:1.2;cursor:pointer}' +
      '.sib-acc-btn:focus-visible{outline:3px solid #16466d;outline-offset:2px}';
    document.head.appendChild(s);
  }
  var ACC_ICONS = {
    prof: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
    level: '<path d="M5 20V12M10 20V6M15 20v-6M20 20V9"/>',
    degree: '<circle cx="12" cy="9" r="5"/><path d="M9 13.5L8 21l4-2 4 2-1-7.5"/>',
    uni: '<path d="M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/>',
    fac: '<path d="M4 21V8l8-4 8 4v13M9 21v-5h6v5M9 11h.01M15 11h.01"/>',
    spec: '<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15.5 14.8c3 0 5.5 1.7 5.5 4.7"/>',
    orcid: '<circle cx="12" cy="12" r="9"/><path d="M9 8v8M12 8h2.2a2.8 2.8 0 0 1 0 5.6H12z"/>'
  };
  function accIcon(k) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ACC_ICONS[k] + '</g>';
    return svg;
  }
  function laurelLogo() {
    var leaves = '';
    for (var i = 0; i < 10; i++) {
      var deg = 100 - i * 17; // from near the top, down around the sides to the bottom
      [1, -1].forEach(function (side) {
        var a = (side === 1 ? deg : 180 - deg) * Math.PI / 180;
        var cx = 60 + 44 * Math.cos(a), cy = 62 - 44 * Math.sin(a);
        var tang = (side === 1 ? 90 - deg : deg - 90) - (side === 1 ? 35 : -35);
        leaves += '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="4" ry="9" fill="#d1af61" transform="rotate(' + tang.toFixed(0) + ' ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')"/>';
      });
    }
    var d = document.createElement('div');
    d.className = 'sib-acc-logo';
    d.innerHTML = '<svg viewBox="0 0 120 124" aria-hidden="true">' + leaves +
      '<circle cx="60" cy="62" r="32" fill="none" stroke="#d1af61" stroke-width="2.4"/>' +
      '<text x="60" y="64" text-anchor="middle" font-family="system-ui,Arial,sans-serif" font-weight="700" font-size="26" fill="#fcfdfe">SIB</text>' +
      '<circle cx="60" cy="80" r="7.5" fill="#fcfdfe"/><path d="M56.3 80.2l2.7 2.7 4.8-5.2" fill="none" stroke="#16466d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return d;
  }
  async function officialCard(info, off, userId) {
    injectAccCss();
    var prof = null;
    try {
      var pr = await sb.from('profiles').select('role,study_level,degrees,university,faculty,specialty,orcid').eq('id', userId).maybeSingle();
      prof = pr && pr.data || null;
    } catch (e) { prof = null; }
    prof = prof || {};
    var card = el('div', { class: 'sib-acc' });
    var head = el('div', { class: 'sib-acc-head' });
    var txt = el('div', {});
    txt.appendChild(el('div', { class: 'sib-acc-by', text: t('accBy') }));
    var body = el('div', { class: 'sib-acc-body' });
    body.appendChild(el('span', { text: off.accrediting_body })); body.appendChild(tickNode());
    txt.appendChild(body);
    var lvl = t('n_' + info.level);
    var sub = el('div', { class: 'sib-acc-sub' });
    sub.appendChild(tickNode());
    sub.appendChild(el('span', { text: lang === 'ar' ? lvl + ' ' + t('accWord') : t('accWord') + ' ' + lvl }));
    txt.appendChild(sub);
    head.appendChild(txt); head.appendChild(laurelLogo());
    card.appendChild(head);
    var rows = el('div', { class: 'sib-acc-rows' });
    function row(icon, label, val, ltr) {
      if (!val) return;
      var r = el('div', { class: 'sib-acc-row' });
      var k = el('div', { class: 'sib-acc-k' }); k.appendChild(accIcon(icon)); k.appendChild(el('span', { text: label }));
      r.appendChild(k); r.appendChild(el('div', { class: 'sib-acc-v' + (ltr ? ' ltr' : ''), text: String(val) }));
      rows.appendChild(r);
    }
    row('prof', t('accProfession'), prof.role || lvl);
    row('level', t('accLevel'), t('accWord'));
    row('degree', t('accDegrees'), prof.degrees || off.title);
    row('uni', t('accUniversity'), prof.university || off.institution);
    row('fac', t('accFaculty'), prof.faculty);
    row('spec', t('specialty'), prof.specialty || off.specialty || info.specialty);
    row('orcid', 'ORCID', prof.orcid, true);
    card.appendChild(rows);
    var btn = el('button', { class: 'sib-acc-btn', type: 'button', text: t('accAllResearch') });
    btn.addEventListener('click', function () {
      var l = document.getElementById('au-list');
      if (l && l.offsetParent !== null) l.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.dispatchEvent(new CustomEvent('sib-view-research', { detail: { userId: userId } }));
    });
    card.appendChild(btn);
    return card;
  }

  // The "Verification" section of a profile (shown when the badge is tapped).
  async function renderSection(container, userId) {
    injectCss();
    container.textContent = '';
    await loadLevels([userId]);
    var info = cache[userId];
    if (!info) return;
    var box = el('div', { class: 'sib-vbox sib-vsec' });
    box.appendChild(el('h3', { text: t('verifySection') }));
    box.appendChild(el('p', { class: 'sib-vmsg', text: '✓ ' + t('verifiedBy') }));
    var dl = el('dl', {});
    function row(k, v) { if (v) { dl.appendChild(el('dt', { text: k })); dl.appendChild(el('dd', { text: v })); } }
    row(t('verifiedOn'), fmtDate(info.verified_at));
    row(t('level'), t('n_' + info.level));
    row(t('specialty'), info.specialty);
    row(t('institution').split(' (')[0], info.institution);
    row(t('verifCode'), info.code);
    row(t('expires'), info.expires_at ? fmtDate(info.expires_at) : '');
    box.appendChild(dl);
    var accCard = null;
    try {
      var crs = await sb.from('verified_credentials').select('cred_type, title, institution, specialty, year, kind, accrediting_body').eq('user_id', userId).order('year', { ascending: false });
      var cl = crs && crs.data || [];
      var offActive = false;
      try { var oa = await sb.rpc('sib_official_active', { p_user: userId }); offActive = !!(oa && oa.data === true); } catch (e) { offActive = false; }
      var off = offActive ? cl.filter(function (c) { return c.kind === 'official' && c.accrediting_body; })[0] : null;
      if (off) accCard = await officialCard(info, off, userId);
      if (cl.length) {
        box.appendChild(el('h4', { text: t('credsTitle') }));
        cl.forEach(function (c) {
          var item = el('div', { class: 'sib-vrow' });
          var left = el('div', {});
          left.appendChild(el('div', { text: c.title, style: 'font-weight:600' }));
          left.appendChild(el('div', { class: 'sib-vmsg', text: [t('cred_' + c.cred_type), c.institution, c.specialty, c.year].filter(Boolean).join(' · ') }));
          item.appendChild(left);
          item.appendChild(el('span', { class: 'sib-vmsg', style: 'text-align:end;font-weight:600', text: (c.kind === 'official' && offActive) ? '✓ ' + t('kindShortOfficial') : t('kindShortSib') }));
          box.appendChild(item);
        });
      }
    } catch (e) { /* credentials are optional */ }
    box.appendChild(el('p', { class: 'sib-vmsg', text: t('explain') }));
    if (accCard) container.appendChild(accCard);
    container.appendChild(box);
  }

  function reportButton(targetId) {
    var b = el('button', { class: 'sib-vbtn ghost', type: 'button', text: t('report') });
    b.addEventListener('click', async function () {
      var reason = window.prompt(t('reportPrompt'), '');
      if (reason === null) return;
      if (reason.trim().length < 5) { window.alert(t('reasonRequired')); return; }
      var r = await sb.from('sib_verification_reports').insert({ target_id: targetId, reason: reason.trim().slice(0, 1000) });
      if (!r.error) window.alert(t('reportSent'));
      else window.alert(r.error.code === '23505' ? t('reportDup') : t('error'));
    });
    return b;
  }

  var ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

  function specialtySelect(id) {
    if (global.SIBProf) return global.SIBProf.control(id, lang);
    var s = el('select', { id: id });
    s.appendChild(el('option', { value: '', text: '-' }));
    SPECIALTIES.forEach(function (k) { s.appendChild(el('option', { value: k, text: k })); });
    return s;
  }

  async function renderRequestForm(container) {
    injectCss();
    container.textContent = '';
    var u = await sb.auth.getUser();
    var user = u && u.data && u.data.user;
    var box = el('div', { class: 'sib-vbox' });
    box.appendChild(el('h3', { text: t('getVerified') }));
    if (!user) { box.appendChild(el('p', { text: t('login') })); container.appendChild(box); return; }
    await loadLevels([user.id]);
    var mine = badgeNode(cache[user.id], user.id);
    if (mine) box.appendChild(mine);

    var levelSel = el('select', { id: 'sib-v-level' });
    TYPES.forEach(function (k) { levelSel.appendChild(el('option', { value: k, text: t('n_' + k) })); });
    var spec = specialtySelect('sib-v-spec');
    var inst = el('input', { type: 'text', maxlength: '120', id: 'sib-v-inst' });
    var credSel = el('select', { id: 'sib-v-cred' });
    credSel.appendChild(el('option', { value: '', text: '-' }));
    CRED_TYPES.forEach(function (k) { credSel.appendChild(el('option', { value: k, text: t('cred_' + k) })); });
    var credTitle = el('input', { type: 'text', maxlength: '150', id: 'sib-v-ctitle' });
    var credYear = el('input', { type: 'text', inputmode: 'numeric', maxlength: '4', id: 'sib-v-cyear' });
    var sel = el('select', { id: 'sib-v-type' });
    ['student_card', 'diploma', 'medical_council', 'orcid', 'other'].forEach(function (k) { sel.appendChild(el('option', { value: k, text: t(k) })); });
    var note = el('input', { type: 'text', maxlength: '200', id: 'sib-v-note' });
    var file = el('input', { type: 'file', accept: 'image/jpeg,image/png,application/pdf', id: 'sib-v-file' });
    var btn = el('button', { class: 'sib-vbtn', type: 'button', text: t('send') });
    var msg = el('div', { class: 'sib-vmsg', role: 'status' });

    [['sib-v-level', 'level', levelSel], ['sib-v-spec', 'specialty', spec], ['sib-v-inst', 'institution', inst], ['sib-v-cred', 'credType', credSel], ['sib-v-ctitle', 'credTitle', credTitle], ['sib-v-cyear', 'credYear', credYear],
     ['sib-v-type', 'docType', sel], ['sib-v-note', 'note', note], ['sib-v-file', 'file', file]].forEach(function (x) {
      box.appendChild(el('label', { 'for': x[0], text: t(x[1]) })); box.appendChild(x[2]);
    });
    box.appendChild(el('div', { class: 'sib-vmsg', text: t('reviewNote') }));
    box.appendChild(btn); box.appendChild(msg);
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
        list.appendChild(el('div', { class: 'sib-vrow', text: t(x.doc_type) + ' - ' + t(x.status) + (x.admin_note ? ' (' + x.admin_note + ')' : '') }));
      });
    }

    btn.addEventListener('click', async function () {
      msg.textContent = '';
      var f = file.files && file.files[0];
      if (!f && !note.value.trim()) { msg.textContent = t('needInfo'); return; }
      var cy = credYear.value.trim();
      if (cy && (!/^\d{4}$/.test(cy) || +cy < 1950 || +cy > 2100)) { msg.textContent = t('credBadYear'); return; }
      if (f && !ALLOWED[f.type]) { msg.textContent = t('badType'); return; }
      if (f && f.size > 15 * 1024 * 1024) { msg.textContent = t('tooBig'); return; }
      btn.disabled = true; btn.textContent = t('sending');
      try {
        var path = null;
        if (f) {
          path = user.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 10) + '.' + ALLOWED[f.type];
          var up = await sb.storage.from('verification-docs').upload(path, f, { contentType: f.type, upsert: false });
          if (up.error) throw up.error;
        }
        var ins = await sb.from('verification_requests').insert({
          requested_level: levelSel.value, requested_specialty: spec.value || null, requested_institution: inst.value.trim().slice(0, 120) || null,
          doc_type: sel.value, file_path: path, note: note.value.slice(0, 200) || null,
          cred_type: credSel.value || null, cred_title: credTitle.value.trim().slice(0, 150) || null, cred_year: cy ? parseInt(cy, 10) : null
        });
        if (ins.error) {
          if (path) await sb.storage.from('verification-docs').remove([path]);
          throw ins.error;
        }
        msg.textContent = t('sent');
        file.value = ''; note.value = ''; credSel.value = ''; credTitle.value = ''; credYear.value = '';
        await refreshList();
      } catch (e) {
        msg.textContent = (e && e.code === '23505') ? t('alreadyPending') : t('error');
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
    if (adm.error || adm.data !== true) { box.appendChild(el('p', { text: t('notAdmin') })); return; }

    function askReason(promptText) {
      var reason = window.prompt(promptText, '');
      if (reason === null) return null;
      if (!reason.trim()) { window.alert(t('reasonRequired')); return null; }
      return reason.trim();
    }

    async function load() {
      box.querySelectorAll('.sib-vitem').forEach(function (n) { n.remove(); });
      var r = await sb.rpc('sib_pending_requests');
      var rows = r.data || [];
      if (!rows.length) box.appendChild(el('div', { class: 'sib-vitem sib-vmsg', text: t('none') }));
      for (var i = 0; i < rows.length; i++) box.appendChild(await itemNode(rows[i]));

      // Verified accounts (with withdraw)
      var vl = await sb.rpc('sib_verified_list');
      var names = {};
      var vrows = vl.data || [];
      box.appendChild(el('h4', { class: 'sib-vitem', text: t('verifiedUsers') + ' (' + vrows.length + ')' }));
      vrows.forEach(function (v) {
        names[v.user_id] = v.full_name || v.email || v.user_id;
        var row = el('div', { class: 'sib-vitem sib-vrow' });
        var left = el('div', {});
        left.appendChild(el('div', { text: (v.full_name || v.email || v.user_id) + ' - ' + t('n_' + v.level) }));
        left.appendChild(el('div', { class: 'sib-vmsg', text: [v.specialty, v.institution, v.verif_code, fmtDate(v.verified_at)].filter(Boolean).join(' · ') }));
        var rv = el('button', { class: 'sib-vbtn alt', type: 'button', text: t('revoke') });
        rv.addEventListener('click', async function () {
          var reason = askReason(t('revokePrompt'));
          if (!reason) return;
          rv.disabled = true;
          var res = await sb.rpc('sib_revoke_verification', { target: v.user_id, reason: reason });
          if (!res.error) { cache = {}; await load(); } else { rv.disabled = false; window.alert(t('error')); }
        });
        var docsBtn = el('button', { class: 'sib-vbtn', type: 'button', text: t('docsBtn') });
        var docsBox = el('div', { class: 'sib-vmsg' });
        docsBtn.addEventListener('click', async function () {
          docsBox.textContent = '';
          var q = await sb.from('verification_requests').select('*').eq('user_id', v.user_id);
          var ds = (q.data || []).filter(function (d) { return d.file_path; });
          ds.sort(function (a, b) { return String(b.created_at || b.reviewed_at || '').localeCompare(String(a.created_at || a.reviewed_at || '')); });
          if (!ds.length) { docsBox.textContent = t('noDocs'); return; }
          ds.forEach(function (d) {
            var b = el('button', { class: 'sib-vbtn ghost', type: 'button', text: t(d.doc_type) + ' · ' + fmtDate(d.created_at || d.reviewed_at) });
            b.addEventListener('click', async function () {
              var sg = await sb.storage.from('verification-docs').createSignedUrl(d.file_path, 300);
              if (sg.data && sg.data.signedUrl) window.open(sg.data.signedUrl, '_blank', 'noopener'); else window.alert(t('error'));
            });
            docsBox.appendChild(b);
          });
        });
        left.appendChild(docsBtn); left.appendChild(docsBox);
        row.appendChild(left); row.appendChild(rv);
        box.appendChild(row);
      });

      // Reports
      var rp = await sb.from('sib_verification_reports').select('id, target_id, reason, created_at').eq('status', 'new').order('created_at', { ascending: false }).limit(30);
      var reps = rp.data || [];
      if (reps.length) box.appendChild(el('h4', { class: 'sib-vitem', text: t('reportsTitle') + ' (' + reps.length + ')' }));
      reps.forEach(function (x) {
        var row = el('div', { class: 'sib-vitem sib-vrow' });
        row.appendChild(el('div', { text: (names[x.target_id] || x.target_id) + ': ' + x.reason }));
        var acts = el('div', { class: 'sib-vactions' });
        [['reviewed', 'reviewed'], ['dismissed', 'dismiss']].forEach(function (p) {
          var b = el('button', { class: 'sib-vbtn ghost', type: 'button', text: t(p[1]) });
          b.addEventListener('click', async function () {
            b.disabled = true;
            await sb.from('sib_verification_reports').update({ status: p[0] }).eq('id', x.id);
            await load();
          });
          acts.appendChild(b);
        });
        row.appendChild(acts);
        box.appendChild(row);
      });

      // Decision log
      var lg = await sb.from('sib_verification_log').select('action, level, reason, user_id, created_at').order('created_at', { ascending: false }).limit(15);
      if (lg.data && lg.data.length) {
        box.appendChild(el('h4', { class: 'sib-vitem', text: t('logTitle') }));
        lg.data.forEach(function (x) {
          box.appendChild(el('div', { class: 'sib-vitem sib-vrow', text: fmtDate(x.created_at) + ' · ' + t(x.action === 'revoked' ? 'revoked' : x.action) + ' · ' + (x.level ? t('n_' + x.level) : '') + ' · ' + (names[x.user_id] || x.user_id.slice(0, 8)) + (x.reason ? ' · ' + x.reason : '') }));
        });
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
      if (x.requested_institution) left.appendChild(el('div', { text: t('institution').split(' (')[0] + ': ' + x.requested_institution }));
      left.appendChild(el('div', { text: t(x.doc_type) + (x.note ? ' - ' + x.note : '') }));
      var levelPick = el('select', { class: 'sib-vlevel' });
      TYPES.forEach(function (k) { levelPick.appendChild(el('option', { value: k, text: t('n_' + k) })); });
      levelPick.value = TYPES.indexOf(x.requested_level) >= 0 ? x.requested_level : 'researcher';
      var specPick;
      if (global.SIBProf) { specPick = global.SIBProf.control(null, lang); specPick.value = x.requested_specialty || ''; }
      else {
        specPick = el('select', { class: 'sib-vlevel' });
        specPick.appendChild(el('option', { value: '', text: '-' }));
        SPECIALTIES.forEach(function (k) { specPick.appendChild(el('option', { value: k, text: k })); });
        specPick.value = SPECIALTIES.indexOf(x.requested_specialty) >= 0 ? x.requested_specialty : '';
      }
      left.appendChild(el('label', { text: t('level') })); left.appendChild(levelPick);
      left.appendChild(el('label', { text: t('specialty') })); left.appendChild(specPick);

      var cx = null;
      try { var cq = await sb.from('verification_requests').select('cred_type, cred_title, cred_year').eq('id', x.id).maybeSingle(); cx = cq && cq.data; } catch (e) { cx = null; }
      var kindPick = null, bodyIn = null;
      if (cx && cx.cred_type) {
        left.appendChild(el('div', { text: t('requestedCred') + ': ' + t('cred_' + cx.cred_type) + (cx.cred_title ? ' - ' + cx.cred_title : '') + (cx.cred_year ? ' (' + cx.cred_year + ')' : '') }));
        kindPick = el('select', { class: 'sib-vlevel' });
        ['sib', 'official'].forEach(function (k) { kindPick.appendChild(el('option', { value: k, text: t('kind_' + k) })); });
        bodyIn = el('input', { type: 'text', maxlength: '150', class: 'sib-vlevel', placeholder: t('accBody') });
        bodyIn.style.display = 'none';
        kindPick.addEventListener('change', function () { bodyIn.style.display = kindPick.value === 'official' ? '' : 'none'; });
        left.appendChild(el('label', { text: t('kindLbl') })); left.appendChild(kindPick); left.appendChild(bodyIn);
      }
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
      ok.addEventListener('click', async function () {
        ok.disabled = no.disabled = true;
        if (kindPick && kindPick.value === 'official' && !bodyIn.value.trim()) { window.alert(t('accBodyRequired')); ok.disabled = no.disabled = false; return; }
        var res = await sb.rpc('sib_approve_verification', { req_id: x.id, p_level: levelPick.value, p_specialty: specPick.value || null });
        if (!res.error && kindPick) { var cr = await sb.rpc('sib_add_credential', { req_id: x.id, p_kind: kindPick.value, p_body: kindPick.value === 'official' ? bodyIn.value.trim() : null }); if (cr.error) window.alert(t('error')); else if (kindPick.value === 'official') { var pr = await sb.rpc('sib_request_official_payment', { p_user: x.user_id }); if (pr.error) window.alert(t('error')); } }
        if (!res.error) { cache = {}; await load(); } else { ok.disabled = no.disabled = false; window.alert(t('error')); }
      });
      no.addEventListener('click', async function () {
        var reason = askReason(t('reason'));
        if (!reason) return;
        ok.disabled = no.disabled = true;
        var res = await sb.rpc('sib_reject_verification', { req_id: x.id, reason: reason });
        if (!res.error) { await load(); } else { ok.disabled = no.disabled = false; window.alert(t('error')); }
      });
      actions.appendChild(ok); actions.appendChild(no);
      left.appendChild(actions);
      item.appendChild(left);
      return item;
    }

    await load();
  }

  // Colored profile card (same look as the approved design).
  function cardNode(r) {
    var c = COLORS[r.level] || '#3b82f6';
    var card = el('div', { class: 'sib-card', tabindex: '0', role: 'button' });
    card.style.setProperty('--c', c);
    var top = el('div', { class: 'top' });
    var av = el('div', { class: 'av' });
    if (typeof opts.makeAvatar === 'function') { try { av.textContent = ''; av.appendChild(opts.makeAvatar(r.avatar_url, r.full_name, 64)); } catch (e) { av.textContent = ''; } }
    if (!av.firstChild) {
      var parts = String(r.full_name || '?').trim().split(/\s+/);
      av.textContent = (parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '');
    }
    var who = el('div', { class: 'who' });
    var nm = el('div', { class: 'nm' });
    nm.appendChild(el('span', { text: r.full_name || '' }));
    nm.appendChild(tickNode());
    var pill = el('div', { class: 'pill' + (r.level === 'professor' ? ' solid' : '') });
    pill.appendChild(svgIcon(r.level, 16));
    pill.appendChild(el('span', { text: t('n_' + r.level) }));
    who.appendChild(nm); who.appendChild(pill);
    if (r.specialty) who.appendChild(el('div', { class: 'sp', text: r.specialty }));
    if (r.institution) who.appendChild(el('div', { class: 'sp', text: r.institution }));
    top.appendChild(av); top.appendChild(who);
    var stats = el('div', { class: 'stats' });
    function stat(v, l) { var d = el('div', {}); d.appendChild(el('b', { text: v })); d.appendChild(document.createTextNode(l)); return d; }
    stats.appendChild(stat(Number(r.researches || 0).toLocaleString(), t('researches')));
    stats.appendChild(stat(r.followers == null ? '—' : Number(r.followers).toLocaleString(), t('followers')));
    if (r.open_to_collab) stats.appendChild(stat('✓', t('collab')));
    card.appendChild(top); card.appendChild(stats);
    var go = function () { if (typeof opts.onOpenAuthor === 'function') opts.onOpenAuthor(r.id); };
    card.addEventListener('click', go);
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    return card;
  }

  // "Our Professionals" directory: only verified + opted-in people.
  async function renderDirectory(container) {
    injectCss();
    container.textContent = '';
    var res = await sb.from('sib_directory').select('*').limit(500);
    var all = res.data || [];
    var f = { q: '', type: 'all', spec: 'all', country: 'all', sort: 'followers' };

    var wrap = el('div', { class: 'sib-dir' });
    var side = el('aside', { class: 'sib-side' });
    var grid = el('div', { class: 'sib-grid' });
    wrap.appendChild(side); wrap.appendChild(grid);

    var q = el('input', { type: 'text', placeholder: t('dirSearch'), 'aria-label': t('dirSearch') });
    q.addEventListener('input', function () { f.q = q.value.trim().toLowerCase(); draw(); });
    var specSel = el('select', {}); specSel.appendChild(el('option', { value: 'all', text: t('all') }));
    (global.SIBProf ? global.SIBProf.mains() : SPECIALTIES).forEach(function (k) { specSel.appendChild(el('option', { value: k, text: global.SIBProf ? global.SIBProf.mainLabel(k, lang) : k })); });
    specSel.addEventListener('change', function () { f.spec = specSel.value; draw(); });
    var countries = Array.from(new Set(all.map(function (r) { return r.country; }).filter(Boolean))).sort();
    var cSel = el('select', {}); cSel.appendChild(el('option', { value: 'all', text: t('all') }));
    countries.forEach(function (k) { cSel.appendChild(el('option', { value: k, text: k })); });
    cSel.addEventListener('change', function () { f.country = cSel.value; draw(); });
    var sortSel = el('select', {});
    [['followers', 'sortFollowers'], ['researches', 'sortResearches'], ['newest', 'sortNewest']].forEach(function (p) { sortSel.appendChild(el('option', { value: p[0], text: t(p[1]) })); });
    sortSel.addEventListener('change', function () { f.sort = sortSel.value; draw(); });
    var chips = el('div', {});

    side.appendChild(q);
    side.appendChild(el('h4', { text: t('type') })); side.appendChild(chips);
    side.appendChild(el('h4', { text: t('specialty') })); side.appendChild(specSel);
    side.appendChild(el('h4', { text: t('country') })); side.appendChild(cSel);
    side.appendChild(el('h4', { text: t('sortBy') })); side.appendChild(sortSel);

    function drawChips() {
      chips.textContent = '';
      [['all', t('all')]].concat(TYPES.map(function (k) { return [k, t('n_' + k)]; })).forEach(function (p) {
        var b = el('button', { class: 'sib-chip', type: 'button', text: p[1], 'aria-pressed': String(f.type === p[0]) });
        b.addEventListener('click', function () { f.type = p[0]; drawChips(); draw(); });
        chips.appendChild(b);
      });
    }
    function draw() {
      var rows = all.filter(function (r) {
        if (f.type !== 'all' && r.level !== f.type) return false;
        if (f.spec !== 'all' && String(r.specialty || '').split(' › ')[0] !== f.spec) return false;
        if (f.country !== 'all' && r.country !== f.country) return false;
        if (f.q && (String(r.full_name || '') + ' ' + String(r.specialty || '')).toLowerCase().indexOf(f.q) < 0) return false;
        return true;
      });
      rows.sort(function (a, b) {
        if (f.sort === 'researches') return Number(b.researches || 0) - Number(a.researches || 0);
        if (f.sort === 'newest') return new Date(b.verified_at) - new Date(a.verified_at);
        return Number(b.followers || 0) - Number(a.followers || 0);
      });
      grid.textContent = '';
      if (!rows.length) { grid.appendChild(el('p', { class: 'sib-vmsg', text: t('noResults') })); return; }
      rows.forEach(function (r) { grid.appendChild(cardNode(r)); });
    }
    drawChips(); draw();
    container.appendChild(wrap);
  }


  // ---------- Verified hero card (the "Dr. Karim" look) ----------
  function injectHeroCss() {
    if (document.getElementById('sib-hero-css')) return;
    var cad = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64' fill='none' stroke='%231e4fd8' stroke-width='3' stroke-linecap='round'%3E%3Cpath d='M32 6v54M20 14c4-4 8-3 12 0 4-3 8-4 12 0M18 18c5-2 9 0 14 2 5-2 9-4 14-2'/%3E%3Cpath d='M32 24c-8 3-8 9 0 12s8 9 0 12'/%3E%3Ccircle cx='32' cy='6' r='3'/%3E%3C/svg%3E\")";
    var dot = 'content:"✓";position:absolute;inset-inline-end:2px;bottom:2px;width:24px;height:24px;border-radius:50%;background:#34b363;color:#fff;font:700 14px/20px system-ui;text-align:center;border:2px solid #e9eef4;box-sizing:border-box';
    var s = document.createElement('style');
    s.id = 'sib-hero-css';
    s.textContent =
      '.author-card.sib-hero,.sib-hcard{background:linear-gradient(135deg,color-mix(in srgb,var(--c) 14%,#fcfdfe),#fcfdfe 62%);border-color:color-mix(in srgb,var(--c) 30%,#d5dee8)}' +
      '.author-card.sib-hero:before{background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 30%,#fcfdfe))}' +
      '.author-card.sib-hero:after,.sib-hcard:after{content:"";position:absolute;top:12px;inset-inline-end:14px;width:84px;height:84px;background:' + cad + ' no-repeat center/contain;opacity:.12;pointer-events:none}' +
      '.author-card.sib-hero #au-av{position:relative;display:inline-block}' +
      '.author-card.sib-hero #au-av:after{' + dot + '}' +
      '.author-card.sib-hero .author-ident h2{display:inline;margin-inline-end:6px}' +
      '.author-card.sib-hero .author-stat svg,.sib-hstat svg{color:var(--c);fill:currentColor;background:color-mix(in srgb,var(--c) 14%,#fcfdfe);border-radius:50%;padding:8px;box-sizing:content-box}' +
      '.sib-tickbtn{border:0;background:none;padding:0;cursor:pointer;vertical-align:middle;line-height:0;display:inline-block}.sib-tickbtn svg{width:24px;height:24px}' +
      '.sib-hpill{display:flex;width:fit-content;align-items:center;gap:8px;margin:8px 0 6px;padding:6px 16px;border-radius:999px;font-weight:700;font-size:1rem;background:color-mix(in srgb,var(--c) 16%,#fcfdfe);color:color-mix(in srgb,var(--c) 80%,#263746);border:1px solid color-mix(in srgb,var(--c) 25%,#e9eef4)}' +
      '.sib-hpill.solid{background:var(--c);color:#fff;border-color:var(--c)}' +
      '.sib-hsp{color:#526477;font-size:.95rem}.sib-hid{color:#526477;font-size:.8rem;margin-top:4px;direction:ltr;unicode-bidi:plaintext;text-align:start}' +
      '.sib-hcard{--c:#3b82f6;position:relative;overflow:hidden;margin:8px 0 18px;padding:18px 16px 12px;border:1px solid #d5dee8;border-radius:22px;box-shadow:0 10px 28px rgba(35,91,157,.10)}' +
      '.sib-hcard:before{content:"";position:absolute;inset:0 0 auto;height:5px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 30%,#fcfdfe))}' +
      '.sib-htop{display:flex;align-items:center;gap:14px}' +
      '.sib-hav{position:relative;flex:none;width:88px;height:88px;border-radius:50%;border:4px solid #e9eef4;box-shadow:0 3px 14px rgba(34,86,150,.18);background:#fcfdfe}.sib-hav>*{border-radius:50%}.sib-hav:after{' + dot + '}' +
      '.sib-hwho{min-width:0;flex:1}.sib-hname{font-weight:700;font-size:clamp(20px,5vw,28px);color:#16466d;overflow-wrap:anywhere}' +
      '.sib-hstats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:14px;padding-top:12px;border-top:1px solid #d5dee8}' +
      '.sib-hstat{display:flex;align-items:center;justify-content:center;gap:8px;color:#16466d}.sib-hstat+.sib-hstat{border-left:1px solid #d5dee8}.sib-hstat svg{width:20px;height:20px}' +
      '.sib-hstat b{display:block;font-size:18px;color:#16466d;line-height:1.1}.sib-hstat span.l{display:block;font-size:11px;color:#526477}' +
      '.sib-hchange{margin-top:10px}';
    document.head.appendChild(s);
  }
  var STAT_PATHS = {
    r: 'M3 4.5c3.2-1.4 6.2-.8 9 1.1v15c-2.8-1.9-5.8-2.5-9-1.1zm18 0c-3.2-1.4-6.2-.8-9 1.1v15c2.8-1.9 5.8-2.5 9-1.1z',
    f: 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8 0a4 4 0 1 0 0-8 4 4 0 0 0 0 8M1 20v-1c0-3 3-5 7-5s7 2 7 5v1zm13-6c1-.6 2.2-1 3.5-1 3.2 0 5.5 1.8 5.5 4v3h-6v-1c0-2-1.1-3.8-3-5',
    c: 'M5 2h10l5 5v15H5zm9 1.8V8h4.2M8 12h8v1.8H8zm0 4h8v1.8H8z'
  };
  function tickButton(userId, plain) {
    var b = el(plain ? 'span' : 'button', plain ? { class: 'sib-tickbtn' } : { class: 'sib-tickbtn', type: 'button', 'aria-label': t('verifySection') });
    b.appendChild(tickNode());
    if (!plain) b.addEventListener('click', function () { window.dispatchEvent(new CustomEvent('sib-verify-open', { detail: { userId: userId } })); });
    return b;
  }
  function pillNode(level) {
    var p = el('div', { class: 'sib-hpill' + (level === 'professor' ? ' solid' : '') });
    p.appendChild(svgIcon(level, 20)); p.appendChild(el('span', { text: t(level) }));
    return p;
  }
  function infoLines(info, holder) {
    var m = [info.specialty, info.institution].filter(Boolean).join('  •  ');
    if (m) holder.appendChild(el('div', { class: 'sib-hsp', text: m }));
    var idl = [info.code ? 'ID ' + info.code : '', t('verifiedOn') + ' ' + fmtDate(info.verified_at)].filter(Boolean).join(' · ');
    holder.appendChild(el('div', { class: 'sib-hid', text: idl }));
  }

  // Turns the public profile card into the verified look. Returns false (and leaves the normal card) if not verified.
  async function applyHero(card, userId, holder) {
    injectHeroCss();
    card.classList.remove('sib-hero'); card.style.removeProperty('--c'); holder.textContent = '';
    await loadLevels([userId]);
    var info = cache[userId];
    if (!info || !COLORS[info.level]) return false;
    card.classList.add('sib-hero'); card.style.setProperty('--c', COLORS[info.level]);
    holder.appendChild(tickButton(userId)); holder.appendChild(pillNode(info.level)); infoLines(info, holder);
    return true;
  }

  async function heroStats(userId) {
    var out = { r: '—', f: '—', c: '—' };
    try {
      var s = await sb.rpc('sib_profile_stats', { target_user: userId });
      var x = s.data && s.data[0];
      if (x) { out.r = Number(x.research_count).toLocaleString(); if (x.follower_count != null) out.f = Number(x.follower_count).toLocaleString(); }
      var rs = await sb.from('researches').select('doi').eq('author_id', userId).eq('status', 'approved');
      var dois = Array.from(new Set((rs.data || []).map(function (r) { return (r.doi || '').trim(); }).filter(Boolean))).slice(0, 20);
      if (dois.length) {
        var counts = await Promise.all(dois.map(async function (d) {
          var clean = d.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
          var r = await fetch('https://api.openalex.org/works/https://doi.org/' + encodeURIComponent(clean));
          if (!r.ok) return 0;
          var w = await r.json();
          return Number(w.cited_by_count) || 0;
        }));
        out.c = counts.reduce(function (a, b) { return a + b; }, 0).toLocaleString();
      }
    } catch (e) { /* keep placeholders */ }
    return out;
  }

  // Standalone verified card for the member's own profile page.
  async function renderHero(container, profile, userId, o) {
    injectCss(); injectHeroCss();
    container.textContent = '';
    await loadLevels([userId]);
    var info = cache[userId];
    if (!info || !COLORS[info.level]) return false;
    var card = el('div', { class: 'sib-hcard' });
    card.style.setProperty('--c', COLORS[info.level]);
    var top = el('div', { class: 'sib-htop' });
    var av = el('div', { class: 'sib-hav' });
    if (typeof opts.makeAvatar === 'function') { try { av.appendChild(opts.makeAvatar(profile.avatar_url, profile.full_name, 80)); } catch (e) { /* ignore */ } }
    var who = el('div', { class: 'sib-hwho' });
    var nm = el('div', { class: 'sib-hname' });
    nm.appendChild(el('span', { text: profile.full_name || '' })); nm.appendChild(document.createTextNode(' ')); nm.appendChild(tickButton(userId, true));
    who.appendChild(nm); who.appendChild(pillNode(info.level)); infoLines(info, who);
    top.appendChild(av); top.appendChild(who);
    var stats = el('div', { class: 'sib-hstats' });
    var vals = {};
    function stat(k, label) {
      var d = el('div', { class: 'sib-hstat' });
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = '<path d="' + STAT_PATHS[k] + '"/>';
      var b = el('b', { text: '…' }); vals[k] = b;
      var box = el('div', {}); box.appendChild(b); box.appendChild(el('span', { class: 'l', text: label }));
      d.appendChild(svg); d.appendChild(box); stats.appendChild(d);
    }
    stat('r', t('researches')); stat('f', t('followers')); stat('c', t('citations'));
    card.appendChild(top); card.appendChild(stats);
    container.appendChild(card);
    var sec = el('div', {}); container.appendChild(sec);
    renderSection(sec, userId);
    if (o && typeof o.onChange === 'function') {
      var ch = el('button', { class: 'sib-vbtn ghost sib-hchange', type: 'button', text: t('changeType') });
      ch.addEventListener('click', function () { ch.remove(); o.onChange(); });
      container.appendChild(ch);
    }
    heroStats(userId).then(function (s) { vals.r.textContent = s.r; vals.f.textContent = s.f; vals.c.textContent = s.c; });
    return true;
  }

  global.SIBVerify = {
    init: function (client, options) {
      sb = client; opts = options || {};
      if (opts.lang && T[opts.lang]) lang = opts.lang;
      injectCss();
    },
    setLang: function (l) { if (T[l]) lang = l; },
    clearCache: function () { cache = {}; },
    loadLevels: loadLevels,
    badge: badgeNode,
    levelOf: function (id) { return cache[id] || null; },
    isVerified: function (id) { return !!cache[id]; },
    decorate: decorate,
    renderRequestForm: renderRequestForm,
    renderAdminPanel: renderAdminPanel,
    renderSection: renderSection,
    renderDirectory: renderDirectory,
    applyHero: applyHero,
    renderHero: renderHero,
    reportButton: reportButton,
    cardNode: cardNode
  };
})(window);
