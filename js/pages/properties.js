(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  const selectedIds = new Set();
  let viewMode = 'grid';
  let activeScopeTab = 'available'; // available | all | drafts
  let filters = { q: '', typeId: '', governorate: '', status: '', sourceType: '', staffId: '' };

  function openShareSelectedModal() {
    const state = RE.storage.getState();
    const partners = state.partners || [];
    const { esc, toast, openModal, closeModal } = RE.ui;

    if (!selectedIds.size) return toast('يرجى تحديد عقار واحد على الأقل للمشاركة', 'warning');
    if (!partners.length) {
      toast('لا يوجد مكاتب متعاونة مسجلة. أضف مكتباً أولاً.', 'warning');
      RE.router.go('partners');
      return;
    }

    const modal = openModal({
      title: `مشاركة (${selectedIds.size}) عقار مع مكتب متعاون`,
      size: 'modal-sm',
      bodyHtml: `
        <div class="form-grid">
          <div class="field col-12">
            <label>اختر المكتب المتعاون <span class="req">*</span></label>
            <select id="share-partner-select" class="select">
              ${partners.map((p) => `<option value="${esc(p.id)}">${esc(p.officeName)} — (${esc(p.managerName)})</option>`).join('')}
            </select>
          </div>
          <div class="field col-12">
            <label>عنوان العرض للمكتب</label>
            <input id="share-title-input" class="input" value="عروض عقارية مختارة من ${esc(state.settings.companyName)}" />
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-primary" id="confirm-create-share">إنشاء الرابط الخاص</button>
        <button type="button" class="btn btn-outline" id="cancel-share">إلغاء</button>
      `
    });

    modal.querySelector('#cancel-share').onclick = closeModal;
    modal.querySelector('#confirm-create-share').onclick = () => {
      const partnerId = modal.querySelector('#share-partner-select').value;
      const title = modal.querySelector('#share-title-input').value.trim() || 'عروض عقارية مختارة';
      const token = `P-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const record = {
        id: RE.storage.uid('shr'),
        token,
        partnerId,
        propertyIds: Array.from(selectedIds),
        title,
        createdAt: new Date().toISOString(),
        responses: {}
      };
      state.shareLinks = state.shareLinks || [];
      state.shareLinks.unshift(record);
      RE.storage.commit();
      selectedIds.clear();
      closeModal();
      toast('تم إنشاء رابط المشاركة الخاص للمكتب المتعاون بنجاح', 'success');
      RE.router.go('partners', { highlightShareId: record.id });
    };
  }

  RE.pages.properties = {
    title: 'العقارات',
    subtitle: 'إدارة المخزون العقاري والبحث والترشيح والتصدير',
    render(container, params = {}) {
      if (params.searchQuery !== undefined) {
        filters.q = params.searchQuery;
      }
      if (params.tab) {
        activeScopeTab = params.tab;
      }

      const state = RE.storage.getState();
      const { esc, icon, getStatusMeta, getPropertyMainPhotoUrl } = RE.ui;
      const types = state.propertyTypes || [];
      const canCreate = RE.auth.can('properties.create');
      const canDelete = RE.auth.can('properties.delete');
      const canShare = RE.auth.can('partners.manage');
      const canSelect = true; // selection is used for partner sharing AND PDF comparison

      function getFiltered() {
        const q = filters.q.trim().toLowerCase();
        return (state.properties || []).filter((p) => {
          if (activeScopeTab === 'drafts') {
            if (!p.isDraft) return false;
          } else if (activeScopeTab === 'available') {
            if (!RE.isPropertyAvailable(p)) return false;
          } else {
            if (p.isDraft) return false;
          }
          if (filters.typeId && p.typeId !== filters.typeId) return false;
          if (filters.governorate && p.governorate !== filters.governorate) return false;
          if (filters.status && p.status !== filters.status) return false;
          if (filters.sourceType && (p.source?.type || 'direct') !== filters.sourceType) return false;
          if (filters.staffId && p.source?.marketerId !== filters.staffId && p.enteredByUserId !== filters.staffId) return false;
          if (q) {
            const hay = `${p.code} ${p.typeLabel} ${p.governorate} ${p.area} ${p.block} ${p.avenue || ''} ${p.plotNumber || ''} ${p.street} ${p.sitePosition || ''} ${p.locationText} ${p.civilNumber} ${p.notes || ''} ${p.description || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      }

      function paint() {
        const list = getFiltered();
        const allProps = state.properties || [];
        const availableCount = allProps.filter((p) => RE.isPropertyAvailable(p)).length;
        const savedCount = allProps.filter((p) => !p.isDraft).length;
        const draftsCount = allProps.filter((p) => p.isDraft).length;

        container.innerHTML = `
          <div class="tabs">
            <button type="button" class="tab-btn ${activeScopeTab === 'available' ? 'active' : ''}" data-scope-tab="available">العقارات المتاحة (${availableCount})</button>
            <button type="button" class="tab-btn ${activeScopeTab === 'all' ? 'active' : ''}" data-scope-tab="all">جميع العقارات المحفوظة (${savedCount})</button>
            <button type="button" class="tab-btn ${activeScopeTab === 'drafts' ? 'active' : ''}" data-scope-tab="drafts">المسودات (${draftsCount})</button>
          </div>

          <div class="toolbar">
            <div class="toolbar-filters">
              <input id="prop-filter-q" class="input" type="search" placeholder="بحث بالكود، المنطقة، الرقم المدني..." value="${esc(filters.q)}" style="min-width:220px;" />
              <select id="prop-filter-type" class="select">
                <option value="">كل الأنواع</option>
                ${types.map((t) => `<option value="${esc(t.id)}" ${filters.typeId === t.id ? 'selected' : ''}>${esc(t.label)} (${esc(t.prefix)})</option>`).join('')}
              </select>
              <select id="prop-filter-gov" class="select">
                <option value="">كل المحافظات</option>
                ${Object.keys(RE.GOVERNORATES).map((g) => `<option value="${esc(g)}" ${filters.governorate === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
              </select>
              <select id="prop-filter-status" class="select">
                <option value="">كل الحالات</option>
                ${RE.PROPERTY_STATUSES.map((s) => `<option value="${esc(s.id)}" ${filters.status === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
              </select>
              <select id="prop-filter-source" class="select">
                <option value="">كل المصادر</option>
                <option value="direct" ${filters.sourceType === 'direct' ? 'selected' : ''}>مباشر</option>
                <option value="indirect" ${filters.sourceType === 'indirect' ? 'selected' : ''}>غير مباشر</option>
              </select>
              <select id="prop-filter-staff" class="select">
                <option value="">كل الموظفين</option>
                ${(state.users || []).map((u) => `<option value="${esc(u.id)}" ${filters.staffId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
              </select>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              ${canShare && selectedIds.size ? `
                <button id="btn-share-selected" class="btn btn-accent btn-sm">
                  ${icon('share')} مشاركة المحدد (${selectedIds.size})
                </button>
              ` : ''}
              ${selectedIds.size >= 2 ? `
                <button id="btn-compare-selected" class="btn btn-outline btn-sm" ${selectedIds.size > 4 ? 'disabled title="الحد الأقصى 4 عقارات"' : ''}>
                  ${icon('compare')} مقارنة PDF (${selectedIds.size})
                </button>
              ` : ''}
              ${selectedIds.size ? `<button id="btn-clear-selected" class="btn btn-ghost btn-sm">إلغاء التحديد</button>` : ''}
              ${canCreate ? `<button id="btn-import-props" class="btn btn-outline btn-sm">${icon('upload')} استيراد Excel / CSV</button>` : ''}
              <div style="display:flex;border:1px solid var(--border-color);border-radius:10px;overflow:hidden;">
                <button id="view-grid-btn" class="btn btn-sm ${viewMode === 'grid' ? 'btn-primary' : 'btn-ghost'}" style="border-radius:0;">بطاقات</button>
                <button id="view-table-btn" class="btn btn-sm ${viewMode === 'table' ? 'btn-primary' : 'btn-ghost'}" style="border-radius:0;">جدول</button>
              </div>
              ${canCreate ? `<button id="btn-new-prop" class="btn btn-primary btn-sm">+ إضافة عقار</button>` : ''}
            </div>
          </div>

          <div style="margin-bottom:12px;font-size:13px;color:var(--text-secondary);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <span>النتائج المعروضة: <strong>${list.length}</strong> عقار</span>
            ${canSelect && list.length ? `<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:700;"><input type="checkbox" id="select-all-props" ${list.length && list.every((p) => selectedIds.has(p.id)) ? 'checked' : ''} /> تحديد الكل</label>` : ''}
          </div>

          ${!list.length ? `
            <div class="card empty-state">
              ${icon('building')}
              <h3>لا توجد عقارات مطابقة لخيارات البحث</h3>
              <p>جرّب تعديل الفلاتر أو أضف عقاراً جديداً إلى النظام.</p>
            </div>
          ` : viewMode === 'grid' ? `
            <div class="grid grid-auto">
              ${list.map((p) => {
                const img = getPropertyMainPhotoUrl(p);
                const st = getStatusMeta(p.status);
                const count = (p.photos || []).length;
                const checked = selectedIds.has(p.id);
                return `
                  <article class="property-card">
                    <div class="property-thumb" data-view="${p.id}">
                      ${img ? `<img src="${img}" alt="${esc(p.code)}" />` : `<div class="property-thumb-placeholder">${icon('building')}<span>بدون صورة</span></div>`}
                      <div class="property-thumb-top">
                        <span class="code-chip">${esc(p.code)}</span>
                        <span class="badge ${st.badge}">${esc(st.label)}</span>
                      </div>
                      <div class="property-thumb-bottom">
                        <span class="photo-count-pill">📷 ${count} صورة</span>
                        ${canSelect && !p.isDraft ? `
                          <label style="background:rgba(15,20,18,0.75);color:#fff;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:700;display:inline-flex;align-items:center;gap:5px;cursor:pointer;" onclick="event.stopPropagation()">
                            <input type="checkbox" class="prop-select-cb" data-id="${p.id}" ${checked ? 'checked' : ''} /> تحديد
                          </label>
                        ` : ''}
                      </div>
                    </div>
                    <div class="property-card-body">
                      <div class="property-price">${esc(RE.formatOfferPrice(p))}</div>
                      <h3 class="property-title">${esc(p.typeLabel)} — ${esc(p.area || 'بدون منطقة')}</h3>
                      <div class="property-loc">${icon('map')} <span>${esc(p.governorate || '—')} • قطعة ${esc(p.block || '-')}${p.avenue ? ` • جادة ${esc(p.avenue)}` : ''}${p.plotNumber ? ` • رقم ${esc(p.plotNumber)}` : ''}${p.street ? ` • ${esc(p.street)}` : ''}</span></div>
                      <div class="property-specs">
                        <span>📐 المساحة: <strong>${Number(p.size || p.specs?.unitArea || 0).toLocaleString()} م²</strong></span>
                        ${p.sitePosition ? `<span>📍 ${esc(p.sitePosition)}</span>` : ''}
                        ${p.civilNumber ? `<span>🆔 مدني: <strong>${esc(p.civilNumber)}</strong></span>` : ''}
                      </div>
                    </div>
                    <div class="property-card-actions">
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button class="btn btn-outline btn-sm" data-view="${p.id}" title="التفاصيل">${icon('eye')} عرض</button>
                        ${!p.isDraft && RE.share ? `<button class="btn btn-primary btn-sm" data-share-one="${p.id}" title="مشاركة">${icon('share')} مشاركة</button>` : ''}
                        ${!p.isDraft ? `<button class="btn btn-accent btn-sm" data-pdf="${p.id}" title="تصدير A4 PDF">${icon('printer')} PDF</button>` : ''}
                        ${p.isDraft && canCreate ? `<button class="btn btn-primary btn-sm" data-edit="${p.id}">استكمال المسودة</button>` : ''}
                      </div>
                      <div style="display:flex;gap:6px;">
                        ${canCreate ? `<button class="icon-btn" style="width:34px;height:34px;" data-edit="${p.id}" title="تعديل">${icon('edit')}</button>` : ''}
                        ${canDelete ? `<button class="icon-btn" style="width:34px;height:34px;color:var(--status-danger);" data-del="${p.id}" title="حذف">${icon('trash')}</button>` : ''}
                      </div>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="card">
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      ${canSelect ? '<th>تحديد</th>' : ''}
                      <th>الكود</th>
                      <th>النوع</th>
                      <th>المحافظة / المنطقة</th>
                      <th>المساحة</th>
                      <th>السعر</th>
                      <th>الحالة</th>
                      <th>إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list.map((p) => {
                      const st = getStatusMeta(p.status);
                      return `
                        <tr>
                          ${canSelect ? `<td>${!p.isDraft ? `<input type="checkbox" class="prop-select-cb" data-id="${p.id}" ${selectedIds.has(p.id) ? 'checked' : ''} />` : ''}</td>` : ''}
                          <td><span class="code-chip">${esc(p.code)}</span></td>
                          <td><strong>${esc(p.typeLabel)}</strong></td>
                          <td>${esc(p.governorate || '—')} - ${esc(p.area || '—')}</td>
                          <td>${Number(p.size || p.specs?.unitArea || 0).toLocaleString()} م²</td>
                          <td><strong>${esc(RE.formatOfferPrice(p))}</strong></td>
                          <td><span class="badge ${st.badge}">${esc(st.label)}</span></td>
                          <td>
                            <div style="display:flex;gap:6px;">
                              <button class="btn btn-outline btn-sm" data-view="${p.id}">عرض</button>
                              ${!p.isDraft && RE.share ? `<button class="btn btn-primary btn-sm" data-share-one="${p.id}">مشاركة</button>` : ''}
                              ${!p.isDraft ? `<button class="btn btn-accent btn-sm" data-pdf="${p.id}">PDF</button>` : ''}
                              ${canCreate ? `<button class="btn btn-ghost btn-sm" data-edit="${p.id}">تعديل</button>` : ''}
                              ${canDelete ? `<button class="btn btn-danger btn-sm" data-del="${p.id}">حذف</button>` : ''}
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `}
        `;

        // Bind Scope Tabs & Filter Events
        container.querySelectorAll('[data-scope-tab]').forEach((tabBtn) => {
          tabBtn.onclick = () => {
            activeScopeTab = tabBtn.dataset.scopeTab;
            paint();
          };
        });

        const qInput = container.querySelector('#prop-filter-q');
        qInput.oninput = (e) => {
          filters.q = e.target.value;
          paint();
          const f = container.querySelector('#prop-filter-q');
          f.focus();
          f.setSelectionRange(f.value.length, f.value.length);
        };
        container.querySelector('#prop-filter-type').onchange = (e) => { filters.typeId = e.target.value; paint(); };
        container.querySelector('#prop-filter-gov').onchange = (e) => { filters.governorate = e.target.value; paint(); };
        container.querySelector('#prop-filter-status').onchange = (e) => { filters.status = e.target.value; paint(); };
        container.querySelector('#prop-filter-source').onchange = (e) => { filters.sourceType = e.target.value; paint(); };
        container.querySelector('#prop-filter-staff').onchange = (e) => { filters.staffId = e.target.value; paint(); };
        container.querySelector('#view-grid-btn').onclick = () => { viewMode = 'grid'; paint(); };
        container.querySelector('#view-table-btn').onclick = () => { viewMode = 'table'; paint(); };

        const newBtn = container.querySelector('#btn-new-prop');
        if (newBtn) newBtn.onclick = () => RE.router.go('property-form');

        const shareBtn = container.querySelector('#btn-share-selected');
        if (shareBtn) shareBtn.onclick = openShareSelectedModal;

        const compareBtn = container.querySelector('#btn-compare-selected');
        if (compareBtn) {
          compareBtn.onclick = () => {
            const ids = Array.from(selectedIds).filter((id) => state.properties.some((p) => p.id === id && !p.isDraft));
            if (ids.length < 2 || ids.length > 4) return RE.ui.toast('حدد من 2 إلى 4 عقارات للمقارنة', 'warning');
            RE.pdfCompare.openComparisonModal(ids);
          };
        }
        const clearSelBtn = container.querySelector('#btn-clear-selected');
        if (clearSelBtn) clearSelBtn.onclick = () => { selectedIds.clear(); paint(); };

        const importBtn = container.querySelector('#btn-import-props');
        if (importBtn) {
          importBtn.onclick = () => RE.propertyImport.openImportModal(() => {
            activeScopeTab = 'all';
            paint();
          });
        }

        const selectAllCb = container.querySelector('#select-all-props');
        if (selectAllCb) {
          selectAllCb.onchange = (e) => {
            if (e.target.checked) list.forEach((p) => selectedIds.add(p.id));
            else list.forEach((p) => selectedIds.delete(p.id));
            paint();
          };
        }

        container.querySelectorAll('.prop-select-cb').forEach((cb) => {
          cb.onchange = (e) => {
            if (e.target.checked) selectedIds.add(cb.dataset.id);
            else selectedIds.delete(cb.dataset.id);
            paint();
          };
        });

        container.querySelectorAll('[data-view]').forEach((el) => {
          el.onclick = () => RE.ui.openPropertyDetailModal(el.dataset.view);
        });
        container.querySelectorAll('[data-share-one]').forEach((el) => {
          el.onclick = () => RE.share && RE.share.openPropertyShareModal(el.dataset.shareOne);
        });
        container.querySelectorAll('[data-pdf]').forEach((el) => {
          el.onclick = () => RE.pdf.openPreviewModal(el.dataset.pdf);
        });
        container.querySelectorAll('[data-edit]').forEach((el) => {
          el.onclick = () => RE.router.go('property-form', { editId: el.dataset.edit });
        });
        container.querySelectorAll('[data-del]').forEach((el) => {
          el.onclick = async () => {
            const prop = state.properties.find((p) => p.id === el.dataset.del);
            if (!prop) return;
            if (!global.confirm(`هل أنت متأكد من حذف العقار [${prop.code}]؟`)) return;
            for (const pid of (prop.photos || [])) await RE.storage.deleteMedia(pid);
            for (const att of (prop.attachments || [])) await RE.storage.deleteMedia(att.id);
            state.properties = state.properties.filter((p) => p.id !== prop.id);
            selectedIds.delete(prop.id);
            RE.storage.commit();
            RE.ui.toast(`تم حذف العقار [${prop.code}]`, 'success');
            paint();
          };
        });
      }

      paint();
      if (params.focusId) {
        setTimeout(() => RE.ui.openPropertyDetailModal(params.focusId), 60);
      }
    }
  };
})(window);
