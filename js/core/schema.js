(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  RE.SCHEMA_VERSION = 2;

  RE.DEFAULT_PROPERTY_TYPES = [
    { id: 'land', label: 'أرض', specTitle: 'أرض فضاء', prefix: 'L', icon: 'land', active: true, showSiteProps: true, showSpecs: true, enableRevenue: false, revenueMode: 'none' },
    { id: 'house', label: 'بيت', specTitle: 'قسيمة سكنية', prefix: 'H', icon: 'house', active: true, showSiteProps: true, showSpecs: true, enableRevenue: false, revenueMode: 'none' },
    { id: 'building', label: 'عمارة', specTitle: 'عمارة استثمارية', prefix: 'B', icon: 'building', active: true, showSiteProps: true, showSpecs: true, enableRevenue: true, revenueMode: 'multi_building' },
    { id: 'complex', label: 'مجمع', specTitle: 'مجمع تجاري', prefix: 'M', icon: 'complex', active: true, showSiteProps: true, showSpecs: true, enableRevenue: true, revenueMode: 'multi_complex' },
    { id: 'apartment', label: 'شقة', specTitle: 'شقة تمليك', prefix: 'AP', icon: 'apartment', active: true, showSiteProps: false, showSpecs: true, enableRevenue: true, revenueMode: 'simple' },
    { id: 'shop', label: 'محل', specTitle: 'محل تجاري', prefix: 'SH', icon: 'shop', active: true, showSiteProps: false, showSpecs: true, enableRevenue: true, revenueMode: 'simple' },
    { id: 'office', label: 'مكتب', specTitle: 'مكتب تجاري', prefix: 'O', icon: 'office', active: true, showSiteProps: false, showSpecs: true, enableRevenue: true, revenueMode: 'simple' }
  ];

  RE.PROPERTY_STATUSES = [
    { id: 'available', label: 'متاح', badge: 'badge-success', isAvailable: true },
    { id: 'negotiating', label: 'قيد التفاوض', badge: 'badge-warning', isAvailable: true },
    { id: 'sold', label: 'تم البيع', badge: 'badge-danger', isAvailable: false },
    { id: 'rented', label: 'تم التأجير', badge: 'badge-primary', isAvailable: false },
    { id: 'withdrawn', label: 'مسحوب', badge: 'badge-neutral', isAvailable: false },
    { id: 'stopped', label: 'متوقف', badge: 'badge-neutral', isAvailable: false }
  ];

  RE.GOVERNORATES = {
    'العاصمة': ['الشامية', 'كيفان', 'الروضة', 'العديلية', 'الفيحاء', 'النزهة', 'ضاحية عبدالله السالم', 'الخالدية', 'القادسية', 'المنصورية', 'قرطبة', 'السرة', 'اليرموك', 'شرق', 'المرقاب', 'بنيد القار', 'دسمان'],
    'حولي': ['حولي', 'السالمية', 'الجابرية', 'سلوى', 'الرميثية', 'بيان', 'مشرف', 'الشعب', 'حطين', 'الشهداء', 'الزهراء', 'السلام', 'الصديق'],
    'الفروانية': ['الفروانية', 'خيطان', 'العارضية', 'إشبيلية', 'عبدالله المبارك', 'الري', 'الضجيج', 'الفردوس', 'الرابية', 'صباح الناصر'],
    'الأحمدي': ['الأحمدي', 'الفحيحيل', 'المنقف', 'أبو حليفة', 'المهبولة', 'الفنطاس', 'العقيلة', 'صباح الأحمد', 'صباح الأحمد البحرية', 'الخيران', 'الوفرة', 'الشعيبة'],
    'الجهراء': ['الجهراء', 'سعد العبدالله', 'المطلاع', 'النسيم', 'العيون', 'القصر', 'الصليبية', 'العبدلي', 'أمغرة'],
    'مبارك الكبير': ['مبارك الكبير', 'القرين', 'العدان', 'القصور', 'صباح السالم', 'المسيلة', 'أبو فطيرة', 'الفنيطيس', 'المسايل']
  };

  RE.DEFAULT_SITE_POSITIONS = [
    { id: 'sp_1', label: 'شارع واحد', active: true, order: 1 },
    { id: 'sp_2', label: 'زاوية', active: true, order: 2 },
    { id: 'sp_3', label: 'رأس', active: true, order: 3 },
    { id: 'sp_4', label: 'بطن وظهر', active: true, order: 4 },
    { id: 'sp_5', label: 'أخرى', active: true, order: 5 }
  ];

  RE.OFFER_MODES = [
    { id: 'limit', label: 'حد', requiresAmount: true, amountLabel: 'مبلغ الحد (د.ك)' },
    { id: 'bid', label: 'على السوم', requiresAmount: false, amountLabel: '' },
    { id: 'final', label: 'نهائي', requiresAmount: true, amountLabel: 'السعر النهائي (د.ك)' },
    { id: 'review', label: 'مراجعة', requiresAmount: false, amountLabel: '' }
  ];

  RE.HOUSE_FLOORS = ['دور أرضي', 'دورين', 'دورين وربع', 'دورين ونصف', 'ثلاثة أدوار', 'ثلاثة أدوار وربع', 'أخرى'];
  RE.BUILDING_CONDITIONS = ['جديد', 'مجدد', 'بحالة جيدة', 'يحتاج ترميم', 'صالح للهدم'];
  RE.HOUSING_SYSTEMS = ['سكن عائلة واحدة', 'أدوار منفصلة', 'شقق', 'مختلط'];
  RE.COMPLEX_TYPES = ['مجمع محلات', 'مجمع مكاتب', 'مجمع مختلط'];
  RE.APARTMENT_CONDITIONS = ['جديدة', 'مستعملة', 'مجددة'];
  RE.RENTAL_STATUSES = [
    { id: 'rented', label: 'مؤجر' },
    { id: 'vacant', label: 'شاغر' }
  ];
  RE.PROPERTY_PURPOSES = [
    { id: 'sale', label: 'للبيع', badge: 'badge-primary' },
    { id: 'rent', label: 'للإيجار', badge: 'badge-info' },
    { id: 'exchange', label: 'للمقايضة / البدل', badge: 'badge-accent' }
  ];
  RE.RENT_FREQUENCIES = [
    { id: 'monthly', label: 'شهري' },
    { id: 'quarterly', label: 'ربع سنوي' },
    { id: 'semi_annual', label: 'نصف سنوي' },
    { id: 'annual', label: 'سنوي' }
  ];
  RE.PROPERTY_SOURCE_TYPES = [
    { id: 'direct', label: 'مباشر (إدخال يدوي)' },
    { id: 'indirect', label: 'غير مباشر (موظف / وسيط مسجل)' }
  ];

  RE.CUSTOM_TYPE_ICONS = [
    { id: 'land', label: 'أرض', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="3 17 9 7 15 13 21 5 21 19 3 19"/></svg>' },
    { id: 'house', label: 'بيت', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 10.5L12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>' },
    { id: 'building', label: 'عمارة', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 21h16M6 21V5l6-2 6 2v16M9 8h2M13 8h2M9 12h2M13 12h2M9 16h2M13 16h2"/></svg>' },
    { id: 'complex', label: 'مجمع', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M2 21h20M4 21V9l5-2v14M9 21V4l6 2v15M15 21v-9l5 2v7"/><path d="M11 9h2M11 13h2M6 12h1M6 15h1M17 15h1"/></svg>' },
    { id: 'apartment', label: 'شقة', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v8M9 16h6"/></svg>' },
    { id: 'shop', label: 'محل', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 9l1.5-5h15L21 9M3 9a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0M5 11v9h14v-9M9 20v-5h6v5"/></svg>' },
    { id: 'office', label: 'مكتب', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/></svg>' },
    { id: 'warehouse', label: 'مخزن', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 21V8l9-5 9 5v13H3z"/><path d="M7 21v-8h10v8M10 17h4"/></svg>' },
    { id: 'farm', label: 'مزرعة', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 22v-9M12 13c0-4 3-7 7-7 0 4-3 7-7 7zM12 13c0-4-3-7-7-7 0 4 3 7 7 7z"/><path d="M3 22h18"/></svg>' },
    { id: 'chalet', label: 'شاليه', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 14l9-9 9 9"/><path d="M6 12v6h12v-6M2 20c2-1 4-1 6 0s4 1 6 0 4-1 6 0"/></svg>' },
    { id: 'tower', label: 'برج', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M8 21V5l4-3 4 3v16M5 21h14M10 9h4M10 13h4M10 17h4"/></svg>' },
    { id: 'factory', label: 'صناعي', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 21V11l6 4v-4l6 4v-4l6 4v6H3z"/><path d="M17 9V4h3v7"/></svg>' },
    { id: 'key', label: 'تمليك', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M21 2l-9.6 9.6M15.5 7.5l3 3M18 5l2.5 2.5"/></svg>' },
    { id: 'star', label: 'مميز', svg: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' }
  ];

  RE.REUSABLE_SPEC_FIELDS = [
    { key: 'floorsCount', label: 'عدد الأدوار', type: 'text', required: false },
    { key: 'hasBasement', label: 'وجود سرداب', type: 'boolean', required: false },
    { key: 'hasElevator', label: 'وجود مصعد', type: 'boolean', required: false },
    { key: 'elevatorsCount', label: 'عدد المصاعد', type: 'number', required: false },
    { key: 'buildingAge', label: 'عمر المبنى (بالسنوات)', type: 'number', required: false },
    { key: 'builtArea', label: 'مساحة البناء (م²)', type: 'number', required: false },
    { key: 'unitArea', label: 'المساحة (م²)', type: 'number', required: false },
    { key: 'parkingCount', label: 'عدد مواقف السيارات', type: 'number', required: false },
    { key: 'buildingCondition', label: 'حالة المبنى', type: 'select', options: RE.BUILDING_CONDITIONS, required: false },
    { key: 'housingSystem', label: 'نظام السكن', type: 'select', options: RE.HOUSING_SYSTEMS, required: false },
    { key: 'complexType', label: 'نوع المجمع', type: 'select', options: RE.COMPLEX_TYPES, required: false },
    { key: 'floorNumber', label: 'رقم الدور', type: 'text', required: false },
    { key: 'unitNumber', label: 'رقم الوحدة', type: 'text', required: false },
    { key: 'bedrooms', label: 'عدد غرف النوم', type: 'number', required: false },
    { key: 'livingRooms', label: 'عدد الصالات', type: 'number', required: false },
    { key: 'bathrooms', label: 'عدد الحمامات', type: 'number', required: false },
    { key: 'activityType', label: 'نوع النشاط التجاري الحالي', type: 'text', required: false },
    { key: 'rentalStatus', label: 'حالة التأجير', type: 'select', options: ['مؤجر', 'شاغر'], required: false }
  ];

  RE.AREA_COORDS = {
    // العاصمة
    'الشامية': { lat: 29.3422, lng: 47.9628 },
    'كيفان': { lat: 29.3389, lng: 47.9519 },
    'الروضة': { lat: 29.3319, lng: 47.9897 },
    'العديلية': { lat: 29.3256, lng: 47.9756 },
    'الفيحاء': { lat: 29.3458, lng: 47.9775 },
    'النزهة': { lat: 29.3442, lng: 47.9917 },
    'ضاحية عبدالله السالم': { lat: 29.3547, lng: 47.9814 },
    'الخالدية': { lat: 29.3228, lng: 47.9578 },
    'القادسية': { lat: 29.3522, lng: 47.9989 },
    'المنصورية': { lat: 29.3600, lng: 47.9911 },
    'قرطبة': { lat: 29.3089, lng: 47.9942 },
    'السرة': { lat: 29.3092, lng: 48.0147 },
    'اليرموك': { lat: 29.3075, lng: 47.9744 },
    'شرق': { lat: 29.3797, lng: 47.9896 },
    'المرقاب': { lat: 29.3694, lng: 47.9778 },
    'بنيد القار': { lat: 29.3753, lng: 48.0056 },
    'دسمان': { lat: 29.3861, lng: 47.9986 },
    // حولي
    'حولي': { lat: 29.3328, lng: 48.0286 },
    'السالمية': { lat: 29.3358, lng: 48.0672 },
    'الجابرية': { lat: 29.3186, lng: 48.0319 },
    'سلوى': { lat: 29.2958, lng: 48.0786 },
    'الرميثية': { lat: 29.3133, lng: 48.0811 },
    'بيان': { lat: 29.3039, lng: 48.0494 },
    'مشرف': { lat: 29.2789, lng: 48.0681 },
    'الشعب': { lat: 29.3567, lng: 48.0267 },
    'حطين': { lat: 29.2869, lng: 48.0108 },
    'الشهداء': { lat: 29.2778, lng: 48.0125 },
    'الزهراء': { lat: 29.2783, lng: 47.9944 },
    'السلام': { lat: 29.2881, lng: 47.9936 },
    'الصديق': { lat: 29.2981, lng: 47.9942 },
    // الفروانية
    'الفروانية': { lat: 29.2775, lng: 47.9586 },
    'خيطان': { lat: 29.2861, lng: 47.9708 },
    'العارضية': { lat: 29.2892, lng: 47.9219 },
    'إشبيلية': { lat: 29.2683, lng: 47.9344 },
    'عبدالله المبارك': { lat: 29.2425, lng: 47.9089 },
    'الري': { lat: 29.3134, lng: 47.9341 },
    'الضجيج': { lat: 29.2669, lng: 47.9542 },
    'الفردوس': { lat: 29.2981, lng: 47.9078 },
    'الرابية': { lat: 29.2950, lng: 47.9367 },
    'صباح الناصر': { lat: 29.2700, lng: 47.9114 },
    // الأحمدي
    'الأحمدي': { lat: 29.0769, lng: 48.0839 },
    'الفحيحيل': { lat: 29.0825, lng: 48.1303 },
    'المنقف': { lat: 29.0989, lng: 48.1328 },
    'أبو حليفة': { lat: 29.1328, lng: 48.1264 },
    'المهبولة': { lat: 29.1450, lng: 48.1300 },
    'الفنطاس': { lat: 29.1739, lng: 48.1211 },
    'العقيلة': { lat: 29.1694, lng: 48.1136 },
    'صباح الأحمد': { lat: 28.8036, lng: 48.0558 },
    'صباح الأحمد البحرية': { lat: 28.6458, lng: 48.3665 },
    'الخيران': { lat: 28.6430, lng: 48.3650 },
    'الوفرة': { lat: 28.5620, lng: 48.0610 },
    'الشعيبة': { lat: 29.0358, lng: 48.1514 },
    // الجهراء
    'الجهراء': { lat: 29.3375, lng: 47.6581 },
    'سعد العبدالله': { lat: 29.3130, lng: 47.7050 },
    'المطلاع': { lat: 29.4350, lng: 47.6100 },
    'النسيم': { lat: 29.3278, lng: 47.6939 },
    'العيون': { lat: 29.3397, lng: 47.6844 },
    'القصر': { lat: 29.3472, lng: 47.6669 },
    'الصليبية': { lat: 29.2775, lng: 47.8261 },
    'العبدلي': { lat: 30.0150, lng: 47.7050 },
    'أمغرة': { lat: 29.3028, lng: 47.7561 },
    // مبارك الكبير
    'مبارك الكبير': { lat: 29.1897, lng: 48.0864 },
    'القرين': { lat: 29.1983, lng: 48.0747 },
    'العدان': { lat: 29.2114, lng: 48.0736 },
    'القصور': { lat: 29.2156, lng: 48.0861 },
    'صباح السالم': { lat: 29.2572, lng: 48.0778 },
    'المسيلة': { lat: 29.2401, lng: 48.0751 },
    'أبو فطيرة': { lat: 29.2056, lng: 48.1031 },
    'الفنيطيس': { lat: 29.2189, lng: 48.1008 },
    'المسايل': { lat: 29.2306, lng: 48.0931 }
  };

  RE.getAreaCoords = function (gov, area) {
    return RE.AREA_COORDS[area] || RE.AREA_COORDS[gov] || { lat: 29.3759, lng: 47.9774 };
  };

  RE.getGovernorateByArea = function (areaName) {
    const clean = String(areaName || '').trim();
    if (!clean) return '';
    for (const [gov, areas] of Object.entries(RE.GOVERNORATES)) {
      if (areas.includes(clean)) return gov;
    }
    return '';
  };

  RE.getTypeIconSvg = function (iconId) {
    const found = RE.CUSTOM_TYPE_ICONS.find((i) => i.id === iconId);
    return found ? found.svg : RE.CUSTOM_TYPE_ICONS[2].svg;
  };

  RE.isPropertyAvailable = function (prop) {
    if (!prop || prop.isDraft) return false;
    return prop.status === 'available' || prop.status === 'negotiating';
  };

  RE.getValidOfferPrice = function (prop) {
    if (!prop) return null;
    if (prop.offerMode === 'limit' || prop.offerMode === 'final') {
      const val = Number(prop.offerAmount ?? prop.price);
      return Number.isFinite(val) && val > 0 ? val : null;
    }
    if (!prop.offerMode) {
      const legacy = Number(prop.price);
      return Number.isFinite(legacy) && legacy > 0 ? legacy : null;
    }
    return null;
  };

  RE.formatOfferPrice = function (prop) {
    if (!prop) return '—';
    const cur = (RE.storage && RE.storage.getState().settings?.currency) || 'د.ك';
    const mode = prop.offerMode;
    const validPrice = RE.getValidOfferPrice(prop);
    if (mode === 'bid') return 'على السوم';
    if (mode === 'review') return 'مراجعة';
    if (mode === 'limit') {
      return validPrice ? `حد: ${validPrice.toLocaleString('en-US')} ${cur}` : 'حد (غير محدد)';
    }
    if (mode === 'final') {
      return validPrice ? `نهائي: ${validPrice.toLocaleString('en-US')} ${cur}` : 'نهائي (غير محدد)';
    }
    return validPrice ? `${validPrice.toLocaleString('en-US')} ${cur}` : 'غير محدد';
  };

  RE.calculatePropertyRevenue = function (prop) {
    const empty = {
      actualMonthly: 0,
      actualAnnual: 0,
      expectedMonthly: 0,
      expectedAnnual: 0,
      actualYield: null,
      expectedYield: null,
      hasValidPrice: false,
      priceUsed: null
    };
    if (!prop) return empty;
    const rev = prop.revenue || {};
    const specs = prop.specs || {};
    const types = (RE.storage && RE.storage.getState().propertyTypes) || RE.DEFAULT_PROPERTY_TYPES;
    const typeCfg = types.find((t) => t.id === prop.typeId) || RE.DEFAULT_PROPERTY_TYPES.find((t) => t.id === prop.typeId);
    const revMode = typeCfg?.revenueMode || (prop.typeId === 'building' ? 'multi_building' : prop.typeId === 'complex' ? 'multi_complex' : (prop.typeId === 'apartment' || prop.typeId === 'shop' || prop.typeId === 'office') ? 'simple' : 'none');

    let actualMonthly = 0;
    let expectedMonthly = 0;

    if (revMode === 'multi_building' || revMode === 'multi_complex' || revMode === 'multi_unit') {
      if (rev.mode === 'detailed') {
        const detailed = rev.detailed || {};
        if (revMode !== 'multi_complex') {
          (detailed.apartments || []).forEach((row) => {
            const count = Math.max(0, Number(row.count) || 0);
            if (row.rentalStatus === 'rented') {
              const rent = Math.max(0, Number(row.actualRent) || 0);
              actualMonthly += count * rent;
              expectedMonthly += count * rent;
            } else {
              const expRent = Math.max(0, Number(row.expectedRent) || 0);
              expectedMonthly += count * expRent;
            }
          });
        }
        (detailed.shops || []).forEach((row) => {
          if (row.rentalStatus === 'rented') {
            const rent = Math.max(0, Number(row.actualRent) || 0);
            actualMonthly += rent;
            expectedMonthly += rent;
          } else {
            expectedMonthly += Math.max(0, Number(row.expectedRent) || 0);
          }
        });
        (detailed.offices || []).forEach((row) => {
          if (row.rentalStatus === 'rented') {
            const rent = Math.max(0, Number(row.actualRent) || 0);
            actualMonthly += rent;
            expectedMonthly += rent;
          } else {
            expectedMonthly += Math.max(0, Number(row.expectedRent) || 0);
          }
        });
        if (specs.hasBasement === 'yes' && detailed.basement) {
          if (detailed.basement.rentalStatus === 'rented') {
            const rent = Math.max(0, Number(detailed.basement.actualRent) || 0);
            actualMonthly += rent;
            expectedMonthly += rent;
          } else if (detailed.basement.rentalStatus === 'vacant') {
            expectedMonthly += Math.max(0, Number(detailed.basement.expectedRent) || 0);
          }
        }
      } else {
        actualMonthly = Math.max(0, Number(rev.totalActualMonthly) || 0);
        expectedMonthly = Math.max(0, Number(rev.totalExpectedMonthly) || 0);
      }
    } else if (revMode === 'simple') {
      const rentalStatus = specs.rentalStatus || rev.rentalStatus || 'vacant';
      if (rentalStatus === 'rented') {
        actualMonthly = Math.max(0, Number(rev.actualRent) || 0);
        expectedMonthly = actualMonthly;
      } else {
        actualMonthly = 0;
        expectedMonthly = Math.max(0, Number(rev.expectedRent) || 0);
      }
    }

    const actualAnnual = actualMonthly * 12;
    const expectedAnnual = expectedMonthly * 12;
    const priceUsed = RE.getValidOfferPrice(prop);
    const hasValidPrice = Boolean(priceUsed && priceUsed > 0);

    return {
      actualMonthly,
      actualAnnual,
      expectedMonthly,
      expectedAnnual,
      actualYield: hasValidPrice ? Number(((actualAnnual / priceUsed) * 100).toFixed(2)) : null,
      expectedYield: hasValidPrice ? Number(((expectedAnnual / priceUsed) * 100).toFixed(2)) : null,
      hasValidPrice,
      priceUsed
    };
  };

  RE.PARTNER_RESPONSE_STATUSES = [
    { id: 'pending', label: 'بانتظار الرد', badge: 'badge-neutral' },
    { id: 'interested', label: 'مهتم', badge: 'badge-success' },
    { id: 'needs_info', label: 'يحتاج معلومات إضافية', badge: 'badge-warning' },
    { id: 'not_interested', label: 'غير مهتم', badge: 'badge-danger' }
  ];

  RE.CONTRACT_DEAL_TYPES = [
    { id: 'sale', label: 'عقد بيع', badge: 'badge-primary' },
    { id: 'rent', label: 'عقد إيجار', badge: 'badge-info' },
    { id: 'exchange', label: 'عقد مقايضة / بدل', badge: 'badge-accent' }
  ];

  RE.CONTRACT_STATUSES = [
    { id: 'draft', label: 'مسودة', badge: 'badge-warning' },
    { id: 'under_review', label: 'قيد المراجعة', badge: 'badge-accent' },
    { id: 'active', label: 'ساري / معتمد', badge: 'badge-info' },
    { id: 'completed', label: 'مكتمل ومبرم', badge: 'badge-success' },
    { id: 'cancelled', label: 'ملغي', badge: 'badge-danger' }
  ];

  RE.ACCOUNTING_KINDS = [
    { id: 'income', label: 'إيراد', badge: 'badge-success', sign: 1 },
    { id: 'expense', label: 'مصروف', badge: 'badge-danger', sign: -1 },
    { id: 'payment', label: 'دفعة مالية', badge: 'badge-info', sign: 1 },
    { id: 'tax', label: 'ضريبة', badge: 'badge-warning', sign: -1 },
    { id: 'fee', label: 'رسوم', badge: 'badge-neutral', sign: -1 }
  ];

  RE.ACCOUNTING_STATUSES = [
    { id: 'draft', label: 'مسودة', badge: 'badge-neutral' },
    { id: 'under_review', label: 'قيد المراجعة', badge: 'badge-accent' },
    { id: 'due', label: 'مستحق', badge: 'badge-warning' },
    { id: 'paid', label: 'مدفوع / محصّل', badge: 'badge-success' },
    { id: 'cancelled', label: 'ملغي', badge: 'badge-danger' }
  ];

  RE.COMMISSION_COLLECTION_STATUSES = [
    { id: 'pending', label: 'مستحق / بانتظار التحصيل', badge: 'badge-warning' },
    { id: 'partial', label: 'تحصيل جزئي', badge: 'badge-info' },
    { id: 'collected', label: 'مدفوعة / محصّلة بالكامل', badge: 'badge-success' }
  ];

  RE.COMMISSION_PAYER_SIDES = [
    { id: 'buyer', label: 'المشتري / المستأجر' },
    { id: 'seller', label: 'البائع / المؤجر' },
    { id: 'both', label: 'الطرفان معاً' }
  ];

  RE.calculateContractCommission = function (input = {}) {
    const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    const dealType = input.dealType === 'rent' ? 'rent' : (input.dealType === 'exchange' ? 'exchange' : 'sale');

    let dealAmount = 0;
    let monthlyRent = Math.max(0, Number(input.monthlyRent) || 0);
    let leaseMonths = Math.max(1, Number(input.leaseMonths) || 12);
    let grossCommission = 0;

    if (dealType === 'sale') {
      dealAmount = Math.max(0, Number(input.dealAmount) || 0);
      if (input.commissionMode === 'fixed') {
        grossCommission = Math.max(0, Number(input.fixedCommission) || 0);
      } else {
        const rate = Math.max(0, Number(input.commissionRate ?? 1));
        grossCommission = round2((dealAmount * rate) / 100);
      }
    } else {
      dealAmount = input.overrideDealAmount && Number(input.dealAmount) > 0
        ? Math.max(0, Number(input.dealAmount))
        : round2(monthlyRent * leaseMonths);
      const mode = input.rentCommissionMode || 'half_month';
      if (mode === 'one_month') {
        grossCommission = round2(monthlyRent);
      } else if (mode === 'percent') {
        const rate = Math.max(0, Number(input.commissionRate ?? 5));
        grossCommission = round2((dealAmount * rate) / 100);
      } else if (mode === 'fixed') {
        grossCommission = Math.max(0, Number(input.fixedCommission) || 0);
      } else {
        grossCommission = round2(monthlyRent * 0.5);
      }
    }

    const partnerType = input.partnerType || 'none';
    let partnerShare = 0;
    if (partnerType !== 'none') {
      if (input.partnerSplitMode === 'fixed') {
        partnerShare = Math.min(grossCommission, Math.max(0, Number(input.partnerFixedAmount) || 0));
      } else {
        const pct = Math.min(100, Math.max(0, Number(input.partnerSplitPercent ?? 50)));
        partnerShare = round2((grossCommission * pct) / 100);
      }
    }

    const companyPool = Math.max(0, round2(grossCommission - partnerShare));

    let marketerShare = 0;
    if (input.marketerId || input.marketerName) {
      if (input.marketerSplitMode === 'fixed') {
        marketerShare = Math.min(companyPool, Math.max(0, Number(input.marketerFixedAmount) || 0));
      } else {
        const mPct = Math.min(100, Math.max(0, Number(input.marketerSharePercent ?? 0)));
        marketerShare = round2((companyPool * mPct) / 100);
      }
    }

    const officeNetShare = Math.max(0, round2(companyPool - marketerShare));

    const colStatus = input.collectionStatus || 'pending';
    let collectedAmount = 0;
    if (colStatus === 'collected') {
      collectedAmount = grossCommission;
    } else if (colStatus === 'partial') {
      collectedAmount = Math.min(grossCommission, Math.max(0, Number(input.collectedAmount) || 0));
    }
    const remainingAmount = Math.max(0, round2(grossCommission - collectedAmount));

    return {
      dealAmount,
      monthlyRent,
      leaseMonths,
      grossCommission,
      partnerShare,
      companyPool,
      marketerShare,
      officeNetShare,
      collectedAmount,
      remainingAmount
    };
  };

  RE.VIEWING_STATUSES = [
    { id: 'scheduled', label: 'مجدولة', badge: 'badge-info' },
    { id: 'completed', label: 'تمت المعاينة', badge: 'badge-primary' },
    { id: 'interested', label: 'مهتم جداً', badge: 'badge-success' },
    { id: 'negotiating', label: 'قيد التفاوض / سوم', badge: 'badge-warning' },
    { id: 'not_suitable', label: 'غير مناسب', badge: 'badge-neutral' },
    { id: 'cancelled', label: 'ملغاة', badge: 'badge-danger' }
  ];

  RE.PIPELINE_STAGES = [
    { id: 'new', label: 'طلب جديد', color: '#2563eb' },
    { id: 'offers_sent', label: 'إرسال عروض', color: '#7c3aed' },
    { id: 'viewing', label: 'معاينة ميدانية', color: '#d97706' },
    { id: 'negotiating', label: 'تفاوض / سوم', color: '#ea580c' },
    { id: 'contracted', label: 'إبرام العقد', color: '#15803d' }
  ];

  RE.PERMISSIONS_LIST = [
    { id: 'dashboard.view', label: 'عرض الرئيسية' },
    { id: 'properties.view', label: 'عرض العقارات والخريطة' },
    { id: 'properties.create', label: 'إضافة واستيراد العقارات' },
    { id: 'properties.edit', label: 'تعديل العقارات' },
    { id: 'properties.delete', label: 'حذف العقارات' },
    { id: 'properties.export', label: 'تصدير وطباعة العقارات' },
    { id: 'owners.view', label: 'الاطلاع على سجل الملاك السري' },
    { id: 'owners.manage', label: 'إضافة وتعديل وحذف الملاك' },
    { id: 'requests.view', label: 'عرض الطلبات ومسار الصفقات والمعاينات' },
    { id: 'requests.create', label: 'إدارة الطلبات وجدولة المعاينات' },
    { id: 'matching.view', label: 'استخدام المطابقة الذكية' },
    { id: 'contracts.view', label: 'عرض العقود والصفقات' },
    { id: 'contracts.manage', label: 'إبرام وتعديل العقود' },
    { id: 'contracts.approve', label: 'اعتماد العقود' },
    { id: 'contracts.delete', label: 'حذف العقود' },
    { id: 'contracts.export', label: 'تصدير وطباعة العقود' },
    { id: 'accounting.view', label: 'عرض المعاملات المحاسبية والمالية' },
    { id: 'accounting.manage', label: 'إضافة وتعديل المعاملات المحاسبية' },
    { id: 'accounting.approve', label: 'اعتماد المعاملات المالية' },
    { id: 'accounting.export', label: 'تصدير التقارير المحاسبية' },
    { id: 'commissions.view', label: 'عرض العمولات وحصص الوسطاء' },
    { id: 'commissions.manage', label: 'إدارة دفعات وسندات العمولات' },
    { id: 'commissions.approve', label: 'اعتماد وصرف العمولات' },
    { id: 'partners.manage', label: 'إدارة المكاتب والبث التسويقي' },
    { id: 'reports.view', label: 'عرض التقارير والإحصائيات' },
    { id: 'notifications.view', label: 'إدارة الإشعارات' },
    { id: 'users.manage', label: 'إدارة المستخدمين والصلاحيات' },
    { id: 'property_types.manage', label: 'إدارة أنواع العقارات وموقع العقار' },
    { id: 'settings.manage', label: 'تعديل الإعدادات والهوية والتكاملات' }
  ];

  RE.ROLE_TEMPLATES = {
    admin: {
      label: 'مدير النظام',
      permissions: RE.PERMISSIONS_LIST.map((p) => p.id)
    },
    sales_manager: {
      label: 'مدير المبيعات والعقارات',
      permissions: [
        'dashboard.view', 'properties.view', 'properties.create', 'properties.edit', 'properties.export',
        'owners.view', 'owners.manage',
        'requests.view', 'requests.create', 'matching.view',
        'contracts.view', 'contracts.manage', 'contracts.approve', 'contracts.export',
        'accounting.view', 'accounting.manage', 'accounting.approve', 'accounting.export',
        'commissions.view', 'commissions.manage', 'commissions.approve',
        'partners.manage', 'reports.view', 'notifications.view'
      ]
    },
    broker: {
      label: 'وسيط عقاري',
      permissions: [
        'dashboard.view', 'properties.view', 'properties.create', 'properties.edit', 'properties.export',
        'requests.view', 'requests.create', 'matching.view',
        'contracts.view', 'contracts.manage', 'contracts.export',
        'commissions.view',
        'partners.manage', 'notifications.view'
      ]
    },
    data_entry: {
      label: 'مدخل بيانات',
      permissions: [
        'dashboard.view', 'properties.view', 'properties.create', 'properties.edit',
        'requests.view', 'requests.create', 'notifications.view'
      ]
    },
    viewer: {
      label: 'مستعرض (قراءة فقط)',
      permissions: ['dashboard.view', 'properties.view', 'requests.view', 'contracts.view', 'reports.view']
    }
  };

  RE.getRoleTemplates = function () {
    const custom = (RE.storage && RE.storage.getState()?.settings?.roleTemplates) || {};
    const out = {};
    Object.entries(RE.ROLE_TEMPLATES).forEach(([k, tpl]) => {
      const ov = custom[k];
      out[k] = {
        label: ov?.label || tpl.label,
        permissions: Array.isArray(ov?.permissions) ? [...ov.permissions] : [...tpl.permissions]
      };
    });
    Object.entries(custom).forEach(([k, ov]) => {
      if (!out[k] && ov && Array.isArray(ov.permissions)) {
        out[k] = { label: ov.label || k, permissions: [...ov.permissions] };
      }
    });
    return out;
  };

  RE.DEFAULT_SETTINGS = {
    companyName: 'شركة فيلا لأعمال السمسرة العقارية',
    companyTagline: 'إدارة واستثمار وتسويق العقارات الفاخرة',
    logoDataUrl: '',
    currency: 'د.ك',
    phone: '+965 2244 8800',
    phone2: '+965 9988 7766',
    whatsapp: '96599887766',
    email: 'info@villa-realestate.kw',
    website: 'https://villa-realestate.kw',
    address: 'الكويت - شرق - برج فيلا التجاري',
    social: {
      instagram: '@villa_realestate_kw',
      twitter: '@villa_re_kw',
      snapchat: 'villa.kw',
      linkedin: 'villa-realestate-kw'
    },
    theme: 'light',
    primaryColor: '#162d4c',
    accentColor: '#c59b43',
    sidebarColor: '#102138',
    requireLogin: true,
    expiryWarningDays: 14,
    integrations: {
      paciApiKey: '',
      paciApiEndpoint: '',
      geminiApiKey: '',
      whatsappBusinessToken: '',
      whatsappPhoneId: '',
      googleMapsApiKey: '',
      webhookUrl: '',
      mobileApiEnabled: false
    }
  };

  // Extensible Navigation Registry: future modules can push into RE.NAV_ITEMS dynamically
  RE.NAV_ITEMS = [
    { id: 'dashboard', label: 'الرئيسية', section: 'أساسي', permission: 'dashboard.view', icon: 'home' },
    { id: 'properties', label: 'العقارات', section: 'إدارة المخزون', permission: 'properties.view', icon: 'building' },
    { id: 'map-view', label: 'خريطة العقارات', section: 'إدارة المخزون', permission: 'properties.view', icon: 'map' },
    { id: 'property-form', label: 'إضافة عقار', section: 'إدارة المخزون', permission: 'properties.create', icon: 'plus-square' },
    { id: 'owners', label: 'سجل الملاك', section: 'إدارة المخزون', permission: 'owners.view', icon: 'key' },
    { id: 'requests', label: 'طلبات العملاء', section: 'العملاء والذكاء', permission: 'requests.view', icon: 'users' },
    { id: 'pipeline', label: 'مسار الصفقات', section: 'العملاء والذكاء', permission: 'requests.view', icon: 'kanban' },
    { id: 'viewings', label: 'جدول المعاينات', section: 'العملاء والذكاء', permission: 'requests.view', icon: 'calendar' },
    { id: 'request-form', label: 'إضافة طلب', section: 'العملاء والذكاء', permission: 'requests.create', icon: 'file-plus' },
    { id: 'matching', label: 'المطابقة الذكية', section: 'العملاء والذكاء', permission: 'matching.view', icon: 'sparkles' },
    { id: 'contracts', label: 'العقود والعمولات', section: 'الصفقات والمالية', permission: 'contracts.view', icon: 'contract' },
    { id: 'partners', label: 'المكاتب المتعاونة', section: 'التعاون والتقارير', permission: 'partners.manage', icon: 'handshake' },
    { id: 'campaigns', label: 'البث والتسويق', section: 'التعاون والتقارير', permission: 'partners.manage', icon: 'megaphone' },
    { id: 'reports', label: 'التقارير والإحصائيات', section: 'التعاون والتقارير', permission: 'reports.view', icon: 'chart' },
    { id: 'notifications', label: 'الإشعارات', section: 'التعاون والتقارير', permission: 'notifications.view', icon: 'bell', badgeKey: 'unreadNotifications' },
    { id: 'users', label: 'إدارة المستخدمين', section: 'النظام', permission: 'users.manage', icon: 'shield' },
    { id: 'settings', label: 'الإعدادات', section: 'النظام', permission: 'settings.manage', icon: 'settings' }
  ];

  // Future Expansion Blueprint Registry (Ready to attach modules without rebuilding DB or UI)
  RE.FUTURE_MODULES = [
    { id: 'paci_gis', title: 'الرقم الآلي PACI وتحديد الإحداثيات الذكي', desc: 'التحقق من الرقم الآلي (8 أرقام) وجلب إحداثيات مناطق الكويت تلقائياً', status: 'مفعّل ✓' },
    { id: 'whatsapp_business', title: 'ربط WhatsApp Business API والبث الجماعي', desc: 'إرسال العروض والحملات عبر Meta Cloud API أو روابط wa.me التلقائية', status: 'مفعّل ✓' },
    { id: 'gemini_ai', title: 'مساعد Gemini AI للبحث والتوصيات', desc: 'تحليل طلبات العملاء وتوليد الوصف التسويقي عبر بوابة الخادم الآمنة', status: 'مفعّل ✓' },
    { id: 'google_maps', title: 'خريطة الكويت التفاعلية و Google Maps', desc: 'عرض العقارات على خريطة تفاعلية وجلب الإحداثيات والروابط تلقائياً', status: 'مفعّل ✓' },
    { id: 'contracts', title: 'إدارة العقود والعمولات وسندات القبض', desc: 'سجلات العقود والدفعات وسندات القبض وكشف المحاسب الشهري', status: 'مفعّل ✓' },
    { id: 'crm_suite', title: 'سجل الملاك وجدول المعاينات ومسار الصفقات', desc: 'إدارة سرية للملاك، جدولة المعاينات، ولوحة Kanban لمراحل الصفقات', status: 'مفعّل ✓' },
    { id: 'mobile_app', title: 'تطبيق الجوال والربط الخارجي (Webhook)', desc: 'إرسال أحداث المنصة وتصدير JSON عبر بوابة موقّعة', status: 'جاهز للربط' }
  ];
})(window);
