(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.partners = {
    title: 'المكاتب المتعاونة',
    subtitle: 'إدارة شبكة المكاتب الشريكة ومشاركة العقارات عبر روابط خاصة ومتابعة الردود',
    render(container) {
      const state = RE.storage.getState();
      const { esc, formatDate, icon, toast, openModal, closeModal } = RE.ui;

      function getShareUrl(token) {
        const base = global.location.href.split('#')[0];
        return `${base}#/share/${encodeURIComponent(token)}`;
      }

      function openPartnerFormModal(editPartner = null) {
        const extraContacts = editPartner && Array.isArray(editPartner.contacts)
          ? editPartner.contacts.slice(1).map((c) => ({ ...c }))
          : [];
        const modal = openModal({
          title: editPartner ? `تعديل مكتب: ${esc(editPartner.officeName)}` : 'إضافة مكتب متعاون جديد',
          size: 'modal-sm',
          bodyHtml: `
            <div class="form-grid">
              <div class="field col-12">
                <label>اسم المكتب <span class="req">*</span></label>
                <input id="po-office" class="input" value="${esc(editPartner?.officeName || '')}" required />
              </div>
              <div class="field col-6">
                <label>اسم المسؤول الرئيسي <span class="req">*</span></label>
                <input id="po-manager" class="input" value="${esc(editPartner?.managerName || '')}" required />
              </div>
              <div class="field col-6">
                <label>الوظيفة</label>
                <input id="po-job" class="input" value="${esc(editPartner?.jobTitle || '')}" placeholder="مثال: مدير التسويق" />
              </div>
              <div class="field col-6">
                <label>الهاتف <span class="req">*</span></label>
                <input id="po-phone" class="input" dir="ltr" value="${esc(editPartner?.phone || '')}" required />
              </div>
              <div class="field col-6">
                <label>الواتساب</label>
                <input id="po-wa" class="input" dir="ltr" value="${esc(editPartner?.whatsapp || '')}" />
              </div>
              <div class="field col-12">
                <label>البريد الإلكتروني</label>
                <input id="po-email" type="email" class="input" dir="ltr" value="${esc(editPartner?.email || '')}" />
              </div>
              <div class="field col-12">
                <label>مسؤولون إضافيون لدى المكتب (اختياري)</label>
                <div style="display:flex;gap:6px;margin-bottom:6px;">
                  <input id="po-ec-name" class="input" placeholder="الاسم" />
                  <input id="po-ec-phone" class="input" dir="ltr" placeholder="الهاتف" />
                  <button type="button" id="po-ec-add" class="btn btn-outline btn-sm">+</button>
                </div>
                <div id="po-ec-list" style="display:flex;flex-wrap:wrap;gap:6px;"></div>
              </div>
              <div class="field col-12">
                <label>الملاحظات</label>
                <textarea id="po-notes" class="textarea" style="min-height:70px;">${esc(editPartner?.notes || '')}</textarea>
              </div>
            </div>
          `,
          footerHtml: `
            <button type="button" class="btn btn-primary" id="po-save">${editPartner ? 'حفظ التعديل' : 'إضافة المكتب'}</button>
            <button type="button" class="btn btn-outline" id="po-cancel">إلغاء</button>
          `
        });

        function renderExtraContacts() {
          const el = modal.querySelector('#po-ec-list');
          el.innerHTML = extraContacts.map((c, idx) => `
            <span class="badge badge-neutral" style="padding:5px 8px;">
              ${esc(c.name)} (<span dir="ltr">${esc(c.phone)}</span>)
              <button type="button" data-del-ec="${idx}" style="background:none;border:none;color:var(--status-danger);cursor:pointer;font-weight:800;margin-right:4px;">✕</button>
            </span>
          `).join('');
          el.querySelectorAll('[data-del-ec]').forEach((b) => {
            b.onclick = () => { extraContacts.splice(Number(b.dataset.delEc), 1); renderExtraContacts(); };
          });
        }
        renderExtraContacts();
        modal.querySelector('#po-ec-add').onclick = () => {
          const n = modal.querySelector('#po-ec-name').value.trim();
          const ph = modal.querySelector('#po-ec-phone').value.trim();
          if (!n || !ph) return toast('أدخل اسم المسؤول وهاتفه', 'warning');
          extraContacts.push({ id: RE.storage.uid('pcon'), name: n, phone: ph, jobTitle: '' });
          modal.querySelector('#po-ec-name').value = '';
          modal.querySelector('#po-ec-phone').value = '';
          renderExtraContacts();
        };

        modal.querySelector('#po-cancel').onclick = closeModal;
        modal.querySelector('#po-save').onclick = () => {
          const officeName = modal.querySelector('#po-office').value.trim();
          const managerName = modal.querySelector('#po-manager').value.trim();
          const phone = modal.querySelector('#po-phone').value.trim();
          if (!officeName || !managerName || !phone) {
            return toast('يرجى إدخال اسم المكتب والمسؤول ورقم الهاتف', 'warning');
          }
          const jobTitle = modal.querySelector('#po-job').value.trim();
          const contacts = [
            { id: (editPartner?.contacts?.[0]?.id) || RE.storage.uid('pcon'), name: managerName, phone, jobTitle },
            ...extraContacts
          ];
          const payload = {
            officeName,
            managerName,
            jobTitle,
            phone,
            whatsapp: modal.querySelector('#po-wa').value.trim() || phone,
            email: modal.querySelector('#po-email').value.trim(),
            notes: modal.querySelector('#po-notes').value.trim(),
            contacts
          };
          if (editPartner) {
            Object.assign(editPartner, payload);
            toast('تم تحديث بيانات المكتب المتعاون', 'success');
          } else {
            state.partners.unshift({
              id: RE.storage.uid('prt'),
              ...payload,
              createdAt: new Date().toISOString()
            });
            toast('تم إضافة المكتب المتعاون بنجاح', 'success');
          }
          RE.storage.commit();
          closeModal();
          paint();
        };
      }

      function openCreateShareModal(preselectPartnerId = '') {
        const partners = state.partners || [];
        const props = (state.properties || []).filter((p) => !p.isDraft);
        if (!partners.length) return toast('أضف مكتباً متعاوناً أولاً', 'warning');
        if (!props.length) return toast('أضف عقاراً واحداً على الأقل للمشاركة', 'warning');

        const modal = openModal({
          title: 'إنشاء رابط مشاركة عقارات لمكتب متعاون',
          bodyHtml: `
            <div class="form-grid">
              <div class="field col-6">
                <label>المكتب المتعاون <span class="req">*</span></label>
                <select id="cs-partner" class="select">
                  ${partners.map((p) => `<option value="${esc(p.id)}" ${p.id === preselectPartnerId ? 'selected' : ''}>${esc(p.officeName)} (${esc(p.managerName)})</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>عنوان العرض</label>
                <input id="cs-title" class="input" value="عروض عقارية حصرية للمعاينة" />
              </div>
              <div class="field col-12">
                <label>اختر العقارات المراد مشاركتها <span class="req">*</span></label>
                <div style="max-height:250px;overflow-y:auto;border:1px solid var(--border-color);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px;">
                  ${props.map((p) => `
                    <label style="display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:8px;background:var(--bg-surface-2);cursor:pointer;">
                      <input type="checkbox" class="cs-prop-cb" value="${esc(p.id)}" />
                      <span class="code-chip" style="font-size:11px;">${esc(p.code)}</span>
                      <strong>${esc(p.typeLabel)} - ${esc(p.area)}</strong>
                      <span style="margin-right:auto;color:var(--brand-primary);font-weight:700;">${RE.ui.formatPrice(p.price)}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            </div>
          `,
          footerHtml: `
            <button type="button" class="btn btn-primary" id="cs-submit">توليد الرابط الخاص</button>
            <button type="button" class="btn btn-outline" id="cs-cancel">إلغاء</button>
          `
        });

        modal.querySelector('#cs-cancel').onclick = closeModal;
        modal.querySelector('#cs-submit').onclick = () => {
          const partnerId = modal.querySelector('#cs-partner').value;
          const title = modal.querySelector('#cs-title').value.trim() || 'عروض عقارية حصرية';
          const propIds = Array.from(modal.querySelectorAll('.cs-prop-cb:checked')).map((c) => c.value);
          if (!propIds.length) return toast('اختر عقاراً واحداً على الأقل', 'warning');

          const token = `P-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
          state.shareLinks.unshift({
            id: RE.storage.uid('shr'),
            token,
            partnerId,
            propertyIds: propIds,
            title,
            createdAt: new Date().toISOString(),
            responses: {}
          });
          RE.storage.commit();
          closeModal();
          toast('تم إنشاء الرابط الخاص بنجاح', 'success');
          paint();
        };
      }

      function paint() {
        const partners = state.partners || [];
        const links = state.shareLinks || [];

        container.innerHTML = `
          <div class="toolbar">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button id="btn-add-partner" class="btn btn-primary">+ إضافة مكتب متعاون</button>
              <button id="btn-create-share" class="btn btn-accent">${icon('share')} مشاركة عقارات وإنشاء رابط خاص</button>
            </div>
            <span style="font-size:13px;color:var(--text-secondary);">المكاتب المسجلة: <strong>${partners.length}</strong> • روابط المشاركة: <strong>${links.length}</strong></span>
          </div>

          <!-- Partner Offices Cards -->
          <div class="grid grid-2" style="margin-bottom:24px;">
            ${partners.length ? partners.map((p) => `
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">${icon('handshake')} ${esc(p.officeName)}</h3>
                    <div style="font-size:12.5px;color:var(--text-secondary);margin-top:2px;">المسؤول: <strong>${esc(p.managerName)}</strong> ${p.jobTitle ? `(${esc(p.jobTitle)})` : ''}</div>
                  </div>
                  <button class="btn btn-accent btn-sm" data-quick-share="${p.id}">مشاركة عقار</button>
                </div>
                <div class="card-body" style="font-size:13.5px;display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;flex-wrap:wrap;gap:14px;color:var(--text-secondary);">
                    <span>📞 ${esc(p.phone)}</span>
                    ${p.whatsapp ? `<span>💬 ${esc(p.whatsapp)}</span>` : ''}
                    ${p.email ? `<span>✉️ ${esc(p.email)}</span>` : ''}
                  </div>
                  ${p.notes ? `<div style="background:var(--bg-surface-2);padding:9px 12px;border-radius:9px;font-size:12.5px;color:var(--text-secondary);">${esc(p.notes)}</div>` : ''}
                </div>
                <div class="property-card-actions">
                  <button class="btn btn-whatsapp btn-sm" data-wa-partner="${p.id}">تواصل واتساب</button>
                  <div style="display:flex;gap:6px;">
                    <button class="btn btn-outline btn-sm" data-edit-partner="${p.id}">تعديل</button>
                    <button class="btn btn-danger btn-sm" data-del-partner="${p.id}">حذف</button>
                  </div>
                </div>
              </div>
            `).join('') : '<div class="card empty-state" style="grid-column:1/-1;"><h3>لا توجد مكاتب متعاونة بعد</h3></div>'}
          </div>

          <!-- Shared Links & Recorded Responses -->
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">${icon('share')} سجل الروابط الخاصة وردود المكاتب المتعاونة</h3>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
              ${links.length ? links.map((lnk) => {
                const partner = partners.find((x) => x.id === lnk.partnerId);
                const shareUrl = getShareUrl(lnk.token);
                const sharedProps = (lnk.propertyIds || []).map((pid) => state.properties.find((pr) => pr.id === pid)).filter(Boolean);
                return `
                  <div style="border:1px solid var(--border-color);border-radius:14px;padding:16px;background:var(--bg-surface-2);">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
                      <div>
                        <div style="font-weight:800;font-size:15px;">${esc(lnk.title)}</div>
                        <div style="font-size:12.5px;color:var(--text-secondary);">
                          المكتب: <strong>${esc(partner ? partner.officeName : 'مكتب محذوف')}</strong> • التاريخ: ${formatDate(lnk.createdAt)} • العقارات: ${sharedProps.length}
                        </div>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button class="btn btn-primary btn-sm" data-open-portal="${esc(lnk.token)}">${icon('eye')} فتح صفحة المكتب</button>
                        <button class="btn btn-outline btn-sm" data-copy-link="${esc(shareUrl)}">نسخ الرابط</button>
                        ${partner ? `<button class="btn btn-whatsapp btn-sm" data-send-link-wa="${esc(lnk.id)}">إرسال الرابط واتساب</button>` : ''}
                        <button class="btn btn-danger btn-sm" data-del-link="${esc(lnk.id)}">حذف</button>
                      </div>
                    </div>

                    <div style="display:flex;flex-direction:column;gap:8px;">
                      ${sharedProps.map((prop) => {
                        const resp = (lnk.responses && lnk.responses[prop.id]) || { status: 'pending', note: '' };
                        const stObj = RE.PARTNER_RESPONSE_STATUSES.find((s) => s.id === resp.status) || RE.PARTNER_RESPONSE_STATUSES[0];
                        return `
                          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:var(--bg-surface);padding:10px 12px;border-radius:10px;border:1px solid var(--border-color);">
                            <div style="display:flex;align-items:center;gap:8px;">
                              <span class="code-chip" style="font-size:11.5px;">${esc(prop.code)}</span>
                              <strong>${esc(prop.typeLabel)} - ${esc(prop.area)}</strong>
                            </div>
                            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                              ${resp.note ? `<span style="font-size:12px;color:var(--text-secondary);">"${esc(resp.note)}"</span>` : ''}
                              <span class="badge ${stObj.badge}">${esc(stObj.label)}</span>
                            </div>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  </div>
                `;
              }).join('') : '<div class="empty-state" style="padding:24px;">لم يتم إنشاء روابط مشاركة بعد</div>'}
            </div>
          </div>
        `;

        container.querySelector('#btn-add-partner').onclick = () => openPartnerFormModal();
        container.querySelector('#btn-create-share').onclick = () => openCreateShareModal();

        container.querySelectorAll('[data-quick-share]').forEach((b) => {
          b.onclick = () => openCreateShareModal(b.dataset.quickShare);
        });
        container.querySelectorAll('[data-edit-partner]').forEach((b) => {
          b.onclick = () => {
            const p = state.partners.find((x) => x.id === b.dataset.editPartner);
            if (p) openPartnerFormModal(p);
          };
        });
        container.querySelectorAll('[data-del-partner]').forEach((b) => {
          b.onclick = () => {
            const p = state.partners.find((x) => x.id === b.dataset.delPartner);
            if (!p || !global.confirm(`حذف المكتب "${p.officeName}"؟`)) return;
            state.partners = state.partners.filter((x) => x.id !== p.id);
            RE.storage.commit();
            toast('تم حذف المكتب المتعاون', 'success');
            paint();
          };
        });
        container.querySelectorAll('[data-wa-partner]').forEach((b) => {
          b.onclick = () => {
            const p = state.partners.find((x) => x.id === b.dataset.waPartner);
            if (p) RE.adapters.sendWhatsAppMessage(p.whatsapp || p.phone, `السلام عليكم أستاذ ${p.managerName}، معكم ${state.settings.companyName}.`);
          };
        });
        container.querySelectorAll('[data-open-portal]').forEach((b) => {
          b.onclick = () => RE.router.openPartnerPortal(b.dataset.openPortal);
        });
        container.querySelectorAll('[data-copy-link]').forEach((b) => {
          b.onclick = async () => {
            try {
              await navigator.clipboard.writeText(b.dataset.copyLink);
              toast('تم نسخ الرابط الخاص بنجاح', 'success');
            } catch (_) {
              toast(b.dataset.copyLink, 'info');
            }
          };
        });
        container.querySelectorAll('[data-send-link-wa]').forEach((b) => {
          b.onclick = () => {
            const lnk = state.shareLinks.find((x) => x.id === b.dataset.sendLinkWa);
            const partner = lnk && state.partners.find((x) => x.id === lnk.partnerId);
            if (!lnk || !partner) return;
            const url = getShareUrl(lnk.token);
            const msg = `السلام عليكم أستاذ ${partner.managerName} (${partner.officeName})،\nنشارككم عبر ${state.settings.companyName} عرض: *${lnk.title}*\nيمكنكم استعراض التفاصيل والصور والموقع وتسجيل ردكم عبر الرابط التالي:\n${url}`;
            RE.adapters.sendWhatsAppMessage(partner.whatsapp || partner.phone, msg);
          };
        });
        container.querySelectorAll('[data-del-link]').forEach((b) => {
          b.onclick = () => {
            if (!global.confirm('حذف رابط المشاركة هذا؟')) return;
            state.shareLinks = state.shareLinks.filter((x) => x.id !== b.dataset.delLink);
            RE.storage.commit();
            paint();
          };
        });
      }

      paint();
    }
  };
})(window);
