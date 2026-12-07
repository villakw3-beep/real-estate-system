(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  const COLOR_PRESETS = [
    { name: 'الزمرد والذهب الملكي', primary: '#0f4c3a', accent: '#c59b43', sidebar: '#0e1f1a' },
    { name: 'العاجي الفاتح والذهبي', primary: '#0f4c3a', accent: '#c59b43', sidebar: '#ffffff' },
    { name: 'الكحلي والبلاتينيوم', primary: '#162d4c', accent: '#d4a64a', sidebar: '#102138' },
    { name: 'الأونكس والبرونز', primary: '#222629', accent: '#b88648', sidebar: '#181b1e' },
    { name: 'الأزرق البترولي والذهبي', primary: '#0e4d64', accent: '#d99b26', sidebar: '#0b384a' },
    { name: 'العنابي الفاخر', primary: '#5c1928', accent: '#cfa052', sidebar: '#3d101a' }
  ];

  const SIDEBAR_QUICK_COLORS = [
    { label: 'أبيض نقي', color: '#ffffff' },
    { label: 'عاجي دافئ', color: '#f4f2eb' },
    { label: 'أزرق سماوي هادئ', color: '#eef4f8' },
    { label: 'رمادي داكن', color: '#1e242b' },
    { label: 'كحلي ليلي', color: '#102138' },
    { label: 'زمردي داكن', color: '#0e1f1a' }
  ];

  RE.pages.settings = {
    title: 'الإعدادات',
    subtitle: 'تخصيص الهوية البصرية والشعار والألوان وأنواع العقارات والتكاملات المستقبلية',
    render(container) {
      const state = RE.storage.getState();
      const s = state.settings;
      const { esc, toast, icon } = RE.ui;
      let activeTab = 'identity';

      function paint() {
        container.innerHTML = `
          <div class="tabs">
            <button class="tab-btn ${activeTab === 'identity' ? 'active' : ''}" data-tab="identity">الهوية والشعار والتواصل</button>
            <button class="tab-btn ${activeTab === 'theme' ? 'active' : ''}" data-tab="theme">الألوان والمظهر</button>
            <button class="tab-btn ${activeTab === 'types' ? 'active' : ''}" data-tab="types">أنواع العقارات والترقيم</button>
            <button class="tab-btn ${activeTab === 'security' ? 'active' : ''}" data-tab="security">الأمان وصلاحيات الدخول</button>
            <button class="tab-btn ${activeTab === 'future' ? 'active' : ''}" data-tab="future">التكاملات المستقبلية والنسخ الاحتياطي</button>
          </div>

          <div id="settings-tab-body"></div>
        `;

        container.querySelectorAll('.tab-btn').forEach((btn) => {
          btn.onclick = () => {
            activeTab = btn.dataset.tab;
            paint();
          };
        });

        const body = container.querySelector('#settings-tab-body');

        if (activeTab === 'identity') {
          body.innerHTML = `
            <form id="settings-identity-form" class="card">
              <div class="card-header"><h3 class="card-title">بيانات الشركة والشعار والتواصل</h3></div>
              <div class="card-body">
                <div class="form-grid">
                  <div class="field col-6">
                    <label>اسم الشركة / المكتب العقاري <span class="req">*</span></label>
                    <input id="st-name" class="input" value="${esc(s.companyName)}" required />
                  </div>
                  <div class="field col-6">
                    <label>الوصف المختصر (Tagline)</label>
                    <input id="st-tagline" class="input" value="${esc(s.companyTagline || '')}" />
                  </div>

                  <div class="field col-12">
                    <label>شعار الشركة (Logo)</label>
                    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:var(--bg-surface-2);padding:14px;border-radius:12px;border:1px solid var(--border-color);">
                      <div class="brand-logo-wrap" style="width:64px;height:64px;">
                        ${s.logoDataUrl ? `<img src="${s.logoDataUrl}" alt="Logo" />` : `<span style="color:#fff;font-size:22px;font-weight:800;">${esc((s.companyName || 'ع').charAt(0))}</span>`}
                      </div>
                      <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" id="st-upload-logo-btn" class="btn btn-outline btn-sm">رفع شعار جديد</button>
                        <input id="st-logo-input" type="file" accept="image/*" class="hidden" />
                        ${s.logoDataUrl ? `<button type="button" id="st-clear-logo-btn" class="btn btn-danger btn-sm">إزالة الشعار</button>` : ''}
                      </div>
                      <span class="field-hint">ينعكس الشعار فوراً في القائمة الجانبية وبوابة المكاتب وملفات PDF.</span>
                    </div>
                  </div>

                  <div class="field col-4">
                    <label>رقم الهاتف الأساسي</label>
                    <input id="st-phone" class="input" dir="ltr" value="${esc(s.phone || '')}" />
                  </div>
                  <div class="field col-4">
                    <label>رقم هاتف إضافي</label>
                    <input id="st-phone2" class="input" dir="ltr" value="${esc(s.phone2 || '')}" />
                  </div>
                  <div class="field col-4">
                    <label>رقم الواتساب (مع رمز الدولة)</label>
                    <input id="st-wa" class="input" dir="ltr" value="${esc(s.whatsapp || '')}" />
                  </div>

                  <div class="field col-4">
                    <label>البريد الإلكتروني</label>
                    <input id="st-email" type="email" class="input" dir="ltr" value="${esc(s.email || '')}" />
                  </div>
                  <div class="field col-4">
                    <label>الموقع الإلكتروني</label>
                    <input id="st-web" class="input" dir="ltr" value="${esc(s.website || '')}" />
                  </div>
                  <div class="field col-4">
                    <label>العملة الافتراضية</label>
                    <input id="st-currency" class="input" value="${esc(s.currency || 'د.ك')}" />
                  </div>

                  <div class="field col-6">
                    <label>عنوان المكتب</label>
                    <input id="st-address" class="input" value="${esc(s.address || '')}" />
                  </div>
                  <div class="field col-6">
                    <label>رقم الترخيص العقاري</label>
                    <input id="st-license" class="input" dir="ltr" value="${esc(s.licenseNumber || '')}" placeholder="مثال: 2026/1234" />
                  </div>

                  <div class="field col-3"><label>Instagram</label><input id="st-ig" class="input" dir="ltr" value="${esc(s.social?.instagram || '')}" /></div>
                  <div class="field col-3"><label>X / Twitter</label><input id="st-tw" class="input" dir="ltr" value="${esc(s.social?.twitter || '')}" /></div>
                  <div class="field col-3"><label>Snapchat</label><input id="st-sc" class="input" dir="ltr" value="${esc(s.social?.snapchat || '')}" /></div>
                  <div class="field col-3"><label>LinkedIn</label><input id="st-li" class="input" dir="ltr" value="${esc(s.social?.linkedin || '')}" /></div>
                </div>
              </div>
              <div class="card-header" style="border-top:1px solid var(--border-color);border-bottom:none;justify-content:flex-end;">
                <button type="submit" class="btn btn-primary">حفظ وتطبيق على كافة الصفحات</button>
              </div>
            </form>
          `;

          const logoInput = body.querySelector('#st-logo-input');
          body.querySelector('#st-upload-logo-btn').onclick = () => logoInput.click();
          logoInput.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              s.logoDataUrl = reader.result;
              RE.storage.commit();
              RE.bus.emit('settings:updated', s);
              toast('تم تحديث شعار الشركة', 'success');
              paint();
            };
            reader.readAsDataURL(file);
          };
          const clearLogoBtn = body.querySelector('#st-clear-logo-btn');
          if (clearLogoBtn) {
            clearLogoBtn.onclick = () => {
              s.logoDataUrl = '';
              RE.storage.commit();
              RE.bus.emit('settings:updated', s);
              paint();
            };
          }

          body.querySelector('#settings-identity-form').onsubmit = (e) => {
            e.preventDefault();
            s.companyName = body.querySelector('#st-name').value.trim() || s.companyName;
            s.companyTagline = body.querySelector('#st-tagline').value.trim();
            s.phone = body.querySelector('#st-phone').value.trim();
            s.phone2 = body.querySelector('#st-phone2').value.trim();
            s.whatsapp = body.querySelector('#st-wa').value.trim();
            s.email = body.querySelector('#st-email').value.trim();
            s.website = body.querySelector('#st-web').value.trim();
            s.currency = body.querySelector('#st-currency').value.trim() || 'د.ك';
            s.address = body.querySelector('#st-address').value.trim();
            s.licenseNumber = body.querySelector('#st-license').value.trim();
            s.social = {
              instagram: body.querySelector('#st-ig').value.trim(),
              twitter: body.querySelector('#st-tw').value.trim(),
              snapchat: body.querySelector('#st-sc').value.trim(),
              linkedin: body.querySelector('#st-li').value.trim()
            };
            RE.storage.commit();
            RE.bus.emit('settings:updated', s);
            toast('تم حفظ الإعدادات وتحديث جميع صفحات النظام', 'success');
          };
        }

        if (activeTab === 'theme') {
          const currentSidebarColor = s.sidebarColor || '#0e1f1a';
          body.innerHTML = `
            <div class="card">
              <div class="card-header"><h3 class="card-title">تخصيص ألوان الهوية البصرية والمظهر</h3></div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:20px;">
                <div>
                  <label style="font-weight:800;display:block;margin-bottom:10px;">وضع العرض (النهاري / الليلي)</label>
                  <div style="display:flex;gap:10px;">
                    <button type="button" id="mode-light-btn" class="btn ${s.theme === 'light' ? 'btn-primary' : 'btn-outline'}">${icon('sun')} الوضع النهاري (Light)</button>
                    <button type="button" id="mode-dark-btn" class="btn ${s.theme === 'dark' ? 'btn-primary' : 'btn-outline'}">${icon('moon')} الوضع الليلي (Dark)</button>
                  </div>
                </div>

                <div>
                  <label style="font-weight:800;display:block;margin-bottom:10px;">قوالب ألوان فاخرة جاهزة (تحدث الهوية والقائمة الجانبية معاً)</label>
                  <div style="display:flex;flex-wrap:wrap;gap:10px;">
                    ${COLOR_PRESETS.map((pr, idx) => `
                      <button type="button" class="btn btn-outline" data-preset="${idx}">
                        <span style="width:16px;height:16px;border-radius:50%;background:${pr.primary};display:inline-block;border:1px solid var(--border-color);"></span>
                        <span style="width:16px;height:16px;border-radius:50%;background:${pr.accent};display:inline-block;border:1px solid var(--border-color);"></span>
                        <span style="width:16px;height:16px;border-radius:50%;background:${pr.sidebar};display:inline-block;border:1px solid var(--border-strong);"></span>
                        ${esc(pr.name)}
                      </button>
                    `).join('')}
                  </div>
                </div>

                <div>
                  <label style="font-weight:800;display:block;margin-bottom:10px;">ألوان سريعة لخلفية القائمة الجانبية (يمين الشاشة)</label>
                  <div style="display:flex;flex-wrap:wrap;gap:8px;">
                    ${SIDEBAR_QUICK_COLORS.map((sq) => `
                      <button type="button" class="btn btn-sm ${currentSidebarColor.toLowerCase() === sq.color.toLowerCase() ? 'btn-primary' : 'btn-outline'}" data-sb-quick="${sq.color}">
                        <span style="width:14px;height:14px;border-radius:4px;background:${sq.color};border:1px solid var(--border-strong);display:inline-block;"></span>
                        ${esc(sq.label)}
                      </button>
                    `).join('')}
                    <button type="button" id="sb-match-primary" class="btn btn-sm btn-outline">مطابق للون الأساسي</button>
                  </div>
                </div>

                <div class="form-grid">
                  <div class="field col-3">
                    <label>اللون الأساسي (Primary)</label>
                    <input id="st-primary-color" type="color" class="input" style="height:48px;padding:4px;" value="${esc(s.primaryColor)}" />
                  </div>
                  <div class="field col-3">
                    <label>اللون الثانوي (Accent)</label>
                    <input id="st-accent-color" type="color" class="input" style="height:48px;padding:4px;" value="${esc(s.accentColor)}" />
                  </div>
                  <div class="field col-3">
                    <label>خلفية القائمة الجانبية</label>
                    <input id="st-sidebar-color" type="color" class="input" style="height:48px;padding:4px;" value="${esc(currentSidebarColor)}" />
                  </div>
                  <div class="field col-3" style="justify-content:flex-end;">
                    <button type="button" id="apply-custom-colors" class="btn btn-primary" style="height:48px;">تطبيق الألوان المختارة</button>
                  </div>
                </div>
              </div>
            </div>
          `;

          body.querySelector('#mode-light-btn').onclick = () => {
            s.theme = 'light';
            RE.storage.commit();
            RE.bus.emit('settings:updated', s);
            paint();
          };
          body.querySelector('#mode-dark-btn').onclick = () => {
            s.theme = 'dark';
            RE.storage.commit();
            RE.bus.emit('settings:updated', s);
            paint();
          };
          body.querySelectorAll('[data-preset]').forEach((b) => {
            b.onclick = () => {
              const p = COLOR_PRESETS[Number(b.dataset.preset)];
              s.primaryColor = p.primary;
              s.accentColor = p.accent;
              s.sidebarColor = p.sidebar;
              RE.storage.commit();
              RE.bus.emit('settings:updated', s);
              toast(`تم تطبيق هوية: ${p.name}`, 'success');
              paint();
            };
          });
          body.querySelectorAll('[data-sb-quick]').forEach((b) => {
            b.onclick = () => {
              s.sidebarColor = b.dataset.sbQuick;
              RE.storage.commit();
              RE.bus.emit('settings:updated', s);
              toast('تم تحديث لون القائمة الجانبية فوراً', 'success');
              paint();
            };
          });
          body.querySelector('#sb-match-primary').onclick = () => {
            s.sidebarColor = body.querySelector('#st-primary-color').value;
            RE.storage.commit();
            RE.bus.emit('settings:updated', s);
            toast('تمت مطابقة القائمة الجانبية مع اللون الأساسي', 'success');
            paint();
          };
          body.querySelector('#apply-custom-colors').onclick = () => {
            s.primaryColor = body.querySelector('#st-primary-color').value;
            s.accentColor = body.querySelector('#st-accent-color').value;
            s.sidebarColor = body.querySelector('#st-sidebar-color').value;
            RE.storage.commit();
            RE.bus.emit('settings:updated', s);
            toast('تم تطبيق الألوان المخصصة على كامل النظام والقائمة الجانبية', 'success');
            paint();
          };
        }

        if (activeTab === 'types') {
          const types = state.propertyTypes || [];
          state.sitePositionOptions = Array.isArray(state.sitePositionOptions) && state.sitePositionOptions.length
            ? state.sitePositionOptions
            : JSON.parse(JSON.stringify(RE.DEFAULT_SITE_POSITIONS));
          const siteOpts = state.sitePositionOptions.slice().sort((a, b) => (a.order || 0) - (b.order || 0));

          body.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:20px;">
              <!-- Property Types Card -->
              <div class="card">
                <div class="card-header">
                  <h3 class="card-title">أنواع العقارات والبادئات الحالية</h3>
                  <button type="button" id="st-open-type-builder" class="btn btn-primary btn-sm">+ إضافة نوع عقار جديد (إعداد متقدم)</button>
                </div>
                <div class="table-wrap">
                  <table class="data-table" style="min-width:100%;">
                    <thead>
                      <tr>
                        <th>الأيقونة</th>
                        <th>نوع العقار</th>
                        <th>البادئة</th>
                        <th>مثال الكود</th>
                        <th>خصائص الأرض</th>
                        <th>الإيرادات والعائد</th>
                        <th>الحالة</th>
                        <th>إجراء</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${types.map((t) => `
                        <tr>
                          <td><span style="display:inline-flex;color:var(--brand-primary);">${RE.getTypeIconSvg(t.icon)}</span></td>
                          <td><strong>${esc(t.label)}</strong> ${t.isCustom ? '<span class="badge badge-accent" style="font-size:10.5px;">مخصص</span>' : ''}</td>
                          <td><span class="code-chip">${esc(t.prefix)}</span></td>
                          <td dir="ltr">${esc(RE.numbering.previewNextCode(t.id).code)}</td>
                          <td>${t.showSiteProps !== false ? 'تظهر' : 'مخفية'}</td>
                          <td>${t.enableRevenue ? 'مفعّلة' : 'غير مفعّلة'}</td>
                          <td><span class="badge ${t.active !== false ? 'badge-success' : 'badge-neutral'}">${t.active !== false ? 'مفعّل' : 'معطّل'}</span></td>
                          <td>
                            ${t.isCustom
                              ? `<button type="button" class="btn btn-outline btn-sm" data-toggle-type="${esc(t.id)}">${t.active !== false ? 'تعطيل' : 'تفعيل'}</button>`
                              : '<span style="font-size:12px;color:var(--text-muted);">أساسي</span>'}
                          </td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Site Position Options Manager (Group 3) -->
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">إدارة خيارات موقع العقار (المجموعة الثالثة)</h3>
                    <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">تعطيل الخيار يخفيه عن العقارات الجديدة فقط دون حذف أو تعديل بيانات العقارات السابقة.</div>
                  </div>
                </div>
                <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <input id="sp-new-label" class="input" style="max-width:300px;" placeholder="أضف خيار موقع جديد (مثال: شارع وساحة)" />
                    <button type="button" id="sp-add-btn" class="btn btn-primary btn-sm">+ إضافة خيار</button>
                  </div>

                  <div class="table-wrap">
                    <table class="data-table" style="min-width:100%;">
                      <thead>
                        <tr>
                          <th>الترتيب</th>
                          <th>اسم الموقع</th>
                          <th>الحالة</th>
                          <th>تعديل / ترتيب / تعطيل</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${siteOpts.map((opt, idx) => `
                          <tr>
                            <td><span class="badge badge-neutral">${idx + 1}</span></td>
                            <td><strong>${esc(opt.label)}</strong></td>
                            <td><span class="badge ${opt.active !== false ? 'badge-success' : 'badge-neutral'}">${opt.active !== false ? 'مفعّل' : 'معطّل'}</span></td>
                            <td>
                              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                <button type="button" class="btn btn-outline btn-sm" data-sp-edit="${esc(opt.id)}">تعديل</button>
                                <button type="button" class="btn btn-ghost btn-sm" data-sp-up="${esc(opt.id)}" ${idx === 0 ? 'disabled' : ''}>▲</button>
                                <button type="button" class="btn btn-ghost btn-sm" data-sp-down="${esc(opt.id)}" ${idx === siteOpts.length - 1 ? 'disabled' : ''}>▼</button>
                                <button type="button" class="btn ${opt.active !== false ? 'btn-danger' : 'btn-primary'} btn-sm" data-sp-toggle="${esc(opt.id)}">${opt.active !== false ? 'تعطيل' : 'تفعيل'}</button>
                              </div>
                            </td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          `;

          body.querySelector('#st-open-type-builder').onclick = () => {
            RE.typeBuilder.openModal({ onSaved: () => paint() });
          };

          body.querySelectorAll('[data-toggle-type]').forEach((btn) => {
            btn.onclick = () => {
              const t = types.find((x) => x.id === btn.dataset.toggleType);
              if (!t) return;
              t.active = t.active === false;
              RE.storage.commit();
              toast(t.active ? `تم تفعيل نوع «${t.label}»` : `تم تعطيل نوع «${t.label}»`, 'info');
              paint();
            };
          });

          function normalizeSiteOrders() {
            siteOpts.forEach((o, idx) => { o.order = idx + 1; });
            state.sitePositionOptions = siteOpts;
            RE.storage.commit();
          }

          body.querySelector('#sp-add-btn').onclick = () => {
            const input = body.querySelector('#sp-new-label');
            const lbl = input.value.trim();
            if (!lbl) return toast('أدخل اسم خيار الموقع أولاً', 'warning');
            if (siteOpts.some((o) => o.label.trim() === lbl)) return toast('هذا الخيار موجود مسبقاً', 'warning');
            siteOpts.push({
              id: `sp_${Date.now().toString(36)}`,
              label: lbl,
              active: true,
              order: siteOpts.length + 1
            });
            normalizeSiteOrders();
            toast(`تمت إضافة خيار «${lbl}»`, 'success');
            paint();
          };

          body.querySelectorAll('[data-sp-edit]').forEach((btn) => {
            btn.onclick = () => {
              const opt = siteOpts.find((o) => o.id === btn.dataset.spEdit);
              if (!opt) return;
              const next = global.prompt('تعديل اسم موقع العقار:', opt.label);
              if (next === null) return;
              const clean = next.trim();
              if (!clean) return toast('لا يمكن ترك الاسم فارغاً', 'warning');
              opt.label = clean;
              normalizeSiteOrders();
              toast('تم تحديث اسم الموقع', 'success');
              paint();
            };
          });

          body.querySelectorAll('[data-sp-up]').forEach((btn) => {
            btn.onclick = () => {
              const idx = siteOpts.findIndex((o) => o.id === btn.dataset.spUp);
              if (idx <= 0) return;
              const [moved] = siteOpts.splice(idx, 1);
              siteOpts.splice(idx - 1, 0, moved);
              normalizeSiteOrders();
              paint();
            };
          });

          body.querySelectorAll('[data-sp-down]').forEach((btn) => {
            btn.onclick = () => {
              const idx = siteOpts.findIndex((o) => o.id === btn.dataset.spDown);
              if (idx < 0 || idx >= siteOpts.length - 1) return;
              const [moved] = siteOpts.splice(idx, 1);
              siteOpts.splice(idx + 1, 0, moved);
              normalizeSiteOrders();
              paint();
            };
          });

          body.querySelectorAll('[data-sp-toggle]').forEach((btn) => {
            btn.onclick = () => {
              const opt = siteOpts.find((o) => o.id === btn.dataset.spToggle);
              if (!opt) return;
              opt.active = opt.active === false;
              normalizeSiteOrders();
              toast(opt.active ? `تم تفعيل «${opt.label}»` : `تم تعطيل «${opt.label}» دون حذف البيانات السابقة`, 'info');
              paint();
            };
          });
        }

        if (activeTab === 'security') {
          const activeUser = RE.auth.getActiveUser();
          const requireLogin = s.requireLogin !== false;
          body.innerHTML = `
            <div class="grid grid-2" style="align-items:start;">
              <div class="card">
                <div class="card-header">
                  <h3 class="card-title">${icon('shield')} إعدادات الحماية وصلاحيات الدخول</h3>
                  <span class="badge ${requireLogin ? 'badge-success' : 'badge-warning'}">${requireLogin ? 'بوابة الدخول مفعّلة' : 'مفتوحة بدون كلمة مرور'}</span>
                </div>
                <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
                  <p style="margin:0;font-size:13.5px;color:var(--text-secondary);">
                    عند تفعيل بوابة الدخول، يُطلب اسم المستخدم وكلمة المرور قبل فتح النظام الإداري، مع بقاء روابط مشاركة المكاتب المتعاونة الخاصة عاملة بشكل مستقل.
                  </p>

                  ${activeUser ? `
                    <div style="background:var(--bg-surface-2);padding:12px 14px;border-radius:12px;border:1px solid var(--border-color);font-size:13.5px;display:flex;flex-direction:column;gap:4px;">
                      <div>الحساب الحالي: <strong>${esc(activeUser.name)}</strong> (<span dir="ltr">@${esc(activeUser.username || '')}</span>)</div>
                      <div>الدور: <strong>${esc(activeUser.roleLabel)}</strong> • الصلاحيات: <strong>${(activeUser.permissions || []).length} صلاحية</strong></div>
                    </div>
                  ` : ''}

                  <div style="display:flex;gap:10px;flex-wrap:wrap;">
                    <button type="button" id="sec-toggle-login" class="btn ${requireLogin ? 'btn-outline' : 'btn-primary'}">
                      ${requireLogin ? 'تعطيل طلب تسجيل الدخول' : 'تفعيل طلب تسجيل الدخول'}
                    </button>
                    ${RE.auth.can('users.manage') ? `
                      <button type="button" id="sec-open-users" class="btn btn-primary">إدارة المستخدمين وكلمات المرور والصلاحيات</button>
                    ` : ''}
                    ${requireLogin ? `<button type="button" id="sec-logout-now" class="btn btn-danger">تسجيل الخروج الآن</button>` : ''}
                  </div>
                </div>
              </div>

              <form id="change-my-pw-form" class="card">
                <div class="card-header"><h3 class="card-title">تغيير كلمة المرور لحسابي الحالي</h3></div>
                <div class="card-body">
                  <div class="form-grid">
                    <div class="field col-12">
                      <label>كلمة المرور الحالية <span class="req">*</span></label>
                      <input id="cp-old" type="password" class="input" dir="ltr" autocomplete="current-password" required />
                    </div>
                    <div class="field col-6">
                      <label>كلمة المرور الجديدة <span class="req">*</span></label>
                      <input id="cp-new" type="password" class="input" dir="ltr" autocomplete="new-password" placeholder="6 أحرف على الأقل" required />
                    </div>
                    <div class="field col-6">
                      <label>تأكيد كلمة المرور الجديدة <span class="req">*</span></label>
                      <input id="cp-confirm" type="password" class="input" dir="ltr" autocomplete="new-password" required />
                    </div>
                  </div>
                </div>
                <div class="card-header" style="border-top:1px solid var(--border-color);border-bottom:none;justify-content:flex-end;">
                  <button type="submit" class="btn btn-primary">تحديث كلمة المرور</button>
                </div>
              </form>
            </div>
          `;

          body.querySelector('#sec-toggle-login').onclick = () => {
            const nextState = !(s.requireLogin !== false);
            s.requireLogin = nextState;
            RE.storage.commit();
            if (nextState && activeUser) {
              RE.auth.setSessionUser(activeUser.id, true);
            }
            RE.bus.emit('settings:updated', s);
            toast(nextState ? 'تم تفعيل حماية الدخول بكلمة مرور' : 'تم تعطيل بوابة الدخول', 'success');
            paint();
          };

          const usersBtn = body.querySelector('#sec-open-users');
          if (usersBtn) usersBtn.onclick = () => RE.router.go('users');

          const logoutNowBtn = body.querySelector('#sec-logout-now');
          if (logoutNowBtn) {
            logoutNowBtn.onclick = async () => {
              await RE.auth.logout();
              RE.router.showLogin('dashboard');
              toast('تم تسجيل الخروج بنجاح', 'info');
            };
          }

          body.querySelector('#change-my-pw-form').onsubmit = async (e) => {
            e.preventDefault();
            if (!activeUser) return toast('لا يوجد مستخدم نشط', 'danger');
            const oldPw = body.querySelector('#cp-old').value;
            const newPw = body.querySelector('#cp-new').value;
            const confirmPw = body.querySelector('#cp-confirm').value;

            if (!RE.auth.isCloudMode() && !RE.auth.verifyPassword(activeUser, oldPw)) {
              return toast('كلمة المرور الحالية غير صحيحة', 'danger');
            }
            if (newPw.length < 6) {
              return toast('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل', 'warning');
            }
            if (newPw !== confirmPw) {
              return toast('تأكيد كلمة المرور غير مطابق', 'warning');
            }

            const res = await RE.auth.changePassword(activeUser.id, newPw, oldPw);
            if (res && res.ok === false) {
              return toast(res.error || 'تعذر تحديث كلمة المرور', 'danger');
            }
            body.querySelector('#change-my-pw-form').reset();
            toast('تم تحديث كلمة المرور بنجاح', 'success');
          };
        }

        if (activeTab === 'future') {
          body.innerHTML = `
            <div class="grid grid-2" style="align-items:start;">
              <form id="integrations-form" class="card">
                <div class="card-header"><h3 class="card-title">مفاتيح الربط والتوسع (APIs)</h3></div>
                <div class="card-body">
                  <div class="form-grid">
                    <div class="field col-6">
                      <label>مفتاح PACI API / Kuwait Finder (الرقم الآلي)</label>
                      <input id="int-paci-key" type="password" class="input" dir="ltr" value="${esc(s.integrations?.paciApiKey || '')}" placeholder="مفتاح الهيئة العامة للمعلومات المدنية" />
                    </div>
                    <div class="field col-6">
                      <label>رابط PACI GIS Endpoint (اختياري)</label>
                      <input id="int-paci-url" class="input" dir="ltr" value="${esc(s.integrations?.paciApiEndpoint || '')}" placeholder="https://gis.paci.gov.kw/api/..." />
                    </div>
                    <div class="field col-12">
                      <label>مفتاح Gemini AI (للبحث والتوصيات الذكية)</label>
                      <input id="int-gemini" type="password" class="input" dir="ltr" value="${esc(s.integrations?.geminiApiKey || '')}" placeholder="AIza..." />
                    </div>
                    <div class="field col-6">
                      <label>WhatsApp Business Token</label>
                      <input id="int-wa-token" type="password" class="input" dir="ltr" value="${esc(s.integrations?.whatsappBusinessToken || '')}" />
                    </div>
                    <div class="field col-6">
                      <label>WhatsApp Phone ID</label>
                      <input id="int-wa-id" class="input" dir="ltr" value="${esc(s.integrations?.whatsappPhoneId || '')}" />
                    </div>
                    <div class="field col-12">
                      <label>رابط Webhook / Mobile App API Sync</label>
                      <input id="int-webhook" class="input" dir="ltr" value="${esc(s.integrations?.webhookUrl || '')}" placeholder="https://api.example.com/webhook" />
                    </div>
                  </div>
                </div>
                <div class="card-header" style="border-top:1px solid var(--border-color);border-bottom:none;justify-content:flex-end;">
                  <button type="submit" class="btn btn-primary">حفظ مفاتيح الربط</button>
                </div>
              </form>

              <div class="card">
                <div class="card-header"><h3 class="card-title">النسخ الاحتياطي ونقل البيانات</h3></div>
                <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
                  <p style="margin:0;font-size:13.5px;color:var(--text-secondary);">يمكنك تصدير كامل قاعدة البيانات شاملة العقارات والصور والمرفقات والطلبات والمكاتب المتعاونة في ملف JSON واحد أو استعادتها في أي وقت.</p>
                  <div style="display:flex;gap:10px;flex-wrap:wrap;">
                    <button type="button" id="btn-export-backup" class="btn btn-primary">تصدير نسخة احتياطية كاملة (JSON)</button>
                    <button type="button" id="btn-import-backup" class="btn btn-outline">استيراد نسخة احتياطية</button>
                    <input id="import-backup-input" type="file" accept=".json,application/json" class="hidden" />
                  </div>
                  <hr style="border:none;border-top:1px solid var(--border-color);margin:6px 0;" />
                  <div>
                    <h4 style="margin:0 0 8px;font-size:14px;">الموديولات الجاهزة للتوسع المستقبلي</h4>
                    <div style="display:flex;flex-direction:column;gap:6px;">
                      ${RE.FUTURE_MODULES.map((m) => `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:8px;background:var(--bg-surface-2);font-size:12.5px;">
                          <div><strong>${esc(m.title)}</strong><div style="color:var(--text-muted);font-size:11.5px;">${esc(m.desc)}</div></div>
                          <span class="badge badge-info">${esc(m.status)}</span>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `;

          body.querySelector('#integrations-form').onsubmit = (e) => {
            e.preventDefault();
            s.integrations = {
              ...s.integrations,
              paciApiKey: body.querySelector('#int-paci-key').value.trim(),
              paciApiEndpoint: body.querySelector('#int-paci-url').value.trim(),
              geminiApiKey: body.querySelector('#int-gemini').value.trim(),
              whatsappBusinessToken: body.querySelector('#int-wa-token').value.trim(),
              whatsappPhoneId: body.querySelector('#int-wa-id').value.trim(),
              webhookUrl: body.querySelector('#int-webhook').value.trim()
            };
            RE.storage.commit();
            toast('تم حفظ إعدادات التكاملات المستقبلية', 'success');
          };

          body.querySelector('#btn-export-backup').onclick = async () => {
            const json = await RE.storage.exportBackup();
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `realestate-backup-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            toast('تم تنزيل النسخة الاحتياطية بنجاح', 'success');
          };

          const importInput = body.querySelector('#import-backup-input');
          body.querySelector('#btn-import-backup').onclick = () => importInput.click();
          importInput.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
              const text = await file.text();
              await RE.storage.importBackup(text);
              toast('تمت استعادة النسخة الاحتياطية بنجاح', 'success');
              RE.router.go('dashboard');
            } catch (err) {
              toast('فشل استيراد الملف: ' + err.message, 'danger');
            }
          };
        }
      }

      paint();
    }
  };
})(window);
