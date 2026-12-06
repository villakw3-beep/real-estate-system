(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  /* ------------------------------------------------------------------
   * Generic printable sheet engine (portrait / landscape A4)
   * Reuses the CORS-safe image pipeline exported by pdf-brochure.js
   * ------------------------------------------------------------------ */
  const SHEET_DIMS = {
    portrait: { wMm: 210, hMm: 297, wPx: 794, hPx: 1123 },
    landscape: { wMm: 297, hMm: 210, wPx: 1123, hPx: 794 }
  };

  function cleanFileName(name) {
    if (RE.pdf?.sanitizeFileName) return RE.pdf.sanitizeFileName(name);
    return String(name || 'document').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'document';
  }

  function baseCss(orientation, extraCss, usePx) {
    const d = SHEET_DIMS[orientation] || SHEET_DIMS.portrait;
    const w = usePx ? `${d.wPx}px` : `${d.wMm}mm`;
    const h = usePx ? `${d.hPx}px` : `${d.hMm}mm`;
    return `
      @page { size: A4 ${orientation}; margin: 0; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      html, body { margin: 0; padding: 0; background: #fff; color: #17201c; direction: rtl; font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif; }
      .ps-sheet { width: ${w}; min-height: ${h}; background: #fff; margin: 0 auto; padding: 9mm 11mm; direction: rtl; font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif; display: flex; flex-direction: column; gap: 8px; }
      ${extraCss || ''}
    `;
  }

  async function printSheet(sheetHtml, { fileName = 'document', orientation = 'portrait', css = '' } = {}) {
    const d = SHEET_DIMS[orientation] || SHEET_DIMS.portrait;
    const cleanName = cleanFileName(fileName);
    const prevTitle = document.title;
    const frame = document.createElement('iframe');
    Object.assign(frame.style, { position: 'fixed', right: '-9999px', bottom: '0', width: `${d.wMm}mm`, height: `${d.hMm}mm`, border: '0' });
    frame.setAttribute('aria-hidden', 'true');
    document.body.appendChild(frame);
    const fDoc = frame.contentDocument || frame.contentWindow.document;
    fDoc.open();
    fDoc.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8" /><title>${RE.ui.esc(cleanName)}</title>
      <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet" />
      <style>${baseCss(orientation, css, false)}</style></head><body>${sheetHtml}</body></html>`);
    fDoc.close();
    if (RE.pdf?.waitForImagesAndFonts) await RE.pdf.waitForImagesAndFonts(fDoc);
    document.title = cleanName;
    const cleanup = () => { document.title = prevTitle; setTimeout(() => frame.remove(), 500); };
    try {
      frame.contentWindow.addEventListener('afterprint', cleanup, { once: true });
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(cleanup, 3000);
    } catch (_) {
      cleanup();
      global.print();
    }
  }

  async function downloadSheetPdf(sheetHtml, { fileName = 'document', orientation = 'portrait', css = '', btnEl = null } = {}) {
    const d = SHEET_DIMS[orientation] || SHEET_DIMS.portrait;
    const cleanName = cleanFileName(fileName);
    const { toast } = RE.ui;
    if (!global.html2canvas || !global.jspdf?.jsPDF) {
      toast('محرك PDF غير متاح حالياً — سيتم فتح نافذة الطباعة (اختر «حفظ PDF»)', 'warning');
      return printSheet(sheetHtml, { fileName, orientation, css });
    }
    const orig = btnEl ? btnEl.innerHTML : '';
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'جاري تجهيز PDF...'; }
    const wrap = document.createElement('div');
    Object.assign(wrap.style, { position: 'fixed', left: '-12000px', top: '0', width: `${d.wPx}px`, background: '#fff', zIndex: '-1' });
    wrap.innerHTML = `<style>${baseCss(orientation, css, true)}</style>${sheetHtml}`;
    document.body.appendChild(wrap);
    try {
      const sheetEl = wrap.querySelector('.ps-sheet');
      if (RE.pdf?.prepareImagesForCanvas) await RE.pdf.prepareImagesForCanvas(sheetEl);
      if (RE.pdf?.waitForImagesAndFonts) await RE.pdf.waitForImagesAndFonts(document);
      const canvas = await global.html2canvas(sheetEl, { scale: 2, useCORS: true, allowTaint: false, backgroundColor: '#ffffff', width: d.wPx, windowWidth: d.wPx });
      const img = canvas.toDataURL('image/jpeg', 0.95);
      const doc = new global.jspdf.jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true });
      const rawH = (canvas.height * d.wMm) / canvas.width;
      if (rawH <= d.hMm) {
        doc.addImage(img, 'JPEG', 0, 0, d.wMm, rawH);
      } else {
        const fittedW = (d.wMm * d.hMm) / rawH;
        doc.addImage(img, 'JPEG', (d.wMm - fittedW) / 2, 0, fittedW, d.hMm);
      }
      doc.save(`${cleanName}.pdf`);
      toast(`تم تنزيل الملف: ${cleanName}.pdf`, 'success');
    } catch (err) {
      console.error('[PrintSheet] PDF error:', err);
      toast('تعذر إنشاء PDF مباشرة — يتم فتح نافذة الطباعة كبديل', 'warning');
      await printSheet(sheetHtml, { fileName, orientation, css });
    } finally {
      wrap.remove();
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; }
    }
  }

  function brandHeaderHtml(settings, rightTitle, rightSub) {
    const { esc } = RE.ui;
    const logo = settings.logoDataUrl
      ? `<img src="${settings.logoDataUrl}" ${/^https?:/i.test(settings.logoDataUrl) ? 'crossorigin="anonymous"' : ''} alt="" />`
      : `<span>${esc((settings.companyName || 'ف').charAt(0))}</span>`;
    return `
      <div class="ps-header">
        <div class="ps-brand">
          <div class="ps-logo">${logo}</div>
          <div>
            <div class="ps-company">${esc(settings.companyName || '')}</div>
            <div class="ps-company-sub">${esc(settings.phone || '')}${settings.email ? ' • ' + esc(settings.email) : ''}</div>
          </div>
        </div>
        <div class="ps-doc-title">
          <div class="ps-doc-main">${rightTitle}</div>
          ${rightSub ? `<div class="ps-doc-sub">${rightSub}</div>` : ''}
        </div>
      </div>`;
  }

  function brandCss(settings) {
    const primary = settings?.primaryColor || '#162d4c';
    const accent = settings?.accentColor || '#c59b43';
    return `
      .ps-header { display:flex; align-items:center; justify-content:space-between; gap:12px; padding-bottom:8px; border-bottom:2.5px solid ${primary}; }
      .ps-brand { display:flex; align-items:center; gap:10px; }
      .ps-logo { width:46px; height:46px; border-radius:11px; background:${primary}; color:#fff; display:flex; align-items:center; justify-content:center; overflow:hidden; font-weight:800; font-size:19px; }
      .ps-logo img { width:100%; height:100%; object-fit:cover; display:block; }
      .ps-company { font-size:16.5px; font-weight:800; color:${primary}; }
      .ps-company-sub { font-size:10.5px; color:#5c6862; direction:ltr; text-align:right; }
      .ps-doc-title { text-align:left; }
      .ps-doc-main { font-size:15px; font-weight:800; color:#fff; background:${primary}; padding:4px 14px; border-radius:8px; border-right:4px solid ${accent}; display:inline-block; }
      .ps-doc-sub { font-size:10.5px; color:#6b7280; margin-top:3px; }
      .ps-footer { margin-top:auto; border-top:2px solid ${accent}; padding-top:6px; font-size:10px; color:#4b5563; display:flex; justify-content:space-between; gap:10px; }
      .ps-primary { color:${primary}; }
      .ps-accent-bg { background:${accent}; }
    `;
  }

  RE.printSheet = { print: printSheet, download: downloadSheetPdf, brandHeaderHtml, brandCss };

  /* ------------------------------------------------------------------
   * Multi-Property Comparison (2 – 4 properties, A4 landscape)
   * ------------------------------------------------------------------ */
  function compareCss(settings, count) {
    const primary = settings?.primaryColor || '#162d4c';
    return `
      ${brandCss(settings)}
      .cmp-table { width:100%; border-collapse:separate; border-spacing:0; table-layout:fixed; font-size:${count >= 4 ? '9.6px' : '10.6px'}; }
      .cmp-table th, .cmp-table td { border-bottom:1px solid #e7e3d8; padding:4px 6px; text-align:center; vertical-align:middle; word-break:break-word; }
      .cmp-table th.cmp-label, .cmp-table td.cmp-label { width:${count >= 4 ? '15%' : '17%'}; text-align:right; background:#f8f6f0; color:#374151; font-weight:800; }
      .cmp-table thead th { background:${primary}; color:#fff; font-weight:800; font-size:11px; padding:6px; }
      .cmp-table thead th.cmp-label { background:${primary}; color:#fff; }
      .cmp-photo { width:100%; height:${count >= 4 ? '30mm' : '36mm'}; border-radius:8px; overflow:hidden; background:#f1efe8; border:1px solid #e2ded3; display:flex; align-items:center; justify-content:center; color:#9ca3af; font-size:10px; }
      .cmp-photo img { width:100%; height:100%; object-fit:cover; display:block; }
      .cmp-code { font-family:ui-monospace,Consolas,monospace; direction:ltr; font-weight:800; }
      .cmp-price { font-size:12px; font-weight:800; color:${primary}; }
      .cmp-best { background:#ecf8f0 !important; color:#11683a; font-weight:800; }
      .cmp-note { font-size:9.5px; color:#6b7280; }
    `;
  }

  function buildCompareRows(props) {
    const cur = RE.storage.getState().settings?.currency || 'د.ك';
    const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
    const rows = [
      { label: 'نوع العقار', get: (p) => p.typeLabel || '—' },
      { label: 'المحافظة / المنطقة', get: (p) => [p.governorate, p.area].filter(Boolean).join(' — ') || '—' },
      { label: 'القطعة / الشارع', get: (p) => [p.block ? `ق ${p.block}` : '', p.street || ''].filter(Boolean).join(' • ') || '—' },
      { label: 'الحالة', get: (p) => RE.ui.getStatusMeta(p.status)?.label || '—' },
      { label: 'المساحة (م²)', get: (p) => { const s = num(p.size || p.siteSize || p.specs?.unitArea); return s ? s.toLocaleString('en-US') : '—'; }, raw: (p) => num(p.size || p.siteSize || p.specs?.unitArea), best: 'max' },
      { label: 'موقع العقار', get: (p) => p.sitePosition || '—' },
      { label: 'الواجهة × العمق', get: (p) => (p.frontageLength || p.depth) ? `${p.frontageLength || '—'} × ${p.depth || '—'} م` : '—' },
      { label: 'السعر المعروض', get: (p) => RE.formatOfferPrice(p), raw: (p) => RE.getValidOfferPrice(p), best: 'min', price: true },
      { label: 'سعر المتر', get: (p) => { const pr = RE.getValidOfferPrice(p); const s = num(p.size || p.siteSize || p.specs?.unitArea); return pr && s ? `${Math.round(pr / s).toLocaleString('en-US')} ${cur}` : '—'; }, raw: (p) => { const pr = RE.getValidOfferPrice(p); const s = num(p.size || p.siteSize || p.specs?.unitArea); return pr && s ? pr / s : null; }, best: 'min' },
      { label: 'الدخل الشهري الفعلي', get: (p) => { const r = RE.calculatePropertyRevenue?.(p); return r?.actualMonthly ? `${r.actualMonthly.toLocaleString('en-US')} ${cur}` : '—'; }, raw: (p) => RE.calculatePropertyRevenue?.(p)?.actualMonthly || null, best: 'max' },
      { label: 'العائد السنوي (ROI)', get: (p) => { const r = RE.calculatePropertyRevenue?.(p); return r?.actualYield ? `${r.actualYield}%` : (r?.expectedYield ? `${r.expectedYield}% (متوقع)` : '—'); }, raw: (p) => { const r = RE.calculatePropertyRevenue?.(p); return Number(r?.actualYield || r?.expectedYield) || null; }, best: 'max' }
    ];
    // Add up to 6 type-specific spec rows that at least one property has
    const specLabels = [];
    const specMaps = props.map((p) => {
      const m = {};
      (RE.pdf?.getSpecsSummaryCells?.(p) || []).forEach((c) => {
        if (['مساحة الأرض', 'عرض الواجهة', 'عمق الأرض', 'موقع العقار'].includes(c.label)) return;
        m[c.label] = c.value;
        if (!specLabels.includes(c.label)) specLabels.push(c.label);
      });
      return m;
    });
    specLabels.slice(0, 7).forEach((lbl) => {
      rows.push({ label: lbl, get: (p) => specMaps[props.indexOf(p)][lbl] || '—' });
    });
    return rows;
  }

  function buildCompareSheet(props, opts) {
    const { esc, formatDate, getPropertyMainPhotoUrl } = RE.ui;
    const settings = RE.storage.getState().settings || {};
    const rows = buildCompareRows(props);
    const head = `<tr><th class="cmp-label">البند</th>${props.map((p) => `<th><span class="cmp-code">${esc(p.code || '')}</span></th>`).join('')}</tr>`;
    const photoRow = opts.showPhotos ? `<tr><td class="cmp-label">الصورة</td>${props.map((p) => {
      const url = getPropertyMainPhotoUrl(p);
      return `<td><div class="cmp-photo">${url ? `<img src="${url}" ${/^https?:/i.test(url) ? 'crossorigin="anonymous"' : ''} alt="" />` : 'بدون صورة'}</div></td>`;
    }).join('')}</tr>` : '';
    const body = rows.filter((r) => opts.showPrice || !r.price).map((r) => {
      let bestIdx = -1;
      if (r.best && opts.highlightBest) {
        const vals = props.map((p) => r.raw(p));
        const valid = vals.filter((v) => v != null);
        if (valid.length >= 2) {
          const target = r.best === 'max' ? Math.max(...valid) : Math.min(...valid);
          bestIdx = vals.indexOf(target);
        }
      }
      return `<tr><td class="cmp-label">${esc(r.label)}</td>${props.map((p, i) => `<td class="${i === bestIdx ? 'cmp-best' : ''} ${r.price ? 'cmp-price' : ''}">${esc(String(r.get(p)))}</td>`).join('')}</tr>`;
    }).join('');
    return `
      <div class="ps-sheet">
        ${brandHeaderHtml(settings, esc(opts.title || 'مقارنة عقارية'), `${props.length} عقارات • ${formatDate(new Date().toISOString())}`)}
        ${opts.clientName ? `<div style="font-size:11.5px;font-weight:700;">مقدمة إلى: <span class="ps-primary">${esc(opts.clientName)}</span></div>` : ''}
        <table class="cmp-table"><thead>${head}</thead><tbody>${photoRow}${body}</tbody></table>
        ${opts.highlightBest ? '<div class="cmp-note">• الخلايا المظللة باللون الأخضر تمثل الأفضلية في البند (أعلى مساحة/عائد أو أقل سعر).</div>' : ''}
        <div class="ps-footer"><span>${esc(settings.companyName || '')} — ${esc(settings.address || 'الكويت')}</span><span dir="ltr">${esc(settings.phone || '')}</span></div>
      </div>`;
  }

  RE.pdfCompare = {
    buildCompareRows,
    openComparisonModal(propertyIds = [], defaults = {}) {
      const { esc, toast, openModal, closeModal } = RE.ui;
      const state = RE.storage.getState();
      const props = (Array.isArray(propertyIds) ? propertyIds : Array.from(propertyIds))
        .map((id) => (state.properties || []).find((p) => p.id === id))
        .filter(Boolean);
      if (props.length < 2) return toast('حدد عقارين على الأقل للمقارنة', 'warning');
      if (props.length > 4) return toast('الحد الأقصى للمقارنة 4 عقارات في الصفحة الواحدة', 'warning');

      const settings = state.settings || {};
      const opts = { title: defaults.title || 'مقارنة عروض عقارية', clientName: defaults.clientName || '', showPhotos: true, showPrice: true, highlightBest: true };
      const fileBase = () => `مقارنة-${props.map((p) => p.code).join('-')}`;
      const css = () => compareCss(settings, props.length);

      const modal = openModal({
        title: `⚖️ مقارنة ${props.length} عقارات — PDF أفقي A4`,
        size: 'modal-lg',
        bodyHtml: `
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px;">
            <input id="cmp-title" class="input" style="flex:1;min-width:200px;" value="${esc(opts.title)}" placeholder="عنوان المقارنة" />
            <input id="cmp-client" class="input" style="flex:1;min-width:180px;" value="${esc(opts.clientName)}" placeholder="اسم العميل (اختياري)" />
            <label style="display:inline-flex;gap:5px;align-items:center;font-size:12.5px;font-weight:700;"><input type="checkbox" id="cmp-photos" checked /> الصور</label>
            <label style="display:inline-flex;gap:5px;align-items:center;font-size:12.5px;font-weight:700;"><input type="checkbox" id="cmp-price" checked /> الأسعار</label>
            <label style="display:inline-flex;gap:5px;align-items:center;font-size:12.5px;font-weight:700;"><input type="checkbox" id="cmp-best" checked /> إبراز الأفضل</label>
          </div>
          <div style="overflow:auto;border:1px solid var(--border-color);border-radius:10px;background:#e9e7e1;padding:10px;max-height:62vh;">
            <div id="cmp-preview" style="transform-origin:top right;"></div>
          </div>
        `,
        footerHtml: `
          <button type="button" id="cmp-dl" class="btn btn-primary">⬇️ تنزيل PDF</button>
          <button type="button" id="cmp-print" class="btn btn-accent">🖨️ طباعة</button>
          <button type="button" id="cmp-close" class="btn btn-outline">إغلاق</button>
        `
      });

      const preview = modal.querySelector('#cmp-preview');
      let html = '';
      function refresh() {
        opts.title = modal.querySelector('#cmp-title').value.trim() || 'مقارنة عروض عقارية';
        opts.clientName = modal.querySelector('#cmp-client').value.trim();
        opts.showPhotos = modal.querySelector('#cmp-photos').checked;
        opts.showPrice = modal.querySelector('#cmp-price').checked;
        opts.highlightBest = modal.querySelector('#cmp-best').checked;
        html = buildCompareSheet(props, opts);
        preview.innerHTML = `<style>${baseCss('landscape', css(), true).replace(/html, body[^}]*}/, '')}</style>${html}`;
      }
      ['#cmp-title', '#cmp-client'].forEach((s) => { modal.querySelector(s).oninput = refresh; });
      ['#cmp-photos', '#cmp-price', '#cmp-best'].forEach((s) => { modal.querySelector(s).onchange = refresh; });
      refresh();

      modal.querySelector('#cmp-close').onclick = closeModal;
      modal.querySelector('#cmp-print').onclick = () => printSheet(html, { fileName: fileBase(), orientation: 'landscape', css: css() });
      const dl = modal.querySelector('#cmp-dl');
      dl.onclick = () => downloadSheetPdf(html, { fileName: fileBase(), orientation: 'landscape', css: css(), btnEl: dl });
    }
  };
})(window);
