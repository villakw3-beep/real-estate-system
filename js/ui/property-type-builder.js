(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  RE.typeBuilder = {
    openModal({ onSaved } = {}) {
      if (!(RE.auth.can('property_types.manage') || RE.auth.can('settings.manage'))) {
        return RE.ui.toast('هذه الميزة متاحة للمدير أو من يمتلك صلاحية إدارة أنواع العقارات فقط', 'danger');
      }

      const state = RE.storage.getState();
      const { esc, openModal, closeModal, toast } = RE.ui;

      let selectedIcon = RE.CUSTOM_TYPE_ICONS[0].id;
      let showSiteProps = true;
      let showSpecs = true;
      let enableRevenue = false;
      let revenueMode = 'simple';
      const customFields = [];

      const modal = openModal({
        title: '➕ إضافة نوع عقار جديد',
        size: 'modal-lg',
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:18px;">
            <!-- Locked automatic common groups banner -->
            <div style="background:var(--bg-surface-2);border:1px solid var(--border-color);border-radius:12px;padding:12px 14px;">
              <div style="font-size:12.5px;font-weight:800;margin-bottom:6px;color:var(--brand-primary);">المجموعات التلقائية المفعّلة لجميع أنواع العقارات:</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <span class="badge badge-success">✓ مصدر العقار</span>
                <span class="badge badge-success">✓ العنوان والموقع</span>
                <span class="badge badge-success">✓ الصور والفيديو</span>
                <span class="badge badge-success">✓ بيانات العرض والبيع</span>
                <span class="badge badge-success">✓ الملاحظات</span>
              </div>
            </div>

            <!-- Basic Name & Prefix -->
            <div class="form-grid">
              <div class="field col-6">
                <label>اسم نوع العقار الجديد <span class="req">*</span></label>
                <input id="tb-label" class="input" placeholder="مثال: شاليه، مزرعة، قسيمة صناعية" />
              </div>
              <div class="field col-6">
                <label>رمز العقار للترقيم التلقائي (حروف إنجليزية) <span class="req">*</span></label>
                <div style="display:flex;gap:8px;align-items:center;">
                  <input id="tb-prefix" class="input" dir="ltr" maxlength="4" placeholder="CH أو FM" style="text-transform:uppercase;" />
                  <span id="tb-prefix-preview" class="code-chip" style="white-space:nowrap;">---0001</span>
                </div>
                <div id="tb-prefix-status" style="font-size:12px;font-weight:700;margin-top:3px;"></div>
              </div>
            </div>

            <!-- Icon Picker -->
            <div>
              <label style="display:block;font-weight:800;font-size:13px;margin-bottom:8px;">اختيار الأيقونة</label>
              <div id="tb-icons-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:8px;">
                ${RE.CUSTOM_TYPE_ICONS.map((ic) => `
                  <button type="button" class="pf-icon-pick ${ic.id === selectedIcon ? 'active' : ''}" data-icon-id="${esc(ic.id)}">
                    <span>${ic.svg}</span>
                    <span style="font-size:11px;font-weight:700;">${esc(ic.label)}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- Group Visibility Controls -->
            <div style="border:1px solid var(--border-color);border-radius:12px;padding:14px;background:var(--bg-surface-2);">
              <div style="font-weight:800;font-size:13.5px;margin-bottom:10px;">التحكم بالمجموعات الاختيارية وحساب العائد:</div>
              <div style="display:flex;flex-direction:column;gap:10px;">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:13.5px;">
                  <input type="checkbox" id="tb-show-site" ${showSiteProps ? 'checked' : ''} />
                  <span>إظهار خصائص موقع العقار (المساحة الإجمالية للأرض، عرض الواجهة، عمق الأرض، موقع العقار)</span>
                </label>
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:13.5px;">
                  <input type="checkbox" id="tb-show-specs" ${showSpecs ? 'checked' : ''} />
                  <span>إظهار مجموعة مواصفات العقار المخصصة</span>
                </label>
                <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                  <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:13.5px;">
                    <input type="checkbox" id="tb-enable-rev" ${enableRevenue ? 'checked' : ''} />
                    <span>تفعيل الإيرادات وحساب العائد الاستثماري</span>
                  </label>
                  <select id="tb-rev-mode" class="select hidden" style="width:auto;min-width:220px;">
                    <option value="simple">إيجار وحدة واحدة (فعلي / متوقع)</option>
                    <option value="multi_unit">متعدد الوحدات (إجمالي + تفصيلي)</option>
                  </select>
                </div>
              </div>
            </div>

            <!-- Custom Specification Fields Builder -->
            <div id="tb-specs-builder-wrap" style="border:1px solid var(--border-color);border-radius:12px;padding:14px;">
              <div style="font-weight:800;font-size:14px;margin-bottom:10px;">بناء وترتيب خانات المواصفات</div>

              <!-- Reuse Existing Fields -->
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid var(--border-color);">
                <div class="field" style="flex:1;min-width:220px;">
                  <label>استخدام خانة موجودة في أنواع أخرى</label>
                  <select id="tb-reuse-select" class="select">
                    <option value="">— اختر خانة لإضافتها —</option>
                    ${RE.REUSABLE_SPEC_FIELDS.map((f) => `<option value="${esc(f.key)}">${esc(f.label)} (${f.type === 'number' ? 'رقم' : f.type === 'select' ? 'قائمة منسدلة' : f.type === 'boolean' ? 'نعم أو لا' : 'نص'})</option>`).join('')}
                  </select>
                </div>
                <button type="button" id="tb-add-reused" class="btn btn-outline btn-sm" style="height:40px;">+ إضافة الخانة المحددة</button>
              </div>

              <!-- Add New Custom Field -->
              <div class="form-grid" style="align-items:end;margin-bottom:12px;">
                <div class="field col-4">
                  <label>إضافة خانة جديدة (اسم الخانة)</label>
                  <input id="tb-nf-label" class="input" placeholder="مثال: عدد الغرف / نسبة البناء" />
                </div>
                <div class="field col-3">
                  <label>نوع الخانة</label>
                  <select id="tb-nf-type" class="select">
                    <option value="text">نص</option>
                    <option value="number">رقم</option>
                    <option value="select">قائمة منسدلة</option>
                    <option value="boolean">نعم أو لا</option>
                  </select>
                </div>
                <div class="field col-3 hidden" id="tb-nf-opts-wrap">
                  <label>الخيارات (مفصولة بفاصلة ,)</label>
                  <input id="tb-nf-opts" class="input" placeholder="خيار 1، خيار 2" />
                </div>
                <div class="field col-2">
                  <label style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-bottom:8px;">
                    <input type="checkbox" id="tb-nf-req" />
                    <span>إلزامي</span>
                  </label>
                </div>
                <div class="field col-12" style="display:flex;justify-content:flex-end;">
                  <button type="button" id="tb-add-new-field" class="btn btn-accent btn-sm">+ إضافة الخانة الجديدة</button>
                </div>
              </div>

              <!-- Ordered Fields List -->
              <div id="tb-fields-list" style="display:flex;flex-direction:column;gap:8px;"></div>
            </div>
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn btn-primary" id="tb-save-btn">حفظ نوع العقار وإظهاره بالقائمة</button>
          <button type="button" class="btn btn-outline" id="tb-cancel-btn">إلغاء</button>
        `
      });

      const prefixInput = modal.querySelector('#tb-prefix');
      const prefixPreview = modal.querySelector('#tb-prefix-preview');
      const prefixStatus = modal.querySelector('#tb-prefix-status');
      const revCheckbox = modal.querySelector('#tb-enable-rev');
      const revModeSel = modal.querySelector('#tb-rev-mode');
      const specsCheckbox = modal.querySelector('#tb-show-specs');
      const specsWrap = modal.querySelector('#tb-specs-builder-wrap');
      const nfTypeSel = modal.querySelector('#tb-nf-type');
      const nfOptsWrap = modal.querySelector('#tb-nf-opts-wrap');
      const fieldsListEl = modal.querySelector('#tb-fields-list');

      function checkPrefix() {
        const cleaned = prefixInput.value.toUpperCase().replace(/[^A-Z]/g, '');
        if (prefixInput.value !== cleaned) prefixInput.value = cleaned;
        prefixPreview.textContent = cleaned ? `${cleaned}-0001` : '---0001';
        if (!cleaned) {
          prefixStatus.textContent = '';
          return false;
        }
        if (RE.numbering.isPrefixTaken(cleaned)) {
          prefixStatus.style.color = '#dc2626';
          prefixStatus.textContent = '⚠ هذا الرمز مستخدم مسبقاً — يمنع تكرار الأكواد نهائياً';
          return false;
        }
        prefixStatus.style.color = 'var(--status-success)';
        prefixStatus.textContent = '✓ رمز فريد ومتاح للترقيم التلقائي';
        return true;
      }

      function renderFieldsList() {
        if (!customFields.length) {
          fieldsListEl.innerHTML = '<div style="font-size:12.5px;color:var(--text-muted);text-align:center;padding:12px;">لم يتم إضافة خانات مواصفات بعد</div>';
          return;
        }
        fieldsListEl.innerHTML = customFields.map((f, idx) => {
          const typeLbl = f.type === 'number' ? 'رقم' : f.type === 'select' ? 'قائمة منسدلة' : f.type === 'boolean' ? 'نعم / لا' : 'نص';
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:10px;border:1px solid var(--border-color);background:var(--bg-surface-2);flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="badge badge-neutral">${idx + 1}</span>
                <strong>${esc(f.label)}</strong>
                <span class="badge badge-primary">${esc(typeLbl)}</span>
                ${f.type === 'select' && f.options?.length ? `<span style="font-size:11.5px;color:var(--text-muted);">(${esc(f.options.join('، '))})</span>` : ''}
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;cursor:pointer;margin-left:6px;">
                  <input type="checkbox" data-f-req="${idx}" ${f.required ? 'checked' : ''} />
                  <span>إلزامي</span>
                </label>
                <button type="button" class="btn btn-ghost btn-sm" data-f-up="${idx}" ${idx === 0 ? 'disabled' : ''}>▲</button>
                <button type="button" class="btn btn-ghost btn-sm" data-f-down="${idx}" ${idx === customFields.length - 1 ? 'disabled' : ''}>▼</button>
                <button type="button" class="btn btn-danger btn-sm" data-f-del="${idx}">حذف</button>
              </div>
            </div>
          `;
        }).join('');

        fieldsListEl.querySelectorAll('[data-f-req]').forEach((cb) => {
          cb.onchange = () => {
            customFields[Number(cb.dataset.fReq)].required = cb.checked;
          };
        });
        fieldsListEl.querySelectorAll('[data-f-up]').forEach((btn) => {
          btn.onclick = () => {
            const i = Number(btn.dataset.fUp);
            if (i <= 0) return;
            const [item] = customFields.splice(i, 1);
            customFields.splice(i - 1, 0, item);
            renderFieldsList();
          };
        });
        fieldsListEl.querySelectorAll('[data-f-down]').forEach((btn) => {
          btn.onclick = () => {
            const i = Number(btn.dataset.fDown);
            if (i >= customFields.length - 1) return;
            const [item] = customFields.splice(i, 1);
            customFields.splice(i + 1, 0, item);
            renderFieldsList();
          };
        });
        fieldsListEl.querySelectorAll('[data-f-del]').forEach((btn) => {
          btn.onclick = () => {
            customFields.splice(Number(btn.dataset.fDel), 1);
            renderFieldsList();
          };
        });
      }

      prefixInput.addEventListener('input', checkPrefix);

      modal.querySelectorAll('[data-icon-id]').forEach((btn) => {
        btn.onclick = () => {
          selectedIcon = btn.dataset.iconId;
          modal.querySelectorAll('[data-icon-id]').forEach((b) => b.classList.toggle('active', b === btn));
        };
      });

      modal.querySelector('#tb-show-site').onchange = (e) => { showSiteProps = e.target.checked; };
      specsCheckbox.onchange = (e) => {
        showSpecs = e.target.checked;
        specsWrap.classList.toggle('hidden', !showSpecs);
      };
      revCheckbox.onchange = (e) => {
        enableRevenue = e.target.checked;
        revModeSel.classList.toggle('hidden', !enableRevenue);
      };
      revModeSel.onchange = (e) => { revenueMode = e.target.value; };

      nfTypeSel.onchange = () => {
        nfOptsWrap.classList.toggle('hidden', nfTypeSel.value !== 'select');
      };

      modal.querySelector('#tb-add-reused').onclick = () => {
        const key = modal.querySelector('#tb-reuse-select').value;
        if (!key) return toast('اختر خانة أولاً', 'warning');
        if (customFields.some((f) => f.key === key)) return toast('هذه الخانة مضافة بالفعل', 'warning');
        const def = RE.REUSABLE_SPEC_FIELDS.find((f) => f.key === key);
        if (!def) return;
        customFields.push(JSON.parse(JSON.stringify(def)));
        modal.querySelector('#tb-reuse-select').value = '';
        renderFieldsList();
      };

      modal.querySelector('#tb-add-new-field').onclick = () => {
        const label = modal.querySelector('#tb-nf-label').value.trim();
        const type = nfTypeSel.value;
        const req = modal.querySelector('#tb-nf-req').checked;
        if (!label) return toast('يرجى إدخال اسم الخانة الجديدة', 'warning');
        let options = [];
        if (type === 'select') {
          options = modal.querySelector('#tb-nf-opts').value
            .split(/[,،]/)
            .map((s) => s.trim())
            .filter(Boolean);
          if (!options.length) return toast('يرجى إدخال خيار واحد على الأقل للقائمة المنسدلة', 'warning');
        }
        customFields.push({
          key: `cf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          label,
          type,
          options,
          required: req
        });
        modal.querySelector('#tb-nf-label').value = '';
        modal.querySelector('#tb-nf-opts').value = '';
        modal.querySelector('#tb-nf-req').checked = false;
        renderFieldsList();
      };

      renderFieldsList();

      modal.querySelector('#tb-cancel-btn').onclick = closeModal;
      modal.querySelector('#tb-save-btn').onclick = () => {
        const label = modal.querySelector('#tb-label').value.trim();
        const prefix = prefixInput.value.trim().toUpperCase().replace(/[^A-Z]/g, '');
        if (!label) return toast('يرجى إدخال اسم نوع العقار الجديد', 'warning');
        if ((state.propertyTypes || []).some((t) => String(t.label || '').trim() === label)) {
          return toast('يوجد نوع عقار مسجل بنفس الاسم', 'danger');
        }
        if (!prefix || !checkPrefix()) {
          return toast('يرجى إدخال رمز ترقيم إنجليزي فريد وغير مكرر', 'danger');
        }

        const newType = {
          id: `custom_${prefix.toLowerCase()}_${Date.now().toString(36)}`,
          label,
          specTitle: label,
          prefix,
          icon: selectedIcon,
          active: true,
          isCustom: true,
          showSiteProps,
          showSpecs,
          enableRevenue,
          revenueMode: enableRevenue ? revenueMode : 'none',
          customFields: showSpecs ? customFields : []
        };

        state.propertyTypes = state.propertyTypes || [];
        state.propertyTypes.push(newType);
        RE.storage.commit();
        closeModal();
        toast(`تمت إضافة نوع العقار «${label}» برمز (${prefix}) وإظهاره بالقائمة`, 'success');
        if (typeof onSaved === 'function') onSaved(newType);
      };
    }
  };
})(window);
