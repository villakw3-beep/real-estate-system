'use strict';

const crypto = require('crypto');
const {
  sendJson,
  readJsonBody,
  sbRest,
  verifyCaller
} = require('./_lib/supabase');

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const ALLOWED_GEMINI_MODELS = new Set(['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
const ALLOWED_WA_MODES = new Set(['auto', 'cloud_api', 'wa_me']);

function canManageSettings(profile) {
  if (!profile || profile.active === false) return false;
  if (profile.role === 'admin') return true;
  return Array.isArray(profile.permissions) && profile.permissions.includes('settings.manage');
}

function maskSecret(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••••••${s.slice(-2)}`;
}

function normalizeKuwaitPhone(raw) {
  let digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (/^[24569]\d{7}$/.test(digits)) {
    return `965${digits}`;
  }
  return digits;
}

function isInsideKuwait(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= 28.5 && lat <= 30.2
    && lng >= 46.5 && lng <= 48.6;
}

function normalizeKuwaitCoords(a, b) {
  const n1 = parseFloat(a);
  const n2 = parseFloat(b);
  if (Number.isNaN(n1) || Number.isNaN(n2)) return null;
  if (n1 >= 46 && n1 <= 49.5 && n2 >= 28 && n2 <= 31) {
    return { lat: Number(n2.toFixed(6)), lng: Number(n1.toFixed(6)) };
  }
  if (n1 >= -90 && n1 <= 90 && n2 >= -180 && n2 <= 180) {
    return { lat: Number(n1.toFixed(6)), lng: Number(n2.toFixed(6)) };
  }
  return null;
}

function isPrivateOrBlockedHost(hostname) {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost'
    || host === 'ip6-localhost'
    || host === '0.0.0.0'
    || host === '::1'
    || host.endsWith('.local')
    || host.endsWith('.internal')
    || host.endsWith('.localhost')
  ) {
    return true;
  }
  // Block IPv6 private / link-local / mapped IPv4 ranges
  if (host.includes(':')) {
    if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('::ffff:')) {
      return true;
    }
  }
  // Check IPv4 dotted literals
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const o1 = Number(ipv4[1]);
    const o2 = Number(ipv4[2]);
    if (o1 === 0 || o1 === 10 || o1 === 127) return true;
    if (o1 === 169 && o2 === 254) return true;
    if (o1 === 192 && o2 === 168) return true;
    if (o1 === 172 && o2 >= 16 && o2 <= 31) return true;
    if (o1 === 100 && o2 >= 64 && o2 <= 127) return true;
  }
  return false;
}

function validateExternalHttpsUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: false, error: 'الرابط فارغ' };
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch (_) {
    return { ok: false, error: 'صيغة الرابط غير صالحة' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'يجب أن يبدأ الرابط ببروتوكول https://' };
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return { ok: false, error: 'غير مسموح بالاتصال بعناوين محلية أو داخلية' };
  }
  return { ok: true, url: parsed.toString() };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function loadSecretsConfig() {
  let row = {};
  try {
    const res = await sbRest('integration_secrets', {
      useServiceRole: true,
      query: 'id=eq.default&limit=1'
    });
    if (res.ok && Array.isArray(res.data) && res.data[0]) {
      row = res.data[0];
    }
  } catch (err) {
    console.error('[api/integrations] Failed reading integration_secrets:', err.message);
  }

  const pick = (dbVal, envKey, fallback = '') => {
    const dbClean = String(dbVal || '').trim();
    if (dbClean) return { value: dbClean, source: 'db' };
    const envClean = envKey ? String(process.env[envKey] || '').trim() : '';
    if (envClean) return { value: envClean, source: 'env' };
    return { value: fallback, source: '' };
  };

  const paciApiKey = pick(row.paci_api_key, 'PACI_API_KEY');
  const paciApiEndpoint = pick(row.paci_api_endpoint, 'PACI_API_ENDPOINT');
  const geminiApiKey = pick(row.gemini_api_key, 'GEMINI_API_KEY');
  const geminiModelRaw = pick(row.gemini_model, 'GEMINI_MODEL', DEFAULT_GEMINI_MODEL);
  const geminiModel = ALLOWED_GEMINI_MODELS.has(geminiModelRaw.value) ? geminiModelRaw.value : DEFAULT_GEMINI_MODEL;
  const whatsappToken = pick(row.whatsapp_token, 'WHATSAPP_BUSINESS_TOKEN');
  const whatsappPhoneId = pick(row.whatsapp_phone_id, 'WHATSAPP_PHONE_ID');
  const whatsappWabaId = pick(row.whatsapp_waba_id, 'WHATSAPP_WABA_ID');
  const whatsappDefaultTemplate = pick(row.whatsapp_default_template, 'WHATSAPP_DEFAULT_TEMPLATE', 'hello_world');
  const whatsappTemplateLang = pick(row.whatsapp_template_lang, 'WHATSAPP_TEMPLATE_LANG', 'en_US');
  const waModeRaw = String(row.whatsapp_send_mode || 'auto').trim();
  const whatsappSendMode = ALLOWED_WA_MODES.has(waModeRaw) ? waModeRaw : 'auto';
  const webhookUrl = pick(row.webhook_url, 'WEBHOOK_URL');
  const webhookSecret = pick(row.webhook_secret, 'WEBHOOK_SECRET');

  return {
    paciApiKey: paciApiKey.value,
    paciApiEndpoint: paciApiEndpoint.value,
    geminiApiKey: geminiApiKey.value,
    geminiModel,
    whatsappToken: whatsappToken.value,
    whatsappPhoneId: whatsappPhoneId.value,
    whatsappWabaId: whatsappWabaId.value,
    whatsappDefaultTemplate: whatsappDefaultTemplate.value || 'hello_world',
    whatsappTemplateLang: whatsappTemplateLang.value || 'en_US',
    whatsappSendMode,
    webhookUrl: webhookUrl.value,
    webhookSecret: webhookSecret.value,
    updatedAt: row.updated_at || null,
    sources: {
      paciApiKey: paciApiKey.source,
      paciApiEndpoint: paciApiEndpoint.source,
      geminiApiKey: geminiApiKey.source,
      whatsappToken: whatsappToken.source,
      whatsappPhoneId: whatsappPhoneId.source,
      webhookUrl: webhookUrl.source,
      webhookSecret: webhookSecret.source
    }
  };
}

async function writeIntegrationLog(entry) {
  try {
    await sbRest('integration_logs', {
      method: 'POST',
      useServiceRole: true,
      body: {
        service: String(entry.service || 'system'),
        action: String(entry.action || 'unknown'),
        status: String(entry.status || 'ok'),
        http_status: entry.httpStatus ?? null,
        latency_ms: entry.latencyMs ?? null,
        summary: String(entry.summary || '').slice(0, 500),
        meta: entry.meta && typeof entry.meta === 'object' ? entry.meta : {},
        actor_profile_id: entry.actorProfileId || null,
        actor_name: String(entry.actorName || '')
      }
    });
  } catch (err) {
    console.warn('[api/integrations] Log insert warning:', err.message);
  }
}

async function writeAudit(entry) {
  try {
    await sbRest('audit_logs', {
      method: 'POST',
      useServiceRole: true,
      body: {
        actor_auth_id: entry.actorAuthId || null,
        actor_profile_id: entry.actorProfileId || '',
        actor_name: entry.actorName || '',
        action: entry.action,
        entity_table: 'integration_secrets',
        entity_id: 'default',
        summary: entry.summary || '',
        before_data: null,
        after_data: entry.afterData || null
      }
    });
  } catch (_) {}
}

async function buildStatusPayload(cfg, profile) {
  const configured = {
    paci: Boolean(cfg.paciApiEndpoint),
    paciKey: Boolean(cfg.paciApiKey),
    gemini: Boolean(cfg.geminiApiKey),
    whatsapp: Boolean(cfg.whatsappToken && cfg.whatsappPhoneId),
    webhook: Boolean(cfg.webhookUrl)
  };
  const preferences = {
    geminiModel: cfg.geminiModel,
    whatsappSendMode: cfg.whatsappSendMode,
    whatsappDefaultTemplate: cfg.whatsappDefaultTemplate,
    whatsappTemplateLang: cfg.whatsappTemplateLang
  };

  const payload = { ok: true, configured, preferences };

  if (canManageSettings(profile)) {
    payload.adminConfig = {
      paciApiEndpoint: cfg.paciApiEndpoint,
      paciApiKeyMasked: maskSecret(cfg.paciApiKey),
      geminiApiKeyMasked: maskSecret(cfg.geminiApiKey),
      geminiModel: cfg.geminiModel,
      whatsappTokenMasked: maskSecret(cfg.whatsappToken),
      whatsappPhoneId: cfg.whatsappPhoneId,
      whatsappWabaId: cfg.whatsappWabaId,
      whatsappDefaultTemplate: cfg.whatsappDefaultTemplate,
      whatsappTemplateLang: cfg.whatsappTemplateLang,
      whatsappSendMode: cfg.whatsappSendMode,
      webhookUrl: cfg.webhookUrl,
      webhookSecretMasked: maskSecret(cfg.webhookSecret),
      updatedAt: cfg.updatedAt,
      sources: cfg.sources
    };
    try {
      const logsRes = await sbRest('integration_logs', {
        useServiceRole: true,
        query: 'select=id,service,action,status,http_status,latency_ms,summary,meta,actor_name,created_at&order=created_at.desc&limit=25'
      });
      payload.logs = Array.isArray(logsRes.data) ? logsRes.data : [];
    } catch (_) {
      payload.logs = [];
    }
  }

  return payload;
}

function parseGeminiJsonSafe(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_) {}
    }
    return null;
  }
}

async function callGeminiWithFallback(cfg, promptText, opts = {}) {
  const candidates = Array.from(new Set([
    cfg.geminiModel || DEFAULT_GEMINI_MODEL,
    DEFAULT_GEMINI_MODEL,
    'gemini-3.5-flash-lite'
  ].filter(Boolean)));

  let lastErr = null;
  for (const model of candidates) {
    const start = Date.now();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;
    const body = {
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: {
        temperature: opts.temperature ?? 0.25,
        maxOutputTokens: opts.maxOutputTokens ?? 1024
      }
    };
    if (opts.expectJson) {
      body.generationConfig.responseMimeType = 'application/json';
    }

    try {
      const resp = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }, 15000);
      const latencyMs = Date.now() - start;
      const json = await resp.json().catch(() => ({}));

      if (resp.ok) {
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return { ok: true, modelUsed: model, httpStatus: resp.status, latencyMs, text };
      }

      const apiMsg = json?.error?.message || `HTTP ${resp.status}`;
      lastErr = { ok: false, modelUsed: model, httpStatus: resp.status, latencyMs, error: apiMsg };
      // Try fallback model on model-not-found, overload, or quota
      if ([404, 429, 500, 503].includes(resp.status)) {
        continue;
      }
      break;
    } catch (err) {
      lastErr = {
        ok: false,
        modelUsed: model,
        httpStatus: 0,
        latencyMs: Date.now() - start,
        error: err.name === 'AbortError' ? 'انتهت مهلة الاتصال بخادم Gemini AI' : err.message
      };
    }
  }
  return lastErr || { ok: false, httpStatus: 0, latencyMs: 0, error: 'تعذر الاتصال بخادم Gemini AI' };
}

async function handleSaveConfig(body, cfg, caller) {
  if (!canManageSettings(caller.profile)) {
    return { statusCode: 403, payload: { ok: false, error: 'صلاحية تعديل الإعدادات مطلوبة لحفظ مفاتيح التكامل' } };
  }

  const nextPaciEndpoint = body.paciApiEndpoint !== undefined ? String(body.paciApiEndpoint || '').trim() : cfg.paciApiEndpoint;
  if (nextPaciEndpoint) {
    const check = validateExternalHttpsUrl(nextPaciEndpoint);
    if (!check.ok) {
      return { statusCode: 400, payload: { ok: false, error: `رابط PACI Endpoint غير صالح: ${check.error}` } };
    }
  }

  const nextWebhookUrl = body.webhookUrl !== undefined ? String(body.webhookUrl || '').trim() : cfg.webhookUrl;
  if (nextWebhookUrl) {
    const check = validateExternalHttpsUrl(nextWebhookUrl);
    if (!check.ok) {
      return { statusCode: 400, payload: { ok: false, error: `رابط Webhook غير صالح: ${check.error}` } };
    }
  }

  const resolveSecretField = (incoming, currentVal) => {
    if (incoming === undefined || incoming === '__KEEP__') return currentVal;
    return String(incoming || '').trim();
  };

  const nextGeminiModel = ALLOWED_GEMINI_MODELS.has(String(body.geminiModel || '').trim())
    ? String(body.geminiModel).trim()
    : cfg.geminiModel;

  const nextWaMode = ALLOWED_WA_MODES.has(String(body.whatsappSendMode || '').trim())
    ? String(body.whatsappSendMode).trim()
    : cfg.whatsappSendMode;

  const upsertBody = {
    id: 'default',
    paci_api_key: resolveSecretField(body.paciApiKey, cfg.paciApiKey),
    paci_api_endpoint: nextPaciEndpoint,
    gemini_api_key: resolveSecretField(body.geminiApiKey, cfg.geminiApiKey),
    gemini_model: nextGeminiModel,
    whatsapp_token: resolveSecretField(body.whatsappToken, cfg.whatsappToken),
    whatsapp_phone_id: body.whatsappPhoneId !== undefined ? String(body.whatsappPhoneId || '').trim() : cfg.whatsappPhoneId,
    whatsapp_waba_id: body.whatsappWabaId !== undefined ? String(body.whatsappWabaId || '').trim() : cfg.whatsappWabaId,
    whatsapp_default_template: body.whatsappDefaultTemplate !== undefined
      ? (String(body.whatsappDefaultTemplate || '').trim() || 'hello_world')
      : cfg.whatsappDefaultTemplate,
    whatsapp_template_lang: body.whatsappTemplateLang !== undefined
      ? (String(body.whatsappTemplateLang || '').trim() || 'en_US')
      : cfg.whatsappTemplateLang,
    whatsapp_send_mode: nextWaMode,
    webhook_url: nextWebhookUrl,
    webhook_secret: resolveSecretField(body.webhookSecret, cfg.webhookSecret),
    updated_at: new Date().toISOString(),
    updated_by: caller.authUser.id
  };

  const saveRes = await sbRest('integration_secrets', {
    method: 'POST',
    useServiceRole: true,
    prefer: 'resolution=merge-duplicates,return=representation',
    body: upsertBody
  });

  if (!saveRes.ok) {
    return { statusCode: 500, payload: { ok: false, error: 'تعذر حفظ مفاتيح التكامل في الخادم' } };
  }

  await writeIntegrationLog({
    service: 'system',
    action: 'save_config',
    status: 'ok',
    httpStatus: 200,
    summary: 'تم تحديث إعدادات ومفاتيح التكاملات السحابية',
    meta: {
      hasPaciEndpoint: Boolean(upsertBody.paci_api_endpoint),
      hasPaciKey: Boolean(upsertBody.paci_api_key),
      hasGeminiKey: Boolean(upsertBody.gemini_api_key),
      geminiModel: upsertBody.gemini_model,
      hasWhatsappCloud: Boolean(upsertBody.whatsapp_token && upsertBody.whatsapp_phone_id),
      whatsappSendMode: upsertBody.whatsapp_send_mode,
      hasWebhook: Boolean(upsertBody.webhook_url)
    },
    actorProfileId: caller.profile.id,
    actorName: caller.profile.name
  });

  await writeAudit({
    actorAuthId: caller.authUser.id,
    actorProfileId: caller.profile.id,
    actorName: caller.profile.name,
    action: 'integrations.config_updated',
    summary: 'تحديث مفاتيح التكاملات الخارجية',
    afterData: {
      geminiModel: upsertBody.gemini_model,
      whatsappSendMode: upsertBody.whatsapp_send_mode,
      configuredServices: {
        paci: Boolean(upsertBody.paci_api_endpoint),
        gemini: Boolean(upsertBody.gemini_api_key),
        whatsapp: Boolean(upsertBody.whatsapp_token && upsertBody.whatsapp_phone_id),
        webhook: Boolean(upsertBody.webhook_url)
      }
    }
  });

  const refreshedCfg = await loadSecretsConfig();
  return { statusCode: 200, payload: await buildStatusPayload(refreshedCfg, caller.profile) };
}

async function handlePaciLookup(body, cfg, caller) {
  const clean = String(body.civilNumber || '').replace(/[^\d]/g, '').trim();
  if (!/^\d{8}$/.test(clean)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        reason: 'invalid_length',
        kuwaitFinderUrl: '',
        message: 'الرقم الآلي يجب أن يتكون من 8 أرقام بالضبط'
      }
    };
  }

  const kuwaitFinderUrl = `https://gis.paci.gov.kw/Search/${encodeURIComponent(clean)}`;

  if (cfg.paciApiEndpoint) {
    const check = validateExternalHttpsUrl(cfg.paciApiEndpoint);
    if (check.ok) {
      const start = Date.now();
      const sep = check.url.includes('?') ? '&' : '?';
      const targetUrl = `${check.url}${sep}civilId=${encodeURIComponent(clean)}`;
      const headers = { Accept: 'application/json' };
      if (cfg.paciApiKey) {
        headers['X-API-Key'] = cfg.paciApiKey;
        headers.Authorization = `Bearer ${cfg.paciApiKey}`;
      }
      try {
        const resp = await fetchWithTimeout(targetUrl, { method: 'GET', headers }, 9000);
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const json = await resp.json().catch(() => ({}));
          const payload = json?.data || json?.result || json || {};
          const latVal = payload.lat ?? payload.latitude ?? payload.y;
          const lngVal = payload.lng ?? payload.lon ?? payload.longitude ?? payload.x;
          const coords = (latVal !== undefined && lngVal !== undefined) ? normalizeKuwaitCoords(latVal, lngVal) : null;
          const googleMapsUrl = coords ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}` : '';

          await writeIntegrationLog({
            service: 'paci',
            action: 'paci_lookup',
            status: 'ok',
            httpStatus: resp.status,
            latencyMs,
            summary: `استعلام الرقم الآلي ${clean} عبر خادم PACI API`,
            meta: { civilNumber: clean, source: 'paci_api', hasCoords: Boolean(coords) },
            actorProfileId: caller.profile.id,
            actorName: caller.profile.name
          });

          return {
            statusCode: 200,
            payload: {
              ok: true,
              source: 'paci_api',
              latencyMs,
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
            }
          };
        }

        await writeIntegrationLog({
          service: 'paci',
          action: 'paci_lookup',
          status: 'error',
          httpStatus: resp.status,
          latencyMs,
          summary: `فشل استعلام PACI للرقم الآلي ${clean} (HTTP ${resp.status})`,
          meta: { civilNumber: clean, source: 'paci_api' },
          actorProfileId: caller.profile.id,
          actorName: caller.profile.name
        });
      } catch (err) {
        await writeIntegrationLog({
          service: 'paci',
          action: 'paci_lookup',
          status: 'error',
          httpStatus: 0,
          latencyMs: Date.now() - start,
          summary: `تعذر الاتصال بخادم PACI للرقم ${clean}: ${err.message}`,
          meta: { civilNumber: clean },
          actorProfileId: caller.profile.id,
          actorName: caller.profile.name
        });
      }
    }
  }

  // Fallback 1: check internal company registry for matching 8-digit Civil ID
  try {
    const dbRes = await sbRest('properties', {
      useServiceRole: true,
      query: `civil_number=eq.${encodeURIComponent(clean)}&is_draft=eq.false&select=id,code,governorate,area,data&limit=1`
    });
    const row = Array.isArray(dbRes.data) ? dbRes.data[0] : null;
    if (row) {
      const d = row.data && typeof row.data === 'object' ? row.data : {};
      const coords = (d.lat !== undefined && d.lat !== '' && d.lng !== undefined && d.lng !== '')
        ? normalizeKuwaitCoords(d.lat, d.lng)
        : null;
      const googleMapsUrl = coords ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}` : '';

      await writeIntegrationLog({
        service: 'paci',
        action: 'paci_lookup',
        status: 'fallback',
        httpStatus: 200,
        summary: `مطابقة الرقم الآلي ${clean} مع السجل العقاري الداخلي (${row.code})`,
        meta: { civilNumber: clean, existingCode: row.code },
        actorProfileId: caller.profile.id,
        actorName: caller.profile.name
      });

      return {
        statusCode: 200,
        payload: {
          ok: true,
          source: 'company_registry',
          existingCode: row.code,
          kuwaitFinderUrl,
          googleMapsUrl,
          message: `الرقم الآلي مسجل مسبقاً على العقار ${row.code} — تم استخراج العنوان والإحداثيات من السجل الداخلي`,
          data: {
            governorate: row.governorate || d.governorate || '',
            area: row.area || d.area || '',
            block: d.block || '',
            avenue: d.avenue || '',
            street: d.street || '',
            plotNumber: d.plotNumber || '',
            lat: coords ? coords.lat : '',
            lng: coords ? coords.lng : '',
            kuwaitFinderUrl,
            googleMapsUrl
          }
        }
      };
    }
  } catch (_) {}

  if (body.isTest) {
    await writeIntegrationLog({
      service: 'paci',
      action: 'paci_lookup',
      status: 'fallback',
      httpStatus: 200,
      summary: `اختبار التحقق من الرقم الآلي ${clean} وتوليد رابط كويت فايندر المباشر`,
      meta: { civilNumber: clean, mode: 'direct_link' },
      actorProfileId: caller.profile.id,
      actorName: caller.profile.name
    });
  }

  return {
    statusCode: 200,
    payload: {
      ok: false,
      reason: cfg.paciApiEndpoint ? 'upstream_error' : 'not_configured',
      source: 'direct_link',
      kuwaitFinderUrl,
      message: cfg.paciApiEndpoint
        ? 'تعذر استرجاع العنوان من خادم PACI الخارجي — تم توليد رابط كويت فايندر المباشر'
        : 'تم التحقق من الرقم الآلي (8 أرقام) وتوليد رابط كويت فايندر المباشر — أضف رابط PACI API من الإعدادات للتعبئة الآلية الخارجية'
    }
  };
}

async function handleGeocodeKuwait(body, caller) {
  const start = Date.now();
  const headers = {
    Accept: 'application/json',
    'Accept-Language': 'ar,en',
    'User-Agent': 'VillaRealEstateSystem/1.0 (https://real-estate-system-ochre.vercel.app)'
  };

  const hasLatLng = body.lat !== undefined && body.lat !== '' && body.lng !== undefined && body.lng !== '';
  if (hasLatLng && !body.area && !body.query) {
    const coords = normalizeKuwaitCoords(body.lat, body.lng);
    if (!coords) {
      return { statusCode: 400, payload: { ok: false, error: 'إحداثيات غير صالحة' } };
    }
    try {
      const revUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(coords.lat)}&lon=${encodeURIComponent(coords.lng)}&accept-language=ar`;
      const resp = await fetchWithTimeout(revUrl, { method: 'GET', headers }, 9000);
      const latencyMs = Date.now() - start;
      const json = await resp.json().catch(() => ({}));
      if (resp.ok && json && !json.error) {
        const googleMapsUrl = `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;
        const kuwaitFinderUrl = `https://gis.paci.gov.kw/?lat=${coords.lat}&lng=${coords.lng}`;
        return {
          statusCode: 200,
          payload: {
            ok: true,
            source: 'nominatim_kw',
            latencyMs,
            lat: coords.lat,
            lng: coords.lng,
            displayName: json.display_name || '',
            address: json.address || {},
            googleMapsUrl,
            kuwaitFinderUrl
          }
        };
      }
      return { statusCode: 200, payload: { ok: false, error: 'تعذر عكس الإحداثيات إلى عنوان' } };
    } catch (err) {
      return { statusCode: 200, payload: { ok: false, error: err.message } };
    }
  }

  const gov = String(body.governorate || '').trim();
  const area = String(body.area || '').trim();
  const block = String(body.block || '').trim();
  const street = String(body.street || '').trim();
  const customQuery = String(body.query || '').trim();

  const queries = [];
  if (customQuery) {
    queries.push(`${customQuery} الكويت`);
  }
  if (area && block && street) {
    queries.push(`${area} قطعة ${block} شارع ${street} الكويت`);
  }
  if (area && block) {
    queries.push(`${area} قطعة ${block} الكويت`);
  }
  if (area && gov) {
    queries.push(`${area} ${gov} الكويت`);
  } else if (area) {
    queries.push(`${area} الكويت`);
  } else if (gov) {
    queries.push(`محافظة ${gov} الكويت`);
  }

  if (!queries.length) {
    return { statusCode: 400, payload: { ok: false, error: 'أدخل المنطقة أو العنوان المطلوب البحث عنه' } };
  }

  const deduped = Array.from(new Set(queries));
  for (const q of deduped) {
    try {
      const searchUrl = `https://nominatim.openstreetmap.org/search?countrycodes=kw&format=jsonv2&limit=5&accept-language=ar&q=${encodeURIComponent(q)}`;
      const resp = await fetchWithTimeout(searchUrl, { method: 'GET', headers }, 9000);
      if (!resp.ok) continue;
      const list = await resp.json().catch(() => []);
      if (!Array.isArray(list) || !list.length) continue;

      const adminSet = new Set(['place', 'boundary', 'highway', 'residential', 'landuse']);
      const poiSet = new Set(['amenity', 'shop', 'office']);
      const rankCategory = (item) => {
        const cat = String(item?.category || item?.class || '').toLowerCase();
        if (adminSet.has(cat)) return 2;
        if (poiSet.has(cat)) return 0;
        return 1;
      };
      const ranked = list
        .map((hit, idx) => ({ hit, idx, rank: rankCategory(hit) }))
        .sort((a, b) => (b.rank - a.rank) || (a.idx - b.idx))
        .map((x) => x.hit);

      for (const hit of ranked) {
        const lat = Number(parseFloat(hit.lat).toFixed(6));
        const lng = Number(parseFloat(hit.lon).toFixed(6));
        if (!isInsideKuwait(lat, lng)) continue;

        const latencyMs = Date.now() - start;
        const googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
        const kuwaitFinderUrl = `https://gis.paci.gov.kw/?lat=${lat}&lng=${lng}`;

        await writeIntegrationLog({
          service: 'geocoder',
          action: 'geocode_kuwait',
          status: 'ok',
          httpStatus: 200,
          latencyMs,
          summary: `جلب إحداثيات الكويت (${q}) -> ${lat}, ${lng}`,
          meta: { query: q, lat, lng, isTest: Boolean(body.isTest) },
          actorProfileId: caller.profile.id,
          actorName: caller.profile.name
        });

        return {
          statusCode: 200,
          payload: {
            ok: true,
            source: 'nominatim_kw',
            queryUsed: q,
            latencyMs,
            lat,
            lng,
            displayName: hit.display_name || q,
            googleMapsUrl,
            kuwaitFinderUrl
          }
        };
      }
    } catch (_) {}
  }

  await writeIntegrationLog({
    service: 'geocoder',
    action: 'geocode_kuwait',
    status: 'fallback',
    httpStatus: 200,
    latencyMs: Date.now() - start,
    summary: `لم تتوفر نتائج خرائط دقيقة للعنوان (${deduped[0]})`,
    meta: { queries: deduped },
    actorProfileId: caller.profile.id,
    actorName: caller.profile.name
  });

  return {
    statusCode: 200,
    payload: {
      ok: false,
      reason: 'no_results',
      message: 'لم يتم العثور على إحداثيات مطابقة عبر خرائط OpenStreetMap لهذا العنوان — سيتم استخدام إحداثيات مركز المنطقة'
    }
  };
}

