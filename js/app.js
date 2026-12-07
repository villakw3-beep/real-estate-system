(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  function hexToRgb(hex) {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return { r: 15, g: 76, b: 58 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function shadeHex(hex, percent) {
    const { r, g, b } = hexToRgb(hex);
    const f = (c) => Math.max(0, Math.min(255, Math.round(c * (1 + percent))));
    return `#${[f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }

  function applySettingsToDOM() {
    const state = RE.storage.getState();
    const s = state.settings || RE.DEFAULT_SETTINGS;
    const root = document.documentElement;
    root.setAttribute('data-theme', s.theme === 'dark' ? 'dark' : 'light');

    const pRgb = hexToRgb(s.primaryColor);
    const aRgb = hexToRgb(s.accentColor);
    root.style.setProperty('--brand-primary', s.primaryColor);
    root.style.setProperty('--brand-primary-hover', shadeHex(s.primaryColor, -0.18));
    root.style.setProperty('--brand-primary-rgb', `${pRgb.r}, ${pRgb.g}, ${pRgb.b}`);

    root.style.setProperty('--brand-accent', s.accentColor);
    root.style.setProperty('--brand-accent-hover', shadeHex(s.accentColor, -0.15));
    root.style.setProperty('--brand-accent-rgb', `${aRgb.r}, ${aRgb.g}, ${aRgb.b}`);

    // Dynamic Sidebar Background & Auto-Contrast Text
    const sbColor = s.sidebarColor || '#0e1f1a';
    const sbRgb = hexToRgb(sbColor);
    const lum = (0.299 * sbRgb.r + 0.587 * sbRgb.g + 0.114 * sbRgb.b) / 255;
    const isLightSidebar = lum > 0.58;

    root.style.setProperty('--bg-sidebar', sbColor);
    root.style.setProperty('--bg-sidebar-end', isLightSidebar ? shadeHex(sbColor, -0.04) : shadeHex(sbColor, -0.28));
    root.style.setProperty('--text-sidebar', isLightSidebar ? '#26312c' : '#e9eeeb');
    root.style.setProperty('--text-sidebar-strong', isLightSidebar ? '#111815' : '#ffffff');
    root.style.setProperty('--text-sidebar-muted', isLightSidebar ? '#67746e' : '#9eb2aa');
    root.style.setProperty('--bg-sidebar-hover', isLightSidebar ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.08)');
    root.style.setProperty('--bg-sidebar-pill', isLightSidebar ? 'rgba(0, 0, 0, 0.045)' : 'rgba(255, 255, 255, 0.06)');
    root.style.setProperty('--border-sidebar', isLightSidebar ? '#e4e1d8' : 'rgba(255, 255, 255, 0.08)');

    // Update Sidebar Brand
    const nameEl = document.getElementById('sidebar-company-name');
    const logoWrap = document.getElementById('sidebar-logo-wrap');
    if (nameEl) nameEl.textContent = s.companyName || 'المكتب العقاري';
    if (logoWrap) {
      logoWrap.innerHTML = s.logoDataUrl
        ? `<img src="${s.logoDataUrl}" alt="${RE.ui.esc(s.companyName)}" />`
        : `<span style="color:#fff;font-weight:800;font-size:18px;">${RE.ui.esc((s.companyName || 'ع').charAt(0))}</span>`;
    }
    document.title = `${s.companyName || 'المكتب العقاري'} | منصة الإدارة العقارية`;

    // Theme Toggle Icon
    const themeIcon = document.getElementById('theme-toggle-icon');
    if (themeIcon) {
      themeIcon.innerHTML = s.theme === 'dark' ? RE.ui.icon('sun') : RE.ui.icon('moon');
    }
  }

  let currentRoute = 'dashboard';
  let currentParams = {};
  let pendingRoute = 'dashboard';
  let leaveGuard = null;
  let suppressHashChange = false;

  function renderSidebar() {
    const nav = document.getElementById('sidebar-nav');
    const unread = RE.notifications.getUnreadCount();
    let lastSection = '';

    const itemsHtml = RE.NAV_ITEMS.filter((item) => RE.auth.can(item.permission)).map((item) => {
      let sectionHeader = '';
      if (item.section && item.section !== lastSection) {
        lastSection = item.section;
        sectionHeader = `<div class="nav-section-label">${RE.ui.esc(item.section)}</div>`;
      }
      const badgeVal = item.badgeKey === 'unreadNotifications' && unread > 0
        ? `<span class="nav-badge">${unread}</span>` : '';
      return `
        ${sectionHeader}
        <button type="button" class="nav-item ${currentRoute === item.id ? 'active' : ''}" data-route="${item.id}">
          ${RE.ui.icon(item.icon)}
          <span>${RE.ui.esc(item.label)}</span>
          ${badgeVal}
        </button>
      `;
    }).join('');

    nav.innerHTML = itemsHtml;
    nav.querySelectorAll('.nav-item').forEach((btn) => {
      btn.onclick = () => {
        closeMobileSidebar();
        RE.router.go(btn.dataset.route);
      };
    });

    // Update Active User Card
    const user = RE.auth.getActiveUser();
    if (user) {
      document.getElementById('sidebar-user-name').textContent = user.name;
      document.getElementById('sidebar-user-role').textContent = user.roleLabel;
      document.getElementById('sidebar-user-avatar').textContent = user.name.charAt(0);
    }

    // Update Quick Add Button & Logout Button Visibility
    const quickAdd = document.getElementById('quick-add-prop-btn');
    if (quickAdd) quickAdd.classList.toggle('hidden', !RE.auth.can('properties.create'));
    const logoutBtn = document.getElementById('sidebar-logout-btn');
    if (logoutBtn) {
      const requireLogin = RE.storage.getState().settings?.requireLogin !== false;
      logoutBtn.classList.toggle('hidden', !requireLogin);
    }

    // Mobile Bottom Tap Bar
    const mobileNav = document.getElementById('mobile-bottom-nav');
    if (mobileNav) {
      const quickIds = ['dashboard', 'properties', 'property-form', 'contracts'];
      const quickItems = quickIds
        .map((id) => RE.NAV_ITEMS.find((it) => it.id === id))
        .filter((it) => it && RE.auth.can(it.permission));

      mobileNav.innerHTML = `
        ${quickItems.map((it) => `
          <button type="button" class="mobile-nav-btn ${currentRoute === it.id ? 'active' : ''}" data-mobile-route="${it.id}">
            ${RE.ui.icon(it.icon)}
            <span>${RE.ui.esc(it.label)}</span>
          </button>
        `).join('')}
        <button type="button" class="mobile-nav-btn" id="mobile-nav-more-btn">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          <span>المزيد</span>
        </button>
      `;

      mobileNav.querySelectorAll('[data-mobile-route]').forEach((btn) => {
        btn.onclick = () => {
          closeMobileSidebar();
          RE.router.go(btn.dataset.mobileRoute);
        };
      });
      const moreBtn = mobileNav.querySelector('#mobile-nav-more-btn');
      if (moreBtn) {
        moreBtn.onclick = () => {
          document.getElementById('app-sidebar')?.classList.add('open');
          document.getElementById('sidebar-backdrop')?.classList.add('open');
        };
      }
    }
  }

  function updateNotificationUI() {
    const unread = RE.notifications.getUnreadCount();
    const badge = document.getElementById('notif-badge');
    if (badge) {
      badge.textContent = unread > 99 ? '99+' : String(unread);
      badge.classList.toggle('hidden', unread === 0);
    }
    renderSidebar();
  }

  function toggleNotifDropdown(forceClose = false) {
    const dd = document.getElementById('notif-dropdown');
    if (!dd) return;
    if (forceClose || !dd.classList.contains('hidden')) {
      dd.classList.add('hidden');
      return;
    }
    const notifs = (RE.storage.getState().notifications || []).slice(0, 6);
    dd.innerHTML = `
      <div style="padding:12px 16px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;">
        <strong>الإشعارات الفورية</strong>
        <button id="dd-mark-all" class="btn btn-ghost btn-sm" style="padding:3px 8px;font-size:11.5px;">قراءة الكل</button>
      </div>
      <div style="max-height:330px;overflow-y:auto;">
        ${notifs.length ? notifs.map((n) => `
          <div class="notif-item ${n.read ? '' : 'unread'}" data-dd-notif="${n.id}">
            <div style="flex:1;">
              <div style="font-weight:700;font-size:13px;">${RE.ui.esc(n.title)}</div>
              <div style="font-size:12px;color:var(--text-secondary);">${RE.ui.esc(n.message)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${RE.ui.timeAgo(n.createdAt)}</div>
            </div>
          </div>
        `).join('') : '<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">لا توجد إشعارات</div>'}
      </div>
      <div style="padding:10px;border-top:1px solid var(--border-color);text-align:center;">
        <button id="dd-view-all" class="btn btn-outline btn-sm" style="width:100%;">عرض جميع الإشعارات</button>
      </div>
    `;
    dd.classList.remove('hidden');

    dd.querySelector('#dd-mark-all').onclick = (e) => {
      e.stopPropagation();
      RE.notifications.markAllRead();
      toggleNotifDropdown(true);
    };
    dd.querySelector('#dd-view-all').onclick = () => {
      toggleNotifDropdown(true);
      RE.router.go('notifications');
    };
    dd.querySelectorAll('[data-dd-notif]').forEach((el) => {
      el.onclick = () => {
        const n = RE.storage.getState().notifications.find((x) => x.id === el.dataset.ddNotif);
        toggleNotifDropdown(true);
        if (n) {
          RE.notifications.markRead(n.id);
          RE.router.go(n.linkRoute || 'notifications', { focusId: n.linkParam });
        }
      };
    });
  }

  function closeMobileSidebar() {
    document.getElementById('app-sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  }

  function openMobileSidebar() {
    document.getElementById('app-sidebar').classList.add('open');
    document.getElementById('sidebar-backdrop').classList.add('open');
  }

  RE.router = {
    setLeaveGuard(fn) {
      leaveGuard = typeof fn === 'function' ? fn : null;
    },

    clearLeaveGuard() {
      leaveGuard = null;
    },

    hasLeaveGuard() {
      return Boolean(leaveGuard);
    },

    showLogin(redirectRoute = 'dashboard') {
      pendingRoute = redirectRoute || 'dashboard';
      document.getElementById('app-shell').classList.add('hidden');
      document.getElementById('partner-portal-shell').classList.add('hidden');
      const authShell = document.getElementById('auth-shell');
      authShell.classList.remove('hidden');
      RE.pages.login.render(authShell, { redirectRoute: pendingRoute });
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    go(routeId, params = {}) {
      if (!RE.auth.isAuthenticated()) {
        this.showLogin(routeId || 'dashboard');
        return;
      }

      if (leaveGuard && routeId !== currentRoute) {
        try {
          if (!leaveGuard()) return;
        } catch (_) {}
      }
      leaveGuard = null;

      const navDef = RE.NAV_ITEMS.find((n) => n.id === routeId);
      if (navDef && !RE.auth.can(navDef.permission)) {
        RE.ui.toast('ليس لديك صلاحية للوصول إلى هذا القسم', 'danger');
        routeId = 'dashboard';
      }

      document.getElementById('auth-shell').classList.add('hidden');
      document.getElementById('app-shell').classList.remove('hidden');
      document.getElementById('partner-portal-shell').classList.add('hidden');

      currentRoute = RE.pages[routeId] ? routeId : 'dashboard';
      currentParams = params;

      const page = RE.pages[currentRoute];
      document.getElementById('page-title').textContent = page.title || '';
      document.getElementById('page-subtitle').textContent = page.subtitle || '';

      renderSidebar();
      const viewport = document.getElementById('page-content');
      viewport.innerHTML = '';
      page.render(viewport, currentParams);

      if (global.location.hash.startsWith('#/share/')) {
        global.history.replaceState(null, '', `#/${currentRoute}`);
      } else if (global.location.hash !== `#/${currentRoute}`) {
        suppressHashChange = true;
        global.location.hash = `#/${currentRoute}`;
        setTimeout(() => { suppressHashChange = false; }, 25);
      }
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    openPartnerPortal(token) {
      document.getElementById('auth-shell').classList.add('hidden');
      document.getElementById('app-shell').classList.add('hidden');
      const portal = document.getElementById('partner-portal-shell');
      portal.classList.remove('hidden');
      if (global.location.hash !== `#/share/${encodeURIComponent(token)}`) {
        suppressHashChange = true;
        global.location.hash = `#/share/${encodeURIComponent(token)}`;
        setTimeout(() => { suppressHashChange = false; }, 25);
      }
      RE.pages.partnerPortal.render(portal, token);
    },

    exitPartnerPortal() {
      document.getElementById('partner-portal-shell').classList.add('hidden');
      if (RE.auth.isAuthenticated()) {
        this.go('partners');
      } else {
        this.showLogin('dashboard');
      }
    }
  };

  function handleHashChange() {
    if (suppressHashChange) return true;
    const hash = global.location.hash || '';
    if (hash.startsWith('#/share/')) {
      const token = hash.replace('#/share/', '');
      RE.router.openPartnerPortal(token);
      return true;
    }
    const route = hash.replace(/^#\/?/, '').split('?')[0];
    if (route && RE.pages[route]) {
      RE.router.go(route);
      return true;
    }
    return false;
  }

  function updateSyncPill(statusInfo = {}) {
    const btn = document.getElementById('sync-status-btn');
    const txt = document.getElementById('sync-status-text');
    if (!btn || !txt) return;
    const mode = statusInfo.mode || 'local';
    btn.classList.remove('is-synced', 'is-syncing', 'is-offline', 'is-conflict', 'is-local');
    btn.classList.add(`is-${mode}`);
    const pending = (statusInfo.pendingCount || 0) + (statusInfo.mediaPendingCount || 0);
    if (mode === 'synced') txt.textContent = 'متزامن سحابياً ✓';
    else if (mode === 'syncing') txt.textContent = pending ? `مزامنة (${pending})...` : 'جاري المزامنة...';
    else if (mode === 'offline') txt.textContent = pending ? `دون اتصال (${pending})` : 'دون اتصال';
    else if (mode === 'conflict') txt.textContent = `تعارض (${statusInfo.conflictsCount || 1})`;
    else txt.textContent = 'محلي';
  }

  async function bootstrap() {
    await RE.storage.init();
    if (RE.cloud) {
      await RE.cloud.init();
    }
    if (!RE.cloud || !RE.cloud.isReady()) {
      await RE.seed.ensureSeedData();
      RE.auth.ensureUserCredentials();
    } else if (!RE.auth.isAuthenticated()) {
      // Preserve clean unauthenticated settings until user signs in via Supabase Auth
      RE.auth.ensureUserCredentials();
    }
    await RE.storage.preloadAllMedia();

    RE.notifications.initListeners();
    if (RE.auth.isAuthenticated()) {
      RE.notifications.checkExpiringListings();
    }

    applySettingsToDOM();
    updateNotificationUI();
    if (RE.cloud) updateSyncPill(RE.cloud.getStatus());

    // Event Bus Reactive Subscriptions
    RE.bus.on('sync:status', updateSyncPill);
    RE.bus.on('cloud:remote_change', () => {
      updateNotificationUI();
      const livePages = new Set(['dashboard', 'properties', 'requests', 'matching', 'partners', 'contracts', 'reports', 'notifications', 'users']);
      const modalOpen = !document.getElementById('modal-root')?.classList.contains('hidden');
      const activeEl = document.activeElement;
      const isTyping = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT');
      if (RE.auth.isAuthenticated() && livePages.has(currentRoute) && !leaveGuard && !modalOpen && !isTyping) {
        const y = global.scrollY;
        const page = RE.pages[currentRoute];
        if (page) {
          page.render(document.getElementById('page-content'), currentParams);
          global.scrollTo({ top: y, behavior: 'auto' });
        }
      }
    });

    RE.bus.on('settings:updated', () => {
      applySettingsToDOM();
      const authShell = document.getElementById('auth-shell');
      if (authShell && !authShell.classList.contains('hidden')) {
        RE.pages.login.render(authShell, { redirectRoute: pendingRoute });
      } else if (global.location.hash.startsWith('#/share/')) {
        handleHashChange();
      } else if (RE.auth.isAuthenticated()) {
        const page = RE.pages[currentRoute];
        if (page) page.render(document.getElementById('page-content'), currentParams);
      }
    });
    RE.bus.on('notifications:changed', updateNotificationUI);
    RE.bus.on('auth:changed', () => {
      renderSidebar();
      if (RE.auth.isAuthenticated()) {
        applySettingsToDOM();
        updateNotificationUI();
        RE.notifications.checkExpiringListings();
      }
    });
    RE.bus.on('*', ({ event, payload }) => RE.adapters.dispatchWebhook(event, payload));

    // Topbar & Sidebar Bindings
    document.getElementById('mobile-menu-btn').onclick = openMobileSidebar;
    document.getElementById('sidebar-close-btn').onclick = closeMobileSidebar;
    document.getElementById('sidebar-backdrop').onclick = closeMobileSidebar;

    const syncBtn = document.getElementById('sync-status-btn');
    if (syncBtn) {
      syncBtn.onclick = () => RE.cloud?.openSyncStatusModal?.();
    }

    const logoutBtn = document.getElementById('sidebar-logout-btn');
    if (logoutBtn) {
      logoutBtn.onclick = async () => {
        await RE.auth.logout();
        closeMobileSidebar();
        RE.router.showLogin('dashboard');
        RE.ui.toast('تم تسجيل الخروج بنجاح', 'info');
      };
    }

    document.getElementById('theme-toggle-btn').onclick = () => {
      const s = RE.storage.getState().settings;
      s.theme = s.theme === 'dark' ? 'light' : 'dark';
      RE.cloud?.setLocalPrefs?.({ theme: s.theme });
      RE.storage.commit({ skipCloud: true });
      RE.bus.emit('settings:updated', s);
    };

    document.getElementById('quick-add-prop-btn').onclick = () => RE.router.go('property-form');

    document.getElementById('notif-bell-btn').onclick = (e) => {
      e.stopPropagation();
      toggleNotifDropdown();
    };
    document.addEventListener('click', (e) => {
      const dd = document.getElementById('notif-dropdown');
      if (dd && !dd.classList.contains('hidden') && !dd.contains(e.target)) {
        dd.classList.add('hidden');
      }
    });

    document.getElementById('global-search-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const q = e.target.value.trim();
        RE.router.go('properties', { searchQuery: q });
      }
    });

    document.getElementById('sidebar-user-card').onclick = () => {
      if (RE.auth.can('users.manage')) RE.router.go('users');
    };

    global.addEventListener('hashchange', handleHashChange);

    if (!handleHashChange()) {
      RE.router.go('dashboard');
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
