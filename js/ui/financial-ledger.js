(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  const TX_CATEGORIES = {
    income: ['عمولة بيع', 'عمولة تأجير', 'رسوم إدارة أملاك', 'استشارات عقارية', 'إيرادات أخرى'],
    expense: ['مصاريف تسويق وإعلان', 'عمولات وسطاء منصرفة', 'صيانة وتشغيل', 'مصروفات إدارية', 'أخرى'],
    payment: ['دفعة مقدمة / عربون', 'دفعة قسط عقد', 'تسوية مالية', 'دفعة إيجار'],
    tax: ['ضريبة قيمة مضافة', 'رسوم تسجيل عقاري', 'رسوم بلدية / حكومية', 'ضرائب أخرى'],
    fee: ['رسوم توثيق', 'رسوم بنكية / كي نت', 'أتعاب قانونية', 'رسوم إدارية']
  };

  const PAYMENT_METHODS = ['تحويل بنكي', 'شيك', 'نقداً', 'كي نت / رابط دفع', 'أخرى'];

  function getKindMeta(id) {
    return (RE.ACCOUNTING_KINDS || []).find((k) => k.id === id) || { id, label: id, badge: 'badge-neutral', sign: 1 };
  }

  function getTxStatusMeta(id) {
    return (RE.ACCOUNTING_STATUSES || []).find((s) => s.id === id) || { id, label: id, badge: 'badge-neutral' };
  }

  function csvCell(v) {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function downloadCsv(rows, fileName) {
    const csv = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  RE.financialLedger = {
    renderAccountingTab(host, { onRefresh } = {}) {
      const state = RE.storage.getState();
      state.accountingTransactions = Array.isArray(state.accountingTransactions) ? state.accountingTransactions : [];
      const { esc, toast, icon, openModal, closeModal, formatPrice, formatDate } = RE.ui;
      const canView = RE.auth.can('accounting.view') || RE.auth.can('accounting.manage') || RE.auth.can('contracts.view');
      const canManage = RE.auth.can('accounting.manage') || RE.auth.can('contracts.manage');
      const canApprove = RE.auth.can('accounting.approve') || RE.auth.can('contracts.approve');
      const canExport = RE.auth.can('accounting.export') || RE.auth.can('contracts.export');

      if (!canView) {
        host.innerHTML = `<div class="card empty-state">${icon('shield')}<h3>صلاحية مقيدة</h3><p>لا تملك صلاحية الاطلاع على المعاملات المحاسبية.</p></div>`;
        return;
      }

      let filters = { q: '', kind: '', status: '', contractId: '' };

      function openTxModal(editTx = null) {
        const isEdit = Boolean(editTx);
        const contracts = (state.contracts || []).filter((c) => c.status !== 'cancelled');
        const props = (state.properties || []).filter((p) => !p.isDraft);
        const reqs = state.requests || [];
        const staff = (state.users || []).filter((u) => u.active !== false);
        const curKind = editTx?.kind || 'income';

        const modal = openModal({
          title: isEdit ? `تعديل معاملة مالية — <span class="code-chip">${esc(editTx.code)}</span>` : '+ تسجيل معاملة محاسبية جديدة',
          size: 'modal-lg',
          bodyHtml: `
            <form id="tx-form" class="form-grid">
              <div class="field col-4">
                <label>نوع المعاملة <span class="req">*</span></label>
                <select id="tx-kind" class="select">
                  ${(RE.ACCOUNTING_KINDS || []).map((k) => `<option value="${k.id}" ${curKind === k.id ? 'selected' : ''}>${esc(k.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-4">
                <label>التصنيف / البند <span class="req">*</span></label>
                <input id="tx-category" list="tx-cat-list" class="input" value="${esc(editTx?.category || '')}" placeholder="اختر أو اكتب التصنيف" required />
                <datalist id="tx-cat-list">
                  ${(TX_CATEGORIES[curKind] || []).map((c) => `<option value="${esc(c)}"></option>`).join('')}
                </datalist>
              </div>
              <div class="field col-4">
                <label>المبلغ (${esc(state.settings?.currency || 'د.ك')}) <span class="req">*</span></label>
                <input id="tx-amount" type="number" min="0" step="any" class="input" dir="ltr" value="${esc(editTx?.amount ?? '')}" required />
              </div>

              <div class="field col-3">
                <label>الحالة</label>
                <select id="tx-status" class="select">
                  ${(RE.ACCOUNTING_STATUSES || []).map((s) => `<option value="${s.id}" ${(editTx?.status || 'due') === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-3">
                <label>تاريخ المعاملة</label>
                <input id="tx-date" type="date" class="input" dir="ltr" value="${esc((editTx?.txDate || new Date().toISOString().slice(0, 10)).slice(0, 10))}" required />
              </div>
              <div class="field col-3">
                <label>تاريخ الاستحقاق</label>
                <input id="tx-due" type="date" class="input" dir="ltr" value="${esc((editTx?.dueDate || '').slice(0, 10))}" />
              </div>
              <div class="field col-3">
                <label>طريقة الدفع</label>
                <select id="tx-method" class="select">
                  ${PAYMENT_METHODS.map((m) => `<option value="${esc(m)}" ${editTx?.paymentMethod === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}
                </select>
              </div>

              <div class="field col-6">
                <label>العقد / الصفقة المرتبطة</label>
                <select id="tx-contract" class="select">
                  <option value="">— غير مرتبط بعقد —</option>
                  ${contracts.map((c) => `<option value="${esc(c.id)}" ${editTx?.contractId === c.id ? 'selected' : ''}>[${esc(c.code)}] ${esc(c.propertyTitle || '')}</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>العقار المرتبط</label>
                <select id="tx-prop" class="select">
                  <option value="">— غير مرتبط بعقار —</option>
                  ${props.map((p) => `<option value="${esc(p.id)}" ${editTx?.propertyId === p.id ? 'selected' : ''}>[${esc(p.code)}] ${esc(p.typeLabel)} — ${esc(p.area)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-4">
                <label>العميل المرتبط</label>
                <select id="tx-req" class="select">
                  <option value="">— غير مرتبط بعميل —</option>
                  ${reqs.map((r) => `<option value="${esc(r.id)}" ${editTx?.requestId === r.id ? 'selected' : ''}>${esc(r.clientName)} (${esc(r.phone)})</option>`).join('')}
                </select>
              </div>
              <div class="field col-4">
                <label>الموظف / المسؤول</label>
                <select id="tx-staff" class="select">
                  <option value="">— اختر موظفاً —</option>
                  ${staff.map((u) => `<option value="${esc(u.id)}" ${editTx?.staffId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-4">
                <label>رقم المرجع / الإيصال</label>
                <input id="tx-ref" class="input" dir="ltr" value="${esc(editTx?.referenceNo || '')}" placeholder="INV / CHK / REF" />
              </div>

              <div class="field col-12">
                <label>البيان والملاحظات</label>
                <textarea id="tx-notes" class="textarea" style="min-height:64px;">${esc(editTx?.notes || '')}</textarea>
              </div>
            </form>
          `,
          footerHtml: `
            <button type="submit" form="tx-form" id="tx-save" class="btn btn-primary">${isEdit ? 'حفظ التعديلات' : 'حفظ المعاملة'}</button>
            <button type="button" id="tx-cancel" class="btn btn-outline">إلغاء</button>
          `
        });

        modal.querySelector('#tx-kind').onchange = (e) => {
          const dl = modal.querySelector('#tx-cat-list');
          dl.innerHTML = (TX_CATEGORIES[e.target.value] || []).map((c) => `<option value="${esc(c)}"></option>`).join('');
        };
        modal.querySelector('#tx-contract').onchange = (e) => {
          const cnt = contracts.find((c) => c.id === e.target.value);
          if (cnt) {
            if (cnt.propertyId) modal.querySelector('#tx-prop').value = cnt.propertyId;
            if (cnt.requestId) modal.querySelector('#tx-req').value = cnt.requestId;
            if (cnt.marketerId) modal.querySelector('#tx-staff').value = cnt.marketerId;
          }
        };
        modal.querySelector('#tx-cancel').onclick = closeModal;

        modal.querySelector('#tx-form').onsubmit = async (e) => {
          e.preventDefault();
          const amount = Number(modal.querySelector('#tx-amount').value);
          const category = modal.querySelector('#tx-category').value.trim();
          if (!category) return toast('يرجى إدخال تصنيف المعاملة', 'warning');
          if (!Number.isFinite(amount) || amount <= 0) return toast('يرجى إدخال مبلغ صحيح أكبر من صفر', 'warning');

          const activeUser = RE.auth.getActiveUser();
          const nowIso = new Date().toISOString();
          const statusVal = modal.querySelector('#tx-status').value;
          const saveBtn = modal.querySelector('#tx-save');
          saveBtn.disabled = true;
          try {
            let code = editTx?.code || '';
            if (!code || (statusVal !== 'draft' && code.startsWith('DRAFT-'))) {
              code = statusVal === 'draft'
                ? `DRAFT-${Date.now().toString(36).toUpperCase().slice(-5)}`
                : (RE.cloud?.isReady?.() ? await RE.cloud.allocateServerTxCode('TX') : RE.numbering.allocateNextTxCode('TX'));
            }
            const trail = Array.isArray(editTx?.auditTrail) ? [...editTx.auditTrail] : [];
            trail.unshift({
              at: nowIso,
              by: activeUser?.name || 'مستخدم',
              action: isEdit ? 'تعديل معاملة مالية' : 'إنشاء معاملة مالية'
            });
            const rec = {
              ...(editTx || {}),
              id: editTx?.id || RE.storage.uid('tx'),
              code,
              kind: modal.querySelector('#tx-kind').value,
              category,
              amount: Math.round(amount * 100) / 100,
              status: statusVal,
              txDate: modal.querySelector('#tx-date').value || nowIso.slice(0, 10),
              dueDate: modal.querySelector('#tx-due').value || '',
              paymentMethod: modal.querySelector('#tx-method').value,
              contractId: modal.querySelector('#tx-contract').value,
              propertyId: modal.querySelector('#tx-prop').value,
              requestId: modal.querySelector('#tx-req').value,
              staffId: modal.querySelector('#tx-staff').value,
              referenceNo: modal.querySelector('#tx-ref').value.trim(),
              notes: modal.querySelector('#tx-notes').value.trim(),
              enteredByName: editTx?.enteredByName || activeUser?.name || 'مستخدم',
              updatedByName: activeUser?.name || 'مستخدم',
              auditTrail: trail,
              createdAt: editTx?.createdAt || nowIso,
              updatedAt: nowIso
            };
            if (isEdit) {
              const idx = state.accountingTransactions.findIndex((x) => x.id === rec.id);
              if (idx >= 0) state.accountingTransactions[idx] = rec;
            } else {
              state.accountingTransactions.unshift(rec);
            }
            RE.storage.commit();
            closeModal();
            toast(isEdit ? `تم تحديث المعاملة [${rec.code}]` : `تم تسجيل المعاملة [${rec.code}]`, 'success');
            paint();
            if (onRefresh) onRefresh();
          } finally {
            saveBtn.disabled = false;
          }
        };
      }

      function paint() {
        const all = state.accountingTransactions || [];
        const q = filters.q.trim().toLowerCase();
        const list = all.filter((t) => {
          if (filters.kind && t.kind !== filters.kind) return false;
          if (filters.status && t.status !== filters.status) return false;
          if (q && !`${t.code} ${t.category} ${t.referenceNo} ${t.notes}`.toLowerCase().includes(q)) return false;
          return true;
        });

        const valid = all.filter((t) => t.status !== 'draft' && t.status !== 'cancelled');
        const totalIn = valid.filter((t) => t.kind === 'income' || t.kind === 'payment').reduce((s, t) => s + Number(t.amount || 0), 0);
        const totalOut = valid.filter((t) => t.kind === 'expense' || t.kind === 'tax' || t.kind === 'fee').reduce((s, t) => s + Number(t.amount || 0), 0);
        const dueAmt = valid.filter((t) => t.status === 'due' || t.status === 'under_review').reduce((s, t) => s + Number(t.amount || 0), 0);

        host.innerHTML = `
          <div class="grid grid-4" style="margin-bottom:16px;">
            <div class="kpi-card success"><div><div class="kpi-label">إجمالي الإيرادات والدفعات</div><div class="kpi-value" style="font-size:19px;">${esc(formatPrice(totalIn))}</div></div></div>
            <div class="kpi-card"><div><div class="kpi-label">المصروفات والضرائب والرسوم</div><div class="kpi-value" style="font-size:19px;">${esc(formatPrice(totalOut))}</div></div></div>
            <div class="kpi-card accent"><div><div class="kpi-label">صافي الحركة المحاسبية</div><div class="kpi-value" style="font-size:19px;">${esc(formatPrice(totalIn - totalOut))}</div></div></div>
            <div class="kpi-card info"><div><div class="kpi-label">مبالغ مستحقة / قيد المراجعة</div><div class="kpi-value" style="font-size:19px;">${esc(formatPrice(dueAmt))}</div></div></div>
          </div>

          <div class="toolbar">
            <div class="toolbar-filters">
              <input id="tx-search" class="input" type="search" placeholder="بحث برقم القيد، التصنيف، المرجع..." value="${esc(filters.q)}" style="min-width:220px;" />
              <select id="tx-f-kind" class="select">
                <option value="">كل الأنواع</option>
                ${(RE.ACCOUNTING_KINDS || []).map((k) => `<option value="${k.id}" ${filters.kind === k.id ? 'selected' : ''}>${esc(k.label)}</option>`).join('')}
              </select>
              <select id="tx-f-status" class="select">
                <option value="">كل الحالات</option>
                ${(RE.ACCOUNTING_STATUSES || []).map((s) => `<option value="${s.id}" ${filters.status === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
              </select>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${canExport ? `<button id="tx-export-csv" class="btn btn-outline btn-sm">⬇️ تصدير CSV</button>` : ''}
              ${canManage ? `<button id="tx-add-btn" class="btn btn-primary btn-sm">+ تسجيل معاملة مالية</button>` : ''}
            </div>
          </div>

          ${list.length ? `
            <div class="card"><div class="table-wrap"><table class="table">
              <thead><tr><th>المرجع</th><th>النوع</th><th>التصنيف</th><th>المبلغ</th><th>التاريخ / الاستحقاق</th><th>الربط</th><th>الحالة والتدقيق</th><th>إجراءات</th></tr></thead>
              <tbody>
                ${list.map((t) => {
                  const km = getKindMeta(t.kind);
                  const sm = getTxStatusMeta(t.status);
                  const cnt = t.contractId ? (state.contracts || []).find((c) => c.id === t.contractId) : null;
                  const prop = t.propertyId ? (state.properties || []).find((p) => p.id === t.propertyId) : null;
                  return `<tr>
                    <td><span class="code-chip">${esc(t.code)}</span>${t.referenceNo ? `<div style="font-size:11px;color:var(--text-muted);" dir="ltr">${esc(t.referenceNo)}</div>` : ''}</td>
                    <td><span class="badge ${km.badge}">${esc(km.label)}</span></td>
                    <td><strong>${esc(t.category)}</strong>${t.notes ? `<div style="font-size:11.5px;color:var(--text-secondary);">${esc(t.notes.slice(0, 60))}</div>` : ''}</td>
                    <td><strong style="color:${km.sign > 0 ? '#15803d' : '#b91c1c'};">${esc(formatPrice(t.amount))}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(t.paymentMethod || '')}</div></td>
                    <td><div>${esc(formatDate(t.txDate))}</div>${t.dueDate ? `<div style="font-size:11px;color:#b45309;">استحقاق: ${esc(t.dueDate)}</div>` : ''}</td>
                    <td style="font-size:12px;">${cnt ? `عقد: <strong>${esc(cnt.code)}</strong><br/>` : ''}${prop ? `عقار: <strong>${esc(prop.code)}</strong>` : (!cnt ? '—' : '')}</td>
                    <td>
                      <span class="badge ${sm.badge}">${esc(sm.label)}</span>
                      <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${esc(t.updatedByName || t.enteredByName || '')}${t.approvedByName ? ` • اعتمدها: ${esc(t.approvedByName)}` : ''}</div>
                    </td>
                    <td style="white-space:nowrap;">
                      ${canApprove && (t.status === 'under_review' || t.status === 'due') ? `<button type="button" class="btn btn-primary btn-sm" data-tx-approve="${esc(t.id)}" title="اعتماد ودفع">✓ اعتماد</button>` : ''}
                      ${canManage ? `<button type="button" class="btn btn-outline btn-sm" data-tx-edit="${esc(t.id)}">${icon('edit')}</button>` : ''}
                      ${canManage ? `<button type="button" class="btn btn-danger btn-sm" data-tx-del="${esc(t.id)}">${icon('trash')}</button>` : ''}
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table></div></div>
          ` : `<div class="card empty-state"><h3>لا توجد معاملات محاسبية مطابقة</h3><p>سجّل الإيرادات والمصروفات والدفعات والضرائب والرسوم واربطها بالعقود والعقارات.</p></div>`}
        `;

        const sIn = host.querySelector('#tx-search');
        sIn.oninput = (e) => { filters.q = e.target.value; paint(); const f = host.querySelector('#tx-search'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } };
        host.querySelector('#tx-f-kind').onchange = (e) => { filters.kind = e.target.value; paint(); };
        host.querySelector('#tx-f-status').onchange = (e) => { filters.status = e.target.value; paint(); };
        const addBtn = host.querySelector('#tx-add-btn');
        if (addBtn) addBtn.onclick = () => openTxModal(null);
        const expBtn = host.querySelector('#tx-export-csv');
        if (expBtn) expBtn.onclick = () => {
          const rows = [['المرجع', 'النوع', 'التصنيف', 'المبلغ', 'الحالة', 'التاريخ', 'الاستحقاق', 'طريقة الدفع', 'العقد', 'ملاحظات']];
          list.forEach((t) => {
            const cnt = t.contractId ? (state.contracts || []).find((c) => c.id === t.contractId)?.code || '' : '';
            rows.push([t.code, getKindMeta(t.kind).label, t.category, t.amount, getTxStatusMeta(t.status).label, t.txDate, t.dueDate || '', t.paymentMethod || '', cnt, t.notes || '']);
          });
          downloadCsv(rows, `المعاملات-المحاسبية-${new Date().toISOString().slice(0, 10)}.csv`);
          toast('تم تصدير المعاملات المحاسبية (CSV)', 'success');
        };
        host.querySelectorAll('[data-tx-approve]').forEach((b) => {
          b.onclick = () => {
            const tx = all.find((x) => x.id === b.dataset.txApprove);
            if (!tx) return;
            const u = RE.auth.getActiveUser();
            const nowIso = new Date().toISOString();
            tx.status = 'paid';
            tx.approvedByName = u?.name || 'المدير';
            tx.approvedAt = nowIso;
            tx.updatedAt = nowIso;
            tx.auditTrail = Array.isArray(tx.auditTrail) ? tx.auditTrail : [];
            tx.auditTrail.unshift({ at: nowIso, by: tx.approvedByName, action: 'اعتماد وسداد المعاملة' });
            RE.storage.commit();
            toast(`تم اعتماد المعاملة [${tx.code}]`, 'success');
            paint();
          };
        });
        host.querySelectorAll('[data-tx-edit]').forEach((b) => {
          b.onclick = () => { const tx = all.find((x) => x.id === b.dataset.txEdit); if (tx) openTxModal(tx); };
        });
        host.querySelectorAll('[data-tx-del]').forEach((b) => {
          b.onclick = () => {
            const tx = all.find((x) => x.id === b.dataset.txDel);
            if (!tx || !global.confirm(`حذف المعاملة [${tx.code}]؟`)) return;
            state.accountingTransactions = all.filter((x) => x.id !== tx.id);
            RE.storage.commit();
            toast('تم حذف المعاملة', 'info');
            paint();
          };
        });
      }

      paint();
    },

    renderCommissionsTab(host, { openPaymentsModal } = {}) {
      const state = RE.storage.getState();
      const { esc, formatPrice, formatDate, icon } = RE.ui;
      if (!RE.auth.can('commissions.view') && !RE.auth.can('contracts.view')) {
        host.innerHTML = `<div class="card empty-state">${icon('shield')}<h3>صلاحية مقيدة</h3><p>لا تملك صلاحية عرض العمولات.</p></div>`;
        return;
      }
      const canManage = RE.auth.can('commissions.manage') || RE.auth.can('contracts.manage');
      const contracts = (state.contracts || []).filter((c) => c.status !== 'draft' && c.status !== 'cancelled');
      const totalGross = contracts.reduce((s, c) => s + Number(c.grossCommission || 0), 0);
      const totalCollected = contracts.reduce((s, c) => s + Number(c.collectedAmount || 0), 0);
      const totalRemaining = Math.max(0, totalGross - totalCollected);

      host.innerHTML = `
        <div class="grid grid-3" style="margin-bottom:16px;">
          <div class="kpi-card"><div><div class="kpi-label">إجمالي العمولات المستحقة</div><div class="kpi-value" style="font-size:20px;">${esc(formatPrice(totalGross))}</div></div></div>
          <div class="kpi-card success"><div><div class="kpi-label">المحصّل فعلياً</div><div class="kpi-value" style="font-size:20px;">${esc(formatPrice(totalCollected))}</div></div></div>
          <div class="kpi-card accent"><div><div class="kpi-label">المتبقي غير المحصّل</div><div class="kpi-value" style="font-size:20px;">${esc(formatPrice(totalRemaining))}</div></div></div>
        </div>
        <div class="card"><div class="table-wrap"><table class="table">
          <thead><tr><th>العقد / العقار</th><th>المسوق / الوسيط</th><th>إجمالي العمولة</th><th>حصة المكتب</th><th>حصة الوسيط/المسوق</th><th>المحصّل</th><th>المتبقي / الاستحقاق</th><th>إجراء</th></tr></thead>
          <tbody>
            ${contracts.length ? contracts.map((c) => {
              const rem = Math.max(0, Number(c.grossCommission || 0) - Number(c.collectedAmount || 0));
              const lastPay = (c.payments || []).slice(-1)[0];
              return `<tr>
                <td><span class="code-chip">${esc(c.code)}</span><div style="font-size:12px;font-weight:700;">${esc(c.propertyTitle || '—')}</div></td>
                <td style="font-size:12.5px;">${esc(c.marketerName || '—')}${c.partnerName ? `<div style="color:var(--text-muted);">${esc(c.partnerName)}</div>` : ''}</td>
                <td><strong>${esc(formatPrice(c.grossCommission))}</strong></td>
                <td><strong>${esc(formatPrice(c.officeNetShare))}</strong></td>
                <td>${esc(formatPrice(Number(c.marketerShare || 0) + Number(c.partnerShare || 0)))}</td>
                <td><strong style="color:#15803d;">${esc(formatPrice(c.collectedAmount))}</strong>${lastPay ? `<div style="font-size:11px;color:var(--text-muted);">آخر قبض: ${esc(lastPay.date)}</div>` : ''}</td>
                <td><strong style="color:${rem > 0 ? '#b91c1c' : '#15803d'};">${esc(formatPrice(rem))}</strong>${c.nextPaymentDue && rem > 0 ? `<div style="font-size:11px;color:#b45309;">استحقاق: ${esc(c.nextPaymentDue)}</div>` : ''}</td>
                <td>${canManage && openPaymentsModal ? `<button type="button" class="btn btn-primary btn-sm" data-comm-pay="${esc(c.id)}">💰 الدفعات والسندات</button>` : '—'}</td>
              </tr>`;
            }).join('') : `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);">لا توجد عمولات مسجلة بعد.</td></tr>`}
          </tbody>
        </table></div></div>
      `;
      host.querySelectorAll('[data-comm-pay]').forEach((b) => {
        b.onclick = () => openPaymentsModal(b.dataset.commPay);
      });
      void formatDate;
    },

    renderFinancialReportsTab(host) {
      const state = RE.storage.getState();
      const { esc, formatPrice, toast, icon } = RE.ui;
      if (!RE.auth.can('accounting.view') && !RE.auth.can('contracts.view')) {
        host.innerHTML = `<div class="card empty-state">${icon('shield')}<h3>صلاحية مقيدة</h3><p>لا تملك صلاحية عرض التقارير المالية.</p></div>`;
        return;
      }
      const contracts = (state.contracts || []).filter((c) => c.status !== 'draft' && c.status !== 'cancelled');
      const txs = (state.accountingTransactions || []).filter((t) => t.status !== 'draft' && t.status !== 'cancelled');
      const commCollected = contracts.reduce((s, c) => s + Number(c.collectedAmount || 0), 0);
      const commDue = contracts.reduce((s, c) => s + Math.max(0, Number(c.grossCommission || 0) - Number(c.collectedAmount || 0)), 0);
      const txIncome = txs.filter((t) => t.kind === 'income' || t.kind === 'payment').reduce((s, t) => s + Number(t.amount || 0), 0);
      const txExpenses = txs.filter((t) => t.kind === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
      const txTaxes = txs.filter((t) => t.kind === 'tax' || t.kind === 'fee').reduce((s, t) => s + Number(t.amount || 0), 0);
      const netPosition = commCollected + txIncome - txExpenses - txTaxes;

      host.innerHTML = `
        <div class="card" style="margin-bottom:16px;">
          <div class="card-header">
            <h3 class="card-title">📈 التقرير المالي الموحّد</h3>
            <button type="button" id="fin-rep-csv" class="btn btn-outline btn-sm">⬇️ تصدير التقرير (CSV)</button>
          </div>
          <div class="card-body">
            <div class="grid grid-3" style="gap:12px;">
              <div class="comm-stat-item"><span>العمولات المحصّلة من العقود</span><strong style="color:#15803d;">${esc(formatPrice(commCollected))}</strong></div>
              <div class="comm-stat-item"><span>الإيرادات والدفعات المحاسبية</span><strong style="color:#15803d;">${esc(formatPrice(txIncome))}</strong></div>
              <div class="comm-stat-item"><span>المصروفات التشغيلية</span><strong style="color:#b91c1c;">${esc(formatPrice(txExpenses))}</strong></div>
              <div class="comm-stat-item"><span>الضرائب والرسوم</span><strong style="color:#b45309;">${esc(formatPrice(txTaxes))}</strong></div>
              <div class="comm-stat-item"><span>عمولات متبقية للتحصيل</span><strong>${esc(formatPrice(commDue))}</strong></div>
              <div class="comm-stat-item highlight"><span>صافي التدفق المالي</span><strong>${esc(formatPrice(netPosition))}</strong></div>
            </div>
          </div>
        </div>
      `;
      host.querySelector('#fin-rep-csv').onclick = () => {
        downloadCsv([
          ['البند', 'المبلغ'],
          ['العمولات المحصلة من العقود', commCollected],
          ['الإيرادات والدفعات المحاسبية', txIncome],
          ['المصروفات التشغيلية', -txExpenses],
          ['الضرائب والرسوم', -txTaxes],
          ['عمولات متبقية للتحصيل', commDue],
          ['صافي التدفق المالي', netPosition]
        ], `التقرير-المالي-الموحد-${new Date().toISOString().slice(0, 10)}.csv`);
        toast('تم تصدير التقرير المالي الموحّد', 'success');
      };
    }
  };
})(window);
