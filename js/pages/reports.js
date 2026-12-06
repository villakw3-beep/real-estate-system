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
      const validContracts = (state.contracts || []).filter((c) => c.status !== 'draft' && c.status !== 'cancelled');
      const saleContracts = validContracts.filter((c) => c.dealType === 'sale');
      const rentContracts = validContracts.filter((c) => c.dealType === 'rent');
      const totalDealsVolume = validContracts.reduce((s, c) => s + Number(c.dealAmount || 0), 0);
      const totalGrossComm = validContracts.reduce((s, c) => s + Number(c.grossCommission || 0), 0);
      const totalOfficeNet = validContracts.reduce((s, c) => s + Number(c.officeNetShare || 0), 0);
      const totalPartnerShare = validContracts.reduce((s, c) => s + Number(c.partnerShare || 0), 0);
      const totalMarketerShare = validContracts.reduce((s, c) => s + Number(c.marketerShare || 0), 0);
      const totalCollectedComm = validContracts.reduce((s, c) => s + Number(c.collectedAmount || 0), 0);
      const totalPendingComm = Math.max(0, totalGrossComm - totalCollectedComm);

      container.innerHTML = `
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

        ${RE.auth.can('contracts.view') ? `
          <div class="card" style="margin-bottom:20px;">
            <div class="card-header">
              <h3 class="card-title">${icon('contract')} التقارير المالية — العقود والصفقات والعمولات</h3>
              <button type="button" id="rep-open-contracts" class="btn btn-outline btn-sm">فتح سجل العقود</button>
            </div>
            <div class="card-body">
              <div class="comm-stat-grid">
                <div class="comm-stat-item">
                  <span>إجمالي الصفقات المبرمة (${validContracts.length})</span>
                  <strong>${formatPrice(totalDealsVolume)}</strong>
                  <span style="font-size:11px;">بيع: ${saleContracts.length} • إيجار: ${rentContracts.length}</span>
                </div>
                <div class="comm-stat-item">
                  <span>إجمالي العمولات المستحقة</span>
                  <strong>${formatPrice(totalGrossComm)}</strong>
                  <span style="font-size:11px;">شركاء: ${formatPrice(totalPartnerShare)} • مسوقون: ${formatPrice(totalMarketerShare)}</span>
                </div>
                <div class="comm-stat-item highlight">
                  <span>صافي إيرادات الشركة</span>
                  <strong>${formatPrice(totalOfficeNet)}</strong>
                  <span style="font-size:11px;">محصّل: ${formatPrice(totalCollectedComm)} • متبقي: ${formatPrice(totalPendingComm)}</span>
                </div>
              </div>
            </div>
          </div>
        ` : ''}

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

      const openCntBtn = container.querySelector('#rep-open-contracts');
      if (openCntBtn) openCntBtn.onclick = () => RE.router.go('contracts');
    }
  };
})(window);
