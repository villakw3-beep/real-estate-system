(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  let activeTab = 'upcoming'; // today | upcoming | completed | all
  let filterMarketer = '';
  let searchQ = '';

  function getStatusMeta(id) {
    return (RE.VIEWING_STATUSES || []).find((s) => s.id === id) || { id: 'scheduled', label: 'مجدولة', badge: 'badge-info' };
  }

  RE.pages.viewings = {
    title: 'جدول المعاينات والمواعيد',
    subtitle: 'جدولة معاينات العقارات، متابعة النتائج، وتنبيهات المواعيد التلقائية',
    render(container, params = {}) {
      const state = RE.storage.getState();
      state.viewings = state.viewings || [];
      const { esc, formatDate, icon, toast, openModal, closeModal } = RE.ui;
      const canManage = RE.auth.can('requests.create') || RE.auth.can('properties.create') || RE.auth.can('contracts.manage');
      const activeUser = RE.auth.getActiveUser();
      const todayIso = new Date().toISOString().slice(0, 10);

      function openViewingModal(editId = null, prefill = {}) {
        const existing = editId ? state.viewings.find((v) => v.id === editId) : null;
        const props = (state.properties || []).filter((p) => !p.isDraft);
        const reqs = state.requests || [];
        const staff = (state.users || []).filter((u) => u.active !== false);

        const cur = existing || {
          propertyId: prefill.propertyId || '',
          requestId: prefill.requestId || '',
          marketerId: prefill.marketerId || activeUser?.id || '',
          clientName: prefill.clientName || '',
          clientPhone: prefill.clientPhone || '',
          viewingDate: prefill.viewingDate || todayIso,
          viewingTime: prefill.viewingTime || '17:00',
          status: 'scheduled',
          locationNote: '',
          feedback: ''
        };

        const modal = openModal({
          title: existing ? 'تعديل موعد المعاينة ونتيجتها' : '📅 جدولة موعد معاينة عقار جديد',
          size: 'modal-md',
          bodyHtml: `
            <form id="viewing-form" class="form-grid">
              <div class="field col-6">
                <label>العقار المراد معاينته <span class="req">*</span></label>
                <select id="vw-prop" class="select" required>
                  <option value="">— اختر العقار —</option>
                  ${props.map((p) => `<option value="${esc(p.id)}" ${cur.propertyId === p.id ? 'selected' : ''}>[${esc(p.code)}] ${esc(p.typeLabel)} — ${esc(p.area || p.governorate)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>ربط بطلب عميل (اختياري)</label>
                <select id="vw-req" class="select">
                  <option value="">— بدون ربط / عميل مباشر —</option>
                  ${reqs.map((r) => `<option value="${esc(r.id)}" ${cur.requestId === r.id ? 'selected' : ''}>${esc(r.clientName)} (${esc(r.area || r.typeLabel || 'طلب')})</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>اسم العميل <span class="req">*</span></label>
                <input id="vw-client-name" class="input" value="${esc(cur.clientName)}" placeholder="اسم العميل الكامل" required />
              </div>
              <div class="field col-6">
                <label>رقم هاتف / واتساب العميل</label>
                <input id="vw-client-phone" class="input" dir="ltr" value="${esc(cur.clientPhone)}" placeholder="965xxxxxxxx أو 8 أرقام" />
              </div>
              <div class="field col-4">
                <label>تاريخ المعاينة <span class="req">*</span></label>
                <input id="vw-date" type="date" class="input" value="${esc(String(cur.viewingDate || todayIso).slice(0, 10))}" required />
              </div>
              <div class="field col-4">
                <label>الوقت</label>
                <input id="vw-time" type="time" class="input" value="${esc(cur.viewingTime || '17:00')}" />
              </div>
              <div class="field col-4">
                <label>المسوق المرافق</label>
                <select id="vw-marketer" class="select">
                  <option value="">— اختر المسوق —</option>
                  ${staff.map((u) => `<option value="${esc(u.id)}" ${cur.marketerId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>حالة / نتيجة المعاينة</label>
                <select id="vw-status" class="select">
                  ${(RE.VIEWING_STATUSES || []).map((st) => `<option value="${esc(st.id)}" ${cur.status === st.id ? 'selected' : ''}>${esc(st.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>نقطة الالتقاء / ملاحظة الموقع</label>
                <input id="vw-loc-note" class="input" value="${esc(cur.locationNote || '')}" placeholder="مثال: عند مدخل العقار / المسجد المجاور" />
              </div>
              <div class="field col-12">
                <label>تقرير وانطباع العميل بعد المعاينة</label>
                <textarea id="vw-feedback" class="textarea" style="min-height:76px;" placeholder="سجّل ملاحظات العميل، السعر المقترح، أو الخطوة القادمة...">${esc(cur.feedback || '')}</textarea>
              </div>
            </form>
          `,
          footerHtml: `
            <button type="button" id="vw-save" class="btn btn-primary">${existing ? 'حفظ التعديلات' : 'تأكيد وحجز المعاينة'}</button>
            <button type="button" id="vw-cancel" class="btn btn-outline">إلغاء</button>
          `
        });

        const reqSel = modal.querySelector('#vw-req');
        const nameEl = modal.querySelector('#vw-client-name');
        const phoneEl = modal.querySelector('#vw-client-phone');
        reqSel.onchange = () => {
          const found = reqs.find((r) => r.id === reqSel.value);
          if (found) {
            nameEl.value = found.clientName || '';
            phoneEl.value = found.whatsapp || found.phone || '';
          }
        };

        modal.querySelector('#vw-cancel').onclick = closeModal;
        modal.querySelector('#vw-save').onclick = () => {
          const propertyId = modal.querySelector('#vw-prop').value;
          const clientName = nameEl.value.trim();
          const viewingDate = modal.querySelector('#vw-date').value;
          if (!propertyId) return toast('اختر العقار المراد معاينته', 'warning');
          if (!clientName) return toast('أدخل اسم العميل', 'warning');
          if (!viewingDate) return toast('حدد تاريخ المعاينة', 'warning');

          const requestId = reqSel.value;
          const marketerId = modal.querySelector('#vw-marketer').value;
          const marketerName = staff.find((u) => u.id === marketerId)?.name || '';
          const statusVal = modal.querySelector('#vw-status').value;

          const payload = {
            ...(existing || { id: RE.storage.uid('vw'), createdAt: new Date().toISOString() }),
            propertyId,
            requestId,
            marketerId,
            marketerName,
            clientName,
            clientPhone: phoneEl.value.trim(),
            viewingDate,
            viewingTime: modal.querySelector('#vw-time').value,
            status: statusVal,
            locationNote: modal.querySelector('#vw-loc-note').value.trim(),
            feedback: modal.querySelector('#vw-feedback').value.trim(),
            updatedAt: new Date().toISOString()
          };

          if (existing) {
            const idx = state.viewings.findIndex((x) => x.id === existing.id);
            if (idx >= 0) state.viewings[idx] = payload;
          } else {
            state.viewings.unshift(payload);
            // Automatically advance linked request pipeline stage to 'viewing' if still early
            if (requestId) {
              const linkedReq = (state.requests || []).find((r) => r.id === requestId);
              if (linkedReq && (!linkedReq.pipelineStage || linkedReq.pipelineStage === 'new' || linkedReq.pipelineStage === 'offers_sent')) {
                linkedReq.pipelineStage = 'viewing';
              }
            }
          }

          if (statusVal === 'negotiating' && requestId) {
            const linkedReq = (state.requests || []).find((r) => r.id === requestId);
            if (linkedReq && linkedReq.pipelineStage !== 'contracted') {
              linkedReq.pipelineStage = 'negotiating';
            }
          }

          RE.storage.commit();
          RE.notifications?.checkUpcomingViewings?.();
          closeModal();
          toast(existing ? 'تم تحديث موعد المعاينة بنجاح' : 'تم حجز موعد المعاينة بنجاح', 'success');
          paint();
        };
      }

      function sendViewingWhatsApp(v) {
        const prop = (state.properties || []).find((p) => p.id === v.propertyId);
        const mapsUrl = prop ? RE.adapters.buildGoogleMapsUrl(prop) : '';
        const msg = [
          `السلام عليكم أستاذ/ة ${v.clientName}،`,
          `نؤكد لكم موعد معاينة العقار${prop ? ` [${prop.code}] ${prop.typeLabel} في ${prop.area}` : ''} من ${state.settings.companyName}.`,
          `📅 التاريخ: ${v.viewingDate}${v.viewingTime ? ` الساعة ${v.viewingTime}` : ''}`,
          v.locationNote ? `📍 نقطة الالتقاء: ${v.locationNote}` : '',
          mapsUrl ? `🗺️ الموقع على الخريطة: ${mapsUrl}` : '',
          'نتطلع للقائكم!'
        ].filter(Boolean).join('\n');
        RE.adapters.sendWhatsAppMessage(v.clientPhone, msg);
      }

      function getFiltered() {
        const q = searchQ.trim().toLowerCase();
        return (state.viewings || []).filter((v) => {
          const d = String(v.viewingDate || '').slice(0, 10);
          if (activeTab === 'today' && d !== todayIso) return false;
          if (activeTab === 'upcoming' && (v.status !== 'scheduled' || d < todayIso)) return false;
          if (activeTab === 'completed' && !['completed', 'interested', 'negotiating', 'not_suitable'].includes(v.status)) return false;
          if (filterMarketer && v.marketerId !== filterMarketer) return false;
          if (q) {
            const prop = (state.properties || []).find((p) => p.id === v.propertyId);
            const hay = `${v.clientName} ${v.clientPhone} ${v.marketerName || ''} ${v.feedback || ''} ${prop?.code || ''} ${prop?.area || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        }).sort((a, b) => `${a.viewingDate || ''} ${a.viewingTime || ''}`.localeCompare(`${b.viewingDate || ''} ${b.viewingTime || ''}`));
      }

      function paint() {
        const all = state.viewings || [];
        const todayCount = all.filter((v) => String(v.viewingDate || '').slice(0, 10) === todayIso).length;
        const upcomingCount = all.filter((v) => v.status === 'scheduled' && String(v.viewingDate || '').slice(0, 10) >= todayIso).length;
        const interestedCount = all.filter((v) => v.status === 'interested' || v.status === 'negotiating').length;
        const staff = (state.users || []).filter((u) => u.active !== false);
        const list = getFiltered();

        // Group by date for calendar-style readability
        const grouped = new Map();
        list.forEach((v) => {
          const dk = String(v.viewingDate || 'غير محدد').slice(0, 10);
          if (!grouped.has(dk)) grouped.set(dk, []);
          grouped.get(dk).push(v);
        });

        container.innerHTML = `
          <div class="kpi-grid" style="margin-bottom:16px;">
            <div class="kpi-card">
              <div class="kpi-label">معاينات اليوم</div>
              <div class="kpi-value">${todayCount}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">المواعيد القادمة المجدولة</div>
              <div class="kpi-value">${upcomingCount}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">عملاء مهتمون / تفاوض</div>
              <div class="kpi-value" style="color:var(--status-success);">${interestedCount}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">إجمالي المعاينات المسجلة</div>
              <div class="kpi-value">${all.length}</div>
            </div>
          </div>

          <div class="tabs">
            <button type="button" class="tab-btn ${activeTab === 'upcoming' ? 'active' : ''}" data-vtab="upcoming">القادمة (${upcomingCount})</button>
            <button type="button" class="tab-btn ${activeTab === 'today' ? 'active' : ''}" data-vtab="today">معاينات اليوم (${todayCount})</button>
            <button type="button" class="tab-btn ${activeTab === 'completed' ? 'active' : ''}" data-vtab="completed">المنتهية والنتائج</button>
            <button type="button" class="tab-btn ${activeTab === 'all' ? 'active' : ''}" data-vtab="all">الكل (${all.length})</button>
          </div>

          <div class="toolbar">
            <div class="toolbar-filters">
              <input id="vw-search" class="input" type="search" placeholder="بحث بالعميل، كود العقار، المنطقة..." value="${esc(searchQ)}" style="min-width:220px;" />
              <select id="vw-filter-marketer" class="select">
                <option value="">كل المسوقين</option>
                ${staff.map((u) => `<option value="${esc(u.id)}" ${filterMarketer === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
              </select>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" id="btn-go-pipeline" class="btn btn-outline btn-sm">${icon('kanban')} مسار الصفقات</button>
              ${canManage ? `<button type="button" id="btn-new-viewing" class="btn btn-primary btn-sm">+ حجز معاينة جديدة</button>` : ''}
            </div>
          </div>

          ${!list.length ? `
            <div class="card empty-state">
              ${icon('calendar')}
              <h3>لا توجد مواعيد معاينة في هذا العرض</h3>
              <p>احجز معاينة عقارية جديدة لربطها بالعميل والعقار والمسوق مع تنبيه تلقائي وتأكيد عبر واتساب.</p>
              ${canManage ? `<button type="button" id="empty-new-vw" class="btn btn-primary">+ جدولة معاينة</button>` : ''}
            </div>
          ` : `
            <div style="display:flex;flex-direction:column;gap:18px;">
              ${Array.from(grouped.entries()).map(([dateKey, items]) => `
                <div>
                  <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
                    <span class="badge ${dateKey === todayIso ? 'badge-success' : 'badge-primary'}" style="font-size:12.5px;padding:4px 12px;">
                      📅 ${dateKey === todayIso ? `اليوم — ${formatDate(dateKey)}` : formatDate(dateKey)}
                    </span>
                    <span style="font-size:12px;color:var(--text-muted);">${items.length} موعد</span>
                  </div>
                  <div class="grid grid-2">
                    ${items.map((v) => {
                      const prop = (state.properties || []).find((p) => p.id === v.propertyId);
                      const st = getStatusMeta(v.status);
                      return `
                        <div class="card">
                          <div class="card-header">
                            <div>
                              <h3 class="card-title" style="margin:0;">${esc(v.clientName)}</h3>
                              <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                                ⏰ ${esc(v.viewingTime || 'غير محدد')} • المسوق: <strong>${esc(v.marketerName || '—')}</strong>
                              </div>
                            </div>
                            <span class="badge ${st.badge}">${esc(st.label)}</span>
                          </div>
                          <div class="card-body" style="display:flex;flex-direction:column;gap:8px;font-size:13px;">
                            ${prop ? `
                              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;background:var(--bg-surface-2);border:1px solid var(--border-color);">
                                <div>
                                  <span class="code-chip" style="font-size:11px;">${esc(prop.code)}</span>
                                  <strong>${esc(prop.typeLabel)} — ${esc(prop.area || prop.governorate)}</strong>
                                </div>
                                <button type="button" class="btn btn-ghost btn-sm" data-open-prop="${esc(prop.id)}">التفاصيل</button>
                              </div>
                            ` : '<div style="color:var(--text-muted);">العقار غير مرتبط</div>'}
                            <div style="display:flex;gap:12px;flex-wrap:wrap;color:var(--text-secondary);">
                              ${v.clientPhone ? `<span dir="ltr">📞 ${esc(v.clientPhone)}</span>` : ''}
                              ${v.locationNote ? `<span>📍 ${esc(v.locationNote)}</span>` : ''}
                            </div>
                            ${v.feedback ? `<div style="background:var(--bg-surface-2);padding:8px 10px;border-radius:8px;font-size:12.5px;"><strong>النتيجة والملاحظات:</strong> ${esc(v.feedback)}</div>` : ''}
                          </div>
                          <div class="property-card-actions" style="flex-wrap:wrap;gap:6px;">
                            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                              ${v.clientPhone ? `<button type="button" class="btn btn-whatsapp btn-sm" data-wa-vw="${esc(v.id)}">تأكيد واتساب</button>` : ''}
                              ${canManage && v.status === 'scheduled' ? `<button type="button" class="btn btn-accent btn-sm" data-quick-status="${esc(v.id)}" data-st="interested">✓ مهتم</button>` : ''}
                              ${RE.auth.can('contracts.manage') && prop ? `<button type="button" class="btn btn-outline btn-sm" data-make-contract="${esc(v.id)}">إبرام عقد</button>` : ''}
                            </div>
                            <div style="display:flex;gap:6px;">
                              ${canManage ? `<button type="button" class="btn btn-outline btn-sm" data-edit-vw="${esc(v.id)}">تعديل</button>` : ''}
                              ${canManage ? `<button type="button" class="btn btn-danger btn-sm" data-del-vw="${esc(v.id)}">حذف</button>` : ''}
                            </div>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        `;

        container.querySelectorAll('[data-vtab]').forEach((b) => {
          b.onclick = () => { activeTab = b.dataset.vtab; paint(); };
        });
        const sIn = container.querySelector('#vw-search');
        sIn.oninput = (e) => {
          searchQ = e.target.value;
          paint();
          const f = container.querySelector('#vw-search');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
        container.querySelector('#vw-filter-marketer').onchange = (e) => { filterMarketer = e.target.value; paint(); };
        container.querySelector('#btn-go-pipeline').onclick = () => RE.router.go('pipeline');
        const newBtn = container.querySelector('#btn-new-viewing');
        if (newBtn) newBtn.onclick = () => openViewingModal();
        const emptyBtn = container.querySelector('#empty-new-vw');
        if (emptyBtn) emptyBtn.onclick = () => openViewingModal();

        container.querySelectorAll('[data-open-prop]').forEach((b) => {
          b.onclick = () => RE.ui.openPropertyDetailModal(b.dataset.openProp);
        });
        container.querySelectorAll('[data-wa-vw]').forEach((b) => {
          b.onclick = () => {
            const v = state.viewings.find((x) => x.id === b.dataset.waVw);
            if (v) sendViewingWhatsApp(v);
          };
        });
        container.querySelectorAll('[data-quick-status]').forEach((b) => {
          b.onclick = () => {
            const v = state.viewings.find((x) => x.id === b.dataset.quickStatus);
            if (!v) return;
            v.status = b.dataset.st;
            v.updatedAt = new Date().toISOString();
            RE.storage.commit();
            toast('تم تحديث نتيجة المعاينة', 'success');
            paint();
          };
        });
        container.querySelectorAll('[data-make-contract]').forEach((b) => {
          b.onclick = () => {
            const v = state.viewings.find((x) => x.id === b.dataset.makeContract);
            if (v) RE.router.go('contracts', { newFromPropertyId: v.propertyId, requestId: v.requestId });
          };
        });
        container.querySelectorAll('[data-edit-vw]').forEach((b) => {
          b.onclick = () => openViewingModal(b.dataset.editVw);
        });
        container.querySelectorAll('[data-del-vw]').forEach((b) => {
          b.onclick = () => {
            const v = state.viewings.find((x) => x.id === b.dataset.delVw);
            if (!v || !global.confirm(`حذف موعد معاينة العميل "${v.clientName}"؟`)) return;
            state.viewings = state.viewings.filter((x) => x.id !== v.id);
            RE.storage.commit();
            toast('تم حذف موعد المعاينة', 'success');
            paint();
          };
        });
      }

      paint();
      if (params.newViewing) {
        openViewingModal(null, params.prefill || {});
      }
    }
  };
})(window);
