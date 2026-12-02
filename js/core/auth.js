(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  const SESSION_KEY = 're_auth_session_v1';
  const SALT = 'RE_PLATFORM_SALT_V1::';

  const DEFAULT_CREDENTIALS = {
    usr_admin: { username: 'admin', pass: 'Admin@2026' },
    usr_sales: { username: 'sara', pass: 'Sara@2026' },
    usr_broker: { username: 'khaled', pass: 'Khaled@2026' }
  };

  // Pure-JS synchronous SHA-256 (works on HTTPS, HTTP LAN, and file:// without crypto.subtle)
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    const encoded = unescape(encodeURIComponent(str));
    const arr = new Uint8Array(encoded.length);
    for (let i = 0; i < encoded.length; i += 1) arr[i] = encoded.charCodeAt(i);
    return arr;
  }

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Hex(input) {
    const data = utf8Bytes(String(input || ''));
    const bitLen = data.length * 8;
    const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(data);
    buf[data.length] = 0x80;

    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;

    const w = new Uint32Array(64);

    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0;
      let b = h1;
      let c = h2;
      let d = h3;
      let e = h4;
      let f = h5;
      let g = h6;
      let h = h7;

      for (let i = 0; i < 64; i += 1) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((n) => n.toString(16).padStart(8, '0'))
      .join('');
  }

  function clearStoredSessions() {
    try { global.sessionStorage.removeItem(SESSION_KEY); } catch (_) {}
    try { global.localStorage.removeItem(SESSION_KEY); } catch (_) {}
  }

  function hasPersistentSession() {
    try { return Boolean(global.localStorage.getItem(SESSION_KEY)); } catch (_) { return false; }
  }

  RE.auth = {
    SESSION_KEY,

    hashPassword(password) {
      return sha256Hex(SALT + String(password || ''));
    },

    ensureUserCredentials() {
      const state = RE.storage.getState();
      let changed = false;

      if (!state.settings) {
        state.settings = JSON.parse(JSON.stringify(RE.DEFAULT_SETTINGS));
        changed = true;
      }
      if (state.settings.requireLogin === undefined) {
        state.settings.requireLogin = true;
        changed = true;
      }

      const usedUsernames = new Set();
      (state.users || []).forEach((u) => {
        if (u.username) usedUsernames.add(String(u.username).trim().toLowerCase());
      });

      (state.users || []).forEach((u) => {
        const def = DEFAULT_CREDENTIALS[u.id];
        if (!u.username) {
          let candidate = def ? def.username : '';
          if (!candidate && u.email && u.email.includes('@')) {
            candidate = u.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase();
          }
          if (!candidate) {
            candidate = `user_${String(u.id || '').slice(-4) || Math.random().toString(36).slice(2, 6)}`;
          }
          let unique = candidate;
          let idx = 1;
          while (usedUsernames.has(unique.toLowerCase())) {
            unique = `${candidate}${idx}`;
            idx += 1;
          }
          u.username = unique;
          usedUsernames.add(unique.toLowerCase());
          changed = true;
        }
        if (!u.passwordHash) {
          const raw = u.password || (def ? def.pass : 'User@2026');
          u.passwordHash = this.hashPassword(raw);
          changed = true;
        }
        if ('password' in u) {
          delete u.password;
          changed = true;
        }
      });

      if (changed) RE.storage.commit();
    },

    getSession() {
      try {
        const raw = global.sessionStorage.getItem(SESSION_KEY) || global.localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && parsed.userId ? parsed : null;
      } catch (_) {
        return null;
      }
    },

    setSessionUser(userId, rememberMe = null) {
      const persist = rememberMe === null ? hasPersistentSession() : Boolean(rememberMe);
      const state = RE.storage.getState();
      const payload = JSON.stringify({ userId, issuedAt: Date.now() });
      clearStoredSessions();
      try {
        const store = persist ? global.localStorage : global.sessionStorage;
        store.setItem(SESSION_KEY, payload);
      } catch (_) {}
      state.activeUserId = userId;
      RE.storage.commit();
    },

    isAuthenticated() {
      const state = RE.storage.getState();
      if (state.settings && state.settings.requireLogin === false) {
        return true;
      }
      const session = this.getSession();
      if (!session) return false;
      return (state.users || []).some((u) => u.id === session.userId && u.active !== false);
    },

    getActiveUser() {
      const state = RE.storage.getState();
      const users = state.users || [];
      if (state.settings && state.settings.requireLogin === false) {
        return users.find((u) => u.id === state.activeUserId && u.active !== false)
          || users.find((u) => u.active !== false)
          || users[0]
          || null;
      }
      const session = this.getSession();
      if (!session) return null;
      const found = users.find((u) => u.id === session.userId && u.active !== false);
      if (!found) {
        clearStoredSessions();
        return null;
      }
      return found;
    },

    can(permission) {
      if (!this.isAuthenticated()) return false;
      if (!permission) return true;
      const user = this.getActiveUser();
      return Boolean(user && (user.permissions || []).includes(permission));
    },

    login(identifier, password, rememberMe = false) {
      const id = String(identifier || '').trim().toLowerCase();
      const pw = String(password || '');
      if (!id || !pw) {
        return { ok: false, error: 'يرجى إدخال اسم المستخدم وكلمة المرور' };
      }

      const state = RE.storage.getState();
      const user = (state.users || []).find(
        (u) => String(u.username || '').trim().toLowerCase() === id
          || (u.email && String(u.email).trim().toLowerCase() === id)
      );

      if (!user || user.passwordHash !== this.hashPassword(pw)) {
        return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
      }
      if (user.active === false) {
        return { ok: false, error: 'هذا الحساب موقوف حالياً، يرجى مراجعة مدير النظام' };
      }

      this.setSessionUser(user.id, Boolean(rememberMe));
      RE.bus.emit('auth:changed', user);
      return { ok: true, user };
    },

    logout() {
      clearStoredSessions();
      RE.bus.emit('auth:changed', null);
    },

    verifyPassword(user, rawPassword) {
      return Boolean(user && user.passwordHash === this.hashPassword(rawPassword));
    },

    changePassword(userId, newPassword) {
      const state = RE.storage.getState();
      const user = (state.users || []).find((u) => u.id === userId);
      if (!user) return false;
      user.passwordHash = this.hashPassword(newPassword);
      RE.storage.commit();
      return true;
    }
  };
})(window);
