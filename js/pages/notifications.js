(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  const TYPE_LABELS = {
    property_created: 'عقار جديد',
    property_updated: 'تعديل عقار',
    request_created: 'طلب جديد',
    match_found: 'تطابق جديد',
    partner_response: 'رد مكتب متعاون',
    property_expiring: 'قرب انتهاء العرض'
  };

  RE.pages.notifications = {
    title: 'الإشعارات',
    subtitle: 'التنبيهات الفورية للنظام والعقارات والطلبات والمكاتب المتعاونة',
    render(container) {
      const state = RE.storage.getState();
      const { esc, timeAgo, icon, toast } = RE.ui;
      let filterMode = 'all';

      function paint() {
        const list = (state.notifications || []).filter((n) => {
          if (filterMode === 'unread') return !n.read;
          if (filterMode !== 'all') return n.type === filterMode;
          return true;
        });

        container.innerHTML = `
          <div class="toolbar">
            <div class="toolbar-filters">
              <select id="notif-filter" class="select">
                <option value="all" ${filterMode === 'all' ? 'selected' : ''}>جميع الإشعارات</option>
                <option value="unread" ${filterMode === 'unread' ? 'selected' : ''}>غير المقروءة فقط</option>
                ${Object.entries(TYPE_LABELS).map(([k, v]) => `<option value="${k}" ${filterMode === k ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
            </div>
            <div style="display:flex;gap:8px;">
              <button id="notif-check-exp" class="btn btn-outline btn-sm">فحص انتهاء العروض</button>
              <button id="notif-mark-all" class="btn btn-primary btn-sm">تحديد الكل كمقروء</button>
            </div>
          </div>

          <div class="card">
            ${list.length ? list.map((n) => `
              <div class="notif-item ${n.read ? '' : 'unread'}" data-open-notif="${n.id}">
                <span class="badge ${n.severity === 'warning' ? 'badge-warning' : n.severity === 'success' ? 'badge-success' : 'badge-info'}">
                  ${esc(TYPE_LABELS[n.type] || 'تنبيه')}
                </span>
                <div style="flex:1;">
                  <div style="font-weight:800;font-size:14.5px;">${esc(n.title)}</div>
                  <div style="font-size:13px;color:var(--text-secondary);margin-top:2px;">${esc(n.message)}</div>
                </div>
                <div style="text-align:left;font-size:11.5px;color:var(--text-muted);white-space:nowrap;">
                  <div>${timeAgo(n.createdAt)}</div>
                  ${!n.read ? '<div style="color:var(--brand-primary);font-weight:800;">جديد</div>' : ''}
                </div>
              </div>
            `).join('') : `
              <div class="empty-state">
                ${icon('bell')}
                <h3>لا توجد إشعارات ضمن هذا التصنيف</h3>
              </div>
            `}
          </div>
        `;

        container.querySelector('#notif-filter').onchange = (e) => {
          filterMode = e.target.value;
          paint();
        };
        container.querySelector('#notif-mark-all').onclick = () => {
          RE.notifications.markAllRead();
          toast('تم تحديد جميع الإشعارات كمقروءة', 'success');
          paint();
        };
        container.querySelector('#notif-check-exp').onclick = () => {
          RE.notifications.checkExpiringListings();
          toast('تم فحص تواريخ انتهاء عروض العقارات', 'info');
          paint();
        };
        container.querySelectorAll('[data-open-notif]').forEach((el) => {
          el.onclick = () => {
            const n = state.notifications.find((x) => x.id === el.dataset.openNotif);
            if (!n) return;
            RE.notifications.markRead(n.id);
            if (n.linkRoute && n.linkRoute !== 'notifications') {
              RE.router.go(n.linkRoute, { focusId: n.linkParam });
            } else {
              paint();
            }
          };
        });
      }

      paint();
    }
  };
})(window);
