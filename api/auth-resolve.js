'use strict';

const { getEnv, sendJson, readJsonBody, sbRest } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const { url, secretKey } = getEnv();
  if (!url || !secretKey) {
    return sendJson(res, 503, { error: 'Cloud configuration unavailable' });
  }

  try {
    const body = await readJsonBody(req);
    const identifier = String(body.identifier || '').trim().toLowerCase();
    if (!identifier || identifier.length > 160 || /[*%(),\s]/.test(identifier)) {
      return sendJson(res, 200, { found: false, active: false, email: null });
    }

    const escaped = identifier.replace(/\\/g, '\\\\').replace(/_/g, '\\_');
    const q = identifier.includes('@')
      ? `email=ilike.${encodeURIComponent(escaped)}&select=id,email,active&limit=1`
      : `username=ilike.${encodeURIComponent(escaped)}&select=id,email,active&limit=1`;

    const result = await sbRest('staff_profiles', { useServiceRole: true, query: q });
    if (!result.ok) {
      return sendJson(res, 500, { error: 'Failed to resolve staff account' });
    }

    const row = Array.isArray(result.data) ? result.data[0] : null;
    if (!row) {
      return sendJson(res, 200, { found: false, active: false, email: null });
    }
    if (row.active === false) {
      return sendJson(res, 200, { found: true, active: false, email: null });
    }
    return sendJson(res, 200, { found: true, active: true, email: row.email });
  } catch (err) {
    console.error('[api/auth-resolve] Error:', err);
    return sendJson(res, 500, { error: 'Internal error' });
  }
};
