/*!
 * SIB Professions - full list of medical and health professions, each with its own sub-specialties.
 * The member picks a profession first; the second list then shows only that profession's options
 * (Nursing -> general, ICU, pediatric, emergency; Radiology -> X-ray, CT, MRI, ultrasound ...).
 *
 *   SIBProf.control(id, lang)        -> <div> with two linked lists; .value is "Surgery > Orthopedic surgery" (English keys)
 *   SIBProf.attach(hiddenInput, o)   -> shows the two lists before a hidden <input> and keeps its value in sync
 *   SIBProf.sync(hiddenInput)        -> re-reads the input's value into the lists (after a profile is loaded)
 *   SIBProf.mains()                  -> English names of all professions (for filters)
 *   SIBProf.mainOf(value)            -> the profession part of a stored value
 */
(function (global) {
  'use strict';

  var SEP = ' › ';
  // [English key, Arabic, French, [[sub English, sub Arabic], ...]]
  var D = [
    ['General Medicine', 'الطب العام', 'Médecine générale', [['Medical basics', 'أساسيات الطب'], ['Human anatomy', 'التشريح البشري']]],
    ['Internal Medicine', 'الطب الباطني', 'Médecine interne', []],
    ['Anesthesia & Resuscitation', 'التخدير والإنعاش', 'Anesthésie et Réanimation', [['Anesthesia techniques', 'تقنيات التخدير'], ['Resuscitation and intensive care', 'الإنعاش والعناية المركزة'], ['Cardiopulmonary resuscitation', 'الإنعاش القلبي الرئوي'], ['Patient monitoring during surgery', 'مراقبة المريض أثناء العمليات']]],
    ['Emergency Medicine', 'طب المستعجلات', "Médecine d'urgence", [['Emergency medicine', 'طب الطوارئ'], ['First aid', 'الإسعافات الأولية'], ['Critical care management', 'تدبير الحالات الحرجة']]],
    ['Surgery', 'الجراحة', 'Chirurgie', [['General surgery', 'الجراحة العامة'], ['Orthopedic surgery', 'جراحة العظام'], ['Neurosurgery', 'جراحة الأعصاب'], ['Cardiac surgery', 'جراحة القلب'], ['Pediatric surgery', 'جراحة الأطفال']]],
    ['Cardiology', 'أمراض القلب', 'Cardiologie', [['Cardiology', 'أمراض القلب'], ['Electrocardiography (ECG)', 'تخطيط القلب'], ['Cardiac imaging', 'تصوير القلب'], ['Vascular diseases', 'أمراض الشرايين']]],
    ['Radiology', 'الأشعة والتصوير الطبي', 'Radiologie', [['X-ray', 'الأشعة'], ['CT scan', 'السكانير'], ['MRI', 'الرنين المغناطيسي'], ['Ultrasound', 'التصوير بالموجات فوق الصوتية']]],
    ['Laboratory', 'المختبرات الطبية', 'Laboratoire médical', [['Hematology', 'علم الدم'], ['Immunology', 'المناعة'], ['Microbiology', 'الميكروبيولوجيا'], ['Clinical biochemistry', 'الكيمياء الحيوية'], ['Medical tests', 'التحاليل الطبية']]],
    ['Midwifery', 'القبالة والتوليد', 'Maïeutique', [['Pregnancy follow-up', 'متابعة الحمل'], ['Childbirth', 'الولادة'], ['Mother and child care', 'رعاية الأم والطفل']]],
    ['Nursing', 'التمريض', 'Soins infirmiers', [['General nursing', 'التمريض العام'], ['ICU nursing', 'تمريض الإنعاش'], ['Pediatric nursing', 'تمريض الأطفال'], ['Emergency nursing', 'تمريض المستعجلات']]],
    ['Pediatrics', 'طب الأطفال', 'Pédiatrie', []],
    ['Gynecology & Obstetrics', 'طب النساء والتوليد', 'Gynécologie-obstétrique', []],
    ['Neurology', 'طب الأعصاب', 'Neurologie', []],
    ['Dermatology', 'الأمراض الجلدية', 'Dermatologie', []],
    ['Ophthalmology', 'طب العيون', 'Ophtalmologie', []],
    ['ENT', 'طب الأنف والأذن والحنجرة', 'ORL', []],
    ['Dentistry', 'طب الأسنان', 'Médecine dentaire', [['Dental basics', 'أساسيات طب الأسنان'], ['Oral health', 'صحة الفم'], ['Gum disease', 'أمراض اللثة'], ['Sterilization and infection control', 'التعقيم ومكافحة العدوى']]],
    ['Pharmacy', 'الصيدلة', 'Pharmacie', [['Pharmacology', 'علم الأدوية'], ['Clinical pharmacy', 'الصيدلة السريرية'], ['Drug safety', 'سلامة الأدوية'], ['Drug interactions', 'التفاعلات الدوائية']]],
    ['Physiotherapy', 'العلاج الطبيعي', 'Kinésithérapie', [['Physical therapy', 'العلاج الطبيعي'], ['Rehabilitation', 'إعادة التأهيل'], ['Movement therapy', 'العلاج الحركي'], ['Post-injury rehabilitation', 'التأهيل بعد الإصابات']]],
    ['Clinical Nutrition', 'التغذية العلاجية', 'Nutrition clinique', []],
    ['Psychiatry', 'الطب النفسي', 'Psychiatrie', []],
    ['Psychology', 'علم النفس', 'Psychologie', []],
    ['Oncology', 'طب الأورام', 'Oncologie', []],
    ['Nephrology & Dialysis', 'أمراض الكلى وتصفية الدم', 'Néphrologie et Dialyse', []],
    ['Pulmonology', 'أمراض الجهاز التنفسي', 'Pneumologie', []],
    ['Nuclear Medicine', 'الطب النووي', 'Médecine nucléaire', []],
    ['Hospital Sterilization', 'التعقيم الاستشفائي', 'Stérilisation hospitalière', []],
    ['Blood Bank & Transfusion', 'بنك الدم ونقل الدم', 'Transfusion sanguine', []],
    ['Public Health & Epidemiology', 'الصحة العامة والوبائيات', 'Santé publique et Épidémiologie', [['Medical research', 'البحث الطبي'], ['Biostatistics', 'الإحصاء الحيوي'], ['Epidemiology', 'الوبائيات'], ['Research participation', 'المشاركة في الأبحاث'], ['Scientific collaboration', 'التعاون العلمي']]],
    ['Pathology', 'علم الأمراض والتشريح المرضي', 'Anatomopathologie', []],
    ['Occupational Medicine', 'طب الشغل', 'Médecine du travail', []],
    ['Geriatrics', 'طب الشيخوخة', 'Gériatrie', []],
    ['Operating Room Techniques', 'تقنيات غرف العمليات', 'Techniques opératoires', []],
    ['Genetics', 'علم الوراثة', 'Génétique', []],
    ['Gastroenterology', 'أمراض الجهاز الهضمي', 'Gastro-entérologie', []],
    ['Endocrinology & Diabetes', 'أمراض الغدد والسكري', 'Endocrinologie et Diabétologie', []],
    ['Nutrition Medicine', 'طبيب التغذية', 'Médecine nutritionnelle', []],
    ['Dietetics', 'أخصائي الحمية والتغذية', 'Diététique', []],
    ['Rheumatology', 'أمراض الروماتيزم', 'Rhumatologie', []],
    ['Urology', 'المسالك البولية', 'Urologie', []],
    ['Infectious Diseases', 'الأمراض المعدية', 'Maladies infectieuses', []],
    ['Hematology', 'أمراض الدم', 'Hématologie', []],
    ['Clinical Immunology & Allergy', 'المناعة والحساسية', 'Immunologie clinique et Allergologie', []],
    ['Family Medicine', 'طب الأسرة', 'Médecine de famille', []],
    ['Intensive Care Medicine', 'طب الإنعاش', 'Réanimation médicale', []],
    ['Physical Medicine & Rehabilitation', 'الطب الفيزيائي وإعادة التأهيل', 'Médecine physique et de réadaptation', []],
    ['Sports Medicine', 'الطب الرياضي', 'Médecine du sport', []],
    ['Forensic Medicine', 'الطب الشرعي', 'Médecine légale', []],
    ['Neonatology', 'طب حديثي الولادة', 'Néonatologie', []],
    ['Child Psychiatry', 'الطب النفسي للأطفال', 'Pédopsychiatrie', []],
    ['Addiction Medicine', 'طب الإدمان', 'Addictologie', []],
    ['Radiotherapy', 'العلاج بالأشعة', 'Radiothérapie', []],
    ['Medical Genetics', 'الطب الوراثي', 'Génétique médicale', []],
    ['Medical Biology', 'البيولوجيا الطبية', 'Biologie médicale', []],
    ['Vascular Surgery', 'جراحة الأوعية الدموية', 'Chirurgie vasculaire', []],
    ['Thoracic Surgery', 'جراحة الصدر', 'Chirurgie thoracique', []],
    ['Plastic & Reconstructive Surgery', 'جراحة التجميل والتقويم', 'Chirurgie plastique et reconstructrice', []],
    ['Digestive Surgery', 'جراحة الجهاز الهضمي', 'Chirurgie digestive', []],
    ['Maxillofacial Surgery', 'جراحة الوجه والفكين', 'Chirurgie maxillo-faciale', []],
    ['Orthodontics', 'تقويم الأسنان', 'Orthodontie', []],
    ['Speech Therapy', 'تقويم النطق', 'Orthophonie', []],
    ['Orthoptics', 'تقويم البصر', 'Orthoptie', []],
    ['Optometry & Optics', 'البصريات', 'Optique-Optométrie', []],
    ['Audiology', 'قياس وتقويم السمع', 'Audioprothèse', []],
    ['Psychomotor Therapy', 'النفسي الحركي', 'Psychomotricité', []],
    ['Occupational Therapy', 'العلاج الوظيفي', 'Ergothérapie', []],
    ['Podiatry', 'علاج القدم', 'Podologie', []],
    ['Prosthetics & Orthotics', 'الأطراف الاصطناعية وتقويم الأعضاء', 'Orthoprothèse', []],
    ['Radiology Technology', 'تقني الأشعة', 'Technique de radiologie', []],
    ['Laboratory Technology', 'تقني المختبر', 'Technique de laboratoire', []],
    ['Anesthesia Nursing', 'ممرض التخدير والإنعاش', 'Infirmier anesthésiste', []],
    ['Environmental Health', 'الصحة والبيئة', 'Santé environnementale', []],
    ['Medical Social Work', 'المساعدة الاجتماعية في الصحة', 'Assistance sociale en santé', []],
    ['Biomedical Engineering', 'الهندسة البيوطبية', 'Génie biomédical', []],
    ['Health Management', 'تدبير المؤسسات الصحية', 'Management de la santé', []],
    ['Paramedic & Ambulance Technician', 'المسعف / تقني الإسعاف', 'Ambulancier / Paramédic', []],
    ['Dental Technology', 'تقني الأسنان', 'Prothésiste dentaire', []],
    ['Dental Assistant', 'مساعد طبيب الأسنان', 'Assistant dentaire', []],
    ['Pharmacy Technician', 'تقني الصيدلة', 'Préparateur en pharmacie', []],
    ['Pain & Palliative Medicine', 'طب الألم والعلاج التلطيفي', 'Médecine de la douleur et soins palliatifs', []],
    ['Hepatology', 'أمراض الكبد', 'Hépatologie', []],
    ['Sleep Medicine', 'طب النوم', 'Médecine du sommeil', []],
    ['Reproductive Medicine', 'الطب التناسلي والإنجاب المساعد', 'Médecine de la reproduction et PMA', []],
    ['Aesthetic Medicine', 'طب التجميل', 'Médecine esthétique', []],
    ['Tropical Medicine', 'طب الأمراض الاستوائية', 'Médecine tropicale', []],
    ['Respiratory Therapy', 'معالج التنفس', 'Thérapie respiratoire', []],
    ['Cardiovascular Perfusion', 'مختص ضخ الدم القلبي', 'Perfusionniste', []],
    ['Neurophysiology Technology', 'تقني تخطيط الدماغ والأعصاب', 'Technicien en neurophysiologie', []],
    ['Medical Physics', 'الفيزياء الطبية', 'Physique médicale', []],
    ['Health Informatics', 'الإعلاميات الصحية', 'Informatique de santé', []],
    ['Clinical Research Coordination', 'منسق الأبحاث السريرية', 'Attaché de recherche clinique', []],
    ['Genetic Counseling', 'الاستشارة الوراثية', 'Conseil en génétique', []],
    ['Nursing Assistant', 'مساعد التمريض', 'Aide-soignant', []],
    ['Osteopathy', 'تقويم العظام اليدوي', 'Ostéopathie', []],
    ['Medical Student', 'طالب في الطب', 'Étudiant en médecine', []],
    ['Other', 'أخرى', 'Autre', []]
  ];

  function lg(l) { return l === 'ar' ? 'ar' : l === 'fr' ? 'fr' : 'en'; }
  function mainLabel(m, l) { return l === 'ar' ? m[1] : l === 'fr' ? m[2] : m[0]; }
  function subLabel(s, l) { return l === 'ar' ? s[1] : s[0]; }
  function findMain(en) { for (var i = 0; i < D.length; i++) if (D[i][0] === en) return D[i]; return null; }
  function parse(v) { var p = String(v || '').split(SEP); return { main: p[0] || '', sub: p.slice(1).join(SEP) }; }
  function opt(value, text) { var o = document.createElement('option'); o.value = value; o.textContent = text; return o; }

  function control(id, lang) {
    var l = lg(lang);
    var wrap = document.createElement('div');
    wrap.className = 'sib-prof';
    var m = document.createElement('select'), s = document.createElement('select');
    if (id) m.id = id;
    s.style.marginTop = '6px'; s.hidden = true;
    var allow = null; // optional filter: function (englishKey) -> boolean
    function fillMains() {
      m.replaceChildren(opt('', '-'));
      D.forEach(function (x) { if (!allow || allow(x[0])) m.appendChild(opt(x[0], mainLabel(x, l))); });
    }
    function hasOption(v) { for (var i = 0; i < m.options.length; i++) if (m.options[i].value === v) return true; return false; }
    fillMains();
    wrap.appendChild(m); wrap.appendChild(s);

    function fillSubs(mainEn, keep) {
      s.replaceChildren();
      var x = findMain(mainEn);
      if (!x || !x[3].length) { s.hidden = true; return; }
      s.appendChild(opt('', '-'));
      x[3].forEach(function (y) { s.appendChild(opt(y[0], subLabel(y, l))); });
      s.hidden = false;
      if (keep) s.value = keep;
    }
    function fire() { wrap.dispatchEvent(new Event('change', { bubbles: true })); }
    m.addEventListener('change', function () { fillSubs(m.value); });
    // the two <select> change events already bubble; wrap.value is read on demand
    Object.defineProperty(wrap, 'value', {
      get: function () { return m.value ? (s.hidden || !s.value ? m.value : m.value + SEP + s.value) : ''; },
      set: function (v) {
        var p = parse(v);
        for (var i = m.options.length - 1; i > 0; i--) if (m.options[i].getAttribute('data-custom')) m.remove(i);
        if (p.main && !hasOption(p.main)) { var c = opt(p.main, findMain(p.main) ? mainLabel(findMain(p.main), l) : p.main); c.setAttribute('data-custom', '1'); m.appendChild(c); }
        m.value = p.main;
        fillSubs(p.main, p.sub);
      }
    });
    // Show only the professions allowed by fn (null = all). A current value that is no longer allowed is cleared.
    wrap.setFilter = function (fn) {
      var p = parse(wrap.value);
      allow = fn || null; fillMains();
      if (p.main && hasOption(p.main)) { m.value = p.main; fillSubs(p.main, p.sub); } else { m.value = ''; fillSubs(''); }
    };
    // used by the profile form: grey the lists out until the member says who they are
    wrap.setEnabled = function (on) {
      m.disabled = !on; s.disabled = !on;
      if (m.options.length && !m.getAttribute('data-ph')) m.setAttribute('data-ph', m.options[0].textContent);
      if (m.options.length) m.options[0].textContent = on ? m.getAttribute('data-ph') : 'Choose who you are first';
    };
    wrap.__fire = fire;
    return wrap;
  }

  // ---- Which professions each account role can pick (role values are the English ones stored in the profile) ----
  var ALLIED_ONLY = ['Midwifery', 'Nursing', 'Physiotherapy', 'Psychology', 'Dietetics', 'Hospital Sterilization', 'Operating Room Techniques',
    'Speech Therapy', 'Orthoptics', 'Optometry & Optics', 'Audiology', 'Psychomotor Therapy', 'Occupational Therapy', 'Podiatry',
    'Prosthetics & Orthotics', 'Radiology Technology', 'Laboratory Technology', 'Anesthesia Nursing', 'Medical Social Work',
    'Biomedical Engineering', 'Paramedic & Ambulance Technician', 'Dental Technology', 'Dental Assistant', 'Pharmacy Technician',
    'Respiratory Therapy', 'Cardiovascular Perfusion', 'Neurophysiology Technology', 'Medical Physics', 'Health Informatics',
    'Clinical Research Coordination', 'Genetic Counseling', 'Nursing Assistant', 'Osteopathy'];
  var SHARED = ['Pharmacy', 'Dentistry', 'Orthodontics', 'Laboratory', 'Medical Biology', 'Clinical Nutrition', 'Genetics',
    'Blood Bank & Transfusion', 'Public Health & Epidemiology', 'Environmental Health', 'Health Management',
    'Nuclear Medicine', 'Radiotherapy', 'Other'];
  function inList(a, k) { return a.indexOf(k) !== -1; }

  // returns 'hide' (no profession question), null (everything) or a filter function
  function ruleFor(role) {
    switch (role) {
      case 'Medical student': return 'hide';
      case 'Doctor':
      case 'Resident / intern':
        return function (k) { return k !== 'Medical Student' && !inList(ALLIED_ONLY, k); };
      case 'Other health professional':
        return function (k) { return inList(ALLIED_ONLY, k) || inList(SHARED, k); };
      case 'Researcher':
      case 'Professor / lecturer':
        return function (k) { return k !== 'Medical Student'; };
      default: return null;
    }
  }

  // attach(input, { lang, role }): role = <select> element or its id. For the profile form (#p-spec) the role
  // select #p-role is linked automatically, so each account role sees only its own professions.
  function attach(input, o) {
    if (!input || input.__sibProf) return;
    var c = control(null, o && o.lang);
    input.type = 'hidden';
    input.parentNode.insertBefore(c, input);
    c.addEventListener('change', function () { input.value = c.value; input.dispatchEvent(new Event('input', { bubbles: true })); });
    input.__sibProf = c;

    var roleEl = o && o.role;
    if (typeof roleEl === 'string') roleEl = document.getElementById(roleEl);
    if (!roleEl && input.id === 'p-spec') roleEl = document.getElementById('p-role');
    var label = input.id ? document.querySelector('label[for="' + input.id + '"]') : null;

    function applyRole(clearHidden) {
      var rule = roleEl ? ruleFor(roleEl.value) : null;
      var hide = rule === 'hide';
      c.hidden = hide; if (label) label.hidden = hide;
      if (hide) {
        if (clearHidden) { c.value = ''; input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); }
        return;
      }
      var before = c.value;
      c.setFilter(rule);
      c.setEnabled(!roleEl || !!roleEl.value);
      if (c.value !== before) { input.value = c.value; input.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    if (roleEl) {
      input.__sibRole = function () { applyRole(false); };
      roleEl.addEventListener('change', function () { applyRole(true); });
      applyRole(false);
    }
    c.value = input.value;
  }
  function sync(input) {
    if (!input || !input.__sibProf) return;
    if (input.__sibRole) input.__sibRole();          // re-apply the role filter first (role may have just been loaded)
    input.__sibProf.value = input.value;
  }

  // ---- Profile form logic: "I am a" decides which "Study level" choices exist ----
  // Stored values stay exactly as before (English); only the visible wording is clearer and free of "1-2" digits,
  // which break when a browser auto-translates the page into Arabic (right-to-left).
  var ROLE_LABELS = {
    'Medical student': 'Student (medicine or health sciences)',
    'Resident / intern': 'Resident / intern doctor',
    'Other health professional': 'Other health professional (nurse, pharmacist, technician...)'
  };
  var LEVEL_LABELS = {
    'Undergraduate, years 1-2': 'Undergraduate: first and second year',
    'Undergraduate, years 3-4': 'Undergraduate: third and fourth year',
    'Undergraduate, final years': 'Undergraduate: final years',
    'Intern': 'Intern',
    'Resident': 'Resident (specialty training)',
    "Master's student": "Master's student",
    'PhD student': 'PhD / doctoral student',
    'Postdoctoral researcher': 'Postdoctoral researcher',
    'Graduated / practicing': 'Graduated and practicing'
  };
  var LEVELS_BY_ROLE = {
    'Medical student': ['Undergraduate, years 1-2', 'Undergraduate, years 3-4', 'Undergraduate, final years', "Master's student", 'PhD student'],
    'Resident / intern': ['Intern', 'Resident'],
    'Doctor': ['Graduated / practicing'],
    'Researcher': ["Master's student", 'PhD student', 'Postdoctoral researcher', 'Graduated / practicing'],
    'Professor / lecturer': ['Graduated / practicing'],
    'Other health professional': ['Graduated / practicing']
  };

  function initProfileLogic() {
    var role = document.getElementById('p-role'), lvl = document.getElementById('p-level');
    if (!role || !lvl || lvl.__sibLvl) return;
    lvl.__sibLvl = true;
    var desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    var getV = function (el) { return desc.get.call(el); }, setV = function (el, v) { desc.set.call(el, v); };
    var label = document.querySelector('label[for="p-level"]');
    var firstText = lvl.options.length ? lvl.options[0].textContent : '-';

    function relabelRoles() {
      for (var i = 0; i < role.options.length; i++) { var t = ROLE_LABELS[role.options[i].value]; if (t) role.options[i].textContent = t; }
    }
    // keep = value to keep selected; legacy = keep it even if the role no longer offers it (old saved profiles)
    function rebuild(keep, legacy) {
      var r = getV(role), allowed = LEVELS_BY_ROLE[r] || Object.keys(LEVEL_LABELS);
      lvl.replaceChildren();
      var o0 = document.createElement('option'); o0.value = ''; o0.textContent = firstText; lvl.appendChild(o0);
      allowed.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = LEVEL_LABELS[v] || v; lvl.appendChild(o); });
      if (keep && allowed.indexOf(keep) === -1 && legacy) {
        var c = document.createElement('option'); c.value = keep; c.textContent = LEVEL_LABELS[keep] || keep; c.setAttribute('data-custom', '1'); lvl.appendChild(c);
      }
      var has = false; for (var i = 0; i < lvl.options.length; i++) if (lvl.options[i].value === keep) has = true;
      setV(lvl, has ? keep : '');
      if (label) label.textContent = (r && r !== 'Medical student') ? 'Career stage' : 'Study level';
      // nothing to choose until we know who the member is
      if (!r) {
        lvl.replaceChildren(); var w = document.createElement('option'); w.value = ''; w.textContent = 'Choose who you are first'; lvl.appendChild(w); setV(lvl, '');
      }
      lvl.disabled = !r;
    }
    function onRoleChange() {
      var before = getV(lvl);
      rebuild(before, false);
      if (!getV(lvl) && LEVELS_BY_ROLE[getV(role)] && LEVELS_BY_ROLE[getV(role)].length === 1) setV(lvl, LEVELS_BY_ROLE[getV(role)][0]);
      if (getV(lvl) !== before) lvl.dispatchEvent(new Event('change', { bubbles: true }));
    }
    // a profile loaded from the database sets the role and then the level directly (no change event)
    Object.defineProperty(lvl, 'value', { configurable: true, get: function () { return getV(lvl); }, set: function (v) { rebuild(v, true); } });
    Object.defineProperty(role, 'value', { configurable: true, get: function () { return getV(role); }, set: function (v) { setV(role, v); rebuild(getV(lvl), true); } });
    role.addEventListener('change', onRoleChange);
    relabelRoles();
    rebuild(getV(lvl), true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initProfileLogic); else initProfileLogic();

  global.SIBProf = {
    control: control, attach: attach, sync: sync,
    mains: function () { return D.map(function (x) { return x[0]; }); },
    mainLabel: function (en, lang) { var x = findMain(en); return x ? mainLabel(x, lg(lang)) : en; },
    mainOf: function (v) { return parse(v).main; },
    forRole: function (role) { var r = ruleFor(role); return r === 'hide' ? [] : D.map(function (x) { return x[0]; }).filter(function (k) { return !r || r(k); }); },
    SEP: SEP
  };
})(window);
