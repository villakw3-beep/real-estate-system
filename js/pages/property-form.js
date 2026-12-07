(function () {
  const RE = (window.RE = window.RE || {});
  RE.pages = RE.pages || {};

  function esc(v) {
    return RE.ui && RE.ui.esc ? RE.ui.esc(v) : String(v == null ? '' : v);
  }

  const PURPOSE_LABELS = { rent: 'إيجار', sale: 'بيع', exchange: 'بدل' };
  const CATEGORY_LABELS = { house: 'منزل', plot: 'قسيمة' };
  const SOURCE_LABELS = { direct: 'مباشر', indirect: 'غير مباشر' };
  const RENT_UNIT_LABELS = { floor: 'دور', apartment: 'شقة', building: 'مبنى', chalet: 'شاليه' };

  function defaultTypeIdForCategory(cat) {
    const types = (RE.storage.getState().propertyTypes || []).filter((t) => t.active !== false);
    if (cat === 'plot') {
      const match = types.find((t) => /أرض|قسيمة|land/i.test(t.label || t.id));
      return match ? match.id : (types[0]?.id || 'land');
    }
    const match = types.find((t) => /بيت|منزل|فيلا|house/i.test(t.label || t.id));
    return match ? match.id : (types[0]?.id || 'house');
  }

  function createInitialDraft(existing) {
    if (existing) {
      const specs = existing.specs || {};
      return {
        id: existing.id,
        code: existing.code || '',
        purpose: existing.purpose || 'rent',
        propertyCategory: existing.propertyCategory || (existing.typeId === 'land' ? 'plot' : 'house'),
        plotNo: existing.plotNo || existing.plot_no || '',
        governorate: existing.governorate || '',
        area: existing.area || '',
        sourceType: existing.source?.type || existing.sourceType || 'direct',
        partnerId: existing.source?.partnerId || '',
        ownerOrContactName: existing.ownerOrContactName || existing.ownerName || '',
        ownerPhone: existing.ownerPhone || '',
        rentUnitType: existing.rentUnitType || specs.rentUnitType || 'floor',
        rentSpecs: { ...(specs.rentSpecs || {}), monthlyRent: existing.price || '' },
        saleHouseSpecs: { ...(specs.saleHouseSpecs || {}), size: existing.size || '', price: existing.price || '' },
        salePlotSpecs: { size: existing.size || '', price: existing.price || '' },
        exchangeOfferedSpecs: { ...(existing.exchangeOfferedSpecs || {}) },
        exchangeTargetSpecs: { ...(existing.exchangeTargetSpecs || {}) },
        propertyImageUrl: existing.propertyImageUrl || (existing.images && existing.images[0]?.url) || '',
        krokiFileUrl: existing.krokiFileUrl || '',
        krokiFileType: existing.krokiFileType || '',
        notes: existing.notes || ''
      };
    }
    return {
      id: null,
      code: '',
      purpose: 'rent',
      propertyCategory: 'house',
      plotNo: '',
      governorate: '',
      area: '',
      sourceType: 'direct',
      partnerId: '',
      ownerOrContactName: '',
      ownerPhone: '',
      rentUnitType: 'floor',
      rentSpecs: {},
      saleHouseSpecs: {},
      salePlotSpecs: {},
      exchangeOfferedSpecs: { category: 'house' },
      exchangeTargetSpecs: { anyProperty: false, category: 'house' },
      propertyImageUrl: '',
      krokiFileUrl: '',
      krokiFileType: '',
      notes: ''
    };
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
      reader.readAsDataURL(file);
    });
  }

  RE.pages['property-form'] = {
    title: 'إضافة عقار',
    subtitle: 'إدخال بيانات العقار بشكل متسلسل ومعاينتها قبل الحفظ',
    render(container, params = {}) {
      const state = RE.storage.getState();
      const targetId = params.id || params.editId;
      const existing = targetId ? (state.properties || []).find((p) => p.id === targetId) : null;
      const draft = createInitialDraft(existing);
      let mode = 'edit'; // 'edit' | 'preview'
      let fieldErrors = {};

      function getAreasForGov(gov) {
        if (gov && Array.isArray(RE.GOVERNORATES && RE.GOVERNORATES[gov])) {
          return RE.GOVERNORATES[gov];
        }
        return Object.keys(RE.AREA_COORDS || {});
      }

      function renderError(key) {
        return fieldErrors[key] ? `<div class="field-error" style="color:#b91c1c;font-size:12px;font-weight:700;margin-top:4px;">${esc(fieldErrors[key])}</div>` : '';
      }

      function renderDropZone({ id, title, hint, accept, url, fileType, isKroki }) {
        const hasFile = Boolean(url);
        const isPdf = isKroki && (fileType === 'application/pdf' || String(url).startsWith('data:application/pdf'));
        return `
          <div class="pf-dropzone" data-dz="${id}" style="border:2px dashed ${fieldErrors[id] ? '#b91c1c' : 'var(--border-color)'};border-radius:12px;padding:16px;background:var(--bg-subtle, #f8fafc);text-align:center;transition:border-color .15s;">
            <input type="file" id="${id}-input" accept="${accept}" style="display:none;" />
            <div style="font-weight:700;color:var(--brand-primary);margin-bottom:4px;">${esc(title)}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">${esc(hint)}</div>
            ${hasFile ? `
              <div style="display:flex;flex-direction:column;align-items:center;gap:10px;margin:10px 0;">
                ${isPdf
                  ? `<div style="padding:12px 18px;border-radius:10px;background:#fff;border:1px solid var(--border-color);font-weight:700;color:#b91c1c;">ملف كروكي PDF مرفق</div>`
                  : `<img src="${esc(url)}" alt="${esc(title)}" style="max-height:150px;max-width:100%;border-radius:10px;border:1px solid var(--border-color);object-fit:cover;" />`
                }
                <div style="display:flex;gap:8px;">
                  <button type="button" class="btn btn-outline btn-sm" data-dz-replace="${id}">استبدال</button>
                  <button type="button" class="btn btn-danger btn-sm" data-dz-delete="${id}">حذف</button>
                </div>
              </div>
            ` : `
              <button type="button" class="btn btn-outline btn-sm" data-dz-pick="${id}">اسحب الملف هنا أو اضغط للاختيار</button>
            `}
            ${renderError(id)}
          </div>
        `;
      }

      function renderRentSection() {
        const u = draft.rentUnitType || 'floor';
        const s = draft.rentSpecs || {};
        const unitBtns = ['floor', 'apartment', 'building', 'chalet'].map((key) => `
          <button type="button" class="btn ${u === key ? 'btn-primary' : 'btn-outline'} btn-sm" data-rent-unit="${key}">${RENT_UNIT_LABELS[key]}</button>
        `).join('');

        let fieldsHtml = '';
        if (u === 'floor') {
          fieldsHtml = `
            <div class="field col-4"><label>رقم الدور</label><input class="input" data-rspec="floorNumber" value="${esc(s.floorNumber || '')}" placeholder="مثال: الأول" /></div>
            <div class="field col-4"><label>عدد الغرف</label><input type="number" min="0" class="input" data-rspec="rooms" value="${esc(s.rooms || '')}" /></div>
            <div class="field col-4"><label>عدد الحمامات</label><input type="number" min="0" class="input" data-rspec="bathrooms" value="${esc(s.bathrooms || '')}" /></div>
            <div class="field col-3"><label>الصالة</label><select class="input" data-rspec="livingRoom"><option value="">اختر</option><option value="نعم" ${s.livingRoom === 'نعم' ? 'selected' : ''}>نعم</option><option value="لا" ${s.livingRoom === 'لا' ? 'selected' : ''}>لا</option></select></div>
            <div class="field col-3"><label>المطبخ</label><select class="input" data-rspec="kitchen"><option value="">اختر</option><option value="نعم" ${s.kitchen === 'نعم' ? 'selected' : ''}>نعم</option><option value="لا" ${s.kitchen === 'لا' ? 'selected' : ''}>لا</option></select></div>
            <div class="field col-3"><label>غرفة خادمة</label><select class="input" data-rspec="maidRoom"><option value="">اختر</option><option value="نعم" ${s.maidRoom === 'نعم' ? 'selected' : ''}>نعم</option><option value="لا" ${s.maidRoom === 'لا' ? 'selected' : ''}>لا</option></select></div>
            <div class="field col-3"><label>المصعد</label><select class="input" data-rspec="elevator"><option value="">اختر</option><option value="متوفر" ${s.elevator === 'متوفر' ? 'selected' : ''}>متوفر</option><option value="غير متوفر" ${s.elevator === 'غير متوفر' ? 'selected' : ''}>غير متوفر</option></select></div>
            <div class="field col-6"><label>المواقف</label><input class="input" data-rspec="parking" value="${esc(s.parking || '')}" placeholder="مثال: موقفين مظللين" /></div>
            <div class="field col-6"><label>الإيجار الشهري (د.ك) *</label><input type="number" min="1" step="0.5" class="input" id="pf-rent-price" data-rspec="monthlyRent" value="${esc(s.monthlyRent || '')}" />${renderError('price')}</div>
          `;
        } else if (u === 'apartment') {
          fieldsHtml = `
            <div class="field col-4"><label>رقم الدور</label><input class="input" data-rspec="floorNumber" value="${esc(s.floorNumber || '')}" /></div>
            <div class="field col-4"><label>عدد الغرف</label><input type="number" min="0" class="input" data-rspec="rooms" value="${esc(s.rooms || '')}" /></div>
            <div class="field col-4"><label>عدد الحمامات</label><input type="number" min="0" class="input" data-rspec="bathrooms" value="${esc(s.bathrooms || '')}" /></div>
            <div class="field col-4"><label>الصالة</label><select class="input" data-rspec="livingRoom"><option value="">اختر</option><option value="نعم" ${s.livingRoom === 'نعم' ? 'selected' : ''}>نعم</option><option value="لا" ${s.livingRoom === 'لا' ? 'selected' : ''}>لا</option></select></div>
            <div class="field col-4"><label>المطبخ</label><select class="input" data-rspec="kitchen"><option value="">اختر</option><option value="نعم" ${s.kitchen === 'نعم' ? 'selected' : ''}>نعم</option><option value="لا" ${s.kitchen === 'لا' ? 'selected' : ''}>لا</option></select></div>
            <div class="field col-4"><label>المساحة (م²)</label><input type="number" min="1" class="input" data-rspec="size" value="${esc(s.size || '')}" /></div>
            <div class="field col-4"><label>المصعد</label><select class="input" data-rspec="elevator"><option value="">اختر</option><option value="متوفر" ${s.elevator === 'متوفر' ? 'selected' : ''}>متوفر</option><option value="غير متوفر" ${s.elevator === 'غير متوفر' ? 'selected' : ''}>غير متوفر</option></select></div>
            <div class="field col-4"><label>المواقف</label><input class="input" data-rspec="parking" value="${esc(s.parking || '')}" /></div>
            <div class="field col-4"><label>الإيجار الشهري (د.ك) *</label><input type="number" min="1" step="0.5" class="input" id="pf-rent-price" data-rspec="monthlyRent" value="${esc(s.monthlyRent || '')}" />${renderError('price')}</div>
          `;
        } else if (u === 'building') {
          fieldsHtml = `
            <div class="field col-4"><label>عدد الأدوار</label><input type="number" min="1" class="input" data-rspec="floorsCount" value="${esc(s.floorsCount || '')}" /></div>
            <div class="field col-4"><label>عدد الشقق</label><input type="number" min="1" class="input" data-rspec="apartmentsCount" value="${esc(s.apartmentsCount || '')}" /></div>
            <div class="field col-4"><label>المساحة (م²)</label><input type="number" min="1" class="input" data-rspec="size" value="${esc(s.size || '')}" /></div>
            <div class="field col-4"><label>المصعد</label><select class="input" data-rspec="elevator"><option value="">اختر</option><option value="متوفر" ${s.elevator === 'متوفر' ? 'selected' : ''}>متوفر</option><option value="غير متوفر" ${s.elevator === 'غير متوفر' ? 'selected' : ''}>غير متوفر</option></select></div>
            <div class="field col-4"><label>المواقف</label><input class="input" data-rspec="parking" value="${esc(s.parking || '')}" /></div>
            <div class="field col-4"><label>الإيجار الشهري (د.ك) *</label><input type="number" min="1" step="0.5" class="input" id="pf-rent-price" data-rspec="monthlyRent" value="${esc(s.monthlyRent || '')}" />${renderError('price')}</div>
          `;
        } else {
          fieldsHtml = `
            <div class="field col-4"><label>الموقع / الصف</label><input class="input" data-rspec="locationRow" value="${esc(s.locationRow || '')}" placeholder="مثال: صف أول على البحر" /></div>
            <div class="field col-4"><label>عدد الغرف</label><input type="number" min="0" class="input" data-rspec="rooms" value="${esc(s.rooms || '')}" /></div>
            <div class="field col-4"><label>عدد الحمامات</label><input type="number" min="0" class="input" data-rspec="bathrooms" value="${esc(s.bathrooms || '')}" /></div>
            <div class="field col-3"><label>المساحة (م²)</label><input type="number" min="1" class="input" data-rspec="size" value="${esc(s.size || '')}" /></div>
            <div class="field col-3"><label>حمام سباحة</label><select class="input" data-rspec="pool"><option value="">اختر</option><option value="متوفر" ${s.pool === 'متوفر' ? 'selected' : ''}>متوفر</option><option value="غير متوفر" ${s.pool === 'غير متوفر' ? 'selected' : ''}>غير متوفر</option></select></div>
            <div class="field col-3"><label>نوع الإيجار</label><select class="input" data-rspec="rentPeriod"><option value="يومي" ${s.rentPeriod === 'يومي' ? 'selected' : ''}>يومي</option><option value="شهري" ${!s.rentPeriod || s.rentPeriod === 'شهري' ? 'selected' : ''}>شهري</option><option value="سنوي" ${s.rentPeriod === 'سنوي' ? 'selected' : ''}>سنوي</option></select></div>
            <div class="field col-3"><label>الإيجار (د.ك) *</label><input type="number" min="1" step="0.5" class="input" id="pf-rent-price" data-rspec="monthlyRent" value="${esc(s.monthlyRent || '')}" />${renderError('price')}</div>
          `;
        }

        return `
          <div class="card" style="margin-bottom:16px;">
            <div class="card-header"><h3 class="card-title">مواصفات الإيجار</h3></div>
            <div class="card-body">
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">${unitBtns}</div>
              <div class="form-grid">${fieldsHtml}</div>
            </div>
          </div>
        `;
      }

      function renderSaleSection() {
        if (draft.propertyCategory === 'plot') {
          const p = draft.salePlotSpecs || {};
          return `
            <div class="card" style="margin-bottom:16px;">
              <div class="card-header"><h3 class="card-title">مواصفات القسيمة للبيع</h3></div>
              <div class="card-body">
                <div class="form-grid">
                  <div class="field col-6"><label>المساحة (م²) *</label><input type="number" min="1" class="input" id="pf-sale-plot-size" data-splot="size" value="${esc(p.size || '')}" />${renderError('size')}</div>
                  <div class="field col-6"><label>السعر المطلوب للبيع (د.ك) *</label><input type="number" min="1" class="input" id="pf-sale-plot-price" data-splot="price" value="${esc(p.price || '')}" />${renderError('price')}</div>
                </div>
              </div>
            </div>
          `;
        }
        const h = draft.saleHouseSpecs || {};
        return `
          <div class="card" style="margin-bottom:16px;">
            <div class="card-header"><h3 class="card-title">مواصفات المنزل للبيع</h3></div>
            <div class="card-body">
              <div class="form-grid">
                <div class="field col-4"><label>المساحة (م²) *</label><input type="number" min="1" class="input" id="pf-sale-house-size" data-shouse="size" value="${esc(h.size || '')}" />${renderError('size')}</div>
                <div class="field col-4"><label>عدد الأدوار</label><input type="number" min="1" class="input" data-shouse="floors" value="${esc(h.floors || '')}" /></div>
                <div class="field col-4"><label>عدد الغرف</label><input type="number" min="0" class="input" data-shouse="rooms" value="${esc(h.rooms || '')}" /></div>
                <div class="field col-3"><label>عدد الحمامات</label><input type="number" min="0" class="input" data-shouse="bathrooms" value="${esc(h.bathrooms || '')}" /></div>
                <div class="field col-3"><label>الموقع</label><input class="input" data-shouse="position" value="${esc(h.position || '')}" placeholder="مثال: زاوية / بطن وظهر" /></div>
                <div class="field col-3"><label>السرداب</label><select class="input" data-shouse="basement"><option value="">اختر</option><option value="يوجد" ${h.basement === 'يوجد' ? 'selected' : ''}>يوجد</option><option value="لا يوجد" ${h.basement === 'لا يوجد' ? 'selected' : ''}>لا يوجد</option></select></div>
                <div class="field col-3"><label>المصعد</label><select class="input" data-shouse="elevator"><option value="">اختر</option><option value="يوجد" ${h.elevator === 'يوجد' ? 'selected' : ''}>يوجد</option><option value="لا يوجد" ${h.elevator === 'لا يوجد' ? 'selected' : ''}>لا يوجد</option></select></div>
                <div class="field col-12"><label>السعر المطلوب للبيع (د.ك) *</label><input type="number" min="1" class="input" id="pf-sale-house-price" data-shouse="price" value="${esc(h.price || '')}" />${renderError('price')}</div>
              </div>
            </div>
          </div>
        `;
      }

      function renderExchangeSection() {
        const off = draft.exchangeOfferedSpecs || {};
        const tgt = draft.exchangeTargetSpecs || {};
        const govOptions = Object.keys(RE.GOVERNORATES || {}).map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
        return `
          <div class="card" style="margin-bottom:16px;border-right:4px solid var(--brand-primary);">
            <div class="card-header"><h3 class="card-title">العقار المعروض للبدل</h3></div>
            <div class="card-body">
              <div class="form-grid">
                <div class="field col-4"><label>نوع العقار المعروض</label><select class="input" data-exoff="category"><option value="house" ${off.category !== 'plot' ? 'selected' : ''}>منزل</option><option value="plot" ${off.category === 'plot' ? 'selected' : ''}>قسيمة</option></select></div>
                <div class="field col-4"><label>المحافظة</label><input class="input" data-exoff="governorate" value="${esc(off.governorate || draft.governorate || '')}" /></div>
                <div class="field col-4"><label>المنطقة</label><input class="input" data-exoff="area" value="${esc(off.area || draft.area || '')}" /></div>
                <div class="field col-4"><label>المساحة (م²) *</label><input type="number" min="1" class="input" id="pf-exoff-size" data-exoff="size" value="${esc(off.size || '')}" />${renderError('exOffSize')}</div>
                <div class="field col-4"><label>القيمة التقديرية (د.ك)</label><input type="number" min="0" class="input" data-exoff="estimatedPrice" value="${esc(off.estimatedPrice || '')}" /></div>
                <div class="field col-4"><label>مواصفات مختصرة</label><input class="input" data-exoff="summary" value="${esc(off.summary || '')}" /></div>
              </div>
            </div>
          </div>

          <div class="card" style="margin-bottom:16px;border-right:4px solid var(--brand-accent);">
            <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;">
              <h3 class="card-title">العقار المطلوب للبدل</h3>
              <label style="display:flex;align-items:center;gap:6px;font-weight:700;font-size:13px;cursor:pointer;">
                <input type="checkbox" id="pf-ex-any" ${tgt.anyProperty ? 'checked' : ''} />
                <span>البدل مع أي عقار</span>
              </label>
            </div>
            <div class="card-body">
              ${tgt.anyProperty ? `
                <div style="padding:12px;border-radius:10px;background:#fefce8;border:1px solid #fde047;font-weight:700;color:#854d0e;">
                  المالك منفتح على البدل مع أي عقار مناسب (سيتم عرض «البدل مع أي عقار» في المعاينة والملف).
                </div>
              ` : `
                <div class="form-grid">
                  <div class="field col-4"><label>نوع العقار المطلوب</label><select class="input" data-extgt="category"><option value="house" ${tgt.category !== 'plot' ? 'selected' : ''}>منزل</option><option value="plot" ${tgt.category === 'plot' ? 'selected' : ''}>قسيمة</option></select></div>
                  <div class="field col-4"><label>المحافظة المطلوبة</label><select class="input" data-extgt="governorate"><option value="">أي محافظة</option>${govOptions.replace(`value="${esc(tgt.governorate || '')}"`, `value="${esc(tgt.governorate || '')}" selected`)}</select></div>
                  <div class="field col-4"><label>المنطقة المطلوبة</label><input class="input" data-extgt="area" value="${esc(tgt.area || '')}" placeholder="مثال: جنوب السرة" /></div>
                  <div class="field col-4"><label>المساحة المطلوبة (م²)</label><input type="number" min="0" class="input" data-extgt="size" value="${esc(tgt.size || '')}" /></div>
                  <div class="field col-4"><label>فرق البدل / الميزانية (د.ك)</label><input type="number" class="input" data-extgt="diffBudget" value="${esc(tgt.diffBudget || '')}" /></div>
                  <div class="field col-4"><label>مواصفات مطلوبة</label><input class="input" data-extgt="summary" value="${esc(tgt.summary || '')}" /></div>
                </div>
              `}
            </div>
          </div>
        `;
      }

      function buildPropertyRecord() {
        const typeId = defaultTypeIdForCategory(draft.propertyCategory);
        let price = 0;
        let size = 0;
        if (draft.purpose === 'rent') {
          price = Number(draft.rentSpecs.monthlyRent) || 0;
          size = Number(draft.rentSpecs.size) || 0;
        } else if (draft.purpose === 'sale') {
          if (draft.propertyCategory === 'plot') {
            size = Number(draft.salePlotSpecs.size) || 0;
            price = Number(draft.salePlotSpecs.price) || 0;
          } else {
            size = Number(draft.saleHouseSpecs.size) || 0;
            price = Number(draft.saleHouseSpecs.price) || 0;
          }
        } else {
          size = Number(draft.exchangeOfferedSpecs.size) || 0;
          price = Number(draft.exchangeOfferedSpecs.estimatedPrice) || 0;
        }

        const images = draft.propertyImageUrl ? [{ id: 'img_main', url: draft.propertyImageUrl, name: 'صورة العقار' }] : [];
        return {
          id: draft.id || `prop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          code: draft.code || `P-${draft.plotNo}`,
          typeId,
          typeLabel: CATEGORY_LABELS[draft.propertyCategory] || 'عقار',
          purpose: draft.purpose,
          propertyCategory: draft.propertyCategory,
          plotNo: draft.plotNo,
          plotNumber: draft.plotNo,
          status: existing ? existing.status : 'available',
          isDraft: false,
          governorate: draft.governorate,
          area: draft.area,
          price,
          size,
          ownerOrContactName: draft.ownerOrContactName,
          ownerName: draft.ownerOrContactName,
          ownerPhone: draft.ownerPhone,
          rentUnitType: draft.purpose === 'rent' ? draft.rentUnitType : '',
          exchangeOfferedSpecs: draft.purpose === 'exchange' ? draft.exchangeOfferedSpecs : {},
          exchangeTargetSpecs: draft.purpose === 'exchange' ? draft.exchangeTargetSpecs : {},
          propertyImageUrl: draft.propertyImageUrl,
          krokiFileUrl: draft.krokiFileUrl,
          krokiFileType: draft.krokiFileType,
          photos: existing?.photos || [],
          attachments: existing?.attachments || [],
          images,
          notes: draft.notes,
          source: { type: draft.sourceType, partnerId: draft.sourceType === 'indirect' ? draft.partnerId : '' },
          specs: {
            rentUnitType: draft.rentUnitType,
            rentSpecs: draft.rentSpecs,
            saleHouseSpecs: draft.saleHouseSpecs,
            salePlotSpecs: draft.salePlotSpecs
          },
          createdAt: existing?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      }

      async function validateDraft() {
        fieldErrors = {};
        let firstErrorSelector = null;
        function fail(key, msg, selector) {
          if (!fieldErrors[key]) fieldErrors[key] = msg;
          if (!firstErrorSelector) firstErrorSelector = selector;
        }

        if (!/^[0-9]{1,8}$/.test(draft.plotNo)) {
          fail('plotNo', 'رقم العقار مطلوب (أرقام فقط بحد أقصى 8 خانات).', '#pf-plot-no');
        } else if (RE.sync && typeof RE.sync.checkPlotNoTaken === 'function') {
          const taken = await RE.sync.checkPlotNoTaken(draft.plotNo, draft.id || '');
          if (taken) fail('plotNo', 'رقم العقار مسجل مسبقاً ولا يمكن تكراره.', '#pf-plot-no');
        }

        if (!draft.governorate) fail('governorate', 'يرجى اختيار المحافظة.', '#pf-governorate');
        if (!draft.area) fail('area', 'يرجى اختيار المنطقة.', '#pf-area');
        if (!draft.ownerOrContactName.trim()) fail('ownerOrContactName', 'اسم صاحب العقار أو جهة التواصل مطلوب.', '#pf-owner-name');
        if (!draft.ownerPhone.trim()) fail('ownerPhone', 'رقم الهاتف مطلوب.', '#pf-owner-phone');

        if (draft.purpose === 'rent') {
          if (!(Number(draft.rentSpecs.monthlyRent) > 0)) {
            fail('price', 'يرجى إدخال قيمة الإيجار بشكل صحيح.', '#pf-rent-price');
          }
        } else if (draft.purpose === 'sale') {
          if (draft.propertyCategory === 'plot') {
            if (!(Number(draft.salePlotSpecs.size) > 0)) fail('size', 'المساحة مطلوبة.', '#pf-sale-plot-size');
            if (!(Number(draft.salePlotSpecs.price) > 0)) fail('price', 'السعر المطلوب للبيع مطلوب.', '#pf-sale-plot-price');
          } else {
            if (!(Number(draft.saleHouseSpecs.size) > 0)) fail('size', 'المساحة مطلوبة.', '#pf-sale-house-size');
            if (!(Number(draft.saleHouseSpecs.price) > 0)) fail('price', 'السعر المطلوب للبيع مطلوب.', '#pf-sale-house-price');
          }
        } else if (draft.purpose === 'exchange') {
          if (!(Number(draft.exchangeOfferedSpecs.size) > 0)) {
            fail('exOffSize', 'مساحة العقار المعروض للبدل مطلوبة.', '#pf-exoff-size');
          }
        }

        return { valid: Object.keys(fieldErrors).length === 0, firstErrorSelector };
      }

      function renderPreview() {
        const rec = buildPropertyRecord();
        container.innerHTML = `
          <div class="card" style="max-width:960px;margin:0 auto;">
            <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <div>
                <h2 class="card-title">معاينة بيانات العقار (للقراءة فقط)</h2>
                <div style="font-size:12px;color:var(--text-muted);">راجع جميع البيانات قبل الحفظ النهائي</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                ${RE.DocumentActions ? RE.DocumentActions.renderButtons() : ''}
                <button type="button" class="btn btn-outline btn-sm" id="pf-back-edit-btn">تعديل</button>
                <button type="button" class="btn btn-primary btn-sm" id="pf-confirm-save-btn">حفظ</button>
              </div>
            </div>
            <div class="card-body">
              <div class="doc-kv-grid" style="gap:12px 20px;">
                <div class="doc-kv-item"><span class="doc-kv-label">نوع العملية:</span><span class="doc-kv-val">${esc(PURPOSE_LABELS[rec.purpose])}</span></div>
                <div class="doc-kv-item"><span class="doc-kv-label">نوع العقار:</span><span class="doc-kv-val">${esc(CATEGORY_LABELS[rec.propertyCategory])}</span></div>
                <div class="doc-kv-item"><span class="doc-kv-label">رقم العقار:</span><span class="doc-kv-val">${esc(rec.plotNo)}</span></div>
                <div class="doc-kv-item"><span class="doc-kv-label">المحافظة / المنطقة:</span><span class="doc-kv-val">${esc(rec.governorate)} — ${esc(rec.area)}</span></div>
                <div class="doc-kv-item"><span class="doc-kv-label">المصدر:</span><span class="doc-kv-val">${esc(SOURCE_LABELS[rec.source.type])}</span></div>
                <div class="doc-kv-item"><span class="doc-kv-label">جهة التواصل:</span><span class="doc-kv-val">${esc(rec.ownerOrContactName)} (${esc(rec.ownerPhone)})</span></div>
                <div class="doc-kv-item"><span class="doc-kv-label">المساحة:</span><span class="doc-kv-val">${rec.size ? `${esc(rec.size)} م²` : '—'}</span></div>
                <div class="doc-kv-item"><span class="doc-kv-label">السعر / القيمة:</span><span class="doc-kv-val">${rec.price ? `${Number(rec.price).toLocaleString('en-US')} د.ك` : '—'}</span></div>
              </div>
              ${rec.purpose === 'exchange' ? `
                <div style="margin-top:14px;padding:12px;border-radius:10px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color);">
                  <strong>تفاصيل البدل:</strong>
                  <div>المعروض: ${esc(CATEGORY_LABELS[rec.exchangeOfferedSpecs.category] || '—')} — ${esc(rec.exchangeOfferedSpecs.area || rec.area)} (${esc(rec.exchangeOfferedSpecs.size || '—')} م²)</div>
                  <div>المطلوب: ${rec.exchangeTargetSpecs.anyProperty ? 'البدل مع أي عقار' : `${esc(CATEGORY_LABELS[rec.exchangeTargetSpecs.category] || '—')} — ${esc(rec.exchangeTargetSpecs.area || 'أي منطقة')}`}</div>
                </div>
              ` : ''}
              ${rec.notes ? `<div style="margin-top:14px;"><strong>ملاحظات:</strong> ${esc(rec.notes)}</div>` : ''}
            </div>
          </div>
        `;

        if (RE.DocumentActions) {
          RE.DocumentActions.bind(container, () => RE.DocumentActions.buildPropertyDoc(rec));
        }

        container.querySelector('#pf-back-edit-btn').onclick = () => {
          mode = 'edit';
          paint();
        };
        container.querySelector('#pf-confirm-save-btn').onclick = async () => {
          const st = RE.storage.getState();
          st.properties = Array.isArray(st.properties) ? st.properties : [];
          const idx = st.properties.findIndex((p) => p.id === rec.id);
          if (idx >= 0) st.properties[idx] = rec;
          else st.properties.unshift(rec);
          RE.storage.commit();
          if (RE.sync && typeof RE.sync.flushQueueNow === 'function') {
            try { await RE.sync.flushQueueNow(); } catch (_) {}
          }
          RE.ui.toast('تم حفظ العقار بنجاح', 'success');
          RE.router.go('properties');
        };
      }

      function paint() {
        if (mode === 'preview') {
          renderPreview();
          return;
        }
        const areas = getAreasForGov(draft.governorate);
        const partners = (RE.storage.getState().partners || []).filter((p) => p.active !== false);

        container.innerHTML = `
          <form id="pf-main-form" autocomplete="off" style="max-width:960px;margin:0 auto;">
            <div class="card" style="margin-bottom:16px;">
              <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <h2 class="card-title">${existing ? 'تعديل عقار' : 'إضافة عقار جديد'}</h2>
                <div style="display:flex;gap:8px;">
                  ${['rent', 'sale', 'exchange'].map((op) => `
                    <button type="button" class="btn ${draft.purpose === op ? 'btn-primary' : 'btn-outline'} btn-sm" data-op-btn="${op}">${PURPOSE_LABELS[op]}</button>
                  `).join('')}
                </div>
              </div>
              <div class="card-body">
                <div class="form-grid">
                  <div class="field col-4">
                    <label>نوع العقار *</label>
                    <select class="input" id="pf-category">
                      <option value="house" ${draft.propertyCategory === 'house' ? 'selected' : ''}>منزل</option>
                      <option value="plot" ${draft.propertyCategory === 'plot' ? 'selected' : ''}>قسيمة</option>
                    </select>
                  </div>
                  <div class="field col-4">
                    <label>رقم العقار (حتى 8 أرقام) *</label>
                    <input id="pf-plot-no" class="input" type="text" inputmode="numeric" maxlength="8" autocomplete="off" dir="ltr" value="${esc(draft.plotNo)}" placeholder="مثال: 123456" />
                    ${renderError('plotNo')}
                  </div>
                  <div class="field col-4">
                    <label>المصدر *</label>
                    <select class="input" id="pf-source">
                      <option value="direct" ${draft.sourceType === 'direct' ? 'selected' : ''}>مباشر</option>
                      <option value="indirect" ${draft.sourceType === 'indirect' ? 'selected' : ''}>غير مباشر</option>
                    </select>
                  </div>

                  <div class="field col-6">
                    <label>المحافظة *</label>
                    <select class="input" id="pf-governorate">
                      <option value="">اختر المحافظة</option>
                      ${Object.keys(RE.GOVERNORATES || {}).map((g) => `<option value="${esc(g)}" ${draft.governorate === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
                    </select>
                    ${renderError('governorate')}
                  </div>
                  <div class="field col-6">
                    <label>المنطقة *</label>
                    <select class="input" id="pf-area">
                      <option value="">اختر المنطقة</option>
                      ${areas.map((a) => `<option value="${esc(a)}" ${draft.area === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
                    </select>
                    ${renderError('area')}
                  </div>

                  ${draft.sourceType === 'indirect' ? `
                    <div class="field col-12">
                      <label>المكتب المتعاون (اختياري)</label>
                      <select class="input" id="pf-partner">
                        <option value="">بدون تحديد مكتب</option>
                        ${partners.map((p) => `<option value="${esc(p.id)}" ${draft.partnerId === p.id ? 'selected' : ''}>${esc(p.officeName)}</option>`).join('')}
                      </select>
                    </div>
                  ` : ''}

                  <div class="field col-6">
                    <label>اسم صاحب العقار أو جهة التواصل *</label>
                    <input id="pf-owner-name" class="input" type="text" autocomplete="off" value="${esc(draft.ownerOrContactName)}" placeholder="أدخل الاسم يدوياً" />
                    ${renderError('ownerOrContactName')}
                  </div>
                  <div class="field col-6">
                    <label>رقم الهاتف *</label>
                    <input id="pf-owner-phone" class="input" type="tel" autocomplete="off" dir="ltr" value="${esc(draft.ownerPhone)}" placeholder="أدخل رقم الهاتف يدوياً" />
                    ${renderError('ownerPhone')}
                  </div>
                </div>
              </div>
            </div>

            ${draft.purpose === 'rent' ? renderRentSection() : draft.purpose === 'sale' ? renderSaleSection() : renderExchangeSection()}

            <div class="card" style="margin-bottom:16px;">
              <div class="card-header"><h3 class="card-title">المرفقات</h3></div>
              <div class="card-body">
                <div class="form-grid">
                  <div class="field col-6">
                    ${renderDropZone({
                      id: 'propertyImage',
                      title: 'صورة العقار',
                      hint: 'صور فقط (JPG, PNG, WEBP) بحد أقصى 5MB',
                      accept: 'image/jpeg,image/png,image/webp',
                      url: draft.propertyImageUrl,
                      fileType: 'image/*',
                      isKroki: false
                    })}
                  </div>
                  <div class="field col-6">
                    ${renderDropZone({
                      id: 'krokiFile',
                      title: 'مخطط الكروكي',
                      hint: 'صورة أو PDF بحد أقصى 10MB',
                      accept: 'image/jpeg,image/png,image/webp,application/pdf',
                      url: draft.krokiFileUrl,
                      fileType: draft.krokiFileType,
                      isKroki: true
                    })}
                  </div>
                  <div class="field col-12">
                    <label>ملاحظات إضافية</label>
                    <textarea id="pf-notes" class="input" rows="2" placeholder="أي تفاصيل إضافية...">${esc(draft.notes)}</textarea>
                  </div>
                </div>
              </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:10px;margin-bottom:24px;">
              <button type="button" class="btn btn-outline" id="pf-cancel-btn">إلغاء</button>
              <button type="submit" class="btn btn-primary" id="pf-preview-btn">معاينة وحفظ</button>
            </div>
          </form>
        `;

        bindEvents();
      }

      function bindEvents() {
        container.querySelectorAll('[data-op-btn]').forEach((btn) => {
          btn.onclick = () => {
            draft.purpose = btn.dataset.opBtn;
            fieldErrors = {};
            paint();
          };
        });

        const catEl = container.querySelector('#pf-category');
        if (catEl) {
          catEl.onchange = () => {
            draft.propertyCategory = catEl.value;
            fieldErrors = {};
            paint();
          };
        }

        const plotEl = container.querySelector('#pf-plot-no');
        if (plotEl) {
          plotEl.oninput = () => {
            const cleaned = plotEl.value.replace(/[^0-9]/g, '').slice(0, 8);
            if (plotEl.value !== cleaned) plotEl.value = cleaned;
            draft.plotNo = cleaned;
          };
        }

        const srcEl = container.querySelector('#pf-source');
        if (srcEl) {
          srcEl.onchange = () => {
            draft.sourceType = srcEl.value;
            paint();
          };
        }

        const govEl = container.querySelector('#pf-governorate');
        if (govEl) {
          govEl.onchange = () => {
            draft.governorate = govEl.value;
            const validAreas = getAreasForGov(draft.governorate);
            if (!validAreas.includes(draft.area)) draft.area = '';
            paint();
          };
        }

        const areaEl = container.querySelector('#pf-area');
        if (areaEl) areaEl.onchange = () => { draft.area = areaEl.value; };

        const partnerEl = container.querySelector('#pf-partner');
        if (partnerEl) partnerEl.onchange = () => { draft.partnerId = partnerEl.value; };

        const ownerEl = container.querySelector('#pf-owner-name');
        if (ownerEl) ownerEl.oninput = () => { draft.ownerOrContactName = ownerEl.value; };

        const phoneEl = container.querySelector('#pf-owner-phone');
        if (phoneEl) phoneEl.oninput = () => { draft.ownerPhone = phoneEl.value; };

        const notesEl = container.querySelector('#pf-notes');
        if (notesEl) notesEl.oninput = () => { draft.notes = notesEl.value; };

        container.querySelectorAll('[data-rent-unit]').forEach((btn) => {
          btn.onclick = () => {
            draft.rentUnitType = btn.dataset.rentUnit;
            paint();
          };
        });

        container.querySelectorAll('[data-rspec]').forEach((el) => {
          el.oninput = el.onchange = () => { draft.rentSpecs[el.dataset.rspec] = el.value; };
        });
        container.querySelectorAll('[data-shouse]').forEach((el) => {
          el.oninput = el.onchange = () => { draft.saleHouseSpecs[el.dataset.shouse] = el.value; };
        });
        container.querySelectorAll('[data-splot]').forEach((el) => {
          el.oninput = el.onchange = () => { draft.salePlotSpecs[el.dataset.splot] = el.value; };
        });
        container.querySelectorAll('[data-exoff]').forEach((el) => {
          el.oninput = el.onchange = () => { draft.exchangeOfferedSpecs[el.dataset.exoff] = el.value; };
        });
        container.querySelectorAll('[data-extgt]').forEach((el) => {
          el.oninput = el.onchange = () => { draft.exchangeTargetSpecs[el.dataset.extgt] = el.value; };
        });

        const exAny = container.querySelector('#pf-ex-any');
        if (exAny) {
          exAny.onchange = () => {
            draft.exchangeTargetSpecs.anyProperty = exAny.checked;
            paint();
          };
        }

        async function handleFileUpload(zoneId, file) {
          if (!file) return;
          delete fieldErrors[zoneId];
          if (zoneId === 'propertyImage') {
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
              fieldErrors[zoneId] = 'صيغة غير مدعومة: صورة العقار تقبل الصور فقط (JPG, PNG, WEBP).';
              paint();
              return;
            }
            if (file.size > 5 * 1024 * 1024) {
              fieldErrors[zoneId] = 'حجم الصورة يتجاوز الحد الأقصى (5MB).';
              paint();
              return;
            }
            draft.propertyImageUrl = await readFileAsDataUrl(file);
          } else {
            if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
              fieldErrors[zoneId] = 'صيغة غير مدعومة: الكروكي يقبل الصور أو PDF فقط.';
              paint();
              return;
            }
            if (file.size > 10 * 1024 * 1024) {
              fieldErrors[zoneId] = 'حجم الملف يتجاوز الحد الأقصى (10MB).';
              paint();
              return;
            }
            draft.krokiFileUrl = await readFileAsDataUrl(file);
            draft.krokiFileType = file.type;
          }
          paint();
        }

        ['propertyImage', 'krokiFile'].forEach((zoneId) => {
          const dz = container.querySelector(`[data-dz="${zoneId}"]`);
          const input = container.querySelector(`#${zoneId}-input`);
          if (!dz || !input) return;

          const pickBtn = dz.querySelector(`[data-dz-pick="${zoneId}"]`);
          const repBtn = dz.querySelector(`[data-dz-replace="${zoneId}"]`);
          const delBtn = dz.querySelector(`[data-dz-delete="${zoneId}"]`);
          if (pickBtn) pickBtn.onclick = () => input.click();
          if (repBtn) repBtn.onclick = () => input.click();
          if (delBtn) {
            delBtn.onclick = () => {
              if (zoneId === 'propertyImage') draft.propertyImageUrl = '';
              else { draft.krokiFileUrl = ''; draft.krokiFileType = ''; }
              paint();
            };
          }
          input.onchange = (e) => handleFileUpload(zoneId, e.target.files[0]);
          dz.ondragover = (e) => { e.preventDefault(); dz.style.borderColor = 'var(--brand-accent)'; };
          dz.ondragleave = () => { dz.style.borderColor = 'var(--border-color)'; };
          dz.ondrop = (e) => {
            e.preventDefault();
            dz.style.borderColor = 'var(--border-color)';
            if (e.dataTransfer?.files?.[0]) handleFileUpload(zoneId, e.dataTransfer.files[0]);
          };
        });

        const cancelBtn = container.querySelector('#pf-cancel-btn');
        if (cancelBtn) cancelBtn.onclick = () => RE.router.go('properties');

        const form = container.querySelector('#pf-main-form');
        if (form) {
          form.onsubmit = async (e) => {
            e.preventDefault();
            const res = await validateDraft();
            if (!res.valid) {
              paint();
              if (res.firstErrorSelector) {
                const el = container.querySelector(res.firstErrorSelector);
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  el.focus();
                }
              }
              return;
            }
            mode = 'preview';
            paint();
          };
        }
      }

      paint();
    }
  };
})();
