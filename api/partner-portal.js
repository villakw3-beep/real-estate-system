'use strict';

const { getEnv, sendJson, readJsonBody, sbRest } = require('./_lib/supabase');

const ALLOWED_STATUSES = new Set(['pending', 'interested', 'needs_info', 'not_interested']);
const STATUS_LABELS = {
  pending: 'بانتظار الرد',
  interested: 'مهتم',
  needs_info: 'يحتاج معلومات إضافية',
  not_interested: 'غير مهتم'
};

function sanitizePublicSettings(row) {
  const s = (row && row.data) || {};
  return {
    companyName: (row && row.company_name) || s.companyName || 'شركة فيلا لأعمال السمسرة العقارية',
    companyTagline: s.companyTagline || 'إدارة واستثمار وتسويق العقارات الفاخرة',
    phone: s.phone || '',
    phone2: s.phone2 || '',
    whatsapp: s.whatsapp || '',
    email: s.email || '',
    website: s.website || '',
    logoDataUrl: s.logoDataUrl || '',
    currency: s.currency || 'د.ك',
    primaryColor: s.primaryColor || '#162d4c',
    accentColor: s.accentColor || '#c59b43'
  };
}

function redactPropertyForPartner(row, vis = {}) {
  const p = { ...(row.data || {}), id: row.id, code: row.code, typeId: row.type_id, status: row.status };
  const rawPhotos = Array.isArray(p.photos) ? p.photos : [];
  const allowedPhotos = vis.showPhotos === false
    ? []
    : (Array.isArray(vis.selectedPhotoIds)
        ? rawPhotos.filter((id) => vis.selectedPhotoIds.includes(id))
        : rawPhotos);
  const mainPhotoId = vis.showPhotos === false
    ? ''
    : (p.mainPhotoId && allowedPhotos.includes(p.mainPhotoId) ? p.mainPhotoId : (allowedPhotos[0] || ''));

  const showAddr = vis.showAddress !== false;
  const showMap = vis.showMap !== false;
  const showPrice = vis.showPrice !== false;
  const showSpecs = vis.showSpecs !== false;
  const showNotes = vis.showNotes !== false;

  const safe = {
    id: p.id,
    code: p.code,
    typeId: p.typeId,
    typeLabel: p.typeLabel || '',
    purpose: p.purpose || row.purpose || 'sale',
    status: p.status,
    governorate: p.governorate || row.governorate || '',
    area: p.area || row.area || '',
    block: showAddr ? (p.block || '') : '',
    avenue: showAddr ? (p.avenue || '') : '',
    street: showAddr ? (p.street || '') : '',
    buildingNumber: showAddr ? (p.buildingNumber || '') : '',
    plotNumber: showAddr ? (p.plotNumber || p.buildingNumber || '') : '',
    civilNumber: showAddr ? (p.civilNumber || row.civil_number || '') : '',
    locationText: showAddr ? (p.locationText || '') : '',
    lat: showMap ? p.lat : null,
    lng: showMap ? p.lng : null,
    googleMapsUrl: showMap && showAddr ? (p.googleMapsUrl || '') : '',
    kuwaitFinderUrl: showMap && showAddr ? (p.kuwaitFinderUrl || '') : '',
    size: p.size || row.size || 0,
    sitePosition: showSpecs ? (p.sitePosition || '') : '',
    frontageLength: showSpecs ? (p.frontageLength ?? '') : '',
    depth: showSpecs ? (p.depth ?? '') : '',
    frontageWidth: showSpecs ? (p.frontageWidth || '') : '',
    dimensions: showSpecs ? (p.dimensions || '') : '',
    siteNotes: showSpecs ? (p.siteNotes || '') : '',
    offerMode: showPrice ? p.offerMode : '',
    offerAmount: showPrice ? p.offerAmount : null,
    price: showPrice ? (p.price ?? row.price ?? 0) : 0,
    specs: showSpecs ? (p.specs || {}) : {},
    revenue: showPrice ? (p.revenue || {}) : {},
    notes: showNotes ? (p.notes || '') : '',
    description: showNotes ? (p.description || '') : '',
    photos: allowedPhotos,
    mainPhotoId,
    videos: vis.showPhotos !== false ? (Array.isArray(p.videos) ? p.videos : []) : [],
    createdAt: p.createdAt || row.created_at
  };
  return safe;
}

