(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  RE.SCHEMA_VERSION = 1;

  RE.DEFAULT_PROPERTY_TYPES = [
    { id: 'land', label: 'أرض', prefix: 'L', active: true },
    { id: 'house', label: 'بيت', prefix: 'H', active: true },
    { id: 'building', label: 'عمارة', prefix: 'B', active: true },
    { id: 'industrial', label: 'قسيمة صناعية', prefix: 'I', active: true },
    { id: 'commercial', label: 'قسيمة تجارية', prefix: 'C', active: true },
    { id: 'office', label: 'مكتب', prefix: 'O', active: true },
    { id: 'warehouse', label: 'مخزن', prefix: 'W', active: true },
    { id: 'chalet', label: 'شاليه', prefix: 'CH', active: true },
    { id: 'farm', label: 'مزرعة', prefix: 'F', active: true }
  ];

  RE.PROPERTY_STATUSES = [
    { id: 'available', label: 'متاح', badge: 'badge-success' },
    { id: 'negotiating', label: 'قيد التفاوض', badge: 'badge-warning' },
    { id: 'reserved', label: 'محجوز', badge: 'badge-info' },
    { id: 'sold', label: 'مباع', badge: 'badge-danger' },
    { id: 'rented', label: 'مؤجر', badge: 'badge-primary' },
    { id: 'expired', label: 'منتهي العرض', badge: 'badge-neutral' }
  ];

  RE.GOVERNORATES = {
    'العاصمة': ['الشامية', 'كيفان', 'الروضة', 'العديلية', 'الفيحاء', 'النزهة', 'ضاحية عبدالله السالم', 'الخالدية', 'القادسية', 'المنصورية', 'قرطبة', 'السرة', 'اليرموك', 'شرق', 'المرقاب', 'بنيد القار', 'دسمان'],
    'حولي': ['حولي', 'السالمية', 'الجابرية', 'سلوى', 'الرميثية', 'بيان', 'مشرف', 'الشعب', 'حطين', 'الشهداء', 'الزهراء', 'السلام', 'الصديق'],
    'الفروانية': ['الفروانية', 'خيطان', 'العارضية', 'إشبيلية', 'عبدالله المبارك', 'الري', 'الضجيج', 'الفردوس', 'الرابية', 'صباح الناصر'],
    'الأحمدي': ['الأحمدي', 'الفحيحيل', 'المنقف', 'أبو حليفة', 'المهبولة', 'الفنطاس', 'العقيلة', 'صباح الأحمد', 'صباح الأحمد البحرية', 'الخيران', 'الوفرة', 'الشعيبة'],
    'الجهراء': ['الجهراء', 'سعد العبدالله', 'المطلاع', 'النسيم', 'العيون', 'القصر', 'الصليبية', 'العبدلي', 'أمغرة'],
    'مبارك الكبير': ['مبارك الكبير', 'القرين', 'العدان', 'القصور', 'صباح السالم', 'المسيلة', 'أبو فطيرة', 'الفنيطيس', 'المسايل']
  };

  RE.SITE_POSITIONS = [
    'شارع واحد',
    'زاوية شارعين',
    'شارع وسكة جانبية',
    'شارع وسكة خلفية',
    'زاوية محول',
    'شارع وساحة',
    'ثلاث واجهات',
    'ثلاث شوارع',
    'بطن وظهر'
  ];

  RE.LAND_ORIENTATIONS = ['غربية', 'جنوبية', 'شمالية', 'شرقية'];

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

  RE.PARTNER_RESPONSE_STATUSES = [
    { id: 'pending', label: 'بانتظار الرد', badge: 'badge-neutral' },
    { id: 'interested', label: 'مهتم', badge: 'badge-success' },
    { id: 'needs_info', label: 'يحتاج معلومات إضافية', badge: 'badge-warning' },
    { id: 'not_interested', label: 'غير مهتم', badge: 'badge-danger' }
  ];

  RE.PERMISSIONS_LIST = [
    { id: 'dashboard.view', label: 'عرض الرئيسية' },
    { id: 'properties.view', label: 'عرض العقارات' },
    { id: 'properties.create', label: 'إضافة وتعديل العقارات' },
    { id: 'properties.delete', label: 'حذف العقارات' },
    { id: 'requests.view', label: 'عرض طلبات العملاء' },
    { id: 'requests.create', label: 'إضافة وتعديل الطلبات' },
    { id: 'matching.view', label: 'استخدام المطابقة الذكية' },
    { id: 'partners.manage', label: 'إدارة المكاتب والمشاركة' },
    { id: 'reports.view', label: 'عرض التقارير والإحصائيات' },
    { id: 'notifications.view', label: 'إدارة الإشعارات' },
    { id: 'users.manage', label: 'إدارة المستخدمين والصلاحيات' },
    { id: 'settings.manage', label: 'تعديل الإعدادات والهوية' }
  ];

  RE.ROLE_TEMPLATES = {
    admin: {
      label: 'مدير النظام',
      permissions: RE.PERMISSIONS_LIST.map((p) => p.id)
    },
    sales_manager: {
      label: 'مدير المبيعات والعقارات',
      permissions: [
        'dashboard.view', 'properties.view', 'properties.create', 'requests.view',
        'requests.create', 'matching.view', 'partners.manage', 'reports.view', 'notifications.view'
      ]
    },
    broker: {
      label: 'وسيط عقاري',
      permissions: [
        'dashboard.view', 'properties.view', 'properties.create', 'requests.view',
        'requests.create', 'matching.view', 'partners.manage', 'notifications.view'
      ]
    },
    data_entry: {
      label: 'مدخل بيانات',
      permissions: [
        'dashboard.view', 'properties.view', 'properties.create', 'requests.view', 'requests.create', 'notifications.view'
      ]
    },
    viewer: {
      label: 'مستعرض (قراءة فقط)',
      permissions: ['dashboard.view', 'properties.view', 'requests.view', 'reports.view']
    }
  };

  RE.DEFAULT_SETTINGS = {
    companyName: 'دار النخبة العقارية',
    companyTagline: 'إدارة واستثمار وتسويق العقارات الفاخرة',
    logoDataUrl: '',
    currency: 'د.ك',
    phone: '+965 2244 8800',
    phone2: '+965 9988 7766',
    whatsapp: '96599887766',
    email: 'info@nukhba-realestate.kw',
    website: 'https://nukhba-realestate.kw',
    address: 'الكويت - شرق - برج النخبة التجاري - الدور 14',
    social: {
      instagram: '@nukhba_realestate',
      twitter: '@nukhba_kw',
      snapchat: 'nukhba.kw',
      linkedin: 'nukhba-realestate'
    },
    theme: 'light',
    primaryColor: '#0f4c3a',
    accentColor: '#c59b43',
    sidebarColor: '#0e1f1a',
    requireLogin: true,
    expiryWarningDays: 14,
    integrations: {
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
    { id: 'property-form', label: 'إضافة عقار', section: 'إدارة المخزون', permission: 'properties.create', icon: 'plus-square' },
    { id: 'requests', label: 'طلبات العملاء', section: 'العملاء والذكاء', permission: 'requests.view', icon: 'users' },
    { id: 'request-form', label: 'إضافة طلب', section: 'العملاء والذكاء', permission: 'requests.create', icon: 'file-plus' },
    { id: 'matching', label: 'المطابقة الذكية', section: 'العملاء والذكاء', permission: 'matching.view', icon: 'sparkles' },
    { id: 'partners', label: 'المكاتب المتعاونة', section: 'التعاون والتقارير', permission: 'partners.manage', icon: 'handshake' },
    { id: 'reports', label: 'التقارير والإحصائيات', section: 'التعاون والتقارير', permission: 'reports.view', icon: 'chart' },
    { id: 'notifications', label: 'الإشعارات', section: 'التعاون والتقارير', permission: 'notifications.view', icon: 'bell', badgeKey: 'unreadNotifications' },
    { id: 'users', label: 'إدارة المستخدمين', section: 'النظام', permission: 'users.manage', icon: 'shield' },
    { id: 'settings', label: 'الإعدادات', section: 'النظام', permission: 'settings.manage', icon: 'settings' }
  ];

  // Future Expansion Blueprint Registry (Ready to attach modules without rebuilding DB or UI)
  RE.FUTURE_MODULES = [
    { id: 'mobile_app', title: 'تطبيق الجوال (iOS / Android)', desc: 'نقاط مزامنة JSON API جاهزة عبر طبقة DataAdapter', status: 'جاهز للربط' },
    { id: 'whatsapp_business', title: 'ربط WhatsApp Business API', desc: 'إرسال العروض والتنبيهات الآلية مباشرة من النظام', status: 'واجهة Adapter مفعّلة' },
    { id: 'gemini_ai', title: 'مساعد Gemini AI للبحث والتوصيات', desc: 'تحليل أوصاف العقارات والبحث الدلالي الذكي', status: 'واجهة Adapter مفعّلة' },
    { id: 'google_maps', title: 'تكامل Google Maps SDK المتقدم', desc: 'رسم الحدود والبحث المكاني المتقدم', status: 'مربوط بالروابط والإحداثيات' },
    { id: 'marketing_sync', title: 'أنظمة التسويق العقاري والرسائل الجماعية', desc: 'تصدير XML/JSON للبوابات العقارية وحملات البث', status: 'مهيأ هيكلياً' },
    { id: 'contracts', title: 'إدارة العقود والسماسرة والمبيعات والإيجارات', desc: 'سجلات العقود والعمولات متوافقة مع Schema الحالي', status: 'مهيأ في Schema' }
  ];
})(window);
