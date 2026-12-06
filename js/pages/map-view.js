(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  const TYPE_COLORS = {
    house: '#1d4ed8',
    land: '#15803d',
    building: '#b45309',
    complex: '#7c3aed',
    apartment: '#0891b2',
    shop: '#db2777',
    office: '#475569'
  };

  let mapInstance = null;
  let markersLayer = null;
  let mapFilters = { governorate: '', typeId: '', status: 'available', maxPrice: '' };

  function hashOffset(str) {
    let h = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return {
      dLat: (((h & 0xff) / 255) - 0.5) * 0.008,
      dLng: ((((h >> 8) & 0xff) / 255) - 0.5) * 0.008
    };
  }

  RE.pages['map-view'] = {
    title: 'خريطة العقارات التفاعلية (الكويت)',
    subtitle: 'استعراض جغرافي شامل للعقارات بدبابيس ملوّنة حسب النوع مع فلاتر فورية',
    render(container) {
      const state = RE.storage.getState();
      const { esc, getStatusMeta, getPropertyMainPhotoUrl } = RE.ui;
      const types = state.propertyTypes || RE.DEFAULT_PROPERTY_TYPES;

      function getFilteredProps() {
        const maxP = Number(mapFilters.maxPrice) || 0;
        return (state.properties || []).filter((p) => {
          if (!p || p.isDraft) return false;
          if (mapFilters.governorate && p.governorate !== mapFilters.governorate) return false;
          if (mapFilters.typeId && p.typeId !== mapFilters.typeId) return false;
          if (mapFilters.status === 'available') {
            if (!RE.isPropertyAvailable(p)) return false;
          } else if (mapFilters.status && p.status !== mapFilters.status) {
            return false;
          }
          if (maxP > 0) {
            const pr = RE.getValidOfferPrice(p) || Number(p.price || 0);
            if (!pr || pr > maxP) return false;
          }
          return true;
        });
      }

      function renderMarkers() {
        const list = getFilteredProps();
        const countEl = container.querySelector('#map-prop-count');
        if (countEl) countEl.textContent = String(list.length);

        if (!mapInstance || !markersLayer || !global.L) return;
        markersLayer.clearLayers();
        const bounds = [];

        list.forEach((p) => {
          let lat = parseFloat(p.lat);
          let lng = parseFloat(p.lng);
          let isExact = !Number.isNaN(lat) && !Number.isNaN(lng) && lat >= 28.5 && lat <= 30.2 && lng >= 46.5 && lng <= 48.6;
          if (!isExact) {
            const center = RE.getAreaCoords(p.governorate, p.area);
            const jitter = hashOffset(p.id || p.code);
            lat = Number((center.lat + jitter.dLat).toFixed(6));
            lng = Number((center.lng + jitter.dLng).toFixed(6));
          }

          const color = TYPE_COLORS[p.typeId] || '#162d4c';
          const pinIcon = global.L.divIcon({
            className: 'villa-map-pin-wrap',
            html: `<div style="background:${color};color:#fff;padding:3px 7px;border-radius:999px;font-family:Cairo,sans-serif;font-size:11px;font-weight:800;white-space:nowrap;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.28);transform:translate(-50%,-50%);">${esc(p.code)}</div>`,
            iconSize: [0, 0]
          });

          const img = getPropertyMainPhotoUrl(p);
          const st = getStatusMeta(p.status);
          const gmaps = RE.adapters.buildGoogleMapsUrl(p);
          const popupHtml = `
            <div style="direction:rtl;font-family:Cairo,Tajawal,sans-serif;min-width:220px;max-width:260px;">
              ${img ? `<img src="${img}" style="width:100%;height:105px;object-fit:cover;border-radius:8px;margin-bottom:8px;" alt="" />` : ''}
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
                <span style="background:${color};color:#fff;padding:1px 7px;border-radius:6px;font-size:11px;font-weight:800;">${esc(p.code)}</span>
                <span style="font-size:11px;font-weight:700;color:#475569;">${esc(st.label)}</span>
              </div>
              <div style="font-weight:800;font-size:13.5px;color:#0f172a;">${esc(p.typeLabel)} — ${esc(p.area || p.governorate)}</div>
              <div style="font-weight:800;font-size:14px;color:var(--brand-primary,#162d4c);margin:3px 0;">${esc(RE.formatOfferPrice(p))}</div>
              <div style="font-size:11.5px;color:#64748b;margin-bottom:8px;">
                ${p.size ? `المساحة: ${Number(p.size).toLocaleString()} م²` : ''}
                ${p.sitePosition ? ` • ${esc(p.sitePosition)}` : ''}
                ${!isExact ? '<div style="color:#b45309;">(موقع تقريبي لمركز المنطقة)</div>' : ''}
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" style="flex:1;padding:4px 8px;font-size:11.5px;" onclick="window.RE.ui.openPropertyDetailModal('${esc(p.id)}')">التفاصيل</button>
                <button type="button" class="btn btn-accent btn-sm" style="padding:4px 8px;font-size:11.5px;" onclick="window.RE.pdf.openPreviewModal('${esc(p.id)}')">PDF</button>
                <a class="btn btn-outline btn-sm" style="padding:4px 8px;font-size:11.5px;text-decoration:none;" href="${esc(gmaps)}" target="_blank" rel="noopener">Maps ↗</a>
              </div>
            </div>
          `;

          const marker = global.L.marker([lat, lng], { icon: pinIcon }).bindPopup(popupHtml);
          markersLayer.addLayer(marker);
          bounds.push([lat, lng]);
        });

        if (bounds.length > 1) {
          mapInstance.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
        } else if (bounds.length === 1) {
          mapInstance.setView(bounds[0], 14);
        } else {
          mapInstance.setView([29.3375, 47.9774], 11);
        }
      }

      container.innerHTML = `
        <div class="toolbar">
          <div class="toolbar-filters">
            <select id="map-filter-gov" class="select">
              <option value="">كل المحافظات</option>
              ${Object.keys(RE.GOVERNORATES).map((g) => `<option value="${esc(g)}" ${mapFilters.governorate === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
            </select>
            <select id="map-filter-type" class="select">
              <option value="">كل الأنواع</option>
              ${types.map((t) => `<option value="${esc(t.id)}" ${mapFilters.typeId === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}
            </select>
            <select id="map-filter-status" class="select">
              <option value="available" ${mapFilters.status === 'available' ? 'selected' : ''}>المتاحة وقيد التفاوض</option>
              <option value="" ${mapFilters.status === '' ? 'selected' : ''}>جميع العقارات</option>
              ${RE.PROPERTY_STATUSES.map((s) => `<option value="${esc(s.id)}" ${mapFilters.status === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
            </select>
            <input id="map-filter-price" type="number" class="input" style="max-width:170px;" placeholder="أقصى سعر (د.ك)" value="${esc(mapFilters.maxPrice)}" />
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="badge badge-primary">المعروض على الخريطة: <strong id="map-prop-count">0</strong> عقار</span>
            <button type="button" id="map-reset-btn" class="btn btn-outline btn-sm">إعادة ضبط</button>
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;font-size:11.5px;">
          ${Object.entries(TYPE_COLORS).map(([tid, col]) => {
            const label = (types.find((t) => t.id === tid)?.label) || tid;
            return `<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:var(--bg-surface);border:1px solid var(--border-color);"><span style="width:10px;height:10px;border-radius:50%;background:${col};display:inline-block;"></span>${esc(label)}</span>`;
          }).join('')}
        </div>

        <div class="card" style="overflow:hidden;">
          <div id="kuwait-properties-map" style="height:68vh;min-height:460px;width:100%;z-index:1;"></div>
        </div>
      `;

      const mapEl = container.querySelector('#kuwait-properties-map');
      if (mapInstance) {
        try { mapInstance.remove(); } catch (_) {}
        mapInstance = null;
      }

      if (!global.L) {
        mapEl.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--text-secondary);padding:24px;text-align:center;">تعذر تحميل مكتبة الخرائط (Leaflet) حالياً — تحقق من اتصال الإنترنت وأعد المحاولة.</div>';
      } else {
        mapInstance = global.L.map(mapEl, { zoomControl: true }).setView([29.3375, 47.9774], 11);
        global.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(mapInstance);
        markersLayer = global.L.layerGroup().addTo(mapInstance);
        renderMarkers();
        setTimeout(() => { try { mapInstance.invalidateSize(); } catch (_) {} }, 180);
      }

      container.querySelector('#map-filter-gov').onchange = (e) => { mapFilters.governorate = e.target.value; renderMarkers(); };
      container.querySelector('#map-filter-type').onchange = (e) => { mapFilters.typeId = e.target.value; renderMarkers(); };
      container.querySelector('#map-filter-status').onchange = (e) => { mapFilters.status = e.target.value; renderMarkers(); };
      container.querySelector('#map-filter-price').oninput = (e) => { mapFilters.maxPrice = e.target.value; renderMarkers(); };
      container.querySelector('#map-reset-btn').onclick = () => {
        mapFilters = { governorate: '', typeId: '', status: 'available', maxPrice: '' };
        container.querySelector('#map-filter-gov').value = '';
        container.querySelector('#map-filter-type').value = '';
        container.querySelector('#map-filter-status').value = 'available';
        container.querySelector('#map-filter-price').value = '';
        renderMarkers();
      };
    }
  };
})(window);
