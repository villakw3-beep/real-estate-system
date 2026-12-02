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
    moon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  function getStatusMeta(statusId) {
    return RE.PROPERTY_STATUSES.find((s) => s.id === statusId) || RE.PROPERTY_STATUSES[0];
  }

  function getPhotoUrl(mediaId) {
    const rec = RE.storage.getMediaCached(mediaId);
    return rec ? rec.dataUrl : '';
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
    const prop = RE.storage.getState().properties.find((p) => p.id === propertyId);
    if (!prop) return toast('العقار غير موجود', 'danger');
    const photos = getPropertyPhotosOrdered(prop);
    const status = getStatusMeta(prop.status);
    const readonly = Boolean(options.readonly);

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
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <span class="code-chip">${esc(prop.code)}</span>
            <span class="badge ${status.badge}">${esc(status.label)}</span>
          </div>
          <h2 style="margin:0;font-size:20px;font-weight:800;">${esc(prop.typeLabel)} - ${esc(prop.area)}</h2>
          <div style="font-size:22px;font-weight:800;color:var(--brand-primary);">${formatPrice(prop.price)}</div>

          <div class="grid grid-2" style="gap:10px;background:var(--bg-surface-2);padding:12px;border-radius:12px;border:1px solid var(--border-color);font-size:13px;">
            <div><span style="color:var(--text-muted);">المحافظة:</span> <strong>${esc(prop.governorate || '—')}</strong></div>
            <div><span style="color:var(--text-muted);">المنطقة:</span> <strong>${esc(prop.area || '—')}</strong></div>
            <div><span style="color:var(--text-muted);">القطعة:</span> <strong>${esc(prop.block || '—')}</strong></div>
            ${prop.avenue ? `<div><span style="color:var(--text-muted);">الجادة:</span> <strong>${esc(prop.avenue)}</strong></div>` : ''}
            <div><span style="color:var(--text-muted);">الشارع:</span> <strong>${esc(prop.street || '—')}</strong></div>
            <div><span style="color:var(--text-muted);">رقم القسيمة / المنزل:</span> <strong>${esc(prop.plotNumber || '—')}</strong></div>
            <div><span style="color:var(--text-muted);">المساحة:</span> <strong>${Number(prop.size || 0).toLocaleString()} م²</strong></div>
            ${prop.sitePosition ? `<div><span style="color:var(--text-muted);">الموقع:</span> <strong>${esc(prop.sitePosition)}</strong></div>` : ''}
            ${(prop.frontageLength || prop.depth || prop.setback) ? `<div><span style="color:var(--text-muted);">أبعاد الأرض:</span> <strong>${[prop.frontageLength ? `واجهة ${esc(prop.frontageLength)}م` : '', prop.depth ? `عمق ${esc(prop.depth)}م` : '', prop.setback ? `ارتداد ${esc(prop.setback)}م` : ''].filter(Boolean).join(' • ')}</strong></div>` : ''}
            ${(prop.orientations && prop.orientations.length) ? `<div><span style="color:var(--text-muted);">واجهة الأرض:</span> <strong>${esc(prop.orientations.join('، '))}</strong></div>` : ''}
            <div><span style="color:var(--text-muted);">تاريخ الإدخال:</span> <strong>${formatDate(prop.createdAt)}</strong></div>
            ${prop.expiryDate ? `<div><span style="color:var(--text-muted);">انتهاء العرض:</span> <strong>${formatDate(prop.expiryDate)}</strong></div>` : ''}
            ${prop.civilNumber ? `<div><span style="color:var(--text-muted);">الرقم الآلي / المدني:</span> <strong>${esc(prop.civilNumber)}</strong></div>` : ''}
          </div>

          ${!readonly && (prop.sourceOfficeName || prop.sourceOfficePhone) ? `<div style="background:var(--bg-surface-2);padding:10px 12px;border-radius:10px;border:1px solid var(--border-color);font-size:13px;"><strong>🏢 المكتب المدرج:</strong> ${esc(prop.sourceOfficeName || '—')}${prop.sourceOfficePhone ? ` — <strong>📞</strong> <span dir="ltr">${esc(prop.sourceOfficePhone)}</span>` : ''}</div>` : ''}
          ${prop.locationText ? `<div><strong>وصف الموقع:</strong> <span style="color:var(--text-secondary);">${esc(prop.locationText)}</span></div>` : ''}
          ${prop.description ? `<div><strong>التفاصيل:</strong><p style="margin:4px 0 0;color:var(--text-secondary);white-space:pre-line;">${esc(prop.description)}</p></div>` : ''}
          ${prop.notes && !readonly ? `<div style="background:var(--brand-accent-soft);padding:10px 12px;border-radius:10px;font-size:13px;"><strong>ملاحظات داخلية:</strong> ${esc(prop.notes)}</div>` : ''}
        </div>
      </div>

      <div style="margin-top:18px;">
        <h4 style="margin:0 0 10px;font-size:15px;">الموقع الجغرافي على الخريطة</h4>
        ${renderMapEmbed(prop)}
      </div>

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
        <button type="button" class="btn btn-accent" id="detail-pdf-btn">${icon('printer')} تصدير PDF (A4)</button>
        ${RE.auth.can('properties.create') ? `<button type="button" class="btn btn-primary" id="detail-edit-btn">${icon('edit')} تعديل العقار</button>` : ''}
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

    modal.querySelector('#detail-close-btn').onclick = closeModal;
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
