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
    subtitle: 'تسجيل عقار جديد بترقيم تلقائي ومعرض صور احترافي',
    render(container, params = {}) {
      const state = RE.storage.getState();
      const { esc, toast, icon } = RE.ui;
      const types = (state.propertyTypes || []).filter((t) => t.active !== false);
      const editProp = params.editId ? state.properties.find((p) => p.id === params.editId) : null;

      // Local working copies of photos & attachments
      let photos = editProp ? [...(editProp.photos || [])] : [];
      let mainPhotoId = editProp ? (editProp.mainPhotoId || photos[0] || '') : '';
      let attachments = editProp ? JSON.parse(JSON.stringify(editProp.attachments || [])) : [];
      let dragSrcIndex = null;

      const initialTypeId = editProp ? editProp.typeId : (types[0]?.id || 'land');
      const initialCode = editProp ? editProp.code : RE.numbering.previewNextCode(initialTypeId).code;

      const govKeys = Object.keys(RE.GOVERNORATES);
      const initialGov = editProp ? editProp.governorate : govKeys[0];

      container.innerHTML = `
        <form id="property-form" class="card" novalidate>
          <div class="card-header">
            <h3 class="card-title">${icon(editProp ? 'edit' : 'plus-square')} ${editProp ? `تعديل العقار (${esc(editProp.code)})` : 'بيانات العقار الجديد'}</h3>
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="font-size:12.5px;color:var(--text-secondary);">كود العقار التلقائي:</span>
              <span id="live-code-preview" class="code-chip">${esc(initialCode)}</span>
            </div>
          </div>

          <div class="card-body">
            <div class="form-grid">
              <div class="field col-4">
                <label>نوع العقار <span class="req">*</span></label>
                <select id="pf-type" class="select" ${editProp ? 'disabled' : ''}>
                  ${types.map((t) => `<option value="${esc(t.id)}" ${t.id === initialTypeId ? 'selected' : ''}>${esc(t.label)} (${esc(t.prefix)})</option>`).join('')}
                </select>
                ${editProp ? '<span class="field-hint">الكود مرتبط بنوع العقار ولا يتكرر</span>' : '<span class="field-hint">يتولد الكود تلقائياً حسب النوع (مثال: L-0001)</span>'}
              </div>

              <div class="field col-4">
                <label>حالة العقار <span class="req">*</span></label>
                <select id="pf-status" class="select">
                  ${RE.PROPERTY_STATUSES.map((s) => `<option value="${esc(s.id)}" ${(editProp?.status || 'available') === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                </select>
              </div>

              <div class="field col-4">
                <label>تاريخ انتهاء العرض (للتنبيهات)</label>
                <input id="pf-expiry" type="date" class="input" value="${esc(editProp?.expiryDate || '')}" />
              </div>

              <div class="field col-4">
                <label>المحافظة <span class="req">*</span></label>
                <select id="pf-gov" class="select">
                  ${govKeys.map((g) => `<option value="${esc(g)}" ${g === initialGov ? 'selected' : ''}>${esc(g)}</option>`).join('')}
                </select>
              </div>

              <div class="field col-4">
                <label>المنطقة <span class="req">*</span></label>
                <input id="pf-area" class="input" list="areas-datalist" placeholder="اكتب أو اختر المنطقة" value="${esc(editProp?.area || '')}" required />
                <datalist id="areas-datalist"></datalist>
              </div>

              <div class="field col-4">
                <label>الموقع (وصف مختصر)</label>
                <input id="pf-location" class="input" placeholder="مثال: زاوية شارعين، قريب من المسجد" value="${esc(editProp?.locationText || '')}" />
              </div>

              <div class="field col-3">
                <label>القطعة</label>
                <input id="pf-block" class="input" placeholder="رقم القطعة" value="${esc(editProp?.block || '')}" />
              </div>

              <div class="field col-3">
                <label>الشارع</label>
                <input id="pf-street" class="input" placeholder="اسم / رقم الشارع" value="${esc(editProp?.street || '')}" />
              </div>

              <div class="field col-3">
                <label>المساحة (م²) <span class="req">*</span></label>
                <input id="pf-size" type="number" min="1" step="any" class="input" placeholder="مثال: 500" value="${esc(editProp?.size || '')}" required />
              </div>

              <div class="field col-3">
                <label>السعر (${esc(state.settings.currency)}) <span class="req">*</span></label>
                <input id="pf-price" type="number" min="0" step="any" class="input" placeholder="مثال: 650000" value="${esc(editProp?.price || '')}" required />
              </div>

              <div class="field col-12">
                <label>الوصف التفصيلي للعقار</label>
                <textarea id="pf-desc" class="textarea" placeholder="أدخل مواصفات العقار، الأدوار، التشطيب، الدخل الشهري...">${esc(editProp?.description || '')}</textarea>
              </div>

              <div class="field col-12">
                <label>ملاحظات داخلية (لا تظهر في PDF العميل)</label>
                <textarea id="pf-notes" class="textarea" style="min-height:66px;" placeholder="معلومات المالك، شروط المعاينة، العمولة...">${esc(editProp?.notes || '')}</textarea>
              </div>
            </div>

            <!-- Geo Location Section -->
            <div style="margin-top:24px;padding-top:20px;border-top:1px solid var(--border-color);">
              <h4 style="margin:0 0 14px;font-size:15.5px;display:flex;align-items:center;gap:8px;">${icon('map')} الموقع الجغرافي والخريطة</h4>
              <div class="form-grid">
                <div class="field col-6">
                  <label>رابط Google Maps</label>
                  <input id="pf-gmaps" class="input" dir="ltr" placeholder="https://www.google.com/maps?q=29.3759,47.9774" value="${esc(editProp?.googleMapsUrl || '')}" />
                  <span class="field-hint">عند لصق رابط يحتوي على إحداثيات سيتم استخراجها تلقائياً</span>
                </div>
                <div class="field col-6">
                  <label>رابط Kuwait Finder</label>
                  <input id="pf-kfinder" class="input" dir="ltr" placeholder="https://gis.paci.gov.kw/..." value="${esc(editProp?.kuwaitFinderUrl || '')}" />
                </div>
                <div class="field col-4">
                  <label>رقم العنوان المدني (PACI)</label>
                  <input id="pf-civil" class="input" dir="ltr" placeholder="مثال: 12048592" value="${esc(editProp?.civilNumber || '')}" />
                </div>
                <div class="field col-4">
                  <label>خط العرض (Latitude)</label>
                  <input id="pf-lat" type="number" step="any" class="input" dir="ltr" placeholder="29.3759" value="${esc(editProp?.lat || '')}" />
                </div>
                <div class="field col-4">
                  <label>خط الطول (Longitude)</label>
                  <input id="pf-lng" type="number" step="any" class="input" dir="ltr" placeholder="47.9774" value="${esc(editProp?.lng || '')}" />
                </div>
              </div>
            </div>

            <!-- Unlimited Photos & Drag-Drop Reorder -->
            <div style="margin-top:24px;padding-top:20px;border-top:1px solid var(--border-color);">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
                <h4 style="margin:0;font-size:15.5px;">📷 صور العقار (رفع غير محدود • سحب وإفلات للترتيب)</h4>
                <span class="badge badge-primary" id="photo-count-badge">0 صورة</span>
              </div>
              <div id="photo-dropzone" class="dropzone">
                <input id="photo-file-input" type="file" accept="image/*" multiple class="hidden" />
                <div style="font-weight:800;font-size:15px;">اسحب الصور وأفلتها هنا أو انقر لاختيار الصور</div>
                <div style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">يمكنك رفع عدد غير محدود من الصور وتحديد الصورة الرئيسية وإعادة الترتيب بالسحب والإفلات</div>
              </div>
              <div id="photo-sortable-grid" class="photo-sortable-grid"></div>
            </div>

            <!-- Attachments -->
            <div style="margin-top:24px;padding-top:20px;border-top:1px solid var(--border-color);">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <h4 style="margin:0;font-size:15.5px;">📎 المرفقات والمستندات (وثيقة، مخطط، رخصة)</h4>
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
        </form>
      `;

      const typeEl = container.querySelector('#pf-type');
      const codePreview = container.querySelector('#live-code-preview');
      const govEl = container.querySelector('#pf-gov');
      const areaDatalist = container.querySelector('#areas-datalist');
      const gmapsEl = container.querySelector('#pf-gmaps');
      const latEl = container.querySelector('#pf-lat');
      const lngEl = container.querySelector('#pf-lng');

      function updateAreasDatalist() {
        const list = RE.GOVERNORATES[govEl.value] || [];
        areaDatalist.innerHTML = list.map((a) => `<option value="${esc(a)}"></option>`).join('');
      }
      updateAreasDatalist();
      govEl.onchange = updateAreasDatalist;

      if (!editProp) {
        typeEl.onchange = () => {
          codePreview.textContent = RE.numbering.previewNextCode(typeEl.value).code;
        };
      }

      gmapsEl.addEventListener('change', () => {
        const coords = RE.adapters.parseCoordinates('', gmapsEl.value);
        if (coords) {
          latEl.value = coords.lat;
          lngEl.value = coords.lng;
          toast('تم استخراج إحداثيات الموقع تلقائياً من رابط Google Maps', 'info');
        }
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

        // HTML5 Drag & Drop Reorder
        photoGrid.querySelectorAll('.photo-tile').forEach((tile) => {
          tile.addEventListener('dragstart', (e) => {
            dragSrcIndex = Number(tile.dataset.idx);
            tile.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
          });
          tile.addEventListener('dragend', () => {
            tile.classList.remove('dragging');
          });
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

      // Submit Form
      container.querySelector('#property-form').onsubmit = (e) => {
        e.preventDefault();
        const typeId = typeEl.value;
        const typeCfg = RE.numbering.getTypeConfig(typeId);
        const area = container.querySelector('#pf-area').value.trim();
        const size = Number(container.querySelector('#pf-size').value);
        const price = Number(container.querySelector('#pf-price').value);

        if (!area || !size || Number.isNaN(price)) {
          return toast('يرجى تعبئة الحقول المطلوبة (المنطقة، المساحة، السعر)', 'warning');
        }

        const parsedCoords = RE.adapters.parseCoordinates('', gmapsEl.value);
        const lat = latEl.value ? parseFloat(latEl.value) : (parsedCoords ? parsedCoords.lat : '');
        const lng = lngEl.value ? parseFloat(lngEl.value) : (parsedCoords ? parsedCoords.lng : '');

        if (editProp) {
          Object.assign(editProp, {
            status: container.querySelector('#pf-status').value,
            expiryDate: container.querySelector('#pf-expiry').value,
            governorate: govEl.value,
            area,
            locationText: container.querySelector('#pf-location').value.trim(),
            block: container.querySelector('#pf-block').value.trim(),
            street: container.querySelector('#pf-street').value.trim(),
            size,
            price,
            description: container.querySelector('#pf-desc').value.trim(),
            notes: container.querySelector('#pf-notes').value.trim(),
            googleMapsUrl: gmapsEl.value.trim(),
            kuwaitFinderUrl: container.querySelector('#pf-kfinder').value.trim(),
            civilNumber: container.querySelector('#pf-civil').value.trim(),
            lat,
            lng,
            photos,
            mainPhotoId,
            attachments,
            updatedAt: new Date().toISOString()
          });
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
            status: container.querySelector('#pf-status').value,
            expiryDate: container.querySelector('#pf-expiry').value,
            governorate: govEl.value,
            area,
            locationText: container.querySelector('#pf-location').value.trim(),
            block: container.querySelector('#pf-block').value.trim(),
            street: container.querySelector('#pf-street').value.trim(),
            size,
            price,
            description: container.querySelector('#pf-desc').value.trim(),
            notes: container.querySelector('#pf-notes').value.trim(),
            googleMapsUrl: gmapsEl.value.trim(),
            kuwaitFinderUrl: container.querySelector('#pf-kfinder').value.trim(),
            civilNumber: container.querySelector('#pf-civil').value.trim(),
            lat,
            lng,
            photos,
            mainPhotoId,
            attachments,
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
