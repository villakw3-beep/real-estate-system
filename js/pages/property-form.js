(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  RE.pages['property-form'] = {
    title: 'إضافة عقار',
    subtitle: 'تسجيل عقار جديد بترقيم تلقائي ومواصفات الموقع وبيانات المكتب',
    render(container, params = {}) {
      const state = RE.storage.getState();
      const { esc, toast, icon } = RE.ui;
      const types = (state.propertyTypes || []).filter((t) => t.active !== false);
      const editProp = params.editId ? state.properties.find((p) => p.id === params.editId) : null;

      let photos = editProp ? [...(editProp.photos || [])] : [];
      let mainPhotoId = editProp ? (editProp.mainPhotoId || photos[0] || '') : '';
      let attachments = editProp ? JSON.parse(JSON.stringify(editProp.attachments || [])) : [];
      let dragSrcIndex = null;

      const initialTypeId = editProp ? editProp.typeId : (types[0]?.id || 'land');
      const initialCode = editProp ? editProp.code : RE.numbering.previewNextCode(initialTypeId).code;

      const govKeys = Object.keys(RE.GOVERNORATES);
      const initialGov = editProp && govKeys.includes(editProp.governorate) ? editProp.governorate : govKeys[0];
      const initialAreas = RE.GOVERNORATES[initialGov] || [];
      const initialArea = editProp?.area || initialAreas[0] || '';

      let selectedSitePosition = editProp?.sitePosition || RE.SITE_POSITIONS[0];
      const selectedOrientations = new Set(Array.isArray(editProp?.orientations) ? editProp.orientations : []);
      let currentLat = editProp?.lat || '';
      let currentLng = editProp?.lng || '';
      let lastAutoGmapsUrl = '';

      const partnerOffices = (state.partners || []).map((p) => ({
        name: p.officeName,
        phone: p.phone || p.whatsapp || ''
      }));
      const myOfficeName = state.settings?.companyName || '';
      const myOfficePhone = state.settings?.phone || '';
      const allOfficeOptions = [
        ...(myOfficeName ? [{ name: myOfficeName, phone: myOfficePhone }] : []),
        ...partnerOffices
      ];

      container.innerHTML = `
        <form id="property-form" novalidate>
          <!-- Card 1: Basic Info & Source Office -->
          <div class="pf-section-card">
            <div class="pf-section-header">
              <div style="display:flex;align-items:center;gap:8px;">
                ${icon(editProp ? 'edit' : 'plus-square')}
                <span>${editProp ? `تعديل بيانات العقار (${esc(editProp.code)})` : 'بيانات العقار الأساسية والمكتب المدرج'}</span>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span style="font-size:12.5px;opacity:0.9;">كود العقار التلقائي:</span>
                <span id="live-code-preview" class="code-chip" style="background:#fff;color:var(--brand-primary);">${esc(initialCode)}</span>
              </div>
            </div>
            <div class="pf-section-body">
              <div class="form-grid">
                <div class="field col-3">
                  <label>نوع العقار <span class="req">*</span></label>
                  <select id="pf-type" class="select" ${editProp ? 'disabled' : ''}>
                    ${types.map((t) => `<option value="${esc(t.id)}" ${t.id === initialTypeId ? 'selected' : ''}>${esc(t.label)} (${esc(t.prefix)})</option>`).join('')}
                  </select>
                </div>

                <div class="field col-3">
                  <label>حالة العقار <span class="req">*</span></label>
                  <select id="pf-status" class="select">
                    ${RE.PROPERTY_STATUSES.map((s) => `<option value="${esc(s.id)}" ${(editProp?.status || 'available') === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                  </select>
                </div>

                <div class="field col-3">
                  <label>السعر (${esc(state.settings.currency)}) <span class="req">*</span></label>
                  <input id="pf-price" type="number" min="0" step="any" class="input" placeholder="مثال: 650000" value="${editProp?.price !== undefined ? esc(editProp.price) : ''}" required />
                  <div class="field-error-msg hidden" id="err-price">السعر إلزامي ولا يمكن حفظ العقار بدونه</div>
                </div>

                <div class="field col-3">
                  <label>تاريخ انتهاء العرض</label>
                  <input id="pf-expiry" type="date" class="input" value="${esc(editProp?.expiryDate || '')}" />
                </div>

                <div class="field col-5" style="grid-column: span 5;">
                  <label>اسم المكتب <span class="req">*</span></label>
                  <input id="pf-office-name" class="input" list="pf-offices-list" placeholder="مثال: ${esc(myOfficeName || 'دار النخبة العقارية')} (إلزامي)" value="${esc(editProp?.sourceOfficeName || '')}" required />
                  <datalist id="pf-offices-list">
                    ${allOfficeOptions.map((o) => `<option value="${esc(o.name)}"></option>`).join('')}
                  </datalist>
                  <div class="field-error-msg hidden" id="err-office-name">اسم المكتب إلزامي ولا يمكن حفظ العقار بدونه</div>
                </div>

                <div class="field col-4">
                  <label>رقم المكتب <span class="req">*</span></label>
                  <input id="pf-office-phone" class="input" dir="ltr" placeholder="مثال: 99887766 (إلزامي)" value="${esc(editProp?.sourceOfficePhone || '')}" required />
                  <div class="field-error-msg hidden" id="err-office-phone">رقم المكتب إلزامي ولا يمكن حفظ العقار بدونه</div>
                </div>

                <div class="field col-3" style="justify-content:flex-end;">
                  <button type="button" id="btn-fill-my-office" class="btn btn-outline" style="height:43px;">تعبئة بيانات مكتبي تلقائياً</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Card 2: Location & Address (Reference Layout) -->
          <div class="pf-section-card">
            <div class="pf-section-header">
              <div style="display:flex;align-items:center;gap:8px;">
                ${icon('map')}
                <span>بيانات الموقع والعنوان</span>
              </div>
            </div>
            <div class="pf-section-body">
              <div class="pf-loc-layout">
                <!-- Right Side: Address Fields -->
                <div class="pf-address-grid">
                  <div class="field">
                    <label>المحافظة <span class="req">*</span></label>
                    <select id="pf-gov" class="select">
                      ${govKeys.map((g) => `<option value="${esc(g)}" ${g === initialGov ? 'selected' : ''}>${esc(g)}</option>`).join('')}
                    </select>
                  </div>

                  <div class="field">
                    <label>المنطقة <span class="req">*</span></label>
                    <select id="pf-area" class="select"></select>
                    <div class="field-error-msg hidden" id="err-area">المنطقة إلزامية</div>
                  </div>

                  <div class="field">
                    <label>القطعة <span class="req">*</span></label>
                    <input id="pf-block" class="input" placeholder="مثال: 3" value="${esc(editProp?.block || '')}" required />
                    <div class="field-error-msg hidden" id="err-block">رقم القطعة إلزامي ولا يمكن حفظ العقار بدونه</div>
                  </div>

                  <div class="field">
                    <label>الشارع</label>
                    <input id="pf-street" class="input" placeholder="اسم أو رقم الشارع" value="${esc(editProp?.street || '')}" />
                  </div>

                  <div class="field">
                    <label>الجادة</label>
                    <input id="pf-avenue" class="input" placeholder="اختياري" value="${esc(editProp?.avenue || '')}" />
                  </div>

                  <div class="field">
                    <label>رقم القسيمة / المنزل / العمارة <span class="req">*</span></label>
                    <input id="pf-plot" class="input" placeholder="مثال: 149 (إلزامي)" value="${esc(editProp?.plotNumber || '')}" required />
                    <div class="field-error-msg hidden" id="err-plot">رقم القسيمة إلزامي ولا يمكن حفظ العقار بدونه</div>
                  </div>

                  <div class="field" style="grid-column: 1 / -1;">
                    <label>الرقم الآلي (8 أرقام)</label>
                    <input id="pf-civil" class="input" dir="ltr" maxlength="8" placeholder="أدخل الرقم الآلي المكون من 8 أرقام" value="${esc(editProp?.civilNumber || '')}" />
                    <div class="field-error-msg hidden" id="err-civil">الرقم الآلي يجب أن يتكون من 8 أرقام</div>
                  </div>
                </div>

                <!-- Left Side: Interactive Map Tools Panel -->
                <div class="pf-map-panel">
                  <div class="pf-map-inputs-grid">
                    <div class="pf-map-col">
                      <label>رابط قوقل ماب أو الإحداثيات (اختياري)</label>
                      <input id="pf-gmaps" class="input" dir="ltr" placeholder="https://maps.google.com/... 29.335, 48.067" value="${esc(editProp?.googleMapsUrl || '')}" />
                      <button type="button" id="btn-autofill-center" class="pf-map-btn-white">
                        <span>📍</span>
                        <span id="autofill-area-text">تعبئة إحداثيات مركز (${esc(initialArea)}) تلقائياً</span>
                      </button>
                      <button type="button" id="btn-open-gmaps" class="pf-map-btn-soft">
                        <span>📍</span>
                        <span>تحديد على قوقل ماب</span>
                      </button>
                    </div>

                    <div class="pf-map-col">
                      <label>رابط كويت فايندر أو الإحداثيات (اختياري)</label>
                      <input id="pf-kfinder" class="input" dir="ltr" placeholder="رابط كويت فايندر أو 29.286075, 47.876778" value="${esc(editProp?.kuwaitFinderUrl || '')}" />
                      <button type="button" id="btn-open-paci" class="pf-map-btn-soft">
                        <span>📍</span>
                        <span>تحديد على كويت فايندر (PACI)</span>
                      </button>
                    </div>
                  </div>

                  <div class="pf-loc-summary-bar">
                    <div style="display:flex;align-items:center;gap:10px;">
                      <span class="pf-loc-pin-badge">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                      </span>
                      <strong id="pf-live-loc-summary" style="font-size:14px;">${esc(initialGov)} - ${esc(initialArea)}</strong>
                    </div>
                    <button type="button" id="btn-share-loc-wa" class="btn btn-primary btn-sm">
                      <span>💬</span>
                      <span>مشاركة عبر الواتساب</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Row 3: Split Section (Site Position on Right + Land Specs on Left) -->
          <div class="pf-split-row">
            <!-- Site Position Card -->
            <div class="pf-section-card">
              <div class="pf-section-header">
                <span>الموقع <span style="color:#fca5a5;">*</span></span>
              </div>
              <div class="pf-section-body">
                <div>
                  <div id="pf-site-positions" class="pf-radio-grid">
                    ${RE.SITE_POSITIONS.map((pos) => `
                      <button type="button" class="pf-radio-pill ${selectedSitePosition === pos ? 'active' : ''}" data-site-pos="${esc(pos)}">
                        <span>${esc(pos)}</span>
                        <span class="radio-dot"></span>
                      </button>
                    `).join('')}
                  </div>
                  <div class="field-error-msg hidden" id="err-site-pos" style="margin-top:6px;">يرجى اختيار موقع العقار</div>
                </div>

                <div class="field">
                  <label>تفاصيل الموقع</label>
                  <input id="pf-location-details" class="input" placeholder="أضف وصفاً تفصيلياً للموقع عند الحاجة..." value="${esc(editProp?.locationDetails || editProp?.locationText || '')}" />
                </div>
              </div>
            </div>

            <!-- Land Details Card -->
            <div class="pf-section-card">
              <div class="pf-section-header">
                <span>بيانات الأرض</span>
              </div>
              <div class="pf-section-body">
                <div class="pf-address-grid">
                  <div class="field">
                    <label>مساحة الأرض (م²) <span class="req">*</span></label>
                    <input id="pf-size" type="number" min="1" step="any" class="input" placeholder="600" value="${esc(editProp?.size || '')}" required />
                    <div class="field-error-msg hidden" id="err-size">مساحة الأرض إلزامية ولا يمكن حفظ العقار بدونها</div>
                  </div>

                  <div class="field">
                    <label>طول الواجهة (م)</label>
                    <input id="pf-frontage" type="number" min="0" step="any" class="input" placeholder="20" value="${esc(editProp?.frontageLength || '')}" />
                  </div>

                  <div class="field">
                    <label>العمق (م)</label>
                    <input id="pf-depth" type="number" min="0" step="any" class="input" placeholder="30" value="${esc(editProp?.depth || '')}" />
                  </div>

                  <div class="field">
                    <label>الارتداد (م)</label>
                    <input id="pf-setback" type="number" min="0" step="any" class="input" placeholder="5" value="${esc(editProp?.setback || '')}" />
                  </div>
                </div>

                <div class="field">
                  <label>واجهة الأرض <span style="font-size:11.5px;color:var(--text-muted);font-weight:600;">(اختياري)</span></label>
                  <div id="pf-orientations" class="pf-dir-grid">
                    ${RE.LAND_ORIENTATIONS.map((dir) => `
                      <button type="button" class="pf-dir-pill ${selectedOrientations.has(dir) ? 'active' : ''}" data-dir="${esc(dir)}">${esc(dir)}</button>
                    `).join('')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Card 5: Description, Notes, Photos & Attachments -->
          <div class="pf-section-card">
            <div class="pf-section-header">
              <span>📷 الوصف التفصيلي وصور العقار والمرفقات</span>
              <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;" id="photo-count-badge">0 صورة</span>
            </div>
            <div class="pf-section-body">
              <div class="form-grid">
                <div class="field col-12">
                  <label>الوصف التفصيلي للعقار</label>
                  <textarea id="pf-desc" class="textarea" placeholder="أدخل مواصفات العقار، الأدوار، التشطيب، الدخل الشهري...">${esc(editProp?.description || '')}</textarea>
                </div>

                <div class="field col-12">
                  <label>ملاحظات داخلية (لا تظهر في PDF العميل)</label>
                  <textarea id="pf-notes" class="textarea" style="min-height:66px;" placeholder="معلومات المالك، شروط المعاينة، العمولة...">${esc(editProp?.notes || '')}</textarea>
                </div>
              </div>

              <!-- Unlimited Photos & Drag-Drop Reorder -->
              <div style="margin-top:20px;padding-top:18px;border-top:1px solid var(--border-color);">
                <div id="photo-dropzone" class="dropzone">
                  <input id="photo-file-input" type="file" accept="image/*" multiple class="hidden" />
                  <div style="font-weight:800;font-size:15px;">اسحب الصور وأفلتها هنا أو انقر لاختيار الصور</div>
                  <div style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">يمكنك رفع عدد غير محدود من الصور وتحديد الصورة الرئيسية وإعادة الترتيب بالسحب والإفلات</div>
                </div>
                <div id="photo-sortable-grid" class="photo-sortable-grid"></div>
              </div>

              <!-- Attachments -->
              <div style="margin-top:20px;padding-top:18px;border-top:1px solid var(--border-color);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                  <h4 style="margin:0;font-size:15px;">📎 المرفقات والمستندات (وثيقة، مخطط، رخصة)</h4>
                  <button type="button" id="add-attach-btn" class="btn btn-outline btn-sm">+ رفع مرفقات</button>
                  <input id="attach-file-input" type="file" multiple class="hidden" />
                </div>
                <div id="attach-list" style="display:flex;flex-wrap:wrap;gap:8px;"></div>
              </div>
            </div>

            <div class="card-header" style="border-top:1px solid var(--border-color);border-bottom:none;background:var(--bg-surface-2);justify-content:flex-end;">
              <button type="button" id="pf-cancel" class="btn btn-outline">إلغاء</button>
              <button type="submit" class="btn btn-primary btn-lg">${editProp ? 'حفظ التعديلات' : 'حفظ وإضافة العقار'}</button>
            </div>
          </div>
        </form>
      `;

      // Element References
      const typeEl = container.querySelector('#pf-type');
      const codePreview = container.querySelector('#live-code-preview');
      const priceEl = container.querySelector('#pf-price');
      const officeNameEl = container.querySelector('#pf-office-name');
      const officePhoneEl = container.querySelector('#pf-office-phone');
      const govEl = container.querySelector('#pf-gov');
      const areaEl = container.querySelector('#pf-area');
      const blockEl = container.querySelector('#pf-block');
      const streetEl = container.querySelector('#pf-street');
      const avenueEl = container.querySelector('#pf-avenue');
      const plotEl = container.querySelector('#pf-plot');
      const civilEl = container.querySelector('#pf-civil');
      const gmapsEl = container.querySelector('#pf-gmaps');
      const kfinderEl = container.querySelector('#pf-kfinder');
      const sizeEl = container.querySelector('#pf-size');
      const autofillAreaText = container.querySelector('#autofill-area-text');
      const locSummaryEl = container.querySelector('#pf-live-loc-summary');

      function populateAreasSelect(selectedArea) {
        const list = [...(RE.GOVERNORATES[govEl.value] || [])];
        if (selectedArea && !list.includes(selectedArea)) {
          list.unshift(selectedArea);
        }
        areaEl.innerHTML = list.map((a) => `<option value="${esc(a)}" ${a === selectedArea ? 'selected' : ''}>${esc(a)}</option>`).join('');
        updateLocationSummary();
      }

      function updateLocationSummary() {
        const gov = govEl.value;
        const area = areaEl.value || '';
        const blk = blockEl.value.trim();
        const plt = plotEl.value.trim();
        if (autofillAreaText) {
          autofillAreaText.textContent = `تعبئة إحداثيات مركز (${area || gov}) تلقائياً`;
        }
        const parts = [`${gov}${area ? ' - ' + area : ''}`];
        if (blk) parts.push(`ق ${blk}`);
        if (plt) parts.push(`قسيمة ${plt}`);
        locSummaryEl.textContent = parts.join(' • ');
      }

      populateAreasSelect(initialArea);
      govEl.onchange = () => {
        const nextList = RE.GOVERNORATES[govEl.value] || [];
        populateAreasSelect(nextList[0] || '');
      };
      areaEl.onchange = updateLocationSummary;

      if (!editProp) {
        typeEl.onchange = () => {
          codePreview.textContent = RE.numbering.previewNextCode(typeEl.value).code;
        };
      }

      // Office Autofill & Match
      container.querySelector('#btn-fill-my-office').onclick = () => {
        officeNameEl.value = myOfficeName;
        officePhoneEl.value = myOfficePhone;
        validateField(officeNameEl, container.querySelector('#err-office-name'), Boolean(officeNameEl.value.trim()));
        validateField(officePhoneEl, container.querySelector('#err-office-phone'), Boolean(officePhoneEl.value.trim()));
      };
      officeNameEl.addEventListener('change', () => {
        const match = allOfficeOptions.find((o) => o.name === officeNameEl.value.trim());
        if (match && match.phone && !officePhoneEl.value.trim()) {
          officePhoneEl.value = match.phone;
          validateField(officePhoneEl, container.querySelector('#err-office-phone'), true);
        }
      });

      // Map Coordinate Handlers
      function syncCoordsFromInputs(inputEl) {
        const coords = RE.adapters.parseCoordinates(inputEl.value, inputEl.value);
        if (coords) {
          currentLat = coords.lat;
          currentLng = coords.lng;
          toast(`تم التقاط الإحداثيات (${coords.lat}, ${coords.lng})`, 'info');
        }
      }
      gmapsEl.addEventListener('change', () => syncCoordsFromInputs(gmapsEl));
      kfinderEl.addEventListener('change', () => syncCoordsFromInputs(kfinderEl));

      container.querySelector('#btn-autofill-center').onclick = () => {
        const area = areaEl.value || govEl.value;
        const coords = RE.getAreaCoords(govEl.value, area);
        currentLat = coords.lat;
        currentLng = coords.lng;
        const autoUrl = `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;
        if (!gmapsEl.value.trim() || gmapsEl.value.trim() === lastAutoGmapsUrl) {
          gmapsEl.value = autoUrl;
          lastAutoGmapsUrl = autoUrl;
        }
        toast(`تمت تعبئة إحداثيات مركز (${area}) تلقائياً`, 'success');
      };

      container.querySelector('#btn-open-gmaps').onclick = () => {
        const url = RE.adapters.buildGoogleMapsUrl({
          googleMapsUrl: gmapsEl.value.trim(),
          lat: currentLat,
          lng: currentLng,
          governorate: govEl.value,
          area: areaEl.value,
          block: blockEl.value.trim(),
          street: streetEl.value.trim()
        });
        global.open(url, '_blank', 'noopener');
      };

      container.querySelector('#btn-open-paci').onclick = () => {
        const url = RE.adapters.buildKuwaitFinderUrl({
          kuwaitFinderUrl: kfinderEl.value.trim(),
          civilNumber: civilEl.value.trim(),
          lat: currentLat,
          lng: currentLng
        });
        global.open(url, '_blank', 'noopener');
      };

      container.querySelector('#btn-share-loc-wa').onclick = () => {
        const mapUrl = RE.adapters.buildGoogleMapsUrl({
          googleMapsUrl: gmapsEl.value.trim(),
          lat: currentLat,
          lng: currentLng,
          governorate: govEl.value,
          area: areaEl.value,
          block: blockEl.value.trim(),
          street: streetEl.value.trim()
        });
        const lines = [
          `📍 *موقع العقار (${codePreview.textContent}):*`,
          `${govEl.value} - ${areaEl.value}${blockEl.value.trim() ? ` | قطعة ${blockEl.value.trim()}` : ''}${plotEl.value.trim() ? ` | قسيمة ${plotEl.value.trim()}` : ''}`,
          civilEl.value.trim() ? `الرقم الآلي: ${civilEl.value.trim()}` : '',
          `رابط الموقع: ${mapUrl}`
        ].filter(Boolean).join('\n');
        global.open(`https://wa.me/?text=${encodeURIComponent(lines)}`, '_blank', 'noopener');
      };

      // Site Position Radio Pills
      container.querySelectorAll('#pf-site-positions .pf-radio-pill').forEach((btn) => {
        btn.onclick = () => {
          selectedSitePosition = btn.dataset.sitePos;
          container.querySelectorAll('#pf-site-positions .pf-radio-pill').forEach((b) => {
            b.classList.toggle('active', b === btn);
          });
          container.querySelector('#err-site-pos').classList.add('hidden');
        };
      });

      // Land Orientations Multi-Select Pills
      container.querySelectorAll('#pf-orientations .pf-dir-pill').forEach((btn) => {
        btn.onclick = () => {
          const dir = btn.dataset.dir;
          if (selectedOrientations.has(dir)) {
            selectedOrientations.delete(dir);
            btn.classList.remove('active');
          } else {
            selectedOrientations.add(dir);
            btn.classList.add('active');
          }
        };
      });

      // Live Validation Helpers
      function validateField(inputEl, errEl, isValid) {
        if (inputEl) inputEl.classList.toggle('input-invalid', !isValid);
        if (errEl) errEl.classList.toggle('hidden', isValid);
        return isValid;
      }

      const requiredBindings = [
        { el: blockEl, err: container.querySelector('#err-block'), check: () => Boolean(blockEl.value.trim()), updateLoc: true },
        { el: plotEl, err: container.querySelector('#err-plot'), check: () => Boolean(plotEl.value.trim()), updateLoc: true },
        { el: sizeEl, err: container.querySelector('#err-size'), check: () => Number(sizeEl.value) > 0 },
        { el: priceEl, err: container.querySelector('#err-price'), check: () => priceEl.value !== '' && !Number.isNaN(Number(priceEl.value)) && Number(priceEl.value) >= 0 },
        { el: officeNameEl, err: container.querySelector('#err-office-name'), check: () => Boolean(officeNameEl.value.trim()) },
        { el: officePhoneEl, err: container.querySelector('#err-office-phone'), check: () => Boolean(officePhoneEl.value.trim()) }
      ];

      requiredBindings.forEach((b) => {
        b.el.addEventListener('blur', () => validateField(b.el, b.err, b.check()));
        b.el.addEventListener('input', () => {
          if (b.updateLoc) updateLocationSummary();
          if (b.el.classList.contains('input-invalid')) validateField(b.el, b.err, b.check());
        });
      });

      const errCivilEl = container.querySelector('#err-civil');
      civilEl.addEventListener('input', () => {
        const val = civilEl.value.trim();
        validateField(civilEl, errCivilEl, !val || /^\d{8}$/.test(val));
      });

      // Photo Gallery Manager
      const photoGrid = container.querySelector('#photo-sortable-grid');
      const photoBadge = container.querySelector('#photo-count-badge');
      const photoDropzone = container.querySelector('#photo-dropzone');
      const photoInput = container.querySelector('#photo-file-input');

      function renderPhotoTiles() {
        photoBadge.textContent = `${photos.length} صورة`;
        if (!photos.length) {
          photoGrid.innerHTML = '';
          return;
        }
        if (!mainPhotoId || !photos.includes(mainPhotoId)) {
          mainPhotoId = photos[0];
        }
        photoGrid.innerHTML = photos.map((id, idx) => {
          const url = RE.ui.getPhotoUrl(id);
          const isMain = id === mainPhotoId;
          return `
            <div class="photo-tile ${isMain ? 'is-main' : ''}" draggable="true" data-idx="${idx}" data-id="${id}">
              <img src="${url}" alt="صورة ${idx + 1}" />
              <div class="photo-tile-overlay">
                <div class="photo-tile-actions">
                  <button type="button" class="mini-pill-btn ${isMain ? 'main-active' : ''}" data-set-main="${id}">${isMain ? '★ رئيسية' : 'تعيين رئيسية'}</button>
                  <button type="button" class="mini-pill-btn danger" data-remove-photo="${id}">✕</button>
                </div>
                <span style="color:#fff;font-size:11px;font-weight:700;">#${idx + 1} (اسحب للترتيب)</span>
              </div>
            </div>
          `;
        }).join('');

        photoGrid.querySelectorAll('[data-set-main]').forEach((btn) => {
          btn.onclick = (e) => {
            e.stopPropagation();
            mainPhotoId = btn.dataset.setMain;
            renderPhotoTiles();
          };
        });

        photoGrid.querySelectorAll('[data-remove-photo]').forEach((btn) => {
          btn.onclick = (e) => {
            e.stopPropagation();
            const id = btn.dataset.removePhoto;
            photos = photos.filter((x) => x !== id);
            if (mainPhotoId === id) mainPhotoId = photos[0] || '';
            renderPhotoTiles();
          };
        });

        photoGrid.querySelectorAll('.photo-tile').forEach((tile) => {
          tile.addEventListener('dragstart', (e) => {
            dragSrcIndex = Number(tile.dataset.idx);
            tile.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
          });
          tile.addEventListener('dragend', () => tile.classList.remove('dragging'));
          tile.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
          });
          tile.addEventListener('drop', (e) => {
            e.preventDefault();
            const targetIdx = Number(tile.dataset.idx);
            if (dragSrcIndex === null || dragSrcIndex === targetIdx) return;
            const moved = photos.splice(dragSrcIndex, 1)[0];
            photos.splice(targetIdx, 0, moved);
            dragSrcIndex = null;
            renderPhotoTiles();
          });
        });
      }

      async function handlePhotoFiles(fileList) {
        const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
        if (!files.length) return;
        for (const f of files) {
          const dataUrl = await readFileAsDataUrl(f);
          const rec = await RE.storage.saveMedia({ dataUrl, name: f.name, mime: f.type, size: f.size });
          photos.push(rec.id);
          if (!mainPhotoId) mainPhotoId = rec.id;
        }
        renderPhotoTiles();
        toast(`تم رفع ${files.length} صورة بنجاح`, 'success');
      }

      photoDropzone.onclick = () => photoInput.click();
      photoInput.onchange = (e) => handlePhotoFiles(e.target.files);
      photoDropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        photoDropzone.classList.add('dragover');
      });
      photoDropzone.addEventListener('dragleave', () => photoDropzone.classList.remove('dragover'));
      photoDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        photoDropzone.classList.remove('dragover');
        handlePhotoFiles(e.dataTransfer.files);
      });
      renderPhotoTiles();

      // Attachments Manager
      const attachList = container.querySelector('#attach-list');
      const attachInput = container.querySelector('#attach-file-input');
      container.querySelector('#add-attach-btn').onclick = () => attachInput.click();

      function renderAttachments() {
        if (!attachments.length) {
          attachList.innerHTML = '<span style="font-size:12.5px;color:var(--text-muted);">لا توجد مرفقات مضافة بعد</span>';
          return;
        }
        attachList.innerHTML = attachments.map((a) => `
          <span class="badge badge-neutral" style="padding:6px 10px;">
            📎 ${esc(a.name)}
            <button type="button" data-del-att="${esc(a.id)}" style="background:none;border:none;color:var(--status-danger);cursor:pointer;font-weight:800;margin-right:4px;">✕</button>
          </span>
        `).join('');
        attachList.querySelectorAll('[data-del-att]').forEach((b) => {
          b.onclick = () => {
            attachments = attachments.filter((x) => x.id !== b.dataset.delAtt);
            renderAttachments();
          };
        });
      }

      attachInput.onchange = async (e) => {
        const files = Array.from(e.target.files || []);
        for (const f of files) {
          const dataUrl = await readFileAsDataUrl(f);
          const rec = await RE.storage.saveMedia({ dataUrl, name: f.name, mime: f.type, size: f.size });
          attachments.push({ id: rec.id, name: f.name, mime: f.type, size: f.size });
        }
        renderAttachments();
        if (files.length) toast(`تم إرفاق ${files.length} ملف`, 'success');
      };
      renderAttachments();

      container.querySelector('#pf-cancel').onclick = () => RE.router.go('properties');

      // Submit Form with Complete Mandatory Validation
      container.querySelector('#property-form').onsubmit = (e) => {
        e.preventDefault();

        let firstInvalid = null;
        requiredBindings.forEach((b) => {
          const ok = validateField(b.el, b.err, b.check());
          if (!ok && !firstInvalid) firstInvalid = b.el;
        });

        const area = areaEl.value.trim();
        const areaOk = validateField(areaEl, container.querySelector('#err-area'), Boolean(area));
        if (!areaOk && !firstInvalid) firstInvalid = areaEl;

        const siteOk = Boolean(selectedSitePosition);
        container.querySelector('#err-site-pos').classList.toggle('hidden', siteOk);
        if (!siteOk && !firstInvalid) firstInvalid = container.querySelector('#pf-site-positions');

        const civilVal = civilEl.value.trim();
        const civilOk = validateField(civilEl, errCivilEl, !civilVal || /^\d{8}$/.test(civilVal));
        if (!civilOk && !firstInvalid) firstInvalid = civilEl;

        if (firstInvalid) {
          firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (typeof firstInvalid.focus === 'function') firstInvalid.focus();
          return toast('يرجى استكمال كافة الحقول الإلزامية المشار إليها بعلامة *', 'warning');
        }

        const typeId = typeEl.value;
        const typeCfg = RE.numbering.getTypeConfig(typeId);
        const size = Number(sizeEl.value);
        const price = Number(priceEl.value);
        const frontageLength = container.querySelector('#pf-frontage').value ? Number(container.querySelector('#pf-frontage').value) : '';
        const depth = container.querySelector('#pf-depth').value ? Number(container.querySelector('#pf-depth').value) : '';
        const setback = container.querySelector('#pf-setback').value ? Number(container.querySelector('#pf-setback').value) : '';
        const locationDetails = container.querySelector('#pf-location-details').value.trim();
        const locationText = locationDetails ? `${selectedSitePosition} - ${locationDetails}` : selectedSitePosition;

        const parsedFromGmaps = RE.adapters.parseCoordinates('', gmapsEl.value);
        const parsedFromKfinder = RE.adapters.parseCoordinates('', kfinderEl.value);
        const parsedCoords = parsedFromGmaps || parsedFromKfinder;
        const lat = currentLat || (parsedCoords ? parsedCoords.lat : '');
        const lng = currentLng || (parsedCoords ? parsedCoords.lng : '');

        const commonData = {
          status: container.querySelector('#pf-status').value,
          expiryDate: container.querySelector('#pf-expiry').value,
          governorate: govEl.value,
          area,
          block: blockEl.value.trim(),
          street: streetEl.value.trim(),
          avenue: avenueEl.value.trim(),
          plotNumber: plotEl.value.trim(),
          civilNumber: civilVal,
          sitePosition: selectedSitePosition,
          locationDetails,
          locationText,
          size,
          frontageLength,
          depth,
          setback,
          orientations: Array.from(selectedOrientations),
          sourceOfficeName: officeNameEl.value.trim(),
          sourceOfficePhone: officePhoneEl.value.trim(),
          price,
          description: container.querySelector('#pf-desc').value.trim(),
          notes: container.querySelector('#pf-notes').value.trim(),
          googleMapsUrl: gmapsEl.value.trim(),
          kuwaitFinderUrl: kfinderEl.value.trim(),
          lat,
          lng,
          photos,
          mainPhotoId,
          attachments
        };

        if (editProp) {
          Object.assign(editProp, commonData, { updatedAt: new Date().toISOString() });
          RE.storage.commit();
          RE.bus.emit('property:updated', editProp);
          toast(`تم تحديث بيانات العقار [${editProp.code}] بنجاح`, 'success');
          RE.router.go('properties');
        } else {
          const code = RE.numbering.allocateNextCode(typeId);
          if (RE.numbering.isCodeTaken(code)) {
            return toast('حدث تعارض في الكود، يرجى المحاولة مرة أخرى', 'danger');
          }
          const newProp = {
            id: RE.storage.uid('prop'),
            code,
            typeId,
            typeLabel: typeCfg ? typeCfg.label : 'عقار',
            ...commonData,
            createdAt: new Date().toISOString()
          };
          state.properties.unshift(newProp);
          RE.storage.commit();
          RE.bus.emit('property:created', newProp);
          toast(`تم إضافة العقار [${newProp.code}] بنجاح`, 'success');
          RE.router.go('properties');
        }
      };
    }
  };
})(window);
