(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  RE.pages = RE.pages || {};

  RE.pages.dashboard = {
    title: 'الرئيسية',
    subtitle: 'لوحة القيادة الفورية للمكتب العقاري',
    render(container) {
      const state = RE.storage.getState();
      const { esc, formatPrice, timeAgo, icon, getStatusMeta, getPropertyMainPhotoUrl } = RE.ui;

      const props = state.properties || [];
      const reqs = state.requests || [];
      const partners = state.partners || [];
      const notifs = state.notifications || [];
      const contracts = state.contracts || [];
      const validContracts = contracts.filter((c) => c.status !== 'draft' && c.status !== 'cancelled');
      const totalNetComm = validContracts.reduce((s, c) => s + Number(c.officeNetShare || 0), 0);
      const totalPendingComm = validContracts.reduce((s, c) => s + Math.max(0, Number(c.grossCommission || 0) - Number(c.collectedAmount || 0)), 0);

      const availableCount = props.filter((p) => p.status === 'available').length;
      const soldCount = props.filter((p) => p.status === 'sold').length;
      const rentedCount = props.filter((p) => p.status === 'rented').length;
      const totalValue = props.filter((p) => p.status === 'available').reduce((s, p) => s + Number(p.price || 0), 0);

      // Compute top match opportunity
      const activeReqs = reqs.filter((r) => r.status !== 'closed');
      let totalExactMatches = 0;
      activeReqs.forEach((r) => {
        totalExactMatches += RE.matching.findMatchesForRequest(r).exactMatches.length;
      });

      const recentProps = props.slice(0, 4);
      const recentNotifs = notifs.slice(0, 5);

      container.innerHTML = `
        <!-- Hero Quick Actions Banner -->
        <div class="card" style="margin-bottom:20px;background:linear-gradient(125deg, var(--brand-primary) 0%, #0a2e23 100%);color:#fff;border:none;">
          <div class="card-body" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;padding:24px;">
            <div>
              <div style="font-size:12.5px;color:rgba(255,255,255,0.78);font-weight:700;">أهلاً بك في ${esc(state.settings.companyName)}</div>
              <h2 style="margin:4px 0 6px;font-size:22px;font-weight:800;">إدارة متكاملة للعقارات والطلبات والمطابقة الذكية</h2>
              <div style="font-size:13.5px;color:rgba(255,255,255,0.85);">
                القيمة السوقية للعقارات المتاحة حالياً: <strong style="color:var(--brand-accent);">${formatPrice(totalValue)}</strong>
              </div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              ${RE.auth.can('properties.create') ? `<button class="btn btn-accent" data-nav="property-form">+ إضافة عقار جديد</button>` : ''}
              ${RE.auth.can('requests.create') ? `<button class="btn btn-outline" style="background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.25);" data-nav="request-form">+ تسجيل طلب عميل</button>` : ''}
              ${RE.auth.can('contracts.manage') ? `<button class="btn btn-outline" style="background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.25);" data-nav="contracts">${icon('contract')} + إبرام عقد / صفقة</button>` : ''}
              ${RE.auth.can('matching.view') ? `<button class="btn btn-outline" style="background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.25);" data-nav="matching">${icon('sparkles')} المطابقة الذكية</button>` : ''}
            </div>
          </div>
        </div>

        <!-- KPIs -->
        <div class="grid grid-4" style="margin-bottom:20px;">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">إجمالي العقارات</div>
              <div class="kpi-value">${props.length}</div>
              <div class="kpi-meta">متاح: ${availableCount} • مباع: ${soldCount} • مؤجر: ${rentedCount}</div>
            </div>
            <div class="kpi-icon">${icon('building')}</div>
          </div>
          <div class="kpi-card accent">
            <div>
              <div class="kpi-label">طلبات العملاء</div>
              <div class="kpi-value">${reqs.length}</div>
              <div class="kpi-meta">طلبات نشطة: ${activeReqs.length}</div>
            </div>
            <div class="kpi-icon">${icon('users')}</div>
          </div>
          <div class="kpi-card success">
            <div>
              <div class="kpi-label">فرص المطابقة المباشرة</div>
              <div class="kpi-value">${totalExactMatches}</div>
              <div class="kpi-meta">تطابق ≥ 75% جاهز للإرسال</div>
            </div>
            <div class="kpi-icon">${icon('sparkles')}</div>
          </div>
          <div class="kpi-card info">
            <div>
              <div class="kpi-label">المكاتب المتعاونة</div>
              <div class="kpi-value">${partners.length}</div>
              <div class="kpi-meta">روابط مشاركة نشطة: ${(state.shareLinks || []).length}</div>
            </div>
            <div class="kpi-icon">${icon('handshake')}</div>
          </div>
        </div>

        ${RE.auth.can('contracts.view') || RE.auth.can('accounting.view') ? `
          <div class="card" style="margin-bottom:20px;">
            <div class="card-header">
              <h3 class="card-title">${icon('contract')} ملخص الصفقات والعقود والعمولات والمستحقات</h3>
              <button class="btn btn-ghost btn-sm" data-nav="contracts">إدارة العقود والمالية ←</button>
            </div>
            <div class="card-body">
              <div class="comm-stat-grid">
                <div class="comm-stat-item">
                  <span>العقود المعتمدة</span>
                  <strong>${validContracts.length} عقد</strong>
                </div>
                <div class="comm-stat-item">
                  <span>عقود تقارب الانتهاء (30 يوم)</span>
                  ${(() => {
                    const nowMs = Date.now();
                    const in30Ms = nowMs + 30 * 86400000;
                    const expiringCnt = validContracts.filter((c) => c.endDate && new Date(c.endDate).getTime() <= in30Ms && c.status === 'active').length;
                    return `<strong style="color:${expiringCnt > 0 ? '#b45309' : '#15803d'};">${expiringCnt} عقد</strong>`;
                  })()}
                </div>
                <div class="comm-stat-item">
                  <span>دفعات محاسبية مستحقة</span>
                  ${(() => {
                    const dueTx = (state.accountingTransactions || []).filter((t) => t.status === 'due' || t.status === 'under_review');
                    const dueSum = dueTx.reduce((s, t) => s + Number(t.amount || 0), 0);
                    return `<strong style="color:${dueSum > 0 ? '#b45309' : '#15803d'};">${formatPrice(dueSum)} (${dueTx.length})</strong>`;
                  })()}
                </div>
                <div class="comm-stat-item highlight">
                  <span>صافي عمولات الشركة</span>
                  <strong>${formatPrice(totalNetComm)}</strong>
                </div>
                <div class="comm-stat-item">
                  <span>عمولات غير مدفوعة / للتحصيل</span>
                  <strong style="color:${totalPendingComm > 0 ? '#b45309' : '#15803d'};">${formatPrice(totalPendingComm)}</strong>
                </div>
              </div>
            </div>
          </div>
        ` : ''}

        <div class="grid grid-2" style="align-items:start;">
          <!-- Latest Properties -->
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">${icon('building')} أحدث العقارات المضافة</h3>
              <button class="btn btn-ghost btn-sm" data-nav="properties">عرض الكل ←</button>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
              ${recentProps.length ? recentProps.map((p) => {
                const img = getPropertyMainPhotoUrl(p);
                const st = getStatusMeta(p.status);
                return `
                  <div style="display:flex;align-items:center;gap:12px;padding:10px;border-radius:12px;border:1px solid var(--border-color);cursor:pointer;" data-open-prop="${p.id}">
                    <div style="width:74px;height:56px;border-radius:9px;overflow:hidden;background:var(--bg-surface-2);flex-shrink:0;display:flex;align-items:center;justify-content:center;">
                      ${img ? `<img src="${img}" style="width:100%;height:100%;object-fit:cover;" alt="" />` : icon('building')}
                    </div>
                    <div style="flex:1;min-width:0;">
                      <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                        <span class="code-chip" style="font-size:11px;padding:1px 7px;">${esc(p.code)}</span>
                        <strong style="font-size:14px;">${esc(p.typeLabel)} - ${esc(p.area)}</strong>
                        <span class="badge ${st.badge}" style="font-size:11px;">${esc(st.label)}</span>
                      </div>
                      <div style="font-size:12.5px;color:var(--text-secondary);margin-top:3px;">
                        ${Number(p.size || 0).toLocaleString()} م² • <strong style="color:var(--brand-primary);">${formatPrice(p.price)}</strong>
                      </div>
                    </div>
                  </div>
                `;
              }).join('') : '<div class="empty-state">لا توجد عقارات مسجلة بعد</div>'}
            </div>
          </div>

          <!-- Latest Notifications & Smart Matches -->
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">${icon('bell')} أحدث التنبيهات والنشاط</h3>
              <button class="btn btn-ghost btn-sm" data-nav="notifications">مركز الإشعارات ←</button>
            </div>
            <div class="card-body" style="padding:0;">
              ${recentNotifs.length ? recentNotifs.map((n) => `
                <div class="notif-item ${n.read ? '' : 'unread'}" data-notif-go="${n.id}">
                  <span class="badge ${n.severity === 'warning' ? 'badge-warning' : n.severity === 'success' ? 'badge-success' : 'badge-info'}" style="margin-top:2px;">•</span>
                  <div style="flex:1;min-width:0;">
                    <div style="font-weight:800;font-size:13.5px;">${esc(n.title)}</div>
                    <div style="font-size:12.5px;color:var(--text-secondary);">${esc(n.message)}</div>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${timeAgo(n.createdAt)}</div>
                  </div>
                </div>
              `).join('') : '<div class="empty-state">لا توجد إشعارات حالياً</div>'}
            </div>
          </div>
        </div>
      `;

      container.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.onclick = () => RE.router.go(btn.dataset.nav);
      });
      container.querySelectorAll('[data-open-prop]').forEach((el) => {
        el.onclick = () => RE.ui.openPropertyDetailModal(el.dataset.openProp);
      });
      container.querySelectorAll('[data-notif-go]').forEach((el) => {
        el.onclick = () => {
          const n = state.notifications.find((x) => x.id === el.dataset.notifGo);
          if (n) {
            RE.notifications.markRead(n.id);
            RE.router.go(n.linkRoute || 'notifications', { focusId: n.linkParam });
          }
        };
      });
    }
  };
})(window);
