(function () {
  const RE = (window.RE = window.RE || {});

  function esc(val) {
    if (RE.ui && typeof RE.ui.escapeHtml === 'function') {
      return RE.ui.escapeHtml(val);
    }
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSettings() {
    return (RE.storage && RE.storage.getSettings && RE.storage.getSettings()) || RE.DEFAULT_SETTINGS || {};
  }

  function formatDateDisplay(d) {
    if (!d) return new Date().toLocaleDateString('ar-KW', { year: 'numeric', month: '2-digit', day: '2-digit' });
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString('ar-KW', { year: 'numeric', month: '2-digit', day: '2-digit' });
  }

  function renderHeader(settings, docMeta = {}) {
    const logo = settings.logoDataUrl
      ? `<img class="doc-a4-logo" src="${esc(settings.logoDataUrl)}" alt="شعار المكتب" />`
      : '';
    const subParts = [
      settings.address ? `العنوان: ${esc(settings.address)}` : '',
      settings.phone ? `هاتف: ${esc(settings.phone)}` : '',
      settings.email ? `البريد: ${esc(settings.email)}` : '',
      settings.licenseNumber ? `رقم الترخيص: ${esc(settings.licenseNumber)}` : ''
    ].filter(Boolean);

    return `
      <header class="doc-a4-header">
        <div class="doc-a4-brand">
          ${logo}
          <div>
            <h1 class="doc-a4-company-name">${esc(settings.companyName || 'فيلا العقارية')}</h1>
            <div class="doc-a4-company-sub">${subParts.join(' &nbsp;|&nbsp; ')}</div>
          </div>
        </div>
        <div class="doc-a4-meta">
          ${docMeta.docNumber ? `<div><strong>المرجع:</strong> ${esc(docMeta.docNumber)}</div>` : ''}
          <div><strong>التاريخ:</strong> ${esc(docMeta.dateText || formatDateDisplay())}</div>
          ${docMeta.extra ? `<div>${esc(docMeta.extra)}</div>` : ''}
        </div>
      </header>
    `;
  }

  function renderFooter(settings, pageIndex, totalPages) {
    const name = esc(settings.companyName || 'فيلا العقارية');
    const license = settings.licenseNumber ? ` — ترخيص رقم ${esc(settings.licenseNumber)}` : '';
    return `
      <footer class="doc-a4-footer">
        <div>${name}${license}</div>
        <div>صفحة ${pageIndex} من ${totalPages}</div>
      </footer>
    `;
  }

  function buildA4PagesHtml(docSpec) {
    const settings = getSettings();
    const pages = Array.isArray(docSpec.pages) && docSpec.pages.length
      ? docSpec.pages
      : [{ bodyHtml: docSpec.bodyHtml || '', watermark: docSpec.watermark || '' }];
    const total = pages.length;

    return pages.map((page, idx) => {
      const pageNum = idx + 1;
      const badgeHtml = docSpec.badgeText
        ? `<span class="doc-a4-badge ${docSpec.isCancelled ? 'is-cancelled' : ''}">${esc(docSpec.badgeText)}</span>`
        : '';
      const watermarkHtml = (page.watermark || docSpec.watermark)
        ? `<div class="doc-cancelled-watermark">${esc(page.watermark || docSpec.watermark)}</div>`
        : '';

      return `
        <article class="doc-a4-page" data-page="${pageNum}">
          ${watermarkHtml}
          <div>
            ${renderHeader(settings, docSpec.meta || {})}
            <div class="doc-a4-title-band">
              <h2 class="doc-a4-title">${esc(docSpec.title || 'مستند رسمي')}</h2>
              ${badgeHtml}
            </div>
            <div class="doc-a4-body">
              ${page.bodyHtml || ''}
            </div>
          </div>
          ${renderFooter(settings, pageNum, total)}
        </article>
      `;
    }).join('');
  }

  async function downloadPagesAsPdf(containerEl, fileName) {
    const safeName = String(fileName || 'document.pdf').replace(/[\\/:*?"<>|]/g, '-');
    if (typeof window.html2canvas !== 'function' || !window.jspdf || !window.jspdf.jsPDF) {
      RE.ui.toast('مكتبة إنشاء PDF غير متوفرة حالياً، جاري فتح الطباعة.', 'warning');
      window.print();
      return;
    }

    const pages = Array.from(containerEl.querySelectorAll('.doc-a4-page'));
    if (!pages.length) return;

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidthMm = 210;
    const pageHeightMm = 297;

    for (let i = 0; i < pages.length; i += 1) {
      const canvas = await window.html2canvas(pages[i], {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false
      });
      const imgData = canvas.toDataURL('image/png');
      const imgHeightMm = (canvas.height * pageWidthMm) / canvas.width;
      if (i > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(imgData, 'PNG', 0, 0, pageWidthMm, Math.min(imgHeightMm, pageHeightMm), undefined, 'FAST');
    }

    pdf.save(safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`);
    RE.ui.toast(`تم تنزيل الملف: ${safeName}`, 'success');
  }

  function printPages(pagesHtml) {
    const printRoot = document.getElementById('print-a4-root');
    if (!printRoot) {
      window.print();
      return;
    }
    printRoot.innerHTML = pagesHtml;
    setTimeout(() => {
      window.print();
    }, 120);
  }

  function openPreview(docSpec, options = {}) {
    if (!docSpec) return;
    const pagesHtml = buildA4PagesHtml(docSpec);
    const fileName = docSpec.fileName || 'document.pdf';

    const content = `
      <div class="doc-preview-shell">
        <div class="doc-preview-toolbar">
          <div style="font-weight:700;color:var(--navy)">معاينة A4 — ${esc(docSpec.title || 'مستند')}</div>
          <div class="doc-actions-bar">
            <button type="button" class="btn btn-primary btn-sm" id="doc-preview-print-btn">طباعة</button>
            <button type="button" class="btn btn-accent btn-sm" id="doc-preview-pdf-btn">تنزيل PDF</button>
          </div>
        </div>
        <div class="doc-preview-stage" id="doc-preview-stage">
          ${pagesHtml}
        </div>
      </div>
    `;

    RE.ui.openModal({
      title: `معاينة المستند: ${docSpec.title || ''}`,
      content,
      size: 'xl',
      onMount: (modalBody) => {
        const stage = modalBody.querySelector('#doc-preview-stage');
        const printBtn = modalBody.querySelector('#doc-preview-print-btn');
        const pdfBtn = modalBody.querySelector('#doc-preview-pdf-btn');

        if (printBtn) {
          printBtn.addEventListener('click', () => {
            printPages(pagesHtml);
          });
        }
        if (pdfBtn) {
          pdfBtn.addEventListener('click', async () => {
            pdfBtn.disabled = true;
            const prevText = pdfBtn.textContent;
            pdfBtn.textContent = 'جاري التصدير...';
            try {
              await downloadPagesAsPdf(stage, fileName);
            } catch (err) {
              RE.ui.toast(`تعذر تصدير PDF: ${err.message || err}`, 'danger');
            } finally {
              pdfBtn.disabled = false;
              pdfBtn.textContent = prevText;
            }
          });
        }

        if (options.initialMode === 'print') {
          // User explicitly clicked "طباعة" — still opens preview first without auto-printing
        }
      }
    });
  }

  function renderButtons(opts = {}) {
    const cls = opts.className ? ` ${esc(opts.className)}` : '';
    const printLabel = esc(opts.labelPrint || 'طباعة');
    const pdfLabel = esc(opts.labelPdf || 'تنزيل PDF');
    return `
      <div class="doc-actions-bar${cls}" data-doc-actions>
        <button type="button" class="btn btn-outline btn-sm" data-doc-action="print">${printLabel}</button>
        <button type="button" class="btn btn-accent btn-sm" data-doc-action="pdf">${pdfLabel}</button>
      </div>
    `;
  }

  function bind(rootEl, buildDocFn) {
    if (!rootEl || typeof buildDocFn !== 'function') return;
    rootEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-doc-action]');
      if (!btn) return;
      e.preventDefault();
      const mode = btn.getAttribute('data-doc-action') || 'pdf';
      const spec = buildDocFn(btn, mode);
      if (!spec) return;
      openPreview(spec, { initialMode: mode });
    });
  }

  // ---------- Built-in Document Builders ----------
  function buildVoucherDoc(v) {
    const isReceipt = v.voucher_type === 'receipt' || v.voucherType === 'receipt';
    const num = v.voucher_number || v.voucherNumber || '—';
    const isCancelled = (v.status || 'issued') === 'cancelled';
    const typeTitle = isReceipt ? 'سند قبض' : 'سند صرف';
    const partyLabel = isReceipt ? 'استلمنا من السيد / السادة' : 'صرفنا إلى السيد / السادة';
    const methodMap = { cash: 'نقداً', cheque: 'شيك', bank_transfer: 'تحويل بنكي' };
    const method = v.payment_method || v.paymentMethod || 'cash';
    const methodText = methodMap[method] || method;
    const amountVal = Number(v.amount || 0);
    const amountFmt = RE.formatKwd ? RE.formatKwd(amountVal, 3) : `${amountVal.toFixed(3)} د.ك`;
    const words = v.amount_words || v.amountWords || (RE.tafqeetKwd ? RE.tafqeetKwd(amountVal) : '');
    const vDate = v.voucher_date || v.voucherDate || '';
    const linkedLabel = v.linked_label || v.linkedLabel || '';

    let extraMethodRows = '';
    if (method === 'cheque') {
      extraMethodRows = `
        <div class="doc-kv-item"><span class="doc-kv-label">رقم الشيك:</span><span class="doc-kv-val">${esc(v.cheque_number || v.chequeNumber || '—')}</span></div>
        <div class="doc-kv-item"><span class="doc-kv-label">اسم البنك:</span><span class="doc-kv-val">${esc(v.bank_name || v.bankName || '—')}</span></div>
      `;
    } else if (method === 'bank_transfer') {
      extraMethodRows = `
        <div class="doc-kv-item"><span class="doc-kv-label">رقم المرجع البنكي:</span><span class="doc-kv-val">${esc(v.reference_number || v.referenceNumber || '—')}</span></div>
      `;
    }

    const cancelBanner = isCancelled
      ? `
        <div class="doc-section-card" style="border-color:#ef4444;background:#fef2f2;">
          <h3 class="doc-section-heading" style="color:#b91c1c;">بيانات الإلغاء</h3>
          <div class="doc-kv-grid">
            <div class="doc-kv-item"><span class="doc-kv-label">الحالة:</span><span class="doc-kv-val" style="color:#b91c1c;">ملغي</span></div>
            <div class="doc-kv-item"><span class="doc-kv-label">تاريخ الإلغاء:</span><span class="doc-kv-val">${esc(formatDateDisplay(v.cancelled_at || v.cancelledAt))}</span></div>
            <div class="doc-kv-item" style="grid-column:span 2;"><span class="doc-kv-label">سبب الإلغاء:</span><span class="doc-kv-val">${esc(v.cancel_reason || v.cancelReason || '—')}</span></div>
          </div>
        </div>
      `
      : '';

    const bodyHtml = `
      <div class="doc-section-card" style="background:#f8fafc;">
        <div class="doc-kv-grid">
          <div class="doc-kv-item"><span class="doc-kv-label">رقم السند:</span><span class="doc-kv-val">${esc(num)}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">التاريخ:</span><span class="doc-kv-val">${esc(vDate)}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">المبلغ بالأرقام:</span><span class="doc-kv-val" style="font-size:15px;color:#0f2942;">${esc(amountFmt)}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">طريقة الدفع:</span><span class="doc-kv-val">${esc(methodText)}</span></div>
          <div class="doc-kv-item" style="grid-column:span 2;"><span class="doc-kv-label">المبلغ كتابةً:</span><span class="doc-kv-val">${esc(words)}</span></div>
        </div>
      </div>

      <div class="doc-section-card">
        <h3 class="doc-section-heading">تفاصيل السند</h3>
        <div class="doc-kv-grid">
          <div class="doc-kv-item" style="grid-column:span 2;"><span class="doc-kv-label">${esc(partyLabel)}:</span><span class="doc-kv-val">${esc(v.party_name || v.partyName || '—')}</span></div>
          ${extraMethodRows}
          ${linkedLabel ? `<div class="doc-kv-item" style="grid-column:span 2;"><span class="doc-kv-label">مرتبط بـ:</span><span class="doc-kv-val">${esc(linkedLabel)}</span></div>` : ''}
          <div class="doc-kv-item" style="grid-column:span 2;"><span class="doc-kv-label">البيان / الوصف:</span><span class="doc-kv-val">${esc(v.description || '—')}</span></div>
        </div>
      </div>

      ${cancelBanner}

      <div class="doc-signatures-grid">
        <div class="doc-signature-box">توقيع المستلم</div>
        <div class="doc-signature-box">توقيع المحاسب / الموظف</div>
        <div class="doc-signature-box">اعتماد الإدارة</div>
        <div class="doc-signature-box">ختم المكتب</div>
      </div>
    `;

    const filePrefix = isReceipt ? 'سند-قبض' : 'سند-صرف';
    return {
      title: `${typeTitle} رقم ${num}`,
      badgeText: isCancelled ? 'ملغي' : 'معتمد',
      isCancelled,
      watermark: isCancelled ? 'سند ملغي' : '',
      fileName: `${filePrefix}-${num}.pdf`,
      meta: { docNumber: num, dateText: vDate },
      bodyHtml
    };
  }

  function buildPropertyDoc(p) {
    const plotNo = p.plotNo || p.plot_no || p.plotNumber || p.code || 'بدون-رقم';
    const purposeMap = { sale: 'بيع', rent: 'إيجار', exchange: 'بدل' };
    const catMap = { house: 'منزل', plot: 'قسيمة' };
    const sourceMap = { direct: 'مباشر', indirect: 'غير مباشر', broker: 'مسوق عقاري' };
    const rentUnitMap = { floor: 'دور', apartment: 'شقة', building: 'مبنى', chalet: 'شاليه' };
    const purposeText = purposeMap[p.purpose] || p.purpose || '—';
    const catText = catMap[p.propertyCategory || p.property_category] || p.typeLabel || '—';
    const srcType = (p.source && p.source.type) || p.sourceType || '';
    const priceText = RE.formatOfferPrice ? RE.formatOfferPrice(p) : `${Number(p.price || 0).toLocaleString('en-US')} د.ك`;

    const labelMap = {
      floorNumber: 'رقم الدور', rooms: 'عدد الغرف', bathrooms: 'عدد الحمامات',
      livingRoom: 'الصالة', kitchen: 'المطبخ', maidRoom: 'غرفة خادمة',
      elevator: 'المصعد', parking: 'المواقف', monthlyRent: 'الإيجار (د.ك)',
      size: 'المساحة (م²)', floorsCount: 'عدد الأدوار', apartmentsCount: 'عدد الشقق',
      locationRow: 'الموقع / الصف', pool: 'حمام سباحة', rentPeriod: 'نوع الإيجار',
      floors: 'عدد الأدوار', position: 'الموقع', basement: 'السرداب', price: 'السعر المطلوب (د.ك)'
    };

    let opSpecsHtml = '';
    const specs = p.specs || {};
    if (p.purpose === 'rent') {
      const rs = specs.rentSpecs || {};
      const rows = Object.entries(rs).filter(([, val]) => val !== '' && val != null);
      opSpecsHtml = `
        <div class="doc-section-card">
          <h3 class="doc-section-heading">مواصفات الإيجار (${esc(rentUnitMap[p.rentUnitType || specs.rentUnitType] || '—')})</h3>
          <div class="doc-kv-grid">
            ${rows.map(([k, v]) => `<div class="doc-kv-item"><span class="doc-kv-label">${esc(labelMap[k] || k)}:</span><span class="doc-kv-val">${esc(v)}</span></div>`).join('')}
          </div>
        </div>
      `;
    } else if (p.purpose === 'sale') {
      const ss = (p.propertyCategory === 'plot') ? (specs.salePlotSpecs || {}) : (specs.saleHouseSpecs || {});
      const rows = Object.entries(ss).filter(([, val]) => val !== '' && val != null);
      if (rows.length) {
        opSpecsHtml = `
          <div class="doc-section-card">
            <h3 class="doc-section-heading">مواصفات البيع</h3>
            <div class="doc-kv-grid">
              ${rows.map(([k, v]) => `<div class="doc-kv-item"><span class="doc-kv-label">${esc(labelMap[k] || k)}:</span><span class="doc-kv-val">${esc(v)}</span></div>`).join('')}
            </div>
          </div>
        `;
      }
    } else if (p.purpose === 'exchange') {
      const off = p.exchangeOfferedSpecs || {};
      const tgt = p.exchangeTargetSpecs || {};
      opSpecsHtml = `
        <div class="doc-section-card">
          <h3 class="doc-section-heading">العقار المعروض للبدل</h3>
          <div class="doc-kv-grid">
            <div class="doc-kv-item"><span class="doc-kv-label">النوع:</span><span class="doc-kv-val">${esc(catMap[off.category] || '—')}</span></div>
            <div class="doc-kv-item"><span class="doc-kv-label">الموقع:</span><span class="doc-kv-val">${esc(off.governorate || p.governorate || '—')} — ${esc(off.area || p.area || '—')}</span></div>
            <div class="doc-kv-item"><span class="doc-kv-label">المساحة:</span><span class="doc-kv-val">${off.size ? `${esc(off.size)} م²` : '—'}</span></div>
            <div class="doc-kv-item"><span class="doc-kv-label">القيمة التقديرية:</span><span class="doc-kv-val">${off.estimatedPrice ? `${Number(off.estimatedPrice).toLocaleString('en-US')} د.ك` : '—'}</span></div>
            ${off.summary ? `<div class="doc-kv-item" style="grid-column:span 2;"><span class="doc-kv-label">مواصفات:</span><span class="doc-kv-val">${esc(off.summary)}</span></div>` : ''}
          </div>
        </div>
        <div class="doc-section-card">
          <h3 class="doc-section-heading">العقار المطلوب للبدل</h3>
          ${tgt.anyProperty ? '<div style="font-size:12px;font-weight:700;">البدل مع أي عقار مناسب</div>' : `
          <div class="doc-kv-grid">
            <div class="doc-kv-item"><span class="doc-kv-label">النوع المطلوب:</span><span class="doc-kv-val">${esc(catMap[tgt.category] || '—')}</span></div>
            <div class="doc-kv-item"><span class="doc-kv-label">الموقع المطلوب:</span><span class="doc-kv-val">${esc(tgt.governorate || 'أي محافظة')} — ${esc(tgt.area || 'أي منطقة')}</span></div>
            <div class="doc-kv-item"><span class="doc-kv-label">المساحة المطلوبة:</span><span class="doc-kv-val">${tgt.size ? `${esc(tgt.size)} م²` : '—'}</span></div>
            <div class="doc-kv-item"><span class="doc-kv-label">فرق البدل / الميزانية:</span><span class="doc-kv-val">${tgt.diffBudget ? `${Number(tgt.diffBudget).toLocaleString('en-US')} د.ك` : '—'}</span></div>
            ${tgt.summary ? `<div class="doc-kv-item" style="grid-column:span 2;"><span class="doc-kv-label">مواصفات مطلوبة:</span><span class="doc-kv-val">${esc(tgt.summary)}</span></div>` : ''}
          </div>`}
        </div>
      `;
    }

    const mainImg = p.propertyImageUrl || (RE.ui && RE.ui.getPropertyMainPhotoUrl ? RE.ui.getPropertyMainPhotoUrl(p) : '');
    const mediaHtml = (mainImg || p.krokiFileUrl) ? `
      <div class="doc-section-card">
        <h3 class="doc-section-heading">المرفقات</h3>
        ${mainImg ? `<img src="${esc(mainImg)}" alt="صورة العقار" style="max-height:140px;border-radius:8px;border:1px solid #cbd5e1;object-fit:cover;" />` : ''}
        ${p.krokiFileUrl ? `<div style="margin-top:6px;font-size:11.5px;font-weight:700;color:#0f2942;">✓ مرفق مخطط الكروكي (${esc(p.krokiFileType || 'ملف')})</div>` : ''}
      </div>
    ` : '';

    const bodyHtml = `
      <div class="doc-section-card">
        <h3 class="doc-section-heading">البيانات الأساسية</h3>
        <div class="doc-kv-grid">
          <div class="doc-kv-item"><span class="doc-kv-label">نوع العملية:</span><span class="doc-kv-val">${esc(purposeText)}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">نوع العقار:</span><span class="doc-kv-val">${esc(catText)}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">رقم العقار:</span><span class="doc-kv-val">${esc(plotNo)}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">المحافظة / المنطقة:</span><span class="doc-kv-val">${esc(p.governorate || '—')} — ${esc(p.area || '—')}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">المصدر:</span><span class="doc-kv-val">${esc(sourceMap[srcType] || srcType || '—')}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">السعر / القيمة:</span><span class="doc-kv-val">${esc(priceText)}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">المساحة:</span><span class="doc-kv-val">${p.size ? `${esc(p.size)} م²` : '—'}</span></div>
          <div class="doc-kv-item"><span class="doc-kv-label">جهة التواصل:</span><span class="doc-kv-val">${esc(p.ownerOrContactName || p.ownerName || '—')} (${esc(p.ownerPhone || '—')})</span></div>
        </div>
      </div>
      ${opSpecsHtml}
      ${mediaHtml}
      ${p.notes ? `
      <div class="doc-section-card">
        <h3 class="doc-section-heading">ملاحظات إضافية</h3>
        <div style="font-size:12px;line-height:1.8;">${esc(p.notes)}</div>
      </div>` : ''}
    `;

    return {
      title: `ملف عقار رقم ${plotNo}`,
      badgeText: purposeText,
      fileName: `عقار-${plotNo}.pdf`,
      meta: { docNumber: p.code || plotNo },
      bodyHtml
    };
  }

  function buildPropertiesListDoc(list, filterLabel = 'الكل') {
    const rowsPerPage = 16;
    const chunks = [];
    for (let i = 0; i < list.length; i += rowsPerPage) {
      chunks.push(list.slice(i, i + rowsPerPage));
    }
    if (!chunks.length) chunks.push([]);

    const purposeMap = { sale: 'بيع', rent: 'إيجار', exchange: 'بدل' };
    const statusMap = { available: 'متاح', reserved: 'محجوز', sold: 'تم البيع', rented: 'مؤجر', exchanged: 'تم البدل' };

    const pages = chunks.map((chunk) => {
      const rowsHtml = chunk.length
        ? chunk.map((p, idx) => `
            <tr>
              <td>${idx + 1}</td>
              <td>${esc(p.plotNo || p.code || '—')}</td>
              <td>${esc(purposeMap[p.purpose] || p.purpose || '—')}</td>
              <td>${esc(p.governorate || '—')} / ${esc(p.area || '—')}</td>
              <td>${p.size ? `${esc(p.size)} م²` : '—'}</td>
              <td>${esc(RE.formatOfferPrice ? RE.formatOfferPrice(p) : p.price || '—')}</td>
              <td>${esc(statusMap[p.status] || p.status || '—')}</td>
            </tr>
          `).join('')
        : '<tr><td colspan="7" style="text-align:center;">لا توجد عقارات مطابقة للتصفية الحالية</td></tr>';

      return {
        bodyHtml: `
          <div class="doc-section-card">
            <h3 class="doc-section-heading">إجمالي العقارات: ${list.length} — التصفية: ${esc(filterLabel)}</h3>
            <table class="doc-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>رقم العقار</th>
                  <th>العملية</th>
                  <th>الموقع</th>
                  <th>المساحة</th>
                  <th>السعر</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `
      };
    });

    const today = new Date().toISOString().slice(0, 10);
    return {
      title: `قائمة العقارات (${filterLabel})`,
      badgeText: `${list.length} عقار`,
      fileName: `قائمة-العقارات-${today}.pdf`,
      pages
    };
  }

  function buildReportDoc(reportData) {
    const kpis = Array.isArray(reportData.kpis) ? reportData.kpis : [];
    const sections = Array.isArray(reportData.sections) ? reportData.sections : [];
    const kpiHtml = kpis.length
      ? `<div class="doc-section-card"><h3 class="doc-section-heading">ملخص المؤشرات</h3><div class="doc-kv-grid">${
          kpis.map((k) => `<div class="doc-kv-item"><span class="doc-kv-label">${esc(k.label)}:</span><span class="doc-kv-val">${esc(k.value)}</span></div>`).join('')
        }</div></div>`
      : '';
    const sectionsHtml = sections.map((sec) => `
      <div class="doc-section-card">
        <h3 class="doc-section-heading">${esc(sec.title)}</h3>
        <table class="doc-table">
          <thead><tr>${sec.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${sec.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>
    `).join('');

    const today = new Date().toISOString().slice(0, 10);
    return {
      title: reportData.title || 'التقرير التحليلي العام',
      badgeText: 'تقرير تحليلي',
      fileName: `تقرير-تحليلي-${today}.pdf`,
      bodyHtml: kpiHtml + sectionsHtml
    };
  }

  RE.DocumentActions = {
    renderButtons,
    bind,
    openPreview,
    buildVoucherDoc,
    buildPropertyDoc,
    buildPropertiesListDoc,
    buildReportDoc
  };
})();