async function handleGeminiSearch(body, cfg, caller) {
  const query = String(body.query || '').trim();
  if (!query) {
    return { statusCode: 400, payload: { ok: false, error: 'أدخل نص البحث المطلوب تحليله' } };
  }

  if (!cfg.geminiApiKey) {
    if (body.isTest) {
      await writeIntegrationLog({
        service: 'gemini',
        action: 'gemini_search',
        status: 'fallback',
        httpStatus: 200,
        summary: 'تشغيل البحث الذكي المحلي (مفتاح Gemini API غير مضاف)',
        meta: { query },
        actorProfileId: caller.profile.id,
        actorName: caller.profile.name
      });
    }
    return {
      statusCode: 200,
      payload: { ok: false, reason: 'not_configured', message: 'مفتاح Gemini AI غير مضاف في الإعدادات السحابية' }
    };
  }

  let catalog = Array.isArray(body.catalog) ? body.catalog.slice(0, 60) : [];
  if (!catalog.length) {
    try {
      const propRes = await sbRest('properties', {
        useServiceRole: true,
        query: 'is_draft=eq.false&select=code,type_id,purpose,status,governorate,area,price,size,data&order=updated_at.desc&limit=50'
      });
      if (propRes.ok && Array.isArray(propRes.data)) {
        catalog = propRes.data.map((r) => {
          const d = r.data || {};
          return {
            code: r.code,
            type: d.typeLabel || r.type_id,
            purpose: r.purpose,
            status: r.status,
            gov: r.governorate,
            area: r.area,
            price: r.price,
            size: r.size,
            site: d.sitePosition || '',
            desc: String(d.description || d.additionalNotes || '').slice(0, 180)
          };
        });
      }
    } catch (_) {}
  }

  const prompt = [
    'أنت مستشار عقاري كويتي محترف تعمل لصالح شركة فيلا للسمسرة العقارية.',
    `طلب العميل: "${query}"`,
    `كتالوج العقارات المتاح بصيغة JSON:\n${JSON.stringify(catalog)}`,
    'أعد استجابة JSON صالحة فقط بالبنية التالية دون أي نص إضافي خارج JSON:',
    '{"summary":"ملخص تحليلي احترافي بالعربية لا يتجاوز 3 جمل يوضح أفضل الترشيحات ولماذا تناسب الطلب","matchedCodes":["CODE1","CODE2"],"highlights":{"CODE1":"سبب الترشيح المختصر"}}',
    'اختر فقط الأكواد الموجودة فعلاً في الكتالوج أعلاه (بحد أقصى 8 أكواد مرتبة من الأفضل).'
  ].join('\n\n');

  const res = await callGeminiWithFallback(cfg, prompt, { expectJson: true, temperature: 0.2, maxOutputTokens: 1200 });
  if (!res.ok) {
    await writeIntegrationLog({
      service: 'gemini',
      action: 'gemini_search',
      status: 'error',
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      summary: `فشل طلب Gemini AI (${res.modelUsed || cfg.geminiModel}): ${res.error}`,
      meta: { query, model: res.modelUsed || cfg.geminiModel },
      actorProfileId: caller.profile.id,
      actorName: caller.profile.name
    });
    return {
      statusCode: 200,
      payload: {
        ok: false,
        reason: 'api_error',
        error: res.error,
        modelUsed: res.modelUsed,
        latencyMs: res.latencyMs
      }
    };
  }

  const parsed = parseGeminiJsonSafe(res.text);
  const catalogCodes = new Set(catalog.map((c) => String(c.code || '').trim().toUpperCase()).filter(Boolean));
  const rawCodes = Array.isArray(parsed?.matchedCodes) ? parsed.matchedCodes : [];
  const matchedCodes = rawCodes
    .map((c) => String(c || '').trim().toUpperCase())
    .filter((c) => catalogCodes.has(c));

  const summary = String(parsed?.summary || res.text || 'تم تحليل طلبك عبر Gemini AI.').trim();
  const highlights = parsed?.highlights && typeof parsed.highlights === 'object' ? parsed.highlights : {};

  await writeIntegrationLog({
    service: 'gemini',
    action: 'gemini_search',
    status: 'ok',
    httpStatus: res.httpStatus,
    latencyMs: res.latencyMs,
    summary: `تحليل ذكي عبر ${res.modelUsed} — طابق ${matchedCodes.length} عقار`,
    meta: { query, modelUsed: res.modelUsed, matchedCodes },
    actorProfileId: caller.profile.id,
    actorName: caller.profile.name
  });

  return {
    statusCode: 200,
    payload: {
      ok: true,
      mode: 'gemini_live',
      modelUsed: res.modelUsed,
      latencyMs: res.latencyMs,
      summary,
      matchedCodes,
      highlights
    }
  };
}

