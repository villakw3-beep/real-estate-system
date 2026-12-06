(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.users = {
    title: 'إدارة المستخدمين',
    subtitle: 'إدارة فريق العمل والأدوار وصلاحيات الوصول الدقيقة',
    render(container) {
      const state = RE.storage.getState();
      const { esc, icon, toast, openModal, closeModal } = RE.ui;

      function openUserModal(editUser = null) {
        const roleTemplates = RE.getRoleTemplates ? RE.getRoleTemplates() : RE.ROLE_TEMPLATES;
        const currentRole = editUser ? editUser.role : 'broker';
        const currentPerms = new Set(editUser ? (editUser.permissions || []) : (roleTemplates[currentRole]?.permissions || []));

        const modal = openModal({
          title: editUser ? `تعديل المستخدم: ${esc(editUser.name)}` : 'إضافة مستخدم جديد',
          bodyHtml: `
            <div class="form-grid">
              <div class="field col-6">
                <label>الاسم الكامل <span class="req">*</span></label>
                <input id="um-name" class="input" value="${esc(editUser?.name || '')}" required />
              </div>
              <div class="field col-6">
                <label>اسم المستخدم للدخول <span class="req">*</span></label>
                <input id="um-username" class="input" dir="ltr" value="${esc(editUser?.username || '')}" placeholder="username" required />
              </div>
              <div class="field col-6">
                <label>${editUser ? 'كلمة مرور جديدة (اتركه فارغاً للإبقاء)' : 'كلمة المرور <span class="req">*</span>'}</label>
                <input id="um-password" type="password" class="input" dir="ltr" placeholder="${editUser ? '••••••••' : '6 أحرف على الأقل'}" ${editUser ? '' : 'required'} />
              </div>
              <div class="field col-6">
                <label>البريد الإلكتروني</label>
                <input id="um-email" type="email" class="input" dir="ltr" value="${esc(editUser?.email || '')}" />
              </div>
              <div class="field col-6">
                <label>الهاتف</label>
                <input id="um-phone" class="input" dir="ltr" value="${esc(editUser?.phone || '')}" />
              </div>
              <div class="field col-6">
                <label>الدور الوظيفي</label>
                <select id="um-role" class="select">
                  ${Object.entries(roleTemplates).map(([k, v]) => `<option value="${k}" ${k === currentRole ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}
                </select>
              </div>

              <div class="field col-12">
                <label>الصلاحيات الممنوحة</label>
                <div id="um-perms-grid" class="grid grid-3" style="gap:8px;background:var(--bg-surface-2);padding:12px;border-radius:10px;border:1px solid var(--border-color);">
                  ${RE.PERMISSIONS_LIST.map((p) => `
                    <label style="display:flex;align-items:center;gap:7px;font-weight:600;font-size:13px;cursor:pointer;">
                      <input type="checkbox" class="um-perm-cb" value="${p.id}" ${currentPerms.has(p.id) ? 'checked' : ''} />
                      <span>${esc(p.label)}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            </div>
          `,
          footerHtml: `
            <button type="button" class="btn btn-primary" id="um-save">${editUser ? 'حفظ التغييرات' : 'إنشاء المستخدم'}</button>
            <button type="button" class="btn btn-outline" id="um-cancel">إلغاء</button>
          `
        });

        modal.querySelector('#um-role').onchange = (e) => {
          const tpl = roleTemplates[e.target.value];
          if (!tpl) return;
          const set = new Set(tpl.permissions);
          modal.querySelectorAll('.um-perm-cb').forEach((cb) => {
            cb.checked = set.has(cb.value);
          });
        };

        modal.querySelector('#um-cancel').onclick = closeModal;
        const saveBtn = modal.querySelector('#um-save');
        saveBtn.onclick = async () => {
          const name = modal.querySelector('#um-name').value.trim();
          const username = modal.querySelector('#um-username').value.trim().toLowerCase();
          const password = modal.querySelector('#um-password').value;

          if (!name || !username) return toast('يرجى إدخال الاسم الكامل واسم المستخدم للدخول', 'warning');
          if (!/^[a-z0-9._-]{2,64}$/.test(username)) {
            return toast('اسم المستخدم يجب أن يكون بأحرف إنجليزية وأرقام فقط بدون مسافات (2-64 حرفاً)', 'warning');
          }

          const dupUser = (state.users || []).some(
            (u) => (!editUser || u.id !== editUser.id) && String(u.username || '').trim().toLowerCase() === username
          );
          if (dupUser) return toast('اسم المستخدم مستخدم مسبقاً لموظف آخر', 'danger');

          if (!editUser && password.length < 6) {
            return toast('كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'warning');
          }
          if (editUser && password && password.length < 6) {
            return toast('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل', 'warning');
          }

          const role = modal.querySelector('#um-role').value;
          const roleLabel = RE.ROLE_TEMPLATES[role]?.label || role;
          const permissions = Array.from(modal.querySelectorAll('.um-perm-cb:checked')).map((c) => c.value);

          const payload = {
            name,
            username,
            email: modal.querySelector('#um-email').value.trim(),
            phone: modal.querySelector('#um-phone').value.trim(),
            role,
            roleLabel,
            permissions
          };

          if (RE.auth.isCloudMode()) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'جاري الحفظ على الخادم...';
            try {
              const res = await RE.cloud.adminUserAction({
                action: editUser ? 'update' : 'create',
                user: { ...payload, id: editUser?.id, password }
              });
              if (!res.ok) {
                return toast(res.error || 'تعذر حفظ المستخدم على الخادم', 'danger');
              }
              RE.bus.emit('auth:changed');
              closeModal();
              paint();
              toast(editUser ? 'تم تحديث المستخدم والصلاحيات على الخادم ✓' : 'تم إنشاء حساب المستخدم بنجاح على الخادم ✓', 'success');
              return;
            } finally {
              saveBtn.disabled = false;
              saveBtn.textContent = editUser ? 'حفظ التغييرات' : 'إنشاء المستخدم';
            }
          }

          if (password) {
            payload.passwordHash = RE.auth.hashPassword(password);
          }

          if (editUser) {
            Object.assign(editUser, payload);
            toast('تم تحديث المستخدم والصلاحيات', 'success');
          } else {
            state.users.push({
              id: RE.storage.uid('usr'),
              ...payload,
              active: true,
              createdAt: new Date().toISOString()
            });
            toast('تم إضافة المستخدم بنجاح', 'success');
          }
          RE.storage.commit();
          RE.bus.emit('auth:changed');
          closeModal();
          paint();
        };
      }

      function paint() {
        const users = state.users || [];
        container.innerHTML = `
          <div class="toolbar">
            <button id="btn-add-user" class="btn btn-primary">+ إضافة مستخدم جديد</button>
            <span style="font-size:13px;color:var(--text-secondary);">المستخدمون المسجلون: <strong>${users.length}</strong></span>
          </div>

          <div class="card">
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>الاسم</th>
                    <th>الدور الوظيفي</th>
                    <th>البريد / الهاتف</th>
                    <th>الصلاحيات</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  ${users.map((u) => {
                    const isActiveSession = u.id === state.activeUserId;
                    return `
                      <tr>
                        <td>
                          <strong>${esc(u.name)}</strong>
                          ${isActiveSession ? '<span class="badge badge-accent" style="margin-right:6px;">الجلسة الحالية</span>' : ''}
                          ${u.username ? `<div dir="ltr" style="font-size:12px;color:var(--text-muted);text-align:right;">@${esc(u.username)}</div>` : ''}
                        </td>
                        <td><span class="badge badge-primary">${esc(u.roleLabel)}</span></td>
                        <td style="font-size:12.5px;color:var(--text-secondary);">${esc(u.email || '—')}<br/>${esc(u.phone || '')}</td>
                        <td><span class="badge badge-neutral">${(u.permissions || []).length} صلاحية</span></td>
                        <td><span class="badge ${u.active ? 'badge-success' : 'badge-danger'}">${u.active ? 'نشط' : 'موقوف'}</span></td>
                        <td>
                          <div style="display:flex;gap:6px;flex-wrap:wrap;">
                            ${!RE.auth.isCloudMode() && !isActiveSession && u.active ? `<button class="btn btn-outline btn-sm" data-switch-user="${u.id}">تبديل الجلسة</button>` : ''}
                            <button class="btn btn-outline btn-sm" data-edit-user="${u.id}">${icon('edit')} تعديل</button>
                            ${users.length > 1 && !isActiveSession ? `<button class="btn btn-danger btn-sm" data-toggle-user="${u.id}">${u.active ? 'إيقاف' : 'تفعيل'}</button>` : ''}
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;

        container.querySelector('#btn-add-user').onclick = () => openUserModal();
        container.querySelectorAll('[data-edit-user]').forEach((b) => {
          b.onclick = () => {
            const u = users.find((x) => x.id === b.dataset.editUser);
            if (u) openUserModal(u);
          };
        });
        container.querySelectorAll('[data-switch-user]').forEach((b) => {
          b.onclick = () => {
            RE.auth.setSessionUser(b.dataset.switchUser);
            RE.bus.emit('auth:changed');
            toast('تم تبديل المستخدم النشط', 'success');
            RE.router.go('dashboard');
          };
        });
        container.querySelectorAll('[data-toggle-user]').forEach((b) => {
          b.onclick = async () => {
            const u = users.find((x) => x.id === b.dataset.toggleUser);
            if (!u) return;
            if (RE.auth.isCloudMode()) {
              const res = await RE.cloud.adminUserAction({
                action: 'toggle_active',
                userId: u.id,
                active: !u.active
              });
              if (!res.ok) return toast(res.error || 'تعذر تغيير حالة الحساب', 'danger');
              toast(u.active ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب', 'success');
              paint();
              return;
            }
            u.active = !u.active;
            RE.storage.commit();
            paint();
          };
        });
      }

      paint();
    }
  };
})(window);
