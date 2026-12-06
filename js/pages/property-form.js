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

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function buildFloors1To50Options() {
    const arr = [];
    for (let i = 1; i <= 50; i += 1) arr.push(String(i));
    arr.push('أخرى');
    return arr;
  }
  const FLOORS_1_50 = buildFloors1To50Options();

  function emptyBuildingDetailed() {
    return {
      apartments: [],
      shops: [],
      offices: [],
      basement: { rentalStatus: 'none', actualRent: '', expectedRent: '' }
    };
  }

  RE.pages['property-form'] = {
    title: 'إضافة عقار جديد',
    subtitle: 'تسجيل وإدارة العقار وفق مواصفات شركة فيلا العقارية',
    render(container, params = {}) {
      const state = RE.storage.getState();
      const { esc, toast, icon, openModal, closeModal, formatPrice, formatDate } = RE.ui;
      const activeUser = RE.auth.getActiveUser();
      const canManageTypes = RE.auth.can('property_types.manage') || RE.auth.can('settings.manage');
      const canEditProps = RE.auth.can('properties.create');

      const editProp = params.editId ? (state.properties || []).find((p) => p.id === params.editId) : null;
      const isEditingSaved = Boolean(editProp && !editProp.isDraft);
      const savedDrafts = (state.properties || []).filter((p) => p.isDraft && (!editProp || p.id !== editProp.id));

      // Form Draft State
      const typesList = () => (state.propertyTypes || []).filter((t) => t.active !== false || (editProp && t.id === editProp.typeId));
      const initialTypeId = editProp ? editProp.typeId : (typesList()[0]?.id || 'land');

      const staffUsers = (state.users || []).filter((u) => u.active !== false);
      const partnerOffices = state.partners || [];
      const externalBrokers = state.externalBrokers || [];

      const govKeys = Object.keys(RE.GOVERNORATES);

      let selectedTypeId = initialTypeId;
      let isDirty = false;
      let formLocked = Boolean(params.readonly && editProp);

      // Source state (direct = manual entry, indirect = registered staff/broker)
      const sourceState = editProp?.source
        ? clone(editProp.source)
        : {
            type: 'direct',
            directName: '',
            directPhone: '',
            indirectKind: 'staff',
            marketerId: '',
            marketerName: '',
            marketerPhone: '',
            partnerId: '',
            partnerName: '',
            contactId: '',
            contactName: '',
            contactPhone: '',
            externalBrokerId: '',
            externalBrokerName: '',
            externalBrokerPhone: '',
            notes: ''
          };
      if (sourceState.type === 'broker') sourceState.type = 'indirect';
      if (sourceState.type === 'direct' && !sourceState.directName && sourceState.marketerName) {
        sourceState.directName = sourceState.marketerName;
        sourceState.directPhone = sourceState.directPhone || sourceState.marketerPhone || '';
      }

      const enteredByName = editProp?.enteredByName || activeUser?.name || 'المستخدم الحالي';
      const enteredByUserId = editProp?.enteredByUserId || activeUser?.id || '';
      const entryDateIso = editProp?.createdAt || new Date().toISOString();

      // Group 2 Address & Map & Media
      let governorate = editProp?.governorate || '';
      let area = editProp?.area || '';
      let block = editProp?.block || '';
      let avenue = editProp?.avenue || '';
      let street = editProp?.street || '';
      let plotNumber = editProp?.plotNumber || '';
      let houseNumber = editProp?.houseNumber || '';
      let lat = editProp?.lat || '';
      let lng = editProp?.lng || '';
      let googleMapsUrl = editProp?.googleMapsUrl || '';
      let kuwaitFinderUrl = editProp?.kuwaitFinderUrl || '';
      let civilNumber = editProp?.civilNumber || '';
      let paciStatusMsg = '';
      let paciStatusKind = 'muted'; // muted | error | info | success
      let photos = editProp ? [...(editProp.photos || [])] : [];
      let mainPhotoId = editProp ? (editProp.mainPhotoId || photos[0] || '') : '';
      let videos = editProp ? [...(editProp.videos || [])] : [];
      let dragSrcIndex = null;

      // Group 3 Site Properties
      let siteSize = editProp?.size || '';
      let frontageLength = editProp?.frontageLength ?? '';
      let depth = editProp?.depth ?? '';
      let sitePosition = editProp?.sitePosition || '';
      let siteNotes = editProp?.siteNotes || editProp?.locationDetails || '';

      // Group 4 Specs & Revenue & Additional Notes
      let specs = editProp?.specs ? clone(editProp.specs) : {};
      let revenue = editProp?.revenue
        ? clone(editProp.revenue)
        : {
            mode: 'total',
            totalActualMonthly: '',
            totalExpectedMonthly: '',
            detailed: emptyBuildingDetailed(),
            rentalStatus: specs.rentalStatus || 'rented',
            actualRent: '',
            expectedRent: ''
          };
      if (!revenue.detailed) revenue.detailed = emptyBuildingDetailed();
      if (!revenue.detailed.apartments) revenue.detailed.apartments = [];
      if (!revenue.detailed.shops) revenue.detailed.shops = [];
      if (!revenue.detailed.offices) revenue.detailed.offices = [];
      if (!revenue.detailed.basement) revenue.detailed.basement = { rentalStatus: 'none', actualRent: '', expectedRent: '' };

      let additionalNotes = editProp?.notes || '';

      // Group 5 Transaction Type, Offer, Sale & Bids
      let purpose = editProp?.purpose || (editProp?.status === 'rented' ? 'rent' : 'sale');
      let rentAmount = editProp?.rentAmount !== undefined ? editProp.rentAmount : (editProp?.revenue?.actualRent || '');
      let rentFrequency = editProp?.rentFrequency || 'monthly';
      let exchangeTarget = editProp?.exchangeTarget || '';
      let exchangeDifference = editProp?.exchangeDifference !== undefined ? editProp.exchangeDifference : '';
      let exchangeNotes = editProp?.exchangeNotes || '';
      let offerMode = editProp?.offerMode || (editProp?.price > 0 ? 'limit' : 'limit');
      let offerAmount = editProp?.offerAmount !== undefined ? editProp.offerAmount : (editProp?.price > 0 ? editProp.price : '');
      let bidsHistory = editProp?.bidsHistory ? clone(editProp.bidsHistory) : [];
      let hasBid = editProp?.hasBid !== undefined ? Boolean(editProp.hasBid) : bidsHistory.length > 0;
      let status = editProp?.status || 'available';
      // Confidential owner link (only visible/editable for owners.view holders; preserved otherwise)
      let ownerId = editProp?.ownerId || '';
      const canSeeOwners = RE.auth.can('owners.view') || RE.auth.can('owners.manage');
      let saleInfo = editProp?.saleInfo
        ? clone(editProp.saleInfo)
        : { saleDate: '', actualSalePrice: '', infoSource: '' };

      function getCurrentTypeCfg() {
        return RE.numbering.getTypeConfig(selectedTypeId) || RE.DEFAULT_PROPERTY_TYPES[0];
      }

      function markDirty() {
        isDirty = true;
      }

      RE.router.setLeaveGuard(() => {
        if (!isDirty) return true;
        return global.confirm('يوجد بيانات غير محفوظة، هل أنت متأكد من المغادرة بدون حفظ؟');
      });

      function buildSnapshotProperty() {
        const typeCfg = getCurrentTypeCfg();
        const priceVal = (offerMode === 'limit' || offerMode === 'final') && Number(offerAmount) > 0
          ? Number(offerAmount)
          : 0;
        const derivedSize = typeCfg.showSiteProps === false
          ? (Number(specs.unitArea) || 0)
          : (Number(siteSize) || 0);
        const locParts = [];
        if (governorate) locParts.push(governorate);
        if (area) locParts.push(area);
        if (block) locParts.push(`قطعة ${block}`);
        if (avenue) locParts.push(`جادة ${avenue}`);
        if (street) locParts.push(street);
        if (plotNumber) locParts.push(`قسيمة ${plotNumber}`);
        if (houseNumber) locParts.push(`منزل ${houseNumber}`);
        if (typeCfg.showSiteProps !== false && sitePosition) locParts.push(sitePosition);

        const resolvedGoogleMaps = googleMapsUrl.trim() || (lat && lng ? RE.adapters.buildExactGoogleMapsUrl(lat, lng) : '');
        const resolvedKuwaitFinder = kuwaitFinderUrl.trim() || (civilNumber.trim() ? RE.adapters.buildPaciCivilUrl(civilNumber.trim()) : '');

        return {
          id: editProp?.id || 'preview_temp',
          code: isEditingSaved ? editProp.code : (editProp?.isDraft ? 'مسودة' : RE.numbering.previewNextCode(selectedTypeId).code),
          typeId: selectedTypeId,
          typeLabel: typeCfg?.label || 'عقار',
          purpose,
          rentAmount: purpose === 'rent' && rentAmount !== '' ? Number(rentAmount) : '',
          rentFrequency: purpose === 'rent' ? rentFrequency : '',
          exchangeTarget: purpose === 'exchange' ? exchangeTarget.trim() : '',
          exchangeDifference: purpose === 'exchange' && exchangeDifference !== '' ? Number(exchangeDifference) : '',
          exchangeNotes: purpose === 'exchange' ? exchangeNotes.trim() : '',
          isDraft: Boolean(editProp?.isDraft),
          source: clone(sourceState),
          enteredByUserId,
          enteredByName,
          createdAt: entryDateIso,
          governorate,
          area,
          block: block.trim(),
          avenue: avenue.trim(),
          street: street.trim(),
          plotNumber: plotNumber.trim(),
          houseNumber: houseNumber.trim(),
          googleMapsUrl: resolvedGoogleMaps,
          kuwaitFinderUrl: resolvedKuwaitFinder,
          civilNumber: civilNumber.trim(),
          lat,
          lng,
          photos: [...photos],
          mainPhotoId,
          videos: [...videos],
          size: derivedSize,
          frontageLength: typeCfg.showSiteProps !== false && frontageLength !== '' ? Number(frontageLength) : '',
          depth: typeCfg.showSiteProps !== false && depth !== '' ? Number(depth) : '',
          sitePosition: typeCfg.showSiteProps !== false ? sitePosition : '',
          siteNotes: typeCfg.showSiteProps !== false ? siteNotes.trim() : '',
          locationText: locParts.join(' • '),
          specs: clone(specs),
          revenue: clone(revenue),
          notes: additionalNotes.trim(),
          offerMode,
          offerAmount: (offerMode === 'limit' || offerMode === 'final') ? (offerAmount !== '' ? Number(offerAmount) : '') : '',
          price: priceVal,
          hasBid,
          bidsHistory: clone(bidsHistory),
          status,
          ownerId,
          saleInfo: status === 'sold' ? clone(saleInfo) : null
        };
      }

      function renderAll() {
        const typeCfg = getCurrentTypeCfg();
        const showSiteProps = typeCfg.showSiteProps !== false;
        const showSpecs = typeCfg.showSpecs !== false;
        const allTypes = typesList();
        const lockSavedType = isEditingSaved && allTypes.some((x) => x.id === selectedTypeId);
        const previewCode = isEditingSaved
          ? editProp.code
          : (editProp?.isDraft ? 'مسودة غير مرقمة' : RE.numbering.previewNextCode(selectedTypeId).code);

        container.innerHTML = `
          ${!editProp && savedDrafts.length ? `
            <div class="pf-draft-banner">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>📝 لديك (${savedDrafts.length}) مسودة محفوظة:</strong>
                ${savedDrafts.slice(0, 4).map((d) => `
                  <button type="button" class="btn btn-outline btn-sm" data-resume-draft="${esc(d.id)}">
                    استكمال: ${esc(d.typeLabel)} ${d.area ? `- ${esc(d.area)}` : '(بدون منطقة)'}
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <form id="villa-property-form" novalidate class="${formLocked ? 'pf-form-locked' : ''}">
            <!-- أولاً: شريط مربعات أنواع العقارات (RTL من اليمين إلى اليسار) -->
            <div class="pf-section-card">
              <div class="pf-section-header">
                <div style="display:flex;align-items:center;gap:8px;">
                  ${icon('building')}
                  <span>أولاً: نوع العقار</span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span style="font-size:12px;opacity:0.9;">رقم العقار التلقائي:</span>
                  <span id="pf-live-code" class="code-chip" style="background:#fff;color:var(--brand-primary);">${esc(previewCode)}</span>
                  ${isEditingSaved ? '<span class="badge badge-accent">تعديل عقار محفوظ</span>' : ''}
                  ${editProp?.isDraft ? '<span class="badge badge-warning">مسودة</span>' : ''}
                </div>
              </div>
              <div class="pf-section-body">
                <div class="pf-type-grid" id="pf-type-tiles">
                  ${allTypes.map((t) => `
                    <button
                      type="button"
                      class="pf-type-tile ${t.id === selectedTypeId ? 'active' : ''}"
                      data-select-type="${esc(t.id)}"
                      ${lockSavedType && t.id !== selectedTypeId ? 'disabled title="لا يمكن تغيير نوع عقار تم ترقيمه مسبقاً"' : ''}>
                      <span class="pf-type-icon">${RE.getTypeIconSvg(t.icon)}</span>
                      <span class="pf-type-label">${esc(t.label)}</span>
                    </button>
                  `).join('')}
                  ${canManageTypes && !isEditingSaved ? `
                    <button type="button" id="pf-add-type-tile" class="pf-type-tile add-new">
                      <span class="pf-type-icon">
                        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>
                      </span>
                      <span class="pf-type-label">+ إضافة نوع عقار جديد</span>
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>

            <!-- المجموعة الأولى: مصدر العقار -->
            <div class="pf-section-card">
              <div class="pf-section-header">
                <span>المجموعة الأولى: مصدر العقار</span>
                <span style="font-size:12px;opacity:0.88;">مدخل البيانات: ${esc(enteredByName)} • ${formatDate(entryDateIso)}</span>
              </div>
              <div class="pf-section-body" id="pf-group-1"></div>
            </div>

            <!-- المجموعة الثانية: عنوان العقار والموقع والصور والفيديو -->
            <div class="pf-section-card">
              <div class="pf-section-header">
                <span>المجموعة الثانية: عنوان العقار والموقع والصور والفيديو</span>
              </div>
              <div class="pf-section-body" id="pf-group-2"></div>
            </div>

            <!-- المجموعة الثالثة: خصائص موقع العقار (مخفية تلقائياً لأنواع شقة/محل/مكتب) -->
            ${showSiteProps ? `
              <div class="pf-section-card" id="pf-group-3-card">
                <div class="pf-section-header">
                  <span>المجموعة الثالثة: خصائص موقع العقار</span>
                </div>
                <div class="pf-section-body" id="pf-group-3"></div>
              </div>
            ` : ''}

            <!-- المجموعة الرابعة: مواصفات العقار (تتغير تلقائياً حسب النوع) -->
            ${showSpecs ? `
              <div class="pf-section-card" id="pf-group-4-card">
                <div class="pf-section-header">
                  <span>المجموعة الرابعة: مواصفات العقار (${esc(typeCfg.specTitle || typeCfg.label)})</span>
                </div>
                <div class="pf-section-body" id="pf-group-4"></div>
              </div>
            ` : ''}

            <!-- المجموعة الخامسة: بيانات العرض والبيع -->
            <div class="pf-section-card">
              <div class="pf-section-header">
                <span>المجموعة الخامسة: بيانات العرض والبيع</span>
              </div>
              <div class="pf-section-body" id="pf-group-5"></div>
            </div>

            ${editProp?.changeLog && editProp.changeLog.length ? `
              <div class="pf-section-card">
                <div class="pf-section-header" style="background:var(--bg-surface-2);color:var(--text-primary);border-bottom:1px solid var(--border-color);">
                  <span>سجل التغييرات على العقار (${editProp.changeLog.length})</span>
                </div>
                <div class="pf-section-body">
                  <div class="pf-changelog-list">
                    ${editProp.changeLog.slice(0, 12).map((chg) => `
                      <div class="pf-changelog-item">
                        <div><strong>${esc(chg.userName)}</strong> — ${formatDate(chg.at)}</div>
                        <div style="font-size:12.5px;color:var(--text-secondary);">${esc(chg.summary)}</div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              </div>
            ` : ''}

            <!-- أزرار التحكم في نهاية الشاشة (5 أزرار) -->
            <div class="pf-action-bar">
              <button type="button" id="btn-save-property" class="btn btn-primary btn-lg">حفظ العقار</button>
              <button type="button" id="btn-save-draft" class="btn btn-outline">حفظ كمسودة</button>
              <button type="button" id="btn-preview-pdf" class="btn btn-accent">${icon('printer')} معاينة PDF</button>
              <button type="button" id="btn-edit-unlock" class="btn btn-outline">${icon('edit')} تعديل البيانات</button>
              <button type="button" id="btn-cancel-form" class="btn btn-danger">إلغاء</button>
            </div>
          </form>
        `;

        bindTypeTiles();
        renderGroup1();
        renderGroup2();
        if (showSiteProps) renderGroup3();
        if (showSpecs) renderGroup4();
        renderGroup5();
        bindBottomActions();

        if (formLocked) {
          container.querySelectorAll('#villa-property-form input, #villa-property-form select, #villa-property-form textarea').forEach((el) => {
            el.disabled = true;
          });
        }
      }

      function bindTypeTiles() {
        container.querySelectorAll('[data-resume-draft]').forEach((btn) => {
          btn.onclick = () => {
            isDirty = false;
            RE.router.clearLeaveGuard();
            RE.router.go('property-form', { editId: btn.dataset.resumeDraft });
          };
        });

        container.querySelectorAll('[data-select-type]').forEach((btn) => {
          btn.onclick = () => {
            if (isEditingSaved || formLocked) return;
            const nextId = btn.dataset.selectType;
            if (nextId === selectedTypeId) return;
            selectedTypeId = nextId;
            // Reset revenue structure safely when switching between built-in types unless already compatible
            const cfg = getCurrentTypeCfg();
            if (cfg.revenueMode === 'simple') {
              revenue = {
                mode: 'simple',
                totalActualMonthly: '',
                totalExpectedMonthly: '',
                detailed: emptyBuildingDetailed(),
                rentalStatus: specs.rentalStatus || 'rented',
                actualRent: revenue.actualRent || '',
                expectedRent: revenue.expectedRent || ''
              };
            }
            markDirty();
            renderAll();
          };
        });

        const addTile = container.querySelector('#pf-add-type-tile');
        if (addTile) {
          addTile.onclick = () => {
            RE.typeBuilder.openModal({
              onSaved(newType) {
                selectedTypeId = newType.id;
                markDirty();
                renderAll();
              }
            });
          };
        }
      }

      /* ===================== المجموعة الأولى: مصدر العقار ===================== */
      function renderGroup1() {
        const host = container.querySelector('#pf-group-1');
        const currentPartner = partnerOffices.find((p) => p.id === sourceState.partnerId);
        const partnerContacts = currentPartner
          ? (Array.isArray(currentPartner.contacts) && currentPartner.contacts.length
              ? currentPartner.contacts
              : [{ id: `${currentPartner.id}_c1`, name: currentPartner.managerName || 'المسؤول', phone: currentPartner.phone || '' }])
          : [];

        host.innerHTML = `
          <div class="pf-source-grid">
            ${RE.PROPERTY_SOURCE_TYPES.map((st) => `
              <button type="button" class="pf-source-card ${sourceState.type === st.id ? 'active' : ''}" data-src-type="${esc(st.id)}">
                <span class="pf-source-radio"></span>
                <span>${esc(st.label)}</span>
              </button>
            `).join('')}
          </div>

          <div class="form-grid" style="margin-top:14px;">
            ${sourceState.type === 'direct' ? `
              <div class="field col-6">
                <label>اسم المصدر المباشر (إدخال يدوي) <span class="req">*</span></label>
                <input id="src-direct-name" class="input" value="${esc(sourceState.directName || '')}" placeholder="أدخل اسم المالك أو المصدر المباشر" />
                <span class="field-hint">يُدخل يدوياً عند تصنيف المصدر كمباشر</span>
              </div>
              <div class="field col-6">
                <label>رقم هاتف المصدر (اختياري)</label>
                <input id="src-direct-phone" class="input" dir="ltr" value="${esc(sourceState.directPhone || '')}" placeholder="9xxxxxxx" />
              </div>
            ` : `
              <div class="field col-6">
                <label>الموظف / الوسيط المسجل <span class="req">*</span></label>
                <select id="src-indirect-select" class="select">
                  <option value="">— اختر موظفاً أو وسيطاً مسجلاً —</option>
                  ${staffUsers.length ? `<optgroup label="موظفو المكتب المسجلون">${staffUsers.map((u) => `<option value="staff:${esc(u.id)}" ${sourceState.marketerId === u.id ? 'selected' : ''}>${esc(u.name)} (${esc(u.roleLabel || 'موظف')})</option>`).join('')}</optgroup>` : ''}
                  ${externalBrokers.length ? `<optgroup label="الوسطاء العقاريون الخارجيون">${externalBrokers.map((b) => `<option value="broker:${esc(b.id)}" ${sourceState.externalBrokerId === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</optgroup>` : ''}
                  ${partnerOffices.length ? `<optgroup label="المكاتب المتعاونة">${partnerOffices.map((pt) => `<option value="partner:${esc(pt.id)}" ${sourceState.partnerId === pt.id ? 'selected' : ''}>${esc(pt.officeName)} (${esc(pt.managerName || 'مسؤول')})</option>`).join('')}</optgroup>` : ''}
                </select>
                <span class="field-hint">يتم جلب الاسم والبيانات تلقائياً من سجلات النظام</span>
              </div>
              <div class="field col-3">
                <label>الاسم من السجل</label>
                <input class="input" readonly value="${esc(sourceState.marketerName || sourceState.externalBrokerName || sourceState.partnerName || '')}" placeholder="يُعبأ تلقائياً" />
              </div>
              <div class="field col-3">
                <label>رقم الهاتف</label>
                <input class="input" dir="ltr" readonly value="${esc(sourceState.marketerPhone || sourceState.externalBrokerPhone || sourceState.contactPhone || '')}" placeholder="—" />
              </div>
            `}

            <div class="field col-12">
              <label>ملاحظات مصدر العقار <span style="font-weight:600;color:var(--text-muted);font-size:12px;">(اختياري)</span></label>
              <textarea id="src-notes" class="textarea" style="min-height:64px;" placeholder="المكاتب المشاركة، المسوقون الآخرون، الاتفاقات الخاصة، أي تفاصيل إضافية...">${esc(sourceState.notes || '')}</textarea>
            </div>

            ${canSeeOwners ? `
              <div class="field col-12" style="background:var(--bg-surface-2);border:1px dashed var(--border-color);border-radius:10px;padding:10px 12px;">
                <label>🔑 المالك المرتبط <span style="font-weight:600;color:var(--text-muted);font-size:12px;">(سري — يظهر فقط للمصرح لهم بسجل الملاك)</span></label>
                <select id="src-owner" class="select">
                  <option value="">— بدون ربط بمالك —</option>
                  ${(RE.storage.getState().owners || []).map((o) => `<option value="${esc(o.id)}" ${ownerId === o.id ? 'selected' : ''}>${esc(o.name)}${o.phone ? ` — ${esc(o.phone)}` : ''}</option>`).join('')}
                </select>
                ${!(RE.storage.getState().owners || []).length ? '<span class="field-hint">لا يوجد ملاك مسجلون بعد — أضفهم من صفحة «سجل الملاك».</span>' : ''}
              </div>
            ` : ''}
          </div>

          <div class="pf-entry-meta">
            <span><strong>مدخل البيانات:</strong> ${esc(enteredByName)}</span>
            <span>•</span>
            <span><strong>تاريخ الإدخال:</strong> ${formatDate(entryDateIso)}</span>
          </div>
        `;

        const ownerSel = host.querySelector('#src-owner');
        if (ownerSel) {
          ownerSel.onchange = () => {
            ownerId = ownerSel.value;
            markDirty();
          };
        }

        host.querySelectorAll('[data-src-type]').forEach((btn) => {
          btn.onclick = () => {
            sourceState.type = btn.dataset.srcType;
            markDirty();
            renderGroup1();
          };
        });

        const dNameEl = host.querySelector('#src-direct-name');
        if (dNameEl) {
          dNameEl.oninput = () => {
            sourceState.directName = dNameEl.value;
            sourceState.contactName = dNameEl.value;
            markDirty();
          };
        }
        const dPhoneEl = host.querySelector('#src-direct-phone');
        if (dPhoneEl) {
          dPhoneEl.oninput = () => {
            sourceState.directPhone = dPhoneEl.value;
            sourceState.contactPhone = dPhoneEl.value;
            markDirty();
          };
        }

        const indSel = host.querySelector('#src-indirect-select');
        if (indSel) {
          indSel.onchange = () => {
            const val = indSel.value;
            sourceState.marketerId = ''; sourceState.marketerName = ''; sourceState.marketerPhone = '';
            sourceState.externalBrokerId = ''; sourceState.externalBrokerName = ''; sourceState.externalBrokerPhone = '';
            sourceState.partnerId = ''; sourceState.partnerName = ''; sourceState.contactName = ''; sourceState.contactPhone = '';
            if (val.startsWith('staff:')) {
              const u = staffUsers.find((x) => x.id === val.slice(6));
              if (u) {
                sourceState.indirectKind = 'staff';
                sourceState.marketerId = u.id;
                sourceState.marketerName = u.name;
                sourceState.marketerPhone = u.phone || '';
              }
            } else if (val.startsWith('broker:')) {
              const b = externalBrokers.find((x) => x.id === val.slice(7));
              if (b) {
                sourceState.indirectKind = 'broker';
                sourceState.externalBrokerId = b.id;
                sourceState.externalBrokerName = b.name;
                sourceState.externalBrokerPhone = b.phone || '';
              }
            } else if (val.startsWith('partner:')) {
              const pt = partnerOffices.find((x) => x.id === val.slice(8));
              if (pt) {
                sourceState.indirectKind = 'partner';
                sourceState.partnerId = pt.id;
                sourceState.partnerName = pt.officeName;
                sourceState.contactName = pt.managerName || pt.officeName;
                sourceState.contactPhone = pt.phone || '';
              }
            }
            markDirty();
            renderGroup1();
          };
        }

        const srcNotesEl = host.querySelector('#src-notes');
        if (srcNotesEl) {
          srcNotesEl.oninput = () => {
            sourceState.notes = srcNotesEl.value;
            markDirty();
          };
        }
      }

      /* ===================== المجموعة الثانية: العنوان والموقع والصور والفيديو ===================== */
      function renderAreaOptionsHtml() {
        const currentAreas = governorate ? (RE.GOVERNORATES[governorate] || []) : [];
        const otherGovs = govKeys.filter((g) => g !== governorate);
        return `
          <option value="">— اختر المنطقة —</option>
          ${governorate ? `
            <optgroup label="مناطق ${esc(governorate)}">
              ${currentAreas.map((a) => `<option value="${esc(a)}" ${area === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
            </optgroup>
          ` : ''}
          ${otherGovs.map((g) => `
            <optgroup label="${esc(g)}">
              ${(RE.GOVERNORATES[g] || []).map((a) => `<option value="${esc(a)}" ${area === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
            </optgroup>
          `).join('')}
        `;
      }

      function openMapPickerModal() {
        const areaCoords = RE.getAreaCoords(governorate, area);
        let modalLat = lat || areaCoords.lat;
        let modalLng = lng || areaCoords.lng;
        let modalGmaps = googleMapsUrl;
        let modalKfinder = kuwaitFinderUrl;
        let modalCivil = civilNumber;

        const mRoot = openModal({
          title: '📍 تحديد / تعديل الموقع الجغرافي على الخريطة',
          size: 'modal-lg',
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div id="mp-iframe-wrap" style="height:260px;border-radius:12px;overflow:hidden;border:1px solid var(--border-color);background:var(--bg-surface-2);"></div>

              <div class="form-grid">
                <div class="field col-4">
                  <label>خط العرض (Latitude)</label>
                  <input id="mp-lat" class="input" dir="ltr" value="${esc(modalLat)}" />
                </div>
                <div class="field col-4">
                  <label>خط الطول (Longitude)</label>
                  <input id="mp-lng" class="input" dir="ltr" value="${esc(modalLng)}" />
                </div>
                <div class="field col-4">
                  <label>الرقم المدني / الآلي (PACI - 8 أرقام)</label>
                  <input id="mp-civil" class="input" dir="ltr" maxlength="8" placeholder="مثال: 12048592" value="${esc(modalCivil)}" />
                </div>
                <div class="field col-6">
                  <label>رابط قوقل ماب أو الإحداثيات</label>
                  <input id="mp-gmaps" class="input" dir="ltr" placeholder="https://maps.google.com/..." value="${esc(modalGmaps)}" />
                </div>
                <div class="field col-6">
                  <label>رابط كويت فايندر أو الإحداثيات</label>
                  <input id="mp-kfinder" class="input" dir="ltr" placeholder="https://gis.paci.gov.kw/..." value="${esc(modalKfinder)}" />
                </div>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                <button type="button" id="mp-autofill-area" class="btn btn-outline btn-sm">📍 مركز (${esc(area || governorate || 'الكويت')})</button>
                <button type="button" id="mp-gps" class="btn btn-outline btn-sm">🛰 تحديد موقعي الحالي (GPS)</button>
                <button type="button" id="mp-open-gm" class="btn btn-ghost btn-sm">فتح قوقل ماب ↗</button>
                <button type="button" id="mp-open-kf" class="btn btn-ghost btn-sm">فتح كويت فايندر (PACI) ↗</button>
              </div>
            </div>
          `,
          footerHtml: `
            <button type="button" id="mp-save" class="btn btn-primary">حفظ الموقع الجغرافي</button>
            <button type="button" id="mp-clear" class="btn btn-danger">مسح الإحداثيات</button>
            <button type="button" id="mp-cancel" class="btn btn-outline">إلغاء</button>
          `
        });

        function paintMapFrame() {
          const wrap = mRoot.querySelector('#mp-iframe-wrap');
          const la = parseFloat(modalLat);
          const ln = parseFloat(modalLng);
          if (!Number.isNaN(la) && !Number.isNaN(ln)) {
            const bbox = `${ln - 0.008},${la - 0.006},${ln + 0.008},${la + 0.006}`;
            wrap.innerHTML = `<iframe title="معاينة الخريطة" style="width:100%;height:100%;border:0;" src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${la},${ln}"></iframe>`;
          } else {
            wrap.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--text-muted);">أدخل إحداثيات لعرض الخريطة</div>';
          }
        }
        paintMapFrame();

        const latIn = mRoot.querySelector('#mp-lat');
        const lngIn = mRoot.querySelector('#mp-lng');
        const gmIn = mRoot.querySelector('#mp-gmaps');
        const kfIn = mRoot.querySelector('#mp-kfinder');
        const cvIn = mRoot.querySelector('#mp-civil');

        latIn.oninput = () => { modalLat = latIn.value; paintMapFrame(); };
        lngIn.oninput = () => { modalLng = lngIn.value; paintMapFrame(); };
        gmIn.onchange = () => {
          const parsed = RE.adapters.parseCoordinates(gmIn.value, gmIn.value);
          if (parsed) {
            modalLat = parsed.lat; modalLng = parsed.lng;
            latIn.value = modalLat; lngIn.value = modalLng;
            paintMapFrame();
          }
        };
        kfIn.onchange = () => {
          const parsed = RE.adapters.parseCoordinates(kfIn.value, kfIn.value);
          if (parsed) {
            modalLat = parsed.lat; modalLng = parsed.lng;
            latIn.value = modalLat; lngIn.value = modalLng;
            paintMapFrame();
          }
        };

        mRoot.querySelector('#mp-autofill-area').onclick = () => {
          const c = RE.getAreaCoords(governorate, area);
          modalLat = c.lat; modalLng = c.lng;
          latIn.value = c.lat; lngIn.value = c.lng;
          gmIn.value = `https://www.google.com/maps?q=${c.lat},${c.lng}`;
          paintMapFrame();
        };

        mRoot.querySelector('#mp-gps').onclick = () => {
          if (!navigator.geolocation) return toast('المتصفح لا يدعم تحديد الموقع التلقائي', 'warning');
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              modalLat = Number(pos.coords.latitude.toFixed(6));
              modalLng = Number(pos.coords.longitude.toFixed(6));
              latIn.value = modalLat; lngIn.value = modalLng;
              gmIn.value = `https://www.google.com/maps?q=${modalLat},${modalLng}`;
              paintMapFrame();
              toast('تم تحديد إحداثيات موقعك الحالي', 'success');
            },
            () => toast('تعذر الوصول للموقع الحالي، يرجى السماح بالصلاحية أو إدخال الإحداثيات يدوياً', 'warning')
          );
        };

        mRoot.querySelector('#mp-open-gm').onclick = () => {
          global.open(RE.adapters.buildGoogleMapsUrl({ googleMapsUrl: gmIn.value.trim(), lat: modalLat, lng: modalLng, governorate, area, block, avenue, street }), '_blank', 'noopener');
        };
        mRoot.querySelector('#mp-open-kf').onclick = () => {
          global.open(RE.adapters.buildKuwaitFinderUrl({ kuwaitFinderUrl: kfIn.value.trim(), civilNumber: cvIn.value.trim(), lat: modalLat, lng: modalLng }), '_blank', 'noopener');
        };

        mRoot.querySelector('#mp-cancel').onclick = closeModal;
        mRoot.querySelector('#mp-clear').onclick = () => {
          lat = ''; lng = ''; googleMapsUrl = ''; kuwaitFinderUrl = civilNumber && /^\d{8}$/.test(civilNumber) ? RE.adapters.buildPaciCivilUrl(civilNumber) : '';
          markDirty();
          closeModal();
          renderGroup2();
        };
        mRoot.querySelector('#mp-save').onclick = () => {
          const cv = cvIn.value.trim();
          if (cv && !/^\d{8}$/.test(cv)) {
            return toast('الرقم الآلي يجب أن يتكون من 8 أرقام بالضبط', 'warning');
          }
          lat = latIn.value.trim();
          lng = lngIn.value.trim();
          googleMapsUrl = (lat && lng ? RE.adapters.buildExactGoogleMapsUrl(lat, lng) : '') || gmIn.value.trim();
          kuwaitFinderUrl = (cv ? RE.adapters.buildPaciCivilUrl(cv) : '') || kfIn.value.trim();
          civilNumber = cv;
          markDirty();
          closeModal();
          toast('تم حفظ الموقع الجغرافي ورابط Google Maps الدقيق', 'success');
          renderGroup2();
        };
      }

      function getCivilStatusHtml() {
        const clean = civilNumber.trim();
        if (!clean) {
          return '<span style="color:var(--text-muted);">أدخل 8 أرقام بالضبط لتوليد رابط كويت فايندر والاستعلام التلقائي عن العنوان والإحداثيات</span>';
        }
        if (!/^\d{8}$/.test(clean)) {
          return `<span style="color:#dc2626;font-weight:700;">⚠ الرقم الآلي غير مكتمل (${clean.length}/8) — يجب أن يتكون من 8 أرقام بالضبط</span>`;
        }
        if (paciStatusMsg) {
          const color = paciStatusKind === 'success' ? 'var(--status-success)' : paciStatusKind === 'error' ? '#b45309' : 'var(--brand-primary)';
          return `<span style="color:${color};font-weight:700;">${esc(paciStatusMsg)}</span>`;
        }
        return '<span style="color:var(--status-success);font-weight:700;">✓ الرقم الآلي مكتمل (8 أرقام) وتم ربطه بكويت فايندر</span>';
      }

      async function handleCivilNumberComplete(cleanCivil) {
        const kfUrl = RE.adapters.buildPaciCivilUrl(cleanCivil);
        if (kfUrl) {
          kuwaitFinderUrl = kfUrl;
          const kfEl = container.querySelector('#pf-kfinder');
          if (kfEl) kfEl.value = kfUrl;
        }
        paciStatusKind = 'info';
        paciStatusMsg = '⏳ جاري التحقق من الرقم الآلي عبر PACI / كويت فايندر...';
        const statusEl = container.querySelector('#pf-civil-status');
        if (statusEl) statusEl.innerHTML = getCivilStatusHtml();

        const res = await RE.adapters.lookupPaciCivilNumber(cleanCivil);
        if (res.ok && res.data) {
          const d = res.data;
          if (d.governorate && RE.GOVERNORATES[d.governorate]) governorate = d.governorate;
          if (d.area) {
            area = d.area;
            const autoGov = RE.getGovernorateByArea(d.area);
            if (autoGov) governorate = autoGov;
          }
          if (d.block) block = String(d.block);
          if (d.avenue) avenue = String(d.avenue);
          if (d.street) street = String(d.street);
          if (d.plotNumber) plotNumber = String(d.plotNumber);
          if (d.lat && d.lng) {
            lat = d.lat;
            lng = d.lng;
            googleMapsUrl = RE.adapters.buildExactGoogleMapsUrl(lat, lng);
          }
          if (d.kuwaitFinderUrl) kuwaitFinderUrl = d.kuwaitFinderUrl;
          paciStatusKind = 'success';
          paciStatusMsg = res.source === 'company_registry'
            ? (res.message || `✓ الرقم الآلي مسجل على العقار ${res.existingCode || ''} — تم تعبئة العنوان والإحداثيات`)
            : '✓ تم استخراج بيانات العنوان والإحداثيات ورابط Google Maps تلقائياً عبر PACI';
          markDirty();
          toast(paciStatusMsg, res.source === 'company_registry' ? 'info' : 'success');
          renderGroup2();
          return;
        }

        paciStatusKind = res.reason === 'network_error' ? 'error' : 'info';
        paciStatusMsg = `✓ ${res.message}`;
        const updatedStatusEl = container.querySelector('#pf-civil-status');
        if (updatedStatusEl) updatedStatusEl.innerHTML = getCivilStatusHtml();
      }

      function renderGroup2() {
        const host = container.querySelector('#pf-group-2');
        const hasLocationSaved = Boolean(lat || lng || googleMapsUrl || kuwaitFinderUrl || civilNumber);
        const exactGmaps = (lat && lng ? RE.adapters.buildExactGoogleMapsUrl(lat, lng) : '') || googleMapsUrl;

        host.innerHTML = `
          <div class="form-grid">
            <div class="field col-4">
              <label>المحافظة <span class="req">*</span></label>
              <select id="pf-gov" class="select">
                <option value="">— اختر المحافظة —</option>
                ${govKeys.map((g) => `<option value="${esc(g)}" ${governorate === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
              </select>
            </div>
            <div class="field col-4">
              <label>المنطقة <span class="req">*</span></label>
              <select id="pf-area" class="select">
                ${renderAreaOptionsHtml()}
              </select>
              <span class="field-hint">اختيار المنطقة مباشرة يحدد المحافظة تلقائياً والعكس</span>
            </div>
            <div class="field col-4">
              <label>القطعة</label>
              <input id="pf-block" class="input" placeholder="مثال: 3" value="${esc(block)}" />
            </div>
            <div class="field col-4">
              <label>الجادة</label>
              <input id="pf-avenue" class="input" placeholder="مثال: 5" value="${esc(avenue)}" />
            </div>
            <div class="field col-4">
              <label>الشارع</label>
              <input id="pf-street" class="input" placeholder="اسم أو رقم الشارع" value="${esc(street)}" />
            </div>
            <div class="field col-2">
              <label>رقم القسيمة <span class="req">*</span></label>
              <input id="pf-plot" class="input" placeholder="مثال: 149" value="${esc(plotNumber)}" />
            </div>
            <div class="field col-2">
              <label>رقم المنزل <span class="req">*</span></label>
              <input id="pf-house" class="input" placeholder="مثال: 12" value="${esc(houseNumber)}" />
            </div>
          </div>

          <!-- الرقم الآلي (8 أرقام) و Kuwait Finder و Google Maps -->
          <div class="pf-paci-panel">
            <div class="pf-paci-header">
              <strong>🆔 التكامل مع الرقم الآلي (8 أرقام) و Kuwait Finder و Google Maps</strong>
              ${lat && lng ? `<span class="badge badge-success" dir="ltr">${esc(lat)}, ${esc(lng)}</span>` : ''}
            </div>

            <div class="form-grid" style="margin-top:10px;">
              <div class="field col-4">
                <label>الرقم الآلي (8 أرقام)</label>
                <input id="pf-civil" class="input ${civilNumber && !/^\d{8}$/.test(civilNumber) ? 'input-invalid' : ''}" dir="ltr" inputmode="numeric" maxlength="8" placeholder="مثال: 12048592" value="${esc(civilNumber)}" />
                <div id="pf-civil-status" style="font-size:11.5px;margin-top:4px;line-height:1.4;">${getCivilStatusHtml()}</div>
              </div>

              <div class="field col-4">
                <label>رابط كويت فايندر أو الإحداثيات</label>
                <input id="pf-kfinder" class="input" dir="ltr" placeholder="https://gis.paci.gov.kw/Search/... أو إحداثيات" value="${esc(kuwaitFinderUrl)}" />
                <span class="field-hint">لصق رابط كويت فايندر أو الإحداثيات يولّد رابط Google Maps تلقائياً</span>
              </div>

              <div class="field col-4">
                <label>رابط Google Maps الدقيق</label>
                <input id="pf-gmaps" class="input" dir="ltr" placeholder="https://www.google.com/maps?q=LAT,LNG" value="${esc(exactGmaps)}" />
                <span class="field-hint">يُعتمد تلقائياً في بطاقة العقار وPDF ورسائل الواتساب</span>
              </div>
            </div>

            <div class="pf-map-action-row" style="margin-top:12px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <button type="button" id="btn-open-map-picker" class="btn ${hasLocationSaved ? 'btn-outline' : 'btn-primary'}">
                  ${icon('map')}
                  <span>${hasLocationSaved ? 'تعديل الموقع المحفوظ على الخريطة' : 'تحديد موقع العقار على الخريطة'}</span>
                </button>
                <button type="button" id="btn-query-kfinder" class="btn btn-accent">
                  <span>🔍 استعلام في كويت فايندر</span>
                </button>
                <button type="button" id="btn-geocode-address" class="btn btn-outline">
                  <span>🛰 جلب إحداثيات العنوان تلقائياً</span>
                </button>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                ${exactGmaps ? `<a class="btn btn-outline btn-sm" href="${esc(exactGmaps)}" target="_blank" rel="noopener">📍 فتح Google Maps ↗</a>` : ''}
                ${kuwaitFinderUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(kuwaitFinderUrl)}" target="_blank" rel="noopener">رابط كويت فايندر ↗</a>` : ''}
              </div>
            </div>
          </div>

          <!-- Photos & Videos (Optional) -->
          <div class="pf-media-split">
            <!-- Photos -->
            <div class="pf-media-box">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <strong>📷 صور العقار (اختياري)</strong>
                <span class="badge badge-neutral" id="pf-photo-count">${photos.length} صورة</span>
              </div>
              <div id="photo-dropzone" class="dropzone" style="padding:18px;">
                <input id="photo-file-input" type="file" accept="image/*" multiple class="hidden" />
                <div style="font-weight:800;font-size:13.5px;">انقر لاختيار عدة صور أو اسحبها هنا</div>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">تحديد صورة رئيسية • معاينة • ترتيب • حذف</div>
              </div>
              <div id="photo-sortable-grid" class="photo-sortable-grid"></div>
            </div>

            <!-- Videos -->
            <div class="pf-media-box">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <strong>🎥 فيديو العقار (اختياري)</strong>
                <span class="badge badge-neutral" id="pf-video-count">${videos.length} فيديو</span>
              </div>
              <div id="video-dropzone" class="dropzone" style="padding:18px;">
                <input id="video-file-input" type="file" accept="video/*" multiple class="hidden" />
                <div style="font-weight:800;font-size:13.5px;">انقر لإضافة فيديو أو عدة فيديوهات</div>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">معاينة تشغيل مباشرة وحذف في أي وقت</div>
              </div>
              <div id="video-list-grid" class="pf-video-grid"></div>
            </div>
          </div>
        `;

        const govEl = host.querySelector('#pf-gov');
        const areaEl = host.querySelector('#pf-area');
        govEl.onchange = () => {
          governorate = govEl.value;
          const matchingAreas = RE.GOVERNORATES[governorate] || [];
          if (area && !matchingAreas.includes(area)) {
            area = '';
          }
          markDirty();
          areaEl.innerHTML = renderAreaOptionsHtml();
        };
        areaEl.onchange = () => {
          area = areaEl.value;
          const matchedGov = RE.getGovernorateByArea(area);
          if (matchedGov && matchedGov !== governorate) {
            governorate = matchedGov;
            govEl.value = governorate;
          }
          markDirty();
        };

        host.querySelector('#pf-block').oninput = (e) => { block = e.target.value; markDirty(); };
        host.querySelector('#pf-avenue').oninput = (e) => { avenue = e.target.value; markDirty(); };
        host.querySelector('#pf-street').oninput = (e) => { street = e.target.value; markDirty(); };
        host.querySelector('#pf-plot').oninput = (e) => { plotNumber = e.target.value; markDirty(); };
        host.querySelector('#pf-house').oninput = (e) => { houseNumber = e.target.value; markDirty(); };

        const civilInputEl = host.querySelector('#pf-civil');
        const civilStatusEl = host.querySelector('#pf-civil-status');
        const kfinderEl = host.querySelector('#pf-kfinder');
        const gmapsEl = host.querySelector('#pf-gmaps');

        civilInputEl.oninput = () => {
          civilNumber = civilInputEl.value.replace(/[^\d]/g, '').slice(0, 8);
          if (civilInputEl.value !== civilNumber) civilInputEl.value = civilNumber;
          const valid8 = /^\d{8}$/.test(civilNumber);
          civilInputEl.classList.toggle('input-invalid', Boolean(civilNumber) && !valid8);
          if (!valid8) {
            paciStatusMsg = '';
            civilStatusEl.innerHTML = getCivilStatusHtml();
          }
          markDirty();
          if (valid8) {
            handleCivilNumberComplete(civilNumber);
          }
        };

        kfinderEl.addEventListener('change', () => {
          kuwaitFinderUrl = kfinderEl.value.trim();
          const coords = RE.adapters.parseCoordinates(kuwaitFinderUrl, kuwaitFinderUrl);
          if (coords) {
            lat = coords.lat;
            lng = coords.lng;
            googleMapsUrl = RE.adapters.buildExactGoogleMapsUrl(coords.lat, coords.lng);
            gmapsEl.value = googleMapsUrl;
            toast('✓ تم استخراج الإحداثيات وتوليد رابط Google Maps تلقائياً', 'success');
            renderGroup2();
            return;
          }
          markDirty();
        });

        gmapsEl.addEventListener('change', () => {
          googleMapsUrl = gmapsEl.value.trim();
          const coords = RE.adapters.parseCoordinates(googleMapsUrl, googleMapsUrl);
          if (coords) {
            lat = coords.lat;
            lng = coords.lng;
            googleMapsUrl = RE.adapters.buildExactGoogleMapsUrl(coords.lat, coords.lng);
            toast(`✓ تم التقاط الإحداثيات (${coords.lat}, ${coords.lng})`, 'info');
            renderGroup2();
            return;
          }
          markDirty();
        });

        host.querySelector('#btn-query-kfinder').onclick = async () => {
          const clean = civilNumber.trim();
          if (clean && !/^\d{8}$/.test(clean)) {
            civilInputEl.focus();
            return toast('الرقم الآلي يجب أن يتكون من 8 أرقام بالضبط', 'warning');
          }
          const targetUrl = clean
            ? RE.adapters.buildPaciCivilUrl(clean)
            : (kuwaitFinderUrl.trim() || 'https://gis.paci.gov.kw/');
          global.open(targetUrl, '_blank', 'noopener');
          if (clean) {
            await handleCivilNumberComplete(clean);
          }
        };

        host.querySelector('#btn-open-map-picker').onclick = openMapPickerModal;

        const geocodeBtn = host.querySelector('#btn-geocode-address');
        if (geocodeBtn) {
          geocodeBtn.onclick = async () => {
            if (formLocked) return toast('اضغط «تعديل البيانات» أولاً لتفعيل التعديل', 'info');
            if (!area && !governorate) {
              return toast('اختر المحافظة والمنطقة أولاً لجلب الإحداثيات', 'warning');
            }
            geocodeBtn.disabled = true;
            const prevHtml = geocodeBtn.innerHTML;
            geocodeBtn.innerHTML = '<span>⏳ جاري جلب الإحداثيات...</span>';
            try {
              const res = await RE.adapters.geocodeKuwaitAddress({
                governorate,
                area,
                block,
                avenue,
                street,
                plotNumber
              });
              if (res && res.ok && res.lat && res.lng) {
                lat = res.lat;
                lng = res.lng;
                googleMapsUrl = res.googleMapsUrl || RE.adapters.buildExactGoogleMapsUrl(lat, lng);
                if (!kuwaitFinderUrl && res.kuwaitFinderUrl) {
                  kuwaitFinderUrl = res.kuwaitFinderUrl;
                }
                markDirty();
                toast(
                  res.source === 'nominatim_kw'
                    ? `✓ تم تحديد الإحداثيات بدقة (${lat}, ${lng})`
                    : `✓ تم اعتماد إحداثيات مركز ${area || governorate} (${lat}, ${lng})`,
                  'success'
                );
                renderGroup2();
              } else {
                toast('تعذر جلب الإحداثيات تلقائياً — يمكنك تحديدها يدوياً من الخريطة', 'warning');
              }
            } finally {
              if (document.body.contains(geocodeBtn)) {
                geocodeBtn.disabled = false;
                geocodeBtn.innerHTML = prevHtml;
              }
            }
          };
        }

        // Photo Gallery Logic
        const photoGrid = host.querySelector('#photo-sortable-grid');
        const photoCount = host.querySelector('#pf-photo-count');
        const photoDropzone = host.querySelector('#photo-dropzone');
        const photoInput = host.querySelector('#photo-file-input');

        function renderPhotos() {
          photoCount.textContent = `${photos.length} صورة`;
          if (!photos.length) { photoGrid.innerHTML = ''; return; }
          if (!mainPhotoId || !photos.includes(mainPhotoId)) mainPhotoId = photos[0];
          photoGrid.innerHTML = photos.map((id, idx) => {
            const url = RE.ui.getPhotoUrl(id);
            const isMain = id === mainPhotoId;
            return `
              <div class="photo-tile ${isMain ? 'is-main' : ''}" draggable="true" data-idx="${idx}">
                <img src="${url}" alt="صورة ${idx + 1}" />
                <div class="photo-tile-overlay">
                  <div class="photo-tile-actions">
                    <button type="button" class="mini-pill-btn ${isMain ? 'main-active' : ''}" data-set-main="${esc(id)}">${isMain ? '★ رئيسية' : 'تعيين رئيسية'}</button>
                    <button type="button" class="mini-pill-btn" data-preview-photo="${idx}">معاينة</button>
                    <button type="button" class="mini-pill-btn danger" data-remove-photo="${esc(id)}">✕</button>
                  </div>
                </div>
              </div>
            `;
          }).join('');

          photoGrid.querySelectorAll('[data-set-main]').forEach((b) => {
            b.onclick = (e) => {
              e.stopPropagation();
              mainPhotoId = b.dataset.setMain;
              markDirty();
              renderPhotos();
            };
          });
          photoGrid.querySelectorAll('[data-preview-photo]').forEach((b) => {
            b.onclick = (e) => {
              e.stopPropagation();
              const ordered = photos.map((id) => ({ id, url: RE.ui.getPhotoUrl(id) })).filter((x) => x.url);
              RE.ui.openLightbox(ordered, Number(b.dataset.previewPhoto));
            };
          });
          photoGrid.querySelectorAll('[data-remove-photo]').forEach((b) => {
            b.onclick = (e) => {
              e.stopPropagation();
              const id = b.dataset.removePhoto;
              photos = photos.filter((x) => x !== id);
              if (mainPhotoId === id) mainPhotoId = photos[0] || '';
              markDirty();
              renderPhotos();
            };
          });
          photoGrid.querySelectorAll('.photo-tile').forEach((tile) => {
            tile.addEventListener('dragstart', (e) => {
              dragSrcIndex = Number(tile.dataset.idx);
              tile.classList.add('dragging');
              e.dataTransfer.effectAllowed = 'move';
            });
            tile.addEventListener('dragend', () => tile.classList.remove('dragging'));
            tile.addEventListener('dragover', (e) => { e.preventDefault(); });
            tile.addEventListener('drop', (e) => {
              e.preventDefault();
              const targetIdx = Number(tile.dataset.idx);
              if (dragSrcIndex === null || dragSrcIndex === targetIdx) return;
              const moved = photos.splice(dragSrcIndex, 1)[0];
              photos.splice(targetIdx, 0, moved);
              dragSrcIndex = null;
              markDirty();
              renderPhotos();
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
          markDirty();
          renderPhotos();
          toast(`تمت إضافة ${files.length} صورة`, 'success');
        }

        photoDropzone.onclick = () => photoInput.click();
        photoInput.onchange = (e) => { handlePhotoFiles(e.target.files); photoInput.value = ''; };
        photoDropzone.addEventListener('dragover', (e) => { e.preventDefault(); photoDropzone.classList.add('dragover'); });
        photoDropzone.addEventListener('dragleave', () => photoDropzone.classList.remove('dragover'));
        photoDropzone.addEventListener('drop', (e) => {
          e.preventDefault();
          photoDropzone.classList.remove('dragover');
          handlePhotoFiles(e.dataTransfer.files);
        });
        renderPhotos();

        // Video Gallery Logic
        const videoGrid = host.querySelector('#video-list-grid');
        const videoCount = host.querySelector('#pf-video-count');
        const videoDropzone = host.querySelector('#video-dropzone');
        const videoInput = host.querySelector('#video-file-input');

        function renderVideos() {
          videoCount.textContent = `${videos.length} فيديو`;
          if (!videos.length) { videoGrid.innerHTML = ''; return; }
          videoGrid.innerHTML = videos.map((id) => {
            const rec = RE.storage.getMediaCached(id);
            const url = RE.storage.getMediaUrl(id);
            return `
              <div class="pf-video-card">
                ${url ? `<video src="${url}" controls preload="metadata"></video>` : '<div style="padding:18px;text-align:center;color:var(--text-muted);">فيديو محفوظ</div>'}
                <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;gap:6px;">
                  <span style="font-size:11.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(rec?.name || 'فيديو')}</span>
                  <button type="button" class="btn btn-danger btn-sm" style="padding:2px 8px;font-size:11px;" data-remove-video="${esc(id)}">حذف</button>
                </div>
              </div>
            `;
          }).join('');

          videoGrid.querySelectorAll('[data-remove-video]').forEach((b) => {
            b.onclick = () => {
              const id = b.dataset.removeVideo;
              videos = videos.filter((x) => x !== id);
              markDirty();
              renderVideos();
            };
          });
        }

        async function handleVideoFiles(fileList) {
          const files = Array.from(fileList || []).filter((f) => f.type.startsWith('video/'));
          if (!files.length) return;
          for (const f of files) {
            const rec = await RE.storage.saveMedia({ blob: f, name: f.name, mime: f.type, size: f.size });
            videos.push(rec.id);
          }
          markDirty();
          renderVideos();
          toast(`تمت إضافة ${files.length} فيديو`, 'success');
        }

        videoDropzone.onclick = () => videoInput.click();
        videoInput.onchange = (e) => { handleVideoFiles(e.target.files); videoInput.value = ''; };
        videoDropzone.addEventListener('dragover', (e) => { e.preventDefault(); videoDropzone.classList.add('dragover'); });
        videoDropzone.addEventListener('dragleave', () => videoDropzone.classList.remove('dragover'));
        videoDropzone.addEventListener('drop', (e) => {
          e.preventDefault();
          videoDropzone.classList.remove('dragover');
          handleVideoFiles(e.dataTransfer.files);
        });
        renderVideos();
      }

      /* ===================== المجموعة الثالثة: خصائص موقع العقار ===================== */
      function renderGroup3() {
        const host = container.querySelector('#pf-group-3');
        if (!host) return;
        const activeSiteOpts = (state.sitePositionOptions || RE.DEFAULT_SITE_POSITIONS)
          .slice()
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .filter((o) => o.active !== false || (sitePosition && o.label === sitePosition));

        const legacyMissing = sitePosition && !activeSiteOpts.some((o) => o.label === sitePosition);

        host.innerHTML = `
          <div class="form-grid">
            <div class="field col-3">
              <label>المساحة الإجمالية للأرض (م²)</label>
              <input id="pf-land-size" type="number" min="0" step="any" class="input" placeholder="مثال: 600" value="${esc(siteSize)}" />
            </div>
            <div class="field col-3">
              <label>عرض الواجهة (م)</label>
              <input id="pf-frontage" type="number" min="0" step="any" class="input" placeholder="مثال: 20" value="${esc(frontageLength)}" />
            </div>
            <div class="field col-3">
              <label>عمق الأرض (م)</label>
              <input id="pf-depth" type="number" min="0" step="any" class="input" placeholder="مثال: 30" value="${esc(depth)}" />
            </div>
            <div class="field col-3">
              <label>موقع العقار</label>
              <select id="pf-site-pos" class="select">
                <option value="">— اختر موقع العقار —</option>
                ${legacyMissing ? `<option value="${esc(sitePosition)}" selected>${esc(sitePosition)} (سابق)</option>` : ''}
                ${activeSiteOpts.map((o) => `<option value="${esc(o.label)}" ${sitePosition === o.label ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
              </select>
            </div>
            <div class="field col-12">
              <label>ملاحظات الموقع</label>
              <input id="pf-site-notes" class="input" placeholder="أضف أي ملاحظات تخص موقع الأرض..." value="${esc(siteNotes)}" />
            </div>
          </div>
        `;

        host.querySelector('#pf-land-size').oninput = (e) => { siteSize = e.target.value; markDirty(); };
        host.querySelector('#pf-frontage').oninput = (e) => { frontageLength = e.target.value; markDirty(); };
        host.querySelector('#pf-depth').oninput = (e) => { depth = e.target.value; markDirty(); };
        host.querySelector('#pf-site-pos').onchange = (e) => { sitePosition = e.target.value; markDirty(); };
        host.querySelector('#pf-site-notes').oninput = (e) => { siteNotes = e.target.value; markDirty(); };
      }

      /* ===================== Live Revenue & ROI Summary Renderer ===================== */
      function paintRevenueSummaryInto(el) {
        if (!el) return;
        const calc = RE.calculatePropertyRevenue(buildSnapshotProperty());
        const cur = esc(state.settings?.currency || 'د.ك');
        const fmt = (n) => `${Number(n || 0).toLocaleString('en-US')} ${cur}`;
        const fmtPct = (v) => (v !== null && v !== undefined ? `${v}%` : 'يتطلب تحديد مبلغ الحد أو النهائي');

        el.innerHTML = `
          <div class="pf-roi-grid">
            <div class="pf-roi-card">
              <span class="pf-roi-lbl">الدخل الشهري الفعلي</span>
              <strong class="pf-roi-val">${fmt(calc.actualMonthly)}</strong>
            </div>
            <div class="pf-roi-card">
              <span class="pf-roi-lbl">الدخل السنوي الفعلي</span>
              <strong class="pf-roi-val">${fmt(calc.actualAnnual)}</strong>
            </div>
            <div class="pf-roi-card">
              <span class="pf-roi-lbl">الدخل الشهري المتوقع</span>
              <strong class="pf-roi-val">${fmt(calc.expectedMonthly)}</strong>
            </div>
            <div class="pf-roi-card">
              <span class="pf-roi-lbl">الدخل السنوي المتوقع</span>
              <strong class="pf-roi-val">${fmt(calc.expectedAnnual)}</strong>
            </div>
            <div class="pf-roi-card accent">
              <span class="pf-roi-lbl">العائد السنوي الفعلي (قبل المصاريف)</span>
              <strong class="pf-roi-val">${esc(fmtPct(calc.actualYield))}</strong>
            </div>
            <div class="pf-roi-card accent">
              <span class="pf-roi-lbl">العائد السنوي المتوقع (قبل المصاريف)</span>
              <strong class="pf-roi-val">${esc(fmtPct(calc.expectedYield))}</strong>
            </div>
          </div>
          ${!calc.hasValidPrice ? '<div style="font-size:12px;color:var(--text-muted);margin-top:8px;">ملاحظة: يتم احتساب العائد السنوي تلقائياً فقط عند اختيار «حد» أو «نهائي» وإدخال مبلغ صالح في المجموعة الخامسة.</div>' : ''}
        `;
      }

      function renderMultiRevenueBlock(host, allowApartments) {
        const revBox = document.createElement('div');
        revBox.style.marginTop = '16px';
        revBox.style.paddingTop = '16px';
        revBox.style.borderTop = '1px solid var(--border-color)';

        function paintRev() {
          const isDetailed = revenue.mode === 'detailed';
          const showBasementRow = specs.hasBasement === 'yes';

          revBox.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
              <div>
                <h4 style="margin:0;font-size:15px;">الإيرادات وحساب العائد السنوي</h4>
                <span style="font-size:12px;color:var(--text-secondary);">اختر طريقة الإدخال (يُعتمد الوضع المختار فقط دون تكرار الاحتساب)</span>
              </div>
              <div class="pf-rev-tabs">
                <button type="button" class="btn btn-sm ${!isDetailed ? 'btn-primary' : 'btn-outline'}" data-rev-mode="total">الإدخال الإجمالي</button>
                <button type="button" class="btn btn-sm ${isDetailed ? 'btn-primary' : 'btn-outline'}" data-rev-mode="detailed">الإدخال التفصيلي</button>
              </div>
            </div>

            ${!isDetailed ? `
              <div class="form-grid">
                <div class="field col-6">
                  <label>إجمالي الدخل الشهري الفعلي (د.ك)</label>
                  <input id="rev-total-actual" type="number" min="0" step="any" class="input" placeholder="مثال: 14500" value="${esc(revenue.totalActualMonthly)}" />
                </div>
                <div class="field col-6">
                  <label>إجمالي الدخل الشهري المتوقع عند اكتمال التأجير (د.ك)</label>
                  <input id="rev-total-expected" type="number" min="0" step="any" class="input" placeholder="مثال: 16000" value="${esc(revenue.totalExpectedMonthly)}" />
                </div>
              </div>
            ` : `
              <div style="display:flex;flex-direction:column;gap:14px;">
                ${allowApartments ? `
                  <div class="pf-unit-group">
                    <div class="pf-unit-header">
                      <strong>الشقق</strong>
                      <button type="button" id="add-apt-row" class="btn btn-outline btn-sm">+ إضافة شقة / مجموعة شقق</button>
                    </div>
                    ${revenue.detailed.apartments.length ? revenue.detailed.apartments.map((row, idx) => `
                      <div class="pf-unit-row">
                        <input class="input" placeholder="نوع الشقة (مثال: غرفتين وصالة)" value="${esc(row.type || '')}" data-apt-type="${idx}" />
                        <input class="input" type="number" min="1" placeholder="العدد" value="${esc(row.count || 1)}" data-apt-count="${idx}" />
                        <select class="select" data-apt-status="${idx}">
                          <option value="rented" ${row.rentalStatus === 'rented' ? 'selected' : ''}>مؤجرة</option>
                          <option value="vacant" ${row.rentalStatus === 'vacant' ? 'selected' : ''}>شاغرة</option>
                        </select>
                        ${row.rentalStatus === 'rented'
                          ? `<input class="input" type="number" min="0" step="any" placeholder="إيجار الشقة الواحدة (د.ك)" value="${esc(row.actualRent || '')}" data-apt-actual="${idx}" />`
                          : `<input class="input" type="number" min="0" step="any" placeholder="الإيجار المتوقع للشاغرة (د.ك)" value="${esc(row.expectedRent || '')}" data-apt-expected="${idx}" />`}
                        <button type="button" class="btn btn-danger btn-sm" data-apt-del="${idx}">حذف</button>
                      </div>
                    `).join('') : '<div style="font-size:12px;color:var(--text-muted);">اضغط (+) لإضافة مجموعة شقق متشابهة أو تسجيل شقة بإيجار مختلف مستقلاً</div>'}
                  </div>
                ` : ''}

                <!-- المحلات -->
                <div class="pf-unit-group">
                  <div class="pf-unit-header">
                    <strong>المحلات</strong>
                    <button type="button" id="add-shop-row" class="btn btn-outline btn-sm">+ إضافة محل</button>
                  </div>
                  ${revenue.detailed.shops.length ? revenue.detailed.shops.map((row, idx) => `
                    <div class="pf-unit-row">
                      <input class="input" placeholder="رقم المحل" value="${esc(row.shopNo || '')}" data-shop-no="${idx}" />
                      <select class="select" data-shop-status="${idx}">
                        <option value="rented" ${row.rentalStatus === 'rented' ? 'selected' : ''}>مؤجر</option>
                        <option value="vacant" ${row.rentalStatus === 'vacant' ? 'selected' : ''}>شاغر</option>
                      </select>
                      ${row.rentalStatus === 'rented'
                        ? `<input class="input" type="number" min="0" step="any" placeholder="الإيجار الشهري الفعلي (د.ك)" value="${esc(row.actualRent || '')}" data-shop-actual="${idx}" />`
                        : `<input class="input" type="number" min="0" step="any" placeholder="الإيجار الشهري المتوقع (د.ك)" value="${esc(row.expectedRent || '')}" data-shop-expected="${idx}" />`}
                      <button type="button" class="btn btn-danger btn-sm" data-shop-del="${idx}">حذف</button>
                    </div>
                  `).join('') : '<div style="font-size:12px;color:var(--text-muted);">لا توجد محلات مضافة</div>'}
                </div>

                <!-- المكاتب -->
                <div class="pf-unit-group">
                  <div class="pf-unit-header">
                    <strong>المكاتب</strong>
                    <button type="button" id="add-office-row" class="btn btn-outline btn-sm">+ إضافة مكتب</button>
                  </div>
                  ${revenue.detailed.offices.length ? revenue.detailed.offices.map((row, idx) => `
                    <div class="pf-unit-row">
                      <input class="input" placeholder="رقم المكتب" value="${esc(row.officeNo || '')}" data-off-no="${idx}" />
                      <select class="select" data-off-status="${idx}">
                        <option value="rented" ${row.rentalStatus === 'rented' ? 'selected' : ''}>مؤجر</option>
                        <option value="vacant" ${row.rentalStatus === 'vacant' ? 'selected' : ''}>شاغر</option>
                      </select>
                      ${row.rentalStatus === 'rented'
                        ? `<input class="input" type="number" min="0" step="any" placeholder="الإيجار الشهري الفعلي (د.ك)" value="${esc(row.actualRent || '')}" data-off-actual="${idx}" />`
                        : `<input class="input" type="number" min="0" step="any" placeholder="الإيجار الشهري المتوقع (د.ك)" value="${esc(row.expectedRent || '')}" data-off-expected="${idx}" />`}
                      <button type="button" class="btn btn-danger btn-sm" data-off-del="${idx}">حذف</button>
                    </div>
                  `).join('') : '<div style="font-size:12px;color:var(--text-muted);">لا توجد مكاتب مضافة</div>'}
                </div>

                ${showBasementRow ? `
                  <div class="pf-unit-group">
                    <div class="pf-unit-header"><strong>السرداب</strong></div>
                    <div class="pf-unit-row">
                      <select class="select" id="rev-basement-status">
                        <option value="none" ${revenue.detailed.basement.rentalStatus === 'none' ? 'selected' : ''}>غير مؤجر للاستثمار</option>
                        <option value="rented" ${revenue.detailed.basement.rentalStatus === 'rented' ? 'selected' : ''}>مؤجر</option>
                        <option value="vacant" ${revenue.detailed.basement.rentalStatus === 'vacant' ? 'selected' : ''}>شاغر</option>
                      </select>
                      ${revenue.detailed.basement.rentalStatus === 'rented'
                        ? `<input class="input" id="rev-basement-actual" type="number" min="0" step="any" placeholder="الإيجار الشهري الفعلي (د.ك)" value="${esc(revenue.detailed.basement.actualRent || '')}" />`
                        : revenue.detailed.basement.rentalStatus === 'vacant'
                          ? `<input class="input" id="rev-basement-expected" type="number" min="0" step="any" placeholder="الإيجار الشهري المتوقع (د.ك)" value="${esc(revenue.detailed.basement.expectedRent || '')}" />`
                          : '<span style="font-size:12px;color:var(--text-muted);">لا يدخل ضمن الإيرادات</span>'}
                    </div>
                  </div>
                ` : ''}
              </div>
            `}

            <div id="pf-roi-summary-box" style="margin-top:14px;"></div>
          `;

          paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box'));

          revBox.querySelectorAll('[data-rev-mode]').forEach((b) => {
            b.onclick = () => {
              revenue.mode = b.dataset.revMode;
              markDirty();
              paintRev();
            };
          });

          const totalAct = revBox.querySelector('#rev-total-actual');
          const totalExp = revBox.querySelector('#rev-total-expected');
          if (totalAct) totalAct.oninput = () => { revenue.totalActualMonthly = totalAct.value; markDirty(); paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box')); };
          if (totalExp) totalExp.oninput = () => { revenue.totalExpectedMonthly = totalExp.value; markDirty(); paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box')); };

          // Apartments bindings
          const addAptBtn = revBox.querySelector('#add-apt-row');
          if (addAptBtn) {
            addAptBtn.onclick = () => {
              revenue.detailed.apartments.push({ id: RE.storage.uid('ap'), type: '', count: 1, rentalStatus: 'rented', actualRent: '', expectedRent: '' });
              markDirty();
              paintRev();
            };
          }
          revBox.querySelectorAll('[data-apt-type]').forEach((i) => { i.oninput = () => { revenue.detailed.apartments[Number(i.dataset.aptType)].type = i.value; markDirty(); }; });
          revBox.querySelectorAll('[data-apt-count]').forEach((i) => {
            i.oninput = () => {
              revenue.detailed.apartments[Number(i.dataset.aptCount)].count = i.value;
              markDirty();
              paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box'));
            };
          });
          revBox.querySelectorAll('[data-apt-status]').forEach((s) => {
            s.onchange = () => {
              revenue.detailed.apartments[Number(s.dataset.aptStatus)].rentalStatus = s.value;
              markDirty();
              paintRev();
            };
          });
          revBox.querySelectorAll('[data-apt-actual]').forEach((i) => {
            i.oninput = () => {
              revenue.detailed.apartments[Number(i.dataset.aptActual)].actualRent = i.value;
              markDirty();
              paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box'));
            };
          });
          revBox.querySelectorAll('[data-apt-expected]').forEach((i) => {
            i.oninput = () => {
              revenue.detailed.apartments[Number(i.dataset.aptExpected)].expectedRent = i.value;
              markDirty();
              paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box'));
            };
          });
          revBox.querySelectorAll('[data-apt-del]').forEach((b) => {
            b.onclick = () => { revenue.detailed.apartments.splice(Number(b.dataset.aptDel), 1); markDirty(); paintRev(); };
          });

          // Shops bindings
          const addShopBtn = revBox.querySelector('#add-shop-row');
          if (addShopBtn) {
            addShopBtn.onclick = () => {
              revenue.detailed.shops.push({ id: RE.storage.uid('sh'), shopNo: '', rentalStatus: 'rented', actualRent: '', expectedRent: '' });
              markDirty();
              paintRev();
            };
          }
          revBox.querySelectorAll('[data-shop-no]').forEach((i) => { i.oninput = () => { revenue.detailed.shops[Number(i.dataset.shopNo)].shopNo = i.value; markDirty(); }; });
          revBox.querySelectorAll('[data-shop-status]').forEach((s) => {
            s.onchange = () => { revenue.detailed.shops[Number(s.dataset.shopStatus)].rentalStatus = s.value; markDirty(); paintRev(); };
          });
          revBox.querySelectorAll('[data-shop-actual]').forEach((i) => {
            i.oninput = () => { revenue.detailed.shops[Number(i.dataset.shopActual)].actualRent = i.value; markDirty(); paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box')); };
          });
          revBox.querySelectorAll('[data-shop-expected]').forEach((i) => {
            i.oninput = () => { revenue.detailed.shops[Number(i.dataset.shopExpected)].expectedRent = i.value; markDirty(); paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box')); };
          });
          revBox.querySelectorAll('[data-shop-del]').forEach((b) => {
            b.onclick = () => { revenue.detailed.shops.splice(Number(b.dataset.shopDel), 1); markDirty(); paintRev(); };
          });

          // Offices bindings
          const addOfficeBtn = revBox.querySelector('#add-office-row');
          if (addOfficeBtn) {
            addOfficeBtn.onclick = () => {
              revenue.detailed.offices.push({ id: RE.storage.uid('of'), officeNo: '', rentalStatus: 'rented', actualRent: '', expectedRent: '' });
              markDirty();
              paintRev();
            };
          }
          revBox.querySelectorAll('[data-off-no]').forEach((i) => { i.oninput = () => { revenue.detailed.offices[Number(i.dataset.offNo)].officeNo = i.value; markDirty(); }; });
          revBox.querySelectorAll('[data-off-status]').forEach((s) => {
            s.onchange = () => { revenue.detailed.offices[Number(s.dataset.offStatus)].rentalStatus = s.value; markDirty(); paintRev(); };
          });
          revBox.querySelectorAll('[data-off-actual]').forEach((i) => {
            i.oninput = () => { revenue.detailed.offices[Number(i.dataset.offActual)].actualRent = i.value; markDirty(); paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box')); };
          });
          revBox.querySelectorAll('[data-off-expected]').forEach((i) => {
            i.oninput = () => { revenue.detailed.offices[Number(i.dataset.offExpected)].expectedRent = i.value; markDirty(); paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box')); };
          });
          revBox.querySelectorAll('[data-off-del]').forEach((b) => {
            b.onclick = () => { revenue.detailed.offices.splice(Number(b.dataset.offDel), 1); markDirty(); paintRev(); };
          });

          // Basement bindings
          const baseStatusEl = revBox.querySelector('#rev-basement-status');
          if (baseStatusEl) {
            baseStatusEl.onchange = () => { revenue.detailed.basement.rentalStatus = baseStatusEl.value; markDirty(); paintRev(); };
          }
          const baseAct = revBox.querySelector('#rev-basement-actual');
          if (baseAct) baseAct.oninput = () => { revenue.detailed.basement.actualRent = baseAct.value; markDirty(); paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box')); };
          const baseExp = revBox.querySelector('#rev-basement-expected');
          if (baseExp) baseExp.oninput = () => { revenue.detailed.basement.expectedRent = baseExp.value; markDirty(); paintRevenueSummaryInto(revBox.querySelector('#pf-roi-summary-box')); };
        }

        paintRev();
        host.appendChild(revBox);
      }

      function renderSimpleRevenueBlock(host) {
        const revBox = document.createElement('div');
        revBox.style.marginTop = '14px';
        revBox.style.paddingTop = '14px';
        revBox.style.borderTop = '1px solid var(--border-color)';

        const statusVal = specs.rentalStatus || 'vacant';
        const isRented = statusVal === 'rented';

        revBox.innerHTML = `
          <div class="form-grid" style="margin-bottom:12px;">
            ${isRented ? `
              <div class="field col-6">
                <label>الإيجار الشهري الفعلي (د.ك)</label>
                <input id="srev-actual" type="number" min="0" step="any" class="input" placeholder="مثال: 550" value="${esc(revenue.actualRent || '')}" />
              </div>
            ` : `
              <div class="field col-6">
                <label>الإيجار الشهري المتوقع (د.ك)</label>
                <input id="srev-expected" type="number" min="0" step="any" class="input" placeholder="مثال: 600" value="${esc(revenue.expectedRent || '')}" />
              </div>
            `}
          </div>
          <div id="pf-simple-roi-box"></div>
        `;

        const roiBox = revBox.querySelector('#pf-simple-roi-box');
        function paintSimpleRoi() {
          const calc = RE.calculatePropertyRevenue(buildSnapshotProperty());
          const cur = esc(state.settings?.currency || 'د.ك');
          const annual = isRented ? calc.actualAnnual : calc.expectedAnnual;
          const yieldVal = isRented ? calc.actualYield : calc.expectedYield;
          roiBox.innerHTML = `
            <div class="pf-roi-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
              <div class="pf-roi-card">
                <span class="pf-roi-lbl">${isRented ? 'الدخل السنوي الفعلي' : 'الدخل السنوي المتوقع'}</span>
                <strong class="pf-roi-val">${Number(annual || 0).toLocaleString('en-US')} ${cur}</strong>
              </div>
              <div class="pf-roi-card accent">
                <span class="pf-roi-lbl">العائد السنوي</span>
                <strong class="pf-roi-val">${yieldVal !== null ? `${yieldVal}%` : 'يتطلب تحديد مبلغ الحد أو النهائي'}</strong>
              </div>
            </div>
          `;
        }
        paintSimpleRoi();

        const actEl = revBox.querySelector('#srev-actual');
        const expEl = revBox.querySelector('#srev-expected');
        if (actEl) actEl.oninput = () => { revenue.actualRent = actEl.value; markDirty(); paintSimpleRoi(); };
        if (expEl) expEl.oninput = () => { revenue.expectedRent = expEl.value; markDirty(); paintSimpleRoi(); };
        host.appendChild(revBox);
      }

      function renderAdditionalNotesBlock(host) {
        const div = document.createElement('div');
        div.style.marginTop = '16px';
        div.innerHTML = `
          <div class="field">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
              <label style="margin:0;">ملاحظات إضافية والوصف التسويقي <span style="font-weight:600;color:var(--text-muted);font-size:12px;">(اختياري)</span></label>
              <button type="button" id="btn-ai-describe" class="btn btn-outline btn-sm">✨ صياغة وصف تسويقي بالذكاء الاصطناعي</button>
            </div>
            <textarea id="pf-additional-notes" class="textarea" style="min-height:86px;" placeholder="أضف أي ملاحظات أو تفاصيل إضافية تخص العقار...">${esc(additionalNotes)}</textarea>
          </div>
        `;
        const notesEl = div.querySelector('#pf-additional-notes');
        notesEl.oninput = (e) => {
          additionalNotes = e.target.value;
          markDirty();
        };
        const aiDescBtn = div.querySelector('#btn-ai-describe');
        if (aiDescBtn) {
          aiDescBtn.onclick = async () => {
            if (formLocked) return toast('اضغط «تعديل البيانات» أولاً لتفعيل التعديل', 'info');
            aiDescBtn.disabled = true;
            const origText = aiDescBtn.textContent;
            aiDescBtn.textContent = '⏳ جاري صياغة الوصف...';
            try {
              const res = await RE.adapters.generatePropertyMarketingCopy(buildSnapshotProperty());
              if (res && res.text) {
                additionalNotes = res.text;
                notesEl.value = res.text;
                markDirty();
                toast(
                  res.mode === 'gemini_live'
                    ? `✓ تمت صياغة الوصف التسويقي عبر Gemini AI (${res.modelUsed || '3.8-flash'})`
                    : '✓ تمت صياغة الوصف التسويقي الذكي من بيانات العقار',
                  'success'
                );
              }
            } finally {
              if (document.body.contains(aiDescBtn)) {
                aiDescBtn.disabled = false;
                aiDescBtn.textContent = origText;
              }
            }
          };
        }
        host.appendChild(div);
      }

      /* ===================== المجموعة الرابعة: مواصفات العقار حسب النوع ===================== */
      function renderGroup4() {
        const host = container.querySelector('#pf-group-4');
        if (!host) return;
        const typeCfg = getCurrentTypeCfg();
        host.innerHTML = '';

        if (selectedTypeId === 'land') {
          host.innerHTML = '<div style="font-size:13px;color:var(--text-secondary);">الأرض الفضاء تكتفي ببيانات العنوان وخصائص موقع الأرض أعلاه دون مواصفات مبانٍ.</div>';
          renderAdditionalNotesBlock(host);
          return;
        }

        if (selectedTypeId === 'house') {
          const flVal = specs.floorsCount || '';
          const isOtherFloor = flVal === 'أخرى';
          host.innerHTML = `
            <div class="form-grid">
              <div class="field col-4">
                <label>عدد الأدوار</label>
                <select id="sp-house-floors" class="select">
                  <option value="">— اختر —</option>
                  ${RE.HOUSE_FLOORS.map((f) => `<option value="${esc(f)}" ${flVal === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}
                </select>
                ${isOtherFloor ? `<input id="sp-house-floors-other" class="input" style="margin-top:6px;" placeholder="حدد عدد الأدوار" value="${esc(specs.floorsOther || '')}" />` : ''}
              </div>
              <div class="field col-4">
                <label>وجود سرداب</label>
                <select id="sp-house-basement" class="select">
                  <option value="">— اختر —</option>
                  <option value="yes" ${specs.hasBasement === 'yes' ? 'selected' : ''}>نعم</option>
                  <option value="no" ${specs.hasBasement === 'no' ? 'selected' : ''}>لا</option>
                </select>
              </div>
              <div class="field col-4">
                <label>وجود مصعد</label>
                <select id="sp-house-elevator" class="select">
                  <option value="">— اختر —</option>
                  <option value="yes" ${specs.hasElevator === 'yes' ? 'selected' : ''}>نعم</option>
                  <option value="no" ${specs.hasElevator === 'no' ? 'selected' : ''}>لا</option>
                </select>
              </div>
              <div class="field col-4">
                <label>عمر المبنى (بالسنوات)</label>
                <input id="sp-house-age" type="number" min="0" class="input" placeholder="مثال: 5" value="${esc(specs.buildingAge ?? '')}" />
              </div>
              <div class="field col-4">
                <label>مساحة البناء (م²)</label>
                <input id="sp-house-built" type="number" min="0" step="any" class="input" placeholder="مثال: 1100" value="${esc(specs.builtArea ?? '')}" />
              </div>
              <div class="field col-4">
                <label>عدد مواقف السيارات</label>
                <input id="sp-house-parking" type="number" min="0" class="input" placeholder="مثال: 4" value="${esc(specs.parkingCount ?? '')}" />
              </div>
              <div class="field col-6">
                <label>حالة المبنى</label>
                <select id="sp-house-cond" class="select">
                  <option value="">— اختر —</option>
                  ${RE.BUILDING_CONDITIONS.map((c) => `<option value="${esc(c)}" ${specs.buildingCondition === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>نظام السكن</label>
                <select id="sp-house-sys" class="select">
                  <option value="">— اختر —</option>
                  ${RE.HOUSING_SYSTEMS.map((s) => `<option value="${esc(s)}" ${specs.housingSystem === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
                </select>
              </div>
            </div>
          `;
          host.querySelector('#sp-house-floors').onchange = (e) => { specs.floorsCount = e.target.value; markDirty(); renderGroup4(); };
          const oth = host.querySelector('#sp-house-floors-other');
          if (oth) oth.oninput = (e) => { specs.floorsOther = e.target.value; markDirty(); };
          host.querySelector('#sp-house-basement').onchange = (e) => { specs.hasBasement = e.target.value; markDirty(); };
          host.querySelector('#sp-house-elevator').onchange = (e) => { specs.hasElevator = e.target.value; markDirty(); };
          host.querySelector('#sp-house-age').oninput = (e) => { specs.buildingAge = e.target.value; markDirty(); };
          host.querySelector('#sp-house-built').oninput = (e) => { specs.builtArea = e.target.value; markDirty(); };
          host.querySelector('#sp-house-parking').oninput = (e) => { specs.parkingCount = e.target.value; markDirty(); };
          host.querySelector('#sp-house-cond').onchange = (e) => { specs.buildingCondition = e.target.value; markDirty(); };
          host.querySelector('#sp-house-sys').onchange = (e) => { specs.housingSystem = e.target.value; markDirty(); };
          renderAdditionalNotesBlock(host);
          return;
        }

        if (selectedTypeId === 'building') {
          const flVal = specs.floorsCount || '';
          host.innerHTML = `
            <div class="form-grid">
              <div class="field col-4">
                <label>عدد الأدوار</label>
                <select id="sp-bld-floors" class="select">
                  <option value="">— اختر (1 إلى 50) —</option>
                  ${FLOORS_1_50.map((f) => `<option value="${esc(f)}" ${String(flVal) === String(f) ? 'selected' : ''}>${esc(f)}</option>`).join('')}
                </select>
                <span class="field-hint">السرداب مستقل ولا يدخل ضمن عدد الأدوار</span>
                ${flVal === 'أخرى' ? `<input id="sp-bld-floors-other" class="input" style="margin-top:6px;" placeholder="حدد عدد الأدوار" value="${esc(specs.floorsOther || '')}" />` : ''}
              </div>
              <div class="field col-4">
                <label>وجود سرداب</label>
                <select id="sp-bld-basement" class="select">
                  <option value="">— اختر —</option>
                  <option value="yes" ${specs.hasBasement === 'yes' ? 'selected' : ''}>نعم</option>
                  <option value="no" ${specs.hasBasement === 'no' ? 'selected' : ''}>لا</option>
                </select>
              </div>
              <div class="field col-4">
                <label>عمر المبنى (بالسنوات)</label>
                <input id="sp-bld-age" type="number" min="0" class="input" value="${esc(specs.buildingAge ?? '')}" />
              </div>
              <div class="field col-4">
                <label>حالة المبنى</label>
                <select id="sp-bld-cond" class="select">
                  <option value="">— اختر —</option>
                  ${RE.BUILDING_CONDITIONS.map((c) => `<option value="${esc(c)}" ${specs.buildingCondition === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-4">
                <label>عدد المصاعد</label>
                <input id="sp-bld-elev" type="number" min="0" class="input" value="${esc(specs.elevatorsCount ?? '')}" />
              </div>
              <div class="field col-4">
                <label>عدد مواقف السيارات</label>
                <input id="sp-bld-park" type="number" min="0" class="input" value="${esc(specs.parkingCount ?? '')}" />
              </div>
            </div>
          `;
          host.querySelector('#sp-bld-floors').onchange = (e) => { specs.floorsCount = e.target.value; markDirty(); renderGroup4(); };
          const bOth = host.querySelector('#sp-bld-floors-other');
          if (bOth) bOth.oninput = (e) => { specs.floorsOther = e.target.value; markDirty(); };
          host.querySelector('#sp-bld-basement').onchange = (e) => { specs.hasBasement = e.target.value; markDirty(); renderGroup4(); };
          host.querySelector('#sp-bld-age').oninput = (e) => { specs.buildingAge = e.target.value; markDirty(); };
          host.querySelector('#sp-bld-cond').onchange = (e) => { specs.buildingCondition = e.target.value; markDirty(); };
          host.querySelector('#sp-bld-elev').oninput = (e) => { specs.elevatorsCount = e.target.value; markDirty(); };
          host.querySelector('#sp-bld-park').oninput = (e) => { specs.parkingCount = e.target.value; markDirty(); };

          renderMultiRevenueBlock(host, true);
          renderAdditionalNotesBlock(host);
          return;
        }

        if (selectedTypeId === 'complex') {
          const flVal = specs.floorsCount || '';
          host.innerHTML = `
            <div class="form-grid">
              <div class="field col-4">
                <label>نوع المجمع</label>
                <select id="sp-cmp-type" class="select">
                  <option value="">— اختر —</option>
                  ${RE.COMPLEX_TYPES.map((c) => `<option value="${esc(c)}" ${specs.complexType === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-4">
                <label>عدد الأدوار</label>
                <select id="sp-cmp-floors" class="select">
                  <option value="">— اختر (1 إلى 50) —</option>
                  ${FLOORS_1_50.map((f) => `<option value="${esc(f)}" ${String(flVal) === String(f) ? 'selected' : ''}>${esc(f)}</option>`).join('')}
                </select>
                ${flVal === 'أخرى' ? `<input id="sp-cmp-floors-other" class="input" style="margin-top:6px;" placeholder="حدد عدد الأدوار" value="${esc(specs.floorsOther || '')}" />` : ''}
              </div>
              <div class="field col-4">
                <label>عمر المبنى (بالسنوات)</label>
                <input id="sp-cmp-age" type="number" min="0" class="input" value="${esc(specs.buildingAge ?? '')}" />
              </div>
              <div class="field col-3">
                <label>حالة المبنى</label>
                <select id="sp-cmp-cond" class="select">
                  <option value="">— اختر —</option>
                  ${RE.BUILDING_CONDITIONS.map((c) => `<option value="${esc(c)}" ${specs.buildingCondition === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-3">
                <label>عدد المصاعد</label>
                <input id="sp-cmp-elev" type="number" min="0" class="input" value="${esc(specs.elevatorsCount ?? '')}" />
              </div>
              <div class="field col-3">
                <label>وجود سرداب</label>
                <select id="sp-cmp-basement" class="select">
                  <option value="">— اختر —</option>
                  <option value="yes" ${specs.hasBasement === 'yes' ? 'selected' : ''}>نعم</option>
                  <option value="no" ${specs.hasBasement === 'no' ? 'selected' : ''}>لا</option>
                </select>
              </div>
              <div class="field col-3">
                <label>وجود مواقف خاصة</label>
                <select id="sp-cmp-priv-park" class="select">
                  <option value="">— اختر —</option>
                  <option value="yes" ${specs.hasPrivateParking === 'yes' ? 'selected' : ''}>نعم</option>
                  <option value="no" ${specs.hasPrivateParking === 'no' ? 'selected' : ''}>لا</option>
                </select>
              </div>
              ${specs.hasPrivateParking === 'yes' ? `
                <div class="field col-4">
                  <label>عدد المواقف</label>
                  <input id="sp-cmp-park-count" type="number" min="0" class="input" value="${esc(specs.parkingCount ?? '')}" />
                </div>
              ` : ''}
            </div>
          `;
          host.querySelector('#sp-cmp-type').onchange = (e) => { specs.complexType = e.target.value; markDirty(); };
          host.querySelector('#sp-cmp-floors').onchange = (e) => { specs.floorsCount = e.target.value; markDirty(); renderGroup4(); };
          const cOth = host.querySelector('#sp-cmp-floors-other');
          if (cOth) cOth.oninput = (e) => { specs.floorsOther = e.target.value; markDirty(); };
          host.querySelector('#sp-cmp-age').oninput = (e) => { specs.buildingAge = e.target.value; markDirty(); };
          host.querySelector('#sp-cmp-cond').onchange = (e) => { specs.buildingCondition = e.target.value; markDirty(); };
          host.querySelector('#sp-cmp-elev').oninput = (e) => { specs.elevatorsCount = e.target.value; markDirty(); };
          host.querySelector('#sp-cmp-basement').onchange = (e) => { specs.hasBasement = e.target.value; markDirty(); renderGroup4(); };
          host.querySelector('#sp-cmp-priv-park').onchange = (e) => { specs.hasPrivateParking = e.target.value; markDirty(); renderGroup4(); };
          const cPark = host.querySelector('#sp-cmp-park-count');
          if (cPark) cPark.oninput = (e) => { specs.parkingCount = e.target.value; markDirty(); };

          renderMultiRevenueBlock(host, false);
          renderAdditionalNotesBlock(host);
          return;
        }

        if (selectedTypeId === 'apartment') {
          if (!specs.rentalStatus) specs.rentalStatus = 'vacant';
          host.innerHTML = `
            <div class="form-grid">
              <div class="field col-3">
                <label>رقم الدور</label>
                <input id="sp-ap-floor" class="input" placeholder="مثال: 7" value="${esc(specs.floorNumber ?? '')}" />
              </div>
              <div class="field col-3">
                <label>رقم الشقة</label>
                <input id="sp-ap-no" class="input" placeholder="مثال: 702" value="${esc(specs.unitNumber ?? '')}" />
              </div>
              <div class="field col-3">
                <label>المساحة (م²)</label>
                <input id="sp-ap-area" type="number" min="0" step="any" class="input" placeholder="مثال: 145" value="${esc(specs.unitArea ?? '')}" />
              </div>
              <div class="field col-3">
                <label>عدد مواقف السيارات</label>
                <input id="sp-ap-park" type="number" min="0" class="input" value="${esc(specs.parkingCount ?? '')}" />
              </div>
              <div class="field col-4">
                <label>عدد غرف النوم</label>
                <input id="sp-ap-beds" type="number" min="0" class="input" value="${esc(specs.bedrooms ?? '')}" />
              </div>
              <div class="field col-4">
                <label>عدد الصالات</label>
                <input id="sp-ap-halls" type="number" min="0" class="input" value="${esc(specs.livingRooms ?? '')}" />
              </div>
              <div class="field col-4">
                <label>عدد الحمامات</label>
                <input id="sp-ap-baths" type="number" min="0" class="input" value="${esc(specs.bathrooms ?? '')}" />
              </div>
              <div class="field col-6">
                <label>حالة الشقة</label>
                <select id="sp-ap-cond" class="select">
                  <option value="">— اختر —</option>
                  ${RE.APARTMENT_CONDITIONS.map((c) => `<option value="${esc(c)}" ${specs.apartmentCondition === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>حالة التأجير</label>
                <select id="sp-ap-rental" class="select">
                  <option value="rented" ${specs.rentalStatus === 'rented' ? 'selected' : ''}>مؤجرة</option>
                  <option value="vacant" ${specs.rentalStatus === 'vacant' ? 'selected' : ''}>شاغرة</option>
                </select>
              </div>
            </div>
          `;
          host.querySelector('#sp-ap-floor').oninput = (e) => { specs.floorNumber = e.target.value; markDirty(); };
          host.querySelector('#sp-ap-no').oninput = (e) => { specs.unitNumber = e.target.value; markDirty(); };
          host.querySelector('#sp-ap-area').oninput = (e) => { specs.unitArea = e.target.value; markDirty(); };
          host.querySelector('#sp-ap-park').oninput = (e) => { specs.parkingCount = e.target.value; markDirty(); };
          host.querySelector('#sp-ap-beds').oninput = (e) => { specs.bedrooms = e.target.value; markDirty(); };
          host.querySelector('#sp-ap-halls').oninput = (e) => { specs.livingRooms = e.target.value; markDirty(); };
          host.querySelector('#sp-ap-baths').oninput = (e) => { specs.bathrooms = e.target.value; markDirty(); };
          host.querySelector('#sp-ap-cond').onchange = (e) => { specs.apartmentCondition = e.target.value; markDirty(); };
          host.querySelector('#sp-ap-rental').onchange = (e) => {
            specs.rentalStatus = e.target.value;
            revenue.rentalStatus = e.target.value;
            markDirty();
            renderGroup4();
          };
          renderSimpleRevenueBlock(host);
          renderAdditionalNotesBlock(host);
          return;
        }

        if (selectedTypeId === 'shop') {
          if (!specs.rentalStatus) specs.rentalStatus = 'vacant';
          host.innerHTML = `
            <div class="form-grid">
              <div class="field col-3">
                <label>مساحة المحل (م²)</label>
                <input id="sp-sh-area" type="number" min="0" step="any" class="input" placeholder="مثال: 80" value="${esc(specs.unitArea ?? '')}" />
              </div>
              <div class="field col-3">
                <label>رقم المحل (إن وجد)</label>
                <input id="sp-sh-no" class="input" value="${esc(specs.unitNumber ?? '')}" />
              </div>
              <div class="field col-3">
                <label>نوع النشاط التجاري الحالي (إن وجد)</label>
                <input id="sp-sh-act" class="input" placeholder="مثال: كافيه / صالون" value="${esc(specs.activityType ?? '')}" />
              </div>
              <div class="field col-3">
                <label>حالة المحل</label>
                <select id="sp-sh-rental" class="select">
                  <option value="rented" ${specs.rentalStatus === 'rented' ? 'selected' : ''}>مؤجر</option>
                  <option value="vacant" ${specs.rentalStatus === 'vacant' ? 'selected' : ''}>شاغر</option>
                </select>
              </div>
            </div>
          `;
          host.querySelector('#sp-sh-area').oninput = (e) => { specs.unitArea = e.target.value; markDirty(); };
          host.querySelector('#sp-sh-no').oninput = (e) => { specs.unitNumber = e.target.value; markDirty(); };
          host.querySelector('#sp-sh-act').oninput = (e) => { specs.activityType = e.target.value; markDirty(); };
          host.querySelector('#sp-sh-rental').onchange = (e) => {
            specs.rentalStatus = e.target.value;
            revenue.rentalStatus = e.target.value;
            markDirty();
            renderGroup4();
          };
          renderSimpleRevenueBlock(host);
          renderAdditionalNotesBlock(host);
          return;
        }

        if (selectedTypeId === 'office') {
          if (!specs.rentalStatus) specs.rentalStatus = 'vacant';
          host.innerHTML = `
            <div class="form-grid">
              <div class="field col-3">
                <label>مساحة المكتب (م²)</label>
                <input id="sp-of-area" type="number" min="0" step="any" class="input" placeholder="مثال: 120" value="${esc(specs.unitArea ?? '')}" />
              </div>
              <div class="field col-3">
                <label>رقم الدور</label>
                <input id="sp-of-floor" class="input" value="${esc(specs.floorNumber ?? '')}" />
              </div>
              <div class="field col-3">
                <label>رقم المكتب</label>
                <input id="sp-of-no" class="input" value="${esc(specs.unitNumber ?? '')}" />
              </div>
              <div class="field col-3">
                <label>حالة المكتب</label>
                <select id="sp-of-rental" class="select">
                  <option value="rented" ${specs.rentalStatus === 'rented' ? 'selected' : ''}>مؤجر</option>
                  <option value="vacant" ${specs.rentalStatus === 'vacant' ? 'selected' : ''}>شاغر</option>
                </select>
              </div>
            </div>
          `;
          host.querySelector('#sp-of-area').oninput = (e) => { specs.unitArea = e.target.value; markDirty(); };
          host.querySelector('#sp-of-floor').oninput = (e) => { specs.floorNumber = e.target.value; markDirty(); };
          host.querySelector('#sp-of-no').oninput = (e) => { specs.unitNumber = e.target.value; markDirty(); };
          host.querySelector('#sp-of-rental').onchange = (e) => {
            specs.rentalStatus = e.target.value;
            revenue.rentalStatus = e.target.value;
            markDirty();
            renderGroup4();
          };
          renderSimpleRevenueBlock(host);
          renderAdditionalNotesBlock(host);
          return;
        }

        // Custom Property Types
        const cFields = typeCfg.customFields || [];
        if (cFields.length) {
          host.innerHTML = `
            <div class="form-grid">
              ${cFields.map((f) => {
                const val = specs[f.key] ?? '';
                if (f.type === 'select') {
                  return `
                    <div class="field col-4">
                      <label>${esc(f.label)} ${f.required ? '<span class="req">*</span>' : ''}</label>
                      <select class="select" data-cf-key="${esc(f.key)}">
                        <option value="">— اختر —</option>
                        ${(f.options || []).map((opt) => `<option value="${esc(opt)}" ${val === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
                      </select>
                    </div>
                  `;
                }
                if (f.type === 'boolean') {
                  return `
                    <div class="field col-4">
                      <label>${esc(f.label)} ${f.required ? '<span class="req">*</span>' : ''}</label>
                      <select class="select" data-cf-key="${esc(f.key)}">
                        <option value="">— اختر —</option>
                        <option value="yes" ${val === 'yes' ? 'selected' : ''}>نعم</option>
                        <option value="no" ${val === 'no' ? 'selected' : ''}>لا</option>
                      </select>
                    </div>
                  `;
                }
                return `
                  <div class="field col-4">
                    <label>${esc(f.label)} ${f.required ? '<span class="req">*</span>' : ''}</label>
                    <input class="input" type="${f.type === 'number' ? 'number' : 'text'}" step="any" data-cf-key="${esc(f.key)}" value="${esc(val)}" />
                  </div>
                `;
              }).join('')}
            </div>
          `;
          host.querySelectorAll('[data-cf-key]').forEach((el) => {
            el.oninput = el.onchange = () => {
              specs[el.dataset.cfKey] = el.value;
              markDirty();
            };
          });
        } else {
          host.innerHTML = '<div style="font-size:13px;color:var(--text-secondary);">لا توجد خانات مواصفات إضافية محددة لهذا النوع.</div>';
        }

        if (typeCfg.enableRevenue) {
          if (typeCfg.revenueMode === 'multi_unit') {
            renderMultiRevenueBlock(host, true);
          } else {
            if (!specs.rentalStatus) specs.rentalStatus = 'rented';
            const rWrap = document.createElement('div');
            rWrap.style.marginTop = '12px';
            rWrap.innerHTML = `
              <div class="field" style="max-width:260px;">
                <label>حالة التأجير</label>
                <select id="cf-rev-rental" class="select">
                  <option value="rented" ${specs.rentalStatus === 'rented' ? 'selected' : ''}>مؤجر</option>
                  <option value="vacant" ${specs.rentalStatus === 'vacant' ? 'selected' : ''}>شاغر</option>
                </select>
              </div>
            `;
            rWrap.querySelector('#cf-rev-rental').onchange = (e) => {
              specs.rentalStatus = e.target.value;
              revenue.rentalStatus = e.target.value;
              markDirty();
              renderGroup4();
            };
            host.appendChild(rWrap);
            renderSimpleRevenueBlock(host);
          }
        }
        renderAdditionalNotesBlock(host);
      }

      function refreshLiveRoiInGroup4() {
        const multiRoi = container.querySelector('#pf-roi-summary-box');
        if (multiRoi) paintRevenueSummaryInto(multiRoi);
        const simpleRoi = container.querySelector('#pf-simple-roi-box');
        if (simpleRoi) {
          // Re-render Group 4 simple revenue summary smoothly
          const calc = RE.calculatePropertyRevenue(buildSnapshotProperty());
          const cur = esc(state.settings?.currency || 'د.ك');
          const isRented = (specs.rentalStatus || 'vacant') === 'rented';
          const annual = isRented ? calc.actualAnnual : calc.expectedAnnual;
          const yieldVal = isRented ? calc.actualYield : calc.expectedYield;
          simpleRoi.innerHTML = `
            <div class="pf-roi-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
              <div class="pf-roi-card">
                <span class="pf-roi-lbl">${isRented ? 'الدخل السنوي الفعلي' : 'الدخل السنوي المتوقع'}</span>
                <strong class="pf-roi-val">${Number(annual || 0).toLocaleString('en-US')} ${cur}</strong>
              </div>
              <div class="pf-roi-card accent">
                <span class="pf-roi-lbl">العائد السنوي</span>
                <strong class="pf-roi-val">${yieldVal !== null ? `${yieldVal}%` : 'يتطلب تحديد مبلغ الحد أو النهائي'}</strong>
              </div>
            </div>
          `;
        }
      }

      /* ===================== المجموعة الخامسة: بيانات العرض والبيع ===================== */
      function renderGroup5() {
        const host = container.querySelector('#pf-group-5');
        const modeDef = RE.OFFER_MODES.find((m) => m.id === offerMode) || RE.OFFER_MODES[0];
        const showAmount = modeDef.requiresAmount;

        host.innerHTML = `
          <div class="form-grid" style="margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid var(--border-color);">
            <div class="field col-12">
              <label>نوع المعاملة <span class="req">*</span></label>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                ${(RE.PROPERTY_PURPOSES || []).map((pr) => `
                  <button type="button" class="btn btn-sm ${purpose === pr.id ? 'btn-primary' : 'btn-outline'}" data-g5-purpose="${pr.id}">${esc(pr.label)}</button>
                `).join('')}
              </div>
            </div>
            ${purpose === 'rent' ? `
              <div class="field col-6">
                <label>قيمة الإيجار (${esc(state.settings?.currency || 'د.ك')})</label>
                <input id="g5-rent-amount" type="number" min="0" step="any" class="input" dir="ltr" value="${esc(rentAmount)}" placeholder="مثال: 1500" />
              </div>
              <div class="field col-6">
                <label>دورية الدفع</label>
                <select id="g5-rent-freq" class="select">
                  ${(RE.RENT_FREQUENCIES || []).map((rf) => `<option value="${rf.id}" ${rentFrequency === rf.id ? 'selected' : ''}>${esc(rf.label)}</option>`).join('')}
                </select>
              </div>
            ` : ''}
            ${purpose === 'exchange' ? `
              <div class="field col-6">
                <label>العقار أو المقابل المطلوب للبدل</label>
                <input id="g5-ex-target" class="input" value="${esc(exchangeTarget)}" placeholder="مثال: طلب بيت في جنوب السرة أو أرض في صباح الأحمد" />
              </div>
              <div class="field col-6">
                <label>فرق السعر / المبلغ الإضافي (${esc(state.settings?.currency || 'د.ك')})</label>
                <input id="g5-ex-diff" type="number" step="any" class="input" dir="ltr" value="${esc(exchangeDifference)}" placeholder="0 إذا كان البدل رأس برأس" />
              </div>
              <div class="field col-12">
                <label>تفاصيل وشروط المقايضة</label>
                <textarea id="g5-ex-notes" class="textarea" style="min-height:56px;" placeholder="تفاصيل البدل وشروطه...">${esc(exchangeNotes)}</textarea>
              </div>
            ` : ''}
          </div>

          <div class="form-grid">
            <div class="field ${showAmount ? 'col-4' : 'col-6'}">
              <label>طريقة العرض</label>
              <select id="g5-offer-mode" class="select">
                ${RE.OFFER_MODES.map((m) => `<option value="${esc(m.id)}" ${offerMode === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
              </select>
            </div>

            ${showAmount ? `
              <div class="field col-4">
                <label>${esc(modeDef.amountLabel)}</label>
                <input id="g5-offer-amount" type="number" min="0" step="any" class="input" placeholder="أدخل المبلغ بالدينار الكويتي" value="${esc(offerAmount)}" />
              </div>
            ` : ''}

            <div class="field ${showAmount ? 'col-4' : 'col-6'}">
              <label>حالة العقار</label>
              <select id="g5-status" class="select">
                ${RE.PROPERTY_STATUSES.map((s) => `<option value="${esc(s.id)}" ${status === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
              </select>
            </div>
          </div>

          <!-- تسجيل السوم (مستقل عن طريقة العرض ومبلغ الحد/النهائي) -->
          <div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--border-color);">
            <div class="form-grid" style="align-items:end;">
              <div class="field col-3">
                <label>مسيوم؟</label>
                <select id="g5-has-bid" class="select">
                  <option value="no" ${!hasBid ? 'selected' : ''}>لا</option>
                  <option value="yes" ${hasBid ? 'selected' : ''}>نعم</option>
                </select>
              </div>
              ${hasBid ? `
                <div class="field col-3">
                  <label>قيمة السوم (د.ك)</label>
                  <input id="g5-new-bid-amount" type="number" min="0" step="any" class="input" placeholder="مثال: 610000" />
                </div>
                <div class="field col-3">
                  <label>تاريخ السوم</label>
                  <input id="g5-new-bid-date" type="date" class="input" value="${new Date().toISOString().slice(0, 10)}" />
                </div>
                <div class="field col-3">
                  <button type="button" id="g5-add-bid-btn" class="btn btn-accent" style="width:100%;">+ إضافة / تحديث السوم</button>
                </div>
              ` : ''}
            </div>

            ${hasBid && bidsHistory.length ? `
              <div style="margin-top:12px;display:flex;flex-direction:column;gap:6px;">
                <div style="font-size:12.5px;font-weight:800;color:var(--text-secondary);">سجل السومات المحفوظة (مستقل عن السعر المعلن):</div>
                ${bidsHistory.map((b, idx) => `
                  <div class="pf-bid-row">
                    <div>
                      <strong>${formatPrice(b.amount)}</strong>
                      <span style="font-size:12px;color:var(--text-secondary);margin-right:8px;">بتاريخ ${esc(b.date || '—')}</span>
                      ${b.recordedBy ? `<span style="font-size:11.5px;color:var(--text-muted);">(${esc(b.recordedBy)})</span>` : ''}
                    </div>
                    <button type="button" class="btn btn-ghost btn-sm" style="color:var(--status-danger);" data-del-bid="${idx}">حذف</button>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>

          <!-- بيانات البيع الفعلية (تظهر فقط عند اختيار تم البيع) -->
          ${status === 'sold' ? `
            <div style="margin-top:16px;padding:14px;border-radius:12px;background:rgba(185,28,28,0.05);border:1px solid rgba(185,28,28,0.2);">
              <div style="font-weight:800;font-size:13.5px;margin-bottom:10px;color:#b91c1c;">بيانات البيع الفعلي (اختيارية — لا تعتمد مبلغ الحد أو النهائي تلقائياً):</div>
              <div class="form-grid">
                <div class="field col-4">
                  <label>تاريخ البيع</label>
                  <input id="g5-sale-date" type="date" class="input" value="${esc(saleInfo.saleDate || '')}" />
                </div>
                <div class="field col-4">
                  <label>السعر الفعلي للبيع (د.ك)</label>
                  <input id="g5-sale-price" type="number" min="0" step="any" class="input" placeholder="إن وُجد" value="${esc(saleInfo.actualSalePrice ?? '')}" />
                </div>
                <div class="field col-4">
                  <label>مصدر المعلومة</label>
                  <input id="g5-sale-source" class="input" placeholder="المالك / مكتب / مسوق..." value="${esc(saleInfo.infoSource || '')}" />
                </div>
              </div>
            </div>
          ` : ''}
        `;

        host.querySelectorAll('[data-g5-purpose]').forEach((b) => {
          b.onclick = () => {
            purpose = b.dataset.g5Purpose;
            markDirty();
            renderGroup5();
          };
        });
        const rentAmtEl = host.querySelector('#g5-rent-amount');
        if (rentAmtEl) rentAmtEl.oninput = () => { rentAmount = rentAmtEl.value; markDirty(); };
        const rentFreqEl = host.querySelector('#g5-rent-freq');
        if (rentFreqEl) rentFreqEl.onchange = () => { rentFrequency = rentFreqEl.value; markDirty(); };
        const exTargetEl = host.querySelector('#g5-ex-target');
        if (exTargetEl) exTargetEl.oninput = () => { exchangeTarget = exTargetEl.value; markDirty(); };
        const exDiffEl = host.querySelector('#g5-ex-diff');
        if (exDiffEl) exDiffEl.oninput = () => { exchangeDifference = exDiffEl.value; markDirty(); };
        const exNotesEl = host.querySelector('#g5-ex-notes');
        if (exNotesEl) exNotesEl.oninput = () => { exchangeNotes = exNotesEl.value; markDirty(); };

        host.querySelector('#g5-offer-mode').onchange = (e) => {
          offerMode = e.target.value;
          markDirty();
          renderGroup5();
          refreshLiveRoiInGroup4();
        };

        const amountEl = host.querySelector('#g5-offer-amount');
        if (amountEl) {
          amountEl.oninput = () => {
            offerAmount = amountEl.value;
            markDirty();
            refreshLiveRoiInGroup4();
          };
        }

        host.querySelector('#g5-status').onchange = (e) => {
          status = e.target.value;
          markDirty();
          renderGroup5();
        };

        host.querySelector('#g5-has-bid').onchange = (e) => {
          hasBid = e.target.value === 'yes';
          markDirty();
          renderGroup5();
        };

        const addBidBtn = host.querySelector('#g5-add-bid-btn');
        if (addBidBtn) {
          addBidBtn.onclick = () => {
            const amt = Number(host.querySelector('#g5-new-bid-amount').value);
            const dt = host.querySelector('#g5-new-bid-date').value || new Date().toISOString().slice(0, 10);
            if (!amt || amt <= 0) return toast('أدخل قيمة سوم صالحة', 'warning');
            bidsHistory.unshift({
              id: RE.storage.uid('bid'),
              amount: amt,
              date: dt,
              recordedBy: activeUser?.name || 'موظف',
              note: ''
            });
            hasBid = true;
            markDirty();
            toast('تم تسجيل السوم مع الاحتفاظ بالسومات السابقة', 'success');
            renderGroup5();
          };
        }

        host.querySelectorAll('[data-del-bid]').forEach((b) => {
          b.onclick = () => {
            bidsHistory.splice(Number(b.dataset.delBid), 1);
            markDirty();
            renderGroup5();
          };
        });

        const saleDateEl = host.querySelector('#g5-sale-date');
        const salePriceEl = host.querySelector('#g5-sale-price');
        const saleSourceEl = host.querySelector('#g5-sale-source');
        if (saleDateEl) saleDateEl.onchange = () => { saleInfo.saleDate = saleDateEl.value; markDirty(); };
        if (salePriceEl) salePriceEl.oninput = () => { saleInfo.actualSalePrice = salePriceEl.value; markDirty(); };
        if (saleSourceEl) saleSourceEl.oninput = () => { saleInfo.infoSource = saleSourceEl.value; markDirty(); };
      }

      /* ===================== Diff Builder for Change Log ===================== */
      function buildDiffSummary(prev, next) {
        const changes = [];
        if (prev.status !== next.status) {
          const s1 = RE.ui.getStatusMeta(prev.status).label;
          const s2 = RE.ui.getStatusMeta(next.status).label;
          changes.push(`الحالة (${s1} ← ${s2})`);
        }
        if (RE.formatOfferPrice(prev) !== RE.formatOfferPrice(next)) {
          changes.push(`العرض (${RE.formatOfferPrice(prev)} ← ${RE.formatOfferPrice(next)})`);
        }
        if (prev.governorate !== next.governorate || prev.area !== next.area) {
          changes.push(`العنوان (${prev.area || '—'} ← ${next.area || '—'})`);
        }
        if ((prev.bidsHistory || []).length !== (next.bidsHistory || []).length) {
          changes.push('سجل السومات');
        }
        if (JSON.stringify(prev.specs || {}) !== JSON.stringify(next.specs || {})) {
          changes.push('المواصفات');
        }
        if (JSON.stringify(prev.revenue || {}) !== JSON.stringify(next.revenue || {})) {
          changes.push('الإيرادات والعائد');
        }
        if ((prev.photos || []).length !== (next.photos || []).length || (prev.videos || []).length !== (next.videos || []).length) {
          changes.push('الصور والفيديو');
        }
        return changes.length ? `تحديث: ${changes.join('، ')}` : 'تحديث عام لبيانات العقار';
      }

      /* ===================== أزرار التحكم الخمسة ===================== */
      function bindBottomActions() {
        const saveBtn = container.querySelector('#btn-save-property');
        saveBtn.onclick = async () => {
          if (formLocked) {
            return toast('اضغط «تعديل البيانات» أولاً لتفعيل التعديل', 'info');
          }
          const typeCfg = getCurrentTypeCfg();
          if (!selectedTypeId) return toast('اختر نوع العقار أولاً', 'warning');

          // Essential source checks
          if (sourceState.type === 'direct' && !String(sourceState.directName || '').trim()) {
            return toast('يرجى إدخال اسم المصدر المباشر يدوياً في المجموعة الأولى', 'warning');
          }
          if (sourceState.type === 'indirect' && !sourceState.marketerId && !sourceState.externalBrokerId && !sourceState.partnerId) {
            return toast('يرجى اختيار الموظف أو الوسيط المسجل للمصدر غير المباشر', 'warning');
          }

          // Essential address checks (Governorate, Area, Plot Number, House Number)
          const missingAddr = [];
          if (!governorate) missingAddr.push('المحافظة');
          if (!area) missingAddr.push('المنطقة');
          if (!plotNumber.trim()) missingAddr.push('رقم القسيمة');
          if (!houseNumber.trim()) missingAddr.push('رقم المنزل');
          if (missingAddr.length) {
            return toast(`يرجى تعبئة الحقول الإلزامية في العنوان: ${missingAddr.join('، ')}`, 'warning');
          }

          // Duplicate address warning
          const dupAddr = (state.properties || []).find((p) =>
            !p.isDraft && (!editProp || p.id !== editProp.id)
            && p.governorate === governorate && p.area === area
            && String(p.plotNumber || '').trim() === plotNumber.trim()
            && String(p.houseNumber || '').trim() === houseNumber.trim()
          );
          if (dupAddr && !global.confirm(`تنبيه: يوجد عقار مسجل مسبقاً بنفس العنوان [${dupAddr.code}] (${dupAddr.area} — قسيمة ${dupAddr.plotNumber} — منزل ${dupAddr.houseNumber}). هل تريد المتابعة على أي حال؟`)) {
            return;
          }

          const cleanCivil = civilNumber.trim();
          if (cleanCivil && !/^\d{8}$/.test(cleanCivil)) {
            return toast('الرقم الآلي يجب أن يتكون من 8 أرقام بالضبط', 'warning');
          }

          if (cleanCivil) {
            const dupCivil = (state.properties || []).find(
              (p) => !p.isDraft && (!editProp || p.id !== editProp.id) && String(p.civilNumber || '').trim() === cleanCivil
            );
            if (dupCivil && !global.confirm(`تنبيه: الرقم الآلي (${cleanCivil}) مسجل مسبقاً للعقار [${dupCivil.code}] في ${dupCivil.area}. هل أنت متأكد من المتابعة لمنع التكرار غير المقصود؟`)) {
              return;
            }
          }

          // Custom type required fields
          if (typeCfg.isCustom && Array.isArray(typeCfg.customFields)) {
            for (const cf of typeCfg.customFields) {
              if (cf.required && !String(specs[cf.key] ?? '').trim()) {
                return toast(`الحقل «${cf.label}» إلزامي لهذا النوع`, 'warning');
              }
            }
          }

          // Auto-record any pending bid input typed by user if they forgot to click + إضافة السوم
          if (hasBid) {
            const pendingAmt = container.querySelector('#g5-new-bid-amount')?.value;
            const pendingDate = container.querySelector('#g5-new-bid-date')?.value;
            if (pendingAmt && Number(pendingAmt) > 0) {
              bidsHistory.unshift({
                id: RE.storage.uid('bid'),
                amount: Number(pendingAmt),
                date: pendingDate || new Date().toISOString().slice(0, 10),
                recordedBy: activeUser?.name || 'موظف',
                note: ''
              });
            }
          }

          const payload = buildSnapshotProperty();
          delete payload.id;
          payload.isDraft = false;

          saveBtn.disabled = true;
          try {
            if (editProp) {
              const wasDraft = Boolean(editProp.isDraft);
              const allocatedCode = wasDraft
                ? (RE.cloud?.isReady() ? await RE.cloud.allocateServerCode(selectedTypeId) : RE.numbering.allocateNextCode(selectedTypeId))
                : editProp.code;
              const summary = wasDraft ? 'اعتماد وحفظ المسودة كعقار نهائي' : buildDiffSummary(editProp, payload);
              const nextLog = Array.isArray(editProp.changeLog) ? [...editProp.changeLog] : [];
              nextLog.unshift({
                id: RE.storage.uid('chg'),
                at: new Date().toISOString(),
                userId: activeUser?.id || '',
                userName: activeUser?.name || 'مستخدم',
                summary
              });

              Object.assign(editProp, payload, {
                code: allocatedCode,
                updatedAt: new Date().toISOString(),
                updatedByName: activeUser?.name || 'مستخدم',
                changeLog: nextLog
              });
              isDirty = false;
              RE.router.clearLeaveGuard();
              RE.storage.commit();
              RE.bus.emit(wasDraft ? 'property:created' : 'property:updated', editProp);
              if (RE.cloud?.isReady()) {
                await RE.cloud.flushQueueNow();
              }
              const cloudSynced = RE.cloud?.isReady() && RE.cloud.getStatus().mode === 'synced';
              toast(
                cloudSynced
                  ? `تم حفظ العقار [${editProp.code}] ومزامنته على الخادم ✓`
                  : (RE.cloud?.isReady() ? `تم حفظ العقار [${editProp.code}] محلياً في طابور المزامنة` : `تم حفظ العقار [${editProp.code}] بنجاح`),
                cloudSynced || !RE.cloud?.isReady() ? 'success' : 'info'
              );
              RE.router.go('properties', { focusId: editProp.id });
            } else {
              const code = RE.cloud?.isReady()
                ? await RE.cloud.allocateServerCode(selectedTypeId)
                : RE.numbering.allocateNextCode(selectedTypeId);
              if (!RE.cloud?.isReady() && RE.numbering.isCodeTaken(code)) {
                return toast('حدث تعارض في الكود التلقائي، يرجى المحاولة مرة أخرى', 'danger');
              }
              const newProp = {
                id: RE.storage.uid('prop'),
                ...payload,
                code,
                createdAt: entryDateIso,
                changeLog: [],
                shareHistory: []
              };
              state.properties.unshift(newProp);
              isDirty = false;
              RE.router.clearLeaveGuard();
              RE.storage.commit();
              RE.bus.emit('property:created', newProp);
              if (RE.cloud?.isReady()) {
                await RE.cloud.flushQueueNow();
              }
              const cloudSynced = RE.cloud?.isReady() && RE.cloud.getStatus().mode === 'synced';
              toast(
                cloudSynced
                  ? `تم حفظ العقار [${newProp.code}] ومزامنته على الخادم ✓`
                  : (RE.cloud?.isReady() ? `تم حفظ العقار [${newProp.code}] محلياً في طابور المزامنة` : `تم حفظ العقار برقم [${newProp.code}] بنجاح`),
                cloudSynced || !RE.cloud?.isReady() ? 'success' : 'info'
              );
              RE.router.go('properties', { focusId: newProp.id });
            }
          } finally {
            saveBtn.disabled = false;
          }
        };

        container.querySelector('#btn-save-draft').onclick = () => {
          const payload = buildSnapshotProperty();
          delete payload.id;
          payload.isDraft = true;
          if (editProp) {
            if (!isEditingSaved) payload.code = editProp.code || `DRAFT-${Date.now().toString(36).toUpperCase()}`;
            Object.assign(editProp, payload, {
              updatedAt: new Date().toISOString(),
              updatedByName: activeUser?.name || 'مستخدم'
            });
            isDirty = false;
            RE.router.clearLeaveGuard();
            RE.storage.commit();
            toast('تم حفظ المسودة بنجاح (لن تظهر ضمن العقارات المتاحة حتى اعتمادها)', 'info');
            RE.router.go('properties', { tab: 'drafts' });
          } else {
            const draftProp = {
              id: RE.storage.uid('prop'),
              ...payload,
              code: `DRAFT-${Date.now().toString(36).toUpperCase().slice(-5)}`,
              createdAt: entryDateIso,
              changeLog: [],
              shareHistory: []
            };
            state.properties.unshift(draftProp);
            isDirty = false;
            RE.router.clearLeaveGuard();
            RE.storage.commit();
            toast('تم حفظ العقار كمسودة بنجاح، يمكنك استكمالها لاحقاً', 'info');
            RE.router.go('properties', { tab: 'drafts' });
          }
        };

        container.querySelector('#btn-preview-pdf').onclick = () => {
          const snapshot = buildSnapshotProperty();
          RE.pdf.openPreviewModal(snapshot);
        };

        container.querySelector('#btn-edit-unlock').onclick = () => {
          if (!canEditProps) return toast('ليس لديك صلاحية تعديل العقارات', 'danger');
          formLocked = false;
          renderAll();
          global.scrollTo({ top: 0, behavior: 'smooth' });
          toast('وضع تعديل البيانات مفعّل الآن', 'info');
        };

        container.querySelector('#btn-cancel-form').onclick = () => {
          if (isDirty && !global.confirm('يوجد بيانات غير محفوظة، هل أنت متأكد من الإلغاء والمغادرة؟')) {
            return;
          }
          isDirty = false;
          RE.router.clearLeaveGuard();
          RE.router.go('properties');
        };
      }

      renderAll();
    }
  };
})(window);