async function handleGeminiDescribe(body, cfg, caller) {
  if (!cfg.geminiApiKey) {
    return {
      statusCode: 200,
      payload: { ok: false, reason: 'not_configured', message: 'مفتاح Gemini AI غير مضاف في الإعدادات السحابية' }
    };
  }

  const prop = body.property && typeof body.property === 'object' ? body.property : {};
  const prompt = [
    'أنت خبير تسويق عقاري في السوق الكويتي (شركة فيلا لأعمال السمسرة العقارية).',
    `صغ وصفاً تسويقياً احترافياً وجذاباً بالعربية (من 3 إلى 4 أسطر واضحة ومرتبة) بالاعتماد حصراً على البيانات التالية دون اختراع أي تفاصيل أو مبالغات غير مذكورة:\n${JSON.stringify(prop)}`,
    'اكتب الوصف مباشرة بصيغة نصية جاهزة للنشر للعملاء والمكاتب العقارية بدون أي مقدمات.'
  ].join('\n\n');

  const res = await callGeminiWithFallback(cfg, prompt, { expectJson: false, temperature: 0.45, maxOutputTokens: 500 });
  if (!res.ok) {
    await writeIntegrationLog({
      service: 'gemini',
      action: 'gemini_describe',
      status: 'error',
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      summary: `تعذر توليد الوصف العقاري: ${res.error}`,
      meta: { code: prop.code || '', model: res.modelUsed },
      actorProfileId: caller.profile.id,
      actorName: caller.profile.name
    });
    return { statusCode: 200, payload: { ok: false, reason: 'api_error', error: res.error } };
  }

  const description = String(res.text || '').trim();
  await writeIntegrationLog({
    service: 'gemini',
    action: 'gemini_describe',
    status: 'ok',
    httpStatus: res.httpStatus,
    latencyMs: res.latencyMs,
    summary: `صياغة وصف تسويقي عبر ${res.modelUsed} ${prop.code ? `(${prop.code})` : ''}`.trim(),
    meta: { code: prop.code || '', modelUsed: res.modelUsed },
    actorProfileId: caller.profile.id,
    actorName: caller.profile.name
  });

  return {
    statusCode: 200,
    payload: {
      ok: true,
      mode: 'gemini_live',
      modelUsed: res.modelUsed,
      latencyMs: res.latencyMs,
      description
    }
  };
}

