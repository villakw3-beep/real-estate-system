(function () {
  const RE = (window.RE = window.RE || {});
  RE.pages = RE.pages || {};

  function esc(v) {
    return RE.ui && RE.ui.esc ? RE.ui.esc(v) : String(v == null ? '' : v);
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  RE.pages.contracts = {
    title: 'العقود والعمولات',
    subtitle: 'إصدار وإدارة سندات القبض وسندات الصرف بأرقام تسلسلية مستقلة',
    render(container) {
      let activeTab = 'receipt'; // 'receipt' | 'payment'
      let searchQuery = '';
      let paymentMethod = 'cash';
      let linkedType = 'none';
      let isSubmitting = false;

      function getVouchers() {
        const list = RE.storage.getState().vouchers || [];
        return list.filter((v) => v && v.voucher_type === activeTab);
      }

      function getFilteredVouchers() {
        const list = getVouchers();
        const q = searchQuery.trim().toLowerCase();
        if (!q) return list;
        return list.filter((v) =>
          String(v.voucher_number || '').toLowerCase().includes(q) ||
          String(v.party_name || '').toLowerCase().includes(q) ||
          String(v.description || '').toLowerCase().includes(q) ||
          String(v.linked_label || '').toLowerCase().includes(q)
        );
      }

      function openCancelModal(voucher) {
        const content = `
          <form id="vch-cancel-form">
            <p style="margin-top:0;color:var(--text-secondary);">
              سيتم إلغاء السند رقم <strong>${esc(voucher.voucher_number)}</strong> مع الاحتفاظ برقمه في السجل وعدم إعادة استخدامه.
            </p>
            <div class="field">
              <label>سبب الإلغاء (إجباري) *</label>
              <textarea id="vch-cancel-reason" class="input" rows="3" required placeholder="اذكر سبب إلغاء السند..."></textarea>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button type="submit" class="btn btn-danger">تأكيد إلغاء السند</button>
            </div>
          </form>
        `;

        RE.ui.openModal({
          title: `إلغاء السند ${voucher.voucher_number}`,
          content,
          size: 'sm',
          onMount: (body, close) => {
            const form = body.querySelector('#vch-cancel-form');
            const reasonEl = body.querySelector('#vch-cancel-reason');
            reasonEl.focus();
            form.onsubmit = async (e) => {
              e.preventDefault();
              const reason = reasonEl.value.trim();
              if (!reason) {
                RE.ui.toast('يرجى إدخال سبب الإلغاء', 'danger');
                reasonEl.focus();
                return;
              }
              try {
                const user = RE.auth.getActiveUser();
                await RE.sync.cancelVoucher(voucher.id, reason, user?.name || '');
                close();
                RE.ui.toast(`تم إلغاء السند ${voucher.voucher_number}`, 'success');
                paint();
              } catch (err) {
                RE.ui.toast(`تعذر إلغاء السند: ${err.message || err}`, 'danger');
              }
            };
          }
        });
      }

      function paint() {
        const isReceipt = activeTab === 'receipt';
        const partyLabel = isReceipt ? 'استلمنا من السيد / السادة *' : 'صرفنا إلى السيد / السادة *';
        const vouchers = getFilteredVouchers();
        const props = (RE.storage.getState().properties || []).filter((p) => !p.isDraft);

        container.innerHTML = `
          <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;">
            <button type="button" class="btn ${isReceipt ? 'btn-primary' : 'btn-outline'}" data-vtab="receipt">سند قبض (ق)</button>
            <button type="button" class="btn ${!isReceipt ? 'btn-primary' : 'btn-outline'}" data-vtab="payment">سند صرف (ص)</button>
          </div>

          <div class="card" style="margin-bottom:18px;">
            <div class="card-header">
              <h2 class="card-title">إصدار ${isReceipt ? 'سند قبض' : 'سند صرف'} جديد</h2>
            </div>
            <div class="card-body">
              <form id="vch-issue-form" autocomplete="off">
                <div class="form-grid">
                  <div class="field col-4">
                    <label>التاريخ *</label>
                    <input type="date" id="vch-date" class="input" value="${todayIso()}" required />
                  </div>
                  <div class="field col-4">
                    <label>المبلغ (د.ك) *</label>
                    <input type="number" id="vch-amount" class="input" min="0.001" step="0.001" dir="ltr" placeholder="0.000" required />
                  </div>
                  <div class="field col-4">
                    <label>طريقة الدفع *</label>
                    <select id="vch-method" class="input">
                      <option value="cash" ${paymentMethod === 'cash' ? 'selected' : ''}>نقداً</option>
                      <option value="cheque" ${paymentMethod === 'cheque' ? 'selected' : ''}>شيك</option>
                      <option value="bank_transfer" ${paymentMethod === 'bank_transfer' ? 'selected' : ''}>تحويل بنكي</option>
                    </select>
                  </div>

                  <div class="field col-12">
                    <label>التفقيط (المبلغ كتابةً)</label>
                    <input type="text" id="vch-words" class="input" readonly placeholder="يُحتسب تلقائياً عند إدخال المبلغ..." style="background:var(--bg-subtle,#f8fafc);font-weight:700;" />
                  </div>

                  <div class="field col-6">
                    <label>${partyLabel}</label>
                    <input type="text" id="vch-party" class="input" autocomplete="off" placeholder="أدخل الاسم يدوياً" required />
                  </div>
                  <div class="field col-6">
                    <label>ربط اختياري بـ</label>
                    <select id="vch-link-type" class="input">
                      <option value="none" ${linkedType === 'none' ? 'selected' : ''}>بدون ربط</option>
                      <option value="property" ${linkedType === 'property' ? 'selected' : ''}>عقار</option>
                      <option value="contract" ${linkedType === 'contract' ? 'selected' : ''}>عقد</option>
                      <option value="commission" ${linkedType === 'commission' ? 'selected' : ''}>عمولة</option>
                    </select>
                  </div>

                  ${linkedType === 'property' ? `
                    <div class="field col-12">
                      <label>اختر العقار</label>
                      <select id="vch-link-prop" class="input">
                        <option value="">اختر عقاراً...</option>
                        ${props.map((p) => `<option value="${esc(p.id)}" data-label="${esc(`عقار ${p.plotNo || p.code} — ${p.area}`)}">${esc(`${p.plotNo || p.code} — ${p.governorate} / ${p.area}`)}</option>`).join('')}
                      </select>
                    </div>
                  ` : linkedType !== 'none' ? `
                    <div class="field col-12">
                      <label>مرجع ${linkedType === 'contract' ? 'العقد' : 'العمولة'}</label>
                      <input type="text" id="vch-link-label" class="input" autocomplete="off" placeholder="مثال: عقد إيجار رقم 104 أو عمولة صفقة..." />
                    </div>
                  ` : ''}

                  ${paymentMethod === 'cheque' ? `
                    <div class="field col-6">
                      <label>رقم الشيك *</label>
                      <input type="text" id="vch-cheque-no" class="input" dir="ltr" autocomplete="off" required />
                    </div>
                    <div class="field col-6">
                      <label>اسم البنك *</label>
                      <input type="text" id="vch-bank-name" class="input" autocomplete="off" required />
                    </div>
                  ` : paymentMethod === 'bank_transfer' ? `
                    <div class="field col-12">
                      <label>رقم المرجع البنكي *</label>
                      <input type="text" id="vch-ref-no" class="input" dir="ltr" autocomplete="off" required />
                    </div>
                  ` : ''}

                  <div class="field col-12">
                    <label>البيان / الوصف</label>
                    <input type="text" id="vch-desc" class="input" autocomplete="off" placeholder="مقابل..." />
                  </div>
                </div>

                <div style="display:flex;justify-content:flex-end;margin-top:14px;">
                  <button type="submit" class="btn btn-primary" id="vch-submit-btn" ${isSubmitting ? 'disabled' : ''}>
                    ${isSubmitting ? 'جاري الإصدار...' : `إصدار ${isReceipt ? 'سند القبض' : 'سند الصرف'}`}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div class="card">
            <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <h3 class="card-title">سجل ${isReceipt ? 'سندات القبض' : 'سندات الصرف'} (${vouchers.length})</h3>
              <input type="search" id="vch-search" class="input" style="max-width:280px;" placeholder="بحث برقم السند أو الاسم..." value="${esc(searchQuery)}" />
            </div>
            <div class="card-body" style="overflow-x:auto;">
              <table class="data-table" style="width:100%;border-collapse:collapse;">
                <thead>
                  <tr>
                    <th>رقم السند</th>
                    <th>التاريخ</th>
                    <th>${isReceipt ? 'استلمنا من' : 'صرفنا إلى'}</th>
                    <th>المبلغ</th>
                    <th>طريقة الدفع</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  ${vouchers.length ? vouchers.map((v) => {
                    const isCancelled = v.status === 'cancelled';
                    const methodLabel = v.payment_method === 'cheque' ? 'شيك' : v.payment_method === 'bank_transfer' ? 'تحويل بنكي' : 'نقداً';
                    return `
                      <tr>
                        <td><strong>${esc(v.voucher_number)}</strong></td>
                        <td>${esc(v.voucher_date)}</td>
                        <td>${esc(v.party_name)}</td>
                        <td>${esc(RE.formatKwd ? RE.formatKwd(v.amount, 3) : v.amount)}</td>
                        <td>${esc(methodLabel)}</td>
                        <td>
                          <span class="badge ${isCancelled ? 'badge-danger' : 'badge-success'}">
                            ${isCancelled ? 'ملغي' : 'معتمد'}
                          </span>
                        </td>
                        <td style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-outline btn-sm" data-vpreview="${esc(v.id)}">معاينة / طباعة / PDF</button>
                          ${!isCancelled ? `<button type="button" class="btn btn-danger btn-sm" data-vcancel="${esc(v.id)}">إلغاء السند</button>` : ''}
                        </td>
                      </tr>
                    `;
                  }).join('') : `
                    <tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-muted);">لا توجد سندات مسجلة في هذا القسم</td></tr>
                  `}
                </tbody>
              </table>
            </div>
          </div>
        `;

        bindEvents();
      }

      function bindEvents() {
        container.querySelectorAll('[data-vtab]').forEach((btn) => {
          btn.onclick = () => {
            activeTab = btn.dataset.vtab;
            paint();
          };
        });

        const methodEl = container.querySelector('#vch-method');
        if (methodEl) {
          methodEl.onchange = () => {
            paymentMethod = methodEl.value;
            paint();
          };
        }

        const linkTypeEl = container.querySelector('#vch-link-type');
        if (linkTypeEl) {
          linkTypeEl.onchange = () => {
            linkedType = linkTypeEl.value;
            paint();
          };
        }

        const amountEl = container.querySelector('#vch-amount');
        const wordsEl = container.querySelector('#vch-words');
        if (amountEl && wordsEl) {
          amountEl.oninput = () => {
            const val = Number(amountEl.value);
            wordsEl.value = val > 0 && RE.tafqeetKwd ? RE.tafqeetKwd(val) : '';
          };
        }

        const searchEl = container.querySelector('#vch-search');
        if (searchEl) {
          searchEl.oninput = () => {
            searchQuery = searchEl.value;
            paint();
            const again = container.querySelector('#vch-search');
            if (again) {
              again.focus();
              again.setSelectionRange(searchQuery.length, searchQuery.length);
            }
          };
        }

        container.querySelectorAll('[data-vpreview]').forEach((btn) => {
          btn.onclick = () => {
            const v = (RE.storage.getState().vouchers || []).find((x) => x.id === btn.dataset.vpreview);
            if (v && RE.DocumentActions) {
              RE.DocumentActions.openPreview(RE.DocumentActions.buildVoucherDoc(v));
            }
          };
        });

        container.querySelectorAll('[data-vcancel]').forEach((btn) => {
          btn.onclick = () => {
            const v = (RE.storage.getState().vouchers || []).find((x) => x.id === btn.dataset.vcancel);
            if (v) openCancelModal(v);
          };
        });

        const form = container.querySelector('#vch-issue-form');
        if (form) {
          form.onsubmit = async (e) => {
            e.preventDefault();
            if (isSubmitting) return;
            const amount = Number(container.querySelector('#vch-amount').value);
            const partyName = container.querySelector('#vch-party').value.trim();
            const amountWords = (RE.tafqeetKwd && RE.tafqeetKwd(amount)) || container.querySelector('#vch-words').value.trim();

            if (!(amount > 0)) {
              RE.ui.toast('يرجى إدخال مبلغ صحيح أكبر من صفر', 'danger');
              return;
            }
            if (!partyName) {
              RE.ui.toast('يرجى إدخال اسم الطرف الآخر', 'danger');
              return;
            }

            let linkedId = '';
            let linkedLabel = '';
            if (linkedType === 'property') {
              const sel = container.querySelector('#vch-link-prop');
              if (sel && sel.value) {
                linkedId = sel.value;
                linkedLabel = sel.options[sel.selectedIndex]?.dataset?.label || sel.options[sel.selectedIndex]?.text || '';
              }
            } else if (linkedType !== 'none') {
              linkedLabel = container.querySelector('#vch-link-label')?.value.trim() || '';
            }

            const user = RE.auth.getActiveUser();
            const payload = {
              voucher_type: activeTab,
              voucher_date: container.querySelector('#vch-date').value || todayIso(),
              amount,
              amount_words: amountWords,
              party_name: partyName,
              payment_method: paymentMethod,
              cheque_number: container.querySelector('#vch-cheque-no')?.value.trim() || '',
              bank_name: container.querySelector('#vch-bank-name')?.value.trim() || '',
              reference_number: container.querySelector('#vch-ref-no')?.value.trim() || '',
              description: container.querySelector('#vch-desc').value.trim(),
              linked_type: linkedType,
              linked_id: linkedId,
              linked_label: linkedLabel,
              issued_by_name: user?.name || ''
            };

            isSubmitting = true;
            paint();
            try {
              const issued = await RE.sync.issueVoucher(payload);
              RE.ui.toast(`تم إصدار السند رقم ${issued.voucher_number}`, 'success');
              if (RE.DocumentActions) {
                RE.DocumentActions.openPreview(RE.DocumentActions.buildVoucherDoc(issued));
              }
            } catch (err) {
              RE.ui.toast(`تعذر إصدار السند: ${err.message || err}`, 'danger');
            } finally {
              isSubmitting = false;
              paint();
            }
          };
        }
      }

      if (RE.sync && typeof RE.sync.fetchVouchers === 'function') {
        RE.sync.fetchVouchers().then(() => paint()).catch(() => paint());
      } else {
        paint();
      }
    }
  };
})();
