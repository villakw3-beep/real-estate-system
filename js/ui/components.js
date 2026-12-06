(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatPrice(val) {
    const cur = (RE.storage.getState().settings && RE.storage.getState().settings.currency) || 'د.ك';
    return `${Number(val || 0).toLocaleString('en-US')} ${cur}`;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('ar-KW', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function timeAgo(iso) {
    if (!iso) return '';
    const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (diffSec < 60) return 'الآن';
    if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} دقيقة`;
    if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} ساعة`;
    return `منذ ${Math.floor(diffSec / 86400)} يوم`;
  }

  const ICONS = {
    home: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    building: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h2M13 9h2M9 13h2M13 13h2M9 17h2M13 17h2"/></svg>',
    'plus-square': '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
    users: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    'file-plus': '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15h6"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z"/><path d="M5 19l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 3l.8 1.7 1.7.8-1.7.8L19 8l-.8-1.7-1.7-.8 1.7-.8z"/></svg>',
    contract: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h8M8 17h5"/><path d="M16 17l1.5 1.5L20 16"/></svg>',
    handshake: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 17a4 4 0 0 0 4 0l5-5-4-4-3 3a2 2 0 0 1-3 0l-1-1-5 5 7 2z"/><path d="M2 12l4-4 3 3M22 12l-4-4"/></svg>',
    chart: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>',
    bell: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    settings: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    map: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    printer: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>',
    sun: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    kanban: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="5" height="14" rx="1.5"/><rect x="10" y="3" width="5" height="18" rx="1.5"/><rect x="17" y="3" width="4" height="10" rx="1.5"/></svg>',
    key: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M21 2l-9.6 9.6M15.5 7.5l3 3M18 5l2.5 2.5"/></svg>',
    megaphone: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>',
    compare: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>',
    upload: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>'
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  function getStatusMeta(statusId) {
    return RE.PROPERTY_STATUSES.find((s) => s.id === statusId) || RE.PROPERTY_STATUSES[0];
  }

  function getPhotoUrl(mediaId) {
    return RE.storage.getMediaUrl ? RE.storage.getMediaUrl(mediaId) : (RE.storage.getMediaCached(mediaId)?.dataUrl || '');
  }

  function getPropertyMainPhotoUrl(prop) {
    const ordered = getPropertyPhotosOrdered(prop);
    return ordered.length ? ordered[0].url : '';
  }

  function getPropertyPhotosOrdered(prop) {
    const ids = Array.isArray(prop.photos) ? prop.photos.slice() : [];
    if (prop.mainPhotoId && ids.includes(prop.mainPhotoId)) {
      const rest = ids.filter((id) => id !== prop.mainPhotoId);
      ids.splice(0, ids.length, prop.mainPhotoId, ...rest);
    }
    return ids
      .map((id) => ({ id, url: getPhotoUrl(id) }))
      .filter((x) => Boolean(x.url));
  }

  function toast(message, type = 'info') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${esc(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.add('hidden');
    root.innerHTML = '';
  }

  function openModal({ title, bodyHtml, footerHtml = '', size = '' }) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="modal-dialog ${size}" role="document">
        <div class="modal-header">
          <h3 class="modal-title">${title}</h3>
          <button type="button" class="icon-btn" id="modal-close-x" aria-label="إغلاق">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    `;
    root.classList.remove('hidden');
    root.querySelector('#modal-close-x').addEventListener('click', closeModal);
    root.onclick = (e) => {
      if (e.target === root) closeModal();
    };
    return root;
  }

  function openLightbox(photos, startIndex = 0) {
    if (!photos || !photos.length) return;
    const root = document.getElementById('lightbox-root');
    let idx = Math.max(0, Math.min(startIndex, photos.length - 1));

    function render() {
      root.innerHTML = `
        <div style="position:absolute;top:18px;left:18px;right:18px;display:flex;justify-content:space-between;align-items:center;color:#fff;">
          <span style="font-weight:700;">صورة ${idx + 1} من ${photos.length}</span>
          <button id="lb-close" class="icon-btn" style="background:rgba(255,255,255,0.14);color:#fff;border-color:rgba(255,255,255,0.2);">✕</button>
        </div>
        <div class="lightbox-stage">
          <button id="lb-prev" class="icon-btn" style="position:absolute;right:12px;background:rgba(0,0,0,0.6);color:#fff;">›</button>
          <img src="${photos[idx].url || photos[idx]}" alt="صورة العقار" />
          <button id="lb-next" class="icon-btn" style="position:absolute;left:12px;background:rgba(0,0,0,0.6);color:#fff;">‹</button>
        </div>
        <div class="lightbox-thumbs">
          ${photos.map((p, i) => `<img src="${p.url || p}" class="${i === idx ? 'active' : ''}" data-i="${i}" alt="" />`).join('')}
        </div>
      `;
      root.querySelector('#lb-close').onclick = () => {
        root.classList.add('hidden');
        root.innerHTML = '';
      };
      root.querySelector('#lb-prev').onclick = () => {
        idx = (idx - 1 + photos.length) % photos.length;
        render();
      };
      root.querySelector('#lb-next').onclick = () => {
        idx = (idx + 1) % photos.length;
        render();
      };
      root.querySelectorAll('.lightbox-thumbs img').forEach((img) => {
        img.onclick = () => {
          idx = Number(img.dataset.i);
          render();
        };
      });
    }
    root.classList.remove('hidden');
    render();
  }

  function renderMapEmbed(prop) {
    const lat = parseFloat(prop.lat);
    const lng = parseFloat(prop.lng);
    const hasCoords = !Number.isNaN(lat) && !Number.isNaN(lng);
    const gmaps = RE.adapters.buildGoogleMapsUrl(prop);
    const kfinder = RE.adapters.buildKuwaitFinderUrl(prop);
    const bbox = hasCoords
      ? `${lng - 0.008},${lat - 0.006},${lng + 0.008},${lat + 0.006}`
      : '';

    return `
      <div class="map-box">
        <div class="map-frame-wrap">
          ${hasCoords
            ? `<iframe title="خريطة العقار" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}"></iframe>`
            : `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--text-secondary);padding:16px;text-align:center;">
                 ${icon('map')}
                 <div style="margin-top:8px;font-weight:700;">لم يتم إدخال إحداثيات رقمية بعد</div>
                 <div style="font-size:12px;color:var(--text-muted);">يمكنك استخدام الروابط المباشرة بالأسفل لعرض الموقع</div>
               </div>`
          }
        </div>
        <div style="padding:12px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;background:var(--bg-surface);">
          <div style="font-size:12.5px;color:var(--text-secondary);">
            ${prop.civilNumber ? `<span>الرقم المدني: <strong>${esc(prop.civilNumber)}</strong></span>` : ''}
            ${hasCoords ? `<span style="margin-right:10px;direction:ltr;display:inline-block;">(${lat}, ${lng})</span>` : ''}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a class="btn btn-outline btn-sm" href="${esc(gmaps)}" target="_blank" rel="noopener">Google Maps</a>
            <a class="btn btn-outline btn-sm" href="${esc(kfinder)}" target="_blank" rel="noopener">Kuwait Finder</a>
          </div>
        </div>
      </div>
    `;
  }

  function openPropertyDetailModal(propertyId, options = {}) {
    const state = RE.storage.getState();
    const prop = options.property || state.properties.find((p) => p.id === propertyId);
    if (!prop) return toast('العقار غير موجود', 'danger');
    const allPhotos = getPropertyPhotosOrdered(prop);
    const vis = options.visibility || {};
    const readonly = Boolean(options.readonly);

    const photos = readonly && Array.isArray(vis.selectedPhotoIds)
      ? allPhotos.filter((p) => vis.selectedPhotoIds.includes(p.id))
      : (readonly && vis.showPhotos === false ? [] : allPhotos);

    const videos = (prop.videos || [])
      .map((id) => ({ id, url: getPhotoUrl(id), rec: RE.storage.getMediaCached(id) }))
      .filter((x) => Boolean(x.url));

    const status = getStatusMeta(prop.status);
    const showPrice = !readonly || vis.showPrice !== false;
    const showAddress = !readonly || vis.showAddress !== false;
    const showSpecs = !readonly || vis.showSpecs !== false;
    const showNotes = !readonly || vis.showNotes !== false;
    const showMap = !readonly || vis.showMap !== false;

    const types = state.propertyTypes || RE.DEFAULT_PROPERTY_TYPES;
    const typeCfg = types.find((t) => t.id === prop.typeId) || {};
    const specCells = RE.pdf && RE.pdf.getSpecsSummaryCells ? RE.pdf.getSpecsSummaryCells(prop) : [];
    const calcRev = typeCfg.enableRevenue ? RE.calculatePropertyRevenue(prop) : null;
    const bids = Array.isArray(prop.bidsHistory) ? prop.bidsHistory : [];

    function formatSourceText() {
      const src = prop.source || {};
      if (src.type === 'direct') {
        const nm = src.directName || src.marketerName || 'غير محدد';
        const ph = src.directPhone || src.marketerPhone || '';
        return `مباشر — ${nm}${ph ? ` (${ph})` : ''}`;
      }
      if (src.type === 'indirect') {
        if (src.marketerName) return `غير مباشر (موظف) — ${src.marketerName}${src.marketerPhone ? ` (${src.marketerPhone})` : ''}`;
        if (src.externalBrokerName) return `غير مباشر (وسيط) — ${src.externalBrokerName}${src.externalBrokerPhone ? ` (${src.externalBrokerPhone})` : ''}`;
        return `غير مباشر — ${src.partnerName || 'غير محدد'}${src.contactName ? ` | ${src.contactName}` : ''}${src.contactPhone ? ` (${src.contactPhone})` : ''}`;
      }
      if (src.type === 'broker') {
        return `غير مباشر (وسيط) — ${src.externalBrokerName || 'غير محدد'}${src.externalBrokerPhone ? ` (${src.externalBrokerPhone})` : ''}`;
      }
      if (prop.sourceOfficeName || prop.sourceOfficePhone) {
        return `${prop.sourceOfficeName || '—'}${prop.sourceOfficePhone ? ` (${prop.sourceOfficePhone})` : ''}`;
      }
      return 'غير محدد';
    }

    const bodyHtml = `
      <div class="grid grid-2" style="align-items:start;">
        <div>
          <div class="detail-gallery-main" id="detail-main-photo-wrap">
            ${photos.length
              ? `<img id="detail-main-img" src="${photos[0].url}" alt="${esc(prop.code)}" />`
              : `<div class="property-thumb-placeholder">${icon('building')}<span>لا توجد صور مرفقة</span></div>`
            }
          </div>
          ${photos.length > 1 ? `
            <div class="detail-gallery-strip">
              ${photos.map((p, i) => `<img src="${p.url}" data-idx="${i}" class="${i === 0 ? 'active' : ''}" alt="" />`).join('')}
            </div>
          ` : ''}

          ${videos.length ? `
            <div style="margin-top:12px;">
              <div style="font-size:13px;font-weight:800;margin-bottom:6px;">🎥 الفيديو (${videos.length})</div>
              <div class="pf-video-grid">
                ${videos.map((v) => `
                  <div class="pf-video-card">
                    <video src="${v.url}" controls preload="metadata"></video>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <span class="code-chip">${esc(prop.code)}</span>
            <div style="display:flex;gap:6px;align-items:center;">
              ${prop.isDraft ? '<span class="badge badge-warning">مسودة</span>' : ''}
              <span class="badge ${status.badge}">${esc(status.label)}</span>
            </div>
          </div>

          <h2 style="margin:0;font-size:20px;font-weight:800;">${esc(prop.typeLabel)} - ${esc(prop.area || 'الكويت')}</h2>
          <div style="font-size:20px;font-weight:800;color:var(--brand-primary);">
            ${showPrice ? esc(RE.formatOfferPrice(prop)) : 'السعر عند التواصل'}
          </div>

          <div class="grid grid-2" style="gap:10px;background:var(--bg-surface-2);padding:12px;border-radius:12px;border:1px solid var(--border-color);font-size:13px;">
            <div><span style="color:var(--text-muted);">المحافظة:</span> <strong>${esc(prop.governorate || '—')}</strong></div>
            <div><span style="color:var(--text-muted);">المنطقة:</span> <strong>${esc(prop.area || '—')}</strong></div>
            ${showAddress ? `
              <div><span style="color:var(--text-muted);">القطعة:</span> <strong>${esc(prop.block || '—')}</strong></div>
              ${prop.avenue ? `<div><span style="color:var(--text-muted);">الجادة:</span> <strong>${esc(prop.avenue)}</strong></div>` : ''}
              <div><span style="color:var(--text-muted);">الشارع:</span> <strong>${esc(prop.street || '—')}</strong></div>
              <div><span style="color:var(--text-muted);">رقم العقار / القسيمة:</span> <strong>${esc(prop.plotNumber || '—')}</strong></div>
              ${prop.civilNumber ? `<div><span style="color:var(--text-muted);">الرقم الآلي:</span> <strong dir="ltr">${esc(prop.civilNumber)}</strong></div>` : ''}
            ` : ''}
            ${showSpecs ? specCells.map((c) => `
              <div><span style="color:var(--text-muted);">${esc(c.label)}:</span> <strong>${esc(c.value)}</strong></div>
            `).join('') : ''}
            <div><span style="color:var(--text-muted);">تاريخ الإدخال:</span> <strong>${formatDate(prop.createdAt)}</strong></div>
          </div>

          ${showSpecs && calcRev && (calcRev.actualMonthly > 0 || calcRev.expectedMonthly > 0) ? `
            <div class="pf-roi-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
              <div class="pf-roi-card">
                <span class="pf-roi-lbl">الدخل الشهري / السنوي الفعلي</span>
                <strong class="pf-roi-val">${formatPrice(calcRev.actualMonthly)} • (${formatPrice(calcRev.actualAnnual)})</strong>
              </div>
              <div class="pf-roi-card">
                <span class="pf-roi-lbl">الدخل الشهري / السنوي المتوقع</span>
                <strong class="pf-roi-val">${formatPrice(calcRev.expectedMonthly)} • (${formatPrice(calcRev.expectedAnnual)})</strong>
              </div>
              ${showPrice && calcRev.actualYield !== null ? `
                <div class="pf-roi-card accent">
                  <span class="pf-roi-lbl">العائد السنوي الفعلي</span>
                  <strong class="pf-roi-val">${calcRev.actualYield}%</strong>
                </div>
              ` : ''}
              ${showPrice && calcRev.expectedYield !== null ? `
                <div class="pf-roi-card accent">
                  <span class="pf-roi-lbl">العائد السنوي المتوقع</span>
                  <strong class="pf-roi-val">${calcRev.expectedYield}%</strong>
                </div>
              ` : ''}
            </div>
          ` : ''}

          ${prop.status === 'sold' && prop.saleInfo && (prop.saleInfo.saleDate || prop.saleInfo.actualSalePrice || prop.saleInfo.infoSource) ? `
            <div style="background:rgba(185,28,28,0.06);border:1px solid rgba(185,28,28,0.2);padding:10px 12px;border-radius:10px;font-size:13px;">
              <strong>بيانات البيع الفعلي:</strong>
              ${prop.saleInfo.saleDate ? ` التاريخ: ${esc(prop.saleInfo.saleDate)}` : ''}
              ${prop.saleInfo.actualSalePrice ? ` • السعر الفعلي: ${formatPrice(prop.saleInfo.actualSalePrice)}` : ''}
              ${!readonly && prop.saleInfo.infoSource ? ` • المصدر: ${esc(prop.saleInfo.infoSource)}` : ''}
            </div>
          ` : ''}

          ${!readonly ? `
            <!-- Bids History & Quick Add Bid (Internal / Staff Controlled) -->
            <div style="background:var(--bg-surface-2);border:1px solid var(--border-color);padding:10px 12px;border-radius:10px;font-size:13px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
                <strong>سجل السومات (${bids.length})</strong>
                ${!prop.isDraft && RE.auth.can('properties.create') ? `<button type="button" class="btn btn-outline btn-sm" id="detail-toggle-add-bid">+ إضافة / تحديث سوم</button>` : ''}
              </div>
              <div id="detail-add-bid-box" class="hidden" style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;">
                <input id="detail-bid-amt" type="number" min="1" step="any" class="input" style="max-width:160px;" placeholder="قيمة السوم (د.ك)" />
                <input id="detail-bid-date" type="date" class="input" style="max-width:150px;" value="${new Date().toISOString().slice(0, 10)}" />
                <button type="button" id="detail-save-bid" class="btn btn-primary btn-sm">حفظ السوم</button>
              </div>
              ${bids.length ? bids.map((b) => `
                <div style="display:flex;justify-content:space-between;padding:4px 0;border-top:1px dashed var(--border-color);font-size:12.5px;">
                  <strong>${formatPrice(b.amount)}</strong>
                  <span style="color:var(--text-secondary);">${esc(b.date || '—')} ${b.recordedBy ? `(${esc(b.recordedBy)})` : ''}</span>
                </div>
              `).join('') : '<div style="font-size:12px;color:var(--text-muted);">لا توجد سومات مسجلة بعد</div>'}
            </div>

            <!-- Internal-Only Source & Entry Audit (NEVER visible to Partners/Clients) -->
            <div style="background:var(--brand-accent-soft);padding:10px 12px;border-radius:10px;font-size:12.5px;display:flex;flex-direction:column;gap:4px;">
              <div><strong>🔒 مصدر العقار (داخلي):</strong> ${esc(formatSourceText())}</div>
              ${prop.source?.notes ? `<div><strong>ملاحظات المصدر:</strong> ${esc(prop.source.notes)}</div>` : ''}
              <div><strong>مدخل البيانات:</strong> ${esc(prop.enteredByName || '—')} ${prop.updatedByName ? `• آخر تعديل: ${esc(prop.updatedByName)} (${formatDate(prop.updatedAt)})` : ''}</div>
              ${(() => {
                if (!prop.ownerId || !(RE.auth?.can?.('owners.view') || RE.auth?.can?.('owners.manage'))) return '';
                const ow = (RE.storage.getState().owners || []).find((o) => o.id === prop.ownerId);
                return ow
                  ? `<div><strong>🔑 المالك (سري):</strong> ${esc(ow.name)} • <span dir="ltr">${esc(ow.phone || '')}</span>${ow.notes ? ` • ${esc(ow.notes)}` : ''}</div>`
                  : '<div><strong>🔑 المالك (سري):</strong> بطاقة المالك غير متاحة</div>';
              })()}
            </div>
          ` : ''}

          ${showSpecs && prop.siteNotes ? `<div><strong>ملاحظات الموقع:</strong> <span style="color:var(--text-secondary);">${esc(prop.siteNotes)}</span></div>` : ''}
          ${showNotes && prop.notes ? `<div><strong>ملاحظات إضافية:</strong> <span style="color:var(--text-secondary);white-space:pre-line;">${esc(prop.notes)}</span></div>` : ''}
          ${prop.description && !prop.notes ? `<div><strong>التفاصيل:</strong><p style="margin:4px 0 0;color:var(--text-secondary);white-space:pre-line;">${esc(prop.description)}</p></div>` : ''}
        </div>
      </div>

      ${showMap && showAddress ? `
        <div style="margin-top:18px;">
          <h4 style="margin:0 0 10px;font-size:15px;">الموقع الجغرافي على الخريطة</h4>
          ${renderMapEmbed(prop)}
        </div>
      ` : ''}

      ${!readonly && prop.changeLog && prop.changeLog.length ? `
        <div style="margin-top:16px;">
          <h4 style="margin:0 0 8px;font-size:14px;">سجل التغييرات (${prop.changeLog.length})</h4>
          <div class="pf-changelog-list">
            ${prop.changeLog.slice(0, 6).map((c) => `
              <div class="pf-changelog-item"><strong>${esc(c.userName)}</strong> (${formatDate(c.at)}): ${esc(c.summary)}</div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${(prop.attachments && prop.attachments.length && !readonly) ? `
        <div style="margin-top:18px;">
          <h4 style="margin:0 0 10px;font-size:15px;">المرفقات والمستندات (${prop.attachments.length})</h4>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${prop.attachments.map((att) => {
              const rec = RE.storage.getMediaCached(att.id);
              return rec
                ? `<a class="btn btn-outline btn-sm" href="${rec.dataUrl}" download="${esc(att.name)}">📎 ${esc(att.name)}</a>`
                : `<span class="badge badge-neutral">📎 ${esc(att.name)}</span>`;
            }).join('')}
          </div>
        </div>
      ` : ''}
    `;

    const footerHtml = readonly
      ? `<button type="button" class="btn btn-outline" id="detail-close-btn">إغلاق</button>`
      : `
        ${!prop.isDraft && RE.share ? `<button type="button" class="btn btn-primary" id="detail-share-btn">${icon('share')} مشاركة العقار</button>` : ''}
        ${!prop.isDraft && RE.auth.can('contracts.manage') ? `<button type="button" class="btn btn-primary" id="detail-contract-btn">${icon('contract')} إبرام عقد / صفقة</button>` : ''}
        <button type="button" class="btn btn-accent" id="detail-pdf-btn">${icon('printer')} معاينة / تصدير PDF (A4)</button>
        ${RE.auth.can('properties.create') ? `<button type="button" class="btn btn-outline" id="detail-edit-btn">${icon('edit')} ${prop.isDraft ? 'استكمال المسودة' : 'تعديل البيانات'}</button>` : ''}
        <button type="button" class="btn btn-outline" id="detail-close-btn">إغلاق</button>
      `;

    const modal = openModal({
      title: `بطاقة العقار <span class="code-chip" style="margin-right:8px;">${esc(prop.code)}</span>`,
      bodyHtml,
      footerHtml,
      size: 'modal-lg'
    });

    if (photos.length) {
      let currentIdx = 0;
      const mainImg = modal.querySelector('#detail-main-img');
      modal.querySelector('#detail-main-photo-wrap').onclick = () => openLightbox(photos, currentIdx);
      modal.querySelectorAll('.detail-gallery-strip img').forEach((thumb) => {
        thumb.onclick = () => {
          currentIdx = Number(thumb.dataset.idx);
          mainImg.src = photos[currentIdx].url;
          modal.querySelectorAll('.detail-gallery-strip img').forEach((t) => t.classList.remove('active'));
          thumb.classList.add('active');
        };
      });
    }

    const toggleBidBtn = modal.querySelector('#detail-toggle-add-bid');
    const addBidBox = modal.querySelector('#detail-add-bid-box');
    if (toggleBidBtn && addBidBox) {
      toggleBidBtn.onclick = () => addBidBox.classList.toggle('hidden');
      modal.querySelector('#detail-save-bid').onclick = () => {
        const amt = Number(modal.querySelector('#detail-bid-amt').value);
        const dt = modal.querySelector('#detail-bid-date').value || new Date().toISOString().slice(0, 10);
        if (!amt || amt <= 0) return toast('أدخل قيمة سوم صالحة', 'warning');
        const activeUser = RE.auth.getActiveUser();
        prop.bidsHistory = Array.isArray(prop.bidsHistory) ? prop.bidsHistory : [];
        prop.bidsHistory.unshift({
          id: RE.storage.uid('bid'),
          amount: amt,
          date: dt,
          recordedBy: activeUser?.name || 'موظف',
          note: ''
        });
        prop.hasBid = true;
        prop.changeLog = Array.isArray(prop.changeLog) ? prop.changeLog : [];
        prop.changeLog.unshift({
          id: RE.storage.uid('chg'),
          at: new Date().toISOString(),
          userId: activeUser?.id || '',
          userName: activeUser?.name || 'موظف',
          summary: `تسجيل سوم جديد بقيمة ${amt.toLocaleString()} ${state.settings?.currency || 'د.ك'}`
        });
        prop.updatedAt = new Date().toISOString();
        prop.updatedByName = activeUser?.name || 'موظف';
        RE.storage.commit();
        toast('تم تسجيل السوم الجديد والاحتفاظ بالسومات السابقة', 'success');
        openPropertyDetailModal(prop.id, options);
      };
    }

    modal.querySelector('#detail-close-btn').onclick = closeModal;
    const shareBtn = modal.querySelector('#detail-share-btn');
    if (shareBtn) {
      shareBtn.onclick = () => RE.share.openPropertyShareModal(prop.id);
    }
    const contractBtn = modal.querySelector('#detail-contract-btn');
    if (contractBtn) {
      contractBtn.onclick = () => {
        closeModal();
        RE.router.go('contracts', { createForPropertyId: prop.id });
      };
    }
    const pdfBtn = modal.querySelector('#detail-pdf-btn');
    if (pdfBtn) {
      pdfBtn.onclick = () => RE.pdf.openPreviewModal(prop.id);
    }
    const editBtn = modal.querySelector('#detail-edit-btn');
    if (editBtn) {
      editBtn.onclick = () => {
        closeModal();
        RE.router.go('property-form', { editId: prop.id });
      };
    }
  }

  // Crisp Responsive SVG Bar Chart
  function renderBarChart(items, { valueSuffix = '', colorVar = 'var(--brand-primary)' } = {}) {
    if (!items || !items.length) {
      return '<div class="empty-state" style="padding:24px;">لا توجد بيانات كافية للرسم البياني</div>';
    }
    const maxVal = Math.max(...items.map((i) => i.value), 1);
    return `
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${items.map((item) => {
          const pct = Math.round((item.value / maxVal) * 100);
          return `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:4px;">
                <span>${esc(item.label)}</span>
                <span style="color:var(--text-secondary);">${item.value}${valueSuffix ? ' ' + esc(valueSuffix) : ''}</span>
              </div>
              <div style="height:10px;border-radius:999px;background:var(--bg-surface-hover);overflow:hidden;">
                <div style="height:100%;width:${pct}%;background:${item.color || colorVar};border-radius:999px;transition:width 0.4s ease;"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // Crisp SVG Donut Chart
  function renderDonutChart(segments) {
    const total = segments.reduce((s, x) => s + x.value, 0);
    if (!total) {
      return '<div class="empty-state" style="padding:24px;">لا توجد بيانات</div>';
    }
    const r = 56;
    const c = 2 * Math.PI * r;
    let offset = 0;

    const circles = segments.filter((s) => s.value > 0).map((seg) => {
      const len = (seg.value / total) * c;
      const svgSeg = `<circle cx="75" cy="75" r="${r}" fill="transparent" stroke="${seg.color}" stroke-width="20" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 75 75)"/>`;
      offset += len;
      return svgSeg;
    }).join('');

    return `
      <div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap;justify-content:center;">
        <svg width="150" height="150" viewBox="0 0 150 150">
          ${circles}
          <text x="75" y="72" text-anchor="middle" fill="var(--text-primary)" font-size="22" font-weight="800">${total}</text>
          <text x="75" y="92" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="700">الإجمالي</text>
        </svg>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:160px;">
          ${segments.map((seg) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;">
              <span style="display:flex;align-items:center;gap:7px;">
                <span style="width:10px;height:10px;border-radius:50%;background:${seg.color};display:inline-block;"></span>
                ${esc(seg.label)}
              </span>
              <strong>${seg.value} (${Math.round((seg.value / total) * 100)}%)</strong>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  RE.ui = {
    esc,
    formatPrice,
    formatOfferPrice: (prop) => RE.formatOfferPrice(prop),
    formatDate,
    timeAgo,
    icon,
    getStatusMeta,
    getPhotoUrl,
    getPropertyMainPhotoUrl,
    getPropertyPhotosOrdered,
    toast,
    openModal,
    closeModal,
    openLightbox,
    renderMapEmbed,
    openPropertyDetailModal,
    renderBarChart,
    renderDonutChart
  };
})(window);
