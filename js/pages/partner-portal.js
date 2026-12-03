(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.partnerPortal = {
    async render(container, token) {
      const state = RE.storage.getState();
      const { esc, formatDate, icon, toast, getPropertyMainPhotoUrl, openPropertyDetailModal } = RE.ui;
      const cleanToken = decodeURIComponent(token || '').trim();

      container.innerHTML = `
        <div style="max-width:600px;margin:80px auto;padding:24px;">
          <div class="card empty-state">
            <h3>جاري تحميل عرض المشاركة...</h3>
          </div>
        </div>
      `;

      let remoteData = null;
      if (RE.cloud) {
        const res = await RE.cloud.fetchPartnerPortal(cleanToken);
        if (res.ok && res.data) {
          remoteData = res.data;
          RE.cloud.registerRemoteMediaMap(remoteData.mediaMap || {});
        } else if (res.status === 404 || res.status === 400) {
          container.innerHTML = `
            <div style="max-width:600px;margin:80px auto;padding:24px;">
              <div class="card empty-state">
                <h2>الرابط غير صالح أو منتهي الصلاحية</h2>
                <p>لم يتم العثور على عرض المشاركة المطلوب.</p>
                <button class="btn btn-primary" id="portal-back-admin">العودة إلى النظام</button>
              </div>
            </div>
          `;
          container.querySelector('#portal-back-admin').onclick = () => RE.router.exitPartnerPortal();
          return;
        }
      }

      const settings = remoteData ? remoteData.settings : state.settings;
      const shareLink = remoteData
        ? remoteData.shareLink
        : (state.shareLinks || []).find((s) => s.token === cleanToken);

      if (!shareLink) {
        container.innerHTML = `
          <div style="max-width:600px;margin:80px auto;padding:24px;">
            <div class="card empty-state">
              <h2>الرابط غير صالح أو منتهي الصلاحية</h2>
              <p>لم يتم العثور على عرض المشاركة المطلوب.</p>
              <button class="btn btn-primary" id="portal-back-admin">العودة إلى النظام</button>
            </div>
          </div>
        `;
        container.querySelector('#portal-back-admin').onclick = () => RE.router.exitPartnerPortal();
        return;
      }

      const partner = remoteData
        ? remoteData.partner
        : (state.partners || []).find((p) => p.id === shareLink.partnerId);

      const sharedProps = remoteData
        ? (remoteData.properties || [])
        : (shareLink.propertyIds || [])
            .map((id) => state.properties.find((p) => p.id === id))
            .filter((p) => p && !p.isDraft);

      const vis = shareLink.visibility || {};

      const logoHtml = settings.logoDataUrl
        ? `<img src="${settings.logoDataUrl}" style="width:100%;height:100%;object-fit:cover;" alt="" />`
        : `<span style="color:#fff;font-weight:800;font-size:20px;">${esc((settings.companyName || 'ف').charAt(0))}</span>`;

      function paint() {
        container.innerHTML = `
          <header style="background:var(--bg-surface);border-bottom:1px solid var(--border-color);padding:14px 24px;position:sticky;top:0;z-index:20;">
            <div style="max-width:1240px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
              <div style="display:flex;align-items:center;gap:12px;">
                <div class="brand-logo-wrap">${logoHtml}</div>
                <div>
                  <div style="font-weight:800;font-size:17px;">${esc(settings.companyName)}</div>
                  <div style="font-size:12px;color:var(--text-secondary);">بوابة المكتب المتعاون • ${esc(partner ? partner.officeName : 'شريك عقاري')}</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <span style="font-size:12.5px;color:var(--text-secondary);">📞 ${esc(settings.phone || '')}</span>
                <button id="portal-exit-btn" class="btn btn-outline btn-sm">${RE.auth.isAuthenticated() ? 'العودة للنظام الإداري' : 'دخول الإدارة'}</button>
              </div>
            </div>
          </header>

          <main style="max-width:1240px;margin:0 auto;padding:24px 18px 48px;">
            <div class="card" style="margin-bottom:22px;background:linear-gradient(125deg, var(--brand-primary) 0%, #0b2138 100%);color:#fff;border:none;">
              <div class="card-body" style="padding:22px;">
                <div style="font-size:12px;opacity:0.85;">عرض خاص مرسل إلى: ${esc(partner ? `${partner.officeName} — ${partner.managerName}` : 'المكتب المتعاون')}</div>
                <h1 style="margin:6px 0 4px;font-size:22px;font-weight:800;">${esc(shareLink.title)}</h1>
                <div style="font-size:13px;opacity:0.85;">تاريخ الإرسال: ${formatDate(shareLink.createdAt)} • عدد العقارات: ${sharedProps.length}</div>
              </div>
            </div>

            <div class="grid grid-2">
              ${sharedProps.map((prop) => {
                const img = getPropertyMainPhotoUrl(prop);
                const resp = (shareLink.responses && shareLink.responses[prop.id]) || { status: 'pending', note: '' };
                const stObj = RE.PARTNER_RESPONSE_STATUSES.find((s) => s.id === resp.status) || RE.PARTNER_RESPONSE_STATUSES[0];

                return `
                  <article class="card" style="display:flex;flex-direction:column;">
                    <div class="property-thumb" data-portal-view="${prop.id}">
                      ${img ? `<img src="${img}" alt="${esc(prop.code)}" />` : `<div class="property-thumb-placeholder">${icon('building')}</div>`}
                      <div class="property-thumb-top">
                        <span class="code-chip">${esc(prop.code)}</span>
                        <span class="badge ${stObj.badge}">${esc(stObj.label)}</span>
                      </div>
                      <div class="property-thumb-bottom">
                        <span class="photo-count-pill">📷 ${(prop.photos || []).length} صورة</span>
                      </div>
                    </div>

                    <div class="card-body" style="flex:1;display:flex;flex-direction:column;gap:10px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <h3 style="margin:0;font-size:17px;font-weight:800;">${esc(prop.typeLabel)} — ${esc(prop.area)}</h3>
                        <span style="font-size:18px;font-weight:800;color:var(--brand-primary);">${vis.showPrice === false ? 'السعر عند التواصل' : esc(RE.formatOfferPrice(prop))}</span>
                      </div>
                      <div style="font-size:13px;color:var(--text-secondary);">
                        ${esc(prop.governorate)} • قطعة ${esc(prop.block || '-')} • المساحة: <strong>${Number(prop.size || prop.specs?.unitArea || 0).toLocaleString()} م²</strong>
                      </div>
                      ${vis.showNotes !== false && (prop.notes || prop.description) ? `<p style="margin:0;font-size:13.5px;color:var(--text-secondary);">${esc(prop.notes || prop.description || '')}</p>` : ''}

                      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
                        <button class="btn btn-outline btn-sm" data-portal-view="${prop.id}">${icon('eye')} التفاصيل والصور والخريطة</button>
                        ${vis.showMap !== false && vis.showAddress !== false ? `<a class="btn btn-outline btn-sm" href="${esc(RE.adapters.buildGoogleMapsUrl(prop))}" target="_blank" rel="noopener">Google Maps</a>` : ''}
                      </div>

                      <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--border-color);">
                        <div style="font-size:12.5px;font-weight:800;margin-bottom:8px;">تسجيل رد المكتب على هذا العقار:</div>
                        <textarea class="textarea" style="min-height:58px;margin-bottom:10px;font-size:13px;" placeholder="أضف ملاحظة أو استفسار (اختياري)..." data-note-for="${prop.id}">${esc(resp.note || '')}</textarea>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                          <button class="btn btn-sm ${resp.status === 'interested' ? 'btn-primary' : 'btn-outline'}" data-respond="interested" data-prop="${prop.id}">✓ مهتم</button>
                          <button class="btn btn-sm ${resp.status === 'needs_info' ? 'btn-accent' : 'btn-outline'}" data-respond="needs_info" data-prop="${prop.id}">ℹ يحتاج معلومات إضافية</button>
                          <button class="btn btn-sm ${resp.status === 'not_interested' ? 'btn-danger' : 'btn-outline'}" data-respond="not_interested" data-prop="${prop.id}">✕ غير مهتم</button>
                        </div>
                      </div>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          </main>
        `;

        container.querySelector('#portal-exit-btn').onclick = () => RE.router.exitPartnerPortal();

        container.querySelectorAll('[data-portal-view]').forEach((el) => {
          el.onclick = () => {
            const prop = sharedProps.find((p) => p.id === el.dataset.portalView);
            openPropertyDetailModal(el.dataset.portalView, {
              readonly: true,
              visibility: shareLink.visibility || null,
              property: prop
            });
          };
        });

        container.querySelectorAll('[data-respond]').forEach((btn) => {
          btn.onclick = async () => {
            const propId = btn.dataset.prop;
            const status = btn.dataset.respond;
            const noteEl = container.querySelector(`[data-note-for="${propId}"]`);
            const note = noteEl ? noteEl.value.trim() : '';

            if (remoteData && RE.cloud) {
              btn.disabled = true;
              try {
                const res = await RE.cloud.submitPartnerPortalResponse({
                  token: cleanToken,
                  propertyId: propId,
                  status,
                  note
                });
                if (!res.ok) return toast(res.error || 'تعذر تسجيل الرد', 'danger');
                shareLink.responses = shareLink.responses || {};
                shareLink.responses[propId] = res.response;
                const statusObj = RE.PARTNER_RESPONSE_STATUSES.find((s) => s.id === status);
                toast(`تم تسجيل ردكم (${statusObj ? statusObj.label : status}) وإشعار المكتب بنجاح`, 'success');
                paint();
                return;
              } finally {
                btn.disabled = false;
              }
            }

            shareLink.responses = shareLink.responses || {};
            shareLink.responses[propId] = {
              status,
              note,
              updatedAt: new Date().toISOString()
            };
            RE.storage.commit();

            const statusObj = RE.PARTNER_RESPONSE_STATUSES.find((s) => s.id === status);
            const prop = state.properties.find((p) => p.id === propId);
            RE.bus.emit('partner:responded', {
              shareLink,
              partner,
              property: prop,
              statusLabel: statusObj ? statusObj.label : status
            });

            toast(`تم تسجيل ردكم (${statusObj ? statusObj.label : status}) وإشعار المكتب بنجاح`, 'success');
            paint();
          };
        });
      }

      paint();
    }
  };
})(window);
