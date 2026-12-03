(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.login = {
    render(container, { redirectRoute = 'dashboard' } = {}) {
      const state = RE.storage.getState();
      const s = state.settings || RE.DEFAULT_SETTINGS;
      const { esc, icon, toast } = RE.ui;

      const logoHtml = s.logoDataUrl
        ? `<img src="${s.logoDataUrl}" alt="${esc(s.companyName)}" />`
        : `<span style="color:#fff;font-weight:800;font-size:24px;">${esc((s.companyName || 'ع').charAt(0))}</span>`;

      container.innerHTML = `
        <div class="auth-topbar-actions">
          <button id="login-theme-toggle" class="icon-btn" type="button" title="تبديل الوضع الليلي / النهاري" aria-label="تبديل الوضع">
            ${s.theme === 'dark' ? icon('sun') : icon('moon')}
          </button>
        </div>

        <div class="auth-card card">
          <div class="auth-brand">
            <div class="brand-logo-wrap auth-logo">${logoHtml}</div>
            <h1 class="auth-company-title">${esc(s.companyName || 'المكتب العقاري')}</h1>
            <p class="auth-company-sub">${esc(s.companyTagline || 'منصة الإدارة العقارية الذكية')}</p>
          </div>

          <div class="auth-divider">
            <span>بوابة الدخول المحمية</span>
          </div>

          <form id="login-form" class="auth-form" novalidate>
            <div id="login-error" class="auth-error hidden" role="alert"></div>

            <div class="field">
              <label for="login-identifier">اسم المستخدم أو البريد الإلكتروني</label>
              <input id="login-identifier" class="input" type="text" dir="ltr" autocomplete="username" placeholder="username" required autofocus />
            </div>

            <div class="field">
              <label for="login-password">كلمة المرور</label>
              <div class="auth-password-wrap">
                <input id="login-password" class="input" type="password" dir="ltr" autocomplete="current-password" placeholder="••••••••" required />
                <button id="login-toggle-pw" class="auth-pw-toggle" type="button" title="إظهار / إخفاء كلمة المرور" aria-label="إظهار كلمة المرور">
                  ${icon('eye')}
                </button>
              </div>
            </div>

            <label class="auth-remember">
              <input id="login-remember" type="checkbox" />
              <span>تذكر تسجيل الدخول على هذا الجهاز</span>
            </label>

            <button type="submit" class="btn btn-primary btn-lg auth-submit-btn">
              ${icon('shield')}
              <span>تسجيل الدخول</span>
            </button>
          </form>

          <div class="auth-footer-note">
            الوصول مقتصر على المستخدمين المصرح لهم فقط
          </div>
        </div>
      `;

      container.querySelector('#login-theme-toggle').onclick = () => {
        s.theme = s.theme === 'dark' ? 'light' : 'dark';
        RE.cloud?.setLocalPrefs?.({ theme: s.theme });
        RE.storage.commit({ skipCloud: true });
        RE.bus.emit('settings:updated', s);
      };

      const pwInput = container.querySelector('#login-password');
      const pwToggle = container.querySelector('#login-toggle-pw');
      pwToggle.onclick = () => {
        const isHidden = pwInput.type === 'password';
        pwInput.type = isHidden ? 'text' : 'password';
        pwToggle.setAttribute('aria-label', isHidden ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
      };

      const form = container.querySelector('#login-form');
      const errBox = container.querySelector('#login-error');
      const idInput = container.querySelector('#login-identifier');
      const remInput = container.querySelector('#login-remember');
      const submitBtn = form.querySelector('.auth-submit-btn');

      form.onsubmit = async (e) => {
        e.preventDefault();
        errBox.classList.add('hidden');
        errBox.textContent = '';

        const prevHtml = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>جاري التحقق والمزامنة...</span>';

        try {
          const res = await RE.auth.login(idInput.value, pwInput.value, remInput.checked);
          if (!res.ok) {
            errBox.textContent = res.error;
            errBox.classList.remove('hidden');
            pwInput.focus();
            return;
          }

          toast(`مرحباً بك، ${res.user.name}`, 'success');
          RE.router.go(redirectRoute || 'dashboard');
        } finally {
          submitBtn.disabled = false;
          submitBtn.innerHTML = prevHtml;
        }
      };
    }
  };
})(window);
