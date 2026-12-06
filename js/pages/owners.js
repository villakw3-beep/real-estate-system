(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.owners = {
    title: 'سجل الملاك السري',
    subtitle: 'إدارة بطاقات ملاك العقارات والعقارات المرتبطة بهم وسجل التواصل (للمصرح لهم فقط)',
    render(container) {
      const { esc, formatDate, icon, toast, openModal, closeModal } = RE.ui;
      if (!RE.auth.can('owners.view') && !RE.auth.can('owners.manage')) {
        container.innerHTML = `
          <div class="card empty-state">
            ${icon('shield')}
            <h3>صلاحية مقيدة</h3>
            <p>الاطلاع على سجل الملاك السري محصور بمدير النظام ومدير المبيعات أو من يمتلك صلاحية «الاطلاع على سجل الملاك».</p>
          </div>
        `;
        return;
      }

      const state = RE.storage.getState();
      state.owners = state.owners || [];
      const canManage = RE.auth.can('owners.manage');
      const activeUser = RE.auth.getActiveUser();
      let searchQ = '';

      function openOwnerModal(editId = null) {
        const existing = editId ? state.owners.find((o) => o.id === editId) : null;
        const cur = existing || {
          name: '',
          phone: '',
          whatsapp: '',
          email: '',
          civilId: '',
          notes: '',
          contactLog: []
        };

        const modal = openModal({
          title: existing ? `تعديل بطاقة المالك: ${existing.name}` : '🔑 إضافة مالك عقار جديد',
          size: 'modal-md',
          bodyHtml: `
            <div class="form-grid">
              <div class="field col-6">
                <label>اسم المالك الكامل <span class="req">*</span></label>
                <input id="ow-name" class="input" value="${esc(cur.name)}" placeholder="الاسم الثلاثي أو اسم الشركة المالكة" required />
              </div>
              <div class="field col-6">
                <label>الرقم المدني / السجل (اختياري)</label>
                <input id="ow-civil" class="input" dir="ltr" value="${esc(cur.civilId || '')}" placeholder="12 رقم مدني أو رقم سجل" />
              </div>
              <div class="field col-4">
                <label>رقم الهاتف <span class="req">*</span></label>
                <input id="ow-phone" class="input" dir="ltr" value="${esc(cur.phone)}" placeholder="9xxxxxxx" />
              </div>
              <div class="field col-4">
                <label>رقم الواتساب</label>
                <input id="ow-wa" class="input" dir="ltr" value="${esc(cur.whatsapp || cur.phone || '')}" placeholder="965xxxxxxxx" />
              </div>
              <div class="field col-4">
                <label>البريد الإلكتروني</label>
                <input id="ow-email" type="email" class="input" dir="ltr" value="${esc(cur.email || '')}" />
              </div>
              <div class="field col-12">
                <label>ملاحظات سرية وتفاصيل التعامل</label>
                <textarea id="ow-notes" class="textarea" style="min-height:76px;" placeholder="تفضيلات البيع، الوكيل، شروط العمولة أو المواعيد...">${esc(cur.notes || '')}</textarea>
              </div>
            </div>
          `,
          footerHtml: `
            <button type="button" id="ow-save" class="btn btn-primary">${existing ? 'حفظ التعديلات' : 'إضافة المالك'}</button>
            <button type="button" id="ow-cancel" class="btn btn-outline">إلغاء</button>
          `
        });

        modal.querySelector('#ow-cancel').onclick = closeModal;
        modal.querySelector('#ow-save').onclick = () => {
          const name = modal.querySelector('#ow-name').value.trim();
          const phone = modal.querySelector('#ow-phone').value.trim();
          if (!name || !phone) return toast('يرجى إدخال اسم المالك ورقم هاتفه', 'warning');

          const rec = {
            ...(existing || { id: RE.storage.uid('own'), createdAt: new Date().toISOString(), contactLog: [] }),
            name,
            civilId: modal.querySelector('#ow-civil').value.trim(),
            phone,
            whatsapp: modal.querySelector('#ow-wa').value.trim() || phone,
            email: modal.querySelector('#ow-email').value.trim(),
            notes: modal.querySelector('#ow-notes').value.trim(),
            updatedAt: new Date().toISOString()
          };

          if (existing) {
            const idx = state.owners.findIndex((o) => o.id === existing.id);
            if (idx >= 0) state.owners[idx] = rec;
          } else {
            state.owners.unshift(rec);
          }
          RE.storage.commit();
          closeModal();
          toast(existing ? 'تم تحديث بيانات المالك' : 'تمت إضافة المالك بنجاح', 'success');
          paint();
        };
      }

      function openOwnerLogModal(ownerId) {
        const owner = state.owners.find((o) => o.id === ownerId);
        if (!owner) return;
        owner.contactLog = Array.isArray(owner.contactLog) ? owner.contactLog : [];

        const modal = openModal({
          title: `📞 سجل التواصل مع المالك: ${owner.name}`,
          size: 'modal-md',
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:14px;">
              ${canManage ? `
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <input id="ow-log-note" class="input" style="flex:1;min-width:200px;" placeholder="سجّل ملخص المكالمة أو الاتفاق أو تحديث السعر..." />
                  <button type="button" id="ow-log-add" class="btn btn-primary btn-sm">+ تسجيل متابعة</button>
                </div>
              ` : ''}
              <div style="display:flex;flex-direction:column;gap:8px;max-height:320px;overflow-y:auto;">
                ${owner.contactLog.length ? owner.contactLog.map((lg) => `
                  <div style="padding:10px 12px;border-radius:9px;background:var(--bg-surface-2);border:1px solid var(--border-color);font-size:13px;">
                    <div style="font-weight:700;">${esc(lg.note)}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${esc(lg.by || 'موظف')} • ${formatDate(lg.at)}</div>
                  </div>
                `).join('') : '<div style="color:var(--text-muted);font-size:13px;">لا توجد متابعات مسجلة لهذا المالك بعد.</div>'}
              </div>
            </div>
          `,
          footerHtml: `<button type="button" id="ow-log-close" class="btn btn-outline">إغلاق</button>`
        });

        modal.querySelector('#ow-log-close').onclick = closeModal;
        const addBtn = modal.querySelector('#ow-log-add');
        if (addBtn) {
          addBtn.onclick = () => {
            const note = modal.querySelector('#ow-log-note').value.trim();
            if (!note) return toast('اكتب ملخص المتابعة أولاً', 'warning');
            owner.contactLog.unshift({
              id: RE.storage.uid('olg'),
              note,
              by: activeUser?.name || 'موظف',
              at: new Date().toISOString()
            });
            owner.updatedAt = new Date().toISOString();
            RE.storage.commit();
            toast('تم تسجيل المتابعة في سجل المالك', 'success');
            closeModal();
            openOwnerLogModal(ownerId);
          };
        }
      }

      function paint() {
        const q = searchQ.trim().toLowerCase();
        const props = (state.properties || []).filter((p) => !p.isDraft);
        const list = (state.owners || []).filter((o) => {
          if (!q) return true;
          return `${o.name} ${o.phone} ${o.whatsapp} ${o.email} ${o.civilId} ${o.notes}`.toLowerCase().includes(q);
        });

        container.innerHTML = `
          <div class="toolbar">
            <div class="toolbar-filters">
              <input id="owners-search" class="input" type="search" placeholder="بحث باسم المالك، الهاتف، الرقم المدني..." value="${esc(searchQ)}" style="min-width:250px;" />
            </div>
            ${canManage ? `<button type="button" id="btn-add-owner" class="btn btn-primary btn-sm">+ إضافة مالك جديد</button>` : ''}
          </div>

          ${!list.length ? `
            <div class="card empty-state">
              ${icon('key')}
              <h3>سجل الملاك فارغ حالياً</h3>
              <p>أضف بطاقات الملاك لربط عقاراتهم ومتابعة سجل التواصل معهم بسرية تامة (تظهر فقط للمصرح لهم).</p>
              ${canManage ? `<button type="button" id="empty-add-owner" class="btn btn-primary">+ إضافة أول مالك</button>` : ''}
            </div>
          ` : `
            <div class="grid grid-2">
              ${list.map((o) => {
                const linkedProps = props.filter((p) => p.ownerId === o.id);
                const logsCount = Array.isArray(o.contactLog) ? o.contactLog.length : 0;
                return `
                  <div class="card">
                    <div class="card-header">
                      <div>
                        <h3 class="card-title" style="margin:0;">${esc(o.name)}</h3>
                        <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                          ${o.civilId ? `الرقم المدني: <span dir="ltr">${esc(o.civilId)}</span> • ` : ''}أُضيف: ${formatDate(o.createdAt)}
                        </div>
                      </div>
                      <span class="badge ${linkedProps.length ? 'badge-primary' : 'badge-neutral'}">${linkedProps.length} عقار مرتبط</span>
                    </div>
                    <div class="card-body" style="display:flex;flex-direction:column;gap:10px;font-size:13px;">
                      <div style="display:flex;gap:12px;flex-wrap:wrap;color:var(--text-secondary);">
                        <span dir="ltr">📞 ${esc(o.phone || '—')}</span>
                        ${o.whatsapp ? `<span dir="ltr">💬 ${esc(o.whatsapp)}</span>` : ''}
                        ${o.email ? `<span dir="ltr">✉️ ${esc(o.email)}</span>` : ''}
                      </div>
                      ${o.notes ? `<div style="background:var(--bg-surface-2);padding:8px 10px;border-radius:8px;font-size:12.5px;">${esc(o.notes)}</div>` : ''}
                      ${linkedProps.length ? `
                        <div>
                          <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:5px;font-weight:700;">العقارات المرتبطة بهذا المالك:</div>
                          <div style="display:flex;flex-wrap:wrap;gap:6px;">
                            ${linkedProps.map((p) => `
                              <button type="button" class="btn btn-outline btn-sm" data-open-prop="${esc(p.id)}">
                                <span class="code-chip" style="font-size:10.5px;">${esc(p.code)}</span> ${esc(p.typeLabel)} — ${esc(p.area)}
                              </button>
                            `).join('')}
                          </div>
                        </div>
                      ` : ''}
                    </div>
                    <div class="property-card-actions" style="flex-wrap:wrap;gap:6px;">
                      <div style="display:flex;gap:6px;">
                        <button type="button" class="btn btn-outline btn-sm" data-owner-log="${esc(o.id)}">سجل التواصل (${logsCount})</button>
                        ${o.whatsapp || o.phone ? `<button type="button" class="btn btn-whatsapp btn-sm" data-owner-wa="${esc(o.id)}">واتساب</button>` : ''}
                      </div>
                      <div style="display:flex;gap:6px;">
                        ${canManage ? `<button type="button" class="btn btn-outline btn-sm" data-edit-owner="${esc(o.id)}">تعديل</button>` : ''}
                        ${canManage ? `<button type="button" class="btn btn-danger btn-sm" data-del-owner="${esc(o.id)}">حذف</button>` : ''}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        `;

        const sIn = container.querySelector('#owners-search');
        sIn.oninput = (e) => {
          searchQ = e.target.value;
          paint();
          const f = container.querySelector('#owners-search');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
        const addBtn = container.querySelector('#btn-add-owner');
        if (addBtn) addBtn.onclick = () => openOwnerModal();
        const emptyBtn = container.querySelector('#empty-add-owner');
        if (emptyBtn) emptyBtn.onclick = () => openOwnerModal();

        container.querySelectorAll('[data-open-prop]').forEach((b) => {
          b.onclick = () => RE.ui.openPropertyDetailModal(b.dataset.openProp);
        });
        container.querySelectorAll('[data-owner-log]').forEach((b) => {
          b.onclick = () => openOwnerLogModal(b.dataset.ownerLog);
        });
        container.querySelectorAll('[data-owner-wa]').forEach((b) => {
          b.onclick = () => {
            const o = state.owners.find((x) => x.id === b.dataset.ownerWa);
            if (o) RE.adapters.sendWhatsAppMessage(o.whatsapp || o.phone, `السلام عليكم أستاذ/ة ${o.name}، معكم ${state.settings.companyName}.`);
          };
        });
        container.querySelectorAll('[data-edit-owner]').forEach((b) => {
          b.onclick = () => openOwnerModal(b.dataset.editOwner);
        });
        container.querySelectorAll('[data-del-owner]').forEach((b) => {
          b.onclick = () => {
            const o = state.owners.find((x) => x.id === b.dataset.delOwner);
            if (!o || !global.confirm(`حذف بطاقة المالك "${o.name}"؟`)) return;
            state.owners = state.owners.filter((x) => x.id !== o.id);
            RE.storage.commit();
            toast('تم حذف بطاقة المالك', 'success');
            paint();
          };
        });
      }

      paint();
    }
  };
})(window);
