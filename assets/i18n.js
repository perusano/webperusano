/**
 * Perú Sano SRL — Selector de Idioma Seguro ES / EN (cero innerHTML, 100 % compatible con CSP estricta)
 * Captura automáticamente el español original desde el DOM y aplica el diccionario EN mediante textContent.
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'perusano_lang';

  const EN = Object.freeze({
    // Navegación y footer compartidos
    'nav.software': 'Software',
    'nav.empresas': 'Services',
    'nav.mpv': 'Filing Desk',
    'footer.company': 'SANITATION AND ENVIRONMENTAL SERVICES PROVIDER OF PERU S.R.L.',
    'footer.tax': 'Tax ID (RUC): 20608476408 · SENASA License No. 006260001',
    'footer.services': 'Services',
    'footer.srv.saas': 'PerusanoApp SaaS (Software)',
    'footer.srv.sanitation': 'Environmental Sanitation',
    'footer.srv.vehicles': '24/7 Vehicle Disinfection',
    'footer.srv.senasa': 'Water Tanks & SENASA Quarantine',
    'footer.contact': 'Contact',
    'footer.mpv': 'Virtual Filing Desk →',
    'footer.channel': '24/7 Encrypted Channel (Law No. 29733)',
    'footer.legal': 'Legal',
    'footer.privacy': 'Privacy Policy',
    'footer.terms': 'Terms of Service',
    'footer.copy': '© 2026 Perú Sano SRL. All rights reserved.',

    // Página raíz / (Marca Perú Sano SRL / PerusanoApp)
    'home.title': 'Perú Sano SRL | Pest Control Software & SENASA',
    'home.eyebrow': 'Perú Sano SRL · Tax ID 20608476408 · SENASA Resolution No. 006260001',
    'home.h1.a': 'Technology for pest control companies and ',
    'home.h1.b': 'official sanitation services.',
    'home.sub': 'Choose the division you need: our white-label PerusanoApp SaaS platform or official environmental sanitation and SENASA certification services for facilities and fleets.',
    'home.sw.k': '01 · SaaS Software Division',
    'home.sw.h2.a': 'Pest Control Software in Peru — ',
    'home.sw.h2.b': 'PerusanoApp',
    'home.sw.p': 'Offline-First Web + Android App with white label, PIN-signed PDF reports, and QR IPM floor plans. Ready for Peru, Brazil, Colombia, USA, Chile, and Argentina from $50 USD/month.',
    'home.sw.cta': 'Go to PerusanoApp Software',
    'home.emp.k': '02 · Corporate Services Division',
    'home.emp.h2.a': 'SENASA Certificate & ',
    'home.emp.h2.b': 'Environmental Sanitation',
    'home.emp.p': 'Pest control, rodent control, disinfection, water tank cleaning, and 24/7 quarantine vehicle disinfection under D.S. 022-2001-SA and SENASA Resolution No. 006260001.',
    'home.emp.cta': 'Go to Corporate Services',
    'home.mpv.note': 'Need to submit a filing, contract, official notice, or invoice?',

    // Página /software/
    'sw.title': 'Pest Control Software in Peru & LATAM | PerusanoApp',
    'sw.hero.eyebrow': 'Web + Offline-First Android App • White Label',
    'sw.hero.h1.a': 'Digitize your pest control company in 48 hours and deliver official PDF reports from the field, ',
    'sw.hero.h1.b': 'even without internet.',
    'sw.hero.sub': 'Unify inspections, PIN-signed service orders, QR IPM maps, and sanitation campaigns in one white-label platform with your brand.',
    'sw.hero.cta': 'Activate my company',
    'sw.hero.mpv': 'Virtual Filing Desk',
    'sw.hero.seal.kicker': 'Backed by Perú Sano SRL',
    'sw.hero.seal.note': 'Paperless · No lock-in · 15-day guarantee',
    'sw.tile1.k': '01 · Offline',
    'sw.tile1.t': 'Android App',
    'sw.tile1.s': 'Works without signal',
    'sw.tile2.k': '02 · Reports',
    'sw.tile2.t': 'PIN-Signed PDFs',
    'sw.tile2.s': 'Ready in 1 tap',
    'sw.tile3.k': '03 · Identity',
    'sw.tile3.t': 'White Label',
    'sw.tile3.s': 'Your logo in 48 h',

    'sw.s2.eyebrow': 'Real field experience & backing',
    'sw.s2.h2.a': 'Built from the field, ',
    'sw.s2.h2.b': 'not from a desk.',
    'sw.s2.stamp.k': 'Field Approved',
    'sw.s2.stamp.s': 'RUC 20608476408 · SENASA',
    'sw.s2.f1.t': 'Real field operations',
    'sw.s2.f1.p': 'Created from the daily field operations of Perú Sano SRL, an authorized environmental sanitation and pest control company.',
    'sw.s2.f2.t': 'Data Protection Law No. 29733',
    'sw.s2.f2.p': '100% isolated tenant environments per company, role-based access control, and protected sessions.',
    'sw.s2.f3.t': 'Verifiable QR traceability',
    'sw.s2.f3.p': 'Certificates and IPM floor plans with QR codes verifiable instantly by clients and auditors.',
    'sw.s2.intl.k': 'Ready to operate internationally:',
    'sw.s2.intl.countries': 'Brazil · Colombia · USA · Chile · Argentina · Peru',
    'sw.s2.intl.desc': 'Multi-language platform (ES / EN / PT) adaptable to local currency, tax formats, and health regulations.',

    'sw.s3.eyebrow': 'The problem',
    'sw.s3.h2.a': 'Field service ends at 5 p.m., yet your team ',
    'sw.s3.h2.b': 'keeps typing reports until midnight.',
    'sw.s3.p1.t': 'Slow paperwork',
    'sw.s3.p1.p': 'Crumpled paper logs, scattered WhatsApp photos, and hours wasted building PDFs manually.',
    'sw.s3.p2.t': 'Apps that fail offline',
    'sw.s3.p2.p': 'Systems that freeze right when your technician is inside a warehouse or rural site with no signal.',
    'sw.s3.p3.t': 'Audit & campaign chaos',
    'sw.s3.p3.p': 'Scattered records whenever a client or inspector demands traceability for IPM maps, QR stations, or treated homes.',

    'sw.s4.eyebrow': 'The solution & benefits',
    'sw.s4.h2.a': 'One platform for office and field. ',
    'sw.s4.h2.b': 'Zero friction.',
    'sw.s4.b1.t': 'True WhatsApp-like Offline Mode',
    'sw.s4.b1.p': 'Technicians record inspections in basements, warehouses, or remote sites with zero signal; once Wi-Fi or mobile data returns, everything syncs automatically.',
    'sw.s4.b2.t': 'Official PDFs in 1 Tap',
    'sw.s4.b2.p': 'Evaluations, PIN-signed service orders, site sketches, QR IPM maps, and audit-ready tabular certificates.',
    'sw.s4.b3.t': 'GPS Sanitation Campaigns',
    'sw.s4.b3.p': 'Mass spraying, supply delivery, or door-to-door campaigns with GPS tracking and live coverage progress.',
    'sw.s4.b4.t': '100% Your White-Label Brand',
    'sw.s4.b4.p': 'Web panel, Android app, and every PDF carry your company name, logo, tax ID, and health license—ready for Brazil, Colombia, USA, Chile, Argentina, and Peru.',

    'sw.s5.eyebrow': 'How it works',
    'sw.s5.h2.a': 'Your operation live in ',
    'sw.s5.h2.b': '3 simple steps.',
    'sw.s5.st1.t': 'We set up your brand in 48 h',
    'sw.s5.st1.p': 'We upload your logo, tax ID, license, users, clients, and chemical catalog straight from Excel.',
    'sw.s5.st2.t': 'Your team operates in the field',
    'sw.s5.st2.p': 'Technicians use the Android app (online or offline) to log services, scan QR stations, and capture PIN signatures.',
    'sw.s5.st3.t': 'Download & oversee live',
    'sw.s5.st3.p': 'Official PDFs are generated instantly while you supervise your entire operation from any browser.',

    'sw.form.eyebrow': 'Activate your company in 48 h',
    'sw.form.from': 'From',
    'sw.form.period': 'USD / month',
    'sw.form.meta': 'From 2 users · 1 branch',
    'sw.form.intl.k': 'Ready for international operations',
    'sw.form.intl.v': 'Peru · Brazil · Colombia · USA · Chile · Argentina',
    'sw.form.li1': 'Web + Android App with your white label and unlimited PDFs.',
    'sw.form.li2': 'Initial Excel migration and 60-min live onboarding session.',
    'sw.form.li3': 'Zero setup fees and zero per-document commissions.',
    'sw.form.guar.t': 'Official 15-day guarantee',
    'sw.form.guar.s': 'No lock-in contract · Full data export if you cancel.',
    'sw.form.plan.legend': 'Choose your plan',
    'sw.form.plan1.t': 'All-Inclusive',
    'sw.form.plan1.s': 'From $50 USD / mo · From 2 users',
    'sw.form.plan2.t': 'Multi-Branch / Campaigns',
    'sw.form.plan2.s': 'Custom · Larger teams & multi-branch',
    'sw.form.company': 'Company or full name',
    'sw.form.company.ph': 'e.g. Apex Pest Control LLC — John Smith',
    'sw.form.email': 'Business email',
    'sw.form.email.ph': 'management@yourcompany.com',
    'sw.form.phone': 'Mobile / WhatsApp',
    'sw.form.optional': '(optional)',
    'sw.form.submit': 'Activate my company →',
    'sw.form.consent': 'By submitting your details you authorize their processing to handle your request (Law No. 29733). See our',

    'sw.s6.eyebrow': 'Frequently asked questions',
    'sw.s6.h2.a': 'Direct answers ',
    'sw.s6.h2.b': 'before activating your account.',
    'sw.faq1.q': 'Does it really work without internet?',
    'sw.faq1.a': 'Yes. Everything is saved on the phone and syncs automatically as soon as connectivity returns.',
    'sw.faq2.q': 'Is my data mixed with other companies?',
    'sw.faq2.a': 'Never. Each company operates in a private, logically isolated environment.',
    'sw.faq3.q': 'What happens to my client database if I cancel?',
    'sw.faq3.a': 'Your data is 100% yours. You can export your full history before closing your account and we securely delete your records.',
    'sw.faq4.q': 'Do my technicians need expensive phones?',
    'sw.faq4.a': 'No. The app is lightweight and runs smoothly on any entry-level or mid-range Android device.',
    'sw.faq5.q': 'Is there a lock-in contract?',
    'sw.faq5.a': 'No. You have a 15-day money-back guarantee and can cancel anytime.',

    'sw.s7.eyebrow': 'Guided 48-hour activation',
    'sw.s7.h2.a': 'Digitize your operation today and ',
    'sw.s7.h2.b': 'reclaim your evenings.',
    'sw.s7.p1': 'Because we deliver personalized 48-hour onboarding (white-label setup, Excel migration, and live training), we open ',
    'sw.s7.p2': '5 new company slots per month',
    'sw.s7.cta': 'Activate my company',

    // Página /empresas/
    'emp.title': 'SENASA Certificate & Sanitation Services | Perú Sano SRL',
    'emp.hero.eyebrow': 'Environmental Sanitation & Quarantine Treatments',
    'emp.hero.h1.a': 'Environmental sanitation and vehicle disinfection with ',
    'emp.hero.h1.b': 'immediate official validity.',
    'emp.hero.sub': 'Pest control, rodent control, disinfection, water tank cleaning, and quarantine fumigation for facilities, buildings, and fleets.',
    'emp.hero.cta': 'Request service & certificate',
    'emp.tile1.k': 'SENASA Resolution',
    'emp.tile1.s': 'Annex No. 2 / QR',
    'emp.tile2.badge': 'Official Management Seal',
    'emp.tile2.v': 'Indefinite',
    'emp.tile2.s': 'Official validity',
    'emp.tile3.badge': '24/7 Dispatch',
    'emp.tile3.k': 'Technical Direction',
    'emp.tile3.v': 'Licensed Engineer',
    'emp.tile3.s': 'Request now',

    'emp.s2.label': 'QR-verifiable certificates accepted by:',
    'emp.s3.eyebrow': 'The problem',
    'emp.s3.h2.a': 'An expired water tank or an unlicensed certificate can ',
    'emp.s3.h2.b': 'cost you a fine or halt your cargo.',
    'emp.s3.p1': 'Municipalities fine commercial facilities up to 15% UIT for pests or water tanks not disinfected every 6 months, and up to 10% UIT for residential buildings.',
    'emp.s3.p2': 'Hiring informal operators without a licensed engineer or prior technical evaluation invalidates certificates (penalties up to 10 UIT).',
    'emp.s3.p3': 'On highways, lacking a verifiable quarantine disinfection certificate results in severe fines and vehicle or cargo detention.',

    'emp.s4.eyebrow': 'The benefits',
    'emp.s4.h2.a': 'Technical rigor in the field and documents that ',
    'emp.s4.h2.b': 'pass every inspection.',
    'emp.s4.b1.k': '01 / Licensed supervision',
    'emp.s4.b1.t': 'Licensed Technical Direction',
    'emp.s4.b1.p': 'Every service is supervised by a licensed engineer using authorized, factory-sealed products prepared on site with full PPE.',
    'emp.s4.b2.k': '02 / Legal recognition',
    'emp.s4.b2.t': 'Nationwide Official Certificate',
    'emp.s4.b2.p': 'Issued under official format (Annex No. 2 for facilities or quarantine certificate for fleets) with verifiable QR code.',
    'emp.s4.b3.k': '03 / Auditable traceability',
    'emp.s4.b3.t': '12-Month Evaluation Archive',
    'emp.s4.b3.p': 'We perform prior technical assessment, disclose inputs and safety steps before treatment, and archive records for at least 12 months.',

    'emp.s5.eyebrow': 'How it works',
    'emp.s5.h2.a': 'Streamlined care in ',
    'emp.s5.h2.b': '3 steps',
    'emp.s5.h2.c': ' for your facility or vehicle.',
    'emp.s5.st1.t': 'Select service type',
    'emp.s5.st1.p': 'Choose Vehicle / Cargo (24/7 en route) or Facility / Water Tank (Scheduled) and enter your location in 15 seconds.',
    'emp.s5.st2.t': 'On-site inspection & treatment',
    'emp.s5.st2.p': 'We run the prior technical evaluation (Annex No. 1) or SENASA quarantine protocol at checkpoint with authorized products.',
    'emp.s5.st3.t': 'Receive your QR Certificate',
    'emp.s5.st3.p': 'We issue your official serialized certificate (Annex No. 2 or fleet quarantine certificate) ready for health and highway inspections.',

    'emp.form.eyebrow': 'Direct dispatch with licensed specialist',
    'emp.form.h3.a': 'Request your service and ',
    'emp.form.h3.b': 'official QR certificate.',
    'emp.form.li1': 'Vehicles & fleets: 24/7 dispatch on Amazonas corridor and active routes.',
    'emp.form.li2': 'Facilities & water tanks: prior Annex No. 1 assessment and Annex No. 2 certificate.',
    'emp.form.li3': 'Official SENASA Resolution No. 006260001 with indefinite validity.',
    'emp.form.note': 'Electronic invoicing Perú Sano SRL (RUC 20608476408) · Instantly verifiable certificate.',
    'emp.form.service': 'Service or vehicle type',
    'emp.form.id': 'License plate or facility name',
    'emp.form.id.ph': 'e.g. ABC-123 or North Warehouse LLC',
    'emp.form.email': 'Email address',
    'emp.form.email.ph': 'operations@yourcompany.com',
    'emp.form.loc': 'Checkpoint / Location',
    'emp.form.loc.ph': 'e.g. Corral Quemado Checkpoint / Lima',
    'emp.form.phone': 'Mobile / WhatsApp',
    'emp.form.submit': 'Request service now →',
    'emp.form.consent': 'By submitting your details you authorize their use solely to coordinate your service and certificate (Law No. 29733). See our',

    'emp.s6.eyebrow': 'Frequently asked questions',
    'emp.s6.h2.a': 'D.S. No. 022-2001-SA rules and ',
    'emp.s6.h2.b': 'how to validate your certificate.',
    'emp.faq1.q': 'How often does the law require cleaning water tanks?',
    'emp.faq1.a': 'Mandatory every 6 months in commercial, industrial, service facilities, and multi-family buildings (Art. 4, D.S. No. 022-2001-SA).',
    'emp.faq2.q': 'Can a municipality force monthly fumigation?',
    'emp.faq2.a': 'No. Except for daily cleaning and semi-annual water tanks, the owner sets frequency as needed (Art. 3, D.S. No. 022-2001-SA).',
    'emp.faq3.q': 'Do all 6 sanitation activities include a certificate?',
    'emp.faq3.a': 'Yes for pest control, rodent control, disinfection, water tanks, and septic tanks; optional for general cleaning (Arts. 2 & 20).',
    'emp.faq4.q': 'How does an inspector validate my certificate?',
    'emp.faq4.a': 'By scanning the QR code printed on the certificate or inquiring via our Virtual Filing Desk.',

    'emp.s7.eyebrow': '24/7 Official Service · SENASA No. 006260001',
    'emp.s7.h2.a': 'Inspection at your facility today or ',
    'emp.s7.h2.b': 'checkpoint stop?',
    'emp.s7.p1': 'Fast, compliant service with a ',
    'emp.s7.p2': 'licensed specialist and official QR certificate',
    'emp.s7.cta': 'Request service now',

    // Página /mesa-de-partes/ (Formulario completo en inglés)
    'mpv.title': 'Virtual Filing Desk | Perú Sano SRL (RUC 20608476408)',
    'mpv.brand': 'Virtual Filing Desk',
    'mpv.panel.title': 'MPV Case Filing Registration',
    'mpv.panel.badge': '24/7 Digital Reception · Official Lima Time',
    'mpv.lbl.tramite': 'Filing Type:',
    'mpv.opt.select': '[--Select--]',
    'mpv.opt.solicitud': 'Filing Desk — Request / Letter / Official Notice',
    'mpv.opt.expediente': 'Filing Desk — Sanitation File / Audit',
    'mpv.opt.contratos': 'General Management — Contracts / Agreements / Escalation',
    'mpv.opt.facturas': 'Administration — Invoices / Purchase Orders / Payments',
    'mpv.opt.otro': 'Filing Desk — Other filing or document',
    'mpv.lbl.asunto': 'Request Subject:',
    'mpv.lbl.chars': 'Characters remaining:',
    'mpv.asunto.ph': 'Clearly state the subject of your filing or procedure name.',
    'mpv.sec.admin': 'Applicant Information',
    'mpv.lbl.docType': 'ID Type:',
    'mpv.opt.ce': 'Foreign ID Card (CE)',
    'mpv.hint.ruc': 'If filing on behalf of a company, enter your 11-digit Tax ID (RUC).',
    'mpv.lbl.docNum': 'ID Number:',
    'mpv.docNum.ph': 'ID Number',
    'mpv.btn.validate': 'Validate',
    'mpv.lbl.sender': 'Company / Full Name:',
    'mpv.sender.ph': 'Enter your company legal name or full name',
    'mpv.lbl.content': 'Details / Message:',
    'mpv.content.ph': 'Provide full details of your request, procedure, or filing.',
    'mpv.lbl.address': 'Address:',
    'mpv.address.ph': 'Enter your street address',
    'mpv.lbl.email': 'Email Address:',
    'mpv.email.ph': 'Enter your email address',
    'mpv.hint.auth': 'I authorize MPV - Perú Sano SRL to send official communications and filing receipt to this email address.',
    'mpv.lbl.phone': 'Mobile',
    'mpv.phone.ph': 'Enter mobile number',
    'mpv.sec.files': 'Attachments',
    'mpv.lbl.file': 'File:',
    'mpv.btn.selectFile': 'Choose file',
    'mpv.pending.none': 'No file selected...',
    'mpv.lbl.fileDesc': 'File description:',
    'mpv.fileDesc.ph': 'Enter a brief description of your file.',
    'mpv.rules.max': '(Up to 5 files allowed with a maximum of 25 MB per file)',
    'mpv.rules.types': '* Allowed file formats only: pdf, doc, docx, xls, xlsx, jpg, jpeg, png, zip.',
    'mpv.count.zero': '0 files attached',
    'mpv.th.file': 'File',
    'mpv.th.size': 'Size',
    'mpv.th.desc': 'Description',
    'mpv.tbl.empty': 'No data available in this table',
    'mpv.btn.attach': 'Attach',
    'mpv.btn.remove': 'Remove',
    'mpv.hint.verify': 'Please verify that all required documents for your filing have been attached. (Click a row to select and remove it).',
    'mpv.btn.submit': '✓ Submit',
    'mpv.btn.clear': 'Clear',
    'mpv.consent': 'By submitting this filing you authorize processing of your data to register and respond under encrypted transmission (Law No. 29733). Receiving areas: Virtual Filing Desk · General Management · Administration.',
    'mpv.footer.copy': '© 2026 Perú Sano SRL · RUC 20608476408 · SENASA License No. 006260001'
  });

  const esOriginals = new Map();
  const esPhOriginals = new Map();
  let esDocTitle = document.title;

  function captureSpanish() {
    esDocTitle = document.title;
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      esOriginals.set(node, node.textContent);
    });
    document.querySelectorAll('[data-i18n-ph]').forEach((node) => {
      esPhOriginals.set(node, node.getAttribute('placeholder') || '');
    });
  }

  function applyLang(lang) {
    const isEn = lang === 'en';
    document.documentElement.lang = isEn ? 'en' : 'es-PE';

    const pageTitleKey = document.body ? document.body.dataset.i18nTitle : '';
    if (isEn && pageTitleKey && EN[pageTitleKey]) {
      document.title = EN[pageTitleKey];
    } else if (!isEn) {
      document.title = esDocTitle;
    }

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (isEn && EN[key]) {
        node.textContent = EN[key];
      } else if (!isEn && esOriginals.has(node)) {
        node.textContent = esOriginals.get(node);
      }
    });

    document.querySelectorAll('[data-i18n-ph]').forEach((node) => {
      const key = node.getAttribute('data-i18n-ph');
      if (isEn && EN[key]) {
        node.setAttribute('placeholder', EN[key]);
      } else if (!isEn && esPhOriginals.has(node)) {
        node.setAttribute('placeholder', esPhOriginals.get(node));
      }
    });

    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      const target = btn.getAttribute('data-lang-btn');
      const active = target === (isEn ? 'en' : 'es');
      const isLight = btn.getAttribute('data-lang-theme') === 'light';
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('underline', active);
      btn.classList.toggle('underline-offset-4', active);
      if (isLight) {
        btn.classList.toggle('text-verde-700', active);
        btn.classList.toggle('text-slate-500', !active);
      } else {
        btn.classList.toggle('text-verde-400', active);
        btn.classList.toggle('text-white/75', !active);
      }
    });

    try {
      localStorage.setItem(STORAGE_KEY, isEn ? 'en' : 'es');
    } catch (_e) {
      // Ignorar si almacenamiento local está restringido
    }

    try {
      window.dispatchEvent(new CustomEvent('perusano:langchange', { detail: { lang: isEn ? 'en' : 'es' } }));
    } catch (_e) {}
  }

  function getInitialLang() {
    try {
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      if (urlLang === 'en' || urlLang === 'es') return urlLang;
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'es') return saved;
    } catch (_e) {}
    return 'es';
  }

  function init() {
    captureSpanish();
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-lang-btn');
        if (target === 'en' || target === 'es') applyLang(target);
      });
    });
    const initial = getInitialLang();
    if (initial === 'en') applyLang('en');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
