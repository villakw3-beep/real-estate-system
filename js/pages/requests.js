(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.requests = {
    title: 'طلبات العملاء',
    subtitle: 'متابعة طلبات الشراء والاستثمار والبحث الذكي عن المطابقات',
    render(container, params = {}) {
      const state = RE.storage.getState();
      const { esc, formatPrice, formatDate, icon, toast } = RE.ui;
      const canCreate = RE.auth.can('requests.create');
      let searchQ = params.searchQuery || '';

      function paint() {
        const q = searchQ.trim().toLowerCase();
        const list = (state.requests || []).filter((r) => {
          if (!q) return true;
          const hay = `${r.clientName} ${r.phone} ${r.whatsapp} ${r.email} ${r.typeLabel} ${r.area} ${(r.altAreas || []).join(' ')} ${r.specialConditions}`.toLowerCase();
          return hay.includes(q);
        });

        container.innerHTML = `
          <div class="toolbar">
            <div class="toolbar-filters">
              <input id="req-search" class="input" type="search" placeholder="بحث باسم العميل، الهاتف، المنطقة..." value="${esc(searchQ)}" style="min-width:250px;" />
            </div>
            ${canCreate ? `<button id="btn-add-req" class="btn btn-primary btn-sm">+ إضافة طلب عميل</button>` : ''}
          </div>

          ${!list.length ? `
            <div class="card empty-state">
              ${icon('users')}
              <h3>لا توجد طلبات عملاء مطابقة</h3>
              <p>أضف طلب عميل جديد ليقوم نظام المطابقة الذكي بإيجاد العقارات المناسبة تلقائياً.</p>
            </div>
          ` : `
            <div class="grid grid-2">
              ${list.map((r) => {
                const matchRes = RE.matching.findMatchesForRequest(r);
                const exactCnt = matchRes.exactMatches.length;
                const nearCnt = matchRes.nearMatches.length;
                return `
                  <div class="card">
                    <div class="card-header">
                      <div>
                        <h3 class="card-title">${esc(r.clientName)}</h3>
                        <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">تاريخ الطلب: ${formatDate(r.createdAt)}</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <span class="badge ${exactCnt ? 'badge-success' : 'badge-neutral'}">${exactCnt} مطابق</span>
                        ${nearCnt ? `<span class="badge badge-warning">${nearCnt} قريب</span>` : ''}
                      </div>
                    </div>
                    <div class="card-body" style="display:flex;flex-direction:column;gap:10px;font-size:13.5px;">
                      <div style="display:flex;flex-wrap:wrap;gap:12px;color:var(--text-secondary);">
                        <span>📞 ${esc(r.phone || '—')}</span>
                        ${r.whatsapp ? `<span>💬 ${esc(r.whatsapp)}</span>` : ''}
                        ${r.email ? `<span>✉️ ${esc(r.email)}</span>` : ''}
                      </div>
                      <div style="background:var(--bg-surface-2);padding:12px;border-radius:11px;border:1px solid var(--border-color);display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        <div><span style="color:var(--text-muted);">المطلوب:</span> <strong>${esc(r.typeLabel || 'أي نوع')}</strong></div>
                        <div><span style="color:var(--text-muted);">المساحة المطلوبة:</span> <strong>${r.requiredSize ? `${Number(r.requiredSize).toLocaleString()} م²` : 'مرن'}</strong></div>
                        <div><span style="color:var(--text-muted);">المنطقة:</span> <strong>${esc(r.area || 'مرن')}</strong></div>
                        <div><span style="color:var(--text-muted);">الميزانية:</span> <strong>${r.minPrice || r.maxPrice ? `${formatPrice(r.minPrice || 0)} - ${formatPrice(r.maxPrice || 0)}` : 'مرنة'}</strong></div>
                      </div>
                      ${(r.altAreas && r.altAreas.length) ? `<div><span style="color:var(--text-muted);">مناطق بديلة:</span> ${r.altAreas.map((a) => `<span class="badge badge-neutral" style="margin-left:4px;">${esc(a)}</span>`).join('')}</div>` : ''}
                      ${r.specialConditions ? `<div><strong>الشروط الخاصة:</strong> <span style="color:var(--text-secondary);">${esc(r.specialConditions)}</span></div>` : ''}
                      ${r.notes ? `<div style="font-size:12.5px;color:var(--text-muted);">ملاحظات: ${esc(r.notes)}</div>` : ''}
                    </div>
                    <div class="property-card-actions">
                      <button class="btn btn-primary btn-sm" data-match-req="${r.id}">${icon('sparkles')} عرض المطابقات (${exactCnt + nearCnt})</button>
                      <div style="display:flex;gap:6px;">
                        ${r.whatsapp ? `<button class="btn btn-whatsapp btn-sm" data-wa-req="${r.id}">واتساب</button>` : ''}
                        ${canCreate ? `<button class="btn btn-outline btn-sm" data-edit-req="${r.id}">تعديل</button>` : ''}
                        ${canCreate ? `<button class="btn btn-danger btn-sm" data-del-req="${r.id}">حذف</button>` : ''}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        `;

        const sInput = container.querySelector('#req-search');
        sInput.oninput = (e) => {
          searchQ = e.target.value;
          paint();
          const f = container.querySelector('#req-search');
          f.focus();
          f.setSelectionRange(f.value.length, f.value.length);
        };

        const addBtn = container.querySelector('#btn-add-req');
        if (addBtn) addBtn.onclick = () => RE.router.go('request-form');

        container.querySelectorAll('[data-match-req]').forEach((b) => {
          b.onclick = () => RE.router.go('matching', { requestId: b.dataset.matchReq });
        });
        container.querySelectorAll('[data-edit-req]').forEach((b) => {
          b.onclick = () => RE.router.go('request-form', { editId: b.dataset.editReq });
        });
        container.querySelectorAll('[data-wa-req]').forEach((b) => {
          b.onclick = () => {
            const r = state.requests.find((x) => x.id === b.dataset.waReq);
            if (r) RE.adapters.sendWhatsAppMessage(r.whatsapp || r.phone, `السلام عليكم أستاذ/ة ${r.clientName}، معكم ${state.settings.companyName} بخصوص طلبكم العقاري.`);
          };
        });
        container.querySelectorAll('[data-del-req]').forEach((b) => {
          b.onclick = () => {
            const r = state.requests.find((x) => x.id === b.dataset.delReq);
            if (!r || !global.confirm(`حذف طلب العميل "${r.clientName}"؟`)) return;
            state.requests = state.requests.filter((x) => x.id !== r.id);
            RE.storage.commit();
            toast('تم حذف الطلب بنجاح', 'success');
            paint();
          };
        });
      }

      paint();
    }
  };
})(window);
