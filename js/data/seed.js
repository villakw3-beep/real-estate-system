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

      // Default staff directory (credentials managed exclusively via Supabase Auth on cloud)
      state.users = [
        {
          id: 'usr_admin',
          username: 'admin',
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
        { id: 'med_h1_1', dataUrl: svgPhoto('قسيمة سكنية - الشامية', 'واجهة مودرن • تشطيب سوبر ديلوكس', '#0f4c3a', '#19352d', 'H-0001'), name: 'house-front.svg' },
        { id: 'med_h1_2', dataUrl: svgPhoto('الصالة الرئيسية والحديقة', 'إطلالة داخلية واسعة', '#1d3b4f', '#0d1f2a', 'معرض داخلي'), name: 'house-garden.svg' },
        { id: 'med_l1_1', dataUrl: svgPhoto('أرض سكنية زاوية - المسيلة', 'موقع مميز على شارعين', '#3b4a2b', '#1b2413', 'L-0001'), name: 'land-corner.svg' },
        { id: 'med_b1_1', dataUrl: svgPhoto('عمارة استثمارية - السالمية', 'دخل شهري مرتفع • 10 أدوار', '#243447', '#141d26', 'B-0001'), name: 'building-salmiya.svg' },
        { id: 'med_m1_1', dataUrl: svgPhoto('مجمع تجاري - شرق', 'إطلالة على شارع رئيسي حيوي', '#4b3621', '#21170d', 'M-0001'), name: 'complex-sharq.svg' },
        { id: 'med_ap1_1', dataUrl: svgPhoto('شقة تمليك - السالمية', 'تشطيب حديث • إطلالة بحرية', '#0b4f6c', '#072a3a', 'AP-0001'), name: 'apartment-salmiya.svg' },
        { id: 'med_sh1_1', dataUrl: svgPhoto('محل تجاري - حولي', 'واجهة على شارع تجاري رئيسي', '#363b40', '#181b1e', 'SH-0001'), name: 'shop-hawalli.svg' },
        { id: 'med_o1_1', dataUrl: svgPhoto('مكتب تجاري - المرقاب', 'دور كامل ومجهز بالكامل', '#2c3e50', '#1a252f', 'O-0001'), name: 'office-mirqab.svg' }
      ];
      for (const m of mediaSeeds) {
        await RE.storage.saveMedia({ ...m, mime: 'image/svg+xml', size: 2048 });
      }

      state.sitePositionOptions = JSON.parse(JSON.stringify(RE.DEFAULT_SITE_POSITIONS));

      state.externalBrokers = [
        { id: 'eb_1', name: 'بدر العنزي', phone: '99123456', whatsapp: '96599123456', notes: 'مسوق عقاري - العاصمة وحولي', createdAt: isoDaysAgo(20) },
        { id: 'eb_2', name: 'فيصل السبيعي', phone: '66778899', whatsapp: '96566778899', notes: 'مسوق عقاري - العقارات الاستثمارية والتجارية', createdAt: isoDaysAgo(10) }
      ];

      // Properties (Unique coded covering the 7 official types)
      state.properties = [
        {
          id: 'prop_1',
          code: 'H-0001',
          typeId: 'house',
          typeLabel: 'بيت',
          isDraft: false,
          source: {
            type: 'direct',
            marketerId: 'usr_broker',
            marketerName: 'خالد الدوسري',
            marketerPhone: '66554433',
            notes: 'تواصل مباشر مع المالك.'
          },
          enteredByUserId: 'usr_admin',
          enteredByName: 'أحمد المنصور',
          sitePosition: 'شارع واحد',
          siteNotes: 'شارع رئيسي داخلي قريب من الخدمات والمسجد',
          locationText: 'شارع واحد - شارع رئيسي داخلي قريب من الخدمات والمسجد',
          governorate: 'العاصمة',
          area: 'الشامية',
          block: '4',
          street: 'شارع 42',
          plotNumber: '14',
          size: 750,
          frontageLength: 25,
          depth: 30,
          specs: {
            floorsCount: 'ثلاثة أدوار',
            hasBasement: 'yes',
            hasElevator: 'yes',
            buildingAge: 4,
            builtArea: 1450,
            parkingCount: 6,
            buildingCondition: 'مجدد',
            housingSystem: 'سكن عائلة واحدة'
          },
          revenue: null,
          offerMode: 'limit',
          offerAmount: 1250000,
          price: 1250000,
          bidsHistory: [
            { id: 'bid_1', amount: 1180000, date: isoDaysAgo(4).slice(0, 10), recordedBy: 'أحمد المنصور', note: 'سوم أولي' }
          ],
          status: 'available',
          saleInfo: null,
          notes: 'بيت سكن خاص فخم 3 أدوار وسرداب ومصعد ومواقف مظللة، وثيقة حرة.',
          photos: ['med_h1_1', 'med_h1_2'],
          mainPhotoId: 'med_h1_1',
          videos: [],
          attachments: [],
          createdAt: isoDaysAgo(12),
          updatedAt: isoDaysAgo(4),
          updatedByName: 'أحمد المنصور',
          changeLog: [],
          shareHistory: [],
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
          isDraft: false,
          source: {
            type: 'direct',
            marketerId: 'usr_sales',
            marketerName: 'سارة العتيبي',
            marketerPhone: '97766554',
            notes: ''
          },
          enteredByUserId: 'usr_admin',
          enteredByName: 'أحمد المنصور',
          sitePosition: 'زاوية',
          siteNotes: 'قريبة من الخدمات وطريق الفحيحيل',
          locationText: 'زاوية - قريبة من الخدمات وطريق الفحيحيل',
          governorate: 'مبارك الكبير',
          area: 'المسيلة',
          block: '5',
          street: 'شارع 12',
          plotNumber: '149',
          size: 500,
          frontageLength: 20,
          depth: 25,
          specs: {},
          revenue: null,
          offerMode: 'final',
          offerAmount: 680000,
          price: 680000,
          bidsHistory: [],
          status: 'available',
          saleInfo: null,
          notes: 'الأرض فضاء والوثيقة حرة وصالحة للبناء الفوري.',
          photos: ['med_l1_1'],
          mainPhotoId: 'med_l1_1',
          videos: [],
          attachments: [],
          createdAt: isoDaysAgo(8),
          changeLog: [],
          shareHistory: [],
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
          isDraft: false,
          source: {
            type: 'indirect',
            partnerId: 'prt_1',
            partnerName: 'مكتب الريادة العقاري',
            contactId: 'prt_1_c1',
            contactName: 'فهد المطيري',
            contactPhone: '99445566',
            notes: 'بالمشاركة مع مكتب الريادة - نسبة متفق عليها.'
          },
          enteredByUserId: 'usr_admin',
          enteredByName: 'أحمد المنصور',
          sitePosition: 'بطن وظهر',
          siteNotes: 'على شارع رئيسي مقابل ساحة مواقف',
          locationText: 'بطن وظهر - على شارع رئيسي مقابل ساحة مواقف',
          governorate: 'حولي',
          area: 'السالمية',
          block: '9',
          street: 'شارع المغيرة بن شعبة',
          plotNumber: '28',
          size: 1000,
          frontageLength: 25,
          depth: 40,
          specs: {
            floorsCount: '10',
            hasBasement: 'yes',
            buildingAge: 5,
            buildingCondition: 'بحالة جيدة',
            elevatorsCount: 2,
            parkingCount: 30
          },
          revenue: {
            mode: 'detailed',
            totalActualMonthly: 0,
            totalExpectedMonthly: 0,
            detailed: {
              apartments: [
                { id: 'ap_r1', type: 'غرفتين وصالة', count: 28, rentalStatus: 'rented', actualRent: 360, expectedRent: 360 },
                { id: 'ap_r2', type: 'غرفتين وصالة', count: 2, rentalStatus: 'vacant', actualRent: 0, expectedRent: 370 }
              ],
              shops: [
                { id: 'sh_r1', shopNo: '1', rentalStatus: 'rented', actualRent: 1400, expectedRent: 1400 },
                { id: 'sh_r2', shopNo: '2', rentalStatus: 'rented', actualRent: 1400, expectedRent: 1400 }
              ],
              offices: [],
              basement: { rentalStatus: 'rented', actualRent: 1800, expectedRent: 1800 }
            }
          },
          offerMode: 'limit',
          offerAmount: 2400000,
          price: 2400000,
          bidsHistory: [],
          status: 'available',
          saleInfo: null,
          notes: 'عمارة استثمارية مؤجرة بنسبة عالية مع كشوفات إيجار متاحة.',
          photos: ['med_b1_1'],
          mainPhotoId: 'med_b1_1',
          videos: [],
          attachments: [],
          createdAt: isoDaysAgo(18),
          changeLog: [],
          shareHistory: [],
          googleMapsUrl: 'https://www.google.com/maps?q=29.3358,48.0672',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.3358&lng=48.0672',
          civilNumber: '22098741',
          lat: 29.3358,
          lng: 48.0672
        },
        {
          id: 'prop_4',
          code: 'M-0001',
          typeId: 'complex',
          typeLabel: 'مجمع',
          isDraft: false,
          source: {
            type: 'broker',
            externalBrokerId: 'eb_2',
            externalBrokerName: 'فيصل السبيعي',
            externalBrokerPhone: '66778899',
            notes: 'من المسوق الخارجي فيصل السبيعي'
          },
          enteredByUserId: 'usr_sales',
          enteredByName: 'سارة العتيبي',
          sitePosition: 'رأس',
          siteNotes: 'قلب المنطقة التجارية - 3 واجهات',
          locationText: 'رأس - قلب المنطقة التجارية',
          governorate: 'العاصمة',
          area: 'شرق',
          block: '3',
          street: 'شارع أحمد الجابر',
          plotNumber: '7',
          size: 850,
          frontageLength: 25,
          depth: 34,
          specs: {
            complexType: 'مجمع مختلط',
            floorsCount: '6',
            buildingAge: 6,
            buildingCondition: 'بحالة جيدة',
            elevatorsCount: 3,
            hasBasement: 'yes',
            hasPrivateParking: 'yes',
            parkingCount: 45
          },
          revenue: {
            mode: 'total',
            totalActualMonthly: 22000,
            totalExpectedMonthly: 25500,
            detailed: { apartments: [], shops: [], offices: [], basement: { rentalStatus: 'none', actualRent: 0, expectedRent: 0 } }
          },
          offerMode: 'bid',
          offerAmount: '',
          price: 0,
          bidsHistory: [
            { id: 'bid_2', amount: 3650000, date: isoDaysAgo(5).slice(0, 10), recordedBy: 'سارة العتيبي', note: 'سوم جاد من شركة استثمارية' }
          ],
          status: 'negotiating',
          saleInfo: null,
          notes: 'مجمع تجاري استراتيجي في شرق، متاح على السوم.',
          photos: ['med_m1_1'],
          mainPhotoId: 'med_m1_1',
          videos: [],
          attachments: [],
          createdAt: isoDaysAgo(21),
          changeLog: [],
          shareHistory: [],
          googleMapsUrl: 'https://www.google.com/maps?q=29.3797,47.9896',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.3797&lng=47.9896',
          civilNumber: '11033412',
          lat: 29.3797,
          lng: 47.9896
        },
        {
          id: 'prop_5',
          code: 'AP-0001',
          typeId: 'apartment',
          typeLabel: 'شقة',
          isDraft: false,
          source: {
            type: 'direct',
            marketerId: 'usr_broker',
            marketerName: 'خالد الدوسري',
            marketerPhone: '66554433',
            notes: ''
          },
          enteredByUserId: 'usr_admin',
          enteredByName: 'أحمد المنصور',
          sitePosition: '',
          siteNotes: '',
          locationText: 'السالمية - شارع سالم المبارك',
          governorate: 'حولي',
          area: 'السالمية',
          block: '10',
          street: 'شارع سالم المبارك',
          plotNumber: '18',
          size: 145,
          frontageLength: '',
          depth: '',
          specs: {
            floorNumber: '7',
            unitNumber: '702',
            unitArea: 145,
            bedrooms: 3,
            livingRooms: 1,
            bathrooms: 3,
            parkingCount: 2,
            apartmentCondition: 'جديدة',
            rentalStatus: 'rented'
          },
          revenue: {
            rentalStatus: 'rented',
            actualRent: 550,
            expectedRent: 550
          },
          offerMode: 'final',
          offerAmount: 118000,
          price: 118000,
          bidsHistory: [],
          status: 'available',
          saleInfo: null,
          notes: 'شقة تمليك مؤجرة حالياً ووثيقة حرة.',
          photos: ['med_ap1_1'],
          mainPhotoId: 'med_ap1_1',
          videos: [],
          attachments: [],
          createdAt: isoDaysAgo(6),
          changeLog: [],
          shareHistory: [],
          googleMapsUrl: 'https://www.google.com/maps?q=29.3358,48.0672',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.3358&lng=48.0672',
          civilNumber: '22991100',
          lat: 29.3358,
          lng: 48.0672
        },
        {
          id: 'prop_6',
          code: 'SH-0001',
          typeId: 'shop',
          typeLabel: 'محل',
          isDraft: false,
          source: {
            type: 'indirect',
            partnerId: 'prt_2',
            partnerName: 'شركة المدار للوساطة العقارية',
            contactId: 'prt_2_c1',
            contactName: 'نواف العجمي',
            contactPhone: '97553322',
            notes: ''
          },
          enteredByUserId: 'usr_admin',
          enteredByName: 'أحمد المنصور',
          sitePosition: '',
          siteNotes: '',
          locationText: 'حولي - شارع تونس',
          governorate: 'حولي',
          area: 'حولي',
          block: '6',
          street: 'شارع تونس',
          plotNumber: '9',
          size: 80,
          frontageLength: '',
          depth: '',
          specs: {
            unitArea: 80,
            unitNumber: '3',
            activityType: 'كافيه ومخبز',
            rentalStatus: 'rented'
          },
          revenue: {
            rentalStatus: 'rented',
            actualRent: 1100,
            expectedRent: 1100
          },
          offerMode: 'limit',
          offerAmount: 185000,
          price: 185000,
          bidsHistory: [],
          status: 'rented',
          saleInfo: null,
          notes: 'محل تجاري مؤجر بعقد سنوي منتظم.',
          photos: ['med_sh1_1'],
          mainPhotoId: 'med_sh1_1',
          videos: [],
          attachments: [],
          createdAt: isoDaysAgo(15),
          changeLog: [],
          shareHistory: [],
          googleMapsUrl: 'https://www.google.com/maps?q=29.3328,48.0286',
          kuwaitFinderUrl: 'https://gis.paci.gov.kw/?lat=29.3328&lng=48.0286',
          civilNumber: '33019844',
          lat: 29.3328,
          lng: 48.0286
        }
      ];

      state.codeCounters = { H: 1, L: 1, B: 1, M: 1, AP: 1, SH: 1, O: 0, CN: 1 };

      // Sample Contract
      state.contracts = [
        {
          id: 'cnt_1',
          code: 'CN-0001',
          dealType: 'rent',
          status: 'completed',
          collectionStatus: 'collected',
          contractDate: isoDaysAgo(10).slice(0, 10),
          referenceNo: 'BK-2026-001',
          propertyId: 'prop_6',
          propertyCode: 'SH-0001',
          propertyTitle: 'SH-0001 • محل - حولي',
          requestId: '',
          firstPartyName: 'شركة النخبة العقارية (المالك)',
          firstPartyPhone: '22448800',
          firstPartyCivil: '',
          secondPartyName: 'مؤسسة مذاق للضيافة',
          secondPartyPhone: '97711223',
          secondPartyCivil: '',
          dealAmount: 13200,
          monthlyRent: 1100,
          leaseMonths: 12,
          commissionMode: 'percent',
          rentCommissionMode: 'one_month',
          commissionRate: 0,
          fixedCommission: 0,
          commissionPayer: 'buyer',
          partnerType: 'partner_office',
          partnerId: 'prt_2',
          externalBrokerId: '',
          partnerName: 'شركة المدار للوساطة العقارية',
          partnerSplitMode: 'percent',
          partnerSplitPercent: 50,
          partnerFixedAmount: 0,
          partnerShare: 550,
          marketerId: 'usr_broker',
          marketerName: 'خالد الدوسري',
          marketerSplitMode: 'percent',
          marketerSharePercent: 20,
          marketerFixedAmount: 0,
          marketerShare: 110,
          grossCommission: 1100,
          officeNetShare: 440,
          collectedAmount: 1100,
          remainingAmount: 0,
          paymentNotes: 'تم تحصيل كامل العمولة بشيك مصدق ومناصفة الشريك.',
          notes: 'عقد إيجار تجاري سنوي — شهر كامل عمولة مناصفة 50% مع شركة المدار.',
          enteredByUserId: 'usr_admin',
          enteredByName: 'أحمد المنصور',
          createdAt: isoDaysAgo(10),
          updatedAt: isoDaysAgo(10)
        }
      ];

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
          contacts: [
            { id: 'prt_1_c1', name: 'فهد المطيري', phone: '99445566', jobTitle: 'المدير التنفيذي' },
            { id: 'prt_1_c2', name: 'جاسم الخالدي', phone: '99001122', jobTitle: 'مستشار عقاري' }
          ],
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
          contacts: [
            { id: 'prt_2_c1', name: 'نواف العجمي', phone: '97553322', jobTitle: 'مدير التسويق العقاري' },
            { id: 'prt_2_c2', name: 'مشاري السالم', phone: '66443322', jobTitle: 'مسؤول العقود' }
          ],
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
