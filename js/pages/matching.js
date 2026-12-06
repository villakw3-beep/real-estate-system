(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.matching = {
    title: 'المطابقة الذكية',
    subtitle: 'تحليل التطابق بين طلبات العملاء والمخزون العقاري وإرسال العروض',
    render(container, params = {}) {
      const state = RE.storage.getState();
      const { esc, formatPrice, icon, toast, getPropertyMainPhotoUrl } = RE.ui;
      const requests = state.requests || [];

      if (!requests.length) {
        container.innerHTML = `
          <div class="card empty-state">
            ${icon('sparkles')}
            <h3>لا توجد طلبات عملاء للمطابقة</h3>
            <p>أضف طلب عميل أولاً ليقوم النظام بالبحث والمطابقة تلقائياً.</p>
            <button class="btn btn-primary" id="empty-add-req">+ إضافة طلب عميل</button>
          </div>
        `;
        container.querySelector('#empty-add-req').onclick = () => RE.router.go('request-form');
        return;
      }

      let activeReqId = params.requestId || params.focusId || requests[0].id;
      if (!requests.some((r) => r.id === activeReqId)) activeReqId = requests[0].id;
      const selectedPropIds = new Set();

      function renderMatchCard(item) {
        const p = item.property;
        const img = getPropertyMainPhotoUrl(p);
        const cls = item.score >= 75 ? 'match-high' : item.score >= 50 ? 'match-mid' : 'match-low';
        const checked = selectedPropIds.has(p.id);
        return `
          <div class="card" style="display:flex;flex-direction:column;">
            <div style="padding:14px 16px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border-color);background:var(--bg-surface-2);">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:800;">
                <input type="checkbox" class="match-select-cb" data-id="${p.id}" ${checked ? 'checked' : ''} />
                <span class="code-chip">${esc(p.code)}</span>
                <span>${esc(p.typeLabel)}</span>
              </label>
              <span class="match-score-pill ${cls}">نسبة التطابق ${item.score}%</span>
            </div>
            <div style="padding:16px;display:flex;gap:14px;flex:1;flex-wrap:wrap;">
              <div style="width:130px;height:100px;border-radius:10px;overflow:hidden;background:var(--bg-surface-2);flex-shrink:0;cursor:pointer;" data-open-prop="${p.id}">
                ${img ? `<img src="${img}" style="width:100%;height:100%;object-fit:cover;" alt="" />` : `<div class="property-thumb-placeholder">${icon('building')}</div>`}
              </div>
              <div style="flex:1;min-width:200px;">
                <div style="font-weight:800;font-size:15px;">${esc(p.area)} — ${esc(p.governorate)}</div>
                <div style="font-weight:800;color:var(--brand-primary);font-size:17px;margin:3px 0;">${formatPrice(p.price)} • ${Number(p.size || 0).toLocaleString()} م²</div>
                <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;">
                  ${item.reasons.map((rs) => `<span class="badge badge-success" style="font-size:11px;">✓ ${esc(rs)}</span>`).join('')}
                  ${item.warnings.map((w) => `<span class="badge badge-warning" style="font-size:11px;">! ${esc(w)}</span>`).join('')}
                </div>
              </div>
            </div>
            <div class="property-card-actions">
              <button class="btn btn-outline btn-sm" data-open-prop="${p.id}">${icon('eye')} التفاصيل</button>
              <button class="btn btn-accent btn-sm" data-pdf-prop="${p.id}">${icon('printer')} تصدير PDF</button>
            </div>
          </div>
        `;
      }

      function paint() {
        const req = requests.find((r) => r.id === activeReqId) || requests[0];
        const res = RE.matching.findMatchesForRequest(req);

        container.innerHTML = `
          <!-- AI / Smart Search Bar -->
          <div class="card" style="margin-bottom:18px;">
            <div class="card-body" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
              <span class="badge badge-accent">${icon('sparkles')} مساعد البحث الذكي</span>
              <input id="ai-query-input" class="input" style="flex:1;min-width:240px;" placeholder="مثال: بيت في الشامية مع مسبح أقل من 1.5 مليون أو أرض زاوية المسيلة..." />
              <button id="ai-query-btn" class="btn btn-primary btn-sm">بحث وتحليل ذكي</button>
            </div>
            <div id="ai-query-result" class="hidden" style="padding:0 22px 18px;font-size:13.5px;"></div>
          </div>

          <!-- Request Selector + Send Action -->
          <div class="card" style="margin-bottom:20px;">
            <div class="card-body" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;flex:1;">
                <label style="font-weight:800;white-space:nowrap;">طلب العميل:</label>
                <select id="match-req-select" class="select" style="max-width:380px;">
                  ${requests.map((r) => `<option value="${esc(r.id)}" ${r.id === req.id ? 'selected' : ''}>${esc(r.clientName)} — ${esc(r.typeLabel || 'أي نوع')} (${esc(r.area || 'مرن')})</option>`).join('')}
                </select>
                <span style="font-size:12.5px;color:var(--text-secondary);">
                  الميزانية: <strong>${req.minPrice || req.maxPrice ? `${formatPrice(req.minPrice || 0)} - ${formatPrice(req.maxPrice || 0)}` : 'مرنة'}</strong>
                  ${req.requiredSize ? ` • المساحة: <strong>${req.requiredSize} م²</strong>` : ''}
                </span>
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button id="send-wa-selected" class="btn btn-whatsapp btn-sm" ${!selectedPropIds.size ? 'disabled' : ''}>
                  إرسال المحدد واتساب (${selectedPropIds.size})
                </button>
                <button id="copy-offer-btn" class="btn btn-outline btn-sm" ${!selectedPropIds.size ? 'disabled' : ''}>
                  نسخ نص العرض
                </button>
                <button id="compare-selected-btn" class="btn btn-accent btn-sm" ${selectedPropIds.size < 2 || selectedPropIds.size > 4 ? 'disabled' : ''} title="حدد من 2 إلى 4 عقارات">
                  ${icon('compare')} مقارنة المحدد PDF
                </button>
              </div>
            </div>
          </div>

          <!-- Exact Matches -->
          <div style="margin-bottom:24px;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
              <h3 style="margin:0;font-size:17px;font-weight:800;">🎯 العقارات المطابقة (${res.exactMatches.length})</h3>
              <span style="font-size:12.5px;color:var(--text-muted);">نسبة التطابق 75% فأعلى</span>
            </div>
            ${res.exactMatches.length ? `<div class="grid grid-2">${res.exactMatches.map(renderMatchCard).join('')}</div>` : '<div class="card card-body" style="color:var(--text-secondary);">لا توجد عقارات مطابقة بنسبة ≥ 75% حالياً.</div>'}
          </div>

          <!-- Near Matches -->
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
              <h3 style="margin:0;font-size:17px;font-weight:800;">✨ العقارات القريبة من المواصفات (${res.nearMatches.length})</h3>
              <span style="font-size:12.5px;color:var(--text-muted);">نسبة التطابق 40% - 74%</span>
            </div>
            ${res.nearMatches.length ? `<div class="grid grid-2">${res.nearMatches.map(renderMatchCard).join('')}</div>` : '<div class="card card-body" style="color:var(--text-secondary);">لا توجد عقارات قريبة من المواصفات حالياً.</div>'}
          </div>
        `;

        container.querySelector('#match-req-select').onchange = (e) => {
          activeReqId = e.target.value;
          selectedPropIds.clear();
          paint();
        };

        container.querySelectorAll('.match-select-cb').forEach((cb) => {
          cb.onchange = (e) => {
            if (e.target.checked) selectedPropIds.add(cb.dataset.id);
            else selectedPropIds.delete(cb.dataset.id);
            paint();
          };
        });

        container.querySelectorAll('[data-open-prop]').forEach((el) => {
          el.onclick = () => RE.ui.openPropertyDetailModal(el.dataset.openProp);
        });
        container.querySelectorAll('[data-pdf-prop]').forEach((el) => {
          el.onclick = () => RE.pdf.openPreviewModal(el.dataset.pdfProp);
        });

        const getSelectedProps = () => state.properties.filter((p) => selectedPropIds.has(p.id));

        container.querySelector('#send-wa-selected').onclick = () => {
          const props = getSelectedProps();
          if (!props.length) return;
          const msg = RE.matching.buildClientOfferMessage(req, props);
          const isCloud = RE.adapters.isWhatsAppCloudActive?.();
          const result = RE.adapters.sendWhatsAppMessage(req.whatsapp || req.phone, msg);
          if (!isCloud && result && result.ok !== false) {
            toast('تم فتح واتساب بالعرض المنسق للعميل', 'success');
          } else if (isCloud) {
            toast('جاري إرسال العرض عبر WhatsApp Business API...', 'info');
          }
        };

        container.querySelector('#compare-selected-btn').onclick = () => {
          const ids = Array.from(selectedPropIds);
          if (ids.length < 2 || ids.length > 4) return toast('حدد من 2 إلى 4 عقارات للمقارنة', 'warning');
          RE.pdfCompare.openComparisonModal(ids, { clientName: req.clientName || '', title: `مقارنة عروض مختارة — ${req.clientName || ''}`.trim() });
        };

        container.querySelector('#copy-offer-btn').onclick = async () => {
          const props = getSelectedProps();
          if (!props.length) return;
          const msg = RE.matching.buildClientOfferMessage(req, props);
          try {
            await navigator.clipboard.writeText(msg);
            toast('تم نسخ رسالة العرض للحافظة', 'success');
          } catch (_) {
            toast('تعذر النسخ التلقائي، استخدم زر واتساب', 'warning');
          }
        };

        // AI Smart Search Handler
        const aiBtn = container.querySelector('#ai-query-btn');
        const aiInput = container.querySelector('#ai-query-input');
        const aiOut = container.querySelector('#ai-query-result');

        async function runAiSearch() {
          const q = aiInput.value.trim();
          if (!q) return toast('اكتب وصفاً للبحث عنه', 'warning');
          aiBtn.disabled = true;
          aiOut.classList.remove('hidden');
          aiOut.innerHTML = '<div style="padding:10px 14px;border-radius:10px;background:var(--bg-surface-2);color:var(--text-secondary);">⏳ جاري التحليل الذكي وبحث المخزون...</div>';
          try {
            const reply = await RE.adapters.askGeminiRecommendation(q);
            const isLive = reply.mode === 'gemini_live';
            const modeBadge = isLive
              ? `<span class="badge badge-success">✨ Gemini AI (${esc(reply.modelUsed || 'gemini-3.8-flash')})${reply.latencyMs ? ` • ${reply.latencyMs}ms` : ''}</span>`
              : `<span class="badge badge-info">🧠 محلل البحث الذكي المحلي</span>`;

            aiOut.innerHTML = `
              <div style="background:var(--bg-surface-2);padding:14px 16px;border-radius:12px;border:1px solid var(--border-color);display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  ${modeBadge}
                  <span style="font-size:12px;color:var(--text-muted);">${reply.properties?.length || 0} عقار مرشح</span>
                </div>
                <div style="font-weight:700;line-height:1.6;">${esc(reply.summary)}</div>
                ${reply.properties && reply.properties.length ? `
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;margin-top:4px;">
                    ${reply.properties.map((p) => {
                      const validPrice = RE.getValidOfferPrice ? RE.getValidOfferPrice(p) : p.price;
                      const isSel = selectedPropIds.has(p.id);
                      return `
                        <div style="background:var(--bg-surface);border:1px solid var(--border-color);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                            <span class="code-chip" style="font-size:11px;">${esc(p.code)}</span>
                            <strong style="font-size:12.5px;color:var(--brand-primary);">${validPrice ? formatPrice(validPrice) : RE.formatOfferPrice(p)}</strong>
                          </div>
                          <div style="font-weight:700;font-size:13px;">${esc(p.typeLabel)} — ${esc(p.area || p.governorate || 'الكويت')}</div>
                          ${p.aiReason ? `<div style="font-size:11.5px;color:var(--text-secondary);">✓ ${esc(p.aiReason)}</div>` : ''}
                          <div style="display:flex;gap:6px;margin-top:auto;padding-top:4px;">
                            <button type="button" class="btn btn-outline btn-sm" style="flex:1;" data-ai-open="${esc(p.id)}">التفاصيل</button>
                            <button type="button" class="btn ${isSel ? 'btn-primary' : 'btn-accent'} btn-sm" data-ai-toggle="${esc(p.id)}">${isSel ? '✓ محدد' : '+ للعرض'}</button>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                ` : ''}
              </div>
            `;
            aiOut.querySelectorAll('[data-ai-open]').forEach((b) => {
              b.onclick = () => RE.ui.openPropertyDetailModal(b.dataset.aiOpen);
            });
            aiOut.querySelectorAll('[data-ai-toggle]').forEach((b) => {
              b.onclick = () => {
                const pid = b.dataset.aiToggle;
                if (selectedPropIds.has(pid)) selectedPropIds.delete(pid);
                else selectedPropIds.add(pid);
                const activeSel = selectedPropIds.has(pid);
                b.className = `btn ${activeSel ? 'btn-primary' : 'btn-accent'} btn-sm`;
                b.textContent = activeSel ? '✓ محدد' : '+ للعرض';
                const sendBtn = container.querySelector('#send-wa-selected');
                const copyBtn = container.querySelector('#copy-offer-btn');
                if (sendBtn) {
                  sendBtn.textContent = `إرسال المحدد واتساب (${selectedPropIds.size})`;
                  sendBtn.disabled = !selectedPropIds.size;
                }
                if (copyBtn) copyBtn.disabled = !selectedPropIds.size;
                const cmpBtn = container.querySelector('#compare-selected-btn');
                if (cmpBtn) cmpBtn.disabled = selectedPropIds.size < 2 || selectedPropIds.size > 4;
                container.querySelectorAll(`.match-select-cb[data-id="${pid}"]`).forEach((cb) => {
                  cb.checked = activeSel;
                });
              };
            });
          } finally {
            aiBtn.disabled = false;
          }
        }

        aiBtn.onclick = runAiSearch;
        aiInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            runAiSearch();
          }
        });
      }

      paint();
    }
  };
})(window);
