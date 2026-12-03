'use strict';

const { getEnv, sendJson } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const { url, publishableKey } = getEnv();
  return sendJson(res, 200, {
    configured: Boolean(url && publishableKey),
    supabaseUrl: url,
    supabasePublishableKey: publishableKey
  });
};
