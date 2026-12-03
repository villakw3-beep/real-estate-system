(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  function getSpecsSummaryCells(prop) {
    const typeId = prop.typeId;
    const specs = prop.specs || {};
    const types = RE.storage.getState().propertyTypes || RE.DEFAULT_PROPERTY_TYPES;
    const typeCfg = types.find((t) => t.id === typeId) || RE.DEFAULT_PROPERTY_TYPES.find((t) => t.id === typeId) || {};
    const cells = [];

    if (typeCfg.showSiteProps !== false) {
      if (prop.size) cells.push({ label: 'مساحة الأرض', value: `${Number(prop.size).toLocaleString()} م²` });
      if (prop.frontageLength) cells.push({ label: 'عرض الواجهة', value: `${prop.frontageLength} م` });
      if (prop.depth) cells.push({ label: 'عمق الأرض', value: `${prop.depth} م` });
      if (prop.sitePosition) cells.push({ label: 'موقع العقار', value: prop.sitePosition });
    }

    if (typeId === 'house') {
      const fl = specs.floorsCount === 'أخرى' ? (specs.floorsOther || 'أخرى') : specs.floorsCount;
      if (fl) cells.push({ label: 'عدد الأدوار', value: fl });
      if (specs.builtArea) cells.push({ label: 'مساحة البناء', value: `${Number(specs.builtArea).toLocaleString()} م²` });
      if (specs.buildingAge !== '' && specs.buildingAge !== undefined) cells.push({ label: 'عمر المبنى', value: `${specs.buildingAge} سنة` });
      if (specs.hasBasement) cells.push({ label: 'سرداب', value: specs.hasBasement === 'yes' ? 'نعم' : 'لا' });
      if (specs.hasElevator) cells.push({ label: 'مصعد', value: specs.hasElevator === 'yes' ? 'نعم' : 'لا' });
      if (specs.parkingCount !== '' && specs.parkingCount !== undefined) cells.push({ label: 'مواقف السيارات', value: specs.parkingCount });
      if (specs.buildingCondition) cells.push({ label: 'حالة المبنى', value: specs.buildingCondition });
      if (specs.housingSystem) cells.push({ label: 'نظام السكن', value: specs.housingSystem });
    } else if (typeId === 'building') {
      const fl = specs.floorsCount === 'أخرى' ? (specs.floorsOther || 'أخرى') : specs.floorsCount;
      if (fl) cells.push({ label: 'عدد الأدوار', value: fl });
      if (specs.hasBasement) cells.push({ label: 'سرداب مستقل', value: specs.hasBasement === 'yes' ? 'نعم' : 'لا' });
      if (specs.buildingAge !== '' && specs.buildingAge !== undefined) cells.push({ label: 'عمر المبنى', value: `${specs.buildingAge} سنة` });
      if (specs.buildingCondition) cells.push({ label: 'حالة المبنى', value: specs.buildingCondition });
      if (specs.elevatorsCount !== '' && specs.elevatorsCount !== undefined) cells.push({ label: 'عدد المصاعد', value: specs.elevatorsCount });
      if (specs.parkingCount !== '' && specs.parkingCount !== undefined) cells.push({ label: 'المواقف', value: specs.parkingCount });
    } else if (typeId === 'complex') {
      if (specs.complexType) cells.push({ label: 'نوع المجمع', value: specs.complexType });
      const fl = specs.floorsCount === 'أخرى' ? (specs.floorsOther || 'أخرى') : specs.floorsCount;
      if (fl) cells.push({ label: 'عدد الأدوار', value: fl });
      if (specs.buildingCondition) cells.push({ label: 'حالة المبنى', value: specs.buildingCondition });
      if (specs.elevatorsCount !== '' && specs.elevatorsCount !== undefined) cells.push({ label: 'المصاعد', value: specs.elevatorsCount });
      if (specs.hasBasement) cells.push({ label: 'سرداب', value: specs.hasBasement === 'yes' ? 'نعم' : 'لا' });
      if (specs.hasPrivateParking === 'yes') cells.push({ label: 'مواقف خاصة', value: specs.parkingCount ? `${specs.parkingCount} موقف` : 'نعم' });
    } else if (typeId === 'apartment') {
      if (specs.unitArea) cells.push({ label: 'المساحة', value: `${Number(specs.unitArea).toLocaleString()} م²` });
      if (specs.floorNumber) cells.push({ label: 'رقم الدور', value: specs.floorNumber });
      if (specs.unitNumber) cells.push({ label: 'رقم الشقة', value: specs.unitNumber });
      if (specs.bedrooms !== '' && specs.bedrooms !== undefined) cells.push({ label: 'غرف النوم', value: specs.bedrooms });
      if (specs.livingRooms !== '' && specs.livingRooms !== undefined) cells.push({ label: 'الصالات', value: specs.livingRooms });
      if (specs.bathrooms !== '' && specs.bathrooms !== undefined) cells.push({ label: 'الحمامات', value: specs.bathrooms });
      if (specs.parkingCount !== '' && specs.parkingCount !== undefined) cells.push({ label: 'المواقف', value: specs.parkingCount });
      if (specs.apartmentCondition) cells.push({ label: 'الحالة', value: specs.apartmentCondition });
      if (specs.rentalStatus) cells.push({ label: 'التأجير', value: specs.rentalStatus === 'rented' ? 'مؤجرة' : 'شاغرة' });
    } else if (typeId === 'shop') {
      if (specs.unitArea) cells.push({ label: 'مساحة المحل', value: `${Number(specs.unitArea).toLocaleString()} م²` });
      if (specs.unitNumber) cells.push({ label: 'رقم المحل', value: specs.unitNumber });
      if (specs.activityType) cells.push({ label: 'النشاط الحالي', value: specs.activityType });
      if (specs.rentalStatus) cells.push({ label: 'الحالة', value: specs.rentalStatus === 'rented' ? 'مؤجر' : 'شاغر' });
    } else if (typeId === 'office') {
      if (specs.unitArea) cells.push({ label: 'مساحة المكتب', value: `${Number(specs.unitArea).toLocaleString()} م²` });
      if (specs.floorNumber) cells.push({ label: 'رقم الدور', value: specs.floorNumber });
      if (specs.unitNumber) cells.push({ label: 'رقم المكتب', value: specs.unitNumber });
      if (specs.rentalStatus) cells.push({ label: 'الحالة', value: specs.rentalStatus === 'rented' ? 'مؤجر' : 'شاغر' });
    } else if (typeCfg.isCustom && Array.isArray(typeCfg.customFields)) {
      typeCfg.customFields.forEach((cf) => {
        const val = specs[cf.key];
        if (val === '' || val === undefined || val === null) return;
        const formatted = cf.type === 'boolean' ? (val === 'yes' ? 'نعم' : 'لا') : String(val);
        cells.push({ label: cf.label, value: formatted });
      });
    }

    if (typeCfg.enableRevenue) {
      const calc = RE.calculatePropertyRevenue(prop);
      const cur = RE.storage.getState().settings?.currency || 'د.ك';
      if (calc.actualMonthly > 0) cells.push({ label: 'الدخل الشهري الفعلي', value: `${calc.actualMonthly.toLocaleString()} ${cur}` });
      if (calc.expectedMonthly > 0) cells.push({ label: 'الدخل الشهري المتوقع', value: `${calc.expectedMonthly.toLocaleString()} ${cur}` });
      if (calc.actualYield !== null && calc.actualAnnual > 0) cells.push({ label: 'العائد السنوي الفعلي', value: `${calc.actualYield}%` });
      if (calc.expectedYield !== null && calc.expectedAnnual > 0) cells.push({ label: 'العائد السنوي المتوقع', value: `${calc.expectedYield}%` });
    }

    return cells;
  }

  function buildA4Html(prop, vis) {
    const { esc, formatDate, getStatusMeta, getPropertyPhotosOrdered } = RE.ui;
    const settings = RE.storage.getState().settings;
    const status = getStatusMeta(prop.status);
    const allPhotos = getPropertyPhotosOrdered(prop);
    const filteredPhotos = Array.isArray(vis.selectedPhotoIds)
      ? allPhotos.filter((p) => vis.selectedPhotoIds.includes(p.id))
      : allPhotos;

    const mainPhoto = filteredPhotos[0]?.url || '';
    const sub1 = filteredPhotos[1]?.url || mainPhoto;
    const sub2 = filteredPhotos[2]?.url || '';

    const logoHtml = settings.logoDataUrl
      ? `<img src="${settings.logoDataUrl}" alt="${esc(settings.companyName)}" />`
      : `<span>${esc((settings.companyName || 'ف').charAt(0))}</span>`;

    const gmaps = RE.adapters.buildGoogleMapsUrl(prop);
    const kfinder = RE.adapters.buildKuwaitFinderUrl(prop);
    const specCells = vis.showSpecs ? getSpecsSummaryCells(prop) : [];
    const displaySize = Number(prop.size || prop.specs?.unitArea || 0);

    // Responsive marketing phone ONLY when direct staff phone or company phone, never exposing internal external source names
    const marketerContact = prop.source?.type === 'direct' && prop.source?.marketerPhone
      ? `${prop.source.marketerName ? prop.source.marketerName + ': ' : ''}${prop.source.marketerPhone}`
      : (settings.phone || '');

    return `
      <div class="a4-sheet">
        <div>
          <!-- Top Brand Header (شركة فيلا العقارية) -->
          <div class="a4-header">
            <div class="a4-brand">
              <div class="a4-logo">${logoHtml}</div>
              <div>
                <h1 class="a4-company-name">${esc(settings.companyName || 'شركة فيلا العقارية')}</h1>
                <div class="a4-company-sub">${esc(settings.companyTagline || 'عرض عقاري معتمد')}</div>
              </div>
            </div>
            <div class="a4-code-box">
              <div class="a4-code-label">كود العقار المرجعي</div>
              <div class="a4-code-val">${esc(prop.code || 'معاينة')}</div>
            </div>
          </div>

          <!-- Hero Title & Price -->
          <div class="a4-hero-banner" style="margin-top:10px;">
            <div>
              <h2 class="a4-prop-title">${esc(prop.typeLabel)} — ${esc(prop.area || 'الكويت')}${prop.governorate ? ` (${esc(prop.governorate)})` : ''}</h2>
              <div class="a4-prop-loc">
                ${vis.showAddress
                  ? esc(prop.locationText || `${prop.governorate || ''} • ${prop.area || ''}${prop.block ? ` • قطعة ${prop.block}` : ''}${prop.plotNumber ? ` • رقم ${prop.plotNumber}` : ''}`)
                  : esc(`${prop.governorate || ''} • ${prop.area || ''}`)}
              </div>
            </div>
            <div class="a4-price-box">
              ${vis.showPrice
                ? `<div class="a4-price-val">${esc(RE.formatOfferPrice(prop))}</div>`
                : `<div class="a4-price-val" style="font-size:14px;">السعر عند التواصل</div>`}
              <span class="a4-status-pill">${esc(status.label)}</span>
            </div>
          </div>

          <!-- Photo Gallery (Show/Hide Controlled) -->
          ${vis.showPhotos ? `
            <div class="a4-gallery" style="margin-top:10px;">
              <div class="a4-main-photo">
                ${mainPhoto
                  ? `<img src="${mainPhoto}" alt="${esc(prop.code)}" />`
                  : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#6b7280;font-weight:700;">لا توجد صور مختارة للعرض</div>`}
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
                         <div style="font-size:11px;font-weight:800;color:var(--brand-primary);">المساحة</div>
                         <div style="font-size:18px;font-weight:800;margin-top:2px;">${displaySize ? `${displaySize.toLocaleString()} م²` : '—'}</div>
                       </div>`}
                </div>
              </div>
            </div>
          ` : ''}

          <!-- Dynamic Specifications Grid -->
          ${vis.showSpecs ? `
            <div class="a4-specs-grid" style="margin-top:10px;">
              <div class="a4-spec-cell"><div class="a4-spec-label">نوع العقار</div><div class="a4-spec-value">${esc(prop.typeLabel)}</div></div>
              <div class="a4-spec-cell"><div class="a4-spec-label">المحافظة</div><div class="a4-spec-value">${esc(prop.governorate || '—')}</div></div>
              <div class="a4-spec-cell"><div class="a4-spec-label">المنطقة</div><div class="a4-spec-value">${esc(prop.area || '—')}</div></div>
              ${vis.showAddress ? `
                <div class="a4-spec-cell"><div class="a4-spec-label">القطعة / الشارع</div><div class="a4-spec-value">${esc([prop.block ? `ق ${prop.block}` : '', prop.street || '', prop.plotNumber ? `رقم ${prop.plotNumber}` : ''].filter(Boolean).join(' • ') || '—')}</div></div>
              ` : ''}
              ${specCells.slice(0, 12).map((c) => `
                <div class="a4-spec-cell"><div class="a4-spec-label">${esc(c.label)}</div><div class="a4-spec-value">${esc(c.value)}</div></div>
              `).join('')}
            </div>
          ` : ''}

          <!-- Notes & Location Map (Internal Source Notes NEVER shown) -->
          <div class="a4-two-col" style="margin-top:10px;">
            ${vis.showNotes ? `
              <div class="a4-box">
                <h3 class="a4-box-title">ملاحظات ومواصفات العرض</h3>
                <p class="a4-desc-text">${esc(prop.notes || prop.siteNotes || 'عقار مميز لدى شركة فيلا العقارية، للمعاينة والتفاصيل يرجى التواصل معنا.')}</p>
              </div>
            ` : `<div class="a4-box"><h3 class="a4-box-title">معلومات العرض</h3><p class="a4-desc-text">عرض عقاري رسمي من ${esc(settings.companyName || 'شركة فيلا العقارية')}.</p></div>`}

            ${vis.showAddress ? `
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
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--brand-primary)" stroke-width="2">
                    <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                  </svg>
                </div>
                <div style="font-size:10px;color:#4b5563;word-break:break-all;">
                  <strong>Google Maps:</strong> <a href="${esc(gmaps)}">${esc(gmaps)}</a><br/>
                  <strong>Kuwait Finder:</strong> <a href="${esc(kfinder)}">${esc(kfinder)}</a>
                </div>
              </div>
            ` : `<div class="a4-box"><h3 class="a4-box-title">المنطقة</h3><p class="a4-desc-text">${esc(prop.governorate || '')} - ${esc(prop.area || '')} (العنوان التفصيلي عند التواصل)</p></div>`}
          </div>
        </div>

        <!-- Footer Contact Info -->
        <div class="a4-footer">
          <div>
            <div class="a4-contact-row">
              ${vis.showMarketerPhone && marketerContact ? `<span>📞 التواصل / المسوق: <span dir="ltr">${esc(marketerContact)}</span></span>` : ''}
              ${vis.showMarketerPhone && settings.whatsapp ? `<span>💬 واتساب: <span dir="ltr">${esc(settings.whatsapp)}</span></span>` : ''}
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
    getSpecsSummaryCells,
    openPreviewModal(propOrId, initialVisibility = null) {
      const prop = typeof propOrId === 'string'
        ? RE.storage.getState().properties.find((p) => p.id === propOrId)
        : propOrId;
      if (!prop) return RE.ui.toast('العقار غير موجود', 'danger');

      const allPhotos = RE.ui.getPropertyPhotosOrdered(prop);
      const vis = {
        showPhotos: initialVisibility?.showPhotos !== undefined ? Boolean(initialVisibility.showPhotos) : true,
        selectedPhotoIds: Array.isArray(initialVisibility?.selectedPhotoIds) ? [...initialVisibility.selectedPhotoIds] : allPhotos.map((p) => p.id),
        showPrice: initialVisibility?.showPrice !== undefined ? Boolean(initialVisibility.showPrice) : true,
        showAddress: initialVisibility?.showAddress !== undefined ? Boolean(initialVisibility.showAddress) : true,
        showMarketerPhone: initialVisibility?.showMarketerPhone !== undefined ? Boolean(initialVisibility.showMarketerPhone) : true,
        showSpecs: initialVisibility?.showSpecs !== undefined ? Boolean(initialVisibility.showSpecs) : true,
        showNotes: initialVisibility?.showNotes !== undefined ? Boolean(initialVisibility.showNotes) : true
      };

      const modal = RE.ui.openModal({
        title: `معاينة وتصدير PDF (A4) — <span class="code-chip">${RE.ui.esc(prop.code || 'مسودة')}</span>`,
        bodyHtml: `
          <div class="pdf-controls-bar" id="pdf-vis-controls">
            <div style="font-size:12.5px;font-weight:800;margin-bottom:8px;color:var(--brand-primary);">التحكم في الخانات الظاهرة داخل ملف PDF (دون حذفها من العقار الأصل):</div>
            <div style="display:flex;flex-wrap:wrap;gap:12px;">
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-photos" ${vis.showPhotos ? 'checked' : ''} /> <span>الصور</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-price" ${vis.showPrice ? 'checked' : ''} /> <span>السعر وطريقة العرض</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-address" ${vis.showAddress ? 'checked' : ''} /> <span>العنوان التفصيلي والخريطة</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-phone" ${vis.showMarketerPhone ? 'checked' : ''} /> <span>رقم المسوق والتواصل</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-specs" ${vis.showSpecs ? 'checked' : ''} /> <span>المواصفات وخصائص الموقع</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-notes" ${vis.showNotes ? 'checked' : ''} /> <span>الملاحظات الإضافية</span></label>
            </div>
            ${allPhotos.length > 1 ? `
              <div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <span style="font-size:12px;font-weight:700;">اختيار صور محددة:</span>
                ${allPhotos.map((ph, idx) => `
                  <label class="pdf-toggle-pill" style="font-size:11.5px;">
                    <input type="checkbox" class="pv-photo-pick" value="${RE.ui.esc(ph.id)}" ${vis.selectedPhotoIds.includes(ph.id) ? 'checked' : ''} />
                    <span>صورة #${idx + 1}</span>
                  </label>
                `).join('')}
              </div>
            ` : ''}
          </div>
          <div class="a4-preview-wrapper" id="a4-live-sheet-container"></div>
        `,
        footerHtml: `
          <span style="margin-left:auto;font-size:12.5px;color:var(--text-secondary);">اختر "حفظ بتنسيق PDF" بمقاس A4 من نافذة الطباعة</span>
          <button type="button" class="btn btn-primary" id="a4-print-trigger">${RE.ui.icon('printer')} تصدير / طباعة PDF (A4)</button>
          <button type="button" class="btn btn-outline" id="a4-close-btn">إغلاق</button>
        `,
        size: 'modal-lg'
      });

      const sheetHost = modal.querySelector('#a4-live-sheet-container');
      const printRoot = document.getElementById('print-a4-root');

      function refreshSheet() {
        const html = buildA4Html(prop, vis);
        sheetHost.innerHTML = html;
        printRoot.innerHTML = html;
      }
      refreshSheet();

      modal.querySelector('#pv-photos').onchange = (e) => { vis.showPhotos = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-price').onchange = (e) => { vis.showPrice = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-address').onchange = (e) => { vis.showAddress = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-phone').onchange = (e) => { vis.showMarketerPhone = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-specs').onchange = (e) => { vis.showSpecs = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-notes').onchange = (e) => { vis.showNotes = e.target.checked; refreshSheet(); };
      modal.querySelectorAll('.pv-photo-pick').forEach((cb) => {
        cb.onchange = () => {
          vis.selectedPhotoIds = Array.from(modal.querySelectorAll('.pv-photo-pick:checked')).map((c) => c.value);
          refreshSheet();
        };
      });

      modal.querySelector('#a4-print-trigger').onclick = () => global.print();
      modal.querySelector('#a4-close-btn').onclick = RE.ui.closeModal;
    }
  };
})(window);
