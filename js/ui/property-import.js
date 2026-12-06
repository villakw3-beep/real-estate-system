(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  /* ------------------------------------------------------------------
   * Pure helpers (also unit-testable in Node)
   * ------------------------------------------------------------------ */

  // RFC-4180 style parser: quoted fields, escaped quotes, CRLF/LF, auto delimiter (, ; TAB)
  function detectDelimiter(text) {
    const firstLine = String(text || '').split(/\r?\n/)[0] || '';
    const counts = { ',': 0, ';': 0, '\t': 0 };
    let inQ = false;
    for (const ch of firstLine) {
      if (ch === '"') inQ = !inQ;
      else if (!inQ && ch in counts) counts[ch] += 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0
      ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
      : ',';
  }

  function parseCsv(text, delimiter) {
    let src = String(text || '');
    if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);
    const delim = delimiter || detectDelimiter(src);
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < src.length; i += 1) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') { field += '"'; i += 1; } else { inQuotes = false; }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(field); field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src[i + 1] === '\n') i += 1;
        row.push(field); field = '';
        rows.push(row); row = [];
      } else {
        field += ch;
      }
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows
      .map((r) => r.map((c) => c.trim()))
      .filter((r) => r.some((c) => c !== ''));
  }

  function toLatinDigits(str) {
    return String(str ?? '')
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  }

  function parseNumber(val) {
    const clean = toLatinDigits(val).replace(/[,\s٬]/g, '').replace(/[^\d.\-]/g, '');
    const n = Number(clean);
    return Number.isFinite(n) && clean !== '' ? n : '';
  }

  function normalizeHeader(h) {
    return toLatinDigits(h).replace(/[\u064B-\u0652]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  const FIELD_DEFS = [
    { key: 'type', label: 'نوع العقار', required: true, aliases: ['نوع العقار', 'النوع', 'type', 'property type'] },
    { key: 'governorate', label: 'المحافظة', aliases: ['المحافظه', 'المحافظة', 'governorate', 'gov'] },
    { key: 'area', label: 'المنطقة', required: true, aliases: ['المنطقه', 'المنطقة', 'area', 'district'] },
    { key: 'block', label: 'القطعة', aliases: ['القطعه', 'القطعة', 'قطعه', 'block'] },
    { key: 'street', label: 'الشارع', aliases: ['الشارع', 'شارع', 'street'] },
    { key: 'avenue', label: 'الجادة', aliases: ['الجاده', 'الجادة', 'avenue'] },
    { key: 'plotNumber', label: 'رقم القسيمة / المنزل', aliases: ['رقم القسيمه', 'رقم المنزل', 'القسيمه', 'plot', 'house no'] },
    { key: 'civilNumber', label: 'الرقم الآلي للعنوان', aliases: ['الرقم الالي', 'الرقم المدني', 'الرقم الالي للعنوان', 'paci', 'civil', 'civil number'] },
    { key: 'size', label: 'المساحة (م²)', aliases: ['المساحه', 'المساحة', 'المساحه م2', 'size', 'area m2'] },
    { key: 'sitePosition', label: 'موقع العقار', aliases: ['موقع العقار', 'الموقع', 'position'] },
    { key: 'frontageLength', label: 'الواجهة (م)', aliases: ['الواجهه', 'الواجهة', 'frontage'] },
    { key: 'depth', label: 'العمق (م)', aliases: ['العمق', 'depth'] },
    { key: 'price', label: 'السعر (د.ك)', aliases: ['السعر', 'سعر', 'price', 'السعر المطلوب'] },
    { key: 'offerMode', label: 'نوع العرض', aliases: ['نوع العرض', 'offer', 'offer mode'] },
    { key: 'status', label: 'الحالة', aliases: ['الحاله', 'الحالة', 'status'] },
    { key: 'notes', label: 'ملاحظات', aliases: ['ملاحظات', 'الملاحظات', 'notes', 'وصف'] },
    { key: 'lat', label: 'خط العرض', aliases: ['lat', 'latitude', 'خط العرض'] },
    { key: 'lng', label: 'خط الطول', aliases: ['lng', 'lon', 'longitude', 'خط الطول'] }
  ];

  function autoMapColumns(headers) {
    const mapping = {};
    const normHeaders = headers.map(normalizeHeader);
    FIELD_DEFS.forEach((def) => {
      const aliasNorm = def.aliases.map(normalizeHeader);
      let idx = normHeaders.findIndex((h) => aliasNorm.includes(h));
      if (idx < 0) idx = normHeaders.findIndex((h) => aliasNorm.some((a) => a.length > 2 && h.includes(a)));
      if (idx >= 0 && !Object.values(mapping).includes(idx)) mapping[def.key] = idx;
    });
    return mapping;
  }

  function resolveType(raw, types) {
    const v = normalizeHeader(raw);
    if (!v) return null;
    return types.find((t) => normalizeHeader(t.label) === v || normalizeHeader(t.id) === v || normalizeHeader(t.prefix || '') === v)
      || types.find((t) => normalizeHeader(t.label).includes(v) || v.includes(normalizeHeader(t.label)))
      || null;
  }

  function resolveStatus(raw, statuses) {
    const v = normalizeHeader(raw);
    if (!v) return 'available';
    const hit = statuses.find((s) => normalizeHeader(s.label) === v || s.id === v)
      || statuses.find((s) => normalizeHeader(s.label).includes(v) || v.includes(normalizeHeader(s.label)));
    return hit ? hit.id : 'available';
  }

  function resolveOfferMode(raw, price) {
    const v = normalizeHeader(raw);
    if (v.includes('سوم') || v === 'bid') return 'bid';
    if (v.includes('مراجع') || v === 'review') return 'review';
    if (v.includes('نهائي') || v === 'final') return 'final';
    if (v.includes('حد') || v === 'limit') return 'limit';
    return price ? 'limit' : 'bid';
  }

  /**
   * Validate + transform raw rows into import candidates.
   * @returns {Array<{rowNo, data, errors[], warnings[], duplicateOf}>}
   */
  function buildCandidates(rows, mapping, ctx) {
    const { types = [], statuses = [], existingProperties = [], governorates = {} } = ctx || {};
    const existingCivil = new Map();
    existingProperties.filter((p) => !p.isDraft && p.civilNumber).forEach((p) => {
      existingCivil.set(toLatinDigits(p.civilNumber).replace(/\D/g, ''), p.code || p.id);
    });
    const seenInFile = new Map();
    const get = (r, k) => (mapping[k] !== undefined && mapping[k] !== '' && mapping[k] !== null ? String(r[mapping[k]] ?? '').trim() : '');

    return rows.map((r, i) => {
      const errors = [];
      const warnings = [];
      const typeCfg = resolveType(get(r, 'type'), types);
      if (!typeCfg) errors.push(`نوع العقار غير معروف: «${get(r, 'type') || 'فارغ'}»`);
      const area = get(r, 'area');
      if (!area) errors.push('المنطقة مطلوبة');
      let governorate = get(r, 'governorate');
      if (!governorate && area) {
        governorate = Object.keys(governorates).find((g) => (governorates[g] || []).some((a) => normalizeHeader(a) === normalizeHeader(area))) || '';
        if (!governorate) warnings.push('لم يتم تحديد المحافظة');
      }
      const civilRaw = toLatinDigits(get(r, 'civilNumber')).replace(/\D/g, '');
      let duplicateOf = '';
      if (civilRaw) {
        if (civilRaw.length !== 8) warnings.push(`الرقم الآلي (${civilRaw}) ليس 8 أرقام`);
        if (existingCivil.has(civilRaw)) {
          duplicateOf = existingCivil.get(civilRaw);
          errors.push(`الرقم الآلي مكرر مع العقار [${duplicateOf}]`);
        } else if (seenInFile.has(civilRaw)) {
          duplicateOf = `سطر ${seenInFile.get(civilRaw)}`;
          errors.push(`الرقم الآلي مكرر داخل الملف (${duplicateOf})`);
        } else {
          seenInFile.set(civilRaw, i + 2);
        }
      }
      const price = parseNumber(get(r, 'price'));
      const offerMode = resolveOfferMode(get(r, 'offerMode'), price);
      const size = parseNumber(get(r, 'size'));
      const lat = parseNumber(get(r, 'lat'));
      const lng = parseNumber(get(r, 'lng'));
      const locParts = [governorate, area, get(r, 'block') ? `قطعة ${get(r, 'block')}` : '', get(r, 'avenue') ? `جادة ${get(r, 'avenue')}` : '', get(r, 'street'), get(r, 'plotNumber') ? `رقم ${get(r, 'plotNumber')}` : ''].filter(Boolean);

      return {
        rowNo: i + 2,
        errors,
        warnings,
        duplicateOf,
        data: {
          typeId: typeCfg?.id || '',
          typeLabel: typeCfg?.label || get(r, 'type'),
          governorate,
          area,
          block: get(r, 'block'),
          avenue: get(r, 'avenue'),
          street: get(r, 'street'),
          plotNumber: get(r, 'plotNumber'),
          civilNumber: civilRaw,
          size: size || 0,
          sitePosition: get(r, 'sitePosition'),
          frontageLength: parseNumber(get(r, 'frontageLength')),
          depth: parseNumber(get(r, 'depth')),
          offerMode,
          offerAmount: (offerMode === 'limit' || offerMode === 'final') && price ? price : '',
          price: (offerMode === 'limit' || offerMode === 'final') && price ? price : 0,
          status: resolveStatus(get(r, 'status'), statuses),
          notes: get(r, 'notes'),
          lat: lat || '',
          lng: lng || '',
          locationText: locParts.join(' • ')
        }
      };
    });
  }

  function buildTemplateCsv() {
    const headers = FIELD_DEFS.map((f) => f.label);
    const sample = ['بيت', 'حولي', 'السلام', '3', 'شارع 305', '', '12', '12345678', '400', 'زاوية', '20', '20', '650000', 'حد', 'متاح', 'بيت حكومي مجدد بالكامل', '', ''];
    const esc = (v) => (/[",\n;]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v);
    return '\uFEFF' + [headers, sample].map((r) => r.map(esc).join(',')).join('\r\n');
  }

  const pure = { parseCsv, detectDelimiter, autoMapColumns, buildCandidates, buildTemplateCsv, toLatinDigits, parseNumber, FIELD_DEFS };
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;

  /* ------------------------------------------------------------------
   * Import Modal UI
   * ------------------------------------------------------------------ */
  function downloadText(content, fileName, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  RE.propertyImport = {
    ...pure,
    openImportModal(onDone) {
      if (!RE.auth.can('properties.create')) return RE.ui.toast('لا تملك صلاحية إضافة عقارات', 'warning');
      const { esc, toast, openModal, closeModal } = RE.ui;
      const state = RE.storage.getState();
      const activeUser = RE.auth.getActiveUser();
      let headers = [];
      let dataRows = [];
      let mapping = {};
      let candidates = [];
      let importing = false;

      const modal = openModal({
        title: '📥 استيراد العقارات من Excel / CSV',
        size: 'modal-lg',
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="background:var(--bg-surface-2);border:1px dashed var(--border-color);border-radius:10px;padding:12px;font-size:13px;line-height:1.8;">
              1) نزّل القالب العربي وافتحه في Excel واملأ العقارات (سطر لكل عقار).<br/>
              2) من Excel اختر «حفظ باسم» ← <strong>CSV UTF-8</strong> ثم ارفع الملف هنا.<br/>
              3) راجع المعاينة: الأسطر المكررة بالرقم الآلي أو الناقصة لن تُستورد. يتم تخصيص أكواد متسلسلة تلقائياً.
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button type="button" id="imp-template" class="btn btn-outline btn-sm">⬇️ تنزيل القالب (CSV)</button>
              <label class="btn btn-primary btn-sm" style="cursor:pointer;">📂 اختيار ملف CSV / TSV<input type="file" id="imp-file" accept=".csv,.tsv,.txt,text/csv" style="display:none;" /></label>
              <span id="imp-file-name" style="font-size:12.5px;color:var(--text-muted);"></span>
            </div>
            <div id="imp-mapping"></div>
            <div id="imp-preview"></div>
          </div>
        `,
        footerHtml: `
          <button type="button" id="imp-run" class="btn btn-primary" disabled>استيراد العقارات الصالحة</button>
          <button type="button" id="imp-cancel" class="btn btn-outline">إغلاق</button>
        `
      });

      const ctx = () => ({
        types: state.propertyTypes || RE.DEFAULT_PROPERTY_TYPES || [],
        statuses: RE.PROPERTY_STATUSES || [],
        existingProperties: state.properties || [],
        governorates: RE.GOVERNORATES || {}
      });

      function renderMapping() {
        const box = modal.querySelector('#imp-mapping');
        if (!headers.length) { box.innerHTML = ''; return; }
        box.innerHTML = `
          <details ${Object.keys(mapping).length < 3 ? 'open' : ''} style="border:1px solid var(--border-color);border-radius:10px;padding:10px;">
            <summary style="cursor:pointer;font-weight:800;font-size:13px;">مطابقة الأعمدة (تمت تلقائياً — ${Object.keys(mapping).length} عمود)</summary>
            <div class="form-grid" style="margin-top:10px;">
              ${pure.FIELD_DEFS.map((f) => `
                <div class="field col-3">
                  <label style="font-size:11.5px;">${esc(f.label)}${f.required ? ' <span class="req">*</span>' : ''}</label>
                  <select class="select imp-map" data-key="${f.key}" style="height:34px;font-size:12px;">
                    <option value="">— تجاهل —</option>
                    ${headers.map((h, i) => `<option value="${i}" ${mapping[f.key] === i ? 'selected' : ''}>${esc(h || `عمود ${i + 1}`)}</option>`).join('')}
                  </select>
                </div>`).join('')}
            </div>
          </details>`;
        box.querySelectorAll('.imp-map').forEach((sel) => {
          sel.onchange = () => {
            if (sel.value === '') delete mapping[sel.dataset.key];
            else mapping[sel.dataset.key] = Number(sel.value);
            recompute();
          };
        });
      }

      function recompute() {
        candidates = pure.buildCandidates(dataRows, mapping, ctx());
        const valid = candidates.filter((c) => !c.errors.length);
        const box = modal.querySelector('#imp-preview');
        box.innerHTML = !candidates.length ? '' : `
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <span class="badge badge-neutral">إجمالي الأسطر: ${candidates.length}</span>
            <span class="badge badge-success">صالحة للاستيراد: ${valid.length}</span>
            <span class="badge badge-danger">مرفوضة: ${candidates.length - valid.length}</span>
            <span class="badge badge-warning">مكررة بالرقم الآلي: ${candidates.filter((c) => c.duplicateOf).length}</span>
          </div>
          <div class="table-wrap" style="max-height:300px;overflow:auto;">
            <table class="data-table" style="font-size:12px;">
              <thead><tr><th>سطر</th><th>النوع</th><th>المنطقة</th><th>القطعة</th><th>الرقم الآلي</th><th>المساحة</th><th>السعر</th><th>النتيجة</th></tr></thead>
              <tbody>
                ${candidates.map((c) => `
                  <tr style="${c.errors.length ? 'background:rgba(220,38,38,0.06);' : ''}">
                    <td>${c.rowNo}</td>
                    <td>${esc(c.data.typeLabel || '—')}</td>
                    <td>${esc([c.data.governorate, c.data.area].filter(Boolean).join(' - ') || '—')}</td>
                    <td>${esc(c.data.block || '—')}</td>
                    <td dir="ltr">${esc(c.data.civilNumber || '—')}</td>
                    <td>${c.data.size ? Number(c.data.size).toLocaleString('en-US') : '—'}</td>
                    <td>${c.data.price ? Number(c.data.price).toLocaleString('en-US') : esc(c.data.offerMode === 'bid' ? 'على السوم' : '—')}</td>
                    <td style="font-size:11.5px;">${c.errors.length ? `<span style="color:var(--status-danger);font-weight:700;">✗ ${esc(c.errors.join(' • '))}</span>` : `<span style="color:var(--status-success);font-weight:700;">✓ جاهز</span>${c.warnings.length ? `<div style="color:var(--status-warning);">${esc(c.warnings.join(' • '))}</div>` : ''}`}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>`;
        const runBtn = modal.querySelector('#imp-run');
        runBtn.disabled = !valid.length || importing;
        runBtn.textContent = valid.length ? `استيراد ${valid.length} عقار صالح` : 'استيراد العقارات الصالحة';
      }

      modal.querySelector('#imp-cancel').onclick = closeModal;
      modal.querySelector('#imp-template').onclick = () => downloadText(pure.buildTemplateCsv(), 'قالب-استيراد-العقارات.csv', 'text/csv;charset=utf-8');
      modal.querySelector('#imp-file').onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (/\.xlsx?$/i.test(file.name)) {
          toast('يرجى حفظ ملف Excel بصيغة «CSV UTF-8» ثم رفعه', 'warning');
          return;
        }
        modal.querySelector('#imp-file-name').textContent = file.name;
        const reader = new FileReader();
        reader.onload = () => {
          const rows = pure.parseCsv(String(reader.result || ''));
          if (rows.length < 2) { toast('الملف لا يحتوي على بيانات (يجب أن يحتوي سطر العناوين وسطراً واحداً على الأقل)', 'warning'); return; }
          headers = rows[0];
          dataRows = rows.slice(1);
          if (dataRows.length > 1000) { toast('الحد الأقصى 1000 عقار في المرة الواحدة', 'warning'); dataRows = dataRows.slice(0, 1000); }
          mapping = pure.autoMapColumns(headers);
          renderMapping();
          recompute();
        };
        reader.onerror = () => toast('تعذر قراءة الملف', 'danger');
        reader.readAsText(file, 'UTF-8');
      };

      modal.querySelector('#imp-run').onclick = async () => {
        const valid = candidates.filter((c) => !c.errors.length);
        if (!valid.length || importing) return;
        if (!global.confirm(`سيتم إنشاء ${valid.length} عقار جديد بأكواد متسلسلة. متابعة؟`)) return;
        importing = true;
        const runBtn = modal.querySelector('#imp-run');
        runBtn.disabled = true;
        let done = 0;
        const created = [];
        try {
          for (const c of valid) {
            const code = RE.cloud?.isReady?.()
              ? await RE.cloud.allocateServerCode(c.data.typeId)
              : RE.numbering.allocateNextCode(c.data.typeId);
            const nowIso = new Date().toISOString();
            const prop = {
              id: RE.storage.uid('prop'),
              ...c.data,
              code,
              isDraft: false,
              source: { type: 'direct', marketerId: '', marketerName: '', marketerPhone: '', partnerId: '', partnerName: '', contactId: '', contactName: '', contactPhone: '', externalBrokerId: '', externalBrokerName: '', externalBrokerPhone: '', notes: 'مستورد من ملف CSV' },
              enteredByUserId: activeUser?.id || '',
              enteredByName: activeUser?.name || 'استيراد',
              createdAt: nowIso,
              photos: [], mainPhotoId: '', videos: [], attachments: [],
              googleMapsUrl: c.data.lat && c.data.lng ? RE.adapters.buildExactGoogleMapsUrl(c.data.lat, c.data.lng) : '',
              kuwaitFinderUrl: c.data.civilNumber ? RE.adapters.buildPaciCivilUrl(c.data.civilNumber) : '',
              siteNotes: '', specs: {}, revenue: {}, hasBid: false, bidsHistory: [], saleInfo: null,
              changeLog: [{ id: RE.storage.uid('chg'), at: nowIso, userId: activeUser?.id || '', userName: activeUser?.name || 'مستخدم', summary: 'إضافة عبر الاستيراد الجماعي (CSV)' }],
              shareHistory: []
            };
            state.properties.unshift(prop);
            created.push(prop);
            done += 1;
            runBtn.textContent = `جاري الاستيراد... ${done}/${valid.length}`;
          }
          RE.storage.commit();
          created.forEach((p) => RE.bus.emit('property:created', p));
          if (RE.cloud?.isReady?.()) await RE.cloud.flushQueueNow();
          toast(`✓ تم استيراد ${created.length} عقار بنجاح`, 'success');
          closeModal();
          if (typeof onDone === 'function') onDone(created);
        } catch (err) {
          console.error('[Import] failed:', err);
          if (created.length) RE.storage.commit();
          toast(`توقف الاستيراد بعد ${created.length} عقار: ${err?.message || err}`, 'danger');
          importing = false;
          recompute();
        }
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
