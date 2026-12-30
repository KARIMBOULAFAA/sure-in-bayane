/* Scientific Collaboration Workspace: ar / fr / en, following the site setting (localStorage sib_lang). */
(function (w) {
  'use strict';
  var lang = 'ar';
  try { lang = localStorage.getItem('sib_lang') || 'ar'; } catch (e) {}
  var i = { ar: 0, fr: 1, en: 2 }[lang]; if (i === undefined) { i = 0; lang = 'ar'; }
  var D = {
    ws: 'مساحة التعاون العلمي|Espace de collaboration scientifique|Scientific Collaboration Workspace',
    wsSub: 'مشاريعك وفرقك وملفاتك في مكان واحد|Vos projets, équipes et fichiers au même endroit|Your projects, teams and files in one place',
    home: 'الرئيسية|Accueil|Home', loading: 'جارٍ التحميل…|Chargement…|Loading…',
    signin: 'سجّل الدخول من الصفحة الرئيسية، ثم افتح مساحة التعاون.|Connectez-vous depuis l’accueil, puis ouvrez l’espace.|Sign in from the home page, then open the workspace.',
    expired: 'انتهت الجلسة. سجّل الدخول من الصفحة الرئيسية.|Session expirée. Reconnectez-vous.|Your session ended. Sign in again.',
    projects: 'المشاريع العلمية|Projets scientifiques|Scientific projects', teams: 'فرق البحث|Équipes de recherche|Research teams',
    invites: 'دعوات التعاون|Invitations|Invitations', shared: 'الملفات المشتركة|Fichiers partagés|Shared files', activity: 'أنشطتي العلمية|Mes activités|My activity',
    newTeam: 'إنشاء مجموعة|Créer un groupe|Create a team', joinCode: 'الانضمام برمز|Rejoindre par code|Join with a code',
    codePh: 'رمز الدعوة|Code d’invitation|Invite code', join: 'انضمام|Rejoindre|Join', cancel: 'إلغاء|Annuler|Cancel',
    codeRequested: 'وصل طلبك إلى قائد المجموعة «{t}». ستدخل بعد موافقته.|Demande envoyée au responsable de « {t} ». Accès après son accord.|Request sent to the leader of “{t}”. You get in once they approve.',
    codePending: 'طلبك قيد المراجعة.|Votre demande est en attente.|Your request is pending.',
    codeInvited: 'لديك دعوة في انتظارك. اقبلها من «دعوات التعاون».|Une invitation vous attend dans « Invitations ».|You already have an invitation under “Invitations”.',
    codeMember: 'أنت عضو في هذه المجموعة.|Vous êtes déjà membre.|You are already a member.',
    codeInvalid: 'الرمز غير صالح أو انتهت صلاحيته.|Code invalide ou expiré.|Invalid or expired code.',
    codeOff: 'الانضمام بالرمز لم يُفعَّل بعد على قاعدة البيانات.|L’adhésion par code n’est pas encore activée.|Joining by code is not enabled on the database yet.',
    emptyProjects: 'لا توجد مشاريع بعد. أنشئ بحثاً من تبويب «الأبحاث» داخل إحدى مجموعاتك.|Aucun projet. Créez une recherche dans l’onglet « Recherches » d’un groupe.|No projects yet. Create one from a team’s Research tab.',
    myTeams: 'مجموعاتي|Mes groupes|My teams', discover: 'مجموعات متاحة للانضمام|Groupes disponibles|Teams you can join',
    search: 'ابحث…|Rechercher…|Search…', emptyTeams: 'لم تنضم إلى أي مجموعة بعد.|Vous n’avez rejoint aucun groupe.|You have not joined a team yet.',
    noResult: 'لا توجد نتائج.|Aucun résultat.|No results.', open: 'فتح|Ouvrir|Open', askJoin: 'طلب الانضمام|Demander à rejoindre|Request to join', joinNow: 'انضمام|Rejoindre|Join',
    needVerified: 'الانضمام المباشر يتطلب حساباً موثقاً. يمكنك الانضمام بدعوة أو برمز من قائد المجموعة.|L’adhésion directe exige un compte vérifié. Utilisez une invitation ou un code.|Direct joining needs a verified account. Use an invitation or a code from the leader.',
    createNeedsVerified: 'إنشاء المجموعات متاح للحسابات الموثقة.|La création de groupes est réservée aux comptes vérifiés.|Creating teams needs a verified account.',
    'public': 'عامة|Public|Public', approval: 'بطلب موافقة|Sur approbation|Approval needed', 'private': 'خاصة|Privé|Private',
    members1: '{n} عضو|{n} membre(s)|{n} member(s)', leader: 'قائد المجموعة|Responsable|Team leader',
    verified: 'SIB Verified|SIB Verified|SIB Verified', unverified: 'غير موثق|Non vérifié|Not verified',
    forMe: 'دعوات موجهة إليّ|Invitations reçues|Invitations for me', myReq: 'طلباتي المعلقة|Mes demandes|My pending requests', toApprove: 'طلبات تنتظر موافقتي|À approuver|Waiting for my approval',
    accept: 'قبول|Accepter|Accept', reject: 'رفض|Refuser|Decline', withdraw: 'سحب الطلب|Retirer|Withdraw', nothing: 'لا يوجد شيء هنا.|Rien pour le moment.|Nothing here.',
    all: 'الكل|Tout|All', images: 'الصور|Images|Images', docs: 'المستندات|Documents|Documents', audio: 'الصوت|Audio|Audio',
    emptyFiles: 'لا توجد ملفات مشتركة بعد.|Aucun fichier partagé.|No shared files yet.', by: 'بواسطة {n}|par {n}|by {n}', fileErr: 'تعذر فتح الملف.|Impossible d’ouvrir le fichier.|Could not open the file.',
    myTasks: 'مهامي المتبقية|Mes tâches ouvertes|My open tasks', upcoming: 'اجتماعات قادمة|Réunions à venir|Upcoming meetings', recent: 'آخر ما قمت به|Mes dernières actions|My recent actions',
    loadErr: 'تعذر التحميل. أعد المحاولة.|Échec du chargement. Réessayez.|Could not load. Try again.',
    back: 'مساحة التعاون|Espace|Workspace', more: 'المزيد|Plus|More', less: 'أقل|Moins|Less', member: 'عضو|Membre|Member', researcher: 'باحث|Chercheur|Researcher',
    tChat: 'الدردشة|Discussion|Chat', tMembers: 'الأعضاء|Membres|Members', tFiles: 'الملفات|Fichiers|Files', tResearch: 'الأبحاث|Recherches|Research', tTasks: 'المهام|Tâches|Tasks', tMeetings: 'الاجتماعات|Réunions|Meetings', tRefs: 'المراجع|Références|References', tNotif: 'الإشعارات|Notifications|Notifications', tAudit: 'السجل|Journal|Log',
    notMember: 'يجب أن تكون عضواً مقبولاً لفتح هذه المجموعة.|Vous devez être membre accepté.|You must be an accepted member.',
    rOwner: 'قائد المجموعة|Responsable|Leader', rAdmin: 'مشرف|Administrateur|Admin', rReviewer: 'مراجع|Relecteur|Reviewer',
    inviteCode: 'رمز الدعوة|Code d’invitation|Invite code', codeHelp: 'صالح 14 يوماً. كل من يستعمله يرسل طلباً، ولا يدخل إلا بعد موافقتك.|Valable 14 jours. Chaque usage crée une demande que vous approuvez.|Valid 14 days. Each use files a request that you approve.',
    makeCode: 'إنشاء رمز|Générer un code|Create code', newCode: 'رمز جديد (يلغي القديم)|Nouveau code (annule l’ancien)|New code (replaces old)', revoke: 'إلغاء الرمز|Désactiver|Disable', copy: 'نسخ|Copier|Copy', copied: 'تم النسخ|Copié|Copied',
    rules: 'قوانين المجموعة|Règles du groupe|Team rules', noRules: 'لم تُحدد قوانين بعد.|Aucune règle.|No rules yet.', editRules: 'تعديل القوانين|Modifier|Edit rules', save: 'حفظ|Enregistrer|Save', saved: 'تم الحفظ|Enregistré|Saved',
    invite: 'دعوة باحث|Inviter un chercheur|Invite a researcher', inviteQ: 'الاسم أو @username|Nom ou @identifiant|Name or @username', find: 'بحث|Chercher|Find', sendInvite: 'دعوة|Inviter|Invite', invited: 'تم إرسال الدعوة|Invitation envoyée|Invitation sent',
    waiting: 'في انتظار رده|En attente|Awaiting reply', requested: 'طلب انضمام|Demande|Join request',
    makeAdmin: 'تعيين مشرفاً|Nommer administrateur|Make admin', unAdmin: 'إلغاء صفة المشرف|Retirer le rôle|Remove admin', remove: 'إزالة|Retirer|Remove', ban: 'حظر|Bannir|Ban', unban: 'رفع الحظر|Débannir|Unban', banned: 'المحظورون|Bannis|Banned', leave: 'الخروج من المجموعة|Quitter le groupe|Leave team', cancelInvite: 'إلغاء الدعوة|Annuler l’invitation|Cancel invite',
    manage: 'إدارة|Gérer|Manage', sure: 'متأكد؟|Confirmer ?|Are you sure?', failed: 'تعذر تنفيذ العملية.|Action impossible.|Action failed.',
    message: 'اكتب رسالة…  (@ للإشارة)|Message…  (@ pour mentionner)|Message…  (@ to mention)', send: 'إرسال|Envoyer|Send', attach: 'إرفاق ملف|Joindre|Attach', record: 'تسجيل صوتي|Message vocal|Voice message', stop: 'إيقاف|Arrêter|Stop',
    reply: 'رد|Répondre|Reply', edit: 'تعديل|Modifier|Edit', del: 'حذف|Supprimer|Delete', pin: 'تثبيت|Épingler|Pin', unpin: 'إلغاء التثبيت|Désépingler|Unpin', report: 'تبليغ|Signaler|Report',
    edited: 'معدّلة|modifié|edited', pinned: 'مثبتة|Épinglé|Pinned', fMsgs: 'الرسائل|Messages|Messages', fFiles: 'الملفات|Fichiers|Files', fLinks: 'الروابط|Liens|Links', fPinned: 'الإعلانات والقرارات|Annonces et décisions|Announcements & decisions',
    searchChat: 'ابحث في المحادثة|Rechercher dans la discussion|Search this chat', older: 'رسائل أقدم|Messages plus anciens|Older messages', noMsgs: 'لا توجد رسائل بعد. ابدأ النقاش.|Aucun message. Lancez la discussion.|No messages yet. Start the discussion.',
    today: 'اليوم|Aujourd’hui|Today', yesterday: 'أمس|Hier|Yesterday', editing: 'تعديل الرسالة|Modification|Editing', replyTo: 'رد على {n}|Réponse à {n}|Replying to {n}',
    phi: 'أؤكد أن المرفق لا يحتوي على أي معطيات تحدد هوية مريض|Je confirme que la pièce jointe ne permet d’identifier aucun patient|I confirm the attachment contains no patient-identifying data',
    phiNeed: 'أكد أولاً أن المرفق خالٍ من معطيات المريض.|Confirmez d’abord l’absence de données patient.|Confirm there is no patient data first.',
    tooBig: 'الملف أكبر من 15 MB.|Fichier de plus de 15 Mo.|File is larger than 15 MB.', sendErr: 'تعذر الإرسال.|Envoi impossible.|Could not send.', noMic: 'تعذر الوصول إلى الميكروفون.|Micro inaccessible.|Cannot use the microphone.',
    delMsg: 'حذف هذه الرسالة نهائياً؟|Supprimer définitivement ?|Delete this message permanently?', agree: 'أوافق على القوانين|J’accepte les règles|I accept the rules',
    imageWord: 'صورة|Image|Image', fileWord: 'ملف مرفق|Fichier joint|Attachment', voiceWord: 'رسالة صوتية|Message vocal|Voice message', close: 'إغلاق|Fermer|Close'
  };
  var loc = { ar: 'ar-MA', fr: 'fr-FR', en: 'en-GB' }[lang];
  function T(k, v) {
    var s = D[k] ? D[k].split('|')[i] : k;
    if (v) Object.keys(v).forEach(function (x) { s = s.replace('{' + x + '}', v[x]); });
    return s;
  }
  T.lang = lang; T.dir = lang === 'ar' ? 'rtl' : 'ltr';
  T.date = function (d) { return d ? new Date(d).toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  T.time = function (d) { return d ? new Date(d).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }) : ''; };
  T.dateTime = function (d) { return d ? T.date(d) + ' · ' + T.time(d) : ''; };
  T.day = function (d) {
    var x = new Date(d), n = new Date(), a = new Date(x.getFullYear(), x.getMonth(), x.getDate()), b = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    var diff = Math.round((b - a) / 864e5);
    return diff === 0 ? T('today') : diff === 1 ? T('yesterday') : T.date(d);
  };
  w.SIBT = T;
})(window);
