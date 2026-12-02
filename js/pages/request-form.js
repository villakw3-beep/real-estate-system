(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages['request-form'] = {
    title: 'إضافة طلب عميل',
    subtitle: 'تسجيل طلب عميل وتشغيل المطابقة الذكية تلقائياً',
    render(container, params = {}) {
      const state = RE.storage.getState();
      const { esc, toast, icon } = RE.ui;
      const types = (state.propertyTypes || []).filter((t) => t.active !== false);
      const editReq = params.editId ? state.requests.find((r) => r.id === params.editId) : null;
      const allAreas = Object.values(RE.GOVERNORATES).flat();

      container.innerHTML = `
        <form id="request-form" class="card" novalidate>
          <div class="card-header">
            <h3 class="card-title">${icon(editReq ? 'edit' : 'file-plus')} ${editReq ? `تعديل طلب: ${esc(editReq.clientName)}` : 'تسجيل طلب عميل جديد'}</h3>
            <span class="badge badge-accent">${icon('sparkles')} سيتم البحث والمطابقة تلقائياً فور الحفظ</span>
          </div>

          <div class="card-body">
            <div class="form-grid">
              <div class="field col-4">
                <label>اسم العميل <span class="req">*</span></label>
                <input id="rf-name" class="input" placeholder="الاسم الكامل" value="${esc(editReq?.clientName || '')}" required />
              </div>
              <div class="field col-4">
                <label>رقم الهاتف <span class="req">*</span></label>
                <input id="rf-phone" class="input" dir="ltr" placeholder="99112233" value="${esc(editReq?.phone || '')}" required />
              </div>
              <div class="field col-4">
                <label>رقم الواتساب</label>
                <input id="rf-wa" class="input" dir="ltr" placeholder="96599112233" value="${esc(editReq?.whatsapp || '')}" />
              </div>

              <div class="field col-4">
                <label>البريد الإلكتروني</label>
                <input id="rf-email" type="email" class="input" dir="ltr" placeholder="client@example.com" value="${esc(editReq?.email || '')}" />
              </div>
              <div class="field col-4">
                <label>نوع العقار المطلوب <span class="req">*</span></label>
                <select id="rf-type" class="select">
                  <option value="any">أي نوع عقار</option>
                  ${types.map((t) => `<option value="${esc(t.id)}" ${editReq?.typeId === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-4">
                <label>المحافظة المفضلة</label>
                <select id="rf-gov" class="select">
                  <option value="">كل المحافظات</option>
                  ${Object.keys(RE.GOVERNORATES).map((g) => `<option value="${esc(g)}" ${editReq?.governorate === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
                </select>
              </div>

              <div class="field col-6">
                <label>المنطقة المطلوبة</label>
                <input id="rf-area" class="input" list="rf-areas-list" placeholder="مثال: الشامية" value="${esc(editReq?.area || '')}" />
                <datalist id="rf-areas-list">
                  ${allAreas.map((a) => `<option value="${esc(a)}"></option>`).join('')}
                </datalist>
              </div>

              <div class="field col-6">
                <label>مناطق بديلة (افصل بينها بفاصلة)</label>
                <input id="rf-alt-areas" class="input" placeholder="مثال: كيفان، الروضة، العديلية" value="${esc((editReq?.altAreas || []).join('، '))}" />
              </div>

              <div class="field col-4">
                <label>الحد الأدنى للسعر (${esc(state.settings.currency)})</label>
                <input id="rf-min-price" type="number" min="0" step="any" class="input" placeholder="مثال: 500000" value="${esc(editReq?.minPrice || '')}" />
              </div>
              <div class="field col-4">
                <label>الحد الأعلى للسعر (${esc(state.settings.currency)})</label>
                <input id="rf-max-price" type="number" min="0" step="any" class="input" placeholder="مثال: 1200000" value="${esc(editReq?.maxPrice || '')}" />
              </div>
              <div class="field col-4">
                <label>المساحة المطلوبة (م²)</label>
                <input id="rf-size" type="number" min="0" step="any" class="input" placeholder="مثال: 500" value="${esc(editReq?.requiredSize || '')}" />
              </div>

              <div class="field col-12">
                <label>الشروط الخاصة</label>
                <textarea id="rf-special" class="textarea" style="min-height:72px;" placeholder="مثال: زاوية، شارع رئيسي، مصعد، مسبح، وثيقة حرة...">${esc(editReq?.specialConditions || '')}</textarea>
              </div>
              <div class="field col-12">
                <label>الملاحظات</label>
                <textarea id="rf-notes" class="textarea" style="min-height:66px;" placeholder="أي ملاحظات إضافية عن العميل أو طريقة التمويل...">${esc(editReq?.notes || '')}</textarea>
              </div>
            </div>
          </div>

          <div class="card-header" style="border-top:1px solid var(--border-color);border-bottom:none;background:var(--bg-surface-2);justify-content:flex-end;">
            <button type="button" id="rf-cancel" class="btn btn-outline">إلغاء</button>
            <button type="submit" class="btn btn-primary btn-lg">${editReq ? 'حفظ التعديلات والمطابقة' : 'حفظ الطلب وتشغيل المطابقة الذكية'}</button>
          </div>
        </form>
      `;

      container.querySelector('#rf-cancel').onclick = () => RE.router.go('requests');

      container.querySelector('#request-form').onsubmit = (e) => {
        e.preventDefault();
        const clientName = container.querySelector('#rf-name').value.trim();
        const phone = container.querySelector('#rf-phone').value.trim();
        if (!clientName || !phone) {
          return toast('يرجى إدخال اسم العميل ورقم الهاتف', 'warning');
        }

        const typeId = container.querySelector('#rf-type').value;
        const typeCfg = types.find((t) => t.id === typeId);
        const altRaw = container.querySelector('#rf-alt-areas').value;
        const altAreas = altRaw.split(/[،,]+/).map((s) => s.trim()).filter(Boolean);

        const payload = {
          clientName,
          phone,
          whatsapp: container.querySelector('#rf-wa').value.trim() || phone,
          email: container.querySelector('#rf-email').value.trim(),
          typeId,
          typeLabel: typeId === 'any' ? 'أي نوع' : (typeCfg?.label || 'عقار'),
          governorate: container.querySelector('#rf-gov').value,
          area: container.querySelector('#rf-area').value.trim(),
          altAreas,
          minPrice: Number(container.querySelector('#rf-min-price').value || 0),
          maxPrice: Number(container.querySelector('#rf-max-price').value || 0),
          requiredSize: Number(container.querySelector('#rf-size').value || 0),
          specialConditions: container.querySelector('#rf-special').value.trim(),
          notes: container.querySelector('#rf-notes').value.trim(),
          status: editReq?.status || 'active'
        };

        if (editReq) {
          Object.assign(editReq, payload, { updatedAt: new Date().toISOString() });
          RE.storage.commit();
          toast('تم تحديث الطلب وعرض المطابقات', 'success');
          RE.router.go('matching', { requestId: editReq.id });
        } else {
          const newReq = {
            id: RE.storage.uid('req'),
            ...payload,
            createdAt: new Date().toISOString()
          };
          state.requests.unshift(newReq);
          RE.storage.commit();
          RE.bus.emit('request:created', newReq);
          toast('تم حفظ الطلب وتشغيل محرك المطابقة الذكي', 'success');
          RE.router.go('matching', { requestId: newReq.id });
        }
      };
    }
  };
})(window);
