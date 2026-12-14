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
    m.appendChild(opt('', '-'));
    D.forEach(function (x) { m.appendChild(opt(x[0], mainLabel(x, l))); });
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
        if (p.main && !findMain(p.main)) { var c = opt(p.main, p.main); c.setAttribute('data-custom', '1'); m.appendChild(c); }
        m.value = p.main;
        fillSubs(p.main, p.sub);
      }
    });
    wrap.__fire = fire;
    return wrap;
  }

  function attach(input, o) {
    if (!input || input.__sibProf) return;
    var c = control(null, o && o.lang);
    input.type = 'hidden';
    input.parentNode.insertBefore(c, input);
    c.addEventListener('change', function () { input.value = c.value; input.dispatchEvent(new Event('input', { bubbles: true })); });
    input.__sibProf = c;
    c.value = input.value;
  }
  function sync(input) { if (input && input.__sibProf) input.__sibProf.value = input.value; }

  global.SIBProf = {
    control: control, attach: attach, sync: sync,
    mains: function () { return D.map(function (x) { return x[0]; }); },
    mainLabel: function (en, lang) { var x = findMain(en); return x ? mainLabel(x, lg(lang)) : en; },
    mainOf: function (v) { return parse(v).main; },
    SEP: SEP
  };
})(window);
