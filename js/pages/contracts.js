(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  let activeMainSection = 'contracts'; // contracts | accounting | commissions | reports
  let activeScopeTab = 'all'; // all | sale | rent | exchange | pending_collection | draft
  let filters = { q: '', status: '', marketerId: '' };

  function getDealTypeMeta(id) {
    return (RE.CONTRACT_DEAL_TYPES || []).find((d) => d.id === id) || { id: 'sale', label: 'عقد بيع', badge: 'badge-primary' };
  }

  function getContractStatusMeta(id) {
    return (RE.CONTRACT_STATUSES || []).find((s) => s.id === id) || { id: 'active', label: 'ساري / قيد التنفيذ', badge: 'badge-info' };
  }

  function getCollectionMeta(id) {
    return (RE.COMMISSION_COLLECTION_STATUSES || []).find((c) => c.id === id) || { id: 'pending', label: 'بانتظار التحصيل', badge: 'badge-warning' };
  }

  function getPayerLabel(id) {
    return (RE.COMMISSION_PAYER_SIDES || []).find((p) => p.id === id)?.label || 'المشتري / المستأجر';
  }

  function sanitizeFileName(rawName) {
    return String(rawName || 'ملخص عقد عقاري')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'ملخص عقد عقاري';
  }

  function imgCorsAttr(url) {
    return /^https?:\/\//i.test(String(url || '')) ? ' crossorigin="anonymous"' : '';
  }

  function svgSourceToPngDataUrl(srcUrl) {
    return new Promise((resolve) => {
      const loader = new Image();
      loader.crossOrigin = 'anonymous';
      loader.onload = () => {
        try {
          const w = loader.naturalWidth || 400;
          const h = loader.naturalHeight || 400;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(loader, 0, 0, w, h);
          resolve(canvas.toDataURL('image/png'));
        } catch (_) {
          resolve(null);
        }
      };
      loader.onerror = () => resolve(null);
      loader.src = srcUrl;
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result || null);
      reader.onerror = () => reject(reader.error || new Error('FileReader error'));
      reader.readAsDataURL(blob);
    });
  }

  async function prepareImagesForCanvas(rootEl) {
    const imgs = Array.from(rootEl.querySelectorAll('img'));
    await Promise.all(imgs.map(async (img) => {
      const src = img.getAttribute('src') || '';
      if (!src) return;
      try {
        if (src.startsWith('data:image/svg+xml')) {
          const pngUrl = await svgSourceToPngDataUrl(src);
          if (pngUrl) img.setAttribute('src', pngUrl);
        } else if (/^(https?:|blob:)/i.test(src)) {
          const resp = await fetch(src, { mode: 'cors' });
          if (!resp.ok) return;
          const blob = await resp.blob();
          if ((blob.type || '').includes('svg') || /\.svg(\?|$)/i.test(src)) {
            const objUrl = URL.createObjectURL(blob);
            try {
              const pngUrl = await svgSourceToPngDataUrl(objUrl);
              if (pngUrl) img.setAttribute('src', pngUrl);
            } finally {
              URL.revokeObjectURL(objUrl);
            }
          } else {
            const dataUrl = await blobToDataUrl(blob);
            if (dataUrl) img.setAttribute('src', dataUrl);
          }
        }
      } catch (_) {}
    }));
  }

  async function waitForImagesAndFonts(docRef) {
    const imgs = Array.from(docRef.querySelectorAll('img'));
    await Promise.all(imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((res) => {
        img.onload = () => res();
        img.onerror = () => res();
        setTimeout(res, 2500);
      });
    }));
    try {
      if (docRef.fonts && docRef.fonts.ready) {
        await Promise.race([docRef.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
      }
    } catch (_) {}
  }

  function getContractPrintCss(settings, sheetWidth = '210mm', sheetMinHeight = '297mm') {
    const primary = settings?.primaryColor || '#162d4c';
    const accent = settings?.accentColor || '#c59b43';
    return `
      :root { --brand-primary: ${primary}; --brand-accent: ${accent}; }
      @page { size: A4 portrait; margin: 0; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      html, body {
        margin: 0; padding: 0; background: #ffffff; color: #17201c;
        font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif;
        direction: rtl;
      }
      .a4-sheet {
        width: ${sheetWidth}; min-height: ${sheetMinHeight}; height: auto;
        background: #ffffff; color: #17201c; margin: 0 auto; padding: 12mm 14mm;
        display: flex; flex-direction: column; justify-content: space-between; gap: 11px;
        direction: rtl; font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif;
      }
      .a4-body-stack { flex: 1; display: flex; flex-direction: column; gap: 10px; }
      .a4-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 9px; border-bottom: 2.5px solid ${primary}; }
      .a4-brand { display: flex; align-items: center; gap: 12px; }
      .a4-logo { width: 50px; height: 50px; border-radius: 12px; background: ${primary}; color: #ffffff; display: flex; align-items: center; justify-content: center; overflow: hidden; font-weight: 800; font-size: 20px; flex-shrink: 0; }
      .a4-logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .a4-company-name { font-size: 18px; font-weight: 800; color: ${primary}; margin: 0; }
      .a4-company-sub { font-size: 11px; color: #5c6862; margin-top: 2px; }
      .a4-code-box { text-align: left; flex-shrink: 0; }
      .a4-code-label { font-size: 10px; color: #6b7280; font-weight: 700; margin-bottom: 2px; }
      .a4-code-val { font-family: ui-monospace, Consolas, monospace; font-size: 16px; font-weight: 800; color: #ffffff; background: ${primary}; padding: 4px 12px; border-radius: 8px; border-right: 4px solid ${accent}; direction: ltr; display: inline-block; }
      .a4-hero-banner { background: linear-gradient(135deg, #f8f6f0 0%, #f1ede2 100%); border: 1px solid #e2dccb; border-radius: 11px; padding: 11px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .a4-purpose-pill { display: inline-block; font-size: 11px; font-weight: 800; padding: 2px 10px; border-radius: 999px; background: ${primary}; color: #ffffff; margin-bottom: 4px; }
      .a4-prop-title { margin: 0; font-size: 15.5px; font-weight: 800; color: #141d19; line-height: 1.35; }
      .a4-prop-loc { font-size: 11.5px; color: #4b5751; margin-top: 2px; }
      .a4-price-box { text-align: left; flex-shrink: 0; }
      .a4-price-val { font-size: 18px; font-weight: 800; color: ${primary}; }
      .a4-status-pill { display: inline-block; font-size: 10.5px; font-weight: 800; padding: 2px 10px; border-radius: 999px; background: ${accent}; color: #151208; margin-top: 3px; }
      .a4-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: stretch; break-inside: avoid; }
      .a4-box { border: 1px solid #e5e1d6; border-radius: 10px; padding: 10px 12px; background: #ffffff; min-width: 0; }
      .a4-box-title { font-size: 12px; font-weight: 800; color: ${primary}; margin: 0 0 6px; padding-bottom: 4px; border-bottom: 1px solid #eeeae0; }
      .a4-desc-text { font-size: 11px; line-height: 1.6; color: #2d3732; margin: 0; white-space: pre-line; word-break: break-word; }
      .cnt-print-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
      .cnt-print-table th, .cnt-print-table td { padding: 7px 10px; border-bottom: 1px solid #e5e1d6; text-align: right; }
      .cnt-print-table th { background: #f8f7f2; color: #4b5563; font-weight: 800; font-size: 11px; }
      .cnt-print-table tr.total-row td { background: #f3efe2; font-weight: 800; color: ${primary}; border-top: 1.5px solid ${accent}; }
      .cnt-sign-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 6px; break-inside: avoid; }
      .cnt-sign-box { border: 1px dashed #cbd5e1; border-radius: 8px; padding: 10px; min-height: 64px; font-size: 11px; color: #4b5563; display: flex; flex-direction: column; justify-content: space-between; }
      .a4-footer { margin-top: auto; border-top: 2px solid ${accent}; padding-top: 8px; display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 10.5px; color: #374151; break-inside: avoid; }
      .a4-contact-row { display: flex; flex-wrap: wrap; gap: 12px; font-weight: 700; }
    `;
  }

  function buildContractA4Html(contract, mode = 'internal') {
    const { esc, formatDate, formatPrice } = RE.ui;
    const state = RE.storage.getState();
    const settings = state.settings || RE.DEFAULT_SETTINGS;
    const dealMeta = getDealTypeMeta(contract.dealType);
    const statusMeta = getContractStatusMeta(contract.status);
    const colMeta = getCollectionMeta(contract.collectionStatus);
    const isInternal = mode !== 'client';
    const logoHtml = settings.logoDataUrl
      ? `<img src="${settings.logoDataUrl}"${imgCorsAttr(settings.logoDataUrl)} alt="${esc(settings.companyName)}" />`
      : `<span>${esc((settings.companyName || 'ف').charAt(0))}</span>`;

    const partnerObj = contract.partnerId ? (state.partners || []).find((p) => p.id === contract.partnerId) : null;
    const brokerObj = contract.externalBrokerId ? (state.externalBrokers || []).find((b) => b.id === contract.externalBrokerId) : null;
    const marketerObj = contract.marketerId ? (state.users || []).find((u) => u.id === contract.marketerId) : null;

    const partnerLabel = contract.partnerType === 'partner_office'
      ? (partnerObj?.officeName || contract.partnerName || 'مكتب متعاون')
      : (contract.partnerType === 'external_broker'
          ? (brokerObj?.name || contract.partnerName || 'وسيط خارجي')
          : 'بدون — صفقة مباشرة للشركة');
    const marketerLabel = marketerObj?.name || contract.marketerName || '—';

    const commissionRuleText = contract.dealType === 'rent'
      ? (contract.rentCommissionMode === 'one_month' ? 'شهر إيجار كامل'
          : contract.rentCommissionMode === 'percent' ? `نسبة ${contract.commissionRate || 5}% من إجمالي العقد`
          : contract.rentCommissionMode === 'fixed' ? 'مبلغ مقطوع'
          : 'نصف شهر إيجار (العرف الكويتي)')
      : (contract.commissionMode === 'fixed' ? 'مبلغ مقطوع' : `نسبة ${contract.commissionRate ?? 1}% من قيمة البيع`);

    const remainingAmount = Math.max(0, Number(contract.grossCommission || 0) - Number(contract.collectedAmount || 0));

    return `
      <div class="a4-sheet">
        <div class="a4-body-stack">
          <div class="a4-header">
            <div class="a4-brand">
              <div class="a4-logo">${logoHtml}</div>
              <div>
                <h1 class="a4-company-name">${esc(settings.companyName || 'شركة فيلا لأعمال السمسرة العقارية')}</h1>
                <div class="a4-company-sub">${esc(isInternal ? 'سند توثيق عقد وتوزيع عمولات داخلي' : 'كشف أتعاب السمسرة والعمولة العقارية الرسمي')}</div>
              </div>
            </div>
            <div class="a4-code-box">
              <div class="a4-code-label">الرقم المرجعي للعقد</div>
              <div class="a4-code-val">${esc(contract.code || 'مسودة')}</div>
            </div>
          </div>

          <div class="a4-hero-banner">
            <div>
              <span class="a4-purpose-pill">${esc(dealMeta.label)} • ${esc(statusMeta.label)}</span>
              <h2 class="a4-prop-title">${esc(contract.propertyTitle || 'صفقة عقارية')}</h2>
              <div class="a4-prop-loc">
                تاريخ العقد: ${esc(formatDate(contract.contractDate))}
                ${contract.referenceNo ? ` • رقم الدفتر/المرجع: ${esc(contract.referenceNo)}` : ''}
                ${contract.propertyCode ? ` • كود العقار: ${esc(contract.propertyCode)}` : ''}
              </div>
            </div>
            <div class="a4-price-box">
              <div style="font-size:10px;color:#5c6862;font-weight:700;">${contract.dealType === 'rent' ? 'إجمالي قيمة الإيجار / العقد' : 'إجمالي قيمة الصفقة'}</div>
              <div class="a4-price-val">${esc(formatPrice(contract.dealAmount))}</div>
              ${contract.dealType === 'rent' ? `<div style="font-size:10.5px;color:#4b5563;">(${esc(formatPrice(contract.monthlyRent))} × ${Number(contract.leaseMonths || 12)} شهر)</div>` : ''}
              <span class="a4-status-pill">${esc(colMeta.label)}</span>
            </div>
          </div>

          <div class="a4-two-col">
            <div class="a4-box">
              <h3 class="a4-box-title">${contract.dealType === 'rent' ? 'الطرف الأول (المؤجر / المالك)' : 'الطرف الأول (البائع / المالك)'}</h3>
              <div style="font-size:12px;font-weight:800;margin-bottom:4px;">${esc(contract.firstPartyName || '—')}</div>
              <div style="font-size:11px;color:#4b5563;">
                ${contract.firstPartyPhone ? `الهاتف: <span dir="ltr">${esc(contract.firstPartyPhone)}</span>` : 'الهاتف: —'}<br/>
                ${contract.firstPartyCivil ? `الرقم المدني: <span dir="ltr">${esc(contract.firstPartyCivil)}</span>` : 'الرقم المدني: —'}
              </div>
            </div>
            <div class="a4-box">
              <h3 class="a4-box-title">${contract.dealType === 'rent' ? 'الطرف الثاني (المستأجر)' : 'الطرف الثاني (المشتري)'}</h3>
              <div style="font-size:12px;font-weight:800;margin-bottom:4px;">${esc(contract.secondPartyName || '—')}</div>
              <div style="font-size:11px;color:#4b5563;">
                ${contract.secondPartyPhone ? `الهاتف: <span dir="ltr">${esc(contract.secondPartyPhone)}</span>` : 'الهاتف: —'}<br/>
                ${contract.secondPartyCivil ? `الرقم المدني: <span dir="ltr">${esc(contract.secondPartyCivil)}</span>` : 'الرقم المدني: —'}
              </div>
            </div>
          </div>

          <div class="a4-box">
            <h3 class="a4-box-title">${isInternal ? 'تفاصيل احتساب العمولة وتوزيع الحصص' : 'بيان أتعاب الوساطة والعمولة المستحقة'}</h3>
            <table class="cnt-print-table">
              <thead>
                <tr>
                  <th>البند</th>
                  <th>التفاصيل / الأساس</th>
                  <th style="width:150px;">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>إجمالي العمولة المستحقة</td>
                  <td>${esc(commissionRuleText)} • الطرف المتحمل: ${esc(getPayerLabel(contract.commissionPayer))}</td>
                  <td><strong>${esc(formatPrice(contract.grossCommission))}</strong></td>
                </tr>
                ${isInternal ? `
                  <tr>
                    <td>حصة المكتب المتعاون / الوسيط الخارجي</td>
                    <td>${esc(partnerLabel)}${contract.partnerType !== 'none' ? ` (${contract.partnerSplitMode === 'fixed' ? 'مبلغ ثابت' : `${contract.partnerSplitPercent ?? 50}%`})` : ''}</td>
                    <td>${esc(formatPrice(contract.partnerShare))}</td>
                  </tr>
                  <tr>
                    <td>حصة المسوق الداخلي</td>
                    <td>${esc(marketerLabel)}${(contract.marketerId || contract.marketerName) ? ` (${contract.marketerSplitMode === 'fixed' ? 'مبلغ ثابت' : `${contract.marketerSharePercent ?? 0}% من صافي الشركة`})` : ''}</td>
                    <td>${esc(formatPrice(contract.marketerShare))}</td>
                  </tr>
                  <tr class="total-row">
                    <td>صافي ربح شركة فيلا</td>
                    <td>المتبقي للشركة بعد خصم حصص الشركاء والمسوقين</td>
                    <td>${esc(formatPrice(contract.officeNetShare))}</td>
                  </tr>
                ` : ''}
                <tr>
                  <td>المبلغ المحصّل فعلياً</td>
                  <td>الحالة: ${esc(colMeta.label)}${contract.paymentNotes ? ` — ${esc(contract.paymentNotes)}` : ''}</td>
                  <td><strong style="color:#15803d;">${esc(formatPrice(contract.collectedAmount))}</strong></td>
                </tr>
                <tr>
                  <td>الرصيد المتبقي للتحصيل</td>
                  <td>المستحق سداده حتى تاريخه</td>
                  <td><strong style="color:${remainingAmount > 0 ? '#b91c1c' : '#15803d'};">${esc(formatPrice(remainingAmount))}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>

          ${contract.notes ? `
            <div class="a4-box">
              <h3 class="a4-box-title">الشروط والملاحظات الموثقة</h3>
              <p class="a4-desc-text">${esc(contract.notes)}</p>
            </div>
          ` : ''}

          <div class="cnt-sign-grid">
            <div class="cnt-sign-box">
              <strong>توقيع الطرف الأول</strong>
              <span style="border-top:1px solid #cbd5e1;padding-top:4px;">${esc(contract.firstPartyName || '........................')}</span>
            </div>
            <div class="cnt-sign-box">
              <strong>توقيع الطرف الثاني</strong>
              <span style="border-top:1px solid #cbd5e1;padding-top:4px;">${esc(contract.secondPartyName || '........................')}</span>
            </div>
            <div class="cnt-sign-box">
              <strong>اعتماد ${esc(settings.companyName || 'الشركة')}</strong>
              <span style="border-top:1px solid #cbd5e1;padding-top:4px;">الختم والتوقيع الرسمي</span>
            </div>
          </div>
        </div>

        <div class="a4-footer">
          <div>
            <div class="a4-contact-row">
              ${settings.phone ? `<span>📞 <span dir="ltr">${esc(settings.phone)}</span></span>` : ''}
              ${settings.whatsapp ? `<span>💬 <span dir="ltr">${esc(settings.whatsapp)}</span></span>` : ''}
              ${settings.email ? `<span>✉️ ${esc(settings.email)}</span>` : ''}
            </div>
            <div style="font-size:10px;color:#6b7280;margin-top:2px;">
              ${esc(settings.address || '')} ${settings.website ? `• ${esc(settings.website)}` : ''}
            </div>
          </div>
          <div style="text-align:left;font-size:10px;color:#6b7280;white-space:nowrap;">
            مستند مالي رسمي<br/>${esc(formatDate(new Date().toISOString()))}
          </div>
        </div>
      </div>
    `;
  }

  async function printContractViaFrame(sheetHtml, fileName, settings) {
    const { esc } = RE.ui;
    const prevTitle = document.title;
    const cleanName = sanitizeFileName(fileName);
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '-9999px';
    frame.style.bottom = '0';
    frame.style.width = '210mm';
    frame.style.height = '297mm';
    frame.style.border = '0';
    frame.setAttribute('aria-hidden', 'true');
    document.body.appendChild(frame);

    const fDoc = frame.contentDocument || frame.contentWindow.document;
    fDoc.open();
    fDoc.write(`<!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8" />
        <title>${esc(cleanName)}</title>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Tajawal:wght@400;700;800&display=swap" rel="stylesheet" />
        <style>${getContractPrintCss(settings)}</style>
      </head>
      <body>${sheetHtml}</body>
      </html>`);
    fDoc.close();

    await waitForImagesAndFonts(fDoc);

    document.title = cleanName;
    const cleanup = () => {
      document.title = prevTitle;
      setTimeout(() => frame.remove(), 500);
    };

    try {
      frame.contentWindow.addEventListener('afterprint', cleanup, { once: true });
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(cleanup, 3000);
    } catch (_) {
      document.title = prevTitle;
      frame.remove();
      global.print();
    }
  }

  async function downloadContractPdf(sheetHtml, fileName, settings, btnEl) {
    const cleanName = sanitizeFileName(fileName);
    const { toast } = RE.ui;

    if (!global.html2canvas || !global.jspdf || !global.jspdf.jsPDF) {
      toast('تعذر تحميل محرك تنزيل PDF المباشر حالياً — يتم فتح نافذة الطباعة المرتبة كبديل', 'warning');
      return printContractViaFrame(sheetHtml, cleanName, settings);
    }

    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'جاري تجهيز ملف PDF...';
    }

    const sandboxWrap = document.createElement('div');
    sandboxWrap.style.position = 'fixed';
    sandboxWrap.style.left = '-10000px';
    sandboxWrap.style.top = '0';
    sandboxWrap.style.width = '794px';
    sandboxWrap.style.background = '#ffffff';
    sandboxWrap.style.zIndex = '-1';
    sandboxWrap.innerHTML = `<style>${getContractPrintCss(settings, '794px', '1123px')}</style>${sheetHtml}`;
    document.body.appendChild(sandboxWrap);

    try {
      const sheetEl = sandboxWrap.querySelector('.a4-sheet');
      await prepareImagesForCanvas(sheetEl);
      await waitForImagesAndFonts(document);

      const canvas = await global.html2canvas(sheetEl, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        width: 794,
        windowWidth: 794
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.96);
      const { jsPDF } = global.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      const pageW = 210;
      const pageH = 297;
      const rawH = (canvas.height * pageW) / canvas.width;

      if (rawH <= pageH) {
        doc.addImage(imgData, 'JPEG', 0, 0, pageW, rawH);
      } else {
        const fittedW = (pageW * pageH) / rawH;
        const offsetX = (pageW - fittedW) / 2;
        doc.addImage(imgData, 'JPEG', offsetX, 0, fittedW, pageH);
      }

      doc.save(`${cleanName}.pdf`);
      toast(`تم تنزيل الملف: ${cleanName}.pdf`, 'success');
    } catch (err) {
      console.error('[Contract PDF] Error:', err);
      toast('تعذر إنشاء الملف مباشرة — يتم فتح نافذة الطباعة المرتبة كبديل', 'warning');
      await printContractViaFrame(sheetHtml, cleanName, settings);
    } finally {
      sandboxWrap.remove();
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = origHtml;
      }
    }
  }

  /* ---------------- Commission installments / vouchers helpers ---------------- */
  const PAYMENT_METHODS = ['تحويل بنكي', 'شيك', 'نقداً', 'كي نت / رابط دفع', 'أخرى'];

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function sumPayments(list) {
    return round2((Array.isArray(list) ? list : []).reduce((s, p) => s + (Number(p.amount) || 0), 0));
  }

  // Sync collectedAmount/remaining/collectionStatus from the installments ledger
  function applyPaymentsToContract(c) {
    if (!c || !Array.isArray(c.payments) || !c.payments.length) return c;
    const gross = Number(c.grossCommission || 0);
    const collected = Math.min(gross > 0 ? gross : Infinity, sumPayments(c.payments));
    c.collectedAmount = round2(collected);
    c.remainingAmount = Math.max(0, round2(gross - c.collectedAmount));
    c.collectionStatus = c.collectedAmount <= 0 ? 'pending' : (c.remainingAmount <= 0 ? 'collected' : 'partial');
    return c;
  }

  function nextVoucherNo(state, prefix) {
    const year = new Date().getFullYear();
    let maxN = 0;
    (state.contracts || []).forEach((c) => {
      [...(c.payments || []), ...(c.payouts || [])].forEach((p) => {
        const m = String(p.receiptNo || '').match(new RegExp(`^${prefix}-${year}-(\\d+)$`));
        if (m) maxN = Math.max(maxN, Number(m[1]));
      });
    });
    return `${prefix}-${year}-${String(maxN + 1).padStart(4, '0')}`;
  }

  function csvCell(v) {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function buildMonthlyCommissionCsv(contracts, monthKey) {
    // monthKey = 'YYYY-MM'; includes contracts dated in month + installments/payouts dated in month
    const header = ['نوع القيد', 'التاريخ', 'رقم العقد', 'رقم السند', 'العقار', 'نوع الصفقة', 'الطرف / المستفيد', 'قيمة الصفقة', 'إجمالي العمولة', 'حصة الشريك', 'حصة المسوق', 'صافي المكتب', 'المبلغ', 'طريقة الدفع', 'ملاحظات'];
    const rows = [];
    const inMonth = (d) => String(d || '').slice(0, 7) === monthKey;
    contracts.filter((c) => c.status !== 'draft' && c.status !== 'cancelled').forEach((c) => {
      const deal = c.dealType === 'rent' ? 'إيجار' : 'بيع';
      if (inMonth(c.contractDate)) {
        rows.push(['عقد معتمد', String(c.contractDate).slice(0, 10), c.code, '', c.propertyTitle, deal, `${c.firstPartyName || ''} / ${c.secondPartyName || ''}`, c.dealAmount, c.grossCommission, c.partnerShare, c.marketerShare, c.officeNetShare, '', '', c.notes || '']);
      }
      (c.payments || []).filter((p) => inMonth(p.date)).forEach((p) => {
        rows.push(['سند قبض عمولة', p.date, c.code, p.receiptNo, c.propertyTitle, deal, p.payerName || (c.commissionPayer === 'seller' ? c.firstPartyName : c.secondPartyName) || '', '', '', '', '', '', p.amount, p.method, p.note || '']);
      });
      (c.payouts || []).filter((p) => inMonth(p.date)).forEach((p) => {
        rows.push(['سند صرف عمولة', p.date, c.code, p.receiptNo, c.propertyTitle, deal, p.payeeName || '', '', '', '', '', '', -Math.abs(Number(p.amount) || 0), p.method, p.note || '']);
      });
    });
    rows.sort((a, b) => String(a[1]).localeCompare(String(b[1])));
    const totalIn = rows.filter((r) => r[0] === 'سند قبض عمولة').reduce((s, r) => s + Number(r[12] || 0), 0);
    const totalOut = rows.filter((r) => r[0] === 'سند صرف عمولة').reduce((s, r) => s + Number(r[12] || 0), 0);
    rows.push([]);
    rows.push(['إجمالي المقبوضات', '', '', '', '', '', '', '', '', '', '', '', round2(totalIn)]);
    rows.push(['إجمالي المصروفات', '', '', '', '', '', '', '', '', '', '', '', round2(totalOut)]);
    rows.push(['صافي حركة الشهر', '', '', '', '', '', '', '', '', '', '', '', round2(totalIn + totalOut)]);
    return '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  }

  function buildVoucherHtml(c, entry, kind, settings) {
    const { esc, formatPrice } = RE.ui;
    const isReceipt = kind === 'receipt';
    const title = isReceipt ? 'سند قبض عمولة' : 'سند صرف عمولة';
    const partyLabel = isReceipt ? 'استلمنا من السيد / السادة' : 'صرفنا إلى السيد / السادة';
    const party = isReceipt
      ? (entry.payerName || (c.commissionPayer === 'seller' ? c.firstPartyName : c.commissionPayer === 'buyer' ? c.secondPartyName : `${c.firstPartyName || ''} / ${c.secondPartyName || ''}`))
      : entry.payeeName;
    const header = RE.printSheet.brandHeaderHtml(settings, title, `رقم السند: <span dir="ltr">${esc(entry.receiptNo || '')}</span>`);
    const row = (label, val) => `<div class="vc-row"><div class="vc-label">${label}</div><div class="vc-val">${val}</div></div>`;
    const gross = Number(c.grossCommission || 0);
    const paidSoFar = sumPayments(c.payments);
    return `
      <div class="ps-sheet">
        ${header}
        <div class="vc-amount-box">
          <div>المبلغ</div>
          <div class="vc-amount">${esc(formatPrice(entry.amount))}</div>
        </div>
        <div class="vc-body">
          ${row('التاريخ', esc(entry.date || ''))}
          ${row(partyLabel, `<strong>${esc(party || '—')}</strong>`)}
          ${row('مبلغ وقدره (كتابةً)', '<span class="vc-line"></span>')}
          ${row('وذلك عن', esc(`${isReceipt ? 'عمولة' : 'حصة عمولة'} ${c.dealType === 'rent' ? 'تأجير' : 'بيع'} — ${c.propertyTitle || ''} (عقد ${c.code || ''})`))}
          ${row('طريقة الدفع', esc(entry.method || '—') + (entry.reference ? ` — مرجع: <span dir="ltr">${esc(entry.reference)}</span>` : ''))}
          ${entry.note ? row('ملاحظات', esc(entry.note)) : ''}
          ${isReceipt ? row('موقف العمولة', `الإجمالي ${esc(formatPrice(gross))} • المحصّل ${esc(formatPrice(paidSoFar))} • المتبقي ${esc(formatPrice(Math.max(0, gross - paidSoFar)))}`) : ''}
        </div>
        <div class="vc-signs">
          <div><div class="vc-sign-line"></div>${isReceipt ? 'المستلم (عن الشركة)' : 'المستلم'}</div>
          <div><div class="vc-sign-line"></div>المحاسب</div>
          <div><div class="vc-sign-line"></div>المدير / الختم</div>
        </div>
        <div class="ps-footer"><span>${esc(settings.companyName || '')}</span><span>حُرر إلكترونياً من نظام إدارة العقارات</span></div>
      </div>`;
  }

  function voucherCss(settings) {
    const primary = settings?.primaryColor || '#162d4c';
    return `
      ${RE.printSheet.brandCss(settings)}
      .ps-sheet { min-height: auto !important; }
      .vc-amount-box { align-self:flex-start; display:flex; gap:12px; align-items:center; border:2px solid ${primary}; border-radius:10px; padding:6px 16px; font-weight:800; font-size:13px; margin-top:10px; }
      .vc-amount { font-size:19px; color:${primary}; }
      .vc-body { display:flex; flex-direction:column; gap:2px; margin-top:8px; }
      .vc-row { display:flex; gap:10px; padding:9px 4px; border-bottom:1px dashed #d6d3c7; font-size:13px; }
      .vc-label { width:170px; flex-shrink:0; color:#4b5563; font-weight:800; }
      .vc-val { flex:1; }
      .vc-line { display:inline-block; width:100%; border-bottom:1px dotted #9ca3af; height:16px; }
      .vc-signs { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; margin:40px 0 24px; text-align:center; font-size:12px; font-weight:700; color:#374151; }
      .vc-sign-line { border-bottom:1.5px solid #374151; height:40px; margin-bottom:6px; }
    `;
  }

  RE.contractsLedger = { sumPayments, applyPaymentsToContract, buildMonthlyCommissionCsv, nextVoucherNo };

  RE.pages.contracts = {
    title: 'العقود والعمولات',
    subtitle: 'توثيق صفقات البيع والإيجار، احتساب العمولات الكويتية وتوزيع الحصص والتحصيل',

    render(container, params = {}) {
      const state = RE.storage.getState();
      state.contracts = Array.isArray(state.contracts) ? state.contracts : [];
      const { esc, toast, icon, openModal, closeModal, formatPrice, formatDate } = RE.ui;
      const canManage = RE.auth.can('contracts.manage');
      const canApprove = RE.auth.can('contracts.approve');
      const canExport = RE.auth.can('contracts.export') || RE.auth.can('accounting.export');
      const canDelete = RE.auth.can('contracts.delete') || RE.auth.can('properties.delete');

      let consumedParam = false;

      function openContractPrintModal(contractId) {
        const c = (state.contracts || []).find((x) => x.id === contractId);
        if (!c) return toast('العقد غير موجود', 'danger');
        const settings = state.settings || RE.DEFAULT_SETTINGS;
        let printMode = 'internal';
        let customEdited = false;
        const defaultName = (m) => sanitizeFileName(
          `${m === 'client' ? 'كشف عمولة' : 'ملخص'} ${c.dealType === 'rent' ? 'عقد إيجار' : 'عقد بيع'} ${c.code || ''} ${c.propertyCode || ''}`
        );
        let currentName = defaultName(printMode);

        const modal = openModal({
          title: `معاينة وطباعة سند العقد — <span class="code-chip">${esc(c.code || 'مسودة')}</span>`,
          size: 'modal-lg',
          bodyHtml: `
            <div class="pdf-controls-bar">
              <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span style="font-size:12.5px;font-weight:800;">نموذج الطباعة:</span>
                  <button type="button" class="btn btn-sm btn-primary" data-cp-mode="internal">نسخة داخلية مفصلة (توزيع العمولة والحصص)</button>
                  <button type="button" class="btn btn-sm btn-outline" data-cp-mode="client">كشف عمولة رسمي للعميل (دون التوزيع الداخلي)</button>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:240px;max-width:440px;">
                  <label for="cnt-pdf-filename" style="font-size:12px;font-weight:800;white-space:nowrap;">اسم الملف:</label>
                  <input id="cnt-pdf-filename" class="input" style="height:36px;font-size:12.5px;" value="${esc(currentName)}" />
                  <span style="font-size:12px;color:var(--text-muted);font-weight:700;" dir="ltr">.pdf</span>
                </div>
              </div>
            </div>
            <div class="a4-preview-wrapper" id="cnt-a4-preview-host"></div>
          `,
          footerHtml: `
            <button type="button" class="btn btn-outline" id="cnt-print-now-btn">${icon('printer')} طباعة</button>
            <button type="button" class="btn btn-primary" id="cnt-download-pdf-btn">⬇️ تنزيل PDF</button>
            <button type="button" class="btn btn-ghost" id="cnt-print-close-btn">إغلاق</button>
          `
        });

        const host = modal.querySelector('#cnt-a4-preview-host');
        const printRoot = document.getElementById('print-a4-root');
        const nameInput = modal.querySelector('#cnt-pdf-filename');
        let latestHtml = '';

        function refreshPreview() {
          latestHtml = buildContractA4Html(c, printMode);
          host.innerHTML = latestHtml;
          if (printRoot) printRoot.innerHTML = latestHtml;
        }
        refreshPreview();

        nameInput.oninput = () => {
          customEdited = true;
          currentName = sanitizeFileName(nameInput.value);
        };

        modal.querySelectorAll('[data-cp-mode]').forEach((btn) => {
          btn.onclick = () => {
            printMode = btn.dataset.cpMode;
            modal.querySelectorAll('[data-cp-mode]').forEach((b) => {
              b.className = `btn btn-sm ${b === btn ? 'btn-primary' : 'btn-outline'}`;
            });
            if (!customEdited) {
              currentName = defaultName(printMode);
              nameInput.value = currentName;
            }
            refreshPreview();
          };
        });

        modal.querySelector('#cnt-print-now-btn').onclick = () => printContractViaFrame(latestHtml, currentName, settings);
        const dlBtn = modal.querySelector('#cnt-download-pdf-btn');
        dlBtn.onclick = () => downloadContractPdf(latestHtml, currentName, settings, dlBtn);
        modal.querySelector('#cnt-print-close-btn').onclick = closeModal;
      }

      function openQuickCollectionModal(contractId) {
        const c = (state.contracts || []).find((x) => x.id === contractId);
        if (!c) return;
        const gross = Number(c.grossCommission || 0);

        const modal = openModal({
          title: `تحديث تحصيل العمولة — <span class="code-chip">${esc(c.code || 'مسودة')}</span>`,
          size: 'modal-sm',
          bodyHtml: `
            <form id="cnt-quick-col-form" class="form-grid">
              <div class="col-12" style="background:var(--bg-surface-2);padding:12px;border-radius:10px;border:1px solid var(--border-color);font-size:13px;">
                إجمالي العمولة المستحقة: <strong>${esc(formatPrice(gross))}</strong>
              </div>
              <div class="field col-12">
                <label>حالة التحصيل</label>
                <select id="qc-status" class="select">
                  ${RE.COMMISSION_COLLECTION_STATUSES.map((s) => `<option value="${s.id}" ${c.collectionStatus === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-12">
                <label>المبلغ المحصّل فعلياً (${esc(state.settings?.currency || 'د.ك')})</label>
                <input id="qc-amount" type="number" min="0" step="any" class="input" value="${esc(c.collectedAmount ?? 0)}" />
              </div>
              <div class="field col-12">
                <label>طريقة الدفع / ملاحظات التحصيل</label>
                <textarea id="qc-notes" class="textarea" style="min-height:68px;" placeholder="شيك مصدق، تحويل بنكي، إيصال رقم...">${esc(c.paymentNotes || '')}</textarea>
              </div>
            </form>
          `,
          footerHtml: `
            <button type="submit" form="cnt-quick-col-form" class="btn btn-primary">حفظ حالة التحصيل</button>
            <button type="button" class="btn btn-outline" id="qc-cancel">إلغاء</button>
          `
        });

        const stEl = modal.querySelector('#qc-status');
        const amtEl = modal.querySelector('#qc-amount');
        const syncAmtState = () => {
          if (stEl.value === 'collected') {
            amtEl.value = gross;
            amtEl.readOnly = true;
          } else if (stEl.value === 'pending') {
            amtEl.value = 0;
            amtEl.readOnly = true;
          } else {
            amtEl.readOnly = false;
          }
        };
        syncAmtState();
        stEl.onchange = syncAmtState;
        modal.querySelector('#qc-cancel').onclick = closeModal;

        modal.querySelector('#cnt-quick-col-form').onsubmit = (e) => {
          e.preventDefault();
          const nextSt = stEl.value;
          let colAmt = Number(amtEl.value) || 0;
          if (nextSt === 'collected') colAmt = gross;
          else if (nextSt === 'pending') colAmt = 0;
          else colAmt = Math.min(gross, Math.max(0, colAmt));

          c.collectionStatus = nextSt;
          c.collectedAmount = Math.round(colAmt * 100) / 100;
          c.remainingAmount = Math.max(0, Math.round((gross - c.collectedAmount) * 100) / 100);
          c.paymentNotes = modal.querySelector('#qc-notes').value.trim();
          c.updatedAt = new Date().toISOString();
          RE.storage.commit();
          RE.bus.emit('contract:updated', c);
          closeModal();
          toast('تم تحديث حالة تحصيل العمولة بنجاح', 'success');
          paint();
        };
      }

      function openVoucherModal(contractId, entry, kind) {
        const c = (state.contracts || []).find((x) => x.id === contractId);
        if (!c || !entry) return;
        const settings = state.settings || RE.DEFAULT_SETTINGS || {};
        const html = buildVoucherHtml(c, entry, kind, settings);
        const css = voucherCss(settings);
        const fileName = `${kind === 'receipt' ? 'سند قبض' : 'سند صرف'} ${entry.receiptNo || ''} ${c.code || ''}`;
        const modal = openModal({
          title: `${kind === 'receipt' ? '🧾 سند قبض عمولة' : '📤 سند صرف عمولة'} — <span class="code-chip">${esc(entry.receiptNo || '')}</span>`,
          size: 'modal-lg',
          bodyHtml: `<div style="overflow:auto;background:#e9e7e1;border-radius:10px;padding:10px;max-height:64vh;"><style>${css}</style>${html}</div>`,
          footerHtml: `
            <button type="button" id="vc-dl" class="btn btn-primary">⬇️ تنزيل PDF</button>
            <button type="button" id="vc-print" class="btn btn-accent">${icon('printer')} طباعة</button>
            <button type="button" id="vc-back" class="btn btn-outline">رجوع للدفعات</button>
          `
        });
        modal.querySelector('#vc-print').onclick = () => RE.printSheet.print(html, { fileName, orientation: 'portrait', css });
        const dl = modal.querySelector('#vc-dl');
        dl.onclick = () => RE.printSheet.download(html, { fileName, orientation: 'portrait', css, btnEl: dl });
        modal.querySelector('#vc-back').onclick = () => openPaymentsModal(contractId);
      }

      function openPaymentsModal(contractId) {
        const c = (state.contracts || []).find((x) => x.id === contractId);
        if (!c) return toast('العقد غير موجود', 'danger');
        c.payments = Array.isArray(c.payments) ? c.payments : [];
        c.payouts = Array.isArray(c.payouts) ? c.payouts : [];
        const gross = Number(c.grossCommission || 0);
        const paid = sumPayments(c.payments);
        const remaining = Math.max(0, round2(gross - paid));
        const today = new Date().toISOString().slice(0, 10);
        const payeeOptions = [];
        if (Number(c.partnerShare) > 0) payeeOptions.push({ id: 'partner', name: c.partnerName || 'الشريك / الوسيط', due: Number(c.partnerShare) });
        if (Number(c.marketerShare) > 0) payeeOptions.push({ id: 'marketer', name: c.marketerName || 'المسوق', due: Number(c.marketerShare) });
        const paidOut = (role) => sumPayments(c.payouts.filter((p) => p.role === role));

        const modal = openModal({
          title: `💰 دفعات العمولة وسندات القبض والصرف — <span class="code-chip">${esc(c.code || '')}</span>`,
          size: 'modal-lg',
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="grid grid-3">
                <div class="kpi-card"><div><div class="kpi-label">إجمالي العمولة</div><div class="kpi-value" style="font-size:18px;">${esc(formatPrice(gross))}</div></div></div>
                <div class="kpi-card success"><div><div class="kpi-label">المحصّل (${c.payments.length} دفعة)</div><div class="kpi-value" style="font-size:18px;">${esc(formatPrice(paid))}</div></div></div>
                <div class="kpi-card accent"><div><div class="kpi-label">المتبقي</div><div class="kpi-value" style="font-size:18px;">${esc(formatPrice(remaining))}</div></div></div>
              </div>

              ${canManage ? `
                <div class="card"><div class="card-body">
                  <div style="font-weight:800;margin-bottom:8px;">+ تسجيل دفعة مقبوضة (سند قبض)</div>
                  <div class="form-grid">
                    <div class="field col-3"><label>المبلغ</label><input id="pay-amount" type="number" min="0" step="any" class="input" dir="ltr" value="${remaining || ''}" /></div>
                    <div class="field col-3"><label>تاريخ القبض</label><input id="pay-date" type="date" class="input" value="${today}" /></div>
                    <div class="field col-3"><label>طريقة الدفع</label><select id="pay-method" class="select">${PAYMENT_METHODS.map((m) => `<option>${esc(m)}</option>`).join('')}</select></div>
                    <div class="field col-3"><label>رقم الشيك / التحويل</label><input id="pay-ref" class="input" dir="ltr" /></div>
                    <div class="field col-4"><label>اسم الدافع</label><input id="pay-payer" class="input" value="${esc(c.commissionPayer === 'seller' ? (c.firstPartyName || '') : (c.secondPartyName || ''))}" /></div>
                    <div class="field col-4"><label>تاريخ الاستحقاق (للدفعة التالية)</label><input id="pay-due" type="date" class="input" /></div>
                    <div class="field col-4"><label>ملاحظة</label><input id="pay-note" class="input" /></div>
                  </div>
                  <button type="button" id="pay-add" class="btn btn-primary btn-sm" style="margin-top:8px;">حفظ الدفعة وإصدار سند قبض</button>
                </div></div>
              ` : ''}

              <div>
                <div style="font-weight:800;margin-bottom:6px;">سجل الدفعات المقبوضة</div>
                ${c.payments.length ? `
                  <div class="table-wrap"><table class="table" style="font-size:12.5px;">
                    <thead><tr><th>رقم السند</th><th>التاريخ</th><th>المبلغ</th><th>الطريقة</th><th>الدافع</th><th>الاستحقاق التالي</th><th></th></tr></thead>
                    <tbody>${c.payments.map((p) => `
                      <tr>
                        <td><span class="code-chip">${esc(p.receiptNo)}</span></td>
                        <td>${esc(p.date)}</td>
                        <td><strong style="color:#15803d;">${esc(formatPrice(p.amount))}</strong></td>
                        <td>${esc(p.method || '')}${p.reference ? `<div style="font-size:11px;color:var(--text-muted);" dir="ltr">${esc(p.reference)}</div>` : ''}</td>
                        <td>${esc(p.payerName || '—')}</td>
                        <td>${esc(p.dueDate || '—')}</td>
                        <td style="white-space:nowrap;">
                          <button type="button" class="btn btn-outline btn-sm" data-pay-print="${esc(p.id)}">${icon('printer')} سند</button>
                          ${canManage ? `<button type="button" class="btn btn-danger btn-sm" data-pay-del="${esc(p.id)}">${icon('trash')}</button>` : ''}
                        </td>
                      </tr>`).join('')}
                    </tbody>
                  </table></div>
                ` : '<div style="font-size:13px;color:var(--text-muted);">لم تُسجل أي دفعات بعد.</div>'}
              </div>

              ${payeeOptions.length ? `
                <div>
                  <div style="font-weight:800;margin-bottom:6px;">صرف حصص العمولة (سند صرف)</div>
                  <div style="display:flex;flex-direction:column;gap:8px;">
                    ${payeeOptions.map((po) => {
                      const out = paidOut(po.id);
                      const left = Math.max(0, round2(po.due - out));
                      return `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--border-color);border-radius:10px;">
                          <div style="font-size:13px;"><strong>${esc(po.name)}</strong> (${po.id === 'partner' ? 'شريك/وسيط' : 'مسوق'}) — المستحق ${esc(formatPrice(po.due))} • المصروف ${esc(formatPrice(out))} • المتبقي <strong>${esc(formatPrice(left))}</strong></div>
                          ${canManage && left > 0 ? `<button type="button" class="btn btn-accent btn-sm" data-payout="${po.id}" data-payout-amt="${left}" data-payout-name="${esc(po.name)}">إصدار سند صرف ${esc(formatPrice(left))}</button>` : ''}
                        </div>`;
                    }).join('')}
                    ${c.payouts.length ? `
                      <div style="display:flex;flex-wrap:wrap;gap:6px;">
                        ${c.payouts.map((p) => `<button type="button" class="btn btn-outline btn-sm" data-payout-print="${esc(p.id)}">📤 ${esc(p.receiptNo)} — ${esc(p.payeeName)} (${esc(formatPrice(p.amount))})</button>`).join('')}
                      </div>` : ''}
                  </div>
                </div>
              ` : ''}
            </div>
          `,
          footerHtml: `<button type="button" id="pay-close" class="btn btn-outline">إغلاق</button>`
        });

        const commitAndReopen = (msg) => {
          applyPaymentsToContract(c);
          if (!c.payments.length) {
            c.collectedAmount = 0;
            c.remainingAmount = gross;
            c.collectionStatus = 'pending';
          }
          c.updatedAt = new Date().toISOString();
          RE.storage.commit();
          RE.bus.emit('contract:updated', c);
          if (msg) toast(msg, 'success');
          paint();
        };

        modal.querySelector('#pay-close').onclick = closeModal;
        const addBtn = modal.querySelector('#pay-add');
        if (addBtn) {
          addBtn.onclick = () => {
            const amount = round2(modal.querySelector('#pay-amount').value);
            if (!(amount > 0)) return toast('أدخل مبلغ الدفعة', 'warning');
            if (gross > 0 && amount > remaining + 0.001 && !global.confirm('المبلغ أكبر من المتبقي من العمولة. متابعة؟')) return;
            const entry = {
              id: RE.storage.uid('pay'),
              receiptNo: nextVoucherNo(state, 'RC'),
              amount,
              date: modal.querySelector('#pay-date').value || today,
              dueDate: modal.querySelector('#pay-due').value || '',
              method: modal.querySelector('#pay-method').value,
              reference: modal.querySelector('#pay-ref').value.trim(),
              payerName: modal.querySelector('#pay-payer').value.trim(),
              note: modal.querySelector('#pay-note').value.trim(),
              by: RE.auth.getActiveUser()?.name || '',
              createdAt: new Date().toISOString()
            };
            c.payments.push(entry);
            if (entry.dueDate) c.nextPaymentDue = entry.dueDate;
            commitAndReopen(`تم تسجيل الدفعة وإصدار سند القبض ${entry.receiptNo}`);
            openVoucherModal(c.id, entry, 'receipt');
          };
        }
        modal.querySelectorAll('[data-pay-print]').forEach((b) => {
          b.onclick = () => openVoucherModal(c.id, c.payments.find((p) => p.id === b.dataset.payPrint), 'receipt');
        });
        modal.querySelectorAll('[data-pay-del]').forEach((b) => {
          b.onclick = () => {
            const p = c.payments.find((x) => x.id === b.dataset.payDel);
            if (!p || !global.confirm(`حذف الدفعة ${p.receiptNo}؟`)) return;
            c.payments = c.payments.filter((x) => x.id !== p.id);
            commitAndReopen('تم حذف الدفعة وتحديث موقف التحصيل');
            openPaymentsModal(c.id);
          };
        });
        modal.querySelectorAll('[data-payout]').forEach((b) => {
          b.onclick = () => {
            const input = global.prompt(`مبلغ سند الصرف لـ ${b.dataset.payoutName}:`, b.dataset.payoutAmt);
            if (input === null) return;
            const amount = round2(input);
            if (!(amount > 0)) return toast('مبلغ غير صالح', 'warning');
            const entry = {
              id: RE.storage.uid('pout'),
              receiptNo: nextVoucherNo(state, 'PV'),
              role: b.dataset.payout,
              payeeName: b.dataset.payoutName,
              amount,
              date: today,
              method: 'تحويل بنكي',
              note: '',
              by: RE.auth.getActiveUser()?.name || '',
              createdAt: new Date().toISOString()
            };
            c.payouts.push(entry);
            commitAndReopen(`تم إصدار سند الصرف ${entry.receiptNo}`);
            openVoucherModal(c.id, entry, 'payout');
          };
        });
        modal.querySelectorAll('[data-payout-print]').forEach((b) => {
          b.onclick = () => openVoucherModal(c.id, c.payouts.find((p) => p.id === b.dataset.payoutPrint), 'payout');
        });
      }

      function openMonthlyExportModal() {
        const now = new Date();
        const defMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const modal = openModal({
          title: '📊 كشف العمولات الشهري للمحاسب (CSV)',
          size: 'modal-sm',
          bodyHtml: `
            <div class="form-grid">
              <div class="field col-12"><label>الشهر</label><input id="mx-month" type="month" class="input" value="${defMonth}" /></div>
              <div class="col-12" style="font-size:12.5px;color:var(--text-secondary);line-height:1.7;">يتضمن الكشف: العقود المعتمدة في الشهر، سندات القبض والصرف المؤرخة فيه، والإجماليات. يُفتح مباشرة في Excel بترميز عربي سليم.</div>
            </div>`,
          footerHtml: `<button type="button" id="mx-dl" class="btn btn-primary">⬇️ تنزيل الكشف</button><button type="button" id="mx-cancel" class="btn btn-outline">إلغاء</button>`
        });
        modal.querySelector('#mx-cancel').onclick = closeModal;
        modal.querySelector('#mx-dl').onclick = () => {
          const month = modal.querySelector('#mx-month').value || defMonth;
          const csv = buildMonthlyCommissionCsv(state.contracts || [], month);
          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `كشف-العمولات-${month}.csv`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          closeModal();
          toast(`تم تنزيل كشف شهر ${month}`, 'success');
        };
      }

      function openContractDetailModal(contractId) {
        const c = (state.contracts || []).find((x) => x.id === contractId);
        if (!c) return toast('العقد غير موجود', 'danger');
        const dealMeta = getDealTypeMeta(c.dealType);
        const statusMeta = getContractStatusMeta(c.status);
        const colMeta = getCollectionMeta(c.collectionStatus);
        const gross = Number(c.grossCommission || 0);
        const collected = Number(c.collectedAmount || 0);
        const remaining = Math.max(0, Math.round((gross - collected) * 100) / 100);
        const pct = gross > 0 ? Math.min(100, Math.round((collected / gross) * 100)) : 0;

        const partnerObj = c.partnerId ? (state.partners || []).find((p) => p.id === c.partnerId) : null;
        const brokerObj = c.externalBrokerId ? (state.externalBrokers || []).find((b) => b.id === c.externalBrokerId) : null;
        const marketerObj = c.marketerId ? (state.users || []).find((u) => u.id === c.marketerId) : null;
        const linkedProp = c.propertyId ? (state.properties || []).find((p) => p.id === c.propertyId) : null;

        const modal = openModal({
          title: `تفاصيل العقد والعمولة <span class="code-chip" style="margin-right:8px;">${esc(c.code || 'مسودة')}</span>`,
          size: 'modal-lg',
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:14px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-color);">
                <div>
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">
                    <span class="badge ${dealMeta.badge}">${esc(dealMeta.label)}</span>
                    <span class="badge ${statusMeta.badge}">${esc(statusMeta.label)}</span>
                    <span class="badge ${colMeta.badge}">${esc(colMeta.label)}</span>
                  </div>
                  <div style="font-size:16px;font-weight:800;">${esc(c.propertyTitle || 'صفقة عقارية')}</div>
                  <div style="font-size:12.5px;color:var(--text-secondary);">
                    تاريخ العقد: <strong>${esc(formatDate(c.contractDate))}</strong>
                    ${c.startDate || c.endDate ? ` • المدة: <strong>${esc(c.startDate || '—')} ← ${esc(c.endDate || '—')}</strong>` : ''}
                    ${c.approvedByName ? ` • اعتمدها: <strong style="color:#15803d;">${esc(c.approvedByName)}</strong>` : ''}
                    ${c.referenceNo ? ` • رقم الدفتر/المرجع: <strong>${esc(c.referenceNo)}</strong>` : ''}
                    ${linkedProp ? ` • <button type="button" id="cnt-det-open-prop" class="btn btn-ghost btn-sm" style="padding:1px 6px;font-size:12px;">عرض بطاقة العقار (${esc(linkedProp.code)})</button>` : ''}
                  </div>
                </div>
                <div style="text-align:left;">
                  <div style="font-size:12px;color:var(--text-muted);">${c.dealType === 'rent' ? 'قيمة العقد الإيجاري' : 'قيمة الصفقة'}</div>
                  <div style="font-size:20px;font-weight:800;color:var(--brand-primary);">${esc(formatPrice(c.dealAmount))}</div>
                  ${c.dealType === 'rent' ? `<div style="font-size:12px;color:var(--text-secondary);">${esc(formatPrice(c.monthlyRent))}/شهر × ${Number(c.leaseMonths || 12)} شهر</div>` : ''}
                </div>
              </div>

              <div class="grid grid-2">
                <div class="card">
                  <div class="card-header"><h4 class="card-title">${c.dealType === 'rent' ? 'الطرف الأول (المؤجر)' : 'الطرف الأول (البائع)'}</h4></div>
                  <div class="card-body" style="font-size:13.5px;">
                    <div style="font-weight:800;margin-bottom:4px;">${esc(c.firstPartyName || '—')}</div>
                    <div style="color:var(--text-secondary);">الهاتف: <span dir="ltr">${esc(c.firstPartyPhone || '—')}</span></div>
                    <div style="color:var(--text-secondary);">الرقم المدني: <span dir="ltr">${esc(c.firstPartyCivil || '—')}</span></div>
                  </div>
                </div>
                <div class="card">
                  <div class="card-header"><h4 class="card-title">${c.dealType === 'rent' ? 'الطرف الثاني (المستأجر)' : 'الطرف الثاني (المشتري)'}</h4></div>
                  <div class="card-body" style="font-size:13.5px;">
                    <div style="font-weight:800;margin-bottom:4px;">${esc(c.secondPartyName || '—')}</div>
                    <div style="color:var(--text-secondary);">الهاتف: <span dir="ltr">${esc(c.secondPartyPhone || '—')}</span></div>
                    <div style="color:var(--text-secondary);">الرقم المدني: <span dir="ltr">${esc(c.secondPartyCivil || '—')}</span></div>
                  </div>
                </div>
              </div>

              <div class="comm-live-box">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
                  <strong>ملخص توزيع العمولة والأرباح</strong>
                  <span style="font-size:12px;color:var(--text-secondary);">الطرف المتحمل للعمولة: <strong>${esc(getPayerLabel(c.commissionPayer))}</strong></span>
                </div>
                <div class="comm-stat-grid">
                  <div class="comm-stat-item">
                    <span>إجمالي العمولة</span>
                    <strong>${esc(formatPrice(gross))}</strong>
                  </div>
                  <div class="comm-stat-item">
                    <span>الشريك / الوسيط (${esc(partnerObj?.officeName || brokerObj?.name || c.partnerName || 'لا يوجد')})</span>
                    <strong>${esc(formatPrice(c.partnerShare))}</strong>
                  </div>
                  <div class="comm-stat-item">
                    <span>المسوق الداخلي (${esc(marketerObj?.name || c.marketerName || 'لا يوجد')})</span>
                    <strong>${esc(formatPrice(c.marketerShare))}</strong>
                  </div>
                  <div class="comm-stat-item highlight">
                    <span>صافي ربح الشركة</span>
                    <strong>${esc(formatPrice(c.officeNetShare))}</strong>
                  </div>
                </div>
              </div>

              <div style="padding:12px 14px;border-radius:12px;border:1px solid var(--border-color);background:var(--bg-surface);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;flex-wrap:wrap;gap:8px;">
                  <span>نسبة تحصيل العمولة: <strong>${pct}%</strong></span>
                  <span>المحصّل: <strong style="color:#15803d;">${esc(formatPrice(collected))}</strong> • المتبقي: <strong style="color:${remaining > 0 ? '#b91c1c' : '#15803d'};">${esc(formatPrice(remaining))}</strong></span>
                </div>
                <div class="bar-track" style="height:10px;">
                  <div class="bar-fill" style="width:${pct}%;background:${pct >= 100 ? '#15803d' : 'var(--brand-accent)'};"></div>
                </div>
                ${c.paymentNotes ? `<div style="font-size:12.5px;color:var(--text-secondary);margin-top:8px;"><strong>بيان الدفع:</strong> ${esc(c.paymentNotes)}</div>` : ''}
              </div>

              ${Array.isArray(c.auditTrail) && c.auditTrail.length ? `
                <div style="font-size:12px;padding:10px 12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);">
                  <strong>🕒 سجل التدقيق والتغييرات:</strong>
                  <div style="display:flex;flex-direction:column;gap:3px;margin-top:5px;">
                    ${c.auditTrail.slice(0, 8).map((a) => `<div>• <strong>${esc(a.by || 'موظف')}</strong>: ${esc(a.action)} <span style="color:var(--text-muted);">(${formatDate(a.at)})</span></div>`).join('')}
                  </div>
                </div>
              ` : ''}

              ${c.notes ? `
                <div style="font-size:13px;color:var(--text-secondary);padding:10px 12px;border-radius:10px;background:var(--bg-surface-2);">
                  <strong>شروط وملاحظات العقد:</strong>
                  <div style="white-space:pre-line;margin-top:4px;">${esc(c.notes)}</div>
                </div>
              ` : ''}
            </div>
          `,
          footerHtml: `
            ${canApprove && c.status === 'under_review' ? `<button type="button" class="btn btn-primary" id="cnt-det-approve">✓ اعتماد العقد</button>` : ''}
            ${canExport ? `<button type="button" class="btn btn-accent" id="cnt-det-print">${icon('printer')} معاينة وطباعة / PDF</button>` : ''}
            ${c.status !== 'cancelled' && c.status !== 'draft' ? `<button type="button" class="btn btn-primary" id="cnt-det-pay">💰 الدفعات والسندات (${(c.payments || []).length})</button>` : ''}
            ${canManage && c.status !== 'cancelled' && c.status !== 'draft' && !(c.payments || []).length ? `<button type="button" class="btn btn-outline" id="cnt-det-col">تحديث سريع للتحصيل</button>` : ''}
            ${canManage ? `<button type="button" class="btn btn-outline" id="cnt-det-edit">${icon('edit')} تعديل العقد</button>` : ''}
            <button type="button" class="btn btn-ghost" id="cnt-det-close">إغلاق</button>
          `
        });

        const propBtn = modal.querySelector('#cnt-det-open-prop');
        if (propBtn && linkedProp) {
          propBtn.onclick = () => {
            closeModal();
            RE.ui.openPropertyDetailModal(linkedProp.id);
          };
        }
        const apBtn = modal.querySelector('#cnt-det-approve');
        if (apBtn) {
          apBtn.onclick = () => {
            const u = RE.auth.getActiveUser();
            const nowIso = new Date().toISOString();
            c.status = 'active';
            c.approvedByName = u?.name || 'المدير';
            c.approvedAt = nowIso;
            c.updatedAt = nowIso;
            c.auditTrail = Array.isArray(c.auditTrail) ? c.auditTrail : [];
            c.auditTrail.unshift({ at: nowIso, by: c.approvedByName, action: 'اعتماد العقد وتفعيله' });
            RE.storage.commit();
            RE.bus.emit('contract:updated', c);
            closeModal();
            toast(`تم اعتماد العقد [${c.code}] بنجاح`, 'success');
            paint();
          };
        }
        const prBtn = modal.querySelector('#cnt-det-print');
        if (prBtn) prBtn.onclick = () => openContractPrintModal(c.id);
        const payBtn = modal.querySelector('#cnt-det-pay');
        if (payBtn) payBtn.onclick = () => openPaymentsModal(c.id);
        const colBtn = modal.querySelector('#cnt-det-col');
        if (colBtn) colBtn.onclick = () => openQuickCollectionModal(c.id);
        const editBtn = modal.querySelector('#cnt-det-edit');
        if (editBtn) editBtn.onclick = () => openContractFormModal(c);
        modal.querySelector('#cnt-det-close').onclick = closeModal;
      }

      function confirmDeleteContract(contractId) {
        const c = (state.contracts || []).find((x) => x.id === contractId);
        if (!c) return;
        const modal = openModal({
          title: 'تأكيد حذف العقد',
          size: 'modal-sm',
          bodyHtml: `
            <p style="margin:0;font-size:14px;">
              هل أنت متأكد من حذف سجل العقد <strong>[${esc(c.code || 'مسودة')}]</strong> (${esc(c.propertyTitle || 'صفقة')})؟
              لا يمكن التراجع عن الحذف بعد التأكيد.
            </p>
          `,
          footerHtml: `
            <button type="button" id="cnt-confirm-del" class="btn btn-danger">${icon('trash')} حذف نهائي</button>
            <button type="button" id="cnt-cancel-del" class="btn btn-outline">إلغاء</button>
          `
        });
        modal.querySelector('#cnt-cancel-del').onclick = closeModal;
        modal.querySelector('#cnt-confirm-del').onclick = () => {
          state.contracts = (state.contracts || []).filter((x) => x.id !== contractId);
          RE.storage.commit();
          closeModal();
          toast('تم حذف سجل العقد بنجاح', 'info');
          paint();
        };
      }

      function openContractFormModal(editContract = null, prefillPropId = '', prefillRequestId = '') {
        const isEdit = Boolean(editContract);
        const nonDraftProps = (state.properties || []).filter((p) => !p.isDraft || (editContract && p.id === editContract.propertyId));
        const preProp = prefillPropId ? nonDraftProps.find((p) => p.id === prefillPropId) : null;
        const activeRequests = (state.requests || []).filter((r) => r.status !== 'closed' || (editContract && r.id === editContract.requestId));
        const staffUsers = (state.users || []).filter((u) => u.active !== false || (editContract && u.id === editContract.marketerId));
        const partnerOffices = state.partners || [];
        const externalBrokers = state.externalBrokers || [];
        const cur = state.settings?.currency || 'د.ك';

        let defaultDealType = editContract?.dealType || (preProp && (preProp.purpose === 'rent' || preProp.status === 'rented') ? 'rent' : 'sale');
        let defaultPropTitle = editContract?.propertyTitle || (preProp ? `${preProp.code} • ${preProp.typeLabel} - ${preProp.area || preProp.governorate}` : '');
        let defaultDealAmount = editContract?.dealAmount ?? (preProp && defaultDealType === 'sale' ? (preProp.offerAmount || preProp.price || '') : '');
        let defaultMonthlyRent = editContract?.monthlyRent ?? (preProp && defaultDealType === 'rent' ? (preProp.revenue?.actualRent || preProp.revenue?.expectedRent || preProp.offerAmount || preProp.price || '') : '');
        let defaultMarketerId = editContract?.marketerId ?? (preProp?.source?.type === 'direct' ? (preProp.source.marketerId || '') : '');
        let defaultMarketerPct = editContract?.marketerSharePercent ?? (defaultMarketerId ? 20 : 0);

        let defaultPartnerType = editContract?.partnerType || 'none';
        let defaultPartnerId = editContract?.partnerId || '';
        let defaultBrokerId = editContract?.externalBrokerId || '';
        let defaultPartnerPct = editContract?.partnerSplitPercent ?? 50;
        if (!editContract && preProp?.source) {
          if (preProp.source.type === 'indirect' && preProp.source.partnerId) {
            defaultPartnerType = 'partner_office';
            defaultPartnerId = preProp.source.partnerId;
          } else if (preProp.source.type === 'broker' && preProp.source.externalBrokerId) {
            defaultPartnerType = 'external_broker';
            defaultBrokerId = preProp.source.externalBrokerId;
          }
        }

        const draft = {
          dealType: defaultDealType,
          status: editContract?.status || 'active',
          contractDate: (editContract?.contractDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
          startDate: (editContract?.startDate || '').slice(0, 10),
          endDate: (editContract?.endDate || '').slice(0, 10),
          referenceNo: editContract?.referenceNo || '',
          propertyId: editContract?.propertyId || prefillPropId || '',
          propertyTitle: defaultPropTitle,
          requestId: editContract?.requestId || prefillRequestId || '',
          firstPartyName: editContract?.firstPartyName || '',
          firstPartyPhone: editContract?.firstPartyPhone || '',
          firstPartyCivil: editContract?.firstPartyCivil || '',
          secondPartyName: editContract?.secondPartyName || (prefillRequestId ? ((state.requests || []).find((r) => r.id === prefillRequestId)?.clientName || '') : ''),
          secondPartyPhone: editContract?.secondPartyPhone || (prefillRequestId ? ((state.requests || []).find((r) => r.id === prefillRequestId)?.phone || '') : ''),
          secondPartyCivil: editContract?.secondPartyCivil || '',
          dealAmount: defaultDealAmount,
          commissionMode: editContract?.commissionMode || 'percent',
          commissionRate: editContract?.commissionRate ?? (defaultDealType === 'rent' ? 5 : 1),
          fixedCommission: editContract?.fixedCommission ?? '',
          monthlyRent: defaultMonthlyRent,
          leaseMonths: editContract?.leaseMonths ?? 12,
          rentCommissionMode: editContract?.rentCommissionMode || 'half_month',
          commissionPayer: editContract?.commissionPayer || 'buyer',
          partnerType: defaultPartnerType,
          partnerId: defaultPartnerId,
          externalBrokerId: defaultBrokerId,
          partnerSplitMode: editContract?.partnerSplitMode || 'percent',
          partnerSplitPercent: defaultPartnerPct,
          partnerFixedAmount: editContract?.partnerFixedAmount ?? '',
          marketerId: defaultMarketerId,
          marketerSplitMode: editContract?.marketerSplitMode || 'percent',
          marketerSharePercent: defaultMarketerPct,
          marketerFixedAmount: editContract?.marketerFixedAmount ?? '',
          collectionStatus: editContract?.collectionStatus || 'pending',
          collectedAmount: editContract?.collectedAmount ?? 0,
          paymentNotes: editContract?.paymentNotes || '',
          notes: editContract?.notes || '',
          autoUpdateLinkedStatus: !isEdit
        };

        const modal = openModal({
          title: isEdit ? `تعديل العقد [<span class="code-chip">${esc(editContract.code || 'مسودة')}</span>]` : 'تسجيل عقد / صفقة عقارية جديدة',
          size: 'modal-lg',
          bodyHtml: `
            <form id="cnt-form" class="form-grid" novalidate>
              <div class="field col-12">
                <label>نوع العقد / الصفقة</label>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn ${draft.dealType === 'sale' ? 'btn-primary' : 'btn-outline'}" data-cf-deal="sale">🏷️ عقد بيع</button>
                  <button type="button" class="btn ${draft.dealType === 'rent' ? 'btn-primary' : 'btn-outline'}" data-cf-deal="rent">🔑 عقد إيجار</button>
                  <button type="button" class="btn ${draft.dealType === 'exchange' ? 'btn-primary' : 'btn-outline'}" data-cf-deal="exchange">🔄 عقد مقايضة / بدل</button>
                </div>
              </div>

              <div class="field col-4">
                <label>حالة العقد</label>
                <select id="cf-status" class="select">
                  ${RE.CONTRACT_STATUSES.map((s) => `<option value="${s.id}" ${draft.status === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field col-4">
                <label>تاريخ العقد <span class="req">*</span></label>
                <input id="cf-date" type="date" class="input" dir="ltr" value="${esc(draft.contractDate)}" required />
              </div>
              <div class="field col-4">
                <label>رقم الدفتر / المرجع الرسمي (اختياري)</label>
                <input id="cf-ref" class="input" dir="ltr" placeholder="BK-2026-014" value="${esc(draft.referenceNo)}" />
              </div>
              <div class="field col-6">
                <label>تاريخ بداية العقد (اختياري)</label>
                <input id="cf-start-date" type="date" class="input" dir="ltr" value="${esc(draft.startDate)}" />
              </div>
              <div class="field col-6">
                <label>تاريخ انتهاء العقد (اختياري)</label>
                <input id="cf-end-date" type="date" class="input" dir="ltr" value="${esc(draft.endDate)}" />
              </div>

              <div class="field col-6">
                <label>ربط بعقار من المخزون</label>
                <select id="cf-property-id" class="select">
                  <option value="">عقار خارجي / إدخال يدوي</option>
                  ${nonDraftProps.map((p) => `<option value="${esc(p.id)}" ${draft.propertyId === p.id ? 'selected' : ''}>${esc(p.code)} — ${esc(p.typeLabel)} (${esc(p.area || p.governorate)})</option>`).join('')}
                </select>
              </div>
              <div class="field col-6">
                <label>وصف / مسمى العقار في العقد <span class="req">*</span></label>
                <input id="cf-property-title" class="input" placeholder="مثال: H-0001 • بيت في الشامية" value="${esc(draft.propertyTitle)}" required />
              </div>

              <div class="field col-12">
                <label>ربط بطلب عميل قائم (اختياري — يعبئ بيانات المشتري/المستأجر تلقائياً)</label>
                <select id="cf-request-id" class="select">
                  <option value="">— بدون ربط بطلب محدد —</option>
                  ${activeRequests.map((r) => `<option value="${esc(r.id)}" ${draft.requestId === r.id ? 'selected' : ''}>${esc(r.clientName)} (${esc(r.phone)}) — ${esc(r.typeLabel || 'عقار')} ${esc(r.area || '')}</option>`).join('')}
                </select>
              </div>

              <!-- Parties -->
              <div class="col-12" style="background:var(--bg-surface-2);padding:12px;border-radius:12px;border:1px solid var(--border-color);">
                <div style="font-weight:800;font-size:13.5px;margin-bottom:10px;color:var(--brand-primary);">بيانات أطراف العقد</div>
                <div class="form-grid">
                  <div class="field col-4">
                    <label id="lbl-party-1">${draft.dealType === 'rent' ? 'الطرف الأول (المؤجر) *' : 'الطرف الأول (البائع) *'}</label>
                    <input id="cf-p1-name" class="input" placeholder="الاسم الكامل" value="${esc(draft.firstPartyName)}" required />
                  </div>
                  <div class="field col-4">
                    <label>هاتف الطرف الأول</label>
                    <input id="cf-p1-phone" class="input" dir="ltr" placeholder="99xxxxxx" value="${esc(draft.firstPartyPhone)}" />
                  </div>
                  <div class="field col-4">
                    <label>الرقم المدني للطرف الأول</label>
                    <input id="cf-p1-civil" class="input" dir="ltr" placeholder="12 رقم" value="${esc(draft.firstPartyCivil)}" />
                  </div>

                  <div class="field col-4">
                    <label id="lbl-party-2">${draft.dealType === 'rent' ? 'الطرف الثاني (المستأجر) *' : 'الطرف الثاني (المشتري) *'}</label>
                    <input id="cf-p2-name" class="input" placeholder="الاسم الكامل" value="${esc(draft.secondPartyName)}" required />
                  </div>
                  <div class="field col-4">
                    <label>هاتف الطرف الثاني</label>
                    <input id="cf-p2-phone" class="input" dir="ltr" placeholder="99xxxxxx" value="${esc(draft.secondPartyPhone)}" />
                  </div>
                  <div class="field col-4">
                    <label>الرقم المدني للطرف الثاني</label>
                    <input id="cf-p2-civil" class="input" dir="ltr" placeholder="12 رقم" value="${esc(draft.secondPartyCivil)}" />
                  </div>
                </div>
              </div>

              <!-- Deal & Commission Calculator -->
              <div class="col-12" style="padding:14px;border-radius:12px;border:1px solid var(--border-color);">
                <div style="font-weight:800;font-size:13.5px;margin-bottom:10px;color:var(--brand-primary);">قيمة الصفقة واحتساب العمولة (وفق الأعراف الكويتية)</div>
                <div id="cf-sale-fields" class="form-grid ${draft.dealType === 'sale' ? '' : 'hidden'}">
                  <div class="field col-4">
                    <label>قيمة صفقة البيع (${esc(cur)}) <span class="req">*</span></label>
                    <input id="cf-deal-amount" type="number" min="0" step="any" class="input" dir="ltr" value="${esc(draft.dealAmount)}" />
                  </div>
                  <div class="field col-4">
                    <label>آلية احتساب عمولة البيع</label>
                    <select id="cf-sale-comm-mode" class="select">
                      <option value="percent" ${draft.commissionMode === 'percent' ? 'selected' : ''}>نسبة مئوية (افتراضي 1%)</option>
                      <option value="fixed" ${draft.commissionMode === 'fixed' ? 'selected' : ''}>مبلغ مقطوع (${esc(cur)})</option>
                    </select>
                  </div>
                  <div class="field col-4" id="cf-sale-rate-wrap">
                    <label>نسبة العمولة (%)</label>
                    <input id="cf-sale-rate" type="number" min="0" step="0.05" class="input" dir="ltr" value="${esc(draft.dealType === 'sale' ? draft.commissionRate : 1)}" />
                  </div>
                </div>

                <div id="cf-rent-fields" class="form-grid ${draft.dealType === 'rent' ? '' : 'hidden'}">
                  <div class="field col-3">
                    <label>الإيجار الشهري (${esc(cur)}) <span class="req">*</span></label>
                    <input id="cf-monthly-rent" type="number" min="0" step="any" class="input" dir="ltr" value="${esc(draft.monthlyRent)}" />
                  </div>
                  <div class="field col-3">
                    <label>مدة العقد (بالأشهر)</label>
                    <input id="cf-lease-months" type="number" min="1" step="1" class="input" dir="ltr" value="${esc(draft.leaseMonths)}" />
                  </div>
                  <div class="field col-3">
                    <label>آلية عمولة الإيجار</label>
                    <select id="cf-rent-comm-mode" class="select">
                      <option value="half_month" ${draft.rentCommissionMode === 'half_month' ? 'selected' : ''}>نصف شهر إيجار (افتراضي)</option>
                      <option value="one_month" ${draft.rentCommissionMode === 'one_month' ? 'selected' : ''}>شهر إيجار كامل</option>
                      <option value="percent" ${draft.rentCommissionMode === 'percent' ? 'selected' : ''}>نسبة % من إجمالي العقد</option>
                      <option value="fixed" ${draft.rentCommissionMode === 'fixed' ? 'selected' : ''}>مبلغ مقطوع (${esc(cur)})</option>
                    </select>
                  </div>
                  <div class="field col-3" id="cf-rent-rate-wrap">
                    <label>نسبة العمولة (%)</label>
                    <input id="cf-rent-rate" type="number" min="0" step="0.1" class="input" dir="ltr" value="${esc(draft.dealType === 'rent' ? draft.commissionRate : 5)}" />
                  </div>
                </div>

                <div class="form-grid" style="margin-top:10px;">
                  <div class="field col-4" id="cf-fixed-comm-wrap">
                    <label>مبلغ العمولة المقطوع (${esc(cur)})</label>
                    <input id="cf-fixed-comm" type="number" min="0" step="any" class="input" dir="ltr" value="${esc(draft.fixedCommission)}" />
                  </div>
                  <div class="field col-4">
                    <label>الطرف المتحمل للعمولة</label>
                    <select id="cf-payer-side" class="select">
                      ${RE.COMMISSION_PAYER_SIDES.map((p) => `<option value="${p.id}" ${draft.commissionPayer === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
                    </select>
                  </div>
                </div>

                <!-- Splits -->
                <hr style="border:none;border-top:1px dashed var(--border-color);margin:14px 0;" />
                <div class="form-grid">
                  <div class="field col-4">
                    <label>مشاركة / مناصفة خارجية</label>
                    <select id="cf-partner-type" class="select">
                      <option value="none" ${draft.partnerType === 'none' ? 'selected' : ''}>بدون — صفقة مباشرة للشركة 100%</option>
                      <option value="partner_office" ${draft.partnerType === 'partner_office' ? 'selected' : ''}>مكتب عقاري متعاون</option>
                      <option value="external_broker" ${draft.partnerType === 'external_broker' ? 'selected' : ''}>وسيط عقاري خارجي</option>
                    </select>
                  </div>
                  <div class="field col-4 ${draft.partnerType === 'partner_office' ? '' : 'hidden'}" id="cf-partner-office-wrap">
                    <label>اختر المكتب المتعاون</label>
                    <select id="cf-partner-id" class="select">
                      <option value="">— اختر مكتباً —</option>
                      ${partnerOffices.map((p) => `<option value="${esc(p.id)}" ${draft.partnerId === p.id ? 'selected' : ''}>${esc(p.officeName)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field col-4 ${draft.partnerType === 'external_broker' ? '' : 'hidden'}" id="cf-ext-broker-wrap">
                    <label>اختر الوسيط الخارجي</label>
                    <select id="cf-ext-broker-id" class="select">
                      <option value="">— اختر وسيطاً —</option>
                      ${externalBrokers.map((b) => `<option value="${esc(b.id)}" ${draft.externalBrokerId === b.id ? 'selected' : ''}>${esc(b.name)} (${esc(b.phone)})</option>`).join('')}
                    </select>
                  </div>
                  <div class="field col-2 ${draft.partnerType === 'none' ? 'hidden' : ''}" id="cf-partner-mode-wrap">
                    <label>حصة الشريك</label>
                    <select id="cf-partner-split-mode" class="select">
                      <option value="percent" ${draft.partnerSplitMode === 'percent' ? 'selected' : ''}>نسبة %</option>
                      <option value="fixed" ${draft.partnerSplitMode === 'fixed' ? 'selected' : ''}>مبلغ (${esc(cur)})</option>
                    </select>
                  </div>
                  <div class="field col-2 ${draft.partnerType === 'none' ? 'hidden' : ''}" id="cf-partner-val-wrap">
                    <label id="lbl-partner-val">${draft.partnerSplitMode === 'fixed' ? `المبلغ (${esc(cur)})` : 'النسبة %'}</label>
                    <input id="cf-partner-pct" type="number" min="0" max="100" step="0.5" class="input ${draft.partnerSplitMode === 'fixed' ? 'hidden' : ''}" dir="ltr" value="${esc(draft.partnerSplitPercent)}" />
                    <input id="cf-partner-fixed" type="number" min="0" step="any" class="input ${draft.partnerSplitMode === 'fixed' ? '' : 'hidden'}" dir="ltr" value="${esc(draft.partnerFixedAmount)}" />
                  </div>

                  <div class="field col-4">
                    <label>المسوق الداخلي المسؤول</label>
                    <select id="cf-marketer-id" class="select">
                      <option value="">— بدون نسبة مسوق داخلي —</option>
                      ${staffUsers.map((u) => `<option value="${esc(u.id)}" ${draft.marketerId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field col-4 ${draft.marketerId ? '' : 'hidden'}" id="cf-marketer-mode-wrap">
                    <label>آلية حصة المسوق (من نصيب الشركة)</label>
                    <select id="cf-marketer-split-mode" class="select">
                      <option value="percent" ${draft.marketerSplitMode === 'percent' ? 'selected' : ''}>نسبة مئوية %</option>
                      <option value="fixed" ${draft.marketerSplitMode === 'fixed' ? 'selected' : ''}>مبلغ ثابت (${esc(cur)})</option>
                    </select>
                  </div>
                  <div class="field col-4 ${draft.marketerId ? '' : 'hidden'}" id="cf-marketer-val-wrap">
                    <label id="lbl-marketer-val">${draft.marketerSplitMode === 'fixed' ? `مبلغ المسوق (${esc(cur)})` : 'نسبة المسوق %'}</label>
                    <input id="cf-marketer-pct" type="number" min="0" max="100" step="0.5" class="input ${draft.marketerSplitMode === 'fixed' ? 'hidden' : ''}" dir="ltr" value="${esc(draft.marketerSharePercent)}" />
                    <input id="cf-marketer-fixed" type="number" min="0" step="any" class="input ${draft.marketerSplitMode === 'fixed' ? '' : 'hidden'}" dir="ltr" value="${esc(draft.marketerFixedAmount)}" />
                  </div>
                </div>

                <!-- Live Summary -->
                <div class="comm-live-box" id="cnt-live-summary" style="margin-top:14px;"></div>

                <!-- Collection -->
                <div class="form-grid" style="margin-top:12px;">
                  <div class="field col-4">
                    <label>حالة تحصيل العمولة</label>
                    <select id="cf-collection-status" class="select">
                      ${RE.COMMISSION_COLLECTION_STATUSES.map((s) => `<option value="${s.id}" ${draft.collectionStatus === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field col-4">
                    <label>المبلغ المحصّل فعلياً (${esc(cur)})</label>
                    <input id="cf-collected-amount" type="number" min="0" step="any" class="input" dir="ltr" value="${esc(draft.collectedAmount)}" />
                  </div>
                  <div class="field col-4">
                    <label>طريقة الدفع / رقم الشيك</label>
                    <input id="cf-payment-notes" class="input" placeholder="كي نت / شيك مصدق / تحويل..." value="${esc(draft.paymentNotes)}" />
                  </div>
                </div>
              </div>

              <div class="field col-12">
                <label>شروط وملاحظات العقد</label>
                <textarea id="cf-contract-notes" class="textarea" style="min-height:66px;" placeholder="مثال: استلام العربون، موعد التسليم في كاتب العدل، شروط الإيجار...">${esc(draft.notes)}</textarea>
              </div>

              <div class="col-12" id="cf-auto-link-wrap" style="${draft.propertyId && (draft.status === 'active' || draft.status === 'completed') ? '' : 'display:none;'}">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);">
                  <input id="cf-auto-update-linked" type="checkbox" ${draft.autoUpdateLinkedStatus ? 'checked' : ''} />
                  <span id="cf-auto-link-label">تحديث حالة العقار المرتبط تلقائياً إلى "${draft.dealType === 'rent' ? 'مؤجر' : 'مباع'}" وإغلاق طلب العميل المرتبط</span>
                </label>
              </div>
            </form>
          `,
          footerHtml: `
            <button type="submit" form="cnt-form" class="btn btn-primary">${isEdit ? 'حفظ تعديلات العقد' : 'اعتماد وحفظ العقد'}</button>
            <button type="button" id="cnt-form-cancel" class="btn btn-outline">إلغاء</button>
          `
        });

        const getEl = (sel) => modal.querySelector(sel);
        let dealType = draft.dealType;

        function readCalcInput() {
          const saleMode = getEl('#cf-sale-comm-mode').value;
          const rentMode = getEl('#cf-rent-comm-mode').value;
          const marketerId = getEl('#cf-marketer-id').value;
          const marketerObj = staffUsers.find((u) => u.id === marketerId);
          return {
            dealType,
            dealAmount: getEl('#cf-deal-amount').value,
            commissionMode: saleMode,
            commissionRate: dealType === 'rent' ? getEl('#cf-rent-rate').value : getEl('#cf-sale-rate').value,
            fixedCommission: getEl('#cf-fixed-comm').value,
            monthlyRent: getEl('#cf-monthly-rent').value,
            leaseMonths: getEl('#cf-lease-months').value,
            rentCommissionMode: rentMode,
            partnerType: getEl('#cf-partner-type').value,
            partnerSplitMode: getEl('#cf-partner-split-mode').value,
            partnerSplitPercent: getEl('#cf-partner-pct').value,
            partnerFixedAmount: getEl('#cf-partner-fixed').value,
            marketerId,
            marketerName: marketerObj?.name || '',
            marketerSplitMode: getEl('#cf-marketer-split-mode').value,
            marketerSharePercent: getEl('#cf-marketer-pct').value,
            marketerFixedAmount: getEl('#cf-marketer-fixed').value,
            collectionStatus: getEl('#cf-collection-status').value,
            collectedAmount: getEl('#cf-collected-amount').value
          };
        }

        function syncVisibilityAndLiveBox() {
          const saleMode = getEl('#cf-sale-comm-mode').value;
          const rentMode = getEl('#cf-rent-comm-mode').value;
          const pType = getEl('#cf-partner-type').value;
          const pSplitMode = getEl('#cf-partner-split-mode').value;
          const mId = getEl('#cf-marketer-id').value;
          const mSplitMode = getEl('#cf-marketer-split-mode').value;
          const colStatus = getEl('#cf-collection-status').value;
          const stVal = getEl('#cf-status').value;
          const propIdVal = getEl('#cf-property-id').value;

          getEl('#cf-sale-fields').classList.toggle('hidden', dealType !== 'sale');
          getEl('#cf-rent-fields').classList.toggle('hidden', dealType !== 'rent');
          getEl('#cf-sale-rate-wrap').classList.toggle('hidden', dealType !== 'sale' || saleMode !== 'percent');
          getEl('#cf-rent-rate-wrap').classList.toggle('hidden', dealType !== 'rent' || rentMode !== 'percent');
          const showFixedComm = (dealType === 'sale' && saleMode === 'fixed') || (dealType === 'rent' && rentMode === 'fixed');
          getEl('#cf-fixed-comm-wrap').classList.toggle('hidden', !showFixedComm);

          getEl('#lbl-party-1').textContent = dealType === 'rent' ? 'الطرف الأول (المؤجر) *' : 'الطرف الأول (البائع) *';
          getEl('#lbl-party-2').textContent = dealType === 'rent' ? 'الطرف الثاني (المستأجر) *' : 'الطرف الثاني (المشتري) *';

          getEl('#cf-partner-office-wrap').classList.toggle('hidden', pType !== 'partner_office');
          getEl('#cf-ext-broker-wrap').classList.toggle('hidden', pType !== 'external_broker');
          getEl('#cf-partner-mode-wrap').classList.toggle('hidden', pType === 'none');
          getEl('#cf-partner-val-wrap').classList.toggle('hidden', pType === 'none');
          getEl('#lbl-partner-val').textContent = pSplitMode === 'fixed' ? `المبلغ (${cur})` : 'النسبة %';
          getEl('#cf-partner-pct').classList.toggle('hidden', pSplitMode === 'fixed');
          getEl('#cf-partner-fixed').classList.toggle('hidden', pSplitMode !== 'fixed');

          getEl('#cf-marketer-mode-wrap').classList.toggle('hidden', !mId);
          getEl('#cf-marketer-val-wrap').classList.toggle('hidden', !mId);
          getEl('#lbl-marketer-val').textContent = mSplitMode === 'fixed' ? `مبلغ المسوق (${cur})` : 'نسبة المسوق %';
          getEl('#cf-marketer-pct').classList.toggle('hidden', mSplitMode === 'fixed');
          getEl('#cf-marketer-fixed').classList.toggle('hidden', mSplitMode !== 'fixed');

          const autoWrap = getEl('#cf-auto-link-wrap');
          const showAutoLink = Boolean(propIdVal && (stVal === 'active' || stVal === 'completed'));
          autoWrap.style.display = showAutoLink ? '' : 'none';
          getEl('#cf-auto-link-label').textContent = `تحديث حالة العقار المرتبط تلقائياً إلى "${dealType === 'rent' ? 'مؤجر' : 'مباع'}" وإغلاق طلب العميل المرتبط`;

          const calcInput = readCalcInput();
          const calc = RE.calculateContractCommission(calcInput);
          const colAmtEl = getEl('#cf-collected-amount');
          if (colStatus === 'collected') {
            colAmtEl.value = calc.grossCommission;
            colAmtEl.readOnly = true;
          } else if (colStatus === 'pending') {
            colAmtEl.value = 0;
            colAmtEl.readOnly = true;
          } else {
            colAmtEl.readOnly = false;
          }

          getEl('#cnt-live-summary').innerHTML = `
            <div class="comm-stat-grid">
              <div class="comm-stat-item">
                <span>${dealType === 'rent' ? 'إجمالي قيمة العقد الإيجاري' : 'قيمة الصفقة'}</span>
                <strong>${esc(formatPrice(calc.dealAmount))}</strong>
              </div>
              <div class="comm-stat-item">
                <span>إجمالي العمولة المستحقة</span>
                <strong>${esc(formatPrice(calc.grossCommission))}</strong>
              </div>
              <div class="comm-stat-item">
                <span>حصة الشريك / الوسيط</span>
                <strong>${esc(formatPrice(calc.partnerShare))}</strong>
              </div>
              <div class="comm-stat-item">
                <span>حصة المسوق الداخلي</span>
                <strong>${esc(formatPrice(calc.marketerShare))}</strong>
              </div>
              <div class="comm-stat-item highlight">
                <span>صافي ربح الشركة</span>
                <strong>${esc(formatPrice(calc.officeNetShare))}</strong>
              </div>
              <div class="comm-stat-item">
                <span>المتبقي للتحصيل</span>
                <strong style="color:${calc.remainingAmount > 0 ? '#b45309' : '#15803d'};">${esc(formatPrice(calc.remainingAmount))}</strong>
              </div>
            </div>
          `;
        }

        syncVisibilityAndLiveBox();

        modal.querySelectorAll('[data-cf-deal]').forEach((btn) => {
          btn.onclick = () => {
            dealType = btn.dataset.cfDeal;
            modal.querySelectorAll('[data-cf-deal]').forEach((b) => {
              b.className = `btn ${b === btn ? 'btn-primary' : 'btn-outline'}`;
            });
            syncVisibilityAndLiveBox();
          };
        });

        getEl('#cf-property-id').onchange = () => {
          const pId = getEl('#cf-property-id').value;
          const prop = nonDraftProps.find((x) => x.id === pId);
          if (prop) {
            getEl('#cf-property-title').value = `${prop.code} • ${prop.typeLabel} - ${prop.area || prop.governorate}`;
            const propPrice = prop.offerAmount || prop.price || 0;
            if (dealType === 'sale' && propPrice) {
              getEl('#cf-deal-amount').value = propPrice;
            }
            if (dealType === 'rent') {
              const rentGuess = prop.revenue?.actualRent || prop.revenue?.expectedRent || propPrice || '';
              if (rentGuess) getEl('#cf-monthly-rent').value = rentGuess;
            }
            const src = prop.source || {};
            if (src.marketerId) {
              getEl('#cf-marketer-id').value = src.marketerId;
              if (!Number(getEl('#cf-marketer-pct').value)) getEl('#cf-marketer-pct').value = 20;
            }
            if (src.type === 'indirect' && src.partnerId) {
              getEl('#cf-partner-type').value = 'partner_office';
              getEl('#cf-partner-id').value = src.partnerId;
              if (!Number(getEl('#cf-partner-pct').value)) getEl('#cf-partner-pct').value = 50;
            } else if (src.type === 'broker' && src.externalBrokerId) {
              getEl('#cf-partner-type').value = 'external_broker';
              getEl('#cf-ext-broker-id').value = src.externalBrokerId;
              if (!Number(getEl('#cf-partner-pct').value)) getEl('#cf-partner-pct').value = 50;
            } else if (src.type === 'direct') {
              getEl('#cf-partner-type').value = 'none';
            }
          }
          syncVisibilityAndLiveBox();
        };

        getEl('#cf-request-id').onchange = () => {
          const reqId = getEl('#cf-request-id').value;
          const req = activeRequests.find((r) => r.id === reqId);
          if (req) {
            if (!getEl('#cf-p2-name').value.trim()) getEl('#cf-p2-name').value = req.clientName || '';
            if (!getEl('#cf-p2-phone').value.trim()) getEl('#cf-p2-phone').value = req.phone || '';
          }
        };

        getEl('#cf-marketer-id').onchange = () => {
          if (getEl('#cf-marketer-id').value && !Number(getEl('#cf-marketer-pct').value)) {
            getEl('#cf-marketer-pct').value = 20;
          }
          syncVisibilityAndLiveBox();
        };

        modal.querySelectorAll('#cnt-form input, #cnt-form select').forEach((el) => {
          if (el.id !== 'cf-property-id' && el.id !== 'cf-request-id' && el.id !== 'cf-marketer-id') {
            el.addEventListener('input', syncVisibilityAndLiveBox);
            el.addEventListener('change', syncVisibilityAndLiveBox);
          }
        });

        getEl('#cnt-form-cancel').onclick = closeModal;

        getEl('#cnt-form').onsubmit = async (e) => {
          e.preventDefault();
          const statusVal = getEl('#cf-status').value;
          const propTitle = getEl('#cf-property-title').value.trim();
          const p1Name = getEl('#cf-p1-name').value.trim();
          const p2Name = getEl('#cf-p2-name').value.trim();
          const calcInput = readCalcInput();
          const calc = RE.calculateContractCommission(calcInput);

          if (!propTitle) return toast('يرجى إدخال مسمى أو وصف العقار', 'warning');
          if (statusVal !== 'draft') {
            if (!p1Name || !p2Name) return toast('يرجى إدخال اسم الطرف الأول والطرف الثاني', 'warning');
            const sDate = getEl('#cf-start-date')?.value || '';
            const eDate = getEl('#cf-end-date')?.value || '';
            if (sDate && eDate && eDate < sDate) {
              return toast('تاريخ انتهاء العقد يجب أن يكون بعد تاريخ البداية', 'warning');
            }
            const pIdPre = getEl('#cf-property-id').value;
            if (!isEdit && pIdPre && statusVal !== 'draft' && statusVal !== 'cancelled') {
              const dupCnt = (state.contracts || []).find((x) => x.propertyId === pIdPre && x.status !== 'cancelled' && x.status !== 'draft');
              if (dupCnt && !global.confirm(`تنبيه: يوجد عقد مسجل مسبقاً لهذا العقار [${dupCnt.code}]. هل تريد تسجيل عقد إضافي؟`)) {
                return;
              }
            }
            if (dealType === 'sale' && calc.dealAmount <= 0) return toast('يرجى إدخال قيمة صفقة البيع', 'warning');
            if (dealType === 'rent' && calc.monthlyRent <= 0) return toast('يرجى إدخال قيمة الإيجار الشهري', 'warning');
          }

          const submitBtn = modal.querySelector('button[type="submit"]');
          submitBtn.disabled = true;

          try {
            let finalCode = editContract?.code || '';
            if (statusVal === 'draft') {
              if (!finalCode) finalCode = `DRAFT-${Date.now().toString(36).slice(-5).toUpperCase()}`;
            } else if (!finalCode || finalCode.startsWith('DRAFT-')) {
              finalCode = RE.cloud?.isReady?.()
                ? await RE.cloud.allocateServerContractCode('CN')
                : RE.numbering.allocateNextContractCode('CN');
            }

            const pId = getEl('#cf-property-id').value;
            const linkedProp = nonDraftProps.find((x) => x.id === pId);
            const rId = getEl('#cf-request-id').value;
            const mId = getEl('#cf-marketer-id').value;
            const mUser = staffUsers.find((u) => u.id === mId);
            const partnerTypeVal = getEl('#cf-partner-type').value;
            const partnerIdVal = partnerTypeVal === 'partner_office' ? getEl('#cf-partner-id').value : '';
            const brokerIdVal = partnerTypeVal === 'external_broker' ? getEl('#cf-ext-broker-id').value : '';
            const partnerObj = partnerOffices.find((p) => p.id === partnerIdVal);
            const brokerObj = externalBrokers.find((b) => b.id === brokerIdVal);
            const activeUser = RE.auth.getActiveUser();
            const nowIso = new Date().toISOString();

            const record = {
              ...(editContract || {}),
              id: editContract?.id || RE.storage.uid('cnt'),
              code: finalCode,
              dealType,
              status: statusVal,
              collectionStatus: calcInput.collectionStatus,
              contractDate: getEl('#cf-date').value || nowIso.slice(0, 10),
              startDate: sDate,
              endDate: eDate,
              auditTrail: [
                { at: nowIso, by: activeUser?.name || 'المستخدم', action: isEdit ? 'تعديل بيانات العقد' : 'إنشاء العقد' },
                ...(Array.isArray(editContract?.auditTrail) ? editContract.auditTrail : [])
              ],
              referenceNo: getEl('#cf-ref').value.trim(),
              propertyId: pId,
              propertyCode: linkedProp?.code || editContract?.propertyCode || '',
              propertyTitle: propTitle,
              requestId: rId,
              firstPartyName: p1Name,
              firstPartyPhone: getEl('#cf-p1-phone').value.trim(),
              firstPartyCivil: getEl('#cf-p1-civil').value.trim(),
              secondPartyName: p2Name,
              secondPartyPhone: getEl('#cf-p2-phone').value.trim(),
              secondPartyCivil: getEl('#cf-p2-civil').value.trim(),
              dealAmount: calc.dealAmount,
              monthlyRent: calc.monthlyRent,
              leaseMonths: calc.leaseMonths,
              commissionMode: calcInput.commissionMode,
              rentCommissionMode: calcInput.rentCommissionMode,
              commissionRate: Number(calcInput.commissionRate) || 0,
              fixedCommission: Number(calcInput.fixedCommission) || 0,
              commissionPayer: getEl('#cf-payer-side').value,
              partnerType: partnerTypeVal,
              partnerId: partnerIdVal,
              externalBrokerId: brokerIdVal,
              partnerName: partnerObj?.officeName || brokerObj?.name || '',
              partnerSplitMode: calcInput.partnerSplitMode,
              partnerSplitPercent: Number(calcInput.partnerSplitPercent) || 0,
              partnerFixedAmount: Number(calcInput.partnerFixedAmount) || 0,
              partnerShare: calc.partnerShare,
              marketerId: mId,
              marketerName: mUser?.name || '',
              marketerSplitMode: calcInput.marketerSplitMode,
              marketerSharePercent: Number(calcInput.marketerSharePercent) || 0,
              marketerFixedAmount: Number(calcInput.marketerFixedAmount) || 0,
              marketerShare: calc.marketerShare,
              grossCommission: calc.grossCommission,
              officeNetShare: calc.officeNetShare,
              collectedAmount: calc.collectedAmount,
              remainingAmount: calc.remainingAmount,
              paymentNotes: getEl('#cf-payment-notes').value.trim(),
              notes: getEl('#cf-contract-notes').value.trim(),
              enteredByUserId: editContract?.enteredByUserId || activeUser?.id || '',
              enteredByName: editContract?.enteredByName || activeUser?.name || 'المستخدم',
              createdAt: editContract?.createdAt || nowIso,
              updatedAt: nowIso
            };

            applyPaymentsToContract(record);

            if (isEdit) {
              const idx = (state.contracts || []).findIndex((x) => x.id === record.id);
              if (idx >= 0) state.contracts[idx] = record;
              else state.contracts.unshift(record);
            } else {
              state.contracts.unshift(record);
            }

            const shouldAutoLink = getEl('#cf-auto-update-linked')?.checked && (statusVal === 'active' || statusVal === 'completed');
            if (shouldAutoLink && linkedProp) {
              linkedProp.status = dealType === 'sale' ? 'sold' : 'rented';
              if (dealType === 'sale') {
                linkedProp.saleInfo = {
                  saleDate: record.contractDate,
                  actualSalePrice: record.dealAmount,
                  infoSource: `عقد مسجل ${record.code}`
                };
              }
              linkedProp.changeLog = Array.isArray(linkedProp.changeLog) ? linkedProp.changeLog : [];
              linkedProp.changeLog.unshift({
                id: RE.storage.uid('chg'),
                at: nowIso,
                userId: activeUser?.id || '',
                userName: activeUser?.name || 'المستخدم',
                summary: `تحديث تلقائي للحالة إلى "${dealType === 'sale' ? 'مباع' : 'مؤجر'}" بموجب العقد ${record.code}`
              });
              linkedProp.updatedAt = nowIso;
              linkedProp.updatedByName = activeUser?.name || '';
            }
            if (shouldAutoLink && rId) {
              const reqObj = (state.requests || []).find((r) => r.id === rId);
              if (reqObj && reqObj.status !== 'closed') {
                reqObj.status = 'closed';
                reqObj.updatedAt = nowIso;
              }
            }

            RE.storage.commit();
            RE.bus.emit(isEdit ? 'contract:updated' : 'contract:created', record);
            closeModal();
            toast(isEdit ? `تم تحديث العقد [${record.code}] بنجاح` : `تم اعتماد وحفظ العقد [${record.code}] بنجاح`, 'success');
            paint();
          } finally {
            submitBtn.disabled = false;
          }
        };
      }

      function getFiltered() {
        const q = filters.q.trim().toLowerCase();
        return (state.contracts || []).filter((c) => {
          if (activeScopeTab === 'sale' && (c.dealType !== 'sale' || c.status === 'draft')) return false;
          if (activeScopeTab === 'rent' && (c.dealType !== 'rent' || c.status === 'draft')) return false;
          if (activeScopeTab === 'exchange' && (c.dealType !== 'exchange' || c.status === 'draft')) return false;
          if (activeScopeTab === 'pending_collection') {
            if (c.status === 'draft' || c.status === 'cancelled' || c.collectionStatus === 'collected' || Number(c.grossCommission || 0) <= 0) return false;
          }
          if (activeScopeTab === 'draft' && c.status !== 'draft') return false;
          if (activeScopeTab === 'all' && c.status === 'draft') return false;

          if (filters.status && c.status !== filters.status) return false;
          if (filters.marketerId && c.marketerId !== filters.marketerId) return false;
          if (q) {
            const hay = `${c.code} ${c.referenceNo || ''} ${c.propertyCode || ''} ${c.propertyTitle || ''} ${c.firstPartyName || ''} ${c.firstPartyPhone || ''} ${c.firstPartyCivil || ''} ${c.secondPartyName || ''} ${c.secondPartyPhone || ''} ${c.secondPartyCivil || ''} ${c.partnerName || ''} ${c.marketerName || ''} ${c.notes || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      }

      function paint() {
        const all = state.contracts || [];
        const validDeals = all.filter((c) => c.status !== 'draft' && c.status !== 'cancelled');
        const saleValid = validDeals.filter((c) => c.dealType === 'sale');
        const rentValid = validDeals.filter((c) => c.dealType === 'rent');

        const totalVolume = validDeals.reduce((s, c) => s + Number(c.dealAmount || 0), 0);
        const totalGross = validDeals.reduce((s, c) => s + Number(c.grossCommission || 0), 0);
        const totalOfficeNet = validDeals.reduce((s, c) => s + Number(c.officeNetShare || 0), 0);
        const totalCollected = validDeals.reduce((s, c) => s + Number(c.collectedAmount || 0), 0);
        const totalRemaining = Math.max(0, totalGross - totalCollected);
        const totalMarketers = validDeals.reduce((s, c) => s + Number(c.marketerShare || 0), 0);
        const totalPartners = validDeals.reduce((s, c) => s + Number(c.partnerShare || 0), 0);

        const allNonDraft = all.filter((c) => c.status !== 'draft');
        const saleCountTab = allNonDraft.filter((c) => c.dealType === 'sale').length;
        const rentCountTab = allNonDraft.filter((c) => c.dealType === 'rent').length;
        const exCountTab = allNonDraft.filter((c) => c.dealType === 'exchange').length;
        const canSeeAcc = RE.auth.can('accounting.view') || RE.auth.can('accounting.manage') || RE.auth.can('contracts.view');
        const canSeeComm = RE.auth.can('commissions.view') || RE.auth.can('contracts.view');
        const mainTabsHtml = `
          <div class="tabs" style="margin-bottom:14px;">
            <button type="button" class="tab-btn ${activeMainSection === 'contracts' ? 'active' : ''}" data-main-sec="contracts">📄 العقود والصفقات (${all.length})</button>
            ${canSeeAcc ? `<button type="button" class="tab-btn ${activeMainSection === 'accounting' ? 'active' : ''}" data-main-sec="accounting">💳 المعاملات المحاسبية (${(state.accountingTransactions || []).length})</button>` : ''}
            ${canSeeComm ? `<button type="button" class="tab-btn ${activeMainSection === 'commissions' ? 'active' : ''}" data-main-sec="commissions">💰 العمولات ومستحقات الوسطاء</button>` : ''}
            ${canSeeAcc ? `<button type="button" class="tab-btn ${activeMainSection === 'reports' ? 'active' : ''}" data-main-sec="reports">📈 التقارير المالية</button>` : ''}
          </div>
          <div id="fin-sub-host"></div>
        `;
        if (activeMainSection !== 'contracts' && RE.financialLedger) {
          container.innerHTML = mainTabsHtml;
          container.querySelectorAll('[data-main-sec]').forEach((b) => {
            b.onclick = () => { activeMainSection = b.dataset.mainSec; paint(); };
          });
          const subHost = container.querySelector('#fin-sub-host');
          if (activeMainSection === 'accounting') RE.financialLedger.renderAccountingTab(subHost, { onRefresh: paint });
          else if (activeMainSection === 'commissions') RE.financialLedger.renderCommissionsTab(subHost, { openPaymentsModal });
          else if (activeMainSection === 'reports') RE.financialLedger.renderFinancialReportsTab(subHost);
          return;
        }
        const pendingColCount = validDeals.filter((c) => c.collectionStatus !== 'collected' && Number(c.grossCommission || 0) > 0).length;
        const draftCount = all.filter((c) => c.status === 'draft').length;

        const list = getFiltered();
        const staffUsers = state.users || [];

        container.innerHTML = `
          ${mainTabsHtml}
          <div class="grid grid-4" style="margin-bottom:18px;">
            <div class="kpi-card">
              <div>
                <div class="kpi-label">العقود والصفقات المعتمدة</div>
                <div class="kpi-value">${validDeals.length}</div>
                <div class="kpi-meta">بيع: ${saleValid.length} • إيجار: ${rentValid.length} • إجمالي: ${esc(formatPrice(totalVolume))}</div>
              </div>
              <div class="kpi-icon">${icon('contract')}</div>
            </div>
            <div class="kpi-card accent">
              <div>
                <div class="kpi-label">صافي عمولات الشركة</div>
                <div class="kpi-value">${esc(formatPrice(totalOfficeNet))}</div>
                <div class="kpi-meta">إجمالي العمولات: ${esc(formatPrice(totalGross))}</div>
              </div>
              <div class="kpi-icon">${icon('chart')}</div>
            </div>
            <div class="kpi-card success">
              <div>
                <div class="kpi-label">العمولات المحصّلة</div>
                <div class="kpi-value">${esc(formatPrice(totalCollected))}</div>
                <div class="kpi-meta">متبقي للتحصيل: ${esc(formatPrice(totalRemaining))}</div>
              </div>
              <div class="kpi-icon">${icon('sparkles')}</div>
            </div>
            <div class="kpi-card info">
              <div>
                <div class="kpi-label">حصص المسوقين والشركاء</div>
                <div class="kpi-value">${esc(formatPrice(totalMarketers + totalPartners))}</div>
                <div class="kpi-meta">مسوقون: ${esc(formatPrice(totalMarketers))} • شركاء: ${esc(formatPrice(totalPartners))}</div>
              </div>
              <div class="kpi-icon">${icon('handshake')}</div>
            </div>
          </div>

          <div class="tabs">
            <button type="button" class="tab-btn ${activeScopeTab === 'all' ? 'active' : ''}" data-cnt-tab="all">جميع العقود (${allNonDraft.length})</button>
            <button type="button" class="tab-btn ${activeScopeTab === 'sale' ? 'active' : ''}" data-cnt-tab="sale">عقود البيع (${saleCountTab})</button>
            <button type="button" class="tab-btn ${activeScopeTab === 'rent' ? 'active' : ''}" data-cnt-tab="rent">عقود الإيجار (${rentCountTab})</button>
            <button type="button" class="tab-btn ${activeScopeTab === 'exchange' ? 'active' : ''}" data-cnt-tab="exchange">عقود المقايضة (${exCountTab})</button>
            <button type="button" class="tab-btn ${activeScopeTab === 'pending_collection' ? 'active' : ''}" data-cnt-tab="pending_collection">قيد التحصيل (${pendingColCount})</button>
            <button type="button" class="tab-btn ${activeScopeTab === 'draft' ? 'active' : ''}" data-cnt-tab="draft">مسودات (${draftCount})</button>
          </div>

          <div class="toolbar">
            <div class="toolbar-filters">
              <input id="cnt-search" class="input" type="search" placeholder="بحث برقم العقد، العقار، البائع، المشتري، الهاتف..." value="${esc(filters.q)}" style="min-width:250px;" />
              <select id="cnt-status-filter" class="select">
                <option value="">كل الحالات</option>
                ${RE.CONTRACT_STATUSES.map((s) => `<option value="${s.id}" ${filters.status === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
              </select>
              <select id="cnt-marketer-filter" class="select">
                <option value="">كل المسوقين</option>
                ${staffUsers.map((u) => `<option value="${esc(u.id)}" ${filters.marketerId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
              </select>
            </div>
            <div class="toolbar-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
              ${canExport ? '<button id="cnt-monthly-csv" class="btn btn-outline">📊 كشف العمولات الشهري (CSV للمحاسب)</button>' : ''}
              ${canManage ? `<button id="cnt-add-btn" class="btn btn-primary">+ تسجيل عقد / صفقة جديدة</button>` : ''}
            </div>
          </div>

          ${list.length ? `
            <div class="card">
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>رقم العقد</th>
                      <th>النوع والتاريخ</th>
                      <th>العقار</th>
                      <th>أطراف العقد</th>
                      <th>قيمة الصفقة</th>
                      <th>توزيع العمولة</th>
                      <th>التحصيل والحالة</th>
                      <th>الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list.map((c) => {
                      const dMeta = getDealTypeMeta(c.dealType);
                      const sMeta = getContractStatusMeta(c.status);
                      const cMeta = getCollectionMeta(c.collectionStatus);
                      const rem = Math.max(0, Number(c.grossCommission || 0) - Number(c.collectedAmount || 0));
                      return `
                        <tr>
                          <td>
                            <span class="code-chip">${esc(c.code || 'مسودة')}</span>
                            ${c.referenceNo ? `<div style="font-size:11px;color:var(--text-muted);margin-top:3px;" dir="ltr">${esc(c.referenceNo)}</div>` : ''}
                          </td>
                          <td>
                            <span class="badge ${dMeta.badge}">${esc(dMeta.label)}</span>
                            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${esc(formatDate(c.contractDate))}</div>
                          </td>
                          <td>
                            <div style="font-weight:700;">${esc(c.propertyTitle || '—')}</div>
                            ${c.partnerName ? `<div style="font-size:11.5px;color:var(--text-secondary);">مناصفة: ${esc(c.partnerName)}</div>` : ''}
                          </td>
                          <td>
                            <div style="font-size:12.5px;"><strong>1:</strong> ${esc(c.firstPartyName || '—')}</div>
                            <div style="font-size:12.5px;color:var(--text-secondary);"><strong>2:</strong> ${esc(c.secondPartyName || '—')}</div>
                          </td>
                          <td>
                            <strong>${esc(formatPrice(c.dealAmount))}</strong>
                            ${c.dealType === 'rent' ? `<div style="font-size:11.5px;color:var(--text-secondary);">${esc(formatPrice(c.monthlyRent))}/شهر</div>` : ''}
                          </td>
                          <td>
                            <div>الإجمالي: <strong>${esc(formatPrice(c.grossCommission))}</strong></div>
                            <div style="font-size:11.5px;color:var(--brand-primary);font-weight:700;">صافي المكتب: ${esc(formatPrice(c.officeNetShare))}</div>
                            ${(Number(c.marketerShare) > 0 || Number(c.partnerShare) > 0) ? `
                              <div style="font-size:11px;color:var(--text-muted);">
                                ${Number(c.partnerShare) > 0 ? `شريك: ${esc(formatPrice(c.partnerShare))} ` : ''}
                                ${Number(c.marketerShare) > 0 ? `• مسوق: ${esc(formatPrice(c.marketerShare))}` : ''}
                              </div>
                            ` : ''}
                          </td>
                          <td>
                            <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start;">
                              <span class="badge ${cMeta.badge}">${esc(cMeta.label)}</span>
                              <span class="badge ${sMeta.badge}">${esc(sMeta.label)}</span>
                              ${rem > 0 && c.status !== 'cancelled' && c.status !== 'draft' ? `<span style="font-size:11px;color:#b45309;font-weight:700;">متبقي: ${esc(formatPrice(rem))}</span>` : ''}
                            </div>
                          </td>
                          <td>
                            <div style="display:flex;gap:5px;flex-wrap:wrap;">
                              <button type="button" class="btn btn-outline btn-sm" data-cnt-view="${esc(c.id)}" title="عرض التفاصيل">${icon('eye')}</button>
                              <button type="button" class="btn btn-outline btn-sm" data-cnt-print="${esc(c.id)}" title="طباعة / PDF">${icon('printer')}</button>
                              ${canManage && c.status !== 'cancelled' && c.status !== 'draft' ? `<button type="button" class="btn btn-outline btn-sm" data-cnt-col="${esc(c.id)}" title="الدفعات وسندات القبض والصرف">💰</button>` : ''}
                              ${canManage ? `<button type="button" class="btn btn-outline btn-sm" data-cnt-edit="${esc(c.id)}" title="تعديل">${icon('edit')}</button>` : ''}
                              ${canDelete ? `<button type="button" class="btn btn-danger btn-sm" data-cnt-del="${esc(c.id)}" title="حذف">${icon('trash')}</button>` : ''}
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          ` : `
            <div class="card empty-state">
              <h3>لا توجد عقود مطابقة في هذا القسم</h3>
              <p>يمكنك تسجيل صفقة بيع أو إيجار جديدة واحتساب العمولات وتوزيع الحصص وتوليد ملخص PDF فوري.</p>
              ${canManage ? `<button type="button" id="cnt-empty-add" class="btn btn-primary">+ تسجيل عقد جديد</button>` : ''}
            </div>
          `}
        `;

        container.querySelectorAll('[data-cnt-tab]').forEach((b) => {
          b.onclick = () => {
            activeScopeTab = b.dataset.cntTab;
            paint();
          };
        });

        const searchInput = container.querySelector('#cnt-search');
        searchInput.oninput = (e) => {
          filters.q = e.target.value;
          paint();
          const f = container.querySelector('#cnt-search');
          if (f) {
            f.focus();
            f.setSelectionRange(f.value.length, f.value.length);
          }
        };

        container.querySelector('#cnt-status-filter').onchange = (e) => {
          filters.status = e.target.value;
          paint();
        };
        container.querySelector('#cnt-marketer-filter').onchange = (e) => {
          filters.marketerId = e.target.value;
          paint();
        };

        const addBtn = container.querySelector('#cnt-add-btn');
        if (addBtn) addBtn.onclick = () => openContractFormModal(null);
        const csvBtn = container.querySelector('#cnt-monthly-csv'); if (csvBtn) csvBtn.onclick = openMonthlyExportModal;
        container.querySelectorAll('[data-main-sec]').forEach((b) => { b.onclick = () => { activeMainSection = b.dataset.mainSec; paint(); }; });
        const emptyAddBtn = container.querySelector('#cnt-empty-add');
        if (emptyAddBtn) emptyAddBtn.onclick = () => openContractFormModal(null);

        container.querySelectorAll('[data-cnt-view]').forEach((b) => {
          b.onclick = () => openContractDetailModal(b.dataset.cntView);
        });
        container.querySelectorAll('[data-cnt-print]').forEach((b) => {
          b.onclick = () => openContractPrintModal(b.dataset.cntPrint);
        });
        container.querySelectorAll('[data-cnt-col]').forEach((b) => {
          b.onclick = () => openPaymentsModal(b.dataset.cntCol);
        });
        container.querySelectorAll('[data-cnt-edit]').forEach((b) => {
          b.onclick = () => {
            const target = (state.contracts || []).find((x) => x.id === b.dataset.cntEdit);
            if (target) openContractFormModal(target);
          };
        });
        container.querySelectorAll('[data-cnt-del]').forEach((b) => {
          b.onclick = () => confirmDeleteContract(b.dataset.cntDel);
        });

        if (!consumedParam) {
          consumedParam = true;
          const prefillPropId = params.createForPropertyId || params.newFromPropertyId || '';
          if ((prefillPropId || params.requestId) && canManage) {
            setTimeout(() => openContractFormModal(null, prefillPropId, params.requestId || ''), 40);
          } else if (params.focusId) {
            setTimeout(() => openContractDetailModal(params.focusId), 40);
          }
        }
      }

      paint();
    }
  };
})(window);
