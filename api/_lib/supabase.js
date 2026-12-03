'use strict';

function getEnv() {
  return {
    url: String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    publishableKey: String(process.env.SUPABASE_PUBLISHABLE_KEY || '').trim(),
    secretKey: String(process.env.SUPABASE_SECRET_KEY || '').trim()
  };
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (_) {
    return {};
  }
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (_) {
    return { message: text };
  }
}

async function sbRest(path, options = {}) {
  const { url, publishableKey, secretKey } = getEnv();
  const useService = options.useServiceRole === true;
  const apiKey = useService ? secretKey : publishableKey;
  if (!url || !apiKey) {
    throw new Error('Supabase server environment variables are not configured');
  }

  const query = options.query ? `?${options.query}` : '';
  const headers = {
    apikey: apiKey,
    Accept: 'application/json'
  };
  if (useService) {
    if (secretKey.split('.').length === 3) {
      headers.Authorization = `Bearer ${secretKey}`;
    }
  } else if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  } else if (publishableKey.split('.').length === 3) {
    headers.Authorization = `Bearer ${publishableKey}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.prefer) {
    headers.Prefer = options.prefer;
  }

  const res = await fetch(`${url}/rest/v1/${path}${query}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });
  const data = await parseJsonSafe(res);
  return { ok: res.ok, status: res.status, data };
}

async function sbAuthAdmin(path, options = {}) {
  const { url, secretKey } = getEnv();
  if (!url || !secretKey) {
    throw new Error('Supabase admin credentials are not configured');
  }
  const headers = {
    apikey: secretKey,
    'Content-Type': 'application/json'
  };
  if (secretKey.split('.').length === 3) {
    headers.Authorization = `Bearer ${secretKey}`;
  }
  const res = await fetch(`${url}/auth/v1/admin/${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });
  const data = await parseJsonSafe(res);
  return { ok: res.ok, status: res.status, data };
}

async function verifyCaller(req) {
  const { url, publishableKey, secretKey } = getEnv();
  const authHeader = String(req.headers.authorization || req.headers.Authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !url || !publishableKey || !secretKey) return null;

  const userRes = await fetch(`${url}/auth/v1/user`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${token}`
    }
  });
  if (!userRes.ok) return null;
  const authUser = await parseJsonSafe(userRes);
  if (!authUser || !authUser.id) return null;

  const profileRes = await sbRest('staff_profiles', {
    useServiceRole: true,
    query: `auth_user_id=eq.${encodeURIComponent(authUser.id)}&limit=1`
  });
  const profile = Array.isArray(profileRes.data) ? profileRes.data[0] : null;
  if (!profile || profile.active === false) return null;

  return { authUser, profile, token };
}

async function verifyPasswordGrant(email, password) {
  const { url, publishableKey } = getEnv();
  if (!url || !publishableKey || !email || !password) return false;
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  });
  return res.ok;
}

module.exports = {
  getEnv,
  sendJson,
  readJsonBody,
  sbRest,
  sbAuthAdmin,
  verifyCaller,
  verifyPasswordGrant
};
