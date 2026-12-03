'use strict';

const {
  getEnv,
  sendJson,
  readJsonBody,
  sbRest,
  sbAuthAdmin,
  verifyCaller,
  verifyPasswordGrant
} = require('./_lib/supabase');

function sanitizeProfileRow(row) {
  return {
    id: row.id,
    authUserId: row.auth_user_id || '',
    username: row.username,
    email: row.email,
    name: row.name,
    phone: row.phone || '',
    role: row.role,
    roleLabel: row.role_label || '',
    permissions: Array.isArray(row.permissions) ? row.permissions : [],
    active: row.active !== false,
    version: row.version || 1,
    createdAt: row.created_at
  };
}

function normalizeEmail(username, rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (email && email.includes('@') && !/[\s,*%()]/.test(email)) return email;
  const cleanUser = String(username || 'staff').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'staff';
  return `${cleanUser}@villa-realestate.kw`;
}

function escapeIlikeExact(val) {
  return String(val || '').replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

function canManageUsers(profile) {
  if (!profile || profile.active === false) return false;
  if (profile.role === 'admin') return true;
  return Array.isArray(profile.permissions) && profile.permissions.includes('users.manage');
}

async function writeAudit(entry) {
  try {
    await sbRest('audit_logs', {
      method: 'POST',
      useServiceRole: true,
      body: {
        actor_auth_id: entry.actorAuthId || null,
        actor_profile_id: entry.actorProfileId || '',
        actor_name: entry.actorName || '',
        action: entry.action,
        entity_table: 'staff_profiles',
        entity_id: entry.entityId,
        summary: entry.summary || '',
        before_data: entry.beforeData || null,
        after_data: entry.afterData || null
      }
    });
  } catch (err) {
    console.error('[api/admin-users] Audit insert warning:', err.message);
  }
}

async function createOrFindAuthUser({ email, password, name, role, profileId, active }) {
  const createRes = await sbAuthAdmin('users', {
    method: 'POST',
    body: {
      email,
      password,
      email_confirm: true,
      app_metadata: { role, profile_id: profileId },
      user_metadata: { name },
      ban_duration: active === false ? '876000h' : 'none'
    }
  });
  if (createRes.ok && createRes.data && createRes.data.id) {
    return { ok: true, authUserId: createRes.data.id, created: true };
  }

  // Handle idempotent re-run when user exists in auth.users
  const msg = String(createRes.data?.msg || createRes.data?.message || '').toLowerCase();
  if (msg.includes('already') || msg.includes('exists') || createRes.status === 422) {
    const listRes = await sbAuthAdmin('users?page=1&per_page=100', { method: 'GET' });
    const users = Array.isArray(listRes.data?.users) ? listRes.data.users : [];
    const existing = users.find((u) => String(u.email || '').toLowerCase() === email.toLowerCase());
    if (existing) {
      await sbAuthAdmin(`users/${existing.id}`, {
        method: 'PUT',
        body: {
          password,
          email_confirm: true,
          app_metadata: { role, profile_id: profileId },
          user_metadata: { name },
          ban_duration: active === false ? '876000h' : 'none'
        }
      });
      return { ok: true, authUserId: existing.id, created: false };
    }
  }
  return {
    ok: false,
    error: createRes.data?.msg || createRes.data?.message || 'Failed to provision Auth user'
  };
}

async function handleBootstrap(body, res) {
  const existing = await sbRest('staff_profiles', {
    useServiceRole: true,
    query: 'select=id&limit=1'
  });
  if (!existing.ok) {
    return sendJson(res, 500, { error: 'Failed to check initialization status' });
  }
  if (Array.isArray(existing.data) && existing.data.length > 0) {
    return sendJson(res, 409, { error: 'النظام مهيأ مسبقاً بحسابات الموظفين' });
  }

  const inputUsers = Array.isArray(body.users) ? body.users.slice(0, 20) : [];
  if (!inputUsers.length) {
    return sendJson(res, 400, { error: 'No initial staff accounts supplied' });
  }

  const createdProfiles = [];
  for (const u of inputUsers) {
    const id = String(u.id || '').trim() || `usr_${Date.now().toString(36)}`;
    const username = String(u.username || '').trim().toLowerCase();
    const email = normalizeEmail(username, u.email);
    const password = String(u.password || '');
    const name = String(u.name || username || 'موظف').trim();
    const role = String(u.role || 'broker');
    const active = u.active !== false;

    if (!username || password.length < 6) {
      return sendJson(res, 400, { error: `Invalid bootstrap credentials for ${username || id}` });
    }

    const authProvision = await createOrFindAuthUser({
      email,
      password,
      name,
      role,
      profileId: id,
      active
    });
    if (!authProvision.ok) {
      return sendJson(res, 500, { error: authProvision.error });
    }

    const profileRow = {
      id,
      auth_user_id: authProvision.authUserId,
      username,
      email,
      name,
      phone: String(u.phone || ''),
      role,
      role_label: String(u.roleLabel || ''),
      permissions: Array.isArray(u.permissions) ? u.permissions : [],
      active
    };

    const insertRes = await sbRest('staff_profiles', {
      method: 'POST',
      useServiceRole: true,
      prefer: 'return=representation',
      body: profileRow
    });
    if (!insertRes.ok) {
      return sendJson(res, 500, { error: insertRes.data?.message || 'Failed to save staff profile' });
    }
    const saved = Array.isArray(insertRes.data) ? insertRes.data[0] : profileRow;
    createdProfiles.push(sanitizeProfileRow(saved));
  }

  await writeAudit({
    action: 'bootstrap',
    entityId: 'staff_profiles',
    summary: `تهيئة أولية لـ ${createdProfiles.length} حسابات موظفين`,
    afterData: { count: createdProfiles.length, usernames: createdProfiles.map((p) => p.username) }
  });

  return sendJson(res, 200, { ok: true, profiles: createdProfiles });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const { url, secretKey } = getEnv();
  if (!url || !secretKey) {
    return sendJson(res, 503, { error: 'Cloud server configuration incomplete' });
  }

  try {
    const body = await readJsonBody(req);
    const action = String(body.action || '').trim();

    if (action === 'bootstrap') {
      return await handleBootstrap(body, res);
    }

    const caller = await verifyCaller(req);
    if (!caller) {
      return sendJson(res, 401, { error: 'انتهت الجلسة أو الحساب غير مصرح له' });
    }

    const actor = caller.profile;
    const isAdmin = canManageUsers(actor);

    if (action === 'change_password') {
      const targetId = String(body.userId || actor.id).trim();
      const newPassword = String(body.newPassword || '');
      const oldPassword = String(body.oldPassword || '');
      const isSelf = targetId === actor.id;

      if (!isSelf && !isAdmin) {
        return sendJson(res, 403, { error: 'ليس لديك صلاحية تعديل كلمة مرور مستخدم آخر' });
      }
      if (newPassword.length < 6) {
        return sendJson(res, 400, { error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل' });
      }

      const targetRes = await sbRest('staff_profiles', {
        useServiceRole: true,
        query: `id=eq.${encodeURIComponent(targetId)}&limit=1`
      });
      const target = Array.isArray(targetRes.data) ? targetRes.data[0] : null;
      if (!target || !target.auth_user_id) {
        return sendJson(res, 404, { error: 'الحساب غير موجود' });
      }

      if (isSelf) {
        const validOld = await verifyPasswordGrant(target.email, oldPassword);
        if (!validOld) {
          return sendJson(res, 400, { error: 'كلمة المرور الحالية غير صحيحة' });
        }
      }

      const updRes = await sbAuthAdmin(`users/${target.auth_user_id}`, {
        method: 'PUT',
        body: { password: newPassword }
      });
      if (!updRes.ok) {
        return sendJson(res, 500, { error: updRes.data?.msg || 'تعذر تحديث كلمة المرور' });
      }

      await writeAudit({
        actorAuthId: caller.authUser.id,
        actorProfileId: actor.id,
        actorName: actor.name,
        action: 'change_password',
        entityId: target.id,
        summary: isSelf ? 'تحديث كلمة المرور الشخصية' : `إعادة تعيين كلمة مرور ${target.name}`
      });
      return sendJson(res, 200, { ok: true });
    }

    if (!isAdmin) {
      return sendJson(res, 403, { error: 'ليس لديك صلاحية إدارة المستخدمين' });
    }

    if (action === 'create') {
      const u = body.user || {};
      const username = String(u.username || '').trim().toLowerCase();
      const password = String(u.password || '');
      const name = String(u.name || '').trim();
      const email = normalizeEmail(username, u.email);
      const role = String(u.role || 'broker');
      const id = String(u.id || `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);

      if (!name || !/^[a-z0-9._-]{2,64}$/.test(username)) {
        return sendJson(res, 400, { error: 'يرجى إدخال الاسم واسم مستخدم إنجليزي صحيح (2-64 حرفاً بدون مسافات)' });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
      }

      const dupRes = await sbRest('staff_profiles', {
        useServiceRole: true,
        query: `or=(username.ilike.${encodeURIComponent(escapeIlikeExact(username))},email.ilike.${encodeURIComponent(escapeIlikeExact(email))})&select=id&limit=1`
      });
      if (Array.isArray(dupRes.data) && dupRes.data.length > 0) {
        return sendJson(res, 409, { error: 'اسم المستخدم أو البريد الإلكتروني مسجل مسبقاً' });
      }

      const authRes = await sbAuthAdmin('users', {
        method: 'POST',
        body: {
          email,
          password,
          email_confirm: true,
          app_metadata: { role, profile_id: id },
          user_metadata: { name }
        }
      });
      if (!authRes.ok || !authRes.data?.id) {
        return sendJson(res, 400, { error: authRes.data?.msg || authRes.data?.message || 'تعذر إنشاء حساب المصادقة' });
      }

      const insertRes = await sbRest('staff_profiles', {
        method: 'POST',
        useServiceRole: true,
        prefer: 'return=representation',
        body: {
          id,
          auth_user_id: authRes.data.id,
          username,
          email,
          name,
          phone: String(u.phone || ''),
          role,
          role_label: String(u.roleLabel || ''),
          permissions: Array.isArray(u.permissions) ? u.permissions : [],
          active: u.active !== false
        }
      });

      if (!insertRes.ok) {
        await sbAuthAdmin(`users/${authRes.data.id}`, { method: 'DELETE' });
        return sendJson(res, 500, { error: insertRes.data?.message || 'تعذر حفظ ملف الموظف' });
      }

      const created = insertRes.data[0];
      await writeAudit({
        actorAuthId: caller.authUser.id,
        actorProfileId: actor.id,
        actorName: actor.name,
        action: 'create',
        entityId: created.id,
        summary: `إنشاء حساب الموظف ${created.name} (@${created.username})`,
        afterData: sanitizeProfileRow(created)
      });
      return sendJson(res, 200, { ok: true, profile: sanitizeProfileRow(created) });
    }

    if (action === 'update') {
      const u = body.user || {};
      const targetId = String(u.id || '').trim();
      if (!targetId) return sendJson(res, 400, { error: 'معرف المستخدم مطلوب' });

      const prevRes = await sbRest('staff_profiles', {
        useServiceRole: true,
        query: `id=eq.${encodeURIComponent(targetId)}&limit=1`
      });
      const prev = Array.isArray(prevRes.data) ? prevRes.data[0] : null;
      if (!prev) return sendJson(res, 404, { error: 'المستخدم غير موجود' });

      const username = String(u.username || prev.username).trim().toLowerCase();
      const email = normalizeEmail(username, u.email || prev.email);
      const name = String(u.name || prev.name).trim();
      const role = String(u.role || prev.role);
      const password = String(u.password || '');

      const dupRes = await sbRest('staff_profiles', {
        useServiceRole: true,
        query: `id=neq.${encodeURIComponent(targetId)}&or=(username.ilike.${encodeURIComponent(escapeIlikeExact(username))},email.ilike.${encodeURIComponent(escapeIlikeExact(email))})&select=id&limit=1`
      });
      if (Array.isArray(dupRes.data) && dupRes.data.length > 0) {
        return sendJson(res, 409, { error: 'اسم المستخدم أو البريد الإلكتروني مستخدم لموظف آخر' });
      }

      if (prev.auth_user_id) {
        const authBody = {
          email,
          email_confirm: true,
          app_metadata: { role, profile_id: targetId },
          user_metadata: { name }
        };
        if (password) {
          if (password.length < 6) {
            return sendJson(res, 400, { error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل' });
          }
          authBody.password = password;
        }
        const authUpd = await sbAuthAdmin(`users/${prev.auth_user_id}`, {
          method: 'PUT',
          body: authBody
        });
        if (!authUpd.ok) {
          return sendJson(res, 400, { error: authUpd.data?.msg || 'تعذر تحديث بيانات المصادقة' });
        }
      }

      const updRes = await sbRest('staff_profiles', {
        method: 'PATCH',
        useServiceRole: true,
        prefer: 'return=representation',
        query: `id=eq.${encodeURIComponent(targetId)}`,
        body: {
          username,
          email,
          name,
          phone: String(u.phone ?? prev.phone ?? ''),
          role,
          role_label: String(u.roleLabel || prev.role_label || ''),
          permissions: Array.isArray(u.permissions) ? u.permissions : prev.permissions
        }
      });
      if (!updRes.ok || !Array.isArray(updRes.data) || !updRes.data[0]) {
        return sendJson(res, 500, { error: 'تعذر تحديث ملف الموظف' });
      }

      const updated = updRes.data[0];
      await writeAudit({
        actorAuthId: caller.authUser.id,
        actorProfileId: actor.id,
        actorName: actor.name,
        action: 'update',
        entityId: targetId,
        summary: `تحديث بيانات وصلاحيات ${updated.name}`,
        beforeData: sanitizeProfileRow(prev),
        afterData: sanitizeProfileRow(updated)
      });
      return sendJson(res, 200, { ok: true, profile: sanitizeProfileRow(updated) });
    }

    if (action === 'toggle_active') {
      const targetId = String(body.userId || '').trim();
      const nextActive = Boolean(body.active);
      if (!targetId) return sendJson(res, 400, { error: 'معرف المستخدم مطلوب' });
      if (targetId === actor.id && !nextActive) {
        return sendJson(res, 400, { error: 'لا يمكنك إيقاف حسابك النشط الحالي' });
      }

      const prevRes = await sbRest('staff_profiles', {
        useServiceRole: true,
        query: `id=eq.${encodeURIComponent(targetId)}&limit=1`
      });
      const prev = Array.isArray(prevRes.data) ? prevRes.data[0] : null;
      if (!prev) return sendJson(res, 404, { error: 'المستخدم غير موجود' });

      if (prev.auth_user_id) {
        const banRes = await sbAuthAdmin(`users/${prev.auth_user_id}`, {
          method: 'PUT',
          body: { ban_duration: nextActive ? 'none' : '876000h' }
        });
        if (!banRes.ok) {
          return sendJson(res, 500, { error: 'تعذر تحديث حالة الحساب في Auth' });
        }
      }

      const updRes = await sbRest('staff_profiles', {
        method: 'PATCH',
        useServiceRole: true,
        prefer: 'return=representation',
        query: `id=eq.${encodeURIComponent(targetId)}`,
        body: { active: nextActive }
      });
      const updated = Array.isArray(updRes.data) ? updRes.data[0] : prev;

      await writeAudit({
        actorAuthId: caller.authUser.id,
        actorProfileId: actor.id,
        actorName: actor.name,
        action: nextActive ? 'activate_user' : 'deactivate_user',
        entityId: targetId,
        summary: `${nextActive ? 'تفعيل' : 'إيقاف'} حساب ${updated.name}`
      });
      return sendJson(res, 200, { ok: true, profile: sanitizeProfileRow(updated) });
    }

    return sendJson(res, 400, { error: 'Unsupported action' });
  } catch (err) {
    console.error('[api/admin-users] Error:', err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
};
