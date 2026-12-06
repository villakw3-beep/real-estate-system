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

  function deriveDefaultPurpose(prop) {
    if (!prop) return 'للبيع';
    if (prop.status === 'rented') return 'للإيجار';
    const notesStr = `${prop.notes || ''} ${prop.siteNotes || ''}`;
    if (notesStr.includes('للإيجار') || notesStr.includes('للايجار')) return 'للإيجار';
    return 'للبيع';
  }

  function sanitizeFileName(rawName) {
    return String(rawName || 'عرض عقاري')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'عرض عقاري';
  }

  function buildDefaultFileName(prop, purposeLabel) {
    const purpose = purposeLabel || deriveDefaultPurpose(prop);
    const parts = [
      purpose,
      prop?.typeLabel || '',
      prop?.area || prop?.governorate || '',
      prop?.code && prop.code !== 'معاينة' ? prop.code : ''
    ].filter(Boolean);
    return sanitizeFileName(parts.join(' '));
  }

  function imgCorsAttr(url) {
    return /^https?:\/\//i.test(String(url || '')) ? ' crossorigin="anonymous"' : '';
  }

  function buildGalleryHtml(photos, esc) {
    if (!photos.length) return '';
    if (photos.length === 1) {
      return `
        <div class="a4-gallery a4-gallery-1">
          <div class="a4-main-photo"><img src="${photos[0].url}"${imgCorsAttr(photos[0].url)} alt="${esc(photos[0].id)}" /></div>
        </div>
      `;
    }
    if (photos.length === 2) {
      return `
        <div class="a4-gallery a4-gallery-2">
          <div class="a4-main-photo"><img src="${photos[0].url}"${imgCorsAttr(photos[0].url)} alt="${esc(photos[0].id)}" /></div>
          <div class="a4-main-photo"><img src="${photos[1].url}"${imgCorsAttr(photos[1].url)} alt="${esc(photos[1].id)}" /></div>
        </div>
      `;
    }
    return `
      <div class="a4-gallery a4-gallery-3">
        <div class="a4-main-photo"><img src="${photos[0].url}"${imgCorsAttr(photos[0].url)} alt="${esc(photos[0].id)}" /></div>
        <div class="a4-sub-photos">
          <div class="a4-sub-photo"><img src="${photos[1].url}"${imgCorsAttr(photos[1].url)} alt="${esc(photos[1].id)}" /></div>
          <div class="a4-sub-photo"><img src="${photos[2].url}"${imgCorsAttr(photos[2].url)} alt="${esc(photos[2].id)}" /></div>
        </div>
      </div>
    `;
  }

  function buildAllSelectableFields(prop) {
    const fields = [
      { key: 'typeLabel', label: 'نوع العقار', value: prop.typeLabel || '—', group: 'core' },
      { key: 'governorate', label: 'المحافظة', value: prop.governorate || '—', group: 'core' },
      { key: 'area', label: 'المنطقة', value: prop.area || '—', group: 'core' }
    ];
    if (prop.block) fields.push({ key: 'block', label: 'القطعة', value: prop.block, group: 'address' });
    if (prop.avenue) fields.push({ key: 'avenue', label: 'الجادة', value: prop.avenue, group: 'address' });
    if (prop.street) fields.push({ key: 'street', label: 'الشارع', value: prop.street, group: 'address' });
    if (prop.plotNumber) fields.push({ key: 'plotNumber', label: 'رقم العقار / القسيمة', value: prop.plotNumber, group: 'address' });
    if (prop.civilNumber) fields.push({ key: 'civilNumber', label: 'الرقم الآلي', value: prop.civilNumber, group: 'address' });

    const specCells = getSpecsSummaryCells(prop);
    specCells.forEach((c, idx) => {
      fields.push({ key: `spec_${idx}`, label: c.label, value: c.value, group: 'specs' });
    });
    return fields;
  }

  function buildA4Html(prop, vis) {
    const { esc, formatDate, getStatusMeta, getPropertyPhotosOrdered } = RE.ui;
    const settings = RE.storage.getState().settings;
    const status = getStatusMeta(prop.status);
    const allPhotos = getPropertyPhotosOrdered(prop);
    const filteredPhotos = vis.showPhotos
      ? (Array.isArray(vis.selectedPhotoIds)
          ? allPhotos.filter((p) => vis.selectedPhotoIds.includes(p.id))
          : allPhotos)
      : [];

    const logoHtml = settings.logoDataUrl
      ? `<img src="${settings.logoDataUrl}"${imgCorsAttr(settings.logoDataUrl)} alt="${esc(settings.companyName)}" />`
      : `<span>${esc((settings.companyName || 'ف').charAt(0))}</span>`;

    const gmaps = RE.adapters.buildGoogleMapsUrl(prop);
    const kfinder = RE.adapters.buildKuwaitFinderUrl(prop);
    const purpose = vis.purpose || deriveDefaultPurpose(prop);
    const hiddenKeys = vis.hiddenFieldKeys instanceof Set ? vis.hiddenFieldKeys : new Set();

    const allFields = buildAllSelectableFields(prop);
    const visibleCells = allFields.filter((f) => {
      if (hiddenKeys.has(f.key)) return false;
      if (f.group === 'address' && !vis.showAddress) return false;
      if (f.group === 'specs' && !vis.showSpecs) return false;
      return true;
    });

    // Never expose external/partner source names or internal source notes
    const marketerContact = prop.source?.type === 'direct' && prop.source?.marketerPhone
      ? `${prop.source.marketerName ? prop.source.marketerName + ': ' : ''}${prop.source.marketerPhone}`
      : (settings.phone || '');

    return `
      <div class="a4-sheet">
        <div class="a4-body-stack">
          <!-- Top Brand Header (شركة فيلا لأعمال السمسرة العقارية) -->
          <div class="a4-header">
            <div class="a4-brand">
              <div class="a4-logo">${logoHtml}</div>
              <div>
                <h1 class="a4-company-name">${esc(settings.companyName || 'شركة فيلا لأعمال السمسرة العقارية')}</h1>
                <div class="a4-company-sub">${esc(settings.companyTagline || 'عرض عقاري معتمد')}</div>
              </div>
            </div>
            <div class="a4-code-box">
              <div class="a4-code-label">كود العقار المرجعي</div>
              <div class="a4-code-val">${esc(prop.code || 'معاينة')}</div>
            </div>
          </div>

          <!-- Hero Title & Price -->
          <div class="a4-hero-banner">
            <div>
              <span class="a4-purpose-pill">${esc(purpose)}</span>
              <h2 class="a4-prop-title">${esc(prop.typeLabel)} — ${esc(prop.area || 'الكويت')}${prop.governorate ? ` (${esc(prop.governorate)})` : ''}</h2>
              <div class="a4-prop-loc">
                ${vis.showAddress
                  ? esc(prop.locationText || [prop.governorate, prop.area, prop.block ? `قطعة ${prop.block}` : '', prop.avenue ? `جادة ${prop.avenue}` : '', prop.street, prop.plotNumber ? `رقم ${prop.plotNumber}` : ''].filter(Boolean).join(' • '))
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

          <!-- Adaptive Photo Gallery -->
          ${buildGalleryHtml(filteredPhotos, esc)}

          <!-- Dynamic Selectable Specifications & Address Grid -->
          ${visibleCells.length ? `
            <div class="a4-specs-grid">
              ${visibleCells.slice(0, 16).map((c) => `
                <div class="a4-spec-cell"><div class="a4-spec-label">${esc(c.label)}</div><div class="a4-spec-value" ${c.key === 'civilNumber' ? 'dir="ltr"' : ''}>${esc(c.value)}</div></div>
              `).join('')}
            </div>
          ` : ''}

          <!-- Notes & Location Map (Internal Source Notes NEVER shown) -->
          ${(vis.showNotes || vis.showMap) ? `
            <div class="a4-two-col" style="${(!vis.showNotes || !vis.showMap) ? 'grid-template-columns: 1fr;' : ''}">
              ${vis.showNotes ? `
                <div class="a4-box">
                  <h3 class="a4-box-title">الملاحظات والمواصفات العامة</h3>
                  <p class="a4-desc-text">${esc(prop.notes || prop.siteNotes || `عقار مميز لدى ${settings.companyName || 'شركة فيلا لأعمال السمسرة العقارية'}، للمعاينة والتفاصيل يرجى التواصل معنا.`)}</p>
                </div>
              ` : ''}

              ${vis.showMap ? `
                <div class="a4-box a4-map-card">
                  <h3 class="a4-box-title">خريطة الموقع والروابط المباشرة</h3>
                  <div class="a4-map-visual">
                    <div>
                      <div style="font-weight:800;color:var(--brand-primary);font-size:12px;">📍 ${esc(prop.area || '')} - ${esc(prop.governorate || '')}</div>
                      <div style="color:#4b5563;font-size:10.5px;margin-top:3px;">
                        ${prop.lat && prop.lng ? `الإحداثيات: <span style="direction:ltr;display:inline-block;">${prop.lat}, ${prop.lng}</span>` : 'الموقع مسجل في النظام'}
                      </div>
                      ${vis.showAddress && !hiddenKeys.has('civilNumber') && prop.civilNumber ? `<div style="color:#4b5563;font-size:10.5px;">الرقم الآلي: <span dir="ltr">${esc(prop.civilNumber)}</span></div>` : ''}
                    </div>
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--brand-primary)" stroke-width="2">
                      <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                    </svg>
                  </div>
                  <div style="font-size:10px;color:#4b5563;word-break:break-all;">
                    <strong>Google Maps:</strong> <a href="${esc(gmaps)}">${esc(gmaps)}</a><br/>
                    <strong>Kuwait Finder:</strong> <a href="${esc(kfinder)}">${esc(kfinder)}</a>
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}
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

  function getSelfContainedPrintCss(settings, sheetWidth = '210mm', sheetMinHeight = '297mm') {
    const primary = settings?.primaryColor || '#162d4c';
    const accent = settings?.accentColor || '#c59b43';
    return `
      :root { --brand-primary: ${primary}; --brand-accent: ${accent}; }
      @page { size: A4 portrait; margin: 0; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      html, body {
        margin: 0; padding: 0; background: #ffffff; color: #17201c;
        font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif;
        direction: rtl;
      }
      .a4-sheet {
        width: ${sheetWidth}; min-height: ${sheetMinHeight}; height: auto;
        background: #ffffff; color: #17201c; margin: 0 auto; padding: 11mm 13mm;
        display: flex; flex-direction: column; justify-content: space-between; gap: 10px;
        direction: rtl; font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif;
      }
      .a4-body-stack { flex: 1; display: flex; flex-direction: column; gap: 9px; }
      .a4-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 9px; border-bottom: 2.5px solid ${primary}; }
      .a4-brand { display: flex; align-items: center; gap: 12px; }
      .a4-logo { width: 50px; height: 50px; border-radius: 12px; background: ${primary}; color: #ffffff; display: flex; align-items: center; justify-content: center; overflow: hidden; font-weight: 800; font-size: 20px; flex-shrink: 0; }
      .a4-logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .a4-company-name { font-size: 18px; font-weight: 800; color: ${primary}; margin: 0; }
      .a4-company-sub { font-size: 11px; color: #5c6862; margin-top: 2px; }
      .a4-code-box { text-align: left; flex-shrink: 0; }
      .a4-code-label { font-size: 10px; color: #6b7280; font-weight: 700; margin-bottom: 2px; }
      .a4-code-val { font-family: ui-monospace, Consolas, monospace; font-size: 16px; font-weight: 800; color: #ffffff; background: ${primary}; padding: 4px 12px; border-radius: 8px; border-right: 4px solid ${accent}; direction: ltr; display: inline-block; }
      .a4-hero-banner { background: linear-gradient(135deg, #f8f6f0 0%, #f1ede2 100%); border: 1px solid #e2dccb; border-radius: 11px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .a4-purpose-pill { display: inline-block; font-size: 11px; font-weight: 800; padding: 2px 10px; border-radius: 999px; background: ${primary}; color: #ffffff; margin-bottom: 4px; }
      .a4-prop-title { margin: 0; font-size: 15.5px; font-weight: 800; color: #141d19; line-height: 1.35; }
      .a4-prop-loc { font-size: 11.5px; color: #4b5751; margin-top: 2px; }
      .a4-price-box { text-align: left; flex-shrink: 0; }
      .a4-price-val { font-size: 18px; font-weight: 800; color: ${primary}; }
      .a4-status-pill { display: inline-block; font-size: 10.5px; font-weight: 800; padding: 2px 10px; border-radius: 999px; background: ${accent}; color: #151208; margin-top: 3px; }
      .a4-gallery { display: grid; gap: 8px; break-inside: avoid; }
      .a4-gallery-1 { grid-template-columns: 1fr; height: 62mm; }
      .a4-gallery-2 { grid-template-columns: 1fr 1fr; height: 56mm; }
      .a4-gallery-3 { grid-template-columns: 1.85fr 1fr; height: 64mm; }
      .a4-main-photo, .a4-sub-photo { border-radius: 10px; overflow: hidden; border: 1px solid #e2ded3; background: #f3f2ed; height: 100%; min-height: 0; }
      .a4-main-photo img, .a4-sub-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .a4-sub-photos { display: grid; grid-template-rows: 1fr 1fr; gap: 8px; height: 100%; min-height: 0; }
      .a4-specs-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
      .a4-spec-cell { background: #faf9f5; border: 1px solid #e5e1d6; border-radius: 8px; padding: 6px 9px; min-width: 0; break-inside: avoid; }
      .a4-spec-label { font-size: 9.5px; color: #6b7280; font-weight: 700; }
      .a4-spec-value { font-size: 11.5px; font-weight: 800; color: #111827; margin-top: 1px; word-break: break-word; }
      .a4-two-col { display: grid; grid-template-columns: 1.2fr 1fr; gap: 9px; align-items: stretch; break-inside: avoid; }
      .a4-box { border: 1px solid #e5e1d6; border-radius: 10px; padding: 9px 11px; background: #ffffff; min-width: 0; }
      .a4-box-title { font-size: 11.5px; font-weight: 800; color: ${primary}; margin: 0 0 6px; padding-bottom: 4px; border-bottom: 1px solid #eeeae0; }
      .a4-desc-text { font-size: 11px; line-height: 1.6; color: #2d3732; margin: 0; white-space: pre-line; word-break: break-word; }
      .a4-map-card { display: flex; flex-direction: column; gap: 5px; font-size: 10.5px; }
      .a4-map-visual { min-height: 20mm; border-radius: 8px; border: 1px solid #d6d3c7; background: linear-gradient(135deg, #eef4f1 0%, #f7f3e8 100%); display: flex; align-items: center; justify-content: space-between; padding: 7px 11px; }
      .a4-footer { margin-top: auto; border-top: 2px solid ${accent}; padding-top: 8px; display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 10.5px; color: #374151; break-inside: avoid; }
      .a4-contact-row { display: flex; flex-wrap: wrap; gap: 12px; font-weight: 700; }
      a { color: ${primary}; text-decoration: none; }
    `;
  }

  async function waitForImagesAndFonts(docRef) {
    const imgs = Array.from(docRef.querySelectorAll('img'));
    await Promise.all(imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((res) => {
        img.onload = () => res();
        img.onerror = () => res();
        setTimeout(res, 2500);
      });
    }));
    try {
      if (docRef.fonts && docRef.fonts.ready) {
        await Promise.race([docRef.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
      }
    } catch (_) {}
  }

  function svgSourceToPngDataUrl(srcUrl) {
    return new Promise((resolve) => {
      const loader = new Image();
      loader.crossOrigin = 'anonymous';
      loader.onload = () => {
        try {
          const w = loader.naturalWidth || 900;
          const h = loader.naturalHeight || 600;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(loader, 0, 0, w, h);
          resolve(canvas.toDataURL('image/png'));
        } catch (_) {
          resolve(null);
        }
      };
      loader.onerror = () => resolve(null);
      loader.src = srcUrl;
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result || null);
      reader.onerror = () => reject(reader.error || new Error('FileReader error'));
      reader.readAsDataURL(blob);
    });
  }

  async function prepareImagesForCanvas(rootEl) {
    const imgs = Array.from(rootEl.querySelectorAll('img'));
    await Promise.all(imgs.map(async (img) => {
      const src = img.getAttribute('src') || '';
      if (!src) return;
      try {
        if (src.startsWith('data:image/svg+xml')) {
          const pngUrl = await svgSourceToPngDataUrl(src);
          if (pngUrl) img.setAttribute('src', pngUrl);
        } else if (/^(https?:|blob:)/i.test(src)) {
          const resp = await fetch(src, { mode: 'cors' });
          if (!resp.ok) return;
          const blob = await resp.blob();
          if ((blob.type || '').includes('svg') || /\.svg(\?|$)/i.test(src)) {
            const objUrl = URL.createObjectURL(blob);
            try {
              const pngUrl = await svgSourceToPngDataUrl(objUrl);
              if (pngUrl) img.setAttribute('src', pngUrl);
            } finally {
              URL.revokeObjectURL(objUrl);
            }
          } else {
            const dataUrl = await blobToDataUrl(blob);
            if (dataUrl) img.setAttribute('src', dataUrl);
          }
        }
      } catch (_) {}
    }));
  }

  async function printViaIsolatedFrame(sheetHtml, fileName, settings) {
    const { esc } = RE.ui;
    const prevTitle = document.title;
    const cleanName = sanitizeFileName(fileName);
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '-9999px';
    frame.style.bottom = '0';
    frame.style.width = '210mm';
    frame.style.height = '297mm';
    frame.style.border = '0';
    frame.setAttribute('aria-hidden', 'true');
    document.body.appendChild(frame);

    const fDoc = frame.contentDocument || frame.contentWindow.document;
    fDoc.open();
    fDoc.write(`<!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8" />
        <title>${esc(cleanName)}</title>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Tajawal:wght@400;700;800&display=swap" rel="stylesheet" />
        <style>${getSelfContainedPrintCss(settings)}</style>
      </head>
      <body>${sheetHtml}</body>
      </html>`);
    fDoc.close();

    await waitForImagesAndFonts(fDoc);

    document.title = cleanName;
    const cleanup = () => {
      document.title = prevTitle;
      setTimeout(() => frame.remove(), 500);
    };

    try {
      frame.contentWindow.addEventListener('afterprint', cleanup, { once: true });
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(cleanup, 3000);
    } catch (_) {
      document.title = cleanName;
      global.print();
      document.title = prevTitle;
      frame.remove();
    }
  }

  async function downloadDirectPdf(sheetHtml, fileName, settings, btnEl) {
    const cleanName = sanitizeFileName(fileName);
    const { toast } = RE.ui;

    if (!global.html2canvas || !global.jspdf || !global.jspdf.jsPDF) {
      toast('تعذر تحميل محرك تنزيل PDF المباشر حالياً — يمكنك اختيار "حفظ بتنسيق PDF" من نافذة الطباعة', 'warning');
      return printViaIsolatedFrame(sheetHtml, cleanName, settings);
    }

    const origText = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'جاري تجهيز ملف PDF...';
    }

    const sandboxWrap = document.createElement('div');
    sandboxWrap.style.position = 'fixed';
    sandboxWrap.style.left = '-10000px';
    sandboxWrap.style.top = '0';
    sandboxWrap.style.width = '794px';
    sandboxWrap.style.background = '#ffffff';
    sandboxWrap.style.zIndex = '-1';
    sandboxWrap.innerHTML = `<style>${getSelfContainedPrintCss(settings, '794px', '1123px')}</style>${sheetHtml}`;
    document.body.appendChild(sandboxWrap);

    try {
      const sheetEl = sandboxWrap.querySelector('.a4-sheet');
      await prepareImagesForCanvas(sheetEl);
      await waitForImagesAndFonts(document);

      const canvas = await global.html2canvas(sheetEl, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        width: 794,
        windowWidth: 794
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.96);
      const { jsPDF } = global.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

      const pageW = 210;
      const pageH = 297;
      const rawH = (canvas.height * pageW) / canvas.width;

      if (rawH <= pageH) {
        doc.addImage(imgData, 'JPEG', 0, 0, pageW, rawH);
      } else {
        const fittedW = (pageW * pageH) / rawH;
        const offsetX = (pageW - fittedW) / 2;
        doc.addImage(imgData, 'JPEG', offsetX, 0, fittedW, pageH);
      }

      doc.save(`${cleanName}.pdf`);
      toast(`تم تنزيل الملف: ${cleanName}.pdf`, 'success');
    } catch (err) {
      console.error('[PDF Download] Error:', err);
      toast('تعذر إنشاء الملف مباشرة — يتم فتح نافذة الطباعة المرتبة كبديل', 'warning');
      await printViaIsolatedFrame(sheetHtml, cleanName, settings);
    } finally {
      sandboxWrap.remove();
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = origText;
      }
    }
  }

  RE.pdf = {
    prepareImagesForCanvas,
    waitForImagesAndFonts,
    sanitizeFileName,
    getSpecsSummaryCells,
    deriveDefaultPurpose,
    buildDefaultFileName,
    openPreviewModal(propOrId, initialVisibility = null) {
      const state = RE.storage.getState();
      const settings = state.settings || {};
      const prop = typeof propOrId === 'string'
        ? (state.properties || []).find((p) => p.id === propOrId)
        : propOrId;
      if (!prop) return RE.ui.toast('العقار غير موجود', 'danger');

      const allPhotos = RE.ui.getPropertyPhotosOrdered(prop);
      const selectableFields = buildAllSelectableFields(prop);
      const vis = {
        purpose: initialVisibility?.purpose || deriveDefaultPurpose(prop),
        showPhotos: initialVisibility?.showPhotos !== undefined ? Boolean(initialVisibility.showPhotos) : true,
        selectedPhotoIds: Array.isArray(initialVisibility?.selectedPhotoIds) ? [...initialVisibility.selectedPhotoIds] : allPhotos.map((p) => p.id),
        showPrice: initialVisibility?.showPrice !== undefined ? Boolean(initialVisibility.showPrice) : true,
        showAddress: initialVisibility?.showAddress !== undefined ? Boolean(initialVisibility.showAddress) : true,
        showMap: initialVisibility?.showMap !== undefined ? Boolean(initialVisibility.showMap) : true,
        showMarketerPhone: initialVisibility?.showMarketerPhone !== undefined ? Boolean(initialVisibility.showMarketerPhone) : true,
        showSpecs: initialVisibility?.showSpecs !== undefined ? Boolean(initialVisibility.showSpecs) : true,
        showNotes: initialVisibility?.showNotes !== undefined ? Boolean(initialVisibility.showNotes) : true,
        hiddenFieldKeys: new Set(Array.isArray(initialVisibility?.hiddenFieldKeys) ? initialVisibility.hiddenFieldKeys : [])
      };

      let customFileEdited = false;
      let currentFileName = buildDefaultFileName(prop, vis.purpose);

      const modal = RE.ui.openModal({
        title: `معاينة وتصدير PDF (A4) — <span class="code-chip">${RE.ui.esc(prop.code || 'مسودة')}</span>`,
        bodyHtml: `
          <div class="pdf-controls-bar" id="pdf-vis-controls">
            <!-- Purpose & Smart Auto Filename Row -->
            <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid var(--border-color);">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:12.5px;font-weight:800;">صفة العرض:</span>
                <button type="button" class="btn btn-sm ${vis.purpose === 'للبيع' ? 'btn-primary' : 'btn-outline'}" data-pv-purpose="للبيع">للبيع</button>
                <button type="button" class="btn btn-sm ${vis.purpose === 'للإيجار' ? 'btn-primary' : 'btn-outline'}" data-pv-purpose="للإيجار">للإيجار</button>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:260px;max-width:460px;">
                <label for="pv-filename" style="font-size:12px;font-weight:800;white-space:nowrap;">اسم الملف:</label>
                <input id="pv-filename" class="input" style="height:36px;font-size:12.5px;" value="${RE.ui.esc(currentFileName)}" />
                <span style="font-size:12px;color:var(--text-muted);font-weight:700;" dir="ltr">.pdf</span>
              </div>
            </div>

            <!-- Section Visibility Checkboxes -->
            <div style="font-size:12px;font-weight:800;margin-bottom:6px;color:var(--brand-primary);">إظهار أو إخفاء الأقسام الرئيسية (دون حذفها من العقار الأصل):</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-photos" ${vis.showPhotos ? 'checked' : ''} /> <span>الصور</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-price" ${vis.showPrice ? 'checked' : ''} /> <span>السعر وطريقة العرض</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-address" ${vis.showAddress ? 'checked' : ''} /> <span>العنوان التفصيلي</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-map" ${vis.showMap ? 'checked' : ''} /> <span>خريطة الموقع</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-phone" ${vis.showMarketerPhone ? 'checked' : ''} /> <span>رقم المسوق المخصص للتواصل</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-specs" ${vis.showSpecs ? 'checked' : ''} /> <span>المواصفات</span></label>
              <label class="pdf-toggle-pill"><input type="checkbox" id="pv-notes" ${vis.showNotes ? 'checked' : ''} /> <span>الملاحظات العامة</span></label>
            </div>

            ${allPhotos.length ? `
              <div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <span style="font-size:12px;font-weight:800;">اختيار الصور المراد إظهارها (${allPhotos.length}):</span>
                ${allPhotos.map((ph, idx) => `
                  <label class="pdf-toggle-pill" style="font-size:11.5px;">
                    <input type="checkbox" class="pv-photo-pick" value="${RE.ui.esc(ph.id)}" ${vis.selectedPhotoIds.includes(ph.id) ? 'checked' : ''} />
                    <img src="${ph.url}" style="width:24px;height:18px;object-fit:cover;border-radius:4px;" alt="" />
                    <span>صورة #${idx + 1}</span>
                  </label>
                `).join('')}
              </div>
            ` : ''}

            ${selectableFields.length ? `
              <details style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);">
                <summary style="cursor:pointer;font-size:12px;font-weight:800;color:var(--brand-primary);">
                  ⚙️ تخصيص الخانات الفردية المراد إظهارها أو إخفاؤها (${selectableFields.length} خانة)
                </summary>
                <div style="margin-top:8px;display:flex;gap:8px;margin-bottom:8px;">
                  <button type="button" id="pv-fields-all" class="btn btn-outline btn-sm">تحديد الكل</button>
                  <button type="button" id="pv-fields-none" class="btn btn-outline btn-sm">إخفاء الكل</button>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:7px;">
                  ${selectableFields.map((f) => `
                    <label class="pdf-toggle-pill" style="font-size:11.5px;">
                      <input type="checkbox" class="pdf-field-pick" value="${RE.ui.esc(f.key)}" ${!vis.hiddenFieldKeys.has(f.key) ? 'checked' : ''} />
                      <span>${RE.ui.esc(f.label)}</span>
                    </label>
                  `).join('')}
                </div>
              </details>
            ` : ''}
          </div>
          <div class="a4-preview-wrapper" id="a4-live-sheet-container"></div>
        `,
        footerHtml: `
          <span style="margin-left:auto;font-size:12px;color:var(--text-secondary);">التسمية التلقائية: <strong>${RE.ui.esc(currentFileName)}.pdf</strong></span>
          <button type="button" class="btn btn-outline" id="a4-print-btn">${RE.ui.icon('printer')} طباعة</button>
          <button type="button" class="btn btn-primary" id="a4-download-btn">⬇️ تنزيل PDF</button>
          <button type="button" class="btn btn-ghost" id="a4-close-btn">إغلاق</button>
        `,
        size: 'modal-lg'
      });

      const sheetHost = modal.querySelector('#a4-live-sheet-container');
      const printRoot = document.getElementById('print-a4-root');
      const filenameInput = modal.querySelector('#pv-filename');
      let latestSheetHtml = '';

      function refreshSheet() {
        latestSheetHtml = buildA4Html(prop, vis);
        sheetHost.innerHTML = latestSheetHtml;
        printRoot.innerHTML = latestSheetHtml;
      }
      refreshSheet();

      filenameInput.oninput = () => {
        customFileEdited = true;
        currentFileName = sanitizeFileName(filenameInput.value);
      };

      modal.querySelectorAll('[data-pv-purpose]').forEach((btn) => {
        btn.onclick = () => {
          vis.purpose = btn.dataset.pvPurpose;
          modal.querySelectorAll('[data-pv-purpose]').forEach((b) => {
            b.className = `btn btn-sm ${b === btn ? 'btn-primary' : 'btn-outline'}`;
          });
          if (!customFileEdited) {
            currentFileName = buildDefaultFileName(prop, vis.purpose);
            filenameInput.value = currentFileName;
          }
          refreshSheet();
        };
      });

      modal.querySelector('#pv-photos').onchange = (e) => { vis.showPhotos = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-price').onchange = (e) => { vis.showPrice = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-address').onchange = (e) => { vis.showAddress = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-map').onchange = (e) => { vis.showMap = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-phone').onchange = (e) => { vis.showMarketerPhone = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-specs').onchange = (e) => { vis.showSpecs = e.target.checked; refreshSheet(); };
      modal.querySelector('#pv-notes').onchange = (e) => { vis.showNotes = e.target.checked; refreshSheet(); };
      modal.querySelectorAll('.pv-photo-pick').forEach((cb) => {
        cb.onchange = () => {
          vis.selectedPhotoIds = Array.from(modal.querySelectorAll('.pv-photo-pick:checked')).map((c) => c.value);
          refreshSheet();
        };
      });
      modal.querySelectorAll('.pdf-field-pick').forEach((cb) => {
        cb.onchange = () => {
          if (cb.checked) vis.hiddenFieldKeys.delete(cb.value);
          else vis.hiddenFieldKeys.add(cb.value);
          refreshSheet();
        };
      });
      const allBtn = modal.querySelector('#pv-fields-all');
      const noneBtn = modal.querySelector('#pv-fields-none');
      if (allBtn) {
        allBtn.onclick = () => {
          vis.hiddenFieldKeys.clear();
          modal.querySelectorAll('.pdf-field-pick').forEach((cb) => { cb.checked = true; });
          refreshSheet();
        };
      }
      if (noneBtn) {
        noneBtn.onclick = () => {
          selectableFields.forEach((f) => vis.hiddenFieldKeys.add(f.key));
          modal.querySelectorAll('.pdf-field-pick').forEach((cb) => { cb.checked = false; });
          refreshSheet();
        };
      }

      modal.querySelector('#a4-print-btn').onclick = () => {
        printViaIsolatedFrame(latestSheetHtml, currentFileName, settings);
      };

      const dlBtn = modal.querySelector('#a4-download-btn');
      dlBtn.onclick = () => {
        downloadDirectPdf(latestSheetHtml, currentFileName, settings, dlBtn);
      };

      modal.querySelector('#a4-close-btn').onclick = RE.ui.closeModal;
    }
  };
})(window);
