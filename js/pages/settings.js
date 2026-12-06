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
            <button class="tab-btn ${activeTab === 'roles' ? 'active' : ''}" data-tab="roles">الأدوار والصلاحيات وسجل التغييرات</button>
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

                  <div class="field col-12">
                    <label>عنوان المكتب</label>
                    <input id="st-address" class="input" value="${esc(s.address || '')}" />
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

        if (activeTab === 'roles') {
          const templates = RE.getRoleTemplates ? RE.getRoleTemplates() : RE.ROLE_TEMPLATES;
          const roleKeys = Object.keys(templates);
          let selectedRole = roleKeys[1] || roleKeys[0];
          const renderRoles = () => {
            const tpl = templates[selectedRole] || { label: selectedRole, permissions: [] };
            const activePerms = new Set(tpl.permissions || []);
            const affectedUsers = (state.users || []).filter((u) => u.role === selectedRole);
            const logs = Array.isArray(state.auditLogs) ? state.auditLogs : [];
            body.innerHTML = `
              <div class="card" style="margin-bottom:16px;">
                <div class="card-header">
                  <h3 class="card-title">إدارة صلاحيات الأدوار الوظيفية</h3>
                  <span class="badge badge-info">المستخدمون المتأثرون بهذا الدور: ${affectedUsers.length}</span>
                </div>
                <div class="card-body">
                  <div class="form-grid" style="margin-bottom:12px;">
                    <div class="field col-6">
                      <label>اختر الدور الوظيفي</label>
                      <select id="rl-select" class="select">
                        ${roleKeys.map((k) => `<option value="${esc(k)}" ${k === selectedRole ? 'selected' : ''}>${esc(templates[k].label)}</option>`).join('')}
                      </select>
                    </div>
                    <div class="field col-6" style="display:flex;align-items:flex-end;">
                      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;">
                        <input type="checkbox" id="rl-sync-users" /> تطبيق التغييرات على جميع المستخدمين الحاليين في هذا الدور (${affectedUsers.length})
                      </label>
                    </div>
                  </div>
                  <div class="grid grid-3" style="gap:8px;background:var(--bg-surface-2);padding:12px;border-radius:10px;border:1px solid var(--border-color);margin-bottom:14px;">
                    ${RE.PERMISSIONS_LIST.map((pm) => `
                      <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer;">
                        <input type="checkbox" class="rl-perm-cb" value="${esc(pm.id)}" ${activePerms.has(pm.id) ? 'checked' : ''} />
                        <span>${esc(pm.label)}</span>
                      </label>
                    `).join('')}
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" id="rl-save" class="btn btn-primary">حفظ صلاحيات الدور</button>
                    <button type="button" id="rl-reset" class="btn btn-outline">استعادة الافتراضي للدور</button>
                  </div>
                </div>
              </div>

              <div class="card">
                <div class="card-header"><h3 class="card-title">سجل تغييرات الإعدادات والصلاحيات</h3></div>
                <div class="card-body">
                  ${logs.length ? logs.slice(0, 15).map((lg) => `
                    <div style="padding:8px 10px;border-bottom:1px solid var(--border-color);font-size:12.5px;">
                      <strong>${esc(lg.by || 'مسؤول')}</strong>: ${esc(lg.summary || lg.action)}
                      <span style="color:var(--text-muted);font-size:11.5px;"> (${RE.ui.formatDate(lg.at)})</span>
                    </div>
                  `).join('') : '<div style="font-size:13px;color:var(--text-muted);">لا توجد تغييرات مسجلة بعد — سيتم تسجيل كل تعديل في الصلاحيات والإعدادات تلقائياً.</div>'}
                </div>
              </div>
            `;
            body.querySelector('#rl-select').onchange = (e) => { selectedRole = e.target.value; renderRoles(); };
            body.querySelector('#rl-reset').onclick = () => {
              const def = RE.ROLE_TEMPLATES[selectedRole];
              if (!def) return;
              templates[selectedRole] = { label: def.label, permissions: [...def.permissions] };
              renderRoles();
            };
            body.querySelector('#rl-save').onclick = async () => {
              const chosen = Array.from(body.querySelectorAll('.rl-perm-cb:checked')).map((c) => c.value);
              s.roleTemplates = s.roleTemplates || {};
              s.roleTemplates[selectedRole] = { label: tpl.label, permissions: chosen };
              const activeUser = RE.auth.getActiveUser();
              const nowIso = new Date().toISOString();
              state.auditLogs = Array.isArray(state.auditLogs) ? state.auditLogs : [];
              state.auditLogs.unshift({
                id: RE.storage.uid('aud'),
                at: nowIso,
                by: activeUser?.name || 'مسؤول',
                action: 'permissions_updated',
                summary: `تعديل صلاحيات دور «${tpl.label}» (${chosen.length} صلاحية)`
              });
              if (body.querySelector('#rl-sync-users').checked) {
                for (const u of affectedUsers) {
                  u.permissions = [...chosen];
                  if (RE.auth.isCloudMode() && RE.cloud?.adminUserAction) {
                    await RE.cloud.adminUserAction({ action: 'update', user: { ...u, permissions: chosen } });
                  }
                }
              }
              RE.storage.commit();
              RE.bus.emit('settings:updated');
              toast(`تم حفظ صلاحيات دور «${tpl.label}»`, 'success');
              renderRoles();
            };
          };
          renderRoles();
        }

        if (activeTab === 'future') {
          function formatLogTime(iso) {
            if (!iso) return '—';
            try {
              return new Date(iso).toLocaleString('ar-KW', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              });
            } catch (_) {
              return iso;
            }
          }

          function renderLogStatusBadge(st) {
            if (st === 'ok') return '<span class="badge badge-success">ناجح ✓</span>';
            if (st === 'fallback') return '<span class="badge badge-info">بديل ذكي</span>';
            return '<span class="badge badge-danger">خطأ</span>';
          }

          function paintFutureHub(hubStatus) {
            const cfg = hubStatus?.configured || {};
            const prefs = hubStatus?.preferences || {};
            const adm = hubStatus?.adminConfig || {};
            const logs = Array.isArray(hubStatus?.logs) ? hubStatus.logs : [];
            const isCloudConnected = Boolean(RE.cloud?.isReady?.());
            const firstCivil = (state.properties || []).find((p) => !p.isDraft && /^\d{8}$/.test(String(p.civilNumber || '').trim()))?.civilNumber || '12048592';

            const renderSecretHint = (masked, source) => {
              if (!masked) return '<span class="field-hint">غير مضاف في الخادم الآمن بعد</span>';
              const srcLabel = source === 'env' ? 'متغير بيئة الخادم' : 'مخزن في الخادم الآمن';
              return `<span class="field-hint" style="color:var(--status-success);">محفوظ (${esc(srcLabel)}): <code dir="ltr">${esc(masked)}</code> — اترك الحقل فارغاً للإبقاء عليه</span>`;
            };

            body.innerHTML = `
              <div style="display:flex;flex-direction:column;gap:18px;">
                <!-- Status Summary Strip -->
                <div class="card">
                  <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                    <div>
                      <h3 class="card-title" style="margin:0;">مركز التكاملات الخارجية والفحص الحي</h3>
                      <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">المفاتيح السرية تُحفظ حصراً في الخادم الآمن (<code>service_role</code>) ولا تصل إلى متصفح المستخدمين</div>
                    </div>
                    <button type="button" id="btn-refresh-int-status" class="btn btn-outline btn-sm">↻ تحديث الحالة</button>
                  </div>
                  <div class="card-body">
                    <div class="grid grid-2" style="gap:10px;">
                      <div style="padding:12px 14px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <div>
                          <div style="font-weight:800;font-size:13.5px;">🆔 الرقم الآلي PACI وخرائط الكويت</div>
                          <div style="font-size:11.5px;color:var(--text-secondary);">كويت فايندر + جلب إحداثيات OpenStreetMap الكويت</div>
                        </div>
                        <span class="badge ${cfg.paci ? 'badge-success' : 'badge-info'}">${cfg.paci ? 'مفعّل سحابياً ✓' : 'كويت فايندر + الخرائط ✓'}</span>
                      </div>

                      <div style="padding:12px 14px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <div>
                          <div style="font-weight:800;font-size:13.5px;">✨ محرك Gemini AI الذكي</div>
                          <div style="font-size:11.5px;color:var(--text-secondary);">الموديل: <code dir="ltr">${esc(prefs.geminiModel || 'gemini-3.8-flash')}</code></div>
                        </div>
                        <span class="badge ${cfg.gemini ? 'badge-success' : 'badge-warning'}">${cfg.gemini ? `متصل (${esc(prefs.geminiModel || '3.8-flash')}) ✓` : 'وضع المحلل الذكي المحلي'}</span>
                      </div>

                      <div style="padding:12px 14px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <div>
                          <div style="font-weight:800;font-size:13.5px;">💬 WhatsApp Business API</div>
                          <div style="font-size:11.5px;color:var(--text-secondary);">Graph API v22.0 + تطبيع أرقام الكويت (+965)</div>
                        </div>
                        <span class="badge ${cfg.whatsapp ? 'badge-success' : 'badge-info'}">${cfg.whatsapp ? `Cloud API متصل (${esc(prefs.whatsappSendMode || 'auto')}) ✓` : 'وضع واتساب المباشر (wa.me +965)'}</span>
                      </div>

                      <div style="padding:12px 14px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <div>
                          <div style="font-weight:800;font-size:13.5px;">🔗 Webhook & Mobile API Sync</div>
                          <div style="font-size:11.5px;color:var(--text-secondary);">بث أحداث النظام الموقّعة بالـ HMAC-SHA256</div>
                        </div>
                        <span class="badge ${cfg.webhook ? 'badge-success' : 'badge-neutral'}">${cfg.webhook ? 'مفعّل ✓' : 'غير مهيأ'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Credentials Form + Live Test Lab -->
                <div class="grid grid-2" style="align-items:start;">
                  <form id="integrations-form" class="card">
                    <div class="card-header"><h3 class="card-title">إعدادات ومفاتيح الربط الآمنة (Server Vault)</h3></div>
                    <div class="card-body">
                      ${!isCloudConnected ? '<div class="badge badge-warning" style="margin-bottom:12px;display:block;padding:8px 12px;">⚠ الوضع المحلي نشط حالياً — يلزم الاتصال السحابي لحفظ مفاتيح الخادم</div>' : ''}
                      <div class="form-grid">
                        <div class="field col-6">
                          <label>مفتاح PACI API (اختياري)</label>
                          <input id="int-paci-key" type="password" class="input" dir="ltr" autocomplete="new-password" placeholder="${adm.paciApiKeyMasked ? '•••••••• (اتركه فارغاً للإبقاء)' : 'مفتاح الهيئة العامة للمعلومات المدنية'}" />
                          ${renderSecretHint(adm.paciApiKeyMasked, adm.sources?.paciApiKey)}
                          ${adm.paciApiKeyMasked ? `<label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;margin-top:4px;cursor:pointer;"><input type="checkbox" data-clear-secret="paciApiKey" /> مسح المفتاح المحفوظ</label>` : ''}
                        </div>
                        <div class="field col-6">
                          <label>رابط PACI GIS Endpoint (HTTPS)</label>
                          <input id="int-paci-url" class="input" dir="ltr" value="${esc(adm.paciApiEndpoint || '')}" placeholder="https://gis.paci.gov.kw/api/..." />
                          <span class="field-hint">يتطلب https:// خارجي مخصص للمؤسسات</span>
                        </div>

                        <div class="field col-8">
                          <label>مفتاح Gemini AI (Google AI Studio)</label>
                          <input id="int-gemini" type="password" class="input" dir="ltr" autocomplete="new-password" placeholder="${adm.geminiApiKeyMasked ? '•••••••• (اتركه فارغاً للإبقاء)' : 'AIza...'}" />
                          ${renderSecretHint(adm.geminiApiKeyMasked, adm.sources?.geminiApiKey)}
                          ${adm.geminiApiKeyMasked ? `<label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;margin-top:4px;cursor:pointer;"><input type="checkbox" data-clear-secret="geminiApiKey" /> مسح المفتاح المحفوظ</label>` : ''}
                        </div>
                        <div class="field col-4">
                          <label>موديل Gemini AI</label>
                          <select id="int-gemini-model" class="select" dir="ltr">
                            <option value="gemini-3.8-flash" ${(adm.geminiModel || prefs.geminiModel || 'gemini-3.8-flash') === 'gemini-3.8-flash' ? 'selected' : ''}>gemini-3.8-flash (موصى به)</option>
                            <option value="gemini-3.5-flash-lite" ${(adm.geminiModel || prefs.geminiModel) === 'gemini-3.5-flash-lite' ? 'selected' : ''}>gemini-3.5-flash-lite (سريع)</option>
                          </select>
                        </div>

                        <div class="field col-6">
                          <label>WhatsApp Business Cloud Token</label>
                          <input id="int-wa-token" type="password" class="input" dir="ltr" autocomplete="new-password" placeholder="${adm.whatsappTokenMasked ? '•••••••• (اتركه فارغاً للإبقاء)' : 'EAAG...'}" />
                          ${renderSecretHint(adm.whatsappTokenMasked, adm.sources?.whatsappToken)}
                          ${adm.whatsappTokenMasked ? `<label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;margin-top:4px;cursor:pointer;"><input type="checkbox" data-clear-secret="whatsappToken" /> مسح التوكن المحفوظ</label>` : ''}
                        </div>
                        <div class="field col-6">
                          <label>WhatsApp Phone Number ID</label>
                          <input id="int-wa-id" class="input" dir="ltr" value="${esc(adm.whatsappPhoneId || '')}" placeholder="مثال: 109283746512345" />
                        </div>

                        <div class="field col-4">
                          <label>وضع إرسال الواتساب</label>
                          <select id="int-wa-mode" class="select">
                            <option value="auto" ${(adm.whatsappSendMode || prefs.whatsappSendMode || 'auto') === 'auto' ? 'selected' : ''}>تلقائي (Cloud API + بديل wa.me)</option>
                            <option value="cloud_api" ${(adm.whatsappSendMode || prefs.whatsappSendMode) === 'cloud_api' ? 'selected' : ''}>Cloud API مباشر فقط</option>
                            <option value="wa_me" ${(adm.whatsappSendMode || prefs.whatsappSendMode) === 'wa_me' ? 'selected' : ''}>روابط wa.me المباشرة فقط</option>
                          </select>
                        </div>
                        <div class="field col-4">
                          <label>اسم القالب الافتراضي</label>
                          <input id="int-wa-tpl" class="input" dir="ltr" value="${esc(adm.whatsappDefaultTemplate || prefs.whatsappDefaultTemplate || 'hello_world')}" />
                        </div>
                        <div class="field col-4">
                          <label>لغة القالب</label>
                          <input id="int-wa-tpl-lang" class="input" dir="ltr" value="${esc(adm.whatsappTemplateLang || prefs.whatsappTemplateLang || 'en_US')}" />
                        </div>

                        <div class="field col-6">
                          <label>رابط Webhook / Mobile Sync (HTTPS)</label>
                          <input id="int-webhook" class="input" dir="ltr" value="${esc(adm.webhookUrl || '')}" placeholder="https://api.example.com/webhook" />
                        </div>
                        <div class="field col-6">
                          <label>Webhook Secret (توقيع HMAC اختياري)</label>
                          <input id="int-webhook-secret" type="password" class="input" dir="ltr" autocomplete="new-password" placeholder="${adm.webhookSecretMasked ? '•••••••• (اتركه فارغاً للإبقاء)' : 'سر التوقيع الاختياري'}" />
                          ${renderSecretHint(adm.webhookSecretMasked, adm.sources?.webhookSecret)}
                          ${adm.webhookSecretMasked ? `<label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;margin-top:4px;cursor:pointer;"><input type="checkbox" data-clear-secret="webhookSecret" /> مسح السر المحفوظ</label>` : ''}
                        </div>
                      </div>
                    </div>
                    <div class="card-header" style="border-top:1px solid var(--border-color);border-bottom:none;justify-content:flex-end;">
                      <button type="submit" id="btn-save-integrations" class="btn btn-primary" ${!isCloudConnected ? 'disabled' : ''}>حفظ مفاتيح الربط في الخادم</button>
                    </div>
                  </form>

                  <!-- Live Test Lab Card -->
                  <div class="card">
                    <div class="card-header"><h3 class="card-title">مختبر فحص وتجربة التكاملات الحي 🧪</h3></div>
                    <div class="card-body" style="display:flex;flex-direction:column;gap:16px;">
                      <!-- 1. PACI & Geocoder Test -->
                      <div style="padding:12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);">
                        <div style="font-weight:800;font-size:13.5px;margin-bottom:8px;">1) اختبار الرقم الآلي PACI وإحداثيات الكويت</div>
                        <div class="form-grid">
                          <div class="field col-5">
                            <label>الرقم الآلي (8 أرقام)</label>
                            <input id="test-paci-civil" class="input" dir="ltr" maxlength="8" value="${esc(firstCivil)}" />
                          </div>
                          <div class="field col-7">
                            <label>عنوان / منطقة في الكويت</label>
                            <input id="test-geo-area" class="input" value="الشامية قطعة 3" placeholder="مثال: الشامية قطعة 3" />
                          </div>
                        </div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
                          <button type="button" id="btn-test-paci" class="btn btn-outline btn-sm">🔍 فحص الرقم الآلي (PACI)</button>
                          <button type="button" id="btn-test-geo" class="btn btn-accent btn-sm">🛰 جلب إحداثيات العنوان</button>
                        </div>
                        <div id="test-paci-result" class="hidden" style="margin-top:10px;font-size:12.5px;padding:10px;border-radius:8px;background:var(--bg-surface);border:1px solid var(--border-color);"></div>
                      </div>

                      <!-- 2. Gemini AI Test -->
                      <div style="padding:12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);">
                        <div style="font-weight:800;font-size:13.5px;margin-bottom:8px;">2) اختبار محرك البحث الذكي (Gemini AI / المحلي)</div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                          <input id="test-gemini-query" class="input" style="flex:1;min-width:190px;" value="بيت في الشامية أو عقار متاح للبيع مع ذكر السبب" />
                          <button type="button" id="btn-test-gemini" class="btn btn-primary btn-sm">✨ اختبار البحث الذكي</button>
                        </div>
                        <div id="test-gemini-result" class="hidden" style="margin-top:10px;font-size:12.5px;padding:10px;border-radius:8px;background:var(--bg-surface);border:1px solid var(--border-color);"></div>
                      </div>

                      <!-- 3. WhatsApp Business API Test -->
                      <div style="padding:12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);">
                        <div style="font-weight:800;font-size:13.5px;margin-bottom:8px;">3) اختبار WhatsApp Business Cloud API</div>
                        <div class="form-grid">
                          <div class="field col-6">
                            <label>رقم المستلم</label>
                            <input id="test-wa-phone" class="input" dir="ltr" value="${esc(s.whatsapp || '96593330230')}" placeholder="965xxxxxxxx أو 8 أرقام" />
                          </div>
                          <div class="field col-6">
                            <label>نوع الإرسال للاختبار</label>
                            <select id="test-wa-type" class="select">
                              <option value="template">قالب (${esc(adm.whatsappDefaultTemplate || prefs.whatsappDefaultTemplate || 'hello_world')})</option>
                              <option value="text">رسالة نصية تجريبية</option>
                            </select>
                          </div>
                          <div class="field col-12">
                            <input id="test-wa-msg" class="input" value="رسالة اختبار من نظام شركة فيلا العقاري" placeholder="نص الرسالة التجريبية..." />
                          </div>
                        </div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
                          <button type="button" id="btn-test-wa-cloud" class="btn btn-whatsapp btn-sm">📤 اختبار الإرسال عبر Cloud API</button>
                          <button type="button" id="btn-test-wa-me" class="btn btn-outline btn-sm">🔗 معاينة رابط wa.me (+965)</button>
                        </div>
                        <div id="test-wa-result" class="hidden" style="margin-top:10px;font-size:12.5px;padding:10px;border-radius:8px;background:var(--bg-surface);border:1px solid var(--border-color);"></div>
                      </div>

                      <!-- 4. Webhook Test -->
                      <div style="padding:12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                        <div>
                          <div style="font-weight:800;font-size:13.5px;">4) اختبار Webhook</div>
                          <div id="test-webhook-result" style="font-size:12px;color:var(--text-secondary);">إرسال حدث تجريبي إلى رابط الـ Webhook المحفوظ</div>
                        </div>
                        <button type="button" id="btn-test-webhook" class="btn btn-outline btn-sm">⚡ إرسال حدث اختبار</button>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Integration Logs Table -->
                <div class="card">
                  <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <h3 class="card-title" style="margin:0;">سجل عمليات الربط والفحص السحابي</h3>
                    <button type="button" id="btn-refresh-int-logs" class="btn btn-ghost btn-sm">↻ تحديث السجل</button>
                  </div>
                  <div class="card-body" style="padding:0;overflow-x:auto;">
                    ${logs.length ? `
                      <table class="table">
                        <thead>
                          <tr>
                            <th>الخدمة</th>
                            <th>العملية</th>
                            <th>الحالة</th>
                            <th>الزمن</th>
                            <th>الملخص</th>
                            <th>الموظف</th>
                            <th>التوقيت</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${logs.map((lg) => `
                            <tr>
                              <td><strong>${esc(lg.service)}</strong></td>
                              <td><code dir="ltr" style="font-size:11.5px;">${esc(lg.action)}</code></td>
                              <td>${renderLogStatusBadge(lg.status)}${lg.http_status ? ` <span style="font-size:11px;color:var(--text-muted);" dir="ltr">(${lg.http_status})</span>` : ''}</td>
                              <td dir="ltr">${lg.latency_ms ? `${lg.latency_ms}ms` : '—'}</td>
                              <td>${esc(lg.summary || '—')}</td>
                              <td>${esc(lg.actor_name || '—')}</td>
                              <td style="white-space:nowrap;">${esc(formatLogTime(lg.created_at))}</td>
                            </tr>
                          `).join('')}
                        </tbody>
                      </table>
                    ` : '<div style="padding:18px;font-size:13px;color:var(--text-secondary);">لا توجد عمليات فحص أو اتصال مسجلة بعد — جرّب أي زر من مختبر الفحص أعلاه.</div>'}
                  </div>
                </div>

                <!-- Backup & Future Modules Section -->
                <div class="card">
                  <div class="card-header"><h3 class="card-title">النسخ الاحتياطي ونقل البيانات والموديولات</h3></div>
                  <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                      <p style="margin:0;font-size:13.5px;color:var(--text-secondary);max-width:650px;">يمكنك تصدير كامل قاعدة البيانات شاملة العقارات والصور والمرفقات والعقود والطلبات والمكاتب المتعاونة في ملف JSON واحد أو استعادتها في أي وقت.</p>
                      <div style="display:flex;gap:10px;flex-wrap:wrap;">
                        <button type="button" id="btn-export-backup" class="btn btn-primary">تصدير نسخة احتياطية كاملة (JSON)</button>
                        <button type="button" id="btn-import-backup" class="btn btn-outline">استيراد نسخة احتياطية</button>
                        <input id="import-backup-input" type="file" accept=".json,application/json" class="hidden" />
                      </div>
                    </div>
                    <hr style="border:none;border-top:1px solid var(--border-color);margin:2px 0;" />
                    <div>
                      <h4 style="margin:0 0 8px;font-size:14px;">حالة الموديولات والتكاملات في المنصة</h4>
                      <div class="grid grid-2" style="gap:8px;">
                        ${RE.FUTURE_MODULES.map((m) => `
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;border-radius:8px;background:var(--bg-surface-2);font-size:12.5px;">
                            <div><strong>${esc(m.title)}</strong><div style="color:var(--text-muted);font-size:11.5px;">${esc(m.desc)}</div></div>
                            <span class="badge ${String(m.status).includes('مفعّل') ? 'badge-success' : 'badge-info'}">${esc(m.status)}</span>
                          </div>
                        `).join('')}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            `;

            // Refresh status & logs handlers
            const reloadHub = async () => {
              const latest = await RE.adapters.refreshStatus(true);
              if (activeTab === 'future' && document.body.contains(body)) {
                paintFutureHub(latest);
              }
            };
            body.querySelector('#btn-refresh-int-status').onclick = reloadHub;
            body.querySelector('#btn-refresh-int-logs').onclick = reloadHub;

            // Save configuration form
            body.querySelector('#integrations-form').onsubmit = async (e) => {
              e.preventDefault();
              const btn = body.querySelector('#btn-save-integrations');
              const clearChecked = (field) => Boolean(body.querySelector(`[data-clear-secret="${field}"]`)?.checked);
              const valOrKeep = (sel, secretField) => {
                if (clearChecked(secretField)) return '';
                const v = body.querySelector(sel).value.trim();
                return v || '__KEEP__';
              };

              btn.disabled = true;
              try {
                const res = await RE.adapters.saveServerConfig({
                  paciApiKey: valOrKeep('#int-paci-key', 'paciApiKey'),
                  paciApiEndpoint: body.querySelector('#int-paci-url').value.trim(),
                  geminiApiKey: valOrKeep('#int-gemini', 'geminiApiKey'),
                  geminiModel: body.querySelector('#int-gemini-model').value,
                  whatsappToken: valOrKeep('#int-wa-token', 'whatsappToken'),
                  whatsappPhoneId: body.querySelector('#int-wa-id').value.trim(),
                  whatsappSendMode: body.querySelector('#int-wa-mode').value,
                  whatsappDefaultTemplate: body.querySelector('#int-wa-tpl').value.trim() || 'hello_world',
                  whatsappTemplateLang: body.querySelector('#int-wa-tpl-lang').value.trim() || 'en_US',
                  webhookUrl: body.querySelector('#int-webhook').value.trim(),
                  webhookSecret: valOrKeep('#int-webhook-secret', 'webhookSecret')
                });
                if (!res || !res.ok) {
                  toast(res?.error || 'تعذر حفظ مفاتيح التكامل في الخادم', 'danger');
                  return;
                }
                toast('✓ تم حفظ إعدادات ومفاتيح التكامل في الخادم الآمن', 'success');
                paintFutureHub(res);
              } finally {
                if (document.body.contains(btn)) btn.disabled = false;
              }
            };

            // Test 1A: PACI Civil Number
            body.querySelector('#btn-test-paci').onclick = async () => {
              const outEl = body.querySelector('#test-paci-result');
              const civil = body.querySelector('#test-paci-civil').value.trim();
              outEl.classList.remove('hidden');
              outEl.innerHTML = '⏳ جاري اختبار الرقم الآلي...';
              const res = await RE.adapters.lookupPaciCivilNumber(civil, { isTest: true });
              if (res.ok && res.data) {
                const d = res.data;
                outEl.innerHTML = `
                  <div style="color:var(--status-success);font-weight:800;margin-bottom:4px;">✓ نجح الاستعلام (${esc(res.source)})</div>
                  <div>العنوان: ${esc([d.governorate, d.area, d.block ? `قطعة ${d.block}` : '', d.street].filter(Boolean).join(' — ') || 'متاح عبر الرابط')}</div>
                  ${d.lat && d.lng ? `<div dir="ltr" style="margin-top:2px;">Coords: ${esc(d.lat)}, ${esc(d.lng)}</div>` : ''}
                  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                    ${res.kuwaitFinderUrl ? `<a class="btn btn-outline btn-sm" href="${esc(res.kuwaitFinderUrl)}" target="_blank" rel="noopener">فتح كويت فايندر ↗</a>` : ''}
                    ${res.googleMapsUrl ? `<a class="btn btn-outline btn-sm" href="${esc(res.googleMapsUrl)}" target="_blank" rel="noopener">فتح Google Maps ↗</a>` : ''}
                  </div>
                `;
              } else {
                outEl.innerHTML = `
                  <div style="font-weight:700;">${esc(res.message || 'النتيجة')}${res.reason ? ` <span class="badge badge-neutral">${esc(res.reason)}</span>` : ''}</div>
                  ${res.kuwaitFinderUrl ? `<div style="margin-top:6px;"><a class="btn btn-outline btn-sm" href="${esc(res.kuwaitFinderUrl)}" target="_blank" rel="noopener">معاينة كويت فايندر المباشر ↗</a></div>` : ''}
                `;
              }
            };

            // Test 1B: Kuwait Address Geocoding
            body.querySelector('#btn-test-geo').onclick = async () => {
              const outEl = body.querySelector('#test-paci-result');
              const q = body.querySelector('#test-geo-area').value.trim();
              if (!q) return toast('أدخل منطقة أو عنواناً للاختبار', 'warning');
              outEl.classList.remove('hidden');
              outEl.innerHTML = '⏳ جاري جلب إحداثيات العنوان من خرائط الكويت...';
              const res = await RE.adapters.geocodeKuwaitAddress({ query: q }, { isTest: true });
              if (res && res.ok) {
                outEl.innerHTML = `
                  <div style="color:var(--status-success);font-weight:800;margin-bottom:4px;">✓ تم جلب الإحداثيات (${esc(res.source)}${res.latencyMs ? ` • ${res.latencyMs}ms` : ''})</div>
                  <div>${esc(res.displayName || q)}</div>
                  <div dir="ltr" style="margin-top:2px;">lat: ${esc(res.lat)}, lng: ${esc(res.lng)}</div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                    <a class="btn btn-outline btn-sm" href="${esc(res.googleMapsUrl)}" target="_blank" rel="noopener">Google Maps ↗</a>
                    <a class="btn btn-outline btn-sm" href="${esc(res.kuwaitFinderUrl)}" target="_blank" rel="noopener">Kuwait Finder ↗</a>
                  </div>
                `;
              } else {
                outEl.innerHTML = `<div style="color:var(--status-danger);">${esc(res?.message || 'تعذر جلب الإحداثيات')}</div>`;
              }
            };

            // Test 2: Gemini AI Search
            body.querySelector('#btn-test-gemini').onclick = async () => {
              const outEl = body.querySelector('#test-gemini-result');
              const q = body.querySelector('#test-gemini-query').value.trim();
              if (!q) return toast('أدخل استعلام البحث للاختبار', 'warning');
              outEl.classList.remove('hidden');
              outEl.innerHTML = '⏳ جاري التحليل الذكي...';
              const reply = await RE.adapters.askGeminiRecommendation(q, { isTest: true });
              const badge = reply.mode === 'gemini_live'
                ? `<span class="badge badge-success">✨ Gemini AI (${esc(reply.modelUsed)}) • ${reply.latencyMs}ms</span>`
                : `<span class="badge badge-info">🧠 المحلل الذكي المحلي</span>`;
              outEl.innerHTML = `
                <div style="margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  ${badge}
                  <span style="color:var(--text-muted);">${reply.properties?.length || 0} عقار مطابق</span>
                </div>
                ${reply.serverError ? `<div style="color:#b45309;font-size:11.5px;margin-bottom:4px;">تنبيه خادم Gemini: ${esc(reply.serverError)}</div>` : ''}
                <div style="font-weight:700;line-height:1.5;">${esc(reply.summary)}</div>
                ${reply.properties?.length ? `
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                    ${reply.properties.map((p) => `<button type="button" class="btn btn-outline btn-sm" data-test-open-prop="${esc(p.id)}"><span class="code-chip" style="font-size:10.5px;">${esc(p.code)}</span> ${esc(p.area || p.typeLabel)}</button>`).join('')}
                  </div>
                ` : ''}
              `;
              outEl.querySelectorAll('[data-test-open-prop]').forEach((b) => {
                b.onclick = () => RE.ui.openPropertyDetailModal(b.dataset.testOpenProp);
              });
            };

            // Test 3A: WhatsApp Cloud API
            body.querySelector('#btn-test-wa-cloud').onclick = async () => {
              const outEl = body.querySelector('#test-wa-result');
              const phone = body.querySelector('#test-wa-phone').value.trim();
              const sendType = body.querySelector('#test-wa-type').value;
              const message = body.querySelector('#test-wa-msg').value.trim();
              outEl.classList.remove('hidden');
              outEl.innerHTML = '⏳ جاري اختبار WhatsApp Business Cloud API...';
              const res = await RE.adapters.sendWhatsAppMessage(phone, message, {
                forceCloudApi: true,
                noFallbackOpen: true,
                silent: true,
                sendType,
                isTest: true
              });
              if (res && res.ok && res.mode === 'cloud_api') {
                outEl.innerHTML = `
                  <div style="color:var(--status-success);font-weight:800;">✓ تم الإرسال عبر Meta Cloud API (${res.latencyMs || 0}ms)</div>
                  <div dir="ltr" style="margin-top:2px;">To: ${esc(res.normalizedPhone)} • Message ID: ${esc(res.messageId || 'accepted')}</div>
                `;
              } else {
                const normalized = res?.normalizedPhone || RE.adapters.normalizeKuwaitPhone(phone);
                outEl.innerHTML = `
                  <div style="font-weight:700;color:${res?.reason === 'not_configured' ? 'var(--text-primary)' : 'var(--status-danger)'};">
                    ${esc(res?.error || res?.message || 'Cloud API غير مهيأ — يمكنك الإرسال مباشرة عبر wa.me')}
                  </div>
                  <div dir="ltr" style="margin-top:4px;font-size:11.5px;color:var(--text-secondary);">Normalized: +${esc(normalized)}</div>
                  ${res?.url ? `<div style="margin-top:6px;"><a class="btn btn-whatsapp btn-sm" href="${esc(res.url)}" target="_blank" rel="noopener">فتح رابط wa.me التجريبي ↗</a></div>` : ''}
                `;
              }
            };

            // Test 3B: WhatsApp wa.me preview
            body.querySelector('#btn-test-wa-me').onclick = () => {
              const outEl = body.querySelector('#test-wa-result');
              const phone = body.querySelector('#test-wa-phone').value.trim();
              const message = body.querySelector('#test-wa-msg').value.trim();
              const normalized = RE.adapters.normalizeKuwaitPhone(phone);
              const waUrl = RE.adapters.buildWaMeUrl(normalized, message);
              outEl.classList.remove('hidden');
              outEl.innerHTML = `
                <div style="font-weight:700;">رابط واتساب الموحد لدولة الكويت جاهز:</div>
                <div dir="ltr" style="margin:4px 0;word-break:break-all;font-size:11.5px;color:var(--text-secondary);">${esc(waUrl)}</div>
                <a class="btn btn-whatsapp btn-sm" href="${esc(waUrl)}" target="_blank" rel="noopener">فتح المحادثة في نافذة جديدة ↗</a>
              `;
            };

            // Test 4: Webhook
            body.querySelector('#btn-test-webhook').onclick = async () => {
              const outEl = body.querySelector('#test-webhook-result');
              outEl.textContent = '⏳ جاري إرسال حدث الاختبار...';
              const res = await RE.adapters.dispatchWebhook('integration.test', {
                company: s.companyName,
                testedAt: new Date().toISOString()
              }, { isTest: true });
              if (!res) {
                outEl.innerHTML = '<span style="color:var(--status-danger);">يتطلب الاتصال السحابي لاختبار Webhook</span>';
              } else if (res.ok) {
                outEl.innerHTML = `<span style="color:var(--status-success);font-weight:700;">✓ استجاب خادم Webhook بنجاح (HTTP ${res.status} • ${res.latencyMs || 0}ms)</span>`;
              } else {
                outEl.innerHTML = `<span style="color:#b45309;">${esc(res.message || res.error || `HTTP ${res.status || 0}`)}</span>`;
              }
            };

            // Export / Import Backup (preserved)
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

          paintFutureHub(RE.adapters.getCachedStatus?.());
          if (RE.cloud?.isReady?.()) {
            RE.adapters.refreshStatus?.(true).then((fresh) => {
              if (activeTab === 'future' && document.body.contains(body)) {
                paintFutureHub(fresh);
              }
            }).catch(() => {});
          }
        }
      }

      paint();
    }
  };
})(window);
