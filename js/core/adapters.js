(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  const NOISY_BUS_EVENTS = new Set([
    'sync:status',
    'state:changed',
    'notifications:changed',
    'auth:changed',
    'route:changed',
    'cloud:remote_change'
  ]);

  let _statusCache = {
    loaded: false,
    configured: { paci: false, paciKey: false, gemini: false, whatsapp: false, webhook: false },
    preferences: {
      geminiModel: 'gemini-3.8-flash',
      whatsappSendMode: 'auto',
      whatsappDefaultTemplate: 'hello_world',
      whatsappTemplateLang: 'en_US'
    },
    adminConfig: null,
    logs: []
  };

  function normalizeArabic(str) {
    return String(str || '')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .toLowerCase()
      .replace(/[،,؛;:!؟?()[\]{}"']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hasArabicTerm(paddedHaystack, term) {
    const clean = normalizeArabic(term);
    if (!clean) return false;
    return paddedHaystack.includes(` ${clean} `);
  }

  function parseArabicMoneyPhrases(normQuery) {
    let q = ` ${normQuery} `;
    q = q.replace(/(\d+(?:\.\d+)?)\s*مليون(?=\s|$)/g, (_, num) => ` ${Math.round(parseFloat(num) * 1000000)} `);
    q = q.replace(/(\d+(?:\.\d+)?)\s*(?:الف|الاف|k)(?=\s|$)/g, (_, num) => ` ${Math.round(parseFloat(num) * 1000)} `);
    q = q
      .replace(/(?:^|\s)مليون\s*ونصف?(?=\s|$)/g, ' 1500000 ')
      .replace(/(?:^|\s)مليون\s*وربع(?=\s|$)/g, ' 1250000 ')
      .replace(/(?:^|\s)نصف?\s*مليون(?=\s|$)/g, ' 500000 ')
      .replace(/(?:^|\s)مليونين(?=\s|$)/g, ' 2000000 ')
      .replace(/(?:^|\s)مليون(?=\s|$)/g, ' 1000000 ')
      .replace(/\s+/g, ' ')
      .trim();

    let minPrice = null;
    let maxPrice = null;

    const rangeMatch = q.match(/(?:من|بين)\s*(\d{4,10})\s*(?:الي|الى|و|-)\s*(\d{4,10})/);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      minPrice = Math.min(a, b);
      maxPrice = Math.max(a, b);
    }

    const maxMatch = q.match(/(?:اقل من|تحت|حد اقصي|بحدود|لا يتجاوز|ما يتعدي|حتي)\s*(\d{4,10})/);
    if (maxMatch) {
      maxPrice = Number(maxMatch[1]);
    }

    const minMatch = q.match(/(?:اكثر من|فوق|علي الاقل|من سعر|يبدأ من)\s*(\d{4,10})/);
    if (minMatch) {
      minPrice = Number(minMatch[1]);
    }

    return { minPrice, maxPrice };
  }

  function buildPropertyCatalogItem(p) {
    const validPrice = RE.getValidOfferPrice ? RE.getValidOfferPrice(p) : Number(p.price || 0);
    return {
      code: p.code,
      type: p.typeLabel || p.typeId,
      purpose: p.purpose || 'sale',
      status: p.status,
      gov: p.governorate,
      area: p.area,
      site: p.sitePosition || '',
      price: validPrice || 0,
      size: Number(p.siteSize || p.size || p.specs?.unitArea || 0),
      specs: {
        floors: p.specs?.floorsCount || '',
        hasBasement: p.specs?.hasBasement || '',
        hasElevator: p.specs?.hasElevator || '',
        condition: p.specs?.buildingCondition || p.specs?.apartmentCondition || '',
        rentalStatus: p.specs?.rentalStatus || ''
      },
      desc: `${p.description || ''} ${p.additionalNotes || ''} ${p.siteNotes || ''}`.trim().slice(0, 220)
    };
  }

  RE.adapters = {
    normalizeKuwaitCoords(a, b) {
      const n1 = parseFloat(a);
      const n2 = parseFloat(b);
      if (Number.isNaN(n1) || Number.isNaN(n2)) return null;
      // Handle Kuwait Finder (lng, lat) or PACI (x, y) order automatically
      if (n1 >= 46 && n1 <= 49.5 && n2 >= 28 && n2 <= 31) {
        return { lat: Number(n2.toFixed(6)), lng: Number(n1.toFixed(6)) };
      }
      if (n1 >= -90 && n1 <= 90 && n2 >= -180 && n2 <= 180) {
        return { lat: Number(n1.toFixed(6)), lng: Number(n2.toFixed(6)) };
      }
      return null;
    },

    normalizeKuwaitPhone(phone) {
      let digits = String(phone || '').replace(/[^\d]/g, '');
      if (!digits) return '';
      if (digits.startsWith('00')) {
        digits = digits.slice(2);
      }
      if (/^[24569]\d{7}$/.test(digits)) {
        return `965${digits}`;
      }
      return digits;
    },

    buildWaMeUrl(phone, message = '') {
      const cleanPhone = this.normalizeKuwaitPhone(phone);
      const text = String(message || '').trim();
      return `https://wa.me/${cleanPhone}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
    },

    getCachedStatus() {
      return _statusCache;
    },

    isWhatsAppCloudActive() {
      return Boolean(
        _statusCache?.configured?.whatsapp
        && _statusCache?.preferences?.whatsappSendMode !== 'wa_me'
        && RE.cloud?.isReady?.()
      );
    },

    async refreshStatus(force = false) {
      if (_statusCache.loaded && !force) return _statusCache;
      if (!RE.cloud?.isReady?.() || !RE.cloud?.integrationsAction) {
        return _statusCache;
      }
      const res = await RE.cloud.integrationsAction({ action: 'status' });
      if (res && res.ok) {
        _statusCache = {
          loaded: true,
          configured: res.configured || _statusCache.configured,
          preferences: res.preferences || _statusCache.preferences,
          adminConfig: res.adminConfig || null,
          logs: Array.isArray(res.logs) ? res.logs : []
        };
      }
      return _statusCache;
    },

    async saveServerConfig(configPayload) {
      if (!RE.cloud?.isReady?.() || !RE.cloud?.integrationsAction) {
        return { ok: false, error: 'يجب تسجيل الدخول بالوضع السحابي لحفظ مفاتيح الربط في الخادم' };
      }
      const res = await RE.cloud.integrationsAction({
        action: 'save_config',
        ...(configPayload || {})
      });
      if (res && res.ok) {
        _statusCache = {
          loaded: true,
          configured: res.configured || _statusCache.configured,
          preferences: res.preferences || _statusCache.preferences,
          adminConfig: res.adminConfig || null,
          logs: Array.isArray(res.logs) ? res.logs : []
        };
        // Keep browser app_settings free of secret API tokens
        const state = RE.storage?.getState?.();
        if (state?.settings) {
          state.settings.integrations = {
            ...(state.settings.integrations || {}),
            paciApiKey: '',
            paciApiEndpoint: '',
            geminiApiKey: '',
            whatsappBusinessToken: '',
            whatsappPhoneId: '',
            webhookUrl: '',
            mobileApiEnabled: Boolean(res.configured?.webhook)
          };
          RE.storage.commit();
        }
      }
      return res;
    },

    // Parse Google Maps, Kuwait Finder / PACI URL, or raw coordinates into { lat, lng }
    parseCoordinates(input, extraUrl = '') {
      const tryStr = `${input || ''} ${extraUrl || ''}`.trim();
      if (!tryStr) return null;

      const latMatch = tryStr.match(/[?&#]lat=(-?\d+(?:\.\d+)?)/i);
      const lngMatch = tryStr.match(/[?&#](?:lng|lon|long)=(-?\d+(?:\.\d+)?)/i);
      if (latMatch && lngMatch) {
        const res = this.normalizeKuwaitCoords(latMatch[1], lngMatch[1]);
        if (res) return res;
      }

      const xMatch = tryStr.match(/[?&#]x=(-?\d+(?:\.\d+)?)/i);
      const yMatch = tryStr.match(/[?&#]y=(-?\d+(?:\.\d+)?)/i);
      if (xMatch && yMatch) {
        const res = this.normalizeKuwaitCoords(yMatch[1], xMatch[1]);
        if (res) return res;
      }

      const patterns = [
        /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
        /[?&](?:q|ll|query|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/i,
        /(-?\d{1,3}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/
      ];
      for (const re of patterns) {
        const m = tryStr.match(re);
        if (m) {
          const res = this.normalizeKuwaitCoords(m[1], m[2]);
          if (res) return res;
        }
      }
      return null;
    },

    buildExactGoogleMapsUrl(lat, lng) {
      const la = parseFloat(lat);
      const ln = parseFloat(lng);
      if (!Number.isNaN(la) && !Number.isNaN(ln) && la >= -90 && la <= 90 && ln >= -180 && ln <= 180) {
        return `https://www.google.com/maps?q=${Number(la.toFixed(6))},${Number(ln.toFixed(6))}`;
      }
      return '';
    },

    buildPaciCivilUrl(civilNumber) {
      const clean = String(civilNumber || '').trim();
      if (/^\d{8}$/.test(clean)) {
        return `https://gis.paci.gov.kw/Search/${encodeURIComponent(clean)}`;
      }
      return '';
    },

    buildGoogleMapsUrl(prop) {
      if (prop.lat && prop.lng) {
        const exact = this.buildExactGoogleMapsUrl(prop.lat, prop.lng);
        if (exact) return exact;
      }
      if (prop.googleMapsUrl) return prop.googleMapsUrl;
      const q = encodeURIComponent(`${prop.governorate || ''} ${prop.area || ''} قطعة ${prop.block || ''} ${prop.avenue ? `جادة ${prop.avenue}` : ''} ${prop.street || ''}`.trim());
      return `https://www.google.com/maps/search/?api=1&query=${q}`;
    },

    buildKuwaitFinderUrl(prop) {
      const paciDirect = this.buildPaciCivilUrl(prop.civilNumber);
      if (paciDirect) return paciDirect;
      if (prop.kuwaitFinderUrl) return prop.kuwaitFinderUrl;
      if (prop.lat && prop.lng) {
        return `https://gis.paci.gov.kw/?lat=${prop.lat}&lng=${prop.lng}`;
      }
      return 'https://gis.paci.gov.kw/';
    },

    async lookupPaciCivilNumber(civilNumber, opts = {}) {
      const clean = String(civilNumber || '').replace(/[^\d]/g, '').trim();
      if (!/^\d{8}$/.test(clean)) {
        return {
          ok: false,
          reason: 'invalid_length',
          kuwaitFinderUrl: '',
          message: 'الرقم الآلي يجب أن يتكون من 8 أرقام بالضبط'
        };
      }

      const kuwaitFinderUrl = this.buildPaciCivilUrl(clean);

      if (RE.cloud?.isReady?.() && RE.cloud?.integrationsAction) {
        const serverRes = await RE.cloud.integrationsAction({
          action: 'paci_lookup',
          civilNumber: clean,
          isTest: Boolean(opts.isTest)
        });
        if (serverRes && serverRes.ok && serverRes.data) {
          return serverRes;
        }
        if (serverRes && serverRes.reason !== 'network_error' && serverRes.reason !== 'offline' && serverRes.reason !== 'unauthenticated') {
          return {
            ok: false,
            reason: serverRes.reason || 'not_configured',
            source: serverRes.source || 'direct_link',
            kuwaitFinderUrl: serverRes.kuwaitFinderUrl || kuwaitFinderUrl,
            message: serverRes.message || 'تم توليد رابط كويت فايندر المباشر للرقم الآلي'
          };
        }
      }

      // Local registry fallback when offline
      const state = RE.storage?.getState?.() || {};
      const match = (state.properties || []).find(
        (p) => !p.isDraft && String(p.civilNumber || '').trim() === clean
      );
      if (match) {
        const coords = (match.lat && match.lng) ? this.normalizeKuwaitCoords(match.lat, match.lng) : null;
        const googleMapsUrl = coords ? this.buildExactGoogleMapsUrl(coords.lat, coords.lng) : '';
        return {
          ok: true,
          source: 'company_registry',
          existingCode: match.code,
          kuwaitFinderUrl,
          googleMapsUrl,
          message: `الرقم الآلي مسجل مسبقاً على العقار ${match.code} — تم استخراج العنوان من السجل المحلي`,
          data: {
            governorate: match.governorate || '',
            area: match.area || '',
            block: match.block || '',
            avenue: match.avenue || '',
            street: match.street || '',
            plotNumber: match.plotNumber || '',
            lat: coords ? coords.lat : '',
            lng: coords ? coords.lng : '',
            kuwaitFinderUrl,
            googleMapsUrl
          }
        };
      }

      return {
        ok: false,
        reason: 'not_configured',
        source: 'direct_link',
        kuwaitFinderUrl,
        message: 'تم التحقق من الرقم الآلي (8 أرقام) وتوليد رابط كويت فايندر المباشر'
      };
    },

    async geocodeKuwaitAddress(addr = {}, opts = {}) {
      if (RE.cloud?.isReady?.() && RE.cloud?.integrationsAction) {
        const serverRes = await RE.cloud.integrationsAction({
          action: 'geocode_kuwait',
          governorate: addr.governorate || '',
          area: addr.area || '',
          block: addr.block || '',
          avenue: addr.avenue || '',
          street: addr.street || '',
          plotNumber: addr.plotNumber || '',
          query: addr.query || '',
          lat: addr.lat,
          lng: addr.lng,
          isTest: Boolean(opts.isTest)
        });
        if (serverRes && serverRes.ok && serverRes.lat && serverRes.lng) {
          return serverRes;
        }
      }

      const fallbackCoords = RE.getAreaCoords
        ? RE.getAreaCoords(addr.governorate, addr.area)
        : { lat: 29.3759, lng: 47.9774 };
      const googleMapsUrl = this.buildExactGoogleMapsUrl(fallbackCoords.lat, fallbackCoords.lng);
      return {
        ok: true,
        source: 'area_center',
        lat: fallbackCoords.lat,
        lng: fallbackCoords.lng,
        displayName: [addr.area, addr.governorate, 'الكويت'].filter(Boolean).join('، '),
        googleMapsUrl,
        kuwaitFinderUrl: `https://gis.paci.gov.kw/?lat=${fallbackCoords.lat}&lng=${fallbackCoords.lng}`
      };
    },

    // WhatsApp Adapter: uses Meta Cloud API when configured, with popup-safe wa.me fallback
    sendWhatsAppMessage(phone, message, opts = {}) {
      const normalizedPhone = this.normalizeKuwaitPhone(phone);
      const waMeUrl = this.buildWaMeUrl(normalizedPhone, message);
      if (!normalizedPhone) {
        RE.ui?.toast?.('رقم الواتساب غير صالح', 'warning');
        return { ok: false, error: 'رقم الواتساب غير صالح', waMeUrl: '' };
      }

      const useCloud = !opts.forceWaMe && (
        opts.forceCloudApi
        || this.isWhatsAppCloudActive()
      );

      if (!useCloud) {
        if (!opts.skipWindowOpen) {
          global.open(waMeUrl, '_blank', 'noopener');
        }
        return { ok: true, mode: 'wa_me', normalizedPhone, url: waMeUrl };
      }

      return RE.cloud.integrationsAction({
        action: 'whatsapp_send',
        phone: normalizedPhone,
        message: message || '',
        sendType: opts.sendType || 'text',
        templateName: opts.templateName,
        templateLang: opts.templateLang,
        templateParams: opts.templateParams,
        isTest: Boolean(opts.isTest)
      }).then((res) => {
        RE.bus.emit('integration:whatsapp_api', {
          phone: normalizedPhone,
          ok: Boolean(res?.ok),
          mode: res?.mode || 'cloud_api',
          messageId: res?.messageId || ''
        });
        if (res && res.ok) {
          if (!opts.silent) {
            RE.ui?.toast?.(`✓ تم إرسال رسالة واتساب مباشرة عبر Cloud API (${normalizedPhone})`, 'success');
          }
          return { ...res, url: waMeUrl };
        }
        const prefMode = _statusCache?.preferences?.whatsappSendMode || 'auto';
        if (prefMode === 'auto' && !opts.noFallbackOpen && !opts.skipWindowOpen) {
          global.open(waMeUrl, '_blank', 'noopener');
          if (!opts.silent) {
            RE.ui?.toast?.('تعذر الإرسال عبر Cloud API — تم فتح رابط wa.me المباشر كبديل', 'warning');
          }
        }
        return { ...(res || { ok: false }), url: waMeUrl };
      });
    },

    localSmartPropertySearch(queryText, propertiesList) {
      const state = RE.storage?.getState?.() || {};
      const allProps = (Array.isArray(propertiesList) ? propertiesList : (state.properties || [])).filter((p) => p && !p.isDraft);
      const normQ = normalizeArabic(queryText);
      const paddedQ = ` ${normQ} `;
      const { minPrice, maxPrice } = parseArabicMoneyPhrases(normQ);

      const typeAliases = {
        land: ['ارض', 'اراضي', 'قسيمه', 'قسايم', 'فضاء'],
        house: ['بيت', 'بيوت', 'فيلا', 'فلل', 'فله', 'دار', 'سكن', 'سكني'],
        building: ['عماره', 'عماير', 'بنايه', 'استثماري', 'استثماريه'],
        complex: ['مجمع', 'مجمعات', 'تجاري', 'تجاريه'],
        apartment: ['شقه', 'شقق', 'تمليك'],
        shop: ['محل', 'محلات', 'معرض'],
        office: ['مكتب', 'مكاتب']
      };
      const matchedTypeIds = [];
      for (const [tid, words] of Object.entries(typeAliases)) {
        if (words.some((w) => hasArabicTerm(paddedQ, w))) {
          matchedTypeIds.push(tid);
        }
      }

      const matchedAreas = [];
      const matchedGovs = [];
      if (RE.GOVERNORATES) {
        for (const [gov, areas] of Object.entries(RE.GOVERNORATES)) {
          if (hasArabicTerm(paddedQ, gov)) {
            matchedGovs.push(gov);
          }
          for (const area of areas) {
            const normArea = normalizeArabic(area);
            if (hasArabicTerm(paddedQ, normArea)) {
              matchedAreas.push(area);
            } else if (normArea.startsWith('ال') && hasArabicTerm(paddedQ, normArea.slice(2))) {
              matchedAreas.push(area);
            }
          }
        }
      }

      const wantCorner = hasArabicTerm(paddedQ, 'زاويه');
      const wantBatn = paddedQ.includes(' بطن وظهر ');
      const wantBasement = hasArabicTerm(paddedQ, 'سرداب');
      const wantElevator = hasArabicTerm(paddedQ, 'مصعد');
      const wantPool = hasArabicTerm(paddedQ, 'مسبح') || paddedQ.includes(' حمام سباحه ');
      const wantRented = hasArabicTerm(paddedQ, 'مؤجر') || hasArabicTerm(paddedQ, 'مؤجره') || hasArabicTerm(paddedQ, 'دخل');
      const wantAvailable = hasArabicTerm(paddedQ, 'متاح') || hasArabicTerm(paddedQ, 'متاحه');
      const wantSale = hasArabicTerm(paddedQ, 'بيع') || hasArabicTerm(paddedQ, 'للبيع');
      const wantRent = hasArabicTerm(paddedQ, 'ايجار') || hasArabicTerm(paddedQ, 'للايجار');

      const stopWords = new Set([
        'في', 'من', 'الي', 'علي', 'عن', 'مع', 'او', 'و', 'اقل', 'اكثر', 'تحت', 'فوق',
        'بحدود', 'مليون', 'الف', 'دينار', 'كويتي', 'عقار', 'عقارات', 'اريد', 'ابحث',
        'مطلوب', 'بشارع', 'قطعه', 'ذكر', 'السبب'
      ]);
      const rawTokens = normQ.split(/\s+/).filter((t) => t.length >= 2 && !stopWords.has(t) && !/^\d+(\.\d+)?$/.test(t));

      const scored = [];
      for (const p of allProps) {
        const price = RE.getValidOfferPrice ? (RE.getValidOfferPrice(p) || Number(p.price || 0)) : Number(p.price || 0);
        if (maxPrice !== null && (!price || price > maxPrice)) continue;
        if (minPrice !== null && (!price || price < minPrice)) continue;
        if (wantSale && p.purpose === 'rent') continue;
        if (wantRent && p.purpose !== 'rent') continue;
        if (wantAvailable && !(p.status === 'available' || p.status === 'negotiating')) continue;

        let score = 0;
        const reasons = [];

        if (normQ.includes(normalizeArabic(p.code || ''))) {
          score += 50;
          reasons.push(`تطابق كود العقار (${p.code})`);
        }
        if (matchedTypeIds.length) {
          if (matchedTypeIds.includes(p.typeId)) {
            score += 25;
            reasons.push(`نوع مطابق: ${p.typeLabel}`);
          } else {
            continue;
          }
        }
        if (matchedAreas.length) {
          if (matchedAreas.includes(p.area)) {
            score += 25;
            reasons.push(`منطقة مطابقة: ${p.area}`);
          } else {
            continue;
          }
        } else if (matchedGovs.length) {
          if (matchedGovs.includes(p.governorate)) {
            score += 18;
            reasons.push(`محافظة مطابقة: ${p.governorate}`);
          } else {
            continue;
          }
        }

        const propBlob = normalizeArabic([
          p.code, p.typeLabel, p.governorate, p.area, p.sitePosition,
          p.description, p.additionalNotes, p.siteNotes, JSON.stringify(p.specs || {})
        ].join(' '));

        if (wantCorner) {
          if (p.sitePosition === 'زاوية' || propBlob.includes('زاويه')) { score += 12; reasons.push('موقع زاوية'); }
          else continue;
        }
        if (wantBatn) {
          if (p.sitePosition === 'بطن وظهر' || propBlob.includes('بطن وظهر')) { score += 12; reasons.push('بطن وظهر'); }
          else continue;
        }
        if (wantBasement) {
          if (p.specs?.hasBasement === 'yes' || propBlob.includes('سرداب')) { score += 10; reasons.push('يحتوي على سرداب'); }
          else continue;
        }
        if (wantElevator) {
          if (p.specs?.hasElevator === 'yes' || Number(p.specs?.elevatorsCount) > 0 || propBlob.includes('مصعد')) {
            score += 10; reasons.push('يحتوي على مصعد');
          } else continue;
        }
        if (wantPool) {
          if (propBlob.includes('مسبح')) { score += 10; reasons.push('يحتوي على مسبح'); }
          else continue;
        }
        if (wantRented) {
          const calc = RE.calculatePropertyRevenue ? RE.calculatePropertyRevenue(p) : { actualMonthly: 0 };
          if (p.specs?.rentalStatus === 'rented' || calc.actualMonthly > 0) {
            score += 12; reasons.push('مدر للدخل / مؤجر');
          } else continue;
        }

        if (maxPrice !== null && price) {
          score += 15;
          reasons.push(`ضمن الميزانية (حتى ${maxPrice.toLocaleString('en-US')} د.ك)`);
        } else if (minPrice !== null && price) {
          score += 10;
        }

        // Token fallback scoring if no structured criteria matched
        let tokenHits = 0;
        for (const tk of rawTokens) {
          if (propBlob.includes(tk)) tokenHits += 1;
        }
        if (!matchedTypeIds.length && !matchedAreas.length && !matchedGovs.length && maxPrice === null && minPrice === null && !wantCorner && !wantBatn && !wantBasement && !wantElevator && !wantPool && !wantRented && !wantAvailable && !wantSale && !wantRent) {
          if (rawTokens.length && tokenHits === 0) continue;
        }
        score += tokenHits * 5;
        if (p.status === 'available') score += 4;

        scored.push({
          property: p,
          score,
          aiReason: reasons.join(' • ') || 'مطابق لمعايير البحث'
        });
      }

      scored.sort((a, b) => b.score - a.score);
      const matched = scored.slice(0, 12).map((item) => ({
        ...item.property,
        aiReason: item.aiReason
      }));

      const criteriaParts = [];
      if (matchedTypeIds.length) criteriaParts.push(`النوع: ${matchedTypeIds.join('، ')}`);
      if (matchedAreas.length) criteriaParts.push(`المنطقة: ${matchedAreas.join('، ')}`);
      else if (matchedGovs.length) criteriaParts.push(`المحافظة: ${matchedGovs.join('، ')}`);
      if (maxPrice !== null) criteriaParts.push(`الحد الأقصى: ${maxPrice.toLocaleString('en-US')} د.ك`);
      if (minPrice !== null) criteriaParts.push(`الحد الأدنى: ${minPrice.toLocaleString('en-US')} د.ك`);

      const summary = matched.length
        ? `تم تحليل طلبك عبر المحرك الذكي المحلي والعثور على ${matched.length} عقار مطابق${criteriaParts.length ? ` (${criteriaParts.join(' | ')})` : ''}.`
        : 'لم يتم العثور على عقارات مطابقة تماماً لهذه المعايير في المخزون الحالي — جرب توسيع المنطقة أو الميزانية.';

      return {
        mode: 'local_smart',
        summary,
        properties: matched
      };
    },

    // Gemini AI Adapter (Server-side REST JSON mode with local Arabic NLP fallback)
    async askGeminiRecommendation(queryText, opts = {}) {
      const state = RE.storage?.getState?.() || {};
      const activeProps = (state.properties || []).filter((p) => p && !p.isDraft);
      const catalog = activeProps.slice(0, 60).map(buildPropertyCatalogItem);

      if (RE.cloud?.isReady?.() && RE.cloud?.integrationsAction) {
        const res = await RE.cloud.integrationsAction({
          action: 'gemini_search',
          query: queryText,
          catalog,
          isTest: Boolean(opts.isTest)
        });
        if (res && res.ok && res.mode === 'gemini_live') {
          const highlights = res.highlights || {};
          const matchedCodes = Array.isArray(res.matchedCodes) ? res.matchedCodes : [];
          const propByCode = new Map(activeProps.map((p) => [String(p.code || '').toUpperCase(), p]));
          const matchedProps = [];
          for (const code of matchedCodes) {
            const p = propByCode.get(String(code || '').toUpperCase());
            if (p) {
              matchedProps.push({
                ...p,
                aiReason: highlights[code] || highlights[p.code] || ''
              });
            }
          }
          return {
            mode: 'gemini_live',
            modelUsed: res.modelUsed,
            latencyMs: res.latencyMs,
            summary: res.summary,
            properties: matchedProps,
            highlights
          };
        }
        const localFallback = this.localSmartPropertySearch(queryText, activeProps);
        return {
          ...localFallback,
          serverReason: res?.reason || '',
          serverError: res?.error || ''
        };
      }

      return this.localSmartPropertySearch(queryText, activeProps);
    },

    async generatePropertyMarketingCopy(prop = {}) {
      const state = RE.storage?.getState?.() || {};
      const typeCfg = (state.propertyTypes || RE.DEFAULT_PROPERTY_TYPES || []).find((t) => t.id === prop.typeId);
      const typeLabel = prop.typeLabel || typeCfg?.specTitle || typeCfg?.label || 'عقار';
      const validPrice = RE.getValidOfferPrice ? RE.getValidOfferPrice(prop) : Number(prop.price || 0);
      const formattedOffer = RE.formatOfferPrice ? RE.formatOfferPrice(prop) : '';
      const revCalc = RE.calculatePropertyRevenue ? RE.calculatePropertyRevenue(prop) : null;

      const conciseSnapshot = {
        code: prop.code || '',
        purpose: prop.purpose === 'rent' ? 'إيجار' : 'بيع',
        type: typeLabel,
        governorate: prop.governorate || '',
        area: prop.area || '',
        block: prop.block || '',
        street: prop.street || '',
        sitePosition: prop.sitePosition || '',
        size: prop.siteSize || prop.size || prop.specs?.unitArea || '',
        frontage: prop.frontageLength || '',
        depth: prop.depth || '',
        specs: prop.specs || {},
        offerText: formattedOffer,
        price: validPrice || '',
        actualMonthlyIncome: revCalc?.actualMonthly || 0,
        actualYieldPercent: revCalc?.actualYield || null,
        existingNotes: prop.additionalNotes || ''
      };

      if (RE.cloud?.isReady?.() && RE.cloud?.integrationsAction) {
        const res = await RE.cloud.integrationsAction({
          action: 'gemini_describe',
          property: conciseSnapshot
        });
        if (res && res.ok && res.description) {
          return {
            mode: 'gemini_live',
            modelUsed: res.modelUsed,
            latencyMs: res.latencyMs,
            text: res.description
          };
        }
      }

      // Structured Kuwaiti real-estate marketing template fallback
      const locParts = [prop.area, prop.governorate ? `محافظة ${prop.governorate}` : ''].filter(Boolean);
      if (prop.block) locParts.push(`قطعة ${prop.block}`);
      const header = `${prop.purpose === 'rent' ? 'للإيجار' : 'للبيع'}: ${typeLabel}${locParts.length ? ` في ${locParts.join(' — ')}` : ''}.`;

      const detailBits = [];
      const areaSize = prop.siteSize || prop.size || prop.specs?.unitArea;
      if (areaSize) detailBits.push(`المساحة ${Number(areaSize).toLocaleString('en-US')} م²`);
      if (prop.sitePosition) detailBits.push(`الموقع ${prop.sitePosition}`);
      if (prop.frontageLength) detailBits.push(`واجهة ${prop.frontageLength} م`);
      if (prop.specs?.floorsCount) detailBits.push(prop.specs.floorsCount);
      if (prop.specs?.hasBasement === 'yes') detailBits.push('يوجد سرداب');
      if (prop.specs?.hasElevator === 'yes') detailBits.push('يوجد مصعد');
      if (prop.specs?.buildingCondition) detailBits.push(`الحالة: ${prop.specs.buildingCondition}`);
      if (prop.specs?.bedrooms) detailBits.push(`${prop.specs.bedrooms} غرف نوم`);

      const lines = [header];
      if (detailBits.length) lines.push(`المواصفات: ${detailBits.join('، ')}.`);
      if (revCalc && revCalc.actualMonthly > 0) {
        const cur = state.settings?.currency || 'د.ك';
        const yieldNote = revCalc.actualYield ? ` (بعائد سنوي ${revCalc.actualYield}%)` : '';
        lines.push(`الدخل الشهري الفعلي: ${revCalc.actualMonthly.toLocaleString('en-US')} ${cur}${yieldNote}.`);
      }
      if (formattedOffer && formattedOffer !== '—' && formattedOffer !== 'غير محدد') {
        lines.push(`العرض: ${formattedOffer}.`);
      }
      lines.push(`للتواصل والاستفسار والمعاينة: ${state.settings?.companyName || 'شركة فيلا لأعمال السمسرة العقارية'}.`);

      return {
        mode: 'local_smart',
        text: lines.join('\n')
      };
    },

    // Webhook dispatcher via server gateway (suppresses noisy internal UI events)
    dispatchWebhook(eventName, payload, opts = {}) {
      if (!opts.isTest && NOISY_BUS_EVENTS.has(eventName)) return null;
      if (!_statusCache?.configured?.webhook && !opts.isTest) return null;
      if (!RE.cloud?.isReady?.() || !RE.cloud?.integrationsAction) return null;
      return RE.cloud.integrationsAction({
        action: 'webhook_dispatch',
        event: eventName,
        payload: payload || {},
        isTest: Boolean(opts.isTest)
      }).catch(() => ({ ok: false }));
    }
  };
})(window);
