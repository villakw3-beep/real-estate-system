(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  RE.adapters = {
    // Parse Google Maps URL or raw "lat, lng" into { lat, lng }
    parseCoordinates(input, googleMapsUrl = '') {
      const tryStr = `${input || ''} ${googleMapsUrl || ''}`;
      // Match @lat,lng or q=lat,lng or ll=lat,lng or raw "29.3759, 47.9774"
      const patterns = [
        /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
        /[?&](?:q|ll|query)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
        /(-?\d{1,3}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/
      ];
      for (const re of patterns) {
        const m = tryStr.match(re);
        if (m) {
          const lat = parseFloat(m[1]);
          const lng = parseFloat(m[2]);
          if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
            return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
          }
        }
      }
      return null;
    },

    buildGoogleMapsUrl(prop) {
      if (prop.googleMapsUrl) return prop.googleMapsUrl;
      if (prop.lat && prop.lng) return `https://www.google.com/maps?q=${prop.lat},${prop.lng}`;
      const q = encodeURIComponent(`${prop.governorate || ''} ${prop.area || ''} قطعة ${prop.block || ''} ${prop.street || ''}`.trim());
      return `https://www.google.com/maps/search/?api=1&query=${q}`;
    },

    buildKuwaitFinderUrl(prop) {
      if (prop.kuwaitFinderUrl) return prop.kuwaitFinderUrl;
      if (prop.civilNumber) {
        return `https://gis.paci.gov.kw/Search/${encodeURIComponent(prop.civilNumber)}`;
      }
      if (prop.lat && prop.lng) {
        return `https://gis.paci.gov.kw/?lat=${prop.lat}&lng=${prop.lng}`;
      }
      return 'https://gis.paci.gov.kw/';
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
