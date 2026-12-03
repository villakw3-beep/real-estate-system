(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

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

    // Parse Google Maps, Kuwait Finder / PACI URL, or raw coordinates into { lat, lng }
    parseCoordinates(input, extraUrl = '') {
      const tryStr = `${input || ''} ${extraUrl || ''}`.trim();
      if (!tryStr) return null;

      // Explicit named query parameters first (lat/lng or x/y in either order)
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

    async lookupPaciCivilNumber(civilNumber) {
      const clean = String(civilNumber || '').trim();
      if (!/^\d{8}$/.test(clean)) {
        return {
          ok: false,
          reason: 'invalid_length',
          kuwaitFinderUrl: '',
          message: 'الرقم الآلي يجب أن يتكون من 8 أرقام بالضبط'
        };
      }

      const kuwaitFinderUrl = this.buildPaciCivilUrl(clean);
      const integrations = RE.storage.getState().settings?.integrations || {};
      const endpoint = String(integrations.paciApiEndpoint || '').trim();
      const apiKey = String(integrations.paciApiKey || '').trim();

      if (!endpoint) {
        return {
          ok: false,
          reason: 'not_configured',
          kuwaitFinderUrl,
          message: 'تم توليد رابط كويت فايندر المباشر تلقائياً — جاهز لاستقبال مفتاح PACI API من الإعدادات مستقبلاً'
        };
      }

      try {
        const sep = endpoint.includes('?') ? '&' : '?';
        const url = `${endpoint}${sep}civilId=${encodeURIComponent(clean)}`;
        const headers = { Accept: 'application/json' };
        if (apiKey) {
          headers['X-API-Key'] = apiKey;
          headers.Authorization = `Bearer ${apiKey}`;
        }
        const resp = await fetch(url, { method: 'GET', headers });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const json = await resp.json();
        const payload = json?.data || json?.result || json || {};
        const latVal = payload.lat ?? payload.latitude ?? payload.y;
        const lngVal = payload.lng ?? payload.lon ?? payload.longitude ?? payload.x;
        const coords = (latVal !== undefined && lngVal !== undefined)
          ? this.normalizeKuwaitCoords(latVal, lngVal)
          : null;
        const googleMapsUrl = coords ? this.buildExactGoogleMapsUrl(coords.lat, coords.lng) : '';

        return {
          ok: true,
          kuwaitFinderUrl,
          googleMapsUrl,
          data: {
            governorate: payload.governorate || payload.governorateAr || '',
            area: payload.area || payload.neighborhood || payload.district || '',
            block: payload.block || payload.blockNo || '',
            avenue: payload.avenue || payload.jadda || '',
            street: payload.street || payload.streetName || '',
            plotNumber: payload.plotNumber || payload.parcel || payload.houseNo || payload.buildingNo || '',
            lat: coords ? coords.lat : '',
            lng: coords ? coords.lng : '',
            kuwaitFinderUrl,
            googleMapsUrl
          }
        };
      } catch (err) {
        return {
          ok: false,
          reason: 'network_error',
          kuwaitFinderUrl,
          message: 'تعذر الاتصال بخادم PACI حالياً — تم حفظ رابط كويت فايندر المباشر للرقم الآلي'
        };
      }
    },

    // WhatsApp Adapter: Uses wa.me click-to-chat out of the box, ready for WhatsApp Business API
    sendWhatsAppMessage(phone, message) {
      const cleanPhone = String(phone || '').replace(/[^\d]/g, '');
      const settings = RE.storage.getState().settings;
      if (settings.integrations && settings.integrations.whatsappBusinessToken && settings.integrations.whatsappPhoneId) {
        // Ready hook for WhatsApp Business Cloud API
        RE.bus.emit('integration:whatsapp_api', { phone: cleanPhone, message });
      }
      const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
      global.open(url, '_blank', 'noopener');
      return url;
    },

    // Gemini AI Adapter Hook (semantic summary & recommendations ready for API key)
    async askGeminiRecommendation(queryText) {
      const state = RE.storage.getState();
      const apiKey = state.settings?.integrations?.geminiApiKey;
      if (!apiKey) {
        // Local smart fallback search when Gemini key isn't connected yet
        const q = (queryText || '').trim().toLowerCase();
        const props = state.properties.filter((p) => {
          const blob = `${p.code} ${p.typeLabel} ${p.governorate} ${p.area} ${p.locationText} ${p.description}`.toLowerCase();
          return !q || q.split(/\s+/).every((word) => blob.includes(word));
        });
        return {
          mode: 'local_smart',
          summary: `تم العثور على ${props.length} عقار يطابق وصفك محلياً. يمكنك ربط مفتاح Gemini AI من الإعدادات لتفعيل التحليل اللغوي المتقدم.`,
          properties: props
        };
      }
      // Live Gemini REST API hook when key is provided
      const catalog = state.properties.slice(0, 40).map((p) => ({
        code: p.code, type: p.typeLabel, area: p.area, gov: p.governorate,
        price: p.price, size: p.size, status: p.status, desc: p.description
      }));
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `أنت مساعد عقاري محترف. طلب العميل: "${queryText}".\nقائمة العقارات المتاحة JSON:\n${JSON.stringify(catalog)}\nرشح أفضل العقارات مع ذكر الأكواد والسبب باختصار باللغة العربية.`
            }]
          }]
        })
      });
      const data = await resp.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'تعذر الحصول على رد من Gemini.';
      return { mode: 'gemini_live', summary: text, properties: [] };
    },

    // Webhook dispatcher for future Mobile App / Marketing portals
    dispatchWebhook(eventName, payload) {
      const webhookUrl = RE.storage.getState().settings?.integrations?.webhookUrl;
      if (!webhookUrl) return;
      try {
        fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ event: eventName, timestamp: new Date().toISOString(), payload })
        }).catch(() => {});
      } catch (_) {}
    }
  };
})(window);