module.exports = async function handler(req, res) {
  const { url, secretKey } = getEnv();
  if (!url || !secretKey) {
    return sendJson(res, 503, { error: 'Cloud configuration unavailable' });
  }

  try {
    if (req.method === 'GET') {
      const reqUrl = new URL(req.url, 'http://localhost');
      const token = decodeURIComponent(reqUrl.searchParams.get('token') || '').trim();
      if (!token) return sendJson(res, 400, { error: 'Missing share token' });

      const linkRes = await sbRest('share_links', {
        useServiceRole: true,
        query: `token=eq.${encodeURIComponent(token)}&limit=1`
      });
      const linkRow = Array.isArray(linkRes.data) ? linkRes.data[0] : null;
      if (!linkRow) return sendJson(res, 404, { error: 'الرابط غير صالح أو منتهي الصلاحية' });

      const linkData = linkRow.data || {};
      const propIds = Array.isArray(linkData.propertyIds) ? linkData.propertyIds.filter(Boolean) : [];

      const [partnerRes, settingsRes, propsRes, mediaRes] = await Promise.all([
        linkRow.partner_id
          ? sbRest('partners', { useServiceRole: true, query: `id=eq.${encodeURIComponent(linkRow.partner_id)}&limit=1` })
          : Promise.resolve({ ok: true, data: [] }),
        sbRest('app_settings', { useServiceRole: true, query: 'id=eq.default&limit=1' }),
        propIds.length
          ? sbRest('properties', {
              useServiceRole: true,
              query: `id=in.(${propIds.map((x) => `"${String(x).replace(/"/g, '')}"`).join(',')})&is_draft=eq.false`
            })
          : Promise.resolve({ ok: true, data: [] }),
        propIds.length
          ? sbRest('media_assets', {
              useServiceRole: true,
              query: `property_id=in.(${propIds.map((x) => `"${String(x).replace(/"/g, '')}"`).join(',')})`
            })
          : Promise.resolve({ ok: true, data: [] })
      ]);

      const partnerRow = Array.isArray(partnerRes.data) ? partnerRes.data[0] : null;
      const partner = partnerRow
        ? {
            id: partnerRow.id,
            officeName: partnerRow.office_name,
            managerName: partnerRow.manager_name || ''
          }
        : null;

      const settings = sanitizePublicSettings(Array.isArray(settingsRes.data) ? settingsRes.data[0] : null);
      const vis = linkData.visibility || {};
      const propById = new Map((propsRes.data || []).map((r) => [r.id, redactPropertyForPartner(r, vis)]));
      const properties = propIds.map((id) => propById.get(id)).filter(Boolean);

      // Ensure all referenced media IDs resolve even if uploaded before property_id association
      const allMediaIds = new Set();
      properties.forEach((p) => {
        (p.photos || []).forEach((id) => allMediaIds.add(id));
        (p.videos || []).forEach((id) => allMediaIds.add(id));
      });
      const mediaMap = {};
      (mediaRes.data || []).forEach((m) => {
        if (m && m.id && m.public_url) mediaMap[m.id] = m.public_url;
      });
      const missingMediaIds = Array.from(allMediaIds).filter((id) => !mediaMap[id]);
      if (missingMediaIds.length) {
        const extraMedia = await sbRest('media_assets', {
          useServiceRole: true,
          query: `id=in.(${missingMediaIds.map((x) => `"${String(x).replace(/"/g, '')}"`).join(',')})`
        });
        (extraMedia.data || []).forEach((m) => {
          if (m && m.id && m.public_url) mediaMap[m.id] = m.public_url;
        });
      }

      return sendJson(res, 200, {
        shareLink: {
          id: linkRow.id,
          token: linkRow.token,
          partnerId: linkRow.partner_id,
          title: linkRow.title || linkData.title || 'عرض عقاري مشترك',
          propertyIds: propIds,
          visibility: vis,
          responses: linkData.responses || {},
          createdAt: linkData.createdAt || linkRow.created_at
        },
        partner,
        settings,
        properties,
        mediaMap
      });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const token = decodeURIComponent(String(body.token || '')).trim();
      const propertyId = String(body.propertyId || '').trim();
      const status = String(body.status || '').trim();
      const note = String(body.note || '').trim().slice(0, 1000);

      if (!token || !propertyId || !ALLOWED_STATUSES.has(status)) {
        return sendJson(res, 400, { error: 'بيانات الرد غير صالحة' });
      }

      const linkRes = await sbRest('share_links', {
        useServiceRole: true,
        query: `token=eq.${encodeURIComponent(token)}&limit=1`
      });
      const linkRow = Array.isArray(linkRes.data) ? linkRes.data[0] : null;
      if (!linkRow) return sendJson(res, 404, { error: 'الرابط غير صالح أو منتهي الصلاحية' });

      const linkData = { ...(linkRow.data || {}) };
      const allowedProps = Array.isArray(linkData.propertyIds) ? linkData.propertyIds : [];
      if (!allowedProps.includes(propertyId)) {
        return sendJson(res, 403, { error: 'العقار غير مدرج ضمن رابط المشاركة هذا' });
      }

      const updatedAt = new Date().toISOString();
      const nextResponses = { ...(linkData.responses || {}) };
      nextResponses[propertyId] = { status, note, updatedAt };
      linkData.responses = nextResponses;

      const patchRes = await sbRest('share_links', {
        method: 'PATCH',
        useServiceRole: true,
        prefer: 'return=representation',
        query: `id=eq.${encodeURIComponent(linkRow.id)}`,
        body: { data: linkData }
      });
      if (!patchRes.ok) {
        return sendJson(res, 500, { error: 'تعذر حفظ رد المكتب المتعاون' });
      }

      // Notify connected staff in real time
      const [partnerRes, propRes] = await Promise.all([
        linkRow.partner_id
          ? sbRest('partners', { useServiceRole: true, query: `id=eq.${encodeURIComponent(linkRow.partner_id)}&select=office_name&limit=1` })
          : Promise.resolve({ data: [] }),
        sbRest('properties', { useServiceRole: true, query: `id=eq.${encodeURIComponent(propertyId)}&select=code&limit=1` })
      ]);
      const officeName = partnerRes.data?.[0]?.office_name || 'مكتب متعاون';
      const propCode = propRes.data?.[0]?.code || propertyId;
      const statusLabel = STATUS_LABELS[status] || status;
      const notifId = `ntf_pr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

      await sbRest('notifications', {
        method: 'POST',
        useServiceRole: true,
        body: {
          id: notifId,
          dedupe_key: '',
          read: false,
          data: {
            id: notifId,
            type: 'partner_response',
            title: `رد من مكتب ${officeName}`,
            message: `أبدى المكتب (${statusLabel}) على العقار ${propCode}${note ? `: ${note}` : ''}`,
            linkRoute: 'partners',
            linkParam: linkRow.id,
            dedupeKey: '',
            read: false,
            createdAt: updatedAt
          }
        }
      });

      await sbRest('audit_logs', {
        method: 'POST',
        useServiceRole: true,
        body: {
          actor_profile_id: linkRow.partner_id || 'partner_portal',
          actor_name: officeName,
          action: 'partner_response',
          entity_table: 'share_links',
          entity_id: linkRow.id,
          summary: `رد مكتب متعاون (${statusLabel}) على ${propCode}`,
          after_data: { propertyId, status, note, updatedAt }
        }
      });

      return sendJson(res, 200, { ok: true, response: nextResponses[propertyId] });
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/partner-portal] Error:', err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
};
