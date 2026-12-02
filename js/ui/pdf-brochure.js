(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  function buildA4Html(prop) {
    const { esc, formatPrice, formatDate, getStatusMeta, getPropertyPhotosOrdered } = RE.ui;
    const settings = RE.storage.getState().settings;
    const status = getStatusMeta(prop.status);
    const photos = getPropertyPhotosOrdered(prop);
    const mainPhoto = photos[0]?.url || '';
    const sub1 = photos[1]?.url || mainPhoto;
    const sub2 = photos[2]?.url || '';

    const logoHtml = settings.logoDataUrl
      ? `<img src="${settings.logoDataUrl}" alt="${esc(settings.companyName)}" />`
      : `<span>${esc((settings.companyName || 'ع').charAt(0))}</span>`;

    const gmaps = RE.adapters.buildGoogleMapsUrl(prop);
    const kfinder = RE.adapters.buildKuwaitFinderUrl(prop);

    return `
      <div class="a4-sheet">
        <div>
          <!-- Top Brand Header -->
          <div class="a4-header">
            <div class="a4-brand">
              <div class="a4-logo">${logoHtml}</div>
              <div>
                <h1 class="a4-company-name">${esc(settings.companyName)}</h1>
                <div class="a4-company-sub">${esc(settings.companyTagline || 'عرض عقاري معتمد')}</div>
              </div>
            </div>
            <div class="a4-code-box">
              <div class="a4-code-label">كود العقار المرجعي</div>
              <div class="a4-code-val">${esc(prop.code)}</div>
            </div>
          </div>

          <!-- Hero Title & Price -->
          <div class="a4-hero-banner" style="margin-top:10px;">
            <div>
              <h2 class="a4-prop-title">${esc(prop.typeLabel)} — ${esc(prop.area)} (${esc(prop.governorate)})</h2>
              <div class="a4-prop-loc">${esc(prop.locationText || `${prop.governorate} • ${prop.area} • قطعة ${prop.block || '-'}`)}</div>
            </div>
            <div class="a4-price-box">
              <div class="a4-price-val">${formatPrice(prop.price)}</div>
              <span class="a4-status-pill">${esc(status.label)}</span>
            </div>
          </div>

          <!-- Photo Gallery -->
          <div class="a4-gallery" style="margin-top:10px;">
            <div class="a4-main-photo">
              ${mainPhoto
                ? `<img src="${mainPhoto}" alt="${esc(prop.code)}" />`
                : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#6b7280;font-weight:700;">لا توجد صورة رئيسية</div>`}
            </div>
            <div class="a4-sub-photos">
              <div class="a4-sub-photo">
                ${sub1
                  ? `<img src="${sub1}" alt="" />`
                  : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#9ca3af;font-size:11px;">صورة إضافية</div>`}
              </div>
              <div class="a4-sub-photo">
                ${sub2
                  ? `<img src="${sub2}" alt="" />`
                  : `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#faf8f2;color:#4b5563;padding:8px;text-align:center;">
                       <div style="font-size:11px;font-weight:800;color:var(--brand-primary);">المساحة الإجمالية</div>
                       <div style="font-size:18px;font-weight:800;margin-top:2px;">${Number(prop.size || 0).toLocaleString()} م²</div>
                     </div>`}
              </div>
            </div>
          </div>

          <!-- Full Specifications Grid -->
          <div class="a4-specs-grid" style="margin-top:10px;">
            <div class="a4-spec-cell"><div class="a4-spec-label">نوع العقار</div><div class="a4-spec-value">${esc(prop.typeLabel)}</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">المحافظة</div><div class="a4-spec-value">${esc(prop.governorate || '—')}</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">المنطقة</div><div class="a4-spec-value">${esc(prop.area || '—')}</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">المساحة</div><div class="a4-spec-value">${Number(prop.size || 0).toLocaleString()} م²</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">القطعة</div><div class="a4-spec-value">${esc(prop.block || '—')}</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">رقم القسيمة</div><div class="a4-spec-value">${esc(prop.plotNumber || '—')}</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">الشارع</div><div class="a4-spec-value">${esc(prop.street || '—')}</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">الموقع</div><div class="a4-spec-value">${esc(prop.sitePosition || '—')}</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">الرقم المدني</div><div class="a4-spec-value">${esc(prop.civilNumber || '—')}</div></div>
            <div class="a4-spec-cell"><div class="a4-spec-label">تاريخ العرض</div><div class="a4-spec-value">${formatDate(prop.createdAt)}</div></div>
          </div>

          <!-- Description & Location Map -->
          <div class="a4-two-col" style="margin-top:10px;">
            <div class="a4-box">
              <h3 class="a4-box-title">الوصف والمواصفات التفصيلية</h3>
              <p class="a4-desc-text">${esc(prop.description || 'عقار مميز بمواصفات عالية، للمزيد من التفاصيل والمعاينة يرجى التواصل مع مستشارينا.')}</p>
            </div>
            <div class="a4-box a4-map-card">
              <h3 class="a4-box-title">الموقع الجغرافي والخريطة</h3>
              <div class="a4-map-visual">
                <div>
                  <div style="font-weight:800;color:var(--brand-primary);font-size:12px;">📍 ${esc(prop.area || '')} - ${esc(prop.governorate || '')}</div>
                  <div style="color:#4b5563;font-size:10.5px;margin-top:3px;">
                    ${prop.lat && prop.lng ? `الإحداثيات: <span style="direction:ltr;display:inline-block;">${prop.lat}, ${prop.lng}</span>` : 'الموقع مسجل في النظام'}
                  </div>
                  ${prop.civilNumber ? `<div style="color:#4b5563;font-size:10.5px;">العنوان المدني: ${esc(prop.civilNumber)}</div>` : ''}
                </div>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--brand-primary)" stroke-width="2">
                  <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                </svg>
              </div>
              <div style="font-size:10px;color:#4b5563;word-break:break-all;">
                <strong>Google Maps:</strong> <a href="${esc(gmaps)}">${esc(gmaps)}</a><br/>
                <strong>Kuwait Finder:</strong> <a href="${esc(kfinder)}">${esc(kfinder)}</a>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer Contact Info -->
        <div class="a4-footer">
          <div>
            <div class="a4-contact-row">
              <span>📞 ${esc(settings.phone)}</span>
              ${settings.whatsapp ? `<span>💬 واتساب: ${esc(settings.whatsapp)}</span>` : ''}
              ${settings.email ? `<span>✉️ ${esc(settings.email)}</span>` : ''}
            </div>
            <div style="font-size:10px;color:#6b7280;margin-top:2px;">
              ${esc(settings.address || '')} ${settings.website ? `• ${esc(settings.website)}` : ''}
            </div>
          </div>
          <div style="text-align:left;font-size:10px;color:#6b7280;white-space:nowrap;">
            مستند عرض رسمي<br/>${formatDate(new Date().toISOString())}
          </div>
        </div>
      </div>
    `;
  }

  RE.pdf = {
    openPreviewModal(propertyId) {
      const prop = RE.storage.getState().properties.find((p) => p.id === propertyId);
      if (!prop) return RE.ui.toast('العقار غير موجود', 'danger');

      const sheetHtml = buildA4Html(prop);
      const printRoot = document.getElementById('print-a4-root');
      printRoot.innerHTML = sheetHtml;

      const modal = RE.ui.openModal({
        title: `معاينة ملف PDF الفاخر (A4: 210mm × 297mm) — <span class="code-chip">${RE.ui.esc(prop.code)}</span>`,
        bodyHtml: `<div class="a4-preview-wrapper">${sheetHtml}</div>`,
        footerHtml: `
          <span style="margin-left:auto;font-size:12.5px;color:var(--text-secondary);">اختر "حفظ بتنسيق PDF" (Save as PDF) بمقاس A4 من نافذة الطباعة</span>
          <button type="button" class="btn btn-primary" id="a4-print-trigger">${RE.ui.icon('printer')} طباعة / حفظ PDF (A4)</button>
          <button type="button" class="btn btn-outline" id="a4-close-btn">إغلاق</button>
        `,
        size: 'modal-lg'
      });

      modal.querySelector('#a4-print-trigger').onclick = () => {
        global.print();
      };
      modal.querySelector('#a4-close-btn').onclick = RE.ui.closeModal;
    }
  };
})(window);
