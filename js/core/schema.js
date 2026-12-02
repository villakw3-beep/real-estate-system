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
