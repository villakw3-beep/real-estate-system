(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  RE.share = {
    openPropertyShareModal(propertyId) {
      const state = RE.storage.getState();
      const prop = (state.properties || []).find((p) => p.id === propertyId);
      const { esc, toast, openModal, closeModal, icon, getPropertyPhotosOrdered } = RE.ui;

      if (!prop) return toast('العقار غير موجود', 'danger');
      if (prop.isDraft) return toast('يرجى حفظ العقار واعتماده نهائياً قبل المشاركة', 'warning');

      const settings = state.settings || {};
      const activeUser = RE.auth.getActiveUser();
      const allPhotos = getPropertyPhotosOrdered(prop);
      const staffUsers = (state.users || []).filter((u) => u.active !== false);
      const partnerOffices = state.partners || [];
      const externalBrokers = state.externalBrokers || [];
      const clientRequests = state.requests || [];

      const vis = {
        showPrice: true,
        showAddress: true,
        showMap: true,
        showSpecs: true,
        showNotes: true,
        showMarketerPhone: true,
        showPhotos: true,
        selectedPhotoIds: allPhotos.map((p) => p.id)
      };

      let recipientTab = 'whatsapp'; // staff | partners | external | client | whatsapp
      const selectedStaffIds = new Set();
      const selectedPartnerIds = new Set();
      const selectedExtIds = new Set();
      let selectedClientId = '';
      let customClientPhone = '';
      let otherWaPhone = '';

      function buildShareMessage() {
        const lines = [
          `*${settings.companyName || 'شركة فيلا لأعمال السمسرة العقارية'}*`,
          `🏠 *عرض عقار [${prop.code}] — ${prop.typeLabel}*`,
          `📍 *الموقع العام:* ${prop.governorate || 'الكويت'}${prop.area ? ` - ${prop.area}` : ''}`
        ];

        if (vis.showAddress) {
          const addr = [prop.block ? `قطعة ${prop.block}` : '', prop.avenue ? `جادة ${prop.avenue}` : '', prop.street || '', prop.plotNumber ? `رقم ${prop.plotNumber}` : '', prop.civilNumber ? `آلي ${prop.civilNumber}` : ''].filter(Boolean).join(' • ');
          if (addr) lines.push(`🧭 *العنوان التفصيلي:* ${addr}`);
        }

        if (vis.showPrice) {
          lines.push(`💰 *العرض:* ${RE.formatOfferPrice(prop)}`);
        }

        if (vis.showSpecs) {
          const cells = RE.pdf.getSpecsSummaryCells(prop);
          if (cells.length) {
            lines.push('', '*📋 المواصفات:*');
            cells.slice(0, 10).forEach((c) => lines.push(`• ${c.label}: ${c.value}`));
          }
        }

        if (vis.showNotes && (prop.notes || prop.siteNotes)) {
          lines.push('', `📝 *ملاحظات:* ${prop.notes || prop.siteNotes}`);
        }

        if (vis.showMap) {
          lines.push('', `🗺 *رابط الخريطة:* ${RE.adapters.buildGoogleMapsUrl(prop)}`);
        }

        if (vis.showPhotos && vis.selectedPhotoIds.length) {
          lines.push(`📷 *الصور المرفقة المختارة:* ${vis.selectedPhotoIds.length} صورة (متوفرة في ملف PDF المرفق)`);
        }

        if (vis.showMarketerPhone) {
          const contactPhone = prop.source?.type === 'direct' && prop.source?.marketerPhone
            ? prop.source.marketerPhone
            : (settings.phone || settings.whatsapp || '');
          if (contactPhone) {
            lines.push('', `📞 *للتواصل والاستفسار:* ${contactPhone}`);
          }
        }

        return lines.join('\n');
      }

      const modal = openModal({
        title: `📤 مشاركة العقار [<span class="code-chip">${esc(prop.code)}</span>]`,
        size: 'modal-lg',
        bodyHtml: `
          <div class="share-layout">
            <!-- Right Column: Controls & Recipients -->
            <div style="display:flex;flex-direction:column;gap:14px;">
              <!-- Auto Redaction Banner -->
              <div style="background:rgba(21,128,61,0.08);border:1px solid rgba(21,128,61,0.25);border-radius:10px;padding:10px 12px;font-size:12.5px;color:#14532d;font-weight:700;">
                🔒 حماية تلقائية: يتم حجب مصدر العقار، بيانات المالك الخاصة، أسماء المكاتب المشاركة، وملاحظات المصدر والاتفاقات الداخلية في جميع العروض الخارجية.
              </div>

              <!-- Field Selection -->
              <div style="border:1px solid var(--border-color);border-radius:12px;padding:12px;">
                <div style="font-weight:800;font-size:13px;margin-bottom:8px;">1. اختر المعلومات والصور المراد مشاركتها:</div>
                <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;font-size:12.5px;font-weight:700;">
                  <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="sh-v-price" checked /> <span>السعر وطريقة العرض</span></label>
                  <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="sh-v-address" checked /> <span>العنوان التفصيلي</span></label>
                  <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="sh-v-map" checked /> <span>رابط الخريطة</span></label>
                  <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="sh-v-specs" checked /> <span>المواصفات والإيرادات</span></label>
                  <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="sh-v-notes" checked /> <span>الملاحظات الإضافية</span></label>
                  <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="sh-v-phone" checked /> <span>رقم المسوق والتواصل</span></label>
                </div>

                ${allPhotos.length ? `
                  <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-color);">
                    <div style="font-size:12px;font-weight:800;margin-bottom:6px;">اختيار الصور المراد تضمينها (${allPhotos.length}):</div>
                    <div style="display:flex;flex-wrap:wrap;gap:8px;">
                      ${allPhotos.map((ph, idx) => `
                        <label style="display:inline-flex;align-items:center;gap:5px;border:1px solid var(--border-color);padding:4px 8px;border-radius:8px;cursor:pointer;font-size:11.5px;font-weight:700;">
                          <input type="checkbox" class="sh-photo-cb" value="${esc(ph.id)}" checked />
                          <img src="${ph.url}" style="width:28px;height:22px;object-fit:cover;border-radius:4px;" alt="" />
                          <span>صورة ${idx + 1}</span>
                        </label>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
              </div>

              <!-- Recipient Picker -->
              <div style="border:1px solid var(--border-color);border-radius:12px;padding:12px;">
                <div style="font-weight:800;font-size:13px;margin-bottom:8px;">2. اختيار جهة المشاركة:</div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;" id="sh-rec-tabs">
                  <button type="button" class="btn btn-sm btn-primary" data-rtab="whatsapp">جهات أخرى / واتساب</button>
                  <button type="button" class="btn btn-sm btn-outline" data-rtab="staff">مسوق / مجموعة مسوقين</button>
                  <button type="button" class="btn btn-sm btn-outline" data-rtab="partners">مكتب / مكاتب متعاونة</button>
                  <button type="button" class="btn btn-sm btn-outline" data-rtab="external">مسوقين خارجيين</button>
                  <button type="button" class="btn btn-sm btn-outline" data-rtab="client">عميل محدد</button>
                </div>
                <div id="sh-rec-body"></div>
              </div>
            </div>

            <!-- Left Column: Live Message Preview & Export Actions -->
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div style="font-weight:800;font-size:13.5px;">معاينة رسالة المشاركة قبل الإرسال:</div>
              <textarea id="sh-preview-text" class="textarea" style="min-height:300px;font-size:13px;line-height:1.7;"></textarea>

              <div style="display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" id="sh-send-wa" class="btn btn-whatsapp" style="flex:1;">💬 إرسال عبر واتساب</button>
                  <button type="button" id="sh-copy-msg" class="btn btn-outline">نسخ الرسالة</button>
                </div>
                <button type="button" id="sh-open-pdf" class="btn btn-accent">${icon('printer')} معاينة وتصدير PDF بنفس الخيارات</button>
                <button type="button" id="sh-create-portal-link" class="btn btn-primary hidden">${icon('share')} إنشاء رابط عرض خاص للمكتب المتعاون</button>
              </div>
            </div>
          </div>
        `,
        footerHtml: `<button type="button" class="btn btn-outline" id="sh-close">إغلاق</button>`
      });

      const previewEl = modal.querySelector('#sh-preview-text');
      const recBodyEl = modal.querySelector('#sh-rec-body');
      const portalBtn = modal.querySelector('#sh-create-portal-link');

      function refreshPreview() {
        previewEl.value = buildShareMessage();
      }

      function renderRecipientTab() {
        modal.querySelectorAll('#sh-rec-tabs button').forEach((b) => {
          b.className = `btn btn-sm ${b.dataset.rtab === recipientTab ? 'btn-primary' : 'btn-outline'}`;
        });
        portalBtn.classList.toggle('hidden', recipientTab !== 'partners');

        if (recipientTab === 'whatsapp') {
          recBodyEl.innerHTML = `
            <div class="field">
              <label>رقم الواتساب المستلم (اختياري — اتركه فارغاً لاختيار جهة الاتصال من واتساب مباشرة)</label>
              <input id="sh-other-wa" class="input" dir="ltr" placeholder="مثال: 96599887766" value="${esc(otherWaPhone)}" />
            </div>
          `;
          recBodyEl.querySelector('#sh-other-wa').oninput = (e) => { otherWaPhone = e.target.value; };
        } else if (recipientTab === 'staff') {
          recBodyEl.innerHTML = staffUsers.length ? `
            <div style="max-height:150px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
              ${staffUsers.map((u) => `
                <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:var(--bg-surface-2);cursor:pointer;font-size:12.5px;">
                  <span style="display:flex;align-items:center;gap:6px;">
                    <input type="checkbox" class="sh-staff-cb" value="${esc(u.id)}" ${selectedStaffIds.has(u.id) ? 'checked' : ''} />
                    <strong>${esc(u.name)}</strong> (${esc(u.roleLabel)})
                  </span>
                  <span dir="ltr" style="color:var(--text-muted);">${esc(u.phone || '—')}</span>
                </label>
              `).join('')}
            </div>
          ` : '<div style="font-size:12px;color:var(--text-muted);">لا يوجد مسوقون مسجلون</div>';
          recBodyEl.querySelectorAll('.sh-staff-cb').forEach((cb) => {
            cb.onchange = () => {
              if (cb.checked) selectedStaffIds.add(cb.value);
              else selectedStaffIds.delete(cb.value);
            };
          });
        } else if (recipientTab === 'partners') {
          recBodyEl.innerHTML = partnerOffices.length ? `
            <div style="max-height:150px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
              ${partnerOffices.map((p) => `
                <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:var(--bg-surface-2);cursor:pointer;font-size:12.5px;">
                  <span style="display:flex;align-items:center;gap:6px;">
                    <input type="checkbox" class="sh-partner-cb" value="${esc(p.id)}" ${selectedPartnerIds.has(p.id) ? 'checked' : ''} />
                    <strong>${esc(p.officeName)}</strong>
                  </span>
                  <span dir="ltr" style="color:var(--text-muted);">${esc(p.whatsapp || p.phone || '—')}</span>
                </label>
              `).join('')}
            </div>
          ` : '<div style="font-size:12px;color:var(--text-muted);">لا توجد مكاتب متعاونة مسجلة</div>';
          recBodyEl.querySelectorAll('.sh-partner-cb').forEach((cb) => {
            cb.onchange = () => {
              if (cb.checked) selectedPartnerIds.add(cb.value);
              else selectedPartnerIds.delete(cb.value);
            };
          });
        } else if (recipientTab === 'external') {
          recBodyEl.innerHTML = externalBrokers.length ? `
            <div style="max-height:150px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
              ${externalBrokers.map((b) => `
                <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:var(--bg-surface-2);cursor:pointer;font-size:12.5px;">
                  <span style="display:flex;align-items:center;gap:6px;">
                    <input type="checkbox" class="sh-ext-cb" value="${esc(b.id)}" ${selectedExtIds.has(b.id) ? 'checked' : ''} />
                    <strong>${esc(b.name)}</strong>
                  </span>
                  <span dir="ltr" style="color:var(--text-muted);">${esc(b.whatsapp || b.phone || '—')}</span>
                </label>
              `).join('')}
            </div>
          ` : '<div style="font-size:12px;color:var(--text-muted);">لا يوجد مسوقون خارجيون مسجلون</div>';
          recBodyEl.querySelectorAll('.sh-ext-cb').forEach((cb) => {
            cb.onchange = () => {
              if (cb.checked) selectedExtIds.add(cb.value);
              else selectedExtIds.delete(cb.value);
            };
          });
        } else if (recipientTab === 'client') {
          recBodyEl.innerHTML = `
            <div class="form-grid">
              <div class="field col-6">
                <label>اختيار من طلبات العملاء</label>
                <select id="sh-client-sel" class="select">
                  <option value="">— عميل مخصص أو اختر طلباً —</option>
                  ${clientRequests.map((r) => `<option value="${esc(r.id)}" ${selectedClientId === r.id ? 'selected' : ''}>${esc(r.clientName)} (${esc(r.phone || '')})</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>رقم واتساب العميل</label>
                <input id="sh-client-phone" class="input" dir="ltr" placeholder="965..." value="${esc(customClientPhone)}" />
              </div>
            </div>
          `;
          recBodyEl.querySelector('#sh-client-sel').onchange = (e) => {
            selectedClientId = e.target.value;
            const req = clientRequests.find((r) => r.id === selectedClientId);
            if (req) {
              customClientPhone = req.whatsapp || req.phone || '';
              recBodyEl.querySelector('#sh-client-phone').value = customClientPhone;
            }
          };
          recBodyEl.querySelector('#sh-client-phone').oninput = (e) => { customClientPhone = e.target.value; };
        }
      }

      function recordShareHistory(channel, targetSummary) {
        prop.shareHistory = Array.isArray(prop.shareHistory) ? prop.shareHistory : [];
        prop.shareHistory.unshift({
          id: RE.storage.uid('shlog'),
          at: new Date().toISOString(),
          by: activeUser?.name || 'موظف',
          channel,
          targetSummary
        });
        RE.storage.commit();
      }

      refreshPreview();
      renderRecipientTab();

      // Visibility bindings
      modal.querySelector('#sh-v-price').onchange = (e) => { vis.showPrice = e.target.checked; refreshPreview(); };
      modal.querySelector('#sh-v-address').onchange = (e) => { vis.showAddress = e.target.checked; refreshPreview(); };
      modal.querySelector('#sh-v-map').onchange = (e) => { vis.showMap = e.target.checked; refreshPreview(); };
      modal.querySelector('#sh-v-specs').onchange = (e) => { vis.showSpecs = e.target.checked; refreshPreview(); };
      modal.querySelector('#sh-v-notes').onchange = (e) => { vis.showNotes = e.target.checked; refreshPreview(); };
      modal.querySelector('#sh-v-phone').onchange = (e) => { vis.showMarketerPhone = e.target.checked; refreshPreview(); };
      modal.querySelectorAll('.sh-photo-cb').forEach((cb) => {
        cb.onchange = () => {
          vis.selectedPhotoIds = Array.from(modal.querySelectorAll('.sh-photo-cb:checked')).map((c) => c.value);
          vis.showPhotos = vis.selectedPhotoIds.length > 0;
          refreshPreview();
        };
      });

      modal.querySelectorAll('#sh-rec-tabs button').forEach((b) => {
        b.onclick = () => {
          recipientTab = b.dataset.rtab;
          renderRecipientTab();
        };
      });

      modal.querySelector('#sh-copy-msg').onclick = async () => {
        try {
          await navigator.clipboard.writeText(previewEl.value);
          recordShareHistory('copy', 'نسخ نص العرض');
          toast('تم نسخ رسالة العرض بنجاح', 'success');
        } catch (_) {
          toast('تعذر النسخ التلقائي — يمكنك نسخ النص يدوياً من المربع', 'info');
        }
      };

      modal.querySelector('#sh-send-wa').onclick = () => {
        const msg = previewEl.value.trim();
        const phones = [];
        let targetNames = [];

        if (recipientTab === 'whatsapp') {
          if (otherWaPhone.trim()) phones.push(otherWaPhone.trim());
          targetNames.push(otherWaPhone.trim() || 'واتساب عام');
        } else if (recipientTab === 'staff') {
          staffUsers.filter((u) => selectedStaffIds.has(u.id)).forEach((u) => {
            if (u.phone) phones.push(u.phone);
            targetNames.push(u.name);
          });
        } else if (recipientTab === 'partners') {
          partnerOffices.filter((p) => selectedPartnerIds.has(p.id)).forEach((p) => {
            if (p.whatsapp || p.phone) phones.push(p.whatsapp || p.phone);
            targetNames.push(p.officeName);
          });
        } else if (recipientTab === 'external') {
          externalBrokers.filter((b) => selectedExtIds.has(b.id)).forEach((b) => {
            if (b.whatsapp || b.phone) phones.push(b.whatsapp || b.phone);
            targetNames.push(b.name);
          });
        } else if (recipientTab === 'client') {
          if (customClientPhone.trim()) phones.push(customClientPhone.trim());
          const req = clientRequests.find((r) => r.id === selectedClientId);
          targetNames.push(req ? req.clientName : (customClientPhone.trim() || 'عميل'));
        }

        if (phones.length === 1) {
          RE.adapters.sendWhatsAppMessage(phones[0], msg);
        } else if (phones.length > 1) {
          phones.forEach((ph) => RE.adapters.sendWhatsAppMessage(ph, msg));
        } else {
          global.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
        }

        recordShareHistory('whatsapp', targetNames.join('، ') || 'واتساب');
        toast('تم تجهيز الإرسال عبر واتساب وتسجيل المشاركة', 'success');
      };

      modal.querySelector('#sh-open-pdf').onclick = () => {
        recordShareHistory('pdf', 'تصدير / معاينة PDF مخصص');
        RE.pdf.openPreviewModal(prop.id, vis);
      };

      portalBtn.onclick = () => {
        if (!selectedPartnerIds.size) {
          return toast('اختر مكتباً متعاوناً واحداً على الأقل لإنشاء الرابط الخاص', 'warning');
        }
        state.shareLinks = state.shareLinks || [];
        const createdNames = [];
        selectedPartnerIds.forEach((pid) => {
          const prt = partnerOffices.find((x) => x.id === pid);
          const token = `P-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
          state.shareLinks.unshift({
            id: RE.storage.uid('shr'),
            token,
            partnerId: pid,
            propertyIds: [prop.id],
            title: `عرض عقار [${prop.code}] — ${prop.typeLabel}`,
            visibility: { ...vis },
            createdAt: new Date().toISOString(),
            responses: {}
          });
          if (prt) createdNames.push(prt.officeName);
        });
        recordShareHistory('partner_portal', createdNames.join('، '));
        RE.storage.commit();
        closeModal();
        toast(`تم إنشاء رابط مشاركة خاص (${createdNames.join('، ')}) مع حجب البيانات الداخلية`, 'success');
        RE.router.go('partners');
      };

      modal.querySelector('#sh-close').onclick = closeModal;
    }
  };
})(window);