async function handleWhatsAppSend(body, cfg, caller) {
  const normalizedPhone = normalizeKuwaitPhone(body.phone);
  if (!/^\d{8,15}$/.test(normalizedPhone)) {
    return {
      statusCode: 400,
      payload: { ok: false, error: 'رقم الهاتف أو الواتساب غير صالح (أدخل رقماً صحيحاً مع أو بدون 965)' }
    };
  }

  const msgText = String(body.message || '').trim();
  const waMeUrl = `https://wa.me/${normalizedPhone}${msgText ? `?text=${encodeURIComponent(msgText)}` : ''}`;

  if (!cfg.whatsappToken || !cfg.whatsappPhoneId) {
    if (body.isTest) {
      await writeIntegrationLog({
        service: 'whatsapp',
        action: 'whatsapp_send',
        status: 'fallback',
        httpStatus: 200,
        summary: `تجهيز رابط wa.me للرقم ${normalizedPhone} (WhatsApp Cloud API غير مضاف)`,
        meta: { normalizedPhone, mode: 'wa_me' },
        actorProfileId: caller.profile.id,
        actorName: caller.profile.name
      });
    }
    return {
      statusCode: 200,
      payload: {
        ok: false,
        reason: 'not_configured',
        normalizedPhone,
        waMeUrl,
        message: 'بيانات WhatsApp Business Cloud API غير مضافة بعد — يمكنك الإرسال فوراً عبر رابط wa.me'
      }
    };
  }

  const sendType = body.sendType === 'template' ? 'template' : 'text';
  const graphUrl = `https://graph.facebook.com/v22.0/${encodeURIComponent(cfg.whatsappPhoneId)}/messages`;
  const graphBody = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: normalizedPhone
  };

  if (sendType === 'template') {
    const templateObj = {
      name: String(body.templateName || cfg.whatsappDefaultTemplate || 'hello_world').trim(),
      language: { code: String(body.templateLang || cfg.whatsappTemplateLang || 'en_US').trim() }
    };
    if (Array.isArray(body.templateParams) && body.templateParams.length) {
      templateObj.components = [{
        type: 'body',
        parameters: body.templateParams.map((val) => ({ type: 'text', text: String(val ?? '') }))
      }];
    }
    graphBody.type = 'template';
    graphBody.template = templateObj;
  } else {
    graphBody.type = 'text';
    graphBody.text = {
      preview_url: true,
      body: msgText || 'رسالة اختبار من منصة شركة فيلا لأعمال السمسرة العقارية'
    };
  }

  const start = Date.now();
  try {
    const resp = await fetchWithTimeout(graphUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.whatsappToken}`
      },
      body: JSON.stringify(graphBody)
    }, 12000);
    const latencyMs = Date.now() - start;
    const json = await resp.json().catch(() => ({}));
    const messageId = json?.messages?.[0]?.id || '';
    const metaError = json?.error?.error_user_msg || json?.error?.message || '';

    await writeIntegrationLog({
      service: 'whatsapp',
      action: 'whatsapp_send',
      status: resp.ok ? 'ok' : 'error',
      httpStatus: resp.status,
      latencyMs,
      summary: resp.ok
        ? `إرسال واتساب Cloud API (${sendType}) إلى ${normalizedPhone} — ID: ${messageId || 'ok'}`
        : `فشل إرسال واتساب Cloud API إلى ${normalizedPhone}: ${metaError || `HTTP ${resp.status}`}`,
      meta: {
        normalizedPhone,
        sendType,
        messageId,
        errorCode: json?.error?.code || null
      },
      actorProfileId: caller.profile.id,
      actorName: caller.profile.name
    });

    if (!resp.ok) {
      return {
        statusCode: 200,
        payload: {
          ok: false,
          mode: 'error',
          reason: 'graph_api_error',
          httpStatus: resp.status,
          latencyMs,
          normalizedPhone,
          waMeUrl,
          error: metaError || `فشل الإرسال عبر Meta Graph API (${resp.status})`
        }
      };
    }

    return {
      statusCode: 200,
      payload: {
        ok: true,
        mode: 'cloud_api',
        httpStatus: resp.status,
        latencyMs,
        normalizedPhone,
        messageId,
        waMeUrl
      }
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    await writeIntegrationLog({
      service: 'whatsapp',
      action: 'whatsapp_send',
      status: 'error',
      httpStatus: 0,
      latencyMs,
      summary: `تعذر الاتصال بخادم WhatsApp Cloud API: ${err.message}`,
      meta: { normalizedPhone, sendType },
      actorProfileId: caller.profile.id,
      actorName: caller.profile.name
    });
    return {
      statusCode: 200,
      payload: {
        ok: false,
        mode: 'error',
        reason: 'network_error',
        latencyMs,
        normalizedPhone,
        waMeUrl,
        error: err.name === 'AbortError' ? 'انتهت مهلة الاتصال بخادم WhatsApp Cloud API' : err.message
      }
    };
  }
}

async function handleWebhookDispatch(body, cfg, caller) {
  if (!cfg.webhookUrl) {
    return {
      statusCode: 200,
      payload: { ok: false, reason: 'not_configured', message: 'رابط Webhook غير مضاف في الإعدادات السحابية' }
    };
  }

  const check = validateExternalHttpsUrl(cfg.webhookUrl);
  if (!check.ok) {
    return {
      statusCode: 400,
      payload: { ok: false, error: `رابط Webhook غير صالح: ${check.error}` }
    };
  }

  const eventName = String(body.event || 'integration.test').trim();
  const envelope = {
    event: eventName,
    timestamp: new Date().toISOString(),
    company: 'Villa Real Estate',
    actor: { id: caller.profile.id, name: caller.profile.name },
    payload: body.payload && typeof body.payload === 'object' ? body.payload : {}
  };
  const bodyString = JSON.stringify(envelope);
  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': 'VillaRealEstateWebhook/1.0'
  };
  if (cfg.webhookSecret) {
    const sig = crypto.createHmac('sha256', cfg.webhookSecret).update(bodyString).digest('hex');
    headers['X-Villa-Signature'] = `sha256=${sig}`;
  }

  const start = Date.now();
  try {
    const resp = await fetchWithTimeout(check.url, {
      method: 'POST',
      headers,
      body: bodyString
    }, 8000);
    const latencyMs = Date.now() - start;

    await writeIntegrationLog({
      service: 'webhook',
      action: 'webhook_dispatch',
      status: resp.ok ? 'ok' : 'error',
      httpStatus: resp.status,
      latencyMs,
      summary: `إرسال Webhook (${eventName}) -> HTTP ${resp.status}`,
      meta: { event: eventName, isTest: Boolean(body.isTest) },
      actorProfileId: caller.profile.id,
      actorName: caller.profile.name
    });

    return {
      statusCode: 200,
      payload: {
        ok: resp.ok,
        status: resp.status,
        latencyMs,
        event: eventName
      }
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    await writeIntegrationLog({
      service: 'webhook',
      action: 'webhook_dispatch',
      status: 'error',
      httpStatus: 0,
      latencyMs,
      summary: `تعذر إرسال Webhook (${eventName}): ${err.message}`,
      meta: { event: eventName },
      actorProfileId: caller.profile.id,
      actorName: caller.profile.name
    });
    return {
      statusCode: 200,
      payload: {
        ok: false,
        status: 0,
        latencyMs,
        event: eventName,
        error: err.name === 'AbortError' ? 'انتهت مهلة الاتصال بالـ Webhook' : err.message
      }
    };
  }
}

async function handler(req, res) {
  if (req.method === 'GET') {
    const caller = await verifyCaller(req);
    if (!caller) {
      return sendJson(res, 200, {
        ok: true,
        gateway: 'villa-integrations',
        version: '1.0',
        services: ['paci', 'geocoder', 'gemini', 'whatsapp', 'webhook']
      });
    }
    const cfg = await loadSecretsConfig();
    return sendJson(res, 200, await buildStatusPayload(cfg, caller.profile));
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  const caller = await verifyCaller(req);
  if (!caller) {
    return sendJson(res, 401, { ok: false, error: 'يتطلب تسجيل الدخول للوصول إلى بوابة التكاملات' });
  }

  const body = await readJsonBody(req);
  const action = String(body.action || 'status').trim();
  const cfg = await loadSecretsConfig();

  if (action === 'status') {
    return sendJson(res, 200, await buildStatusPayload(cfg, caller.profile));
  }
  if (action === 'save_config') {
    const out = await handleSaveConfig(body, cfg, caller);
    return sendJson(res, out.statusCode, out.payload);
  }
  if (action === 'paci_lookup') {
    const out = await handlePaciLookup(body, cfg, caller);
    return sendJson(res, out.statusCode, out.payload);
  }
  if (action === 'geocode_kuwait') {
    const out = await handleGeocodeKuwait(body, caller);
    return sendJson(res, out.statusCode, out.payload);
  }
  if (action === 'gemini_search') {
    const out = await handleGeminiSearch(body, cfg, caller);
    return sendJson(res, out.statusCode, out.payload);
  }
  if (action === 'gemini_describe') {
    const out = await handleGeminiDescribe(body, cfg, caller);
    return sendJson(res, out.statusCode, out.payload);
  }
  if (action === 'whatsapp_send') {
    const out = await handleWhatsAppSend(body, cfg, caller);
    return sendJson(res, out.statusCode, out.payload);
  }
  if (action === 'webhook_dispatch') {
    const out = await handleWebhookDispatch(body, cfg, caller);
    return sendJson(res, out.statusCode, out.payload);
  }

  return sendJson(res, 400, { ok: false, error: `عملية غير معروفة: ${action}` });
}

handler._helpers = {
  maskSecret,
  normalizeKuwaitPhone,
  normalizeKuwaitCoords,
  isInsideKuwait,
  validateExternalHttpsUrl,
  parseGeminiJsonSafe,
  canManageSettings
};

module.exports = handler;
