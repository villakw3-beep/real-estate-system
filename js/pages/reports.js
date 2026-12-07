(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.reports = {
    title: 'التقارير والإحصائيات',
    subtitle: 'تحليل شامل للمخزون العقاري والطلب السوقي وأداء التعاون',
    render(container) {
      const state = RE.storage.getState();
      const { icon, formatPrice, renderBarChart, renderDonutChart } = RE.ui;

      const props = state.properties || [];
      const reqs = state.requests || [];
      const partners = state.partners || [];

      // Unique clients count (by phone/name)
      const uniqueClients = new Set(reqs.map((r) => (r.phone || r.clientName || '').trim()).filter(Boolean)).size;

      const availableCount = props.filter((p) => p.status === 'available').length;
      const soldCount = props.filter((p) => p.status === 'sold').length;
      const rentedCount = props.filter((p) => p.status === 'rented').length;
      const reservedOrNeg = props.filter((p) => p.status === 'reserved' || p.status === 'negotiating').length;

      // Most requested areas
      const areaFreq = {};
      reqs.forEach((r) => {
        if (r.area) areaFreq[r.area] = (areaFreq[r.area] || 0) + 1;
        (r.altAreas || []).forEach((a) => {
          areaFreq[a] = (areaFreq[a] || 0) + 1;
        });
      });
      const topAreas = Object.entries(areaFreq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([label, value]) => ({ label, value, color: 'var(--brand-primary)' }));

      // Most requested property types
      const typeReqFreq = {};
      reqs.forEach((r) => {
        const lbl = r.typeLabel || 'غير محدد';
        typeReqFreq[lbl] = (typeReqFreq[lbl] || 0) + 1;
      });
      const topReqTypes = Object.entries(typeReqFreq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([label, value]) => ({ label, value, color: 'var(--brand-accent)' }));

      // Inventory by type
      const invTypeFreq = {};
      props.forEach((p) => {
        invTypeFreq[p.typeLabel] = (invTypeFreq[p.typeLabel] || 0) + 1;
      });
      const invByType = Object.entries(invTypeFreq)
        .sort((a, b) => b[1] - a[1])
        .map(([label, value]) => ({ label, value, color: '#0369a1' }));

      const totalPortfolioValue = props.reduce((s, p) => s + Number(p.price || 0), 0);

      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
          <div style="font-size:13px;color:var(--text-muted);font-weight:700;">ملخص الأداء والمؤشرات التحليلية</div>
          ${RE.DocumentActions ? RE.DocumentActions.renderButtons() : ''}
        </div>
        <div class="grid grid-4" style="margin-bottom:20px;">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">عدد العقارات</div>
              <div class="kpi-value">${props.length}</div>
              <div class="kpi-meta">إجمالي القيمة: ${formatPrice(totalPortfolioValue)}</div>
            </div>
            <div class="kpi-icon">${icon('building')}</div>
          </div>
          <div class="kpi-card accent">
            <div>
              <div class="kpi-label">عدد العملاء</div>
              <div class="kpi-value">${uniqueClients}</div>
              <div class="kpi-meta">إجمالي الطلبات: ${reqs.length}</div>
            </div>
            <div class="kpi-icon">${icon('users')}</div>
          </div>
          <div class="kpi-card success">
            <div>
              <div class="kpi-label">العقارات المتاحة / المباعة / المؤجرة</div>
              <div class="kpi-value">${availableCount} / ${soldCount} / ${rentedCount}</div>
              <div class="kpi-meta">محجوز وقيد التفاوض: ${reservedOrNeg}</div>
            </div>
            <div class="kpi-icon">${icon('chart')}</div>
          </div>
          <div class="kpi-card info">
            <div>
              <div class="kpi-label">عدد المكاتب المتعاونة</div>
              <div class="kpi-value">${partners.length}</div>
              <div class="kpi-meta">روابط المشاركة: ${(state.shareLinks || []).length}</div>
            </div>
            <div class="kpi-icon">${icon('handshake')}</div>
          </div>
        </div>

        <div class="grid grid-2" style="margin-bottom:20px;">
          <div class="card">
            <div class="card-header"><h3 class="card-title">${icon('chart')} توزيع حالات العقارات</h3></div>
            <div class="card-body">
              ${renderDonutChart([
                { label: 'متاح', value: availableCount, color: '#15803d' },
                { label: 'مباع', value: soldCount, color: '#b91c1c' },
                { label: 'مؤجر', value: rentedCount, color: '#0f4c3a' },
                { label: 'قيد التفاوض / محجوز', value: reservedOrNeg, color: '#c59b43' }
              ])}
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3 class="card-title">${icon('map')} أكثر المناطق طلباً</h3></div>
            <div class="card-body">
              ${renderBarChart(topAreas, { valueSuffix: 'طلب' })}
            </div>
          </div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-header"><h3 class="card-title">${icon('sparkles')} أكثر أنواع العقارات طلباً</h3></div>
            <div class="card-body">
              ${renderBarChart(topReqTypes, { valueSuffix: 'طلب' })}
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3 class="card-title">${icon('building')} توزيع المخزون حسب نوع العقار</h3></div>
            <div class="card-body">
              ${renderBarChart(invByType, { valueSuffix: 'عقار' })}
            </div>
          </div>
        </div>
      `;

      if (RE.DocumentActions) {
        RE.DocumentActions.bind(container, () => RE.DocumentActions.buildReportDoc({
          title: 'التقرير التحليلي العام للمنصة',
          kpis: [
            { label: 'عدد العقارات', value: String(props.length) },
            { label: 'المتاح حالياً', value: String(availableCount) },
            { label: 'تم البيع / التأجير', value: String(soldCount + rentedCount) },
            { label: 'عدد العملاء الفريدين', value: String(uniqueClients) },
            { label: 'المكاتب المتعاونة', value: String(partners.length) },
            { label: 'إجمالي قيمة المخزون', value: formatPrice(totalPortfolioValue) }
          ],
          sections: [
            {
              title: 'أكثر المناطق طلباً',
              headers: ['المنطقة', 'عدد الطلبات'],
              rows: topAreas.length ? topAreas.map((a) => [a.label, String(a.value)]) : [['لا توجد بيانات', '0']]
            },
            {
              title: 'توزيع المخزون حسب النوع',
              headers: ['النوع', 'العدد'],
              rows: invByType.length ? invByType.map((t) => [t.label, String(t.value)]) : [['لا توجد بيانات', '0']]
            }
          ]
        }));
      }
    }
  };
})(window);
