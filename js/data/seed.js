(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  function svgPhoto(title, subtitle, c1, c2, badge) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <rect width="900" height="600" fill="url(#g)"/>
      <circle cx="760" cy="120" r="170" fill="rgba(255,255,255,0.07)"/>
      <circle cx="150" cy="490" r="210" fill="rgba(255,255,255,0.05)"/>
      <g fill="rgba(255,255,255,0.14)">
        <rect x="180" y="210" width="170" height="250" rx="8"/>
        <rect x="370" y="150" width="210" height="310" rx="8"/>
        <rect x="600" y="245" width="130" height="215" rx="8"/>
      </g>
      <g fill="rgba(255,255,255,0.22)">
        <rect x="205" y="240" width="35" height="35" rx="4"/><rect x="260" y="240" width="35" height="35" rx="4"/>
        <rect x="205" y="295" width="35" height="35" rx="4"/><rect x="260" y="295" width="35" height="35" rx="4"/>
        <rect x="400" y="185" width="42" height="42" rx="4"/><rect x="465" y="185" width="42" height="42" rx="4"/>
        <rect x="400" y="248" width="42" height="42" rx="4"/><rect x="465" y="248" width="42" height="42" rx="4"/>
        <rect x="400" y="311" width="42" height="42" rx="4"/><rect x="465" y="311" width="42" height="42" rx="4"/>
      </g>
      <rect x="48" y="46" width="190" height="40" rx="20" fill="rgba(197,155,67,0.92)"/>
      <text x="143" y="72" text-anchor="middle" fill="#12140e" font-family="Tahoma, Arial, sans-serif" font-size="18" font-weight="bold">${badge}</text>
      <text x="450" y="518" text-anchor="middle" fill="#ffffff" font-family="Tahoma, Arial, sans-serif" font-size="34" font-weight="bold">${title}</text>
      <text x="450" y="556" text-anchor="middle" fill="rgba(255,255,255,0.82)" font-family="Tahoma, Arial, sans-serif" font-size="20">${subtitle}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  RE.seed = {
    async ensureSeedData() {
      const state = RE.storage.getState();
      if (state.initialized) return;

      const now = Date.now();
      const day = 86400000;
      const isoDaysAgo = (d) => new Date(now - d * day).toISOString();
      const isoDaysAhead = (d) => new Date(now + d * day).toISOString().slice(0, 10);

      // Users
      state.users = [
        {
          id: 'usr_admin',
          username: 'admin',
          passwordHash: RE.auth.hashPassword('Admin@2026'),
          name: 'أحمد المنصور',
          email: 'ahmad@nukhba-realestate.kw',
          phone: '99887766',
          role: 'admin',
          roleLabel: 'مدير النظام',
          active: true,
          permissions: RE.ROLE_TEMPLATES.admin.permissions,
          createdAt: isoDaysAgo(60)
        },
        {
          id: 'usr_sales',
          username: 'sara',
          passwordHash: RE.auth.hashPassword('Sara@2026'),
          name: 'سارة العتيبي',
          email: 'sara@nukhba-realestate.kw',
          phone: '97766554',
          role: 'sales_manager',
          roleLabel: 'مدير المبيعات والعقارات',
          active: true,
          permissions: RE.ROLE_TEMPLATES.sales_manager.permissions,
          createdAt: isoDaysAgo(40)
        },
        {
          id: 'usr_broker',
          username: 'khaled',
          passwordHash: RE.auth.hashPassword('Khaled@2026'),
          name: 'خالد الدوسري',
          email: 'khaled@nukhba-realestate.kw',
          phone: '66554433',
          role: 'broker',
          roleLabel: 'وسيط عقاري',
          active: true,
          permissions: RE.ROLE_TEMPLATES.broker.permissions,
          createdAt: isoDaysAgo(25)
        }
      ];
      state.activeUserId = 'usr_admin';

      // Sample Media in IndexedDB
      const mediaSeeds = [
        { id: 'med_h1_1', dataUrl: svgPhoto('فيلا فاخرة - الشامية', 'واجهة مودرن • تشطيب سوبر ديلوكس', '#0f4c3a', '#19352d', 'H-0001'), name: 'villa-front.svg' },
        { id: 'med_h1_2', dataUrl: svgPhoto('الصالون الرئيسي والمسبح', 'إطلالة داخلية واسعة مع حديقة', '#1d3b4f', '#0d1f2a', 'معرض داخلي'), name: 'villa-pool.svg' },
        { id: 'med_l1_1', dataUrl: svgPhoto('أرض سكنية زاوية - المسيلة', 'موقع مميز على شارعين وارتداد', '#3b4a2b', '#1b2413', 'L-0001'), name: 'land-corner.svg' },
        { id: 'med_b1_1', dataUrl: svgPhoto('عمارة استثمارية - السالمية', 'دخل شهري مرتفع • 10 أدوار', '#243447', '#141d26', 'B-0001'), name: 'building-salmiya.svg' },
        { id: 'med_c1_1', dataUrl: svgPhoto('قسيمة تجارية - شرق', 'إطلالة على شارع رئيسي حيوي', '#4b3621', '#21170d', 'C-0001'), name: 'commercial-sharq.svg' },
        { id: 'med_i1_1', dataUrl: svgPhoto('قسيمة صناعية - الري', 'موقع استراتيجي وميزانين مجهز', '#363b40', '#181b1e', 'I-0001'), name: 'industrial-rai.svg' },
        { id: 'med_ch1_1', dataUrl: svgPhoto('شاليه بحري صف أول - الخيران', 'واجهة بحرية خاصة ومسبح', '#0b4f6c', '#072a3a', 'CH-0001'), name: 'chalet-khiran.svg' }
      ];
      for (const m of mediaSeeds) {
        await RE.storage.saveMedia({ ...m, mime: 'image/svg+xml', size: 2048 });
      }

      // Properties (Unique coded)
      state.properties = [
        {
          id: 'prop_1',
          code: 'H-0001',
          typeId: 'house',
          typeLabel: 'بيت',
          sitePosition: 'شارع واحد',
          locationDetails: 'شارع رئيسي داخلي قريب من الخدمات والمسجد',
          locationText: 'شارع واحد - شارع رئيسي داخلي قريب من الخدمات والمسجد',
          governorate: 'العاصمة',
          area: 'الشامية',
          block: '4',
          street: 'شارع 42',
          avenue: '',
          plotNumber: '14',
          size: 750,
          frontageLength: 25,
          depth: 30,
          setback: 6,
          orientations: ['شمالية'],
          sourceOfficeName: 'دار النخبة العقارية',
          sourceOfficePhone: '99887766',
          price: 1250000,
          description: 'بيت سكن خاص فخم مجدد بالكامل 3 أدوار وسرداب، مسبح داخلي، مصعد ألماني، حديقة أمامية، مواقف مظللة لـ 6 سيارات، وثيقة حرة وجاهز للتسليم الفوري.',
          photos: ['med_h1_1', 'med_h1_2'],
          mainPhotoId: 'med_h1_1',
          attachments: [],
          status: 'available',
          createdAt: isoDaysAgo(12),
          expiryDate: isoDaysAhead(45),
          notes: 'المالك مرن بالتفاوض للجادين - المعاينة بموعد مسبق.',
          googleMapsUrl: 'https://www.google.com/maps?q=29.3422,47.9628',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.3422&lng=47.9628',
          civilNumber: '12048592',
          lat: 29.3422,
          lng: 47.9628
        },
        {
          id: 'prop_2',
          code: 'L-0001',
          typeId: 'land',
          typeLabel: 'أرض',
          sitePosition: 'زاوية شارعين',
          locationDetails: 'ارتداد واسع 18 متر قريبة من الخدمات',
          locationText: 'زاوية شارعين - ارتداد واسع 18 متر قريبة من الخدمات',
          governorate: 'مبارك الكبير',
          area: 'المسيلة',
          block: '5',
          street: 'شارع 12',
          avenue: 'جادة 3',
          plotNumber: '149',
          size: 500,
          frontageLength: 20,
          depth: 25,
          setback: 18,
          orientations: ['شمالية', 'شرقية'],
          sourceOfficeName: 'دار النخبة العقارية',
          sourceOfficePhone: '99887766',
          price: 680000,
          description: 'أرض سكنية مميزة في المسيلة بموقع زاوية وارتداد كبير، قريبة من طريق الفحيحيل السريع والخدمات، واجهة عريضة صالحة للفرز أو البناء الفاخر.',
          photos: ['med_l1_1'],
          mainPhotoId: 'med_l1_1',
          attachments: [],
          status: 'available',
          createdAt: isoDaysAgo(8),
          expiryDate: isoDaysAhead(6), // Triggers expiring warning notification!
          notes: 'الأرض فضاء والوثيقة حرة.',
          googleMapsUrl: 'https://www.google.com/maps?q=29.2401,48.0751',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.2401&lng=48.0751',
          civilNumber: '44901233',
          lat: 29.2401,
          lng: 48.0751
        },
        {
          id: 'prop_3',
          code: 'B-0001',
          typeId: 'building',
          typeLabel: 'عمارة',
          sitePosition: 'شارع وساحة',
          locationDetails: 'على شارع رئيسي مقابل ساحة مواقف',
          locationText: 'شارع وساحة - على شارع رئيسي مقابل ساحة مواقف',
          governorate: 'حولي',
          area: 'السالمية',
          block: '9',
          street: 'شارع المغيرة بن شعبة',
          avenue: '',
          plotNumber: '28',
          size: 1000,
          frontageLength: 25,
          depth: 40,
          setback: 8,
          orientations: ['شرقية'],
          sourceOfficeName: 'مكتب الريادة العقاري',
          sourceOfficePhone: '99445566',
          price: 2400000,
          description: 'عمارة استثمارية حديثة البناء مكونة من 10 أدوار وسرداب ومحلين تجاريين، مؤجرة بالكامل بعقود موثقة ودخل شهري مجزٍ وعائد سنوي 7.8%.',
          photos: ['med_b1_1'],
          mainPhotoId: 'med_b1_1',
          attachments: [],
          status: 'available',
          createdAt: isoDaysAgo(18),
          expiryDate: isoDaysAhead(30),
          notes: 'تتوفر كشوفات الإيجارات والميزانية السنوية عند الطلب.',
          googleMapsUrl: 'https://www.google.com/maps?q=29.3358,48.0672',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.3358&lng=48.0672',
          civilNumber: '22098741',
          lat: 29.3358,
          lng: 48.0672
        },
        {
          id: 'prop_4',
          code: 'C-0001',
          typeId: 'commercial',
          typeLabel: 'قسيمة تجارية',
          sitePosition: 'بطن وظهر',
          locationDetails: 'قلب المنطقة التجارية - واجهة زجاجية',
          locationText: 'بطن وظهر - قلب المنطقة التجارية - واجهة زجاجية',
          governorate: 'العاصمة',
          area: 'شرق',
          block: '3',
          street: 'شارع أحمد الجابر',
          avenue: '',
          plotNumber: '7',
          size: 850,
          frontageLength: 25,
          depth: 34,
          setback: 6,
          orientations: ['شمالية', 'جنوبية'],
          sourceOfficeName: 'دار النخبة العقارية',
          sourceOfficePhone: '99887766',
          price: 3850000,
          description: 'قسيمة تجارية استراتيجية في شرق تصلح لمقر شركة كبرى أو برج مكتبي، نسبة بناء عالية ومواقف سيارات متعددة.',
          photos: ['med_c1_1'],
          mainPhotoId: 'med_c1_1',
          attachments: [],
          status: 'negotiating',
          createdAt: isoDaysAgo(21),
          expiryDate: isoDaysAhead(20),
          notes: 'يوجد عرض شراء قيد الدراسة.',
          googleMapsUrl: 'https://www.google.com/maps?q=29.3797,47.9896',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.3797&lng=47.9896',
          civilNumber: '11033412',
          lat: 29.3797,
          lng: 47.9896
        },
        {
          id: 'prop_5',
          code: 'I-0001',
          typeId: 'industrial',
          typeLabel: 'قسيمة صناعية',
          sitePosition: 'زاوية شارعين',
          locationDetails: 'مدخل مباشر من الطريق الدائري الخامس',
          locationText: 'زاوية شارعين - مدخل مباشر من الطريق الدائري الخامس',
          governorate: 'الفروانية',
          area: 'الري',
          block: '1',
          street: 'شارع محمد بن القاسم',
          avenue: '',
          plotNumber: '52',
          size: 1500,
          frontageLength: 30,
          depth: 50,
          setback: 10,
          orientations: ['غربية', 'جنوبية'],
          sourceOfficeName: 'شركة المدار للوساطة العقارية',
          sourceOfficePhone: '97553322',
          price: 1650000,
          description: 'قسيمة صناعية معارض ومخازن بارتفاع 9 أمتار ومكاتب إدارية، ترخيص ساري وتجهيز كامل للدفاع المدني.',
          photos: ['med_i1_1'],
          mainPhotoId: 'med_i1_1',
          attachments: [],
          status: 'rented',
          createdAt: isoDaysAgo(35),
          expiryDate: '',
          notes: 'مؤجرة لشركة لوجستية بعقد 5 سنوات.',
          googleMapsUrl: 'https://www.google.com/maps?q=29.3134,47.9341',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.3134&lng=47.9341',
          civilNumber: '33019844',
          lat: 29.3134,
          lng: 47.9341
        },
        {
          id: 'prop_6',
          code: 'CH-0001',
          typeId: 'chalet',
          typeLabel: 'شاليه',
          sitePosition: 'بطن وظهر',
          locationDetails: 'المرحلة الثالثة - واجهة بحرية 20 متر',
          locationText: 'بطن وظهر - المرحلة الثالثة - واجهة بحرية 20 متر',
          governorate: 'الأحمدي',
          area: 'صباح الأحمد البحرية',
          block: '3',
          street: 'الطريق البحري 314',
          avenue: '',
          plotNumber: '314',
          size: 620,
          frontageLength: 20,
          depth: 31,
          setback: 5,
          orientations: ['شرقية'],
          sourceOfficeName: 'دار النخبة العقارية',
          sourceOfficePhone: '99887766',
          price: 540000,
          description: 'شاليه فاخر صف أول على الخور، مسبح خاص مدفأ، 6 غرف ماستر، ديوانية مستقلة ومربط قارب.',
          photos: ['med_ch1_1'],
          mainPhotoId: 'med_ch1_1',
          attachments: [],
          status: 'sold',
          createdAt: isoDaysAgo(42),
          expiryDate: '',
          notes: 'تم إتمام البيع بنجاح.',
          googleMapsUrl: 'https://www.google.com/maps?q=28.6458,48.3665',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=28.6458&lng=48.3665',
          civilNumber: '55078110',
          lat: 28.6458,
          lng: 48.3665
        }
      ];

      state.codeCounters = { H: 1, L: 1, B: 1, C: 1, I: 1, CH: 1 };

      // Client Requests
      state.requests = [
        {
          id: 'req_1',
          clientName: 'عبدالعزيز الرشيد',
          phone: '99112233',
          whatsapp: '96599112233',
          email: 'az.rasheed@example.com',
          typeId: 'house',
          typeLabel: 'بيت',
          governorate: 'العاصمة',
          area: 'الشامية',
          altAreas: ['كيفان', 'الروضة', 'العديلية'],
          minPrice: 950000,
          maxPrice: 1350000,
          requiredSize: 650,
          specialConditions: 'مسبح، مصعد، حديث أو مجدد، وثيقة حرة',
          notes: 'عميل جاد ومستعد للشراء الفوري كاش.',
          status: 'active',
          createdAt: isoDaysAgo(5)
        },
        {
          id: 'req_2',
          clientName: 'شركة الأفق للاستثمار',
          phone: '22994411',
          whatsapp: '96598877661',
          email: 'invest@ofoq.kw',
          typeId: 'building',
          typeLabel: 'عمارة',
          governorate: 'حولي',
          area: 'السالمية',
          altAreas: ['حولي', 'الجابرية'],
          minPrice: 1800000,
          maxPrice: 2600000,
          requiredSize: 900,
          specialConditions: 'دخل شهري مرتفع، شارع رئيسي',
          notes: 'مطلوب كشف الدخل قبل المعاينة.',
          status: 'active',
          createdAt: isoDaysAgo(3)
        },
        {
          id: 'req_3',
          clientName: 'مها الصباح',
          phone: '66001122',
          whatsapp: '96566001122',
          email: 'maha.s@example.com',
          typeId: 'land',
          typeLabel: 'أرض',
          governorate: 'مبارك الكبير',
          area: 'المسيلة',
          altAreas: ['أبو فطيرة', 'الفنيطيس'],
          minPrice: 550000,
          maxPrice: 720000,
          requiredSize: 450,
          specialConditions: 'زاوية أو شارعين، ارتداد',
          notes: 'يفضل موقع هادئ.',
          status: 'active',
          createdAt: isoDaysAgo(1)
        }
      ];

      // Partner Offices
      state.partners = [
        {
          id: 'prt_1',
          officeName: 'مكتب الريادة العقاري',
          managerName: 'فهد المطيري',
          jobTitle: 'المدير التنفيذي',
          phone: '99445566',
          whatsapp: '96599445566',
          email: 'fahad@riyada-re.kw',
          notes: 'شريك استراتيجي في عقارات العاصمة وحولي الاستثمارية.',
          createdAt: isoDaysAgo(30)
        },
        {
          id: 'prt_2',
          officeName: 'شركة المدار للوساطة العقارية',
          managerName: 'نواف العجمي',
          jobTitle: 'مدير التسويق العقاري',
          phone: '97553322',
          whatsapp: '96597553322',
          email: 'nawaf@madar-kw.com',
          notes: 'متخصصون في القسائم السكنية والشاليهات.',
          createdAt: isoDaysAgo(15)
        }
      ];

      // Sample Share Link
      state.shareLinks = [
        {
          id: 'shr_1',
          token: 'PARTNER-RIYADA-2026',
          partnerId: 'prt_1',
          propertyIds: ['prop_1', 'prop_3'],
          title: 'عرض عقارات مختارة للعاصمة وحولي',
          createdAt: isoDaysAgo(2),
          responses: {
            prop_1: {
              status: 'interested',
              note: 'لدينا مشتري جاهز للمعاينة يوم الخميس الساعة 5 مساءً.',
              updatedAt: isoDaysAgo(1)
            }
          }
        }
      ];

      state.notifications = [
        {
          id: 'ntf_seed_1',
          type: 'partner_response',
          title: 'رد مكتب متعاون: مكتب الريادة العقاري',
          message: 'سجّل المكتب حالة "مهتم" على العقار [H-0001].',
          severity: 'warning',
          linkRoute: 'partners',
          linkParam: 'shr_1',
          read: false,
          createdAt: isoDaysAgo(1)
        },
        {
          id: 'ntf_seed_2',
          type: 'match_found',
          title: 'تطابق ذكي بنسبة 100%',
          message: 'العقار [H-0001] في الشامية يطابق طلب العميل عبدالعزيز الرشيد.',
          severity: 'info',
          linkRoute: 'matching',
          linkParam: 'req_1',
          read: false,
          createdAt: isoDaysAgo(2)
        }
      ];

      state.initialized = true;
      RE.storage.commit();
      RE.notifications.checkExpiringListings();
    }
  };
})(window);
